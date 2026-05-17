import React from 'react';
import { Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { View, Text, ScrollView, TouchableOpacity, FlatList, Image, Modal, SafeAreaView, TextInput, Pressable } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { styles } from './styles';
import { useTheme } from '../../theme/ThemeContext';
// Add navigation prop type
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';


type MenuItem = {
  id: string;
  name: string;
  price: number;
  category: string;
  image?: string;
  available?: boolean;
  quantity?: number;
};

type Order = {
  id: string;
  items: MenuItem[];
  totalPrice: number;
  status: 'Pending' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled' | 'Canceled';
  timestamp: string;
  token_number?: string | number;
};
interface HomeTabProps {
  superCoins: number;
  orders: Order[];
  closingCountdown: string;
  openingTime: string;
  closingTime: string;
  isOpen: boolean;
  menuItems: MenuItem[];
  addToCart: (item: MenuItem) => void;
  openDrawer: () => void;
  onViewAllMenu: () => void;
  navigation: NativeStackNavigationProp<RootStackParamList, any>;
  userName: string;
  userAvatar: string;
  role?: string;
  loading?: boolean;
  wishlistItems: string[];
  onWishlistToggle: (item: MenuItem) => void;
  onWishlistTab?: () => void;
  notifModalVisible: boolean;
  setNotifModalVisible: (v: boolean) => void;
}

const HomeTab: React.FC<HomeTabProps & { setActiveTab?: (tab: string) => void }> = ({
  superCoins,
  orders,
  closingCountdown,
  openingTime,
  closingTime,
  isOpen,
  menuItems,
  addToCart,
  openDrawer,
  onViewAllMenu,
  navigation,
  userName,
  userAvatar,
  role = '',
  loading = false,
  wishlistItems,
  onWishlistToggle,
  onWishlistTab,
  setActiveTab,
  notifModalVisible,
  setNotifModalVisible,
}) => {
  const [receiptOrder, setReceiptOrder] = React.useState<Order | null>(null);
  const { colors, isDark, toggleTheme } = useTheme();
  const [seatReservations, setSeatReservations] = React.useState<any[]>([]);

  const [search, setSearch] = React.useState('');

  // Search logic: filter menuItems by search
  const filteredMenuItems = search.trim()
    ? menuItems.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.category && item.category.toLowerCase().includes(search.toLowerCase()))
      )
    : menuItems;
  // Count all notifications: only today's orders not completed
  const notifCount = orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp)).length;

  // Debug: log on mount
  React.useEffect(() => {
    console.log('[DEBUG] HomeTab mounted. notifCount:', notifCount, 'isDark:', isDark);
  }, []);

  // Fetch all seat reservations for the current user
  React.useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data, error } = await supabase
          .from('seat_reservations')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        if (!error && data) setSeatReservations(data);
      } catch {}
    })();
  }, []);

          <Text style={{ fontSize: 26 }}>{isDark ? '🌙' : '🌞'}</Text>
  function isToday(dateString: string) {
    if (!dateString) return false;
    const d = new Date(dateString);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }

  // Helper to find seat reservation for an order
  function getSeatReservationForOrder(orderId: string) {
    return seatReservations.find(
      (res: any) => res.order_id && res.order_id === orderId
    );
  }


  return (
    <>
      {/* Notification Modal - moved outside ScrollView at the bottom of the file */}
      <ScrollView style={[styles.content, { backgroundColor: colors.background }]}> 
            {/* ...existing code... */}
            {/* Notification Modal - moved here to be outside ScrollView */}
            <Modal
              visible={notifModalVisible}
              animationType="slide"
              transparent={true}
              onRequestClose={() => setNotifModalVisible(false)}
            >
              <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }} onPress={() => setNotifModalVisible(false)} />
              <View style={{ position: 'absolute', left: 0, right: 0, top: 80, marginHorizontal: 20, backgroundColor: colors.surface, borderRadius: 18, padding: 20, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8, maxHeight: '60%' }}>
                <Text style={{ fontWeight: 'bold', fontSize: 20, color: colors.primary, marginBottom: 10 }}>Notifications</Text>
                {orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp)).length === 0 ? (
                  <Text style={{ color: colors.textSecondary, textAlign: 'center', marginVertical: 20 }}>No new notifications</Text>
                ) : (
                  <ScrollView style={{ maxHeight: 260 }}>
                    {orders.filter(o => o.status !== 'Completed' && isToday(o.timestamp)).map((order, idx) => {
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
                            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{order.items && order.items.length > 0 ? order.items.map(i => i.name || 'Item').join(', ') : 'Item'}</Text>
                            <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 13 }}>{statusLabel}</Text>
                          </View>
                          <TouchableOpacity onPress={async () => {
                            // Fetch full order, order_items, and seat reservation for detailed receipt
                            try {
                              const { data: orderData, error: orderError } = await supabase
                                .from('orders')
                                .select('id, token_number, total_price, status, created_at, payment_id, order_type, seat_number, requested_time, total_supercoins_used')
                                .eq('id', order.id)
                                .single();
                              if (orderError || !orderData) throw orderError || new Error('Order not found');

                              const { data: itemsData, error: itemsError } = await supabase
                                .from('order_items')
                                .select('menu_item_id, price, qty, menu_items(name)')
                                .eq('order_id', order.id);
                              if (itemsError) throw itemsError;

                              // Flatten items with name
                              const items = (itemsData || []).map((i: any) => ({
                                name: i.menu_items?.name || 'Item',
                                price: i.price,
                                quantity: i.qty,
                              }));

                              // Fetch seat reservation if any
                              const { data: seatRes, error: seatErr } = await supabase
                                .from('seat_reservations')
                                .select('seat_number, timeSlot, reservation_time_slot')
                                .eq('order_id', order.id)
                                .maybeSingle();
                              // Compose receipt fields
                              const orderType = orderData.order_type || (seatRes ? 'reservation' : 'parcel');
                              const seatNumber = seatRes?.seat_number || orderData.seat_number || undefined;
                              const timeSlot = seatRes?.timeSlot || seatRes?.reservation_time_slot || orderData.requested_time || undefined;
                              const receipt = {
                                orderId: typeof orderData.id === 'string' ? orderData.id.slice(-6) : orderData.id,
                                tokenNumber: orderData.token_number,
                                items,
                                total: orderData.total_price,
                                paymentId: orderData.payment_id || 'N/A',
                                date: orderData.created_at ? new Date(orderData.created_at).toLocaleString() : '',
                                coinsUsed: orderData.total_supercoins_used || 0,
                                coinsEarned: undefined, // Not tracked in DB, can be omitted or calculated if needed
                                seatNumber: orderType === 'reservation' ? seatNumber : undefined,
                                timeSlot: timeSlot || 'ASAP',
                                orderType,
                                status: orderData.status,
                              };
                              setReceiptOrder(receipt as any);
                              setNotifModalVisible(false);
                            } catch (err) {
                              Alert.alert('Error', 'Failed to load full receipt. Please try again.');
                            }
                          }} style={{ marginLeft: 8, padding: 6 }}>
                            <Text style={{ color: colors.primary, fontSize: 16, fontWeight: 'bold' }}>View</Text>
                          </TouchableOpacity>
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
      {/* Top Greeting, Profile, Dark/Light Toggle */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 24,
        marginBottom: 12,
        marginHorizontal: 10,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: colors.surface,
        borderRadius: 18,
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
      }}>
        <Text style={{ fontSize: 24, fontWeight: 'bold', color: colors.success, letterSpacing: 0.2 }}>Hi, {typeof userName === 'string' && userName.length > 0 ? userName.split(' ')[0] : 'User'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => {
              console.log('Bell pressed');
              setNotifModalVisible(true);
            }}
            style={{ marginRight: 10, padding: 6 }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Show notifications"
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 32, marginRight: 2 }}>🔔</Text>
            {notifCount > 0 && (
              <View style={{
                position: 'absolute',
                top: 2,
                right: 2,
                backgroundColor: colors.success,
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
          <TouchableOpacity
            onPress={toggleTheme}
            style={{ marginRight: 10, padding: 6 }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Toggle dark/light mode"
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 32 }}>{isDark ? '🌙' : '🌞'}</Text>
          </TouchableOpacity>
          {userAvatar ? (
            <Image source={{ uri: userAvatar }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.success, marginLeft: 2 }} />
          ) : (
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginLeft: 2 }}>
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 20 }}>{userName ? userName[0].toUpperCase() : 'U'}</Text>
            </View>
          )}
        </View>
      </View>
      {/* Space after header row */}
      <View style={{ height: 14 }} />
      {/* Space after header row */}
      <View style={{ height: 12 }} />

      {/* Search Bar */}
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.surface,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: colors.success,
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}>
          <Text style={{ fontSize: 20, color: colors.success, marginRight: 8 }}>🔍</Text>
          <TextInput
            style={{ flex: 1, color: colors.text, fontSize: 16, padding: 0 }}
            placeholder="Search meals, desserts, drinks..."
            placeholderTextColor={colors.textSecondary}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
        </View>
      </View>
      {/* Space after search bar */}
      <View style={{ height: 10 }} />
      {/* Space after search bar */}
      <View style={{ height: 10 }} />

      {/* Welcome Card */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: 14,
        marginHorizontal: 16,
        marginBottom: 12,
        padding: 16,
        borderLeftWidth: 5,
        borderLeftColor: colors.success,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.success, fontWeight: 'bold', fontSize: 16 }}>
            {role === 'CollegeStaff'
              ? 'Welcome to College Staff Dashboard'
              : role === 'Student'
                ? 'Welcome to Student Homepage'
                : 'Welcome'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14, marginTop: 4 }}>What would you like to eat today?</Text>
        </View>
      </View>
      {/* Space after welcome card */}
      <View style={{ height: 10 }} />
      {/* Space after welcome card */}
      <View style={{ height: 10 }} />

      {/* Banner Carousel Section (multiple banners, scrollable) */}
      <BannerCarousel />

      {/* Popular Picks (was Quick Order) */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>⭐ Popular Picks</Text>
          <TouchableOpacity onPress={onViewAllMenu}>
            <Text style={[styles.viewAll, { backgroundColor: colors.success, color: '#fff', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4, overflow: 'hidden', fontWeight: 'bold' }]}>See All →</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontSize: 13, fontWeight: 'normal', marginBottom: 16 }]}>Trending items this week</Text>
        <FlatList
          data={search.trim() ? filteredMenuItems : filteredMenuItems.slice(0, 5)}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingLeft: 16, paddingRight: 8 }}
          renderItem={({ item }) => (
            <View style={{ width: 150, marginRight: 12, backgroundColor: colors.surface, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
              <View style={{ width: '100%', height: 90, backgroundColor: '#eee' }}>
                {item.image ? (
                  <Image source={{ uri: item.image }} style={{ width: '100%', height: 90, resizeMode: 'cover' }} />
                ) : (
                  <Text style={{ fontSize: 36, textAlign: 'center', marginTop: 20 }}>
                    {item.category === 'Rice' ? '🍚' : item.category === 'Starters' ? '🥘' : '🍽️'}
                  </Text>
                )}
                {/* Wishlist Heart */}
                <TouchableOpacity
                  style={{ position: 'absolute', top: 8, right: 8, backgroundColor: colors.surface, borderRadius: 12, padding: 2, elevation: 2 }}
                  onPress={() => {
                    onWishlistToggle(item);
                    if (onWishlistTab) {
                      onWishlistTab();
                    } else if (onViewAllMenu) {
                      onViewAllMenu();
                    }
                  }}
                >
                  <Text style={{ fontSize: 18, color: colors.success }}>
                    {wishlistItems?.includes(item.id) ? '❤️' : '🤍'}
                  </Text>
                </TouchableOpacity>
                {/* Category Label */}
                {item.category ? (
                  <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: colors.success, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>{item.category.toUpperCase().slice(0, 8)}</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ padding: 10 }}>
                <Text numberOfLines={1} style={{ fontWeight: 'bold', fontSize: 14, color: colors.text }}>{item.name}</Text>
                <Text style={{ color: colors.success, fontWeight: 'bold', fontSize: 15 }}>₹{item.price}</Text>
                <TouchableOpacity onPress={() => { addToCart(item); setSearch(''); }} style={{ position: 'absolute', right: 10, bottom: 10, backgroundColor: colors.success, borderRadius: 16, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: 20, fontWeight: 'bold' }}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          keyExtractor={(item) => item.id}
        />
      </View>

      {/* Open Now Card - dynamic business hours and open/closed state */}
      <View style={{ backgroundColor: colors.surface, borderRadius: 16, marginHorizontal: 16, marginTop: 18, marginBottom: 16, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2, borderWidth: 1, borderColor: colors.border }}>
        <View>
          <Text style={{ color: isOpen ? colors.success : '#ef4444', fontWeight: 'bold', fontSize: 16 }}>● {isOpen ? 'Open Now' : 'Closed'}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{openingTime} - {closingTime}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: 'bold' }}>{isOpen ? 'CLOSES IN' : 'OPENS IN'}</Text>
          <Text style={{ color: isOpen ? colors.success : '#ef4444', fontWeight: 'bold', fontSize: 17 }}>{closingCountdown || (isOpen ? '—' : 'Closed')}</Text>
        </View>
      </View>

      {/* Quick Access - vector icons only */}
      <View style={{ marginHorizontal: 16, marginBottom: 18 }}>
        <Text style={{ fontWeight: 'bold', fontSize: 15, color: colors.textSecondary, marginBottom: 8 }}>Quick Access</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {/* Row 1 */}
          <View style={{ width: '32%', marginBottom: 14 }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={onViewAllMenu}
            >
              <MaterialCommunityIcons name="silverware-fork-knife" size={28} color={colors.success} style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>MENU</Text>
            </TouchableOpacity>
          </View>
          <View style={{ width: '32%', marginBottom: 14 }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={() => setActiveTab ? setActiveTab('orders') : null}
            >
              <MaterialCommunityIcons name="clipboard-list" size={28} color="#2563eb" style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>ORDERS</Text>
            </TouchableOpacity>
          </View>
          <View style={{ width: '32%', marginBottom: 14 }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={() => setActiveTab ? setActiveTab('supercoins') : null}
            >
              <MaterialCommunityIcons name="star" size={28} color="#f59e42" style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>LOYALTY</Text>
            </TouchableOpacity>
          </View>
          {/* Row 2 */}
          <View style={{ width: '32%' }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={() => { if (onWishlistTab) { onWishlistTab(); } else if (setActiveTab) { setActiveTab('wishlist'); } }}
            >
              <MaterialCommunityIcons name="heart" size={28} color="#ef4444" style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>WISHLIST</Text>
            </TouchableOpacity>
          </View>
          <View style={{ width: '32%' }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={() => setActiveTab ? setActiveTab('feedback') : null}
            >
              <MaterialCommunityIcons name="message-text" size={28} color="#22c55e" style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>FEEDBACK</Text>
            </TouchableOpacity>
          </View>
          <View style={{ width: '32%' }}>
            <TouchableOpacity
              style={{ backgroundColor: colors.surface, borderRadius: 14, width: '100%', height: 70, alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, borderWidth: 1, borderColor: colors.border }}
              onPress={() => setActiveTab ? setActiveTab('profile') : null}
            >
              <MaterialCommunityIcons name="account-circle" size={28} color="#6366f1" style={{ marginBottom: 2 }} />
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: 'bold' }}>PROFILE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Recent Orders - screenshot style */}
      <View style={{ marginHorizontal: 0, marginBottom: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 16, marginBottom: 8 }}>
          <Text style={{ fontSize: 18, marginRight: 6 }}>📦</Text>
          <Text style={{ fontWeight: 'bold', fontSize: 16, color: colors.text }}>Recent Orders</Text>
        </View>
        {orders.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: 24 }}>
            <Text style={{ color: colors.textSecondary }}>No Orders Yet</Text>
          </View>
        ) : (
          orders.slice(0, 3).map((order, idx) => {
            // Status badge color and label
            let statusColor = '#F59E0B', statusBg = '#FFF7E6', statusLabel = 'Pending', statusIcon = '⏳';
            if (order.status === 'Completed') {
              statusColor = '#22c55e';
              statusBg = '#E6F9F0';
              statusLabel = 'Completed';
              statusIcon = '✔️';
            } else if (order.status === 'Ready') {
              statusColor = '#10b981';
              statusBg = '#ECFDF5';
              statusLabel = 'Ready';
              statusIcon = '✅';
            } else if (order.status === 'Preparing') {
              statusColor = '#6366f1';
              statusBg = '#EEF2FF';
              statusLabel = 'Preparing';
              statusIcon = '🍳';
            } else if (order.status === 'Cancelled' || order.status === 'Canceled') {
              statusColor = '#ef4444';
              statusBg = '#FEE2E2';
              statusLabel = 'Cancelled';
              statusIcon = '❌';
            }

            return (
              <View key={order.id ? String(order.id) : idx} style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                marginHorizontal: 12,
                marginBottom: 18,
                padding: 0,
                shadowColor: '#000',
                shadowOpacity: 0.06,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
                elevation: 2,
                borderWidth: 1,
                borderColor: statusColor, // highlight border with status color
                position: 'relative',
                overflow: 'visible',
              }}>
                {/* Status badge overlaps border, as in screenshot */}
                <View style={{ position: 'absolute', top: -18, right: 0, zIndex: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: statusBg, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1.5, borderColor: statusColor, minWidth: 90, justifyContent: 'center', shadowColor: statusColor, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 }}>
                    {order.status === 'Completed' ? (
                      <>
                        <Text style={{ fontSize: 18, color: statusColor, marginRight: 6 }}>✔️</Text>
                        <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 15 }}>Completed</Text>
                      </>
                    ) : (
                      <>
                        <Text style={{ fontSize: 16, color: statusColor, marginRight: 6 }}>{statusIcon}</Text>
                        <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 13 }}>{statusLabel}</Text>
                      </>
                    )}
                  </View>
                </View>
                {/* Card content */}
                <View style={{ padding: 18, paddingTop: 18, paddingRight: 18 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 2 }}>
                    <View>
                      <Text style={{ fontWeight: 'bold', fontSize: 15, color: colors.text }}>Order #{order.token_number ?? order.id}</Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{order.timestamp ? new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: '#222', fontWeight: 'bold', fontSize: 17 }}>₹{order.totalPrice}</Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2, textAlign: 'right' }}>{order.items.length} {order.items.length === 1 ? 'item' : 'items'}</Text>
                    </View>
                  </View>
                  <View style={{ backgroundColor: colors.surface, borderRadius: 8, marginTop: 6, marginBottom: 8, paddingVertical: 7, paddingHorizontal: 10, minHeight: 28, justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: 'bold' }} numberOfLines={2}>
                      {order.items && order.items.length > 0 ? order.items.map(i => i.name || 'Item').join(', ') : 'Item'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={{ marginTop: 2, flexDirection: 'row', alignItems: 'center' }}
                    onPress={() => {
                      // Prepare receipt if available, else fallback to order fields
                      const receipt = (order && 'receipt' in order && (order as any).receipt) ? (order as any).receipt : null;
                      navigation.navigate('OrderToken', {
                        orderId: order.id,
                        tokenNumber: order.token_number ?? (receipt ? receipt.tokenNumber : undefined),
                        receipt,
                      });
                    }}
                  >
                    <Text style={{ color: '#7C3AED', fontWeight: 'bold', fontSize: 15, textDecorationLine: 'underline' }}>View Details</Text>
                    <Text style={{ color: '#7C3AED', fontSize: 18, marginLeft: 2 }}>→</Text>
                  </TouchableOpacity>
                      {/* Order Receipt Modal */}
                      <Modal
                        visible={!!receiptOrder}
                        animationType="slide"
                        transparent={true}
                        onRequestClose={() => setReceiptOrder(null)}
                      >
                        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }} onPress={() => setReceiptOrder(null)} />
                        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 24, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8, maxHeight: '80%' }}>
                          {receiptOrder && (() => {
                            // Use full receipt if available (from Payment/OrderToken), else fallback to order fields
                            const receipt = (receiptOrder && 'receipt' in receiptOrder && (receiptOrder as any).receipt) ? (receiptOrder as any).receipt : null;
                            const reservation = getSeatReservationForOrder(receiptOrder.id);
                            const orderType = receipt?.orderType || (receiptOrder && 'orderType' in receiptOrder && (receiptOrder as any).orderType) || (reservation ? 'Reservation' : 'Parcel');
                            const seatNumber = receipt?.seatNumber || (reservation ? (reservation.seat_number || reservation.seatNumber) : ((receiptOrder && 'seatNumber' in receiptOrder && (receiptOrder as any).seatNumber) || null));
                            let pickupTime = receipt?.timeSlot || 'ASAP';
                            if (!receipt?.timeSlot) {
                              if (reservation && (reservation.timeSlot || reservation.reservation_time_slot)) {
                                pickupTime = reservation.timeSlot || reservation.reservation_time_slot;
                              } else if (receiptOrder && 'timeSlot' in receiptOrder && (receiptOrder as any).timeSlot) {
                                pickupTime = (receiptOrder as any).timeSlot;
                              } else if (receiptOrder && 'pickupTime' in receiptOrder && (receiptOrder as any).pickupTime) {
                                pickupTime = (receiptOrder as any).pickupTime;
                              }
                            }
                            const paymentId = receipt?.paymentId || (receiptOrder && 'paymentId' in receiptOrder && (receiptOrder as any).paymentId);
                            const coinsUsed = receipt?.coinsUsed;
                            const coinsEarned = receipt?.coinsEarned;
                            const items = receipt?.items || receiptOrder.items;
                            const total = receipt?.total || receiptOrder.totalPrice;
                            const date = receipt?.date || (receiptOrder.timestamp ? new Date(receiptOrder.timestamp).toLocaleString() : '');
                            // Status badge color and label
                            let statusColor = '#F59E0B', statusBg = '#FFF7E6', statusLabel = 'Pending';
                            if (receiptOrder.status === 'Completed') {
                              statusColor = '#22c55e';
                              statusBg = '#E6F9F0';
                              statusLabel = 'Completed';
                            } else if (receiptOrder.status === 'Ready') {
                              statusColor = '#10b981';
                              statusBg = '#ECFDF5';
                              statusLabel = 'Ready';
                            } else if (receiptOrder.status === 'Preparing') {
                              statusColor = '#6366f1';
                              statusBg = '#EEF2FF';
                              statusLabel = 'Preparing';
                            }
                            return (
                              <>
                                <View style={{ alignItems: 'center', marginBottom: 12 }}>
                                  <View style={{ backgroundColor: '#E9E5FF', borderRadius: 16, padding: 16, marginBottom: 8 }}>
                                    <Text style={{ fontSize: 48, textAlign: 'center' }}>✅</Text>
                                  </View>
                                  <Text style={{ fontWeight: 'bold', fontSize: 22, color: '#7C3AED', marginBottom: 2, textAlign: 'center' }}>Order Confirmed!</Text>
                                  <Text style={{ color: '#888', fontSize: 14, textAlign: 'center' }}>Your order has been placed successfully</Text>
                                </View>
                                <View style={{ backgroundColor: colors.surface, borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: colors.border }}>
                                  <Text style={{ fontWeight: 'bold', fontSize: 17, color: colors.text, marginBottom: 8 }}>Receipt</Text>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Order ID:</Text>
                                    <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{
                                      receipt?.orderId
                                      || (typeof receiptOrder?.id === 'string' ? receiptOrder.id.slice(0, 8) : receiptOrder?.id)
                                      || 'N/A'
                                    }</Text>
                                  </View>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Token Number:</Text>
                                    <Text style={{ color: '#7C3AED', fontWeight: 'bold', fontSize: 15 }}>#{receipt?.tokenNumber ?? receiptOrder?.token_number ?? ''}</Text>
                                  </View>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Order Type:</Text>
                                    <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{orderType}</Text>
                                  </View>
                                  {seatNumber && (
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                      <Text style={{ color: '#888', fontSize: 14 }}>Seat Number:</Text>
                                      <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{seatNumber}</Text>
                                    </View>
                                  )}
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Pickup Time:</Text>
                                    <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{pickupTime}</Text>
                                  </View>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Date:</Text>
                                    <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{date}</Text>
                                  </View>
                                  {paymentId && (
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                                      <Text style={{ color: '#888', fontSize: 14 }}>Payment ID:</Text>
                                      <Text style={{ color: colors.text, fontWeight: 'bold', fontSize: 14 }}>{paymentId}</Text>
                                    </View>
                                  )}
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2, alignItems: 'center' }}>
                                    <Text style={{ color: '#888', fontSize: 14 }}>Status:</Text>
                                    <View style={{ backgroundColor: statusBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, marginLeft: 4, minWidth: 60, alignItems: 'center' }}>
                                      <Text style={{ color: statusColor, fontWeight: 'bold', fontSize: 13 }}>{statusLabel}</Text>
                                    </View>
                                  </View>
                                  <View style={{ height: 1, backgroundColor: '#eee', marginVertical: 8 }} />
                                  <Text style={{ fontWeight: 'bold', fontSize: 15, color: colors.text, marginBottom: 4 }}>Order Items</Text>
                                  {items.map((item: any, idx: number) => (
                                    <View key={item.id ? item.id + idx : idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                                      <Text style={{ color: colors.text, fontSize: 14 }}>{item.name}</Text>
                                      <Text style={{ color: colors.text, fontSize: 14 }}>₹{item.price}</Text>
                                      <Text style={{ color: '#888', fontSize: 13 }}>Qty: {item.quantity}</Text>
                                    </View>
                                  ))}
                                  <View style={{ height: 1, backgroundColor: '#eee', marginVertical: 8 }} />
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={{ fontWeight: 'bold', fontSize: 17, color: colors.text }}>Total Amount</Text>
                                    <Text style={{ fontWeight: 'bold', fontSize: 20, color: '#7C3AED' }}>₹{
                                      typeof total === 'number' && !isNaN(total)
                                        ? total
                                        : typeof receipt?.total === 'number' && !isNaN(receipt?.total)
                                          ? receipt.total
                                          : typeof receiptOrder?.totalPrice === 'number' && !isNaN(receiptOrder.totalPrice)
                                            ? receiptOrder.totalPrice
                                            : 'N/A'
                                    }</Text>
                                  </View>
                                  {typeof coinsUsed === 'number' && (
                                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>SuperCoins Used: {coinsUsed}</Text>
                                  )}
                                  {typeof coinsEarned === 'number' && (
                                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>SuperCoins Earned: {coinsEarned}</Text>
                                  )}
                                </View>
                                <TouchableOpacity onPress={() => setReceiptOrder(null)} style={{ alignSelf: 'center', marginTop: 2, paddingHorizontal: 24, paddingVertical: 10, backgroundColor: '#eee', borderRadius: 8 }}>
                                  <Text style={{ color: '#7C3AED', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
                                </TouchableOpacity>
                              </>
                            );
                          })()}
                        </View>
                      </Modal>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
    </>
  );
};

