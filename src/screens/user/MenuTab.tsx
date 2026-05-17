import { useTheme } from '../../theme/ThemeContext';
import { View, Text, ScrollView, TouchableOpacity, FlatList, ActivityIndicator, Image, TextInput } from 'react-native';
import { styles } from './styles';

type MenuItem = { id: string; name: string; price: number; category: string; image?: string; available?: boolean; stock_quantity?: number };
type CartItem = MenuItem & { quantity: number };

interface MenuTabProps {
  menuItems: MenuItem[];
  selectedCategory: string | null;
  setSelectedCategory: (c: string | null) => void;
  searchQuery: string;
  setSearchQuery: (s: string) => void;
  filteredMenuItems: MenuItem[];
  cart: CartItem[];
  removeFromCart: (id: string) => void;
  getTotalPrice: () => number;
  placeOrder: () => void;
  addToCart: (item: MenuItem) => void;
  loadingMenu: boolean;
  openDrawer: () => void;
  onWishlistToggle?: (item: MenuItem) => void;
  wishlistItems?: string[];
  updateCartQuantity?: (id: string, qty: number) => void;
  openCart?: () => void;
  foodTypeFilter: 'all' | 'veg' | 'nonveg';
  setFoodTypeFilter: (f: 'all' | 'veg' | 'nonveg') => void;
}

import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/RootNavigator';

