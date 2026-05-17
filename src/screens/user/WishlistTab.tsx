import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { supabase } from '../../lib/supabase';
import { styles as userStyles } from './styles';

interface WishlistItem {
  id: string;
  user_id: string;
  menu_item_id: string;
  item_name: string;
  item_price: number;
  item_image: string;
  created_at: string;
}

export function WishlistTab({
  colors,
  addToCart,
  onRemove,
  openDrawer,
}: {
  colors: any;
  addToCart: (item: any) => void;
  onRemove: (itemId: string) => void;
  openDrawer: () => void;
}) {
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWishlist();
    setupRealtimeSubscription();
  }, []);

  const fetchWishlist = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('wishlist')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWishlist(data || []);
    } catch (e: any) {
      console.error('Error fetching wishlist:', e);
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    supabase
      .channel(`wishlist-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'wishlist',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchWishlist();
        }
      )
      .subscribe();
  };

  const removeFromWishlist = async (wishlistId: string) => {
    try {
      await supabase.from('wishlist').delete().eq('id', wishlistId);
      setWishlist(wishlist.filter((item) => item.id !== wishlistId));
    } catch (e: any) {
      Alert.alert('Error', 'Failed to remove from wishlist');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 24 }}>
      {/* Header Section */}
      <View style={{ marginTop: 24, marginBottom: 10, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <TouchableOpacity onPress={openDrawer} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', elevation: 3, marginRight: 18 }}>
            <Text style={{ fontSize: 28, color: colors.surface, fontWeight: 'bold' }}>☰</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 32, fontWeight: '800', color: colors.text, marginLeft: 40 }}>Wishlist</Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: '500', marginBottom: 10 }}>Your favorite items at a glance</Text>
          <View style={{ backgroundColor: colors.primary + '10', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 6, marginBottom: 18 }}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>{wishlist.length} items</Text>
          </View>
        </View>
      </View>

      {/* Loading State */}
      {loading ? (
        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
          <ActivityIndicator size="large" color={'#8B5CF6'} />
        </View>
      ) : wishlist.length === 0 ? (
        <View style={{ paddingVertical: 60, alignItems: 'center' }}>
          <Text style={{ fontSize: 48, marginBottom: 12 }}>🤍</Text>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 4 }}>No Saved Items</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Add items from menu to your wishlist</Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 12 }}>
          {wishlist.map((item) => (
            <View key={item.id} style={{ backgroundColor: colors.surface, borderRadius: 18, marginBottom: 18, flexDirection: 'row', alignItems: 'center', elevation: 2, shadowColor: colors.shadow, shadowOpacity: 0.09, shadowRadius: 12, padding: 12 }}>
              <Image source={{ uri: item.item_image }} style={{ width: 80, height: 80, borderRadius: 12, marginRight: 14 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 2 }}>{item.item_name}</Text>
                <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '800', marginBottom: 10 }}>₹{item.item_price}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TouchableOpacity
                    onPress={() => {
                      addToCart({
                        id: item.menu_item_id,
                        name: item.item_name,
                        price: item.item_price,
                        category: '',
                        image: item.item_image,
                      });
                      Alert.alert('✅ Added', `${item.item_name} added to your order`);
                    }}
                    style={{ flex: 1, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginRight: 8 }}
                  >
                    <Text style={{ color: colors.surface, fontWeight: '700', fontSize: 15 }}>Add to Order</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeFromWishlist(item.id)}
                    style={{ backgroundColor: colors.primary + '10', borderRadius: 10, padding: 10, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ fontSize: 22, color: colors.danger }}>❤️</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