export { HomeTab };

// BannerCarousel component (final, screenshot-matching)
const BannerCarousel: React.FC = () => {
  const { colors } = useTheme();
  const bannerData = [
    {
      image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
      title: 'Fresh & Healthy',
      subtitle: 'Quality meals every day.'
    },
    {
      image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800',
      title: 'Tasty & Quick',
      subtitle: 'Ready in minutes.'
    },
    {
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800',
      title: 'Variety Everyday',
      subtitle: 'Try something new!'
    }
  ];
  const [activeIndex, setActiveIndex] = React.useState(0);
  const flatListRef = React.useRef<FlatList<any>>(null);
  return (
    <View style={{ marginBottom: 16 }}>
      <FlatList
        ref={flatListRef}
        data={bannerData}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToAlignment="center"
        contentContainerStyle={{ paddingHorizontal: 16 }}
        keyExtractor={(_, idx) => idx.toString()}
        onMomentumScrollEnd={e => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / (e.nativeEvent.layoutMeasurement.width || 1));
          setActiveIndex(idx);
        }}
        renderItem={({ item }) => (
          <View style={{ width: 360, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface, elevation: 3, marginRight: 12 }}>
            <Image
              source={{ uri: item.image }}
              style={{ width: '100%', height: 120, resizeMode: 'cover' }}
            />
            <View style={{ position: 'absolute', left: 16, bottom: 16, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success, marginRight: 8 }} />
              <View>
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{item.title}</Text>
                <Text style={{ color: '#fff', fontSize: 13 }}>{item.subtitle}</Text>
              </View>
            </View>
          </View>
        )}
        snapToInterval={372}
        decelerationRate="fast"
      />
      {/* Pagination Dots */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
        {bannerData.map((_, idx) => (
          <View
            key={idx}
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: idx === activeIndex ? colors.success : colors.border,
              marginHorizontal: 4,
            }}
          />
        ))}
      </View>
    </View>
  );
};

