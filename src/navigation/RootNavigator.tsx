import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import Splash from '../screens/splash/SplashScreen';
import CanteenStaffLoginScreen from '../screens/canteenstaff/CanteenStaffLoginScreen';
import StaffDashboard from '../screens/canteenstaff/StaffDashboard';
import Login from '../screens/auth/LoginScreen';
import Register from '../screens/auth/RegisterScreen';
import AdminLogin from '../screens/auth/AdminLoginScreen';
import UserDashboard from '../screens/user/UserDashboard';
import PaymentScreen from '../screens/user/PaymentScreen';
import SeatReservation from '../screens/user/SeatReservation';
import OrderTokenScreen from '../screens/user/OrderTokenScreen';
import AdminDashboard from '../screens/admin/AdminDashboard';
import CartScreen from '../screens/user/CartScreen';
import { useTheme } from '../theme/ThemeContext';
import { useState, useCallback } from 'react';
import { ADMIN_EMAIL } from '../config/admin';
import { View, ActivityIndicator, Text } from 'react-native';

// Define RootStackParamList as a type
export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  Register: undefined;
  // Otp: { email: string; mode: 'login' | 'register' };
  AdminLogin: undefined;
  UserDashboard: { newOrder?: any; clearCart?: boolean } | undefined;
  AdminDashboard: undefined;
  Payment: {
    items: Array<{ id: string; name: string; price: number; quantity: number }>;
    totalPrice: number;
    seatNumber?: string;
    timeSlot?: string;
    orderType?: string;
  };
  OrderToken: { orderId: string; tokenNumber: number; newOrder?: any; clearCart?: boolean; receipt?: any };
  CartScreen: undefined;
  SeatReservation: { items: Array<{ id: string; name: string; price: number; quantity: number }>; totalPrice: number; superCoins?: number };
  AddReview: { userId: string };
  CanteenStaffLogin: undefined;
  StaffDashboard: undefined;
  Inventory: undefined;
  KitchenReport: undefined;
  SeatReservations: undefined;
  StaffProfile: undefined;
  Settings: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

const Stack = createNativeStackNavigator<RootStackParamList>();


// Cart context for global cart state

const CartContext = React.createContext<any>(null);

import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<any[]>([]);
  const isFirstLoad = useRef(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Utility to reload cart from Supabase or AsyncStorage
  const reloadCart = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('No user found');
        setLoading(false);
        return;
      }
      // Try Supabase first
      const { data, error } = await supabase
        .from('carts')
        .select('cart_items')
        .eq('user_id', user.id)
        .single();
      if (!error && data) {
        setCart(Array.isArray(data.cart_items) ? data.cart_items : []);
        await AsyncStorage.setItem('cart', JSON.stringify(data.cart_items || []));
        console.log('[CartProvider] Reloaded cart from Supabase:', data.cart_items);
      } else {
        // Try AsyncStorage fallback
        const localCart = await AsyncStorage.getItem('cart');
        if (localCart) {
          setCart(JSON.parse(localCart));
          console.log('[CartProvider] Loaded cart from AsyncStorage:', localCart);
        } else {
          setCart([]);
          await supabase
            .from('carts')
            .upsert({ user_id: user.id, cart_items: [] }, { onConflict: 'user_id' });
          console.log('[CartProvider] No cart row found, created new empty cart for user.');
        }
      }
    } catch (e) {
      setError('Failed to load cart');
      console.error('[CartProvider] Error loading cart:', e);
      // Try AsyncStorage fallback
      try {
        const localCart = await AsyncStorage.getItem('cart');
        if (localCart) {
          setCart(JSON.parse(localCart));
          console.log('[CartProvider] Loaded cart from AsyncStorage (error fallback):', localCart);
        }
      } catch {}
    } finally {
      setLoading(false);
    }
  };

  // Load cart from Supabase on mount
  useEffect(() => {
    reloadCart();
  }, []);

  // Save cart to Supabase and AsyncStorage whenever it changes (except first load)
  useEffect(() => {
    (async () => {
      if (isFirstLoad.current) {
        isFirstLoad.current = false;
        return;
      }
      try {
        await AsyncStorage.setItem('cart', JSON.stringify(cart));
      } catch (e) {
        console.error('[CartProvider] Error saving cart to AsyncStorage:', e);
      }
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          console.log('[CartProvider] No user found, skipping cart save.');
          return;
        }
        await supabase
          .from('carts')
          .upsert({ user_id: user.id, cart_items: cart }, { onConflict: 'user_id' });
        console.log('[CartProvider] Saved cart to Supabase:', cart);
      } catch (e) {
        setError('Failed to save cart');
        console.error('[CartProvider] Error saving cart:', e);
      }
    })();
  }, [cart]);

  return (
    <CartContext.Provider value={{ cart, setCart, reloadCart, loading, error }}>
      {error && (
        <View style={{ backgroundColor: '#fee', padding: 10, borderBottomWidth: 1, borderColor: '#f00', zIndex: 9999 }}>
          <Text style={{ color: '#b00', fontWeight: 'bold' }}>Cart Error: {error}</Text>
        </View>
      )}
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = React.useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}

