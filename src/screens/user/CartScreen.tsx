
import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image, ScrollView } from 'react-native';


type CartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

type Colors = {
  background: string;
  text: string;
  textSecondary: string;
  surface: string;
  primary: string;
  danger: string;
  border?: string;
};

interface CartScreenProps {
  cart: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  colors: Colors;
  onMenuPress?: () => void;
}

const CartScreen: React.FC<CartScreenProps> = ({ cart, onUpdateQuantity, onRemove, onCheckout, colors, onMenuPress }) => {
  // For demo, use a static image if item.image is not present
  const getImage = (item: any) => item.image || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80';
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  // Get current time as pickup time
  const now = new Date();
  const formatTime = (date: Date) => {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    const mins = minutes < 10 ? '0' + minutes : minutes;
    return `${hours}:${mins} ${ampm}`;
  };
  const pickupTime = formatTime(now);
  const [closingTime, setClosingTime] = useState('11:00 pm');

  // Fetch closing time from Supabase business_settings
  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase
          .from('business_settings')
          .select('closing_time')
          .order('updated_at', { ascending: false })
          .limit(1)
          .single();
        if (!error && data && data.closing_time) {
          setClosingTime(data.closing_time);
        }
      } catch (e) {
        // fallback to default
      }
    })();
  }, []);
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}> 
      {/* Header Row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 0, justifyContent: 'flex-start', paddingHorizontal: 16 }}>
        <TouchableOpacity
          style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 18, elevation: 3 }}
          onPress={onMenuPress}
        >
          <Text style={{ fontSize: 28, color: colors.surface, fontWeight: 'bold' }}>☰</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, textAlignVertical: 'center' }}>Your Cart</Text>
      </View>
      <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: '500', marginLeft: 20, marginTop: 2, marginBottom: 22 }}>All yours orders in one place</Text>

      {/* Make cart content scrollable */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 30 }}>
        {/* Cart Items List or Empty State */}
        {cart.length > 0 ? (
          <View style={{ marginBottom: 0 }}>
            {cart.map((item, idx) => (
              <View key={item.id} style={{ backgroundColor: colors.surface, borderRadius: 22, marginHorizontal: 8, marginBottom: 18, padding: 18, shadowColor: '#000', shadowOpacity: 0.09, shadowRadius: 12, elevation: 3, flexDirection: 'row', alignItems: 'center' }}>
                <Image source={{ uri: getImage(item) }} style={{ width: 60, height: 60, borderRadius: 12, marginRight: 16 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 2 }}>{item.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: '600', marginRight: 10 }}>₹{item.price}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary + '10', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginRight: 10 }}>
                    <TouchableOpacity onPress={() => onUpdateQuantity(item.id, item.quantity - 1)}>
                      <Text style={{ color: colors.primary, fontSize: 18, fontWeight: 'bold', paddingHorizontal: 4 }}>-</Text>
                    </TouchableOpacity>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginHorizontal: 6 }}>{item.quantity}</Text>
                    <TouchableOpacity onPress={() => onUpdateQuantity(item.id, item.quantity + 1)}>
                      <Text style={{ color: colors.primary, fontSize: 18, fontWeight: 'bold', paddingHorizontal: 4 }}>+</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={() => onRemove(item.id)}>
                    <Text style={{ color: colors.text, fontSize: 22, fontWeight: '400', marginLeft: 2 }}>✕</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => onRemove(item.id)} style={{ borderWidth: 1.5, borderColor: colors.text, borderRadius: 18, paddingVertical: 4, paddingHorizontal: 18, alignSelf: 'flex-start' }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <Text style={{ fontSize: 44, marginBottom: 10 }}>🛒</Text>
            <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 6 }}>Cart is empty</Text>
            <Text style={{ fontSize: 15, color: colors.textSecondary, fontWeight: '500' }}>Add items to your cart to see them here.</Text>
          </View>
        )}

        {/* Summary Card and Place Order only if cart not empty */}
        {cart.length > 0 && (
          <>
            <View style={{ backgroundColor: colors.surface, marginHorizontal: 8, marginBottom: 20, padding: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={{ fontSize: 16, color: colors.text, fontWeight: '700' }}>Total</Text>
                <Text style={{ fontSize: 20, color: colors.primary, fontWeight: '800' }}>₹{total}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>Pickup time</Text>
                <Text style={{ fontSize: 14, color: colors.text, fontWeight: '700' }}>{pickupTime}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>Canteen closes at</Text>
                <Text style={{ fontSize: 14, color: colors.text, fontWeight: '700' }}>{closingTime}</Text>
              </View>
            </View>
            <TouchableOpacity style={{ backgroundColor: colors.primary, borderRadius: 16, marginHorizontal: 8, paddingVertical: 18, alignItems: 'center', marginBottom: 18, elevation: 2, marginTop: 8 }} onPress={onCheckout}>
              <Text style={{ color: colors.surface, fontWeight: '700', fontSize: 18 }}>Place Order</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 0 },
});

export default CartScreen;
