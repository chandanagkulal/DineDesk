import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useToast } from '../../components/ToastContext';
import { useCart } from '../../navigation/RootNavigator';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  SafeAreaView,
  StatusBar,
  Alert,
  Image,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';
import { BottomNavigation } from '../../components/BottomNavigation';
import { SideDrawer } from '../../components/SideDrawer';
import { styles } from './styles';
import { HomeTab } from './HomeTab';
import { MenuTab } from './MenuTab';
import { OrdersTab } from './OrdersTab';
import SuperCoinsTab from './SuperCoinsTab';
import { ProfileTab } from './ProfileTab';
import { WishlistTab } from './WishlistTab';
import { CartScreenWrapper } from '../../navigation/RootNavigator';
import FeedbackScreen from './FeedbackScreen';

// FeedbackTabWrapper to fetch userId and render FeedbackScreen
const FeedbackTabWrapper: React.FC = () => {
  const [userId, setUserId] = React.useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);
    })();
  }, []);
  if (!userId) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text>Loading...</Text></View>;
  return <FeedbackScreen userId={userId} />;
};

interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  image?: string;
  available?: boolean;
}

interface CartItem extends MenuItem {
  quantity: number;
}

interface Order {
  id: string;
  items: CartItem[];
  totalPrice: number;
  status: 'Pending' | 'Preparing' | 'Ready' | 'Completed';
  timestamp: string;
}

