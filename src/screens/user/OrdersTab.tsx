import React, { useState, useEffect } from 'react';
import { Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useToast } from '../../components/ToastContext';
import { supabase } from '../../lib/supabase';
import { View, Text, ScrollView, TouchableOpacity, Alert, Modal, Image, TextInput } from 'react-native';
import { styles } from './styles';


type Compliment =
  | '😋 Delicious food!'
  | '⚡ Fast service'
  | '👍 Great quality'
  | '🔥 Amazing taste'
  | '💯 Excellent staff'
  | '✨ Fresh & healthy';

const COMPLIMENTS: Compliment[] = [
  '😋 Delicious food!',
  '⚡ Fast service',
  '👍 Great quality',
  '🔥 Amazing taste',
  '💯 Excellent staff',
  '✨ Fresh & healthy',
];

type Feedback = {
  id: string;
  user_id: string;
  order_id?: string;
  item_id?: string;
  rating: number;
  comments: string;
  created_at: string;
};

type OrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image_url?: string;
};

export function OrdersTab({ colors, orders: initialOrders, openDrawer, onReorder, userId, refreshOrders }: { colors: any; orders: any[]; openDrawer?: () => void; onReorder?: (items: OrderItem[]) => void; userId?: string; refreshOrders?: () => void }) {
  const [orders, setOrders] = useState(initialOrders);
  // Sync local orders state with prop
  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const { showToast } = useToast();
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [reviewTarget, setReviewTarget] = useState<{ orderId: string; itemId: string } | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [selectedCompliments, setSelectedCompliments] = useState<Compliment[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  // Generate suggestions based on order items/status
  useEffect(() => {
    if (!reviewTarget) {
      setSuggestions([]);
      return;
    }
    const order = orders.find(o => o.id === reviewTarget.orderId);
    if (!order) {
      setSuggestions([]);
      return;
    }
    const item = (order.items || []).find((item: any) => item.id === reviewTarget.itemId);
    const baseSuggestions: string[] = [];
    if (item) {
      baseSuggestions.push(`How was your ${item.name}?`);
    }
    if (order.status?.toLowerCase() === 'completed') {
      baseSuggestions.push('Was the service fast?');
      baseSuggestions.push('Would you recommend us to others?');
    }
    baseSuggestions.push('Share your honest experience!');
    setSuggestions(baseSuggestions);
  }, [reviewTarget, orders]);

  useEffect(() => {
    if (!userId) return;
    const fetchFeedbacks = async () => {
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('user_id', userId);
      if (!error && data) setFeedbacks(data as Feedback[]);
    };
    fetchFeedbacks();
  }, [userId]);
      const handleCompliment = (compliment: Compliment) => {
        setSelectedCompliments((prev) =>
          prev.includes(compliment)
            ? prev.filter((c) => c !== compliment)
            : [...prev, compliment]
        );
      };

  const handleSubmitFeedback = async () => {
    if (!rating || !reviewTarget || !userId) return;
    setSubmitting(true);
    const fullComment = [...selectedCompliments, comment].filter(Boolean).join(' ');
    const { error } = await supabase.from('feedback').insert({
      user_id: userId,
      order_id: reviewTarget.orderId,
      item_id: reviewTarget.itemId,
      rating,
      comments: fullComment,
    });
    setSubmitting(false);
    if (!error) {
      setReviewTarget(null);
      setRating(0);
      setComment('');
      setSelectedCompliments([]);
      // Refresh feedbacks
      const { data } = await supabase
        .from('feedback')
        .select('*')
        .eq('user_id', userId);
      if (data) setFeedbacks(data as Feedback[]);
    }
  };
    const handleCancelOrder = async (orderId: string) => {
      setCancelling(orderId);
      try {
        // 1. Cancel the order
        const { error } = await supabase.from('orders').update({ status: 'Cancelled' }).eq('id', orderId);
        if (error) throw error;
        setOrders(orders.map(o => o.id === orderId ? { ...o, status: 'Cancelled' } : o));
        showToast('Order cancelled.', 'warning');
        Alert.alert('Order Cancelled', 'Your order has been cancelled.');

        // 2. If reservation, also cancel the seat reservation (remove status filter to update any active reservation)
        const cancelledOrder = orders.find(o => o.id === orderId);
        console.log('[DEBUG] Cancelled order object:', cancelledOrder);
        if (cancelledOrder && (cancelledOrder.orderType === 'Reservation' || cancelledOrder.orderType === 'reservation')) {
          const { data: { user } } = await supabase.auth.getUser();
          if (user && cancelledOrder.seatNumber && cancelledOrder.timestamp) {
            const reservationDate = new Date(cancelledOrder.timestamp).toISOString().slice(0, 10);
            console.log('[DEBUG] Attempting to update seat_reservations with:', {
              user_id: user.id,
              seat_number: cancelledOrder.seatNumber,
              reservation_date: reservationDate
            });
            const { data: updatedRows, error: seatUpdateError } = await supabase
              .from('seat_reservations')
              .update({ status: 'Cancelled' })
              .eq('user_id', user.id)
              .eq('seat_number', cancelledOrder.seatNumber)
              .eq('reservation_date', reservationDate)
              .select();
            if (seatUpdateError) {
              console.log('[DEBUG] Error updating seat_reservations:', seatUpdateError);
            } else {
              console.log('[DEBUG] seat_reservations updated:', updatedRows);
            }
          } else {
            console.log('[DEBUG] Not enough info to update seat_reservations:', {
              user,
              seatNumber: cancelledOrder.seatNumber,
              timestamp: cancelledOrder.timestamp
            });
          }
        }

        // 3. Send cancellation email with full order details
        const { data: { user } } = await supabase.auth.getUser();
        const userEmail = user?.email;
        if (userEmail && cancelledOrder) {
          const sessionResult = await supabase.auth.getSession();
          const accessToken = sessionResult.data.session?.access_token || '';
          await fetch('https://drhkxyhffyndzvsgdufd.supabase.co/functions/v1/send-receipt-email', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              email: userEmail,
              receipt: { ...cancelledOrder, cancelled: true },
            }),
          });
        }
        // 4. Refresh parent orders after cancellation
        if (refreshOrders) refreshOrders();
      } catch (e: any) {
        Alert.alert('Error', e?.message || 'Failed to cancel order');
      } finally {
        setCancelling(null);
      }
    };
  const [filterStatus, setFilterStatus] = useState<string>('all');
  // Day-by-day filter state
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const getStatusBadgeColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return colors.warning;
      case 'preparing':
        return colors.info;
      case 'ready':
        return colors.success;
      case 'delivered':
      case 'completed':
        return colors.primary;
      case 'cancelled':
        return colors.danger;
      default:
        return colors.border;
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return '⏱️';
      case 'preparing':
        return '👨‍🍳';
      case 'ready':
        return '✅';
      case 'delivered':
      case 'completed':
        return '🎉';
      case 'cancelled':
        return '❌';
      default:
        return '📦';
    }
  };

  // Filter orders by selected date (ignoring time)
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  // Orders for the selected date
  const ordersForSelectedDate = orders.filter(order => {
    const orderDate = new Date((order as any).created_at ?? (order as any).timestamp);
    return isSameDay(orderDate, selectedDate);
  });

  // Filtered by status as well
  const filteredOrders = ordersForSelectedDate.filter(order => {
    const statusMatch = filterStatus === 'all' || order.status?.toLowerCase() === filterStatus.toLowerCase();
    return statusMatch;
  });

  const filterOptions = [
    { id: 'all', label: 'All', count: orders.length },
    { id: 'pending', label: 'Pending', count: orders.filter(o => o.status?.toLowerCase() === 'pending').length },
    { id: 'preparing', label: 'Cooking', count: orders.filter(o => o.status?.toLowerCase() === 'preparing').length },
    { id: 'ready', label: 'Ready', count: orders.filter(o => o.status?.toLowerCase() === 'ready').length },
  ];

  // Helper to check if a date is today
  function isToday(dateString: string) {
    if (!dateString) return false;
    const d = new Date(dateString);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
  // Notification count: today's orders not completed
  const notifCount = orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp || o.created_at)).length;

  return (
    <>
      {/* Notification Modal */}
      <Modal
        visible={notifModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setNotifModalVisible(false)}
      >
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }} onPress={() => setNotifModalVisible(false)} />
        <View style={{ position: 'absolute', left: 0, right: 0, top: 80, marginHorizontal: 20, backgroundColor: colors.surface, borderRadius: 18, padding: 20, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8, maxHeight: '60%' }}>
          <Text style={{ fontWeight: 'bold', fontSize: 20, color: colors.primary, marginBottom: 10 }}>Notifications</Text>
          {orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp || o.created_at)).length === 0 ? (
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginVertical: 20 }}>No new notifications</Text>
          ) : (
            <ScrollView style={{ maxHeight: 260 }}>
              {orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp || o.created_at)).map((order, idx) => {
                let statusColor = '#F59E0B', statusLabel = 'Pending', statusIcon = '⏳';
                if (order.status === 'Ready') {
                  statusColor = '#10b981';
                  statusLabel = 'Ready';
                  statusIcon = '✅';
                } else if (order.status === 'Preparing') {
                  statusColor = '#6366f1';
                  statusLabel = 'Preparing';
                  statusIcon = '🍳';
                } else if (order.status === 'Cancelled' || order.status === 'Canceled') {
                  statusColor = '#ef4444';
                  statusLabel = 'Cancelled';
                  statusIcon = '❌';
                }
                return (
                  <View key={order.id ? String(order.id) : idx} style={{ backgroundColor: colors.background, borderRadius: 12, marginBottom: 12, padding: 12, borderWidth: 1, borderColor: statusColor, flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ fontSize: 22, marginRight: 10 }}>{statusIcon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 15 }}>Order #{order.token_number ?? order.id}</Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{order.items && order.items.length > 0 ? order.items.map((i: any) => i.name || 'Item').join(', ') : 'Item'}</Text>
                      <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 13 }}>{statusLabel}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
          <TouchableOpacity onPress={() => setNotifModalVisible(false)} style={{ alignSelf: 'center', marginTop: 10, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: colors.primary, borderRadius: 8 }}>
            <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
          </TouchableOpacity>
        </View>
      </Modal>
      <ScrollView style={styles.content}>
        {/* Header with menu and notification icon */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 16 }}>
          <TouchableOpacity style={[styles.menuButton, { backgroundColor: colors.primary }]} onPress={() => openDrawer && openDrawer()}>
            <Text style={styles.menuIcon}>☰</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: colors.text, flex: 1, textAlign: 'center', marginLeft: -30 }}>Track Your  Orders</Text>
          <TouchableOpacity onPress={() => setNotifModalVisible(true)} style={{ position: 'relative', padding: 8, borderRadius: 20 }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="Show notifications" activeOpacity={0.7}>
            <Text style={{ fontSize: 26, color: colors.primary, marginLeft: 8 }}>🔔</Text>
            {notifCount > 0 && (
              <View style={{
                position: 'absolute',
                top: 2,
                right: 2,
                backgroundColor: '#e74c3c',
                borderRadius: 8,
                minWidth: 16,
                height: 16,
                justifyContent: 'center',
                alignItems: 'center',
                paddingHorizontal: 3,
                zIndex: 2,
              }}>
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>{notifCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

      {/* Status cards vertical */}
      <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
        <View style={{ borderLeftWidth: 4, borderLeftColor: colors.warning, backgroundColor: colors.surface, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 10, padding: 12 }}>
          <Text style={{ fontSize: 28, marginRight: 12 }}>⏱️</Text>
          <Text style={{ fontWeight: 'bold', fontSize: 16, color: colors.text }}>Pending</Text>
          <View style={{ flex: 1 }} />
          <Text style={{ fontWeight: 'bold', fontSize: 18, color: colors.warning }}>{orders.filter(o => o.status?.toLowerCase() === 'pending').length}</Text>
        </View>
        <View style={{ borderLeftWidth: 4, borderLeftColor: colors.info, backgroundColor: colors.surface, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 10, padding: 12 }}>
          <Text style={{ fontSize: 28, marginRight: 12 }}>👨‍🍳</Text>
          <Text style={{ fontWeight: 'bold', fontSize: 16, color: colors.text }}>Cooking</Text>
          <View style={{ flex: 1 }} />
          <Text style={{ fontWeight: 'bold', fontSize: 18, color: colors.info }}>{orders.filter(o => o.status?.toLowerCase() === 'preparing').length}</Text>
        </View>
        <View style={{ borderLeftWidth: 4, borderLeftColor: colors.success, backgroundColor: colors.surface, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 10, padding: 12 }}>
          <Text style={{ fontSize: 28, marginRight: 12 }}>✅</Text>
          <Text style={{ fontWeight: 'bold', fontSize: 16, color: colors.text }}>Ready</Text>
          <View style={{ flex: 1 }} />
          <Text style={{ fontWeight: 'bold', fontSize: 18, color: colors.success }}>{orders.filter(o => o.status?.toLowerCase() === 'ready').length}</Text>
        </View>
      </View>

      {/* Latest order card (real data for selected date) */}
      <View style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: colors.primary + '10', borderRadius: 16, borderWidth: 2, borderColor: colors.primary, flexDirection: 'row', alignItems: 'center', padding: 16 }}>
        <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 16 }}>
          <Text style={{ color: colors.surface, fontWeight: 'bold', fontSize: 22 }}>
            {ordersForSelectedDate.length > 0 ?
              (ordersForSelectedDate[0].token_number ? `#${ordersForSelectedDate[0].token_number}` : `#${ordersForSelectedDate[0].id.slice(-3).toUpperCase()}`)
              : '--'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: 'bold', color: colors.textSecondary, fontSize: 13 }}>Your Latest Order</Text>
          {ordersForSelectedDate.length > 0 ? (
            <Text style={{ color: colors.warning, fontWeight: 'bold', fontSize: 15 }}>
              {getStatusIcon(ordersForSelectedDate[0].status)} {ordersForSelectedDate[0].status?.charAt(0).toUpperCase() + ordersForSelectedDate[0].status?.slice(1)}
            </Text>
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: 15 }}>No orders</Text>
          )}
        </View>
      </View>

      {/* Filter chips and styled date selector */}
      <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          {filterOptions.map((option) => (
            <TouchableOpacity
              key={option.id}
              onPress={() => setFilterStatus(option.id)}
              style={{
                backgroundColor: filterStatus === option.id ? colors.primary : 'transparent',
                borderRadius: 16,
                paddingHorizontal: 12,
                paddingVertical: 6,
                marginRight: 4,
              }}
            >
              <Text style={{ color: filterStatus === option.id ? colors.surface : colors.text, fontWeight: 'bold', fontSize: 13 }}>{option.label} {option.count > 0 && `(${option.count})`}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Styled Select Date row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 2 }}>
          <Text style={{ fontWeight: 'bold', color: colors.textSecondary, fontSize: 15, marginRight: 8 }}>Select Date:</Text>
          <TouchableOpacity
            onPress={() => setSelectedDate(new Date(selectedDate.getTime() - 86400000))}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + '10', alignItems: 'center', justifyContent: 'center', marginHorizontal: 2 }}
          >
            <Text style={{ fontSize: 20, color: colors.primary }}>{'<'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowDatePicker(true)}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary, marginHorizontal: 4 }}>
              <Text style={{ fontWeight: 'bold', fontSize: 15, color: colors.primary, textDecorationLine: 'underline' }}>{selectedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSelectedDate(new Date(selectedDate.getTime() + 86400000))}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + '10', alignItems: 'center', justifyContent: 'center', marginHorizontal: 2 }}
          >
            <Text style={{ fontSize: 20, color: colors.primary }}>{'>'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <DateTimePicker
          value={selectedDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, date) => {
            setShowDatePicker(false);
            if (date) setSelectedDate(date);
          }}
        />
      )}

      <View style={[styles.section]}>
        {filteredOrders.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface + '50' }]}>
            <Text style={styles.emptyEmoji}>🧾</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {filterStatus === 'all' ? 'No orders yet' : `No ${filterStatus} orders`}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {filterStatus === 'all' ? 'Place your first order to see it here' : 'Try a different filter'}
            </Text>
          </View>
        ) : (
          filteredOrders.map((order) => {
            // Find feedback for this order
            const feedback = feedbacks.find(fb => fb.order_id === order.id);
            return (
              <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.surface }]}> 
                <View style={styles.orderHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    {/* Food image for first item */}
                    {order.items && order.items[0] && order.items[0].image_url ? (
                      <Image source={{ uri: order.items[0].image_url }} style={{ width: 44, height: 44, borderRadius: 8, marginRight: 10, backgroundColor: colors.primary + '20' }} />
                    ) : (
                      <View style={{ width: 44, height: 44, borderRadius: 8, marginRight: 10, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 22 }}>🍽️</Text>
                      </View>
                    )}
                    <View style={[ 
                      styles.orderIconCircle,
                      { backgroundColor: getStatusBadgeColor(order.status) + '20' }
                    ]}>
                      <Text style={{ fontSize: 20 }}>{getStatusIcon(order.status)}</Text>
                    </View>
                    <View style={{ marginLeft: 12 }}>
                      <Text style={[styles.orderId, { color: colors.text, fontWeight: '700', fontSize: 18 }]}> 
                        Order #{(order.token_number ? order.token_number : order.id.slice(-6).toUpperCase())}
                      </Text>
                      <Text style={[styles.orderDate, { color: colors.textSecondary, fontSize: 12 }]}> 
                        {new Date(((order as any).created_at ?? (order as any).timestamp)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  </View>
                  <View style={[
                    styles.statusBadge,
                    {
                      backgroundColor: getStatusBadgeColor(order.status) + '20',
                      borderColor: getStatusBadgeColor(order.status)
                    }
                  ]}>
                    <Text style={[styles.statusText, { color: getStatusBadgeColor(order.status) }]}> 
                      {order.status || 'pending'}
                    </Text>
                  </View>
                </View>
                
                {order.items && order.items.length > 0 && (
                  <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border + '30' }}>
                    {order.items.slice(0, 3).map((item: any, index: number) => (
                      <View key={item.id || index} style={[styles.orderItemRow, { marginBottom: 6 }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                          <View style={[
                            { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginRight: 8 }
                          ]} />
                          <Text style={[styles.orderItemName, { color: colors.text, flex: 1 }]}>{item.name}</Text>
                        </View>
                        <Text style={[styles.orderItemMeta, { color: colors.textSecondary }]}>₹{item.price} × {item.quantity}</Text>
                      </View>
                    ))}
                    {order.items.length > 3 && (
                      <Text style={[{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }]}>+{order.items.length - 3} more items</Text>
                    )}
                  </View>
                )}
                
                <View style={[styles.orderFooter, { borderTopColor: colors.border + '30', marginTop: 12, paddingTop: 12, flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start' }]}> 
                  {/* Total Amount row with Cancel button right-aligned */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    <View>
                      <Text style={[{ color: colors.textSecondary, fontSize: 12 }]}>Total Amount</Text>
                      <Text style={[styles.totalPrice, { color: colors.text, fontSize: 20, fontWeight: '700' }]}>₹{((order as any).total_price ?? (order as any).totalPrice)}</Text>
                    </View>
                    {/* Cancel button always visible, disabled if not eligible */}
                    {(() => {
                      const eligible = (order.status?.toLowerCase() === 'pending' || order.status?.toLowerCase() === 'preparing');
                      const createdAt = new Date((order as any).created_at ?? (order as any).timestamp);
                      const now = new Date();
                      const diffMs = now.getTime() - createdAt.getTime();
                      const diffMin = diffMs / 60000;
                      const canCancel = eligible && diffMin <= 5;
                      return (
                        <TouchableOpacity
                          style={[styles.orderBtn, { backgroundColor: canCancel ? colors.danger : colors.border, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 18, alignItems: 'center', opacity: cancelling === order.id ? 0.6 : 1 }]}
                          onPress={() => canCancel ? handleCancelOrder(order.id) : null}
                          disabled={!canCancel || !!cancelling}
                        >
                          <Text style={[styles.orderBtnText, { fontWeight: 'bold', fontSize: 15, color: canCancel ? '#fff' : colors.textSecondary }]}>{cancelling === order.id ? 'Cancelling...' : '❌ Cancel'}</Text>
                        </TouchableOpacity>
                      );
                    })()}
                  </View>
                  {/* Reorder and Rate side by side */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 8, width: '100%' }}>
                    <TouchableOpacity
                      style={[styles.orderBtn, { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 10, alignItems: 'center', width: '48%' }]}
                      onPress={() => {
                        if (order.items && order.items.length > 0 && onReorder) {
                          onReorder(order.items);
                          Alert.alert('Success', '✅ Items added to cart! Go to menu to checkout.');
                        } else {
                          Alert.alert('Info', 'No items in this order to reorder.');
                        }
                      }}
                    >
                      <Text style={[styles.orderBtnText, { fontWeight: 'bold', fontSize: 15 }]}>🔄 Reorder</Text>
                    </TouchableOpacity>
                    {/* Rate button for completed orders */}
                    {order.status?.toLowerCase() === 'completed' && (() => {
                      const items = order.items || [];
                      const firstUnratedItem = items.find((item: any) => !feedbacks.some(fb => fb.order_id === order.id && fb.item_id === item.id));
                      if (!firstUnratedItem) {
                        return (
                          <TouchableOpacity
                            style={[styles.orderBtn, { backgroundColor: colors.border, borderRadius: 12, paddingVertical: 10, alignItems: 'center', width: '48%' }]}
                            disabled
                          >
                            <Text style={[styles.orderBtnText, { fontWeight: 'bold', fontSize: 15, color: colors.textSecondary }]}>✅ Rated</Text>
                          </TouchableOpacity>
                        );
                      }
                      return (
                        <TouchableOpacity
                          style={[styles.orderBtn, { backgroundColor: colors.success, borderRadius: 12, paddingVertical: 10, alignItems: 'center', width: '48%' }]}
                          onPress={() => setReviewTarget({ orderId: order.id, itemId: firstUnratedItem.id })}
                        >
                          <Text style={[styles.orderBtnText, { fontWeight: 'bold', fontSize: 15 }]}>⭐ Rate {firstUnratedItem.name}</Text>
                        </TouchableOpacity>
                      );
                    })()}
                  </View>
                </View>
                {/* Feedback Modal */}
                {/* Auto-popup for completed orders with no feedback */}
                {/* Feedback Modal for item */}
                <Modal
                  visible={!!reviewTarget && reviewTarget.orderId === order.id}
                  animationType="slide"
                  transparent
                  onRequestClose={() => setReviewTarget(null)}
                >
                  <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.2)', justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 24, width: '90%', elevation: 5 }}>
                      <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 8, color: colors.success, textAlign: 'center' }}>Add a Review</Text>
                      {/* Show item name being reviewed */}
                      {(() => {
                        if (!reviewTarget) return null;
                        const order = orders.find(o => o.id === reviewTarget.orderId);
                        if (!order) return null;
                        const item = (order.items || []).find((item: any) => item.id === reviewTarget.itemId);
                        return (
                          <Text style={{ color: colors.primary, fontWeight: 'bold', fontSize: 16, textAlign: 'center', marginBottom: 6 }}>
                            {item ? `For: ${item.name}` : ''}
                          </Text>
                        );
                      })()}
                      {/* Suggestions */}
                      {suggestions.length > 0 && (
                        <View style={{ marginBottom: 8 }}>
                          <Text style={{ color: '#7C3AED', fontWeight: 'bold', marginBottom: 4 }}>Suggestions:</Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                            {suggestions.map((s, idx) => (
                              <TouchableOpacity
                                key={idx}
                                style={{ backgroundColor: '#E0E7FF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, margin: 2 }}
                                onPress={() => setComment(comment ? comment + ' ' + s : s)}
                              >
                                <Text style={{ color: '#6366F1', fontSize: 13 }}>{s}</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      )}
                      <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 8 }}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <TouchableOpacity key={star} onPress={() => setRating(star)}>
                            <Text style={{ fontSize: 32, color: rating >= star ? '#FFD700' : '#ccc', marginHorizontal: 2 }}>★</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <Text style={{ fontSize: 14, color: '#888', marginTop: 8, marginBottom: 4 }}>Quick Compliments (tap to add):</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                        {COMPLIMENTS.map((c) => (
                          <TouchableOpacity
                            key={c}
                            style={{ backgroundColor: selectedCompliments.includes(c) ? '#fff' : '#F3E8FF', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 4, margin: 4, borderWidth: selectedCompliments.includes(c) ? 1.5 : 0, borderColor: selectedCompliments.includes(c) ? colors.success : 'transparent' }}
                            onPress={() => handleCompliment(c)}
                          >
                            <Text style={{ color: selectedCompliments.includes(c) ? colors.success : '#7C3AED', fontWeight: 'bold', fontSize: 13 }}>{c}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <View style={{ backgroundColor: '#F3F4F6', borderRadius: 10, marginTop: 8, padding: 8 }}>
                        <Text style={{ color: '#888', fontSize: 13, marginBottom: 2 }}>Write your compliments or feedback here...</Text>
                        <TextInput
                          style={{ minHeight: 40, color: '#333', fontSize: 15 }}
                          multiline
                          value={comment}
                          onChangeText={setComment}
                          placeholder="Type here..."
                        />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
                        <TouchableOpacity onPress={() => setReviewTarget(null)} style={{ marginRight: 16, paddingVertical: 8, paddingHorizontal: 16 }}>
                          <Text style={{ color: '#FF4D4F', fontWeight: 'bold' }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={handleSubmitFeedback}
                          style={{ backgroundColor: colors.success, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 24, opacity: submitting || !rating ? 0.6 : 1 }}
                          disabled={submitting || !rating}
                        >
                          <Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </Modal>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
    </>
  );
}
