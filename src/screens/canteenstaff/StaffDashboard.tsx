import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';
import Inventory from './Inventory';
import Settings from './Settings';

const { width } = Dimensions.get('window');

interface OrderItem {
  quantity: number;
  menu_items: {
    name: string;
    price: number;
  };
}

interface Order {
  id: string;
  userId?: string;
  userName: string;
  userEmail: string;
  avatarUrl?: string;
  items: OrderItem[];
  totalPrice: number;
  totalSupercoinsUsed?: number;
  status: 'Pending' | 'Preparing' | 'Ready' | 'Completed';
  tokenNumber: number;
  requestedTime?: string;
  timestamp: string;
  createdAt: Date;
}

export default function StaffDashboard({ navigation }: any) {
  const { colors, isDark } = useTheme();

  // Debug: Log when StaffDashboard is mounted
  useEffect(() => {
    console.log('StaffDashboard mounted');
  }, []);
  const [activeTab, setActiveTab] = useState<'orders' | 'inventory' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('All');
  const [notificationCount, setNotificationCount] = useState(0);
  const [isCanteenStaff, setIsCanteenStaff] = useState<boolean | null>(null);

  // Prevent selecting a future date
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selDate = new Date(selectedDate);
    selDate.setHours(0, 0, 0, 0);
    if (selDate > today) {
      setSelectedDate(today);
      Alert.alert('Info', 'You cannot view orders for future dates.');
    }
  }, [selectedDate]);

  useEffect(() => {
    (async () => {
      await checkStaffRole();
    })();
    // setup realtime subscription only after role check
    // setupRealtimeSubscription will be called inside checkStaffRole if allowed
  }, [selectedDate]);

  const setupRealtimeSubscription = () => {
    const subscription = supabase
      .channel('orders_channel_staff')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        (payload: any) => {
          console.log('Order update received:', payload);
          if (payload.eventType === 'INSERT') {
            setNotificationCount(prev => prev + 1);
          }
            fetchIncomingOrders();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  };

  const checkStaffRole = async () => {
    try {
      const { data } = await supabase.auth.getUser();
      const userId = data?.user?.id;
      if (!userId) {
        setIsCanteenStaff(false);
        setLoading(false);
        return;
      }
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).single();
      const role = profile?.role || '';
      const allowed = role === 'CanteenStaff' || role === 'admin';
      setIsCanteenStaff(allowed);
      if (allowed) {
        // now fetch orders and setup realtime
        await fetchIncomingOrders();
        setupRealtimeSubscription();
      } else {
        console.log('[StaffDashboard] user is not canteen staff, skipping orders load', { role });
        setOrders([]);
      }
    } catch (e) {
      console.error('[StaffDashboard] role check failed', e);
      setIsCanteenStaff(false);
    }
  };

  const fetchIncomingOrders = async () => {
    try {
      setLoading(true);
      // Apply server-side date range filter for the selectedDate (00:00 to next day 00:00)
      const startOfDay = new Date(selectedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(startOfDay);
      endOfDay.setDate(endOfDay.getDate() + 1);

      const { data: ordersData, error } = await supabase
        .from('orders')
        .select(`
          id,
          user_id,
          user_name,
          total_price,
          total_supercoins_used,
          status,
          created_at,
          token_number,
          requested_time
        `)
        .gte('created_at', startOfDay.toISOString())
        .lt('created_at', endOfDay.toISOString())
        .in('status', ['Pending', 'Preparing'])
        .order('created_at', { ascending: true });
      console.log('[StaffDashboard] ordersData fetch:', { error, count: (ordersData || []).length });
      console.log('[StaffDashboard] ordersData sample:', (ordersData || []).slice(0, 5));
      if (error) throw error;

      // Diagnostic: also fetch a small sample of recent orders without status filter
      try {
        const { data: recentOrders } = await supabase
          .from('orders')
          .select('id, user_id, status, total_price, total_supercoins_used, created_at')
          .order('created_at', { ascending: false })
          .limit(10);
        console.log('[StaffDashboard] recent orders (no filter) sample:', { count: (recentOrders || []).length, sample: recentOrders });
      } catch (e) {
        console.error('[StaffDashboard] recent orders diagnostic failed', e);
      }

      // Fetch profiles for the orders in bulk (avoid relying on DB FK relationship)
      const userIds = Array.from(new Set((ordersData || []).map((o: any) => o.user_id).filter(Boolean)));
      let profilesMap: Map<string, any> = new Map();
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, name, email, avatar_url')
          .in('id', userIds as string[]);
        console.log('[StaffDashboard] profilesData fetch:', { count: (profilesData || []).length });
        if (profilesData) profilesMap = new Map((profilesData || []).map((p: any) => [p.id, p]));
        // Log which userIds were resolved vs missing for quick debugging
        const resolved = Array.from(profilesMap.keys());
        const missing = userIds.filter(id => !profilesMap.has(id));
        console.log('[StaffDashboard] profiles resolved keys:', resolved);
        console.log('[StaffDashboard] profiles missing for userIds:', missing);
      }

      // Bulk-fetch order_items for all orders to reduce many small network requests
      const orderIds = (ordersData || []).map((o: any) => o.id).filter(Boolean);
      let orderItemsMap: Map<string, any[]> = new Map();
      if (orderIds.length > 0) {
        const { data: allItems, error: allItemsError } = await supabase
          .from('order_items')
          .select('order_id, qty, menu_items(name, price)')
          .in('order_id', orderIds as string[]);
        if (allItemsError) console.error('order_items bulk fetch error', allItemsError);
        console.log('[StaffDashboard] bulk order_items fetched', { count: (allItems || []).length });
        (allItems || []).forEach((it: any) => {
          const list = orderItemsMap.get(it.order_id) || [];
          list.push(it);
          orderItemsMap.set(it.order_id, list);
        });
      }

      const ordersWithItems = (ordersData || []).map((order: any) => {
        const items = orderItemsMap.get(order.id) || [];
        const normalizedItems = items.map((it: any) => ({
          quantity: it.qty ?? it.quantity ?? 1,
          menu_items: {
            name: it.menu_items?.name ?? 'Item',
            price: it.menu_items?.price ?? 0,
          },
        }));
        const profile = profilesMap.get(order.user_id);
        const userNameFromOrder = order.user_name || '';
        const resolvedName = userNameFromOrder || profile?.name || profile?.email || order.user_id || 'Guest';
        return {
          id: order.id,
          userId: order.user_id,
          userName: resolvedName,
          userEmail: profile?.email || order.user_name || '',
          avatarUrl: profile?.avatar_url || undefined,
          items: normalizedItems,
          totalPrice: order.total_price ?? 0,
          totalSupercoinsUsed: order.total_supercoins_used ?? 0,
          status: order.status,
          tokenNumber: order.token_number,
          requestedTime: order.requested_time,
          timestamp: new Date(order.created_at).toLocaleString(),
          createdAt: new Date(order.created_at),
        };
      });
      setOrders(ordersWithItems);
      const pendingCount = (ordersWithItems || []).filter((o: any) => o.status === 'Pending').length;
      setNotificationCount(pendingCount);
    } catch (error: any) {
      console.error('Error fetching orders:', error);
      // Show detailed error in dev builds; keep alert concise
      Alert.alert('Error fetching orders', error?.message || 'Failed to fetch orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const markAsPreparing = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'Preparing' })
        .eq('id', orderId);
      if (error) throw error;
      Alert.alert('Success', 'Order marked as preparing');
      fetchIncomingOrders();
    } catch (error: any) {
      console.error('Error updating order:', error);
      Alert.alert('Error', error.message || 'Failed to update order');
    }
  };

  const markAsReady = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'Ready' })
        .eq('id', orderId);
      if (error) throw error;
      Alert.alert('Success', 'Order marked as ready');
      fetchIncomingOrders();
    } catch (error: any) {
      console.error('Error updating order:', error);
      Alert.alert('Error', error.message || 'Failed to update order');
    }
  };

  const markAsCompleted = async (orderId: string) => {
    try {
      const { error } = await supabase
        .from('orders')
        .update({ status: 'Completed' })
        .eq('id', orderId);
      if (error) throw error;
      Alert.alert('Success', 'Order completed');
      fetchIncomingOrders();
    } catch (error: any) {
      console.error('Error updating order:', error);
      Alert.alert('Error', error.message || 'Failed to update order');
    }
  };

  const getOrderStats = () => {
    return {
      pending: orders.filter((o: Order) => o.status === 'Pending').length,
      preparing: orders.filter((o: Order) => o.status === 'Preparing').length,
      ready: orders.filter((o: Order) => o.status === 'Ready').length,
    };
  };

  const getTimeSlots = () => {
    const slots = new Set<string>();
    orders.forEach(order => {
      if (order.requestedTime) slots.add(order.requestedTime);
    });
    return ['All', ...Array.from(slots)];
  };

  const changeDate = (days: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const formatDateShort = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  };

  const filteredOrders = React.useMemo(
    () => (selectedTimeSlot === 'All' ? orders : orders.filter((o: Order) => o.requestedTime === selectedTimeSlot)),
    [orders, selectedTimeSlot]
  );

  const stats = React.useMemo(() => getOrderStats(), [orders]);
  const timeSlots = React.useMemo(() => getTimeSlots(), [orders]);

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: async () => { await supabase.auth.signOut(); navigation.replace('Login'); } },
    ]);
  };

  const renderOrdersTab = () => (
    <ScrollView
      style={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchIncomingOrders();
          }}
          colors={['#8B5CF6']}
        />
      }
    >
      {/* Order Statistics */}
      <View style={styles.sectionHeader}>
        <Icon name="bar-chart" size={24} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Order Statistics</Text>
      </View>

      {/* Date Selector */}
      <View style={[styles.dateSelector, { backgroundColor: colors.surface }]}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateArrow}>
          <Icon name="chevron-left" size={24} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.dateCenter}>
          <Text style={[styles.dateText, { color: colors.text }]}>
            {formatDateShort(selectedDate)}
          </Text>
          <Text style={[styles.dateYear, { color: colors.textSecondary }]}>
            {selectedDate.getFullYear()}
          </Text>
        </View>
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.dateArrow}>
          <Icon name="chevron-right" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Status Cards */}
      <View style={styles.statsContainer}>
        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderLeftColor: '#EF4444' }]}>
          <View style={[styles.statusIconCircle, { backgroundColor: '#FEE2E2' }]}>
            <Icon name="clock-outline" size={24} color="#EF4444" />
          </View>
          <Text style={[styles.statusValue, { color: colors.text }]}>{stats.pending}</Text>
          <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Pending</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderLeftColor: '#F59E0B' }]}>
          <View style={[styles.statusIconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Icon name="chef-hat" size={24} color="#F59E0B" />
          </View>
          <Text style={[styles.statusValue, { color: colors.text }]}>{stats.preparing}</Text>
          <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Preparing</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.surface, borderLeftColor: '#10B981' }]}>
          <View style={[styles.statusIconCircle, { backgroundColor: '#D1FAE5' }]}>
            <Icon name="check-circle" size={24} color="#10B981" />
          </View>
          <Text style={[styles.statusValue, { color: colors.text }]}>{stats.ready}</Text>
          <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Ready</Text>
        </View>
      </View>

      {/* Filter by Pickup Time */}
      <View style={styles.filterSection}>
        <View style={styles.filterHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="clock-outline" size={20} color={colors.text} />
            <Text style={[styles.filterTitle, { color: colors.text }]}>Filter by Pickup Time</Text>
          </View>
          <View style={[styles.slotBadge, { backgroundColor: colors.primary + '20' }]}>
            <Text style={[styles.slotBadgeText, { color: colors.primary }]}>
              {timeSlots.length - 1} {timeSlots.length - 1 === 1 ? 'slot' : 'slots'}
            </Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeSlots}>
          {timeSlots.map((slot) => (
            <TouchableOpacity
              key={slot}
              style={[
                styles.timeSlot,
                {
                  backgroundColor: selectedTimeSlot === slot ? colors.primary : colors.surface,
                },
              ]}
              onPress={() => setSelectedTimeSlot(slot)}
            >
              <Icon name={slot === 'All' ? 'apps' : 'clock-outline'} size={16} color={selectedTimeSlot === slot ? '#FFF' : colors.text} />
              <Text
                style={[
                  styles.timeSlotText,
                  { color: selectedTimeSlot === slot ? '#FFF' : colors.text },
                ]}
              >
                {slot}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* All Orders */}
      <View style={styles.ordersSection}>
        <View style={styles.ordersHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="receipt" size={20} color={colors.text} />
            <Text style={[styles.ordersTitle, { color: colors.text }]}>All Orders</Text>
          </View>
          <View style={[styles.orderCountBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.orderCountText}>{filteredOrders.length}</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading orders...</Text>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <Text style={styles.emptyEmoji}>📭</Text>
            <Text style={[styles.emptyText, { color: colors.text }]}>No orders yet</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              New orders will appear here automatically
            </Text>
          </View>
        ) : (
          filteredOrders.map((order) => (
            <TouchableOpacity key={order.id} onPress={() => { setSelectedOrder(order); setModalVisible(true); }} activeOpacity={0.9}>
            <View style={[styles.orderCard, { backgroundColor: colors.surface }]}>
              {/* Token Header */}
              <View style={styles.orderCardHeader}>
                    <View style={styles.tokenContainer}>
                      <Icon name="ticket" size={14} color="#EF4444" />
                      <Text style={styles.tokenLabel}>TOKEN</Text>
                      <Text style={styles.tokenNumber}>#{order.tokenNumber}</Text>
                    </View>
                <View style={[
                  styles.orderStatusBadge,
                  { backgroundColor: order.status === 'Pending' ? '#FEE2E2' : 
                                     order.status === 'Preparing' ? '#FEF3C7' : '#D1FAE5' }
                ]}>
                  <Icon
                    name={order.status === 'Pending' ? 'clock-outline' : order.status === 'Preparing' ? 'chef-hat' : 'check-circle'}
                    size={16}
                    color={order.status === 'Pending' ? '#EF4444' : order.status === 'Preparing' ? '#F59E0B' : '#10B981'}
                  />
                  <Text style={[
                    styles.orderStatusText,
                    { color: order.status === 'Pending' ? '#EF4444' : 
                             order.status === 'Preparing' ? '#F59E0B' : '#10B981' }
                  ]}>
                    {order.status}
                  </Text>
                </View>
              </View>

              {/* Customer Info */}
              <View style={styles.customerInfo}>
                {order.avatarUrl ? (
                  <Image
                    source={{ uri: order.avatarUrl }}
                    style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.success, marginRight: 12 }}
                  />
                ) : (
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                    <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>{order.userName ? order.userName[0].toUpperCase() : 'U'}</Text>
                  </View>
                )}
                <View>
                  <Text style={[styles.customerName, { color: colors.text }]}>{order.userName || ''}</Text>
                  {/* If the name looks like a UUID or equals the userId, show a small debug hint */}
                  {order.userId && (order.userName === order.userId || /^[-0-9a-fA-F]{20,}$/.test(String(order.userName))) && (
                    <Text style={{ color: '#EF4444', fontSize: 11, marginTop: 4 }}>
                      Profile not found — id: {String(order.userId).slice(0, 8)}...
                    </Text>
                  )}
                </View>
              </View>

              {/* Order Items */}
              <View style={styles.orderItems}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Icon name="silverware-fork-knife" size={16} color={colors.primary} />
                  <Text style={[styles.orderItemsTitle, { color: colors.text }]}>Order Items</Text>
                  <View style={[styles.itemCountBadge, { backgroundColor: colors.primary + '20' }]}>
                    <Text style={[styles.itemCountText, { color: colors.primary }]}>
                      {order.items.length}
                    </Text>
                  </View>
                </View>

                {order.items.map((item, index) => (
                  <View key={index} style={styles.orderItemRow}>
                    <View style={[styles.itemBullet, { backgroundColor: colors.textSecondary }]} />
                    <Text style={[styles.itemName, { color: colors.text }]}>{item.menu_items.name}</Text>
                    <View style={styles.itemQtyBadge}>
                      <Text style={styles.itemQtyText}>×{item.quantity}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Total & Details */}
              <View style={[styles.orderFooter, { borderTopColor: colors.background }]}>
                <View style={styles.orderDetails}>
                  <View style={styles.totalSection}>
                    <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>₹ TOTAL AMOUNT</Text>
                    <Text style={[styles.totalAmount, { color: colors.primary }]}>₹{order.totalPrice.toFixed(2)}</Text>
                  </View>
                  
                      <View style={styles.timeInfo}>
                        <View style={styles.timeRow}>
                          <Icon name="clock-outline" size={14} color={colors.textSecondary} />
                          <Text style={[styles.timeText, { color: colors.textSecondary }]}>Ordered: {order.timestamp}</Text>
                        </View>
                        {order.requestedTime && (
                          <View style={styles.timeRow}>
                            <Icon name="clock-outline" size={14} color={colors.primary} />
                            <Text style={[styles.timeText, { color: colors.primary }]}>Pickup: {order.requestedTime}</Text>
                          </View>
                        )}
                      </View>
                </View>

                {/* Action Button */}
                {order.status === 'Pending' && (
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#EF4444' }]}
                    onPress={() => markAsPreparing(order.id)}
                  >
                    <Icon name="play" size={18} color="#FFF" />
                    <Text style={styles.actionButtonText}>Start Preparing</Text>
                  </TouchableOpacity>
                )}

                {order.status === 'Preparing' && (
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#10B981' }]}
                    onPress={() => markAsReady(order.id)}
                  >
                    <Icon name="check" size={18} color="#FFF" />
                    <Text style={styles.actionButtonText}>Mark as Ready</Text>
                  </TouchableOpacity>
                )}

                {order.status === 'Ready' && (
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: '#6B7280' }]}
                    onPress={() => markAsCompleted(order.id)}
                  >
                    <Icon name="done-all" size={18} color="#FFF" />
                    <Text style={styles.actionButtonText}>Complete Order</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Order Details Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setModalVisible(false)} />
        <View style={[styles.modalCard, { backgroundColor: colors.surface }]}> 
          <Text style={[styles.modalTitle, { color: colors.text }]}>Order Details</Text>
          {selectedOrder ? (
            <View>
              <View style={styles.modalRow}>
                <Text style={{ color: colors.textSecondary }}>Token</Text>
                <Text style={{ color: colors.text }}>#{selectedOrder.tokenNumber}</Text>
              </View>
              <View style={styles.modalRow}>
                <Text style={{ color: colors.textSecondary }}>User</Text>
                <Text style={{ color: colors.text }}>{selectedOrder.userName}</Text>
              </View>
              <View style={styles.modalRow}>
                <Text style={{ color: colors.textSecondary }}>Total</Text>
                <Text style={{ color: colors.text }}>₹{selectedOrder.totalPrice.toFixed(2)}</Text>
              </View>
              <View style={styles.modalRow}>
                <Text style={{ color: colors.textSecondary }}>SuperCoins Used</Text>
                <Text style={{ color: colors.text }}>{selectedOrder.totalSupercoinsUsed ?? 0}</Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <Text style={[styles.itemsLabel, { color: colors.textSecondary }]}>Items</Text>
                {selectedOrder.items.map((item, i) => (
                  <View key={i} style={styles.orderItemRow}>
                    <Text style={[styles.itemName, { color: colors.text }]}>{item.menu_items.name}</Text>
                    <View style={styles.itemQtyBadge}><Text style={styles.itemQtyText}>×{item.quantity}</Text></View>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseButton}>
            <Text style={styles.modalCloseButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <View style={{ height: 100 }} />
    </ScrollView>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header with Gradient */}
      <View style={styles.header}>
        <View style={styles.headerGradient}>
          <View style={styles.headerTop}>
            <View style={styles.headerLeft}>
              <View style={styles.chefIconContainer}>
                <Icon name="chef-hat" size={28} color="#FFF" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Staff Kitchen</Text>
                <Text style={styles.headerDate}>{formatDate(selectedDate)}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.notificationButton}>
              <Icon name="bell" size={24} color="#FFF" />
              {notificationCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>{notificationCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Content */}
      {activeTab === 'orders' && renderOrdersTab()}
      {activeTab === 'inventory' && <Inventory />}
      {activeTab === 'settings' && <Settings />}

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { backgroundColor: colors.surface, borderTopColor: colors.background }]}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('orders')}
        >
          <Icon 
            name="receipt" 
            size={24} 
            color={activeTab === 'orders' ? '#8B5CF6' : colors.textSecondary} 
          />
          <Text style={[
            styles.navLabel,
            { color: activeTab === 'orders' ? '#8B5CF6' : colors.textSecondary }
          ]}>
            Orders
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('inventory')}
        >
          <Icon 
            name="inventory" 
            size={24} 
            color={activeTab === 'inventory' ? '#8B5CF6' : colors.textSecondary} 
          />
          <Text style={[
            styles.navLabel,
            { color: activeTab === 'inventory' ? '#8B5CF6' : colors.textSecondary }
          ]}>
            Inventory
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('settings')}
        >
          <Icon name="cog" size={24} color={activeTab === 'settings' ? '#8B5CF6' : colors.textSecondary} />
          <Text style={[
            styles.navLabel,
            { color: activeTab === 'settings' ? '#8B5CF6' : colors.textSecondary }
          ]}>
            Settings
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={handleLogout}
        >
          <Icon 
            name="logout" 
            size={24} 
            color={colors.textSecondary} 
          />
          <Text style={[styles.navLabel, { color: colors.textSecondary }]}>
            Logout
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    overflow: 'hidden',
  },
  headerGradient: {
    backgroundColor: '#8B5CF6',
    paddingTop: 16,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chefIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chefIcon: {
    fontSize: 28,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
  },
  headerDate: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
  notificationButton: {
    width: 44,
    height: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#8B5CF6',
  },
  notificationBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  dateArrow: {
    padding: 8,
  },
  dateCenter: {
    alignItems: 'center',
  },
  dateText: {
    fontSize: 16,
    fontWeight: '700',
  },
  dateYear: {
    fontSize: 12,
    marginTop: 2,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 24,
  },
  statusCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusValue: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  filterSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  filterTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  slotBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  slotBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  timeSlots: {
    flexDirection: 'row',
  },
  timeSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    elevation: 2,
  },
  timeSlotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  ordersSection: {
    paddingHorizontal: 20,
  },
  ordersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  ordersTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  orderCountBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderCountText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  orderCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderTopWidth: 3,
    borderTopColor: '#EF4444',
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  tokenContainer: {
    gap: 2,
  },
  tokenLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#EF4444',
    letterSpacing: 0.5,
  },
  tokenNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: '#EF4444',
  },
  orderStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  orderStatusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  customerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  customerAvatarImage: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  customerInitial: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  customerName: {
    fontSize: 15,
    fontWeight: '600',
  },
  orderItems: {
    marginBottom: 16,
  },
  orderItemsTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  itemCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  itemCountText: {
    fontSize: 11,
    fontWeight: '700',
  },
  orderItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  itemBullet: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
  },
  itemQtyBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  itemQtyText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  itemsLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  modalCard: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: '20%',
    padding: 18,
    borderRadius: 12,
    elevation: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalCloseButton: {
    marginTop: 12,
    alignSelf: 'center',
    backgroundColor: '#00000008',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  modalCloseButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  orderFooter: {
    borderTopWidth: 1,
    paddingTop: 16,
  },
  orderDetails: {
    marginBottom: 16,
  },
  totalSection: {
    marginBottom: 12,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: '800',
  },
  timeInfo: {
    gap: 6,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  emptyState: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    borderRadius: 16,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    elevation: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
});