import { Alert } from 'react-native';
export function CartScreenWrapper({ navigation, route }: any) {
  const { colors } = useTheme();
  const { cart, setCart } = useCart();
  // Pass openDrawer from UserDashboard if available
  const openDrawer = route?.params?.openDrawer;

  const updateCartQuantity = useCallback((id: string, quantity: number) => {
    setCart((prev: any[]) => prev.map(item => item.id === id ? { ...item, quantity } : item));
  }, [setCart]);
  const removeFromCart = useCallback((id: string) => {
    setCart((prev: any[]) => prev.filter(item => item.id !== id));
  }, [setCart]);
  const placeOrder = useCallback(() => {
    console.log('DEBUG: placeOrder called, cart:', cart);
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add items before placing an order');
      return;
    }
    const totalPrice = cart.reduce((t: number, i: any) => t + i.price * i.quantity, 0);
    Alert.alert(
      'Choose Order Type',
      'How would you like to proceed?',
      [
        {
          text: 'Parcel',
          onPress: () => {
            navigation.navigate('Payment', {
              items: cart.map((ci: any) => ({ id: ci.id, name: ci.name, price: ci.price, quantity: ci.quantity })),
              totalPrice,
            });
          },
        },
        {
          text: 'Seat Reservation',
          onPress: () => {
            navigation.navigate('SeatReservation', {
              items: cart.map((ci: any) => ({ id: ci.id, name: ci.name, price: ci.price, quantity: ci.quantity })),
              totalPrice,
            });
          },
        },
        {
          text: 'Standing',
          onPress: () => {
            navigation.navigate('Payment', {
              items: cart.map((ci: any) => ({ id: ci.id, name: ci.name, price: ci.price, quantity: ci.quantity })),
              totalPrice,
              orderType: 'standing',
            });
          },
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  }, [cart, navigation]);

  // Open drawer if available, else go back
  const handleMenuPress = () => {
    if (openDrawer) {
      openDrawer();
    } else if (navigation && navigation.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else if (navigation && navigation.navigate) {
      navigation.navigate('UserDashboard');
    }
  };
  return (
    <CartScreen
      cart={cart}
      onUpdateQuantity={updateCartQuantity}
      onRemove={removeFromCart}
      onCheckout={placeOrder}
      colors={colors}
      onMenuPress={handleMenuPress}
    />
  );
}



export default function RootNavigator() {
  return (
    <CartProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Splash">
          <Stack.Screen name="Splash" component={Splash} />
          <Stack.Screen name="Login" component={Login} />
          <Stack.Screen name="Register" component={Register} />
          <Stack.Screen name="AdminLogin" component={AdminLogin} />
          <Stack.Screen name="CanteenStaffLogin" component={CanteenStaffLoginScreen} />
          <Stack.Screen name="UserDashboard" component={UserDashboard} />
          <Stack.Screen name="CartScreen" component={CartScreenWrapper} />
          <Stack.Screen name="Payment" component={PaymentScreen} />
          <Stack.Screen name="OrderToken" component={OrderTokenScreen} />
          <Stack.Screen name="AddReview" component={require('../screens/user/AddReviewScreen').default} />
          <Stack.Screen name="SeatReservation" component={SeatReservation} />
          <Stack.Screen name="StaffDashboard" component={StaffDashboard} />
          <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
          {/* Add more screens as needed */}
        </Stack.Navigator>
      </NavigationContainer>
    </CartProvider>
  );
}

// AdminGuard HOC for admin route protection
function AdminGuard(Component: React.ComponentType<any>) {
  return function Guarded(props: any) {
    const [checking, setChecking] = React.useState(true);
    React.useEffect(() => {
      (async () => {
        const { data } = await supabase.auth.getUser();
        const email = (data?.user?.email || '').toLowerCase();
        if (!email || email !== ADMIN_EMAIL.toLowerCase()) {
          props.navigation.replace('AdminLogin');
        }
        setChecking(false);
      })();
    }, [props.navigation]);
    if (checking) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator />
        </View>
      );
    }
    return <Component {...props} />;
  };
}

import Inventory from '../screens/canteenstaff/Inventory';
import KitchenReport from '../screens/canteenstaff/KitchenReport';
import SeatReservations from '../screens/canteenstaff/SeatReservations';
import StaffProfile from '../screens/canteenstaff/StaffProfile';
import Settings from '../screens/canteenstaff/Settings';
