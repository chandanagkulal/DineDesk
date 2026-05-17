
import React, { useState, useEffect } from 'react';
import { useToast } from '../../components/ToastContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, TextInput, ScrollView } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { RootScreenProps } from '../../navigation/RootNavigator';

// Extend route params type to include seatReservationId
type PaymentScreenParams = {
  items: { id: string; name: string; price: number; quantity: number }[];
  totalPrice: number;
  seatNumber?: string;
  timeSlot?: string;
  orderType?: string;
  seatReservationId?: string;
};
import { useCart } from '../../navigation/RootNavigator';
import { supabase } from '../../lib/supabase';
import { RAZORPAY_KEY_ID, RAZORPAY_CONFIG } from '../../config/razorpay';

// Helper to parse '09:00 AM' or '17:00' to {h, m}
function parseTimeString(str: string) {
  str = str.trim();
  let ampm = '';
  if (str.toUpperCase().endsWith('AM')) ampm = 'AM';
  if (str.toUpperCase().endsWith('PM')) ampm = 'PM';
  str = str.replace(/AM|PM/i, '');
  let [h, m] = str.split(':').map(Number);
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;
  return { h, m };
}

export default function PaymentScreen({ navigation, route }: RootScreenProps<'Payment'>) {
  const { setCart } = useCart();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { items, totalPrice, seatNumber, timeSlot, orderType, seatReservationId } = route.params as PaymentScreenParams;
  // Debug log to trace seatNumber and orderType
  useEffect(() => {
    console.log('[DEBUG] PaymentScreen route.params:', { seatNumber, orderType });
  }, [seatNumber, orderType]);
  const [processing, setProcessing] = useState(false);
  // Hardcode Razorpay key as requested
  const [keyInput] = useState('rzp_test_NgwEwXk1hnhpL6');

  // Opening and closing time state
  const [openingTime, setOpeningTime] = useState<string | null>(null);
  const [closingTime, setClosingTime] = useState<string | null>(null);

  // Restore SuperCoins UI state
  // (state already present: userSuperCoins, useSuperCoins, coinsToApply)
  const [razorpayAvailable, setRazorpayAvailable] = useState(false);
  const [requestedTime, setRequestedTime] = useState<Date | null>(null);
  const [manualTimeInput, setManualTimeInput] = useState('');
  const [userSuperCoins, setUserSuperCoins] = useState(0);
  const [useSuperCoins, setUseSuperCoins] = useState(false);
  const [coinsToApply, setCoinsToApply] = useState(0);
  const [discountedTotal, setDiscountedTotal] = useState(totalPrice);
  // Custom time picker state
  const [showTimePicker, setShowTimePicker] = useState(false);

  // Fetch opening and closing times from business_settings
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('business_settings')
        .select('opening_time, closing_time')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();
      if (!error && data) {
        setOpeningTime(data.opening_time || null);
        setClosingTime(data.closing_time || null);
      }
    })();
  }, []);
  // Fetch user's SuperCoins balance
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: rewards, error } = await supabase
        .from('loyalty_rewards')
        .select('total_points')
        .eq('user_id', user.id)
        .single();
      if (!error && rewards && typeof rewards.total_points === 'number') {
        setUserSuperCoins(rewards.total_points);
      } else {
        setUserSuperCoins(0);
      }
    })();
  }, []);

  // Update coinsToApply and discountedTotal when toggling useSuperCoins
  useEffect(() => {
    if (useSuperCoins && totalPrice >= 50) {
      const maxCoins = Math.min(userSuperCoins, Math.floor(totalPrice * 0.1));
      setCoinsToApply(maxCoins);
      setDiscountedTotal(Math.max(0, totalPrice - maxCoins));
    } else {
      setCoinsToApply(0);
      setDiscountedTotal(totalPrice);
    }
  }, [useSuperCoins, userSuperCoins, totalPrice]);

  useEffect(() => {
    // Check if Razorpay SDK is available
    try {
      const RazorpayCheckout = require('react-native-razorpay').default;
      if (RazorpayCheckout && typeof RazorpayCheckout.open === 'function') {
        setRazorpayAvailable(true);
        console.log('✅ Razorpay SDK is available');
      } else {
        setRazorpayAvailable(false);
      }
    } catch (e) {
      setRazorpayAvailable(false);
      console.log('⚠️ Razorpay SDK not available');
    }
  }, []);

  const getStartOfTodayUTC = () => {
    // Get today's date in UTC timezone
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}T00:00:00Z`;
  };

  const createOrderAfterPayment = async (userId: string, paymentId: string, rt: Date | null) => {
      // Debug log to trace orderType value
      console.log('orderType received in PaymentScreen:', orderType);
    try {
      const startOfDay = getStartOfTodayUTC();
      const { data: rows, error: queryError } = await supabase
        .from('orders')
        .select('token_number')
        .gte('created_at', startOfDay)
        .not('token_number', 'is', null)
        .limit(1);
      // Use coinsToApply from state if useSuperCoins is true
      const superCoins = useSuperCoins ? coinsToApply : 0;
      const { items } = route.params;
      // Use discountedTotal from state
      const totalPrice = discountedTotal;
      if (queryError) throw queryError;

      // Start from 1 if first order of the day, otherwise use last token + 1
      const lastToken = rows && rows.length > 0 && rows[0]?.token_number ? rows[0].token_number : 0;
      const nextToken = lastToken + 1;

      // coinsToApply and discountedTotal already set by state

      // Normalize orderType for DB and receipt/email
      let normalizedOrderType = (orderType || '').toLowerCase();
      if (normalizedOrderType === 'standing') {
        normalizedOrderType = 'standing';
      } else if (normalizedOrderType === 'parcel') {
        normalizedOrderType = 'parcel';
      } else if (normalizedOrderType === 'reservation') {
        normalizedOrderType = 'reservation';
      } else {
        normalizedOrderType = 'parcel';
      }
      // Insert order with all relevant fields, always set seat_number, requested_time, order_type, token_number, payment_id
      const orderInsertObj: any = {
        user_id: userId,
        total_price: discountedTotal,
        status: 'Pending',
        token_number: nextToken,
        payment_id: paymentId || '',
        requested_time: rt
          ? (typeof rt === 'string'
              ? rt
              : rt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }))
          : (timeSlot || ''),
        total_supercoins_used: superCoins,
        order_type: normalizedOrderType || '',
        seat_number: route.params.seatNumber || '',
      };
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .insert(orderInsertObj)
        .select('id, created_at, token_number, seat_number, order_type, requested_time, payment_id')
        .single();
      if (orderError || !orderData) {
        console.error('Order creation error:', orderError);
        throw orderError || new Error('Order creation failed');
      } else {
        showToast('Order placed successfully!', 'success');
      }
      // If seatReservationId is present, update seat_reservations row with order_id and token_number
      if (seatReservationId && orderData) {
        await supabase
          .from('seat_reservations')
          .update({ order_id: orderData.id, token_number: orderData.token_number })
          .eq('id', seatReservationId);
      }

      const orderItems = items.map((i) => ({
        order_id: orderData.id,
        menu_item_id: i.id,
        price: i.price,
        qty: i.quantity,
        supercoins_applied: 0, // Not splitting coins per item for now
      }));

      const { error: itemsError, data: itemsData } = await supabase
        .from('order_items')
        .insert(orderItems)
        .select();
      if (itemsError) {
        console.error('❌ Order items error:', itemsError);
        throw itemsError;
      }

      // Update stock for each menu item
      for (const i of items) {
        await supabase
          .from('menu_items')
          .update({ stock_quantity: supabase.rpc('decrement_stock', { item_id: i.id, qty: i.quantity }) })
          .eq('id', i.id);
      }

      // Update loyalty_rewards: deduct used coins, add earned coins
      // Earning: 10 coins per ₹250, 5 coins for ₹100-249, 0 below ₹100
      let coinsEarned = 0;
      if (discountedTotal >= 250) {
        coinsEarned = Math.floor(discountedTotal / 250) * 10;
      } else if (discountedTotal >= 100) {
        coinsEarned = 5;
      }
      // Fetch or create loyalty_rewards row
      const { data: rewardsRow, error: rewardsError } = await supabase
        .from('loyalty_rewards')
        .select('*')
        .eq('user_id', userId)
        .single();
      if (rewardsError && rewardsError.code !== 'PGRST116') {
        // PGRST116 = no rows found, so we can insert
        throw rewardsError;
      }
      if (rewardsRow) {
        // Update existing
        await supabase
          .from('loyalty_rewards')
          .update({
            total_points: Math.max(0, (rewardsRow.total_points || 0) - coinsToApply + coinsEarned),
            points_earned: (rewardsRow.points_earned || 0) + coinsEarned,
            points_redeemed: (rewardsRow.points_redeemed || 0) + coinsToApply,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId);
      } else {
        // Insert new
        await supabase
          .from('loyalty_rewards')
          .insert({
            user_id: userId,
            total_points: Math.max(0, coinsEarned - coinsToApply),
            points_earned: coinsEarned,
            points_redeemed: coinsToApply,
          });
      }

      // Promote frequently ordered items to favorites (threshold: 3 orders)
      try {
        const { data: userOrderRows } = await supabase
          .from('orders')
          .select('id')
          .eq('user_id', userId);
        const userOrderIds = (userOrderRows || []).map(r => r.id);
        for (const i of items) {
          if (userOrderIds.length === 0) continue;
          const { data: _rows, count } = await supabase
            .from('order_items')
            .select('id', { count: 'exact' })
            .in('order_id', userOrderIds)
            .eq('menu_item_id', i.id);
          const timesOrdered = count || 0;
          if (timesOrdered >= 3) {
            // If not already in favorites, add it
            const { data: favExists } = await supabase
              .from('favorites')
              .select('id')
              .eq('user_id', userId)
              .eq('menu_item_id', i.id)
              .limit(1);
            if (!favExists || favExists.length === 0) {
              await supabase
                .from('favorites')
                .insert({ user_id: userId, menu_item_id: i.id });
              console.log('⭐ Promoted to favorites:', i.name);
            }
          }
        }
      } catch (favErr) {
        console.log('Favorites promotion skipped:', favErr);
      }

      // Generate receipt object with both original and discounted total
      const receipt = {
        orderId: orderData?.id
          ? (typeof orderData.id === 'string' ? orderData.id.slice(-6) : orderData.id)
          : 'N/A',
        tokenNumber: orderData?.token_number ?? nextToken ?? 'N/A',
        items: Array.isArray(items)
          ? items.map((i) => ({
              name: i?.name ?? 'Item',
              price: i?.price ?? 0,
              quantity: i?.quantity ?? 1,
            }))
          : [],
        originalTotal: totalPrice ?? 0,
        total: discountedTotal ?? 0,
        paymentId: paymentId ?? orderData?.payment_id ?? 'N/A',
        date: orderData?.created_at
          ? new Date(orderData.created_at).toLocaleString()
          : new Date().toLocaleString(),
        coinsUsed: superCoins ?? 0,
        coinsEarned: coinsEarned ?? 0,
        seatNumber: normalizedOrderType === 'reservation' ? (seatNumber ?? 'N/A') : undefined,
        timeSlot: (requestedTime ? formatDisplayTime(requestedTime) : timeSlot) || 'N/A',
        orderType: normalizedOrderType ?? 'N/A',
      };
      // Remove seatNumber if not reservation
      if (normalizedOrderType !== 'reservation') delete receipt.seatNumber;
      // Debug log to trace receipt object
      console.log('[DEBUG] Generated receipt:', receipt);


      // Do NOT update order status to 'Completed' here. Status should be changed only by canteen staff.

      // Send receipt email via backend (Supabase Edge Function or API endpoint)
      try {
        const userResp = await supabase.auth.getUser();
        const userEmail = userResp.data.user?.email;
        if (userEmail) {
          // Get the current session (access token) for the Authorization header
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
              receipt,
            }),
          });
        } else {
          console.warn('User email not found, skipping receipt email.');
        }
      } catch (emailErr) {
        console.warn('Failed to send receipt email:', emailErr);
        Alert.alert(
          'Email Error',
          'Failed to send receipt email. Please check your email address or try again later.'
        );
      }

      // Show order success Alert, then navigate to receipt
      Alert.alert(
        'Order Success',
        'Your order has been placed successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              // Clear cart after order
              setCart([]);
              navigation.replace('OrderToken', { orderId: orderData.id, tokenNumber: orderData.token_number, receipt });
            },
          },
        ],
        { cancelable: false }
      );
    } catch (e: any) {
      console.error('Order creation error:', e);
      Alert.alert('Error', e?.message || 'Failed to create order');
      setProcessing(false);
    }
  };

  const formatDisplayTime = (d: Date) => {
    try {
      return d.toLocaleString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return d.toLocaleTimeString();
    }
  };

  const selectQuickOffset = (minutes: number) => {
    const now = new Date();
    const d = new Date();
    d.setMinutes(d.getMinutes() + minutes);
    // Validation: only for today, must be within opening/closing and not in past
    const { h: openH, m: openM } = parseTimeString(openingTime || '');
    const { h: closeH, m: closeM } = parseTimeString(closingTime || '');
    const open = new Date(now); open.setHours(openH, openM, 0, 0);
    let close = new Date(now); close.setHours(closeH, closeM, 0, 0);
    // If closing time is less than opening, treat as next day
    if (close <= open) {
      close.setDate(close.getDate() + 1);
      if (d < open && d < close) d.setDate(d.getDate() + 1); // handle after midnight
    }
    if (d < open || d > close) {
      const open = openingTime || 'the opening time';
      const close = closingTime || 'the closing time';
      Alert.alert('Invalid Time', `Please select a time between ${open} and ${close}.`);
      return;
    }
    if (d < now) {
      Alert.alert('Invalid Time', 'Cannot select a time in the past.');
      return;
    }
    setRequestedTime(d);
  };

  const applyManualTime = () => {
    const trimmed = manualTimeInput.trim();
    // Accepts 12:30 PM, 9:00AM, 14:00, etc.
    let match = trimmed.match(/^(\d{1,2}):(\d{2})\s*([APap][Mm])?$/);
    if (!match) {
      Alert.alert('Invalid time', 'Please enter time as HH:MM or HH:MM AM/PM.');
      return;
    }
    let hours = parseInt(match[1], 10);
    let minutes = parseInt(match[2], 10);
    let ampm = match[3] ? match[3].toUpperCase() : '';
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    const now = new Date();
    const d = new Date(now);
    d.setHours(hours, minutes, 0, 0);
    // Validation: only for today, must be within opening/closing and not in past
    const { h: openH, m: openM } = parseTimeString(openingTime || '');
    const { h: closeH, m: closeM } = parseTimeString(closingTime || '');
    const open = new Date(now); open.setHours(openH, openM, 0, 0);
    let close = new Date(now); close.setHours(closeH, closeM, 0, 0);
    if (close <= open) {
      close.setDate(close.getDate() + 1);
      if (d < open && d < close) d.setDate(d.getDate() + 1);
    }
    if (d < open || d > close) {
      const open2 = openingTime || 'the opening time';
      const close2 = closingTime || 'the closing time';
      Alert.alert('Invalid Time', `Please select a time between ${open2} and ${close2}.`);
      return;
    }
    if (d < now) {
      Alert.alert('Invalid Time', 'Cannot select a time in the past.');
      return;
    }
    setRequestedTime(d);
    Alert.alert('Time selected', `Pickup at ${formatDisplayTime(d)}`);
  };

  const handleRazorpayPayment = async () => {
    if (!razorpayAvailable) {
      Alert.alert('SDK Not Available', 'Razorpay SDK is not available. Please install and link the SDK to proceed with payment.');
      setProcessing(false);
      return;
    }

    try {
      setProcessing(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'You must be logged in');
        setProcessing(false);
        return;
      }

      const RazorpayCheckout = require('react-native-razorpay').default;

      const options = {
        description: 'DineDesk Payment',
        currency: 'INR',
        key: keyInput.trim(), // Always uses your provided key
        amount: discountedTotal * 100, // Amount in paise
        name: 'DineDesk',
        prefill: {
          email: user.email || 'user@dinedesk.com',
          contact: '9999999999',
        },
        theme: { color: '#6C63FF' },
      };

      RazorpayCheckout.open(options)
        .then(async (data: any) => {
          // Payment Success
          await createOrderAfterPayment(
            user.id,
            data.razorpay_payment_id || `rzp_${Date.now()}`,
            requestedTime,
          );
        })
        .catch((error: any) => {
          // Payment Failed
          Alert.alert('Payment Failed', 'Please try again');
          setProcessing(false);
        });
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Payment failed');
      setProcessing(false);
    }
  };



  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: 0, paddingTop: 0 }}>
        {/* Header Section */}
        <View style={{ alignItems: 'center', paddingTop: 32, paddingBottom: 12, backgroundColor: colors.background }}>
          <Text style={{ color: colors.textSecondary, fontSize: 16, fontWeight: '700', letterSpacing: 1, marginBottom: 2 }}>TOTAL AMOUNT</Text>
          <Text style={{ color: colors.text, fontSize: 44, fontWeight: '900', marginBottom: 8 }}>₹{discountedTotal}</Text>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 4, marginBottom: 8 }}>
            <Text style={{ color: colors.textSecondary, fontWeight: '600', fontSize: 15 }}>{items.length} item{items.length > 1 ? 's' : ''}</Text>
          </View>
        </View>

        {/* Preferred Pickup Time Section */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 18, margin: 16, padding: 18, marginBottom: 0 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 17, marginBottom: 8 }}>Preferred Pickup Time</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 12 }}>Select when you want to pick up your order.</Text>
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
              {[{ label: '+15m', min: 15 }, { label: '+30m', min: 30 }, { label: '+45m', min: 45 }].map((opt, idx) => (
                <TouchableOpacity
                  key={opt.label}
                  disabled={processing}
                  onPress={() => selectQuickOffset(opt.min)}
                  style={{
                    flex: 1,
                    marginHorizontal: 4,
                    backgroundColor: colors.background,
                    borderColor: colors.primary,
                    borderWidth: 1.5,
                    borderRadius: 14,
                    alignItems: 'center',
                    paddingVertical: 16,
                    opacity: processing ? 0.6 : 1,
                  }}
                >
                  <Text style={{ fontSize: 22, marginBottom: 2 }}>🕒</Text>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              disabled={processing}
              onPress={() => setShowTimePicker(true)}
              style={{
                backgroundColor: colors.primary + '22',
                borderColor: colors.primary,
                borderWidth: 1.5,
                borderRadius: 14,
                alignItems: 'center',
                paddingVertical: 14,
                marginBottom: 10,
                flexDirection: 'row',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 18, marginRight: 8 }}>🕒</Text>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>Select Custom Time</Text>
            </TouchableOpacity>

            {showTimePicker && (
              <DateTimePicker
                value={requestedTime || new Date()}
                mode="time"
                is24Hour={false}
                display="default"
                onChange={(event: any, selectedDate?: Date) => {
                  setShowTimePicker(false);
                  if (selectedDate) {
                    // Validation: only for today, must be within opening/closing and not in past
                    const now = new Date();
                    const d = new Date(now);
                    d.setHours(selectedDate.getHours(), selectedDate.getMinutes(), 0, 0);
                    const { h: openH, m: openM } = parseTimeString(openingTime || '');
                    const { h: closeH, m: closeM } = parseTimeString(closingTime || '');
                    const open = new Date(now); open.setHours(openH, openM, 0, 0);
                    let close = new Date(now); close.setHours(closeH, closeM, 0, 0);
                    if (close <= open) {
                      close.setDate(close.getDate() + 1);
                      if (d < open && d < close) d.setDate(d.getDate() + 1);
                    }
                    if (d < open || d > close) {
                      const open3 = openingTime || 'the opening time';
                      const close3 = closingTime || 'the closing time';
                      Alert.alert('Invalid Time', `Please select a time between ${open3} and ${close3}.`);
                      return;
                    }
                    if (d < now) {
                      Alert.alert('Invalid Time', 'Cannot select a time in the past.');
                      return;
                    }
                    setRequestedTime(d);
                  }
                }}
              />
            )}
            <View style={{ alignItems: 'center', marginBottom: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EAF7E6', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6 }}>
                <Text style={{ fontSize: 18, marginRight: 6 }}>⏰</Text>
                <Text style={{ color: colors.success, fontWeight: '700', fontSize: 15 }}>
                  Selected: {requestedTime ? formatDisplayTime(requestedTime) : 'ASAP'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Order Summary Section */}
        <View style={{ backgroundColor: colors.surface, borderRadius: 18, margin: 16, marginTop: 16, padding: 18, marginBottom: 0 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 17, marginBottom: 8 }}>Order Summary</Text>
          {items.map((item, idx) => (
            <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <View>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>{item.name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Qty: {item.quantity}</Text>
              </View>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>₹{item.price}</Text>
            </View>
          ))}
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>Original Total</Text>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>₹{totalPrice}</Text>
            </View>
            {useSuperCoins && coinsToApply > 0 && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.success, fontWeight: '700', fontSize: 15 }}>SuperCoins Used</Text>
                <Text style={{ color: colors.success, fontWeight: '700', fontSize: 15 }}>-₹{coinsToApply}</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>Total Payable</Text>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>₹{discountedTotal}</Text>
            </View>
          </View>
        </View>



        {/* SuperCoins Switch Section (restored, updated) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 18, marginBottom: 0 }}>
          <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15, flex: 1 }}>Use SuperCoins</Text>
          <TouchableOpacity
            disabled={userSuperCoins === 0 || totalPrice < 50 || processing}
            onPress={() => setUseSuperCoins((prev) => !prev)}
            style={{
              width: 48,
              height: 28,
              borderRadius: 14,
              backgroundColor: useSuperCoins ? colors.success : colors.border,
              justifyContent: 'center',
              alignItems: useSuperCoins ? 'flex-end' : 'flex-start',
              padding: 3,
              marginLeft: 8,
              opacity: userSuperCoins === 0 || totalPrice < 50 || processing ? 0.5 : 1,
            }}
          >
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.success }} />
          </TouchableOpacity>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginLeft: 16, marginBottom: 8 }}>
          {useSuperCoins
            ? `Using ${coinsToApply} SuperCoins for this order.`
            : `Available: ${userSuperCoins} SuperCoins`}
        </Text>

        {/* Payment Button Section */}
        <View style={{ marginHorizontal: 16, marginTop: 10, marginBottom: 0 }}>
          <TouchableOpacity
            disabled={processing}
            onPress={handleRazorpayPayment}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 14,
              alignItems: 'center',
              paddingVertical: 18,
              marginBottom: 10,
              flexDirection: 'row',
              justifyContent: 'center',
              opacity: processing ? 0.6 : 1,
            }}
          >
            {processing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={{ fontSize: 20, marginRight: 8 }}>💳</Text>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 18 }}>Pay ₹{discountedTotal} ✨</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Secure Payment Gateway Label */}
        <View style={{ alignItems: 'center', marginTop: 10, marginBottom: 30 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
            <Text style={{ fontSize: 16 }}>🔒</Text> Secure Payment Gateway
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
