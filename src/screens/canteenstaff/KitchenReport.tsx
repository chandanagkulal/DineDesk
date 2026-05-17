import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Button, Share, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';

interface KitchenOrder {
  id: string;
  items: any[];
  status: string;
  token_number?: string;
  timeSlot?: string;
}

export default function KitchenReport() {
  const { colors } = useTheme();
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) {
      setOrders(data);
    }
    setLoading(false);
  };


  // Export report as CSV (React Native CLI)
  const exportReport = async () => {
    setExporting(true);
    let csv = 'Order ID,Token,Status,Items\n';
    orders.forEach(order => {
      const items = (order.items || []).map(i => `${i.name} x${i.quantity}`).join('; ');
      csv += `${order.id},${order.token_number || ''},${order.status},"${items}"\n`;
    });
    try {
      await Share.share({
        title: 'Kitchen Report',
        message: csv,
      });
    } catch (e: any) {
      Alert.alert('Export failed', e.message || 'Unknown error');
    }
    setExporting(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}> 
      <Text style={[styles.header, { color: colors.text }]}>Kitchen Report</Text>
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        <Button title={exporting ? 'Exporting...' : 'Export CSV'} onPress={exportReport} disabled={exporting} />
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <View style={[styles.reportCard, { backgroundColor: colors.surface }]}> 
              <Text style={{ color: colors.text }}>Order #{item.id} | Token: {item.token_number}</Text>
              <Text style={{ color: colors.textSecondary }}>Status: {item.status}</Text>
              <Text style={{ color: colors.textSecondary }}>Items:</Text>
              {(item.items || []).map((orderItem: any, idx: number) => (
                <Text key={idx} style={{ color: colors.textSecondary, marginLeft: 10 }}>- {orderItem.name} x{orderItem.quantity}</Text>
              ))}
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  reportCard: { padding: 14, borderRadius: 8, marginBottom: 10, elevation: 1 },
});
