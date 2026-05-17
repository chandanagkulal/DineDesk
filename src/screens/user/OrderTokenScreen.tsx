import React, { useEffect, useState } from 'react';
import { useToast } from '../../components/ToastContext';
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';
import { RootScreenProps } from '../../navigation/RootNavigator';

export default function OrderTokenScreen({ navigation, route }: RootScreenProps<'OrderToken'>) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { orderId, tokenNumber, receipt } = route.params as any;
  const newOrder = (route.params as any).newOrder;
  // const clearCart = (route.params as any).clearCart;
  const [status, setStatus] = useState<string>('Pending');
  const [loading, setLoading] = useState(true);
  const [shouldShowPendingToast, setShouldShowPendingToast] = useState(false);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    (async () => {
      // Load current status
      const { data } = await supabase
        .from('orders')
        .select('status')
        .eq('id', orderId)
        .single();
      if (data?.status) setStatus(data.status);
      setLoading(false);

      // Set flag for notification if pending
      if (!data?.status || data.status.toLowerCase() === 'pending') {
        setShouldShowPendingToast(true);
      }

      // Realtime subscription for status updates
      const channel = supabase
        .channel(`order-${orderId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` }, (payload: any) => {
          const s = payload?.new?.status;
          if (s) setStatus(s);
        })
        .subscribe();
      unsubscribe = () => { void supabase.removeChannel(channel); };
    })();
    return () => { if (unsubscribe) unsubscribe(); };
  }, [orderId]);

  useEffect(() => {
    if (shouldShowPendingToast) {
      showToast('Order is in Pending state. Status will update automatically.', 'info', 6000);
      setShouldShowPendingToast(false);
    }
  }, [shouldShowPendingToast, showToast]);

  const getBadgeColor = () => {
    switch ((status || '').toLowerCase()) {
      case 'pending': return colors.warning;
      case 'preparing': return colors.primary;
      case 'ready': return colors.success;
      case 'completed': return colors.primary;
      default: return colors.textSecondary;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ alignItems: 'center', padding: 24, paddingBottom: 120 }}>
        {/* Token Number Section */}
        <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: 8 }}>Your Token Number</Text>
        <View style={{
          backgroundColor: colors.primary + '22',
          borderColor: colors.primary,
          borderWidth: 2,
          borderRadius: 32,
          paddingHorizontal: 36,
          paddingVertical: 18,
          marginBottom: 8,
          shadowColor: colors.primary,
          shadowOpacity: 0.2,
          shadowRadius: 12,
          elevation: 6,
        }}>
          <Text style={{ color: colors.primary, fontSize: 64, fontWeight: '900', letterSpacing: 2 }}>#{tokenNumber}</Text>
        </View>
        <View style={{ marginTop: 8, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: getBadgeColor(), backgroundColor: getBadgeColor() + '22' }}>
          <Text style={{ color: getBadgeColor(), fontWeight: '700', fontSize: 16 }}>{status}</Text>
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 10, marginBottom: 2 }}>Show this token at the counter</Text>

        {/* Receipt Section */}
        {receipt && (
          <View style={{
            backgroundColor: '#fff',
            borderRadius: 20,
            padding: 26,
            marginVertical: 22,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.10,
            shadowRadius: 12,
            elevation: 5,
            width: '100%',
            maxWidth: 420,
          }}>
            <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 14, color: '#1a1a1a', letterSpacing: 0.7, textAlign: 'center' }}>Order Receipt</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ color: '#888', fontSize: 15 }}>Order ID</Text>
              <Text style={{ color: '#222', fontWeight: '700', fontSize: 15 }}>{receipt?.orderId}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ color: '#888', fontSize: 15 }}>Order Type</Text>
              <Text style={{ color: '#007aff', fontWeight: 'bold', fontSize: 15, textTransform: 'capitalize' }}> {
                receipt?.orderType === 'reservation'
                  ? 'Reservation'
                  : receipt?.orderType === 'parcel'
                  ? 'Parcel'
                  : receipt?.orderType === 'standing'
                  ? 'Standing'
                  : receipt?.orderType
                    ? receipt.orderType.charAt(0).toUpperCase() + receipt.orderType.slice(1)
                    : 'N/A'
              }</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ color: '#888', fontSize: 15 }}>Status</Text>
              <Text style={{ color: '#222', fontWeight: '600', fontSize: 15 }}>{status}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ color: '#888', fontSize: 15 }}>Date</Text>
              <Text style={{ color: '#222', fontWeight: '600', fontSize: 15 }}>{
                receipt?.date
                  ? receipt.date
                  : ''
              }</Text>
            </View>
            {receipt?.timeSlot && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ color: '#888', fontSize: 15 }}>Time Slot</Text>
                <Text style={{ color: '#222', fontWeight: '600', fontSize: 15 }}>{receipt.timeSlot}</Text>
              </View>
            )}
            {/* Show seat number for reservation orders */}
            {receipt?.orderType && receipt?.seatNumber && (receipt.orderType === 'reservation' || receipt.orderType === 'Reservation') && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ color: '#888', fontSize: 15 }}>Seat Number</Text>
                <Text style={{ color: '#222', fontWeight: '600', fontSize: 15 }}>{receipt.seatNumber}</Text>
              </View>
            )}
            <View style={{ borderBottomWidth: 1, borderColor: '#ececec', marginVertical: 10 }} />
            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              <Text style={{ flex: 2, color: '#888', fontWeight: '700', fontSize: 15 }}>Item</Text>
              <Text style={{ flex: 1, color: '#888', fontWeight: '700', fontSize: 15, textAlign: 'right' }}>Qty</Text>
              <Text style={{ flex: 1, color: '#888', fontWeight: '700', fontSize: 15, textAlign: 'right' }}>Price</Text>
            </View>
            <View style={{ borderBottomWidth: 1, borderColor: '#ececec', marginBottom: 8 }} />
            {receipt?.items?.map((item: any, idx: number) => (
              <View style={{ flexDirection: 'row', marginBottom: 4 }} key={idx}>
                <Text style={{ flex: 2, color: '#222', fontSize: 15 }}>{item.name}</Text>
                <Text style={{ flex: 1, color: '#222', textAlign: 'right', fontSize: 15 }}>{item.quantity}</Text>
                <Text style={{ flex: 1, color: '#222', textAlign: 'right', fontSize: 15 }}>₹{item.price}</Text>
              </View>
            ))}
            <View style={{ borderTopWidth: 1, borderColor: '#ececec', marginTop: 12, paddingTop: 10, flexDirection: 'row' }}>
              <Text style={{ flex: 2, fontWeight: 'bold', color: '#1a1a1a', fontSize: 17 }}>Total</Text>
              <Text style={{ flex: 2, fontWeight: 'bold', color: '#1a1a1a', fontSize: 17, textAlign: 'right' }}>₹{receipt?.total}</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.background, padding: 24, borderTopWidth: 1, borderColor: '#eee', alignItems: 'center' }}>
        <TouchableOpacity
          onPress={() => navigation.navigate('UserDashboard', { newOrder })}
          style={{ backgroundColor: colors.primary, paddingVertical: 18, paddingHorizontal: 44, borderRadius: 16, elevation: 2, width: '100%', maxWidth: 420 }}
          activeOpacity={0.85}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18, letterSpacing: 1, textAlign: 'center' }}>Close</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <View style={{ position: 'absolute', bottom: 90, left: 0, right: 0, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 8 }}>Listening for updates…</Text>
        </View>
      )}
    </View>
  );
}