export default function UserDashboard({ navigation, route }: any) {
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const { colors, isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('home');
  const [drawerVisible, setDrawerVisible] = useState(false);
  const { cart, setCart } = useCart();
  const isFirstLoad = useRef(true);
  // Loyalty coins (super coins) state
  const [superCoins, setSuperCoins] = useState(0);
  const [userProfile, setUserProfile] = useState<{ name?: string; avatar_url?: string; role?: string; email?: string } | null>(null);

  // Fetch user profile for greeting, avatar, role, and email
  const fetchUserProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: profileData } = await supabase
      .from('profiles')
      .select('name,avatar_url,role')
      .eq('id', user.id)
      .single();
    if (profileData) setUserProfile({ ...profileData, email: user.email || '' });
    else setUserProfile({ name: user.user_metadata?.full_name || user.email || '', avatar_url: undefined, role: undefined, email: user.email });
  };

  // Fetch wishlist from Supabase
  const fetchWishlist = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error } = await supabase
      .from('wishlist')
      .select('menu_item_id')
      .eq('user_id', user.id);
    if (!error && data) {
      setWishlistItems(data.map((row: any) => row.menu_item_id));
    } else {
      setWishlistItems([]);
    }
  };

  useEffect(() => {
    fetchUserProfile();
    fetchWishlist();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchUserProfile();
      fetchWishlist();
    }, [])
  );
  const [openingTime, setOpeningTime] = useState('08:00 AM');
  const [closingTime, setClosingTime] = useState('08:00 PM');
  const [closingCountdown, setClosingCountdown] = useState<string>('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  // Calculate isOpen based on openingTime and closingTime
  const isOpen = useMemo(() => {
    try {
      const now = new Date();
      const parseTime = (timeStr: string) => {
        const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return null;
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hours !== 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        return { hours, minutes };
      };
      const open = parseTime(openingTime);
      const close = parseTime(closingTime);
      if (!open || !close) return false;
      const openDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), open.hours, open.minutes, 0, 0);
      let closeDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), close.hours, close.minutes, 0, 0);
      // If closing time is less than or equal to opening time, assume closing is next day (overnight canteen)
      if (closeDate <= openDate) {
        closeDate.setDate(closeDate.getDate() + 1);
      }
      // If now is before opening, but after midnight, and closing is next day, treat as open if after midnight but before close
      if (now >= openDate && now < closeDate) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [openingTime, closingTime]);
    // Fetch opening and closing times from Supabase
    useEffect(() => {
      (async () => {
        const { data, error } = await supabase
          .from('business_settings')
          .select('opening_time, closing_time')
          .order('updated_at', { ascending: false })
          .limit(1)
          .single();
        if (!error && data) {
          if (data.opening_time) setOpeningTime(data.opening_time);
          if (data.closing_time) setClosingTime(data.closing_time);
        }
      })();
    }, []);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  // Food type filter: 'all' | 'veg' | 'nonveg'
  const [foodTypeFilter, setFoodTypeFilter] = useState<'all' | 'veg' | 'nonveg'>('all');

  const addToCart = (item: MenuItem) => {
    if (!item || !item.id) return;
    const existingItem = cart.find((cartItem: CartItem) => cartItem.id === item.id);
    if (existingItem) {
      setCart(
        cart.map((cartItem: CartItem) =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: Math.max(1, cartItem.quantity + 1) }
            : cartItem
        )
      );
    } else {
      setCart([...cart, { ...item, quantity: 1 }]);
    }
    setActiveTab('cart');
  };

  const removeFromCart = (itemId: string) => {
    setCart(cart.filter((item: CartItem) => item.id !== itemId));
  };

  const updateCartQuantity = (itemId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId);
    } else {
      setCart(
        cart.map((item: CartItem) =>
          item.id === itemId ? { ...item, quantity: Math.max(1, newQuantity) } : item
        )
      );
    }
  };


  // Cart loading/saving is now handled in CartProvider (RootNavigator)

  const getTotalPrice = () => {
    return cart.reduce((total: number, item: CartItem) => total + item.price * item.quantity, 0);
  };

  const placeOrder = async () => {
    Alert.alert('DEBUG', 'placeOrder called');
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items before placing an order');
      return;
    }
    const totalPrice = getTotalPrice();
    // Ask if user wants to reserve a seat
    Alert.alert(
      'Reserve a Seat?',
      'Would you like to reserve a seat along with your order?',
      [
        {
          text: 'No',
          onPress: () => {
            navigation.navigate('Payment', {
              items: cart.map((ci: CartItem) => ({ id: ci.id, name: ci.name, price: ci.price, quantity: ci.quantity })),
              totalPrice,
              superCoins,
            });
          },
          style: 'cancel',
        },
        {
          text: 'Yes',
          onPress: () => {
            navigation.navigate('SeatReservation', {
              items: cart.map((ci: CartItem) => ({ id: ci.id, name: ci.name, price: ci.price, quantity: ci.quantity })),
              totalPrice,
              superCoins,
            });
          },
        },
      ]
    );
  };

  const toggleWishlist = async (item: MenuItem) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const isInWishlist = wishlistItems.includes(item.id);

    if (isInWishlist) {
      await supabase
        .from('wishlist')
        .delete()
        .eq('user_id', user.id)
        .eq('menu_item_id', item.id);
      setWishlistItems(wishlistItems.filter(id => id !== item.id));
      showToast('Removed from wishlist.', 'info');
    } else {
      await supabase
        .from('wishlist')
        .insert({
          user_id: user.id,
          menu_item_id: item.id,
          item_name: item.name,
          item_price: item.price,
          item_image: item.image,
        });
      setWishlistItems([...wishlistItems, item.id]);
      showToast('Added to wishlist!', 'success');
    }
  };

  const logout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            navigation.replace('Login');
          },
        },
      ]
    );
  };

  useEffect(() => {
    // Handle return from Payment/Token screens to append new order and clear cart
    const params = route?.params;
    if (params?.newOrder) {
      setOrders((prev) => [params.newOrder as Order, ...prev]);
      // Show SuperCoins earned (handled in PaymentScreen)
      Alert.alert('Order Placed!', 'Thank you for your order.');
      // Only clear cart if a new order was actually created (i.e., payment was successful)
      setCart([]);
      // Also clear cart in Supabase
      (async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        await supabase
          .from('carts')
          .upsert({ user_id: user.id, cart_items: [] }, { onConflict: 'user_id' });
      })();
      // Clear params so it doesn't re-run
      navigation.setParams({ newOrder: undefined });
    }
    // Always fetch latest SuperCoins from Supabase
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: rewards, error } = await supabase
        .from('loyalty_rewards')
        .select('total_points')
        .eq('user_id', user.id)
        .single();
      if (!error && rewards && typeof rewards.total_points === 'number') {
        setSuperCoins(rewards.total_points);
      } else {
        setSuperCoins(0);
      }
    })();
  }, [route?.params]);

  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        setLoadingMenu(true);
        const { data, error } = await supabase.from('menu_items').select('*');
        if (error) {
          setMenuItems([]);
        } else if (data && data.length > 0) {
          const availableItems = data
            .filter((item: any) => item.available !== false)
            .map((item: any) => ({
              ...item,
              image: item.image_url || item.image || '',
            }));
          setMenuItems(availableItems);
        } else {
          setMenuItems([]);
        }
      } catch (e) {
        setMenuItems([]);
      } finally {
        setLoadingMenu(false);
      }
    };
    fetchMenuItems();
  }, []);

  // Fetch user's orders and subscribe to real-time updates
  // Expose a manual refresh function for child tabs
  const fetchOrders = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: ordersData } = await supabase
        .from('orders')
        .select('id,status,total_price,created_at,token_number,seat_number,order_type')
        .eq('user_id', user.id)
        // Do NOT filter out cancelled orders; show all
        .order('created_at', { ascending: false });
      const menuItemsMap = (menuItems || []).reduce((acc, item) => {
        acc[item.id] = item;
        return acc;
      }, {} as { [key: string]: any });
      if (ordersData && ordersData.length > 0) {
        const ordersWithItems = await Promise.all(
          ordersData.map(async (order) => {
            const { data: itemsData } = await supabase
              .from('order_items')
              .select('menu_item_id,name,price,qty')
              .eq('order_id', order.id);
            const items = (itemsData || []).map((item: any) => {
              let name = item.name;
              let category = '';
              if (menuItemsMap[item.menu_item_id]) {
                if (!name) name = menuItemsMap[item.menu_item_id].name;
                category = menuItemsMap[item.menu_item_id].category || '';
              }
              return {
                id: item.menu_item_id,
                name: name || 'Item',
                price: Number(item.price || 0),
                quantity: item.qty || 1,
                category,
              };
            });
            return {
              id: order.id,
              items,
              totalPrice: Number(order.total_price || 0),
              status: order.status,
              timestamp: order.created_at,
              token_number: order.token_number,
              seatNumber: order.seat_number,
              orderType: order.order_type,
            };
          })
        );
        setOrders(ordersWithItems);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  };

  useEffect(() => {
    if (!menuItems || menuItems.length === 0) return;
    let channel: any;
    fetchOrders();
    // Real-time subscription
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      channel = supabase
        .channel('user-orders-realtime')
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${user.id}`
        }, () => {
          console.log('📡 Order updated, refreshing...');
          fetchOrders();
        })
        .subscribe();
    })();
    return () => {
      try { if (channel) supabase.removeChannel(channel); } catch {}
    };
  }, [menuItems]);

  const drawerItems = [
    { id: 'menu', label: 'Menu', icon: 'menu', onPress: () => setActiveTab('menu') },
    { id: 'orders', label: 'Orders', icon: 'orders', onPress: () => setActiveTab('orders') },
    { id: 'loyalty-points', label: 'Loyalty Points', icon: 'wallet', onPress: () => setActiveTab('supercoins') },
    { id: 'feedback', label: 'Feedback', icon: 'feedback', onPress: () => setActiveTab('feedback') },
    { id: 'darkmode', label: 'Dark Mode', icon: 'theme', onPress: toggleTheme },
    { id: 'logout', label: 'Logout', icon: 'logout', danger: true, onPress: logout },
  ];

  const tabs = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'menu', label: 'Menu', icon: 'menu' },
    { id: 'cart', label: `Cart${cart.length > 0 ? ' (' + cart.length + ')' : ''}`, icon: 'add' },
    { id: 'orders', label: 'Orders', icon: 'orders' },
    { id: 'wishlist', label: 'Wishlist', icon: 'wishlist' },
    { id: 'supercoins', label: 'Super Coins', icon: 'star' },
    { id: 'feedback', label: 'Feedback', icon: 'feedback' },
    { id: 'profile', label: 'Profile', icon: 'profile' },
  ];

  const closingDate: Date | null = useMemo(() => {
    try {
      const now = new Date();
      const parseTime = (timeStr: string) => {
        const match = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return null;
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const ampm = match[3].toUpperCase();
        if (ampm === 'PM' && hours !== 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        return { hours, minutes };
      };
      const open = parseTime(openingTime);
      const close = parseTime(closingTime);
      if (!open || !close) return null;
      const openDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), open.hours, open.minutes, 0, 0);
      let closeDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), close.hours, close.minutes, 0, 0);
      // If closing is less than or equal to opening, it's overnight (close next day)
      if (closeDate <= openDate) {
        closeDate.setDate(closeDate.getDate() + 1);
      }
      // If now is after closeDate (e.g., after 1:00 AM), next closing is tomorrow
      if (now >= closeDate) {
        closeDate.setDate(closeDate.getDate() + 1);
      }
      return closeDate;
    } catch {
      return null;
    }
  }, [openingTime, closingTime]);

  useEffect(() => {
    if (!closingDate) {
      setClosingCountdown('—');
      return;
    }
    const formatDuration = (ms: number) => {
      if (ms <= 0) return 'Closed';
      const totalSeconds = Math.floor(ms / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      return `${hours}h ${minutes}m ${seconds}s`;
    };
    setClosingCountdown(formatDuration(closingDate.getTime() - Date.now()));
    const interval = setInterval(() => {
      const remaining = closingDate.getTime() - Date.now();
      setClosingCountdown(formatDuration(remaining));
    }, 1000);
    return () => clearInterval(interval);
  }, [closingDate]);

  const isSearching = searchQuery.trim().length > 0;
  const filteredMenuItems = useMemo(() => {
    let items = menuItems;
    // Food type filter
    if (foodTypeFilter === 'veg') items = items.filter(item => (item as any).food_type === 'veg');
    else if (foodTypeFilter === 'nonveg') items = items.filter(item => (item as any).food_type === 'non-veg');
    // Category filter
    if (selectedCategory) items = items.filter(item => item.category === selectedCategory);
    // Search filter
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      const matches = items.filter((item) => item.name.toLowerCase().includes(query) || item.category.toLowerCase().includes(query));
      const startsWith = matches.filter((item) => item.name.toLowerCase().startsWith(query)).sort((a, b) => a.name.localeCompare(b.name));
      const contains = matches.filter((item) => !item.name.toLowerCase().startsWith(query)).sort((a, b) => a.name.localeCompare(b.name));
      return [...startsWith, ...contains];
    }
    return items;
  }, [menuItems, foodTypeFilter, selectedCategory, searchQuery]);


  // CartScreenWrapper is now handled globally via navigation context

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}> 
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <SideDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        items={drawerItems}
        userName={userProfile?.name || ''}
        userEmail={(() => {
          if (userProfile && userProfile.name && userProfile.name !== 'User') {
            // Try to get email from supabase.auth.getUser if not in profile
            return userProfile.email || '';
          }
          // fallback: try to get from supabase.auth.getUser
          return '';
        })()}
      />

      {activeTab === 'home' && (
        <HomeTab 
          superCoins={superCoins} 
          orders={orders} 
          closingCountdown={closingCountdown} 
          openingTime={openingTime}
          closingTime={closingTime}
          isOpen={isOpen}
          menuItems={menuItems} 
          addToCart={addToCart} 
          openDrawer={() => setDrawerVisible(true)}
          onViewAllMenu={() => setActiveTab('menu')}
          navigation={navigation}
          userName={userProfile?.name || ''}
          userAvatar={userProfile?.avatar_url || ''}
          role={userProfile?.role || ''}
          wishlistItems={wishlistItems}
          onWishlistToggle={toggleWishlist}
          onWishlistTab={() => setActiveTab('wishlist')}
          setActiveTab={setActiveTab}
          notifModalVisible={notifModalVisible}
          setNotifModalVisible={setNotifModalVisible}
        />
      )}
      {activeTab === 'menu' && (
        <MenuTab 
          menuItems={menuItems}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filteredMenuItems={filteredMenuItems}
          cart={cart}
          removeFromCart={removeFromCart}
          getTotalPrice={getTotalPrice}
          placeOrder={placeOrder}
          addToCart={addToCart}
          loadingMenu={loadingMenu}
          openDrawer={() => setDrawerVisible(true)}
          onWishlistToggle={toggleWishlist}
          wishlistItems={wishlistItems}
          updateCartQuantity={updateCartQuantity}
          openCart={() => setActiveTab('cart')}
          foodTypeFilter={foodTypeFilter}
          setFoodTypeFilter={setFoodTypeFilter}
        />
      )}
      {activeTab === 'orders' && (
        <OrdersTab 
          colors={colors} 
          orders={orders} 
          openDrawer={() => setDrawerVisible(true)}
          refreshOrders={fetchOrders}
          onReorder={(items) => {
            // Add reordered items to cart with full MenuItem data
            items.forEach(item => {
              const fullItem = menuItems.find(m => m.id === item.id) || item;
              for (let i = 0; i < item.quantity; i++) {
                addToCart(fullItem as MenuItem);
              }
            });
            // Switch to menu tab to proceed with checkout
            setActiveTab('menu');
          }}
        />
      )}
      {activeTab === 'supercoins' && (
        <SuperCoinsTab superCoins={superCoins} openDrawer={() => setDrawerVisible(true)} />
      )}

      {activeTab === 'cart' && (
        <CartScreenWrapper navigation={navigation} route={{ params: { openDrawer: () => setDrawerVisible(true) } }} />
      )}
      {activeTab === 'wishlist' && (
        <WishlistTab colors={colors} addToCart={addToCart} onRemove={(id: string) => setWishlistItems(wishlistItems.filter(i => i !== id))} openDrawer={() => setDrawerVisible(true)} />
      )}


      {activeTab === 'feedback' && (
        <FeedbackTabWrapper />
      )}
      {activeTab === 'profile' && (
        <ProfileTab colors={colors} openDrawer={() => setDrawerVisible(true)} logout={logout} superCoins={superCoins} orders={orders} />
      )}

      <BottomNavigation tabs={tabs} activeTab={activeTab} onTabPress={setActiveTab} />
    </SafeAreaView>
  );
}
