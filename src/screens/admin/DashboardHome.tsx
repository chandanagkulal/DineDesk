  // Helper to check if a date is today
  function isToday(dateString: string) {
    if (!dateString) return false;
    const d = new Date(dateString);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
import React from 'react';
import { supabase } from '../../lib/supabase';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { Order } from './types';

type DashboardHomeProps = {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string) => void;
  onOpenDrawer: () => void;
  onQuickActionPress: (tabId: string) => void;
  pendingOrdersCount?: number;
};

export default function DashboardHome({ orders, onUpdateOrderStatus, onOpenDrawer, onQuickActionPress, pendingOrdersCount = 0 }: DashboardHomeProps) {
  const { colors } = useTheme();
  const [feedbacks, setFeedbacks] = React.useState<any[]>([]);
  const [seatReservations, setSeatReservations] = React.useState<any[]>([]);
  const [notifModalVisible, setNotifModalVisible] = React.useState(false);
  const [userNames, setUserNames] = React.useState<Record<string, string>>({});
  // Fetch user names from profiles table for orders
  React.useEffect(() => {
    const fetchUserNames = async () => {
      const userIds = Array.from(new Set((orders || []).map((o: Order) => o.userId).filter(Boolean)));
      if (userIds.length === 0) return;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name')
        .in('id', userIds);
      if (!error && data) {
        const map: Record<string, string> = {};
        data.forEach((profile: any) => {
          map[profile.id] = profile.name || '';
        });
        setUserNames(map);
      }
    };
    fetchUserNames();
  }, [orders]);

  // Helper: Calculate total revenue
  function getTotalRevenue() {
    if (!orders || !Array.isArray(orders)) return 0;
    return orders.reduce((sum: number, order: Order) => sum + (order.totalPrice || 0), 0);
  }

  // Helper: Count pending orders
  function getPendingOrders() {
    if (!orders || !Array.isArray(orders)) return 0;
    return orders.filter((o: Order) => o.status === 'Pending').length;
  }
  React.useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from('feedback')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);
        if (!error && data) setFeedbacks(data);
      } catch {}
    })();
  }, []);

  // Fetch seat reservations (latest 5)
  React.useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from('seat_reservations')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);
        if (!error && data) setSeatReservations(data);
      } catch {}
    })();
  }, []);
  return (
    <>
      <ScrollView style={[styles.content, { backgroundColor: colors.background }]}> 
        {/* Attractive Header with Shadow */}
        <View style={[styles.header, { backgroundColor: colors.surface }]}> 
          <View style={styles.headerTop}>
            {/* Notification Bell Only */}
            <TouchableOpacity 
              style={[styles.notificationBell, { backgroundColor: colors.primary, marginLeft: 'auto' }]}
              onPress={() => setNotifModalVisible(true)}
              accessibilityLabel="Notifications"
            >
              <Text style={styles.menuIcon}>🔔</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.headerContent}>
            <Text style={[styles.welcomeText, { color: colors.textSecondary }]}>Welcome to</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Admin Panel</Text>
            <Text style={[styles.headerSubtext, { color: colors.textSecondary }]}>Manage everything efficiently</Text>
          </View>
        {/* Stats Cards */}
        <View style={[styles.statsContainer, { paddingHorizontal: 0 }]}> 
          <View style={[styles.statCard, { backgroundColor: colors.surface, marginHorizontal: 12 }]}> 
            <View style={[styles.statIconCircle, { backgroundColor: '#10B98120' }]}> 
              <Text style={styles.statEmoji}>💰</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Revenue</Text>
              <Text style={[styles.statValue, { color: '#10B981' }]}>₹{typeof getTotalRevenue === 'function' ? getTotalRevenue() : '0'}</Text>
            </View>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, marginHorizontal: 12 }]}> 
            <View style={[styles.statIconCircle, { backgroundColor: '#8B5CF620' }]}> 
              <Text style={styles.statEmoji}>📦</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Orders</Text>
              <Text style={[styles.statValue, { color: colors.primary }]}>{orders.length}</Text>
            </View>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, marginHorizontal: 12 }]}> 
            <View style={[styles.statIconCircle, { backgroundColor: '#F59E0B20' }]}> 
              <Text style={styles.statEmoji}>⏳</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Pending</Text>
              <Text style={[styles.statValue, { color: colors.warning }]}>{typeof getPendingOrders === 'function' ? getPendingOrders() : '0'}</Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={[styles.quickActions, { paddingHorizontal: 0 }]}> 
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
          <View style={[styles.actionGrid, { gap: 12, justifyContent: 'space-between', flexWrap: 'wrap', flexDirection: 'row', paddingHorizontal: 8 }]}> 
            {[
              { id: 'orders', label: 'Orders', icon: '🧾', color: '#8B5CF6' },
              { id: 'menu', label: 'Menu', icon: '🍽️', color: '#10B981' },
              { id: 'addItems', label: 'Add Items', icon: '➕', color: '#EC4899' },
              { id: 'sales', label: 'Sales', icon: '📈', color: '#F59E0B' },
              { id: 'users', label: 'Users', icon: '👥', color: '#A78BFA' },
              { id: 'feedback', label: 'Feedback', icon: '⭐', color: '#F472B6' },
            ].map(action => (
              <TouchableOpacity 
                key={action.id} 
                style={[styles.actionCard, { backgroundColor: colors.surface, flexBasis: '47%', minWidth: 150, marginBottom: 16 }]}
                onPress={() => onQuickActionPress(action.id)}
              >
                <View style={[styles.actionIconCircle, { backgroundColor: action.color + '15' }]}> 
                  <Text style={styles.actionIcon}>{action.icon}</Text>
                </View>
                <Text style={[styles.actionLabel, { color: colors.text }]}>{action.label}</Text>
                <View style={[styles.actionAccent, { backgroundColor: action.color }]} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Orders */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Orders</Text>
            <Text style={[styles.viewAll, { color: colors.primary }]}>View All →</Text>
          </View>
          {orders.filter((o: Order) => o.status !== 'Completed').slice(0, 4).map((order: Order) => (
            <TouchableOpacity 
              key={order.id} 
              style={[styles.orderCard, { backgroundColor: colors.surface }]} 
              onPress={() => onUpdateOrderStatus(order.id)}
            >
              <View style={styles.orderHeader}>
                <View style={styles.orderLeft}>
                  <Text style={[styles.orderId, { color: colors.text }]}>Order #{order.tokenNumber ?? order.id}</Text>
                  <Text style={[styles.orderUser, { color: colors.textSecondary }]}>👤 {order.userName && order.userName !== 'User' ? order.userName : (userNames[order.userId] || 'Unknown')}</Text>
                </View>
                <View style={[
                  styles.statusBadge, 
                  { backgroundColor: order.status === 'Pending' ? colors.warning + '20' : order.status === 'Preparing' ? colors.primary + '20' : colors.success + '20' }
                ]}>
                  <Text style={[
                    styles.statusText,
                    { color: order.status === 'Pending' ? colors.warning : order.status === 'Preparing' ? colors.primary : colors.success }
                  ]}>{order.status}</Text>
                </View>
              </View>
              <View style={[styles.orderFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.orderTime, { color: colors.textSecondary }]}>🕐 {order.timestamp}</Text>
                <Text style={[styles.orderTotal, { color: colors.text }]}>₹{order.totalPrice}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ height: 100 }} />
        </View>
        {/* ...existing code... */}
      </ScrollView>
      {/* Notification Modal Overlay (user-style) */}
      {notifModalVisible && (
        <>
          <TouchableOpacity style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)', zIndex: 1000 }} onPress={() => setNotifModalVisible(false)} activeOpacity={1} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 80, marginHorizontal: 20, backgroundColor: colors.surface, borderRadius: 18, padding: 20, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8, maxHeight: '60%', zIndex: 1001 }}>
            <Text style={{ fontWeight: 'bold', fontSize: 20, color: colors.primary, marginBottom: 10 }}>Notifications</Text>
            {/* Orders, feedbacks, seat reservations notifications */}
            <ScrollView style={{ maxHeight: 260 }}>
              {/* Seat Reservations */}
              {seatReservations.map((res: any, idx: number) => (
                <View key={res.id || idx} style={{ backgroundColor: colors.background, borderRadius: 12, marginBottom: 12, padding: 12, borderWidth: 1, borderColor: colors.primary, flexDirection: 'column' }}>
                  <Text style={{ color: colors.primary, fontWeight: 'bold', fontSize: 15 }}>Seat Reservations</Text>
                  <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 15 }}>Seat #{res.seat_number || res.seatNumber}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Status: {res.status}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>At: {res.created_at ? new Date(res.created_at).toLocaleString() : ''}</Text>
                </View>
              ))}
              {/* Feedbacks */}
              {feedbacks.map((fb: any, idx: number) => (
                <View key={fb.id || idx} style={{ backgroundColor: colors.background, borderRadius: 12, marginBottom: 12, padding: 12, borderWidth: 1, borderColor: colors.warning, flexDirection: 'column' }}>
                  <Text style={{ color: colors.warning, fontWeight: 'bold', fontSize: 15 }}>Feedback</Text>
                  <Text style={{ color: colors.text, fontSize: 13 }}>{fb.comments || fb.message || ''}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>At: {fb.created_at ? new Date(fb.created_at).toLocaleString() : ''}</Text>
                </View>
              ))}
              {/* Orders */}
              {orders.filter((o: Order) => o.status !== 'Completed' && isToday(o.timestamp)).map((order: Order, idx: number) => {
                let statusColor = colors.warning, statusLabel = 'Pending', statusIcon = '⏳';
                if (order.status === 'Ready') {
                  statusColor = colors.success;
                  statusLabel = 'Ready';
                  statusIcon = '✅';
                } else if (order.status === 'Preparing') {
                  statusColor = colors.primary;
                  statusLabel = 'Preparing';
                  statusIcon = '🍳';
                } else if ((order.status as any) === 'Cancelled' || (order.status as any) === 'Canceled') {
                  statusColor = colors.danger;
                  statusLabel = 'Cancelled';
                  statusIcon = '❌';
                }
                return (
                  <View key={order.id ? String(order.id) : idx} style={{ backgroundColor: colors.background, borderRadius: 12, marginBottom: 12, padding: 12, borderWidth: 1, borderColor: statusColor, flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ fontSize: 22, marginRight: 10 }}>{statusIcon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 15 }}>Order #{order.tokenNumber ?? order.id}</Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{order.items && order.items.length > 0 ? order.items.map((i: any) => i.name || 'Item').join(', ') : 'Item'}</Text>
                      <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 13 }}>{statusLabel}</Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <TouchableOpacity onPress={() => setNotifModalVisible(false)} style={{ alignSelf: 'center', marginTop: 10, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: colors.primary, borderRadius: 8 }}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { 
    flex: 1, 
    paddingBottom: 70 
  },
  
  // Attractive Header with Shadow
  header: { 
    paddingHorizontal: 20, 
    paddingTop: 50, 
    paddingBottom: 24,
    elevation: 8,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  menuButton: { 
    width: 50, 
    height: 50, 
    borderRadius: 25, 
    justifyContent: 'center', 
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  menuIcon: { 
    fontSize: 22, 
    color: '#fff', 
    fontWeight: '700' 
  },
  notificationBell: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    position: 'relative',
  },
  bellIcon: {
    fontSize: 24,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  headerContent: {
    marginTop: 8,
  },
  welcomeText: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  headerTitle: { 
    fontSize: 32, 
    fontWeight: '900',
    letterSpacing: -1,
    marginBottom: 6,
  },
  headerSubtext: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },

  // Attractive Stats Cards
  statsContainer: { 
    paddingHorizontal: 16, 
    paddingTop: 24, 
    gap: 14,
  },
  statCard: { 
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18, 
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    marginBottom: 4,
  },
  statIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  statEmoji: { 
    fontSize: 28,
  },
  statInfo: {
    flex: 1,
  },
  statLabel: { 
    fontSize: 12, 
    fontWeight: '600',
    marginBottom: 6,
  },
  statValue: { 
    fontSize: 26, 
    fontWeight: '900',
    letterSpacing: -0.5,
  },

  // Attractive Quick Actions
  quickActions: { 
    paddingHorizontal: 16, 
    paddingTop: 28,
  },
  sectionTitle: { 
    fontSize: 20, 
    fontWeight: '800',
    marginBottom: 18,
    letterSpacing: -0.5,
  },
  actionGrid: { 
    flexDirection: 'row', 
    flexWrap: 'wrap', 
    gap: 14,
  },
  actionCard: { 
    width: '30.5%', 
    padding: 18,
    borderRadius: 18, 
    alignItems: 'center', 
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    position: 'relative',
    overflow: 'hidden',
  },
  actionIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  actionIcon: { 
    fontSize: 28,
  },
  actionLabel: { 
    fontSize: 11, 
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  actionAccent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },

  // Attractive Orders Section
  section: { 
    paddingHorizontal: 16, 
    paddingTop: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  viewAll: {
    fontSize: 13,
    fontWeight: '700',
  },
  orderCard: { 
    borderRadius: 18, 
    padding: 18, 
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  orderLeft: { 
    flex: 1,
  },
  orderId: { 
    fontSize: 15, 
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  orderUser: { 
    fontSize: 13,
    fontWeight: '500',
  },
  statusBadge: { 
    paddingHorizontal: 12, 
    paddingVertical: 6, 
    borderRadius: 12,
  },
  statusText: { 
    fontSize: 11, 
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  orderTime: {
    fontSize: 12,
    fontWeight: '500',
  },
  orderTotal: { 
    fontSize: 18, 
    fontWeight: '900',
    letterSpacing: -0.5,
  },
});