export const MenuTab: React.FC<MenuTabProps> = ({
  menuItems,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  filteredMenuItems,
  cart,
  removeFromCart,
  getTotalPrice,
  placeOrder,
  addToCart,
  loadingMenu,
  openDrawer,
  onWishlistToggle,
  wishlistItems,
  updateCartQuantity,
  openCart,
  foodTypeFilter,
  setFoodTypeFilter,
}) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isSearching = searchQuery.trim().length > 0;
  const { colors, isDark } = useTheme();

  return (
    <ScrollView style={[styles.content, { backgroundColor: colors.background }] }>
      <View style={{ paddingHorizontal: 0, paddingTop: 0, backgroundColor: colors.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 32, marginBottom: 0, paddingHorizontal: 20 }}>
          <TouchableOpacity
            style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', marginRight: 16, shadowColor: colors.primary, shadowOpacity: 0.13, shadowRadius: 10, elevation: 3 }}
              onPress={() => {
              if (selectedCategory) setSelectedCategory(null); else openDrawer();
            }}
          >
              <Text style={{ fontSize: 30, color: colors.surface, fontWeight: 'bold' }}>{selectedCategory ? '←' : '☰'}</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: 0.2 }}>Explore Our Menu</Text>
        </View>
          <Text style={{ fontSize: 18, color: colors.textSecondary, fontWeight: '500', marginLeft: 20, marginTop: 6, marginBottom: 22 }}>
          {menuItems.filter(i => i.available).length} items available
        </Text>
      </View>


      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, marginHorizontal: 16, marginBottom: 18, marginTop: 2, paddingHorizontal: 14, paddingVertical: 2, shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 }}>
        <TextInput
          style={{ flex: 1, height: 44, color: colors.text, fontSize: 16, fontWeight: '500' }}
          placeholder="Search for dishes or categories"
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
          autoCapitalize="none"
        />
        <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
          <Text style={{ color: colors.textSecondary, fontSize: 20 }}>{searchQuery ? '✕' : '🔍'}</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Chips: All, Veg, Non-Veg */}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', marginBottom: 18, marginTop: 2, marginLeft: 16 }}>
        <TouchableOpacity
          style={{
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: foodTypeFilter === 'all' ? colors.primary : colors.surface,
            borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, marginRight: 10,
            borderWidth: foodTypeFilter === 'all' ? 0 : 2,
            borderColor: colors.primary,
            minWidth: 80,
            justifyContent: 'center',
          }}
          onPress={() => setFoodTypeFilter('all')}
        >
          <Text style={{ fontSize: 18, marginRight: 6, color: foodTypeFilter === 'all' ? colors.surface : colors.primary }}>🍽️</Text>
          <Text style={{ color: foodTypeFilter === 'all' ? colors.surface : colors.primary, fontWeight: 'bold', fontSize: 15 }}>All</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={{
            flexDirection: 'row', alignItems: 'center',
            borderColor: colors.success, borderWidth: 2, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, marginRight: 10,
            backgroundColor: foodTypeFilter === 'veg' ? colors.success + '15' : colors.surface,
            minWidth: 80,
            justifyContent: 'center',
          }}
          onPress={() => setFoodTypeFilter('veg')}
        >
          <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: colors.success, marginRight: 8 }} />
          <Text style={{ color: colors.success, fontWeight: 'bold', fontSize: 15 }}>Veg</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={{
            flexDirection: 'row', alignItems: 'center',
            borderColor: colors.danger, borderWidth: 2, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8,
            backgroundColor: foodTypeFilter === 'nonveg' ? (isDark ? colors.danger + '22' : '#FDE7E7') : colors.surface,
            minWidth: 100,
            justifyContent: 'center',
          }}
          onPress={() => setFoodTypeFilter('nonveg')}
        >
          <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: colors.danger, marginRight: 8 }} />
          <Text style={{ color: colors.danger, fontWeight: 'bold', fontSize: 15 }}>Non-Veg</Text>
        </TouchableOpacity>
      </View>

      {cart.length > 0 && (
        <TouchableOpacity
          style={{
            position: 'absolute',
            bottom: 24,
            right: 24,
            backgroundColor: colors.primary,
            borderRadius: 24,
            paddingVertical: 14,
            paddingHorizontal: 28,
            elevation: 3,
            zIndex: 10,
          }}
          onPress={openCart}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>View Cart ({cart.length})</Text>
        </TouchableOpacity>
      )}

      {loadingMenu && (
        <View style={{ padding: 40, alignItems: 'center' }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text, marginBottom: 10 }}>Loading Menu...</Text>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}

      {!loadingMenu && menuItems.length === 0 && (
        <View style={[styles.emptyState, { backgroundColor: colors.surface + '50' }]}> 
          <Text style={styles.emptyEmoji}>🍽️</Text>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No Menu Items</Text>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Menu items will appear here once admin adds them</Text>
        </View>
      )}

      {!loadingMenu && menuItems.length > 0 && !selectedCategory && !isSearching && (
        <>
          <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 12 }}>Browse by Category</Text>
          </View>
          {Array.from(new Set(menuItems.map(item => item.category))).map((category) => {
            const categoryItems = menuItems.filter(i => i.category === category);
            const availableCount = categoryItems.filter(i => i.available).length;

            const getCategoryIcon = (cat: string) => {
              const icons: { [key: string]: string } = {
                'Rice': '🍚', 'South Indian': '🥘', 'Breakfast': '🍳', 'Lunch': '🍱', 'Snacks': '🥟', 'Beverages': '☕', 'Starters': '🍢',
              };
              return icons[cat] || '🍴';
            };

            const getCategoryColor = (cat: string) => {
              const colorsMap: { [key: string]: string } = {
                'Rice': '#FF6B6B', 'South Indian': '#4ECDC4', 'Breakfast': '#FFD93D', 'Lunch': '#95E1D3', 'Snacks': '#F38181', 'Beverages': '#AA96DA', 'Starters': '#FCBAD3',
              };
              return colorsMap[cat] || '#8B5CF6';
            };

            return (
              <TouchableOpacity
                key={category}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 18,
                  marginHorizontal: 16,
                  marginBottom: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 18,
                  paddingHorizontal: 18,
                  elevation: 1.5,
                  shadowColor: colors.primary,
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.07,
                  shadowRadius: 4,
                }}
                onPress={() => setSelectedCategory(category)}
                activeOpacity={0.7}
              >
                <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: getCategoryColor(category) + '18', justifyContent: 'center', alignItems: 'center', marginRight: 16 }}>
                  <Text style={{ fontSize: 28 }}>{getCategoryIcon(category)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 2 }}>{category}</Text>
                  <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>
                    {availableCount} available • {categoryItems.length} total
                  </Text>
                </View>
                <Text style={{ fontSize: 22, color: colors.textSecondary, fontWeight: '700' }}>→</Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}

      {!loadingMenu && menuItems.length > 0 && (selectedCategory || isSearching || foodTypeFilter !== 'all') && (
        filteredMenuItems.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface + '50' }]}> 
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No matches found</Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Try a different name or category</Text>
          </View>
        ) : (
          <FlatList
            data={filteredMenuItems}
            scrollEnabled={false}
            numColumns={2}
            columnWrapperStyle={styles.itemRow}
            renderItem={({ item }) => (
              <View style={[styles.menuCard, { backgroundColor: colors.surface, opacity: item.available ? 1 : 0.5 }]}> 
                <View style={[styles.menuItemImage, { backgroundColor: colors.primary + '15' }]}> 
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={{ width: '100%', height: 100 }} resizeMode="cover" />
                  ) : (
                    <Text style={styles.foodEmoji}>
                      {item.category === 'Rice' ? '🍚' : item.category === 'Starters' ? '🥘' : '🍽️'}
                    </Text>
                  )}
                  {!item.available && (
                    <View style={styles.unavailableBadge}>
                      <Text style={styles.unavailableText}>Out</Text>
                    </View>
                  )}
                  {item.stock_quantity === 0 && (
                    <View style={[styles.unavailableBadge, { backgroundColor: colors.danger + '30' }]}>
                      <Text style={[styles.unavailableText, { color: colors.danger }]}>No Stock</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.itemCategory, { color: colors.textSecondary }]}>{item.category}</Text>
                  {item.stock_quantity !== undefined && (
                    <Text style={[{ fontSize: 11, fontWeight: '600', color: item.stock_quantity > 5 ? colors.success : item.stock_quantity > 0 ? colors.warning : colors.danger }]}>
                      {item.stock_quantity > 0 ? `${item.stock_quantity} left` : 'Out of stock'}
                    </Text>
                  )}
                </View>
                <View style={styles.itemFooter}> 
                  <Text style={[styles.price, { color: colors.primary }]}>₹{item.price}</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => onWishlistToggle?.(item)}
                      style={{ padding: 8, justifyContent: 'center' }}
                    >
                      <Text style={{ fontSize: 18 }}>{wishlistItems?.includes(item.id) ? '❤️' : '🤍'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.addBtn, { backgroundColor: colors.primary, opacity: item.available && (item.stock_quantity ?? 1) > 0 ? 1 : 0.5 }]}
                      onPress={() => item.available && (item.stock_quantity ?? 1) > 0 && addToCart(item)}
                      disabled={!item.available || (item.stock_quantity ?? 1) <= 0}
                    >
                      <Text style={styles.addBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
            keyExtractor={(item) => item.id}
          />
        )
      )}
    </ScrollView>
  );
}
