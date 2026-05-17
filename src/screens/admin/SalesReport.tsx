import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { supabase } from '../../lib/supabase';

interface SalesReportProps {
  // Legacy props kept for fallback/initial state
  getTotalRevenue: () => number;
  getTotalOrders: () => number;
  orders: any[];
}

export const SalesReport: React.FC<SalesReportProps> = ({
  getTotalRevenue: legacyGetRevenue,
  getTotalOrders: legacyGetOrders,
  orders: legacyOrders,
}) => {
  const { colors, tokens } = useTheme();
  
  const [timeFilter, setTimeFilter] = useState<'today' | 'week' | 'month'>('today');
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any[]>(legacyOrders);

  // Fetch specialized data when filter changes
  useEffect(() => {
    if (timeFilter === 'today') {
      setReportData(legacyOrders);
      return;
    }

    const fetchAnalyticsData = async () => {
      setLoading(true);
      try {
        const start = new Date();
        start.setHours(0,0,0,0);
        
        if (timeFilter === 'week') {
          start.setDate(start.getDate() - 7);
        } else if (timeFilter === 'month') {
          start.setMonth(start.getMonth() - 1);
        }

        const { data, error } = await supabase
          .from('orders')
          .select('id, total_price, status, created_at')
          .gte('created_at', start.toISOString());

        if (!error && data) {
          setReportData(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalyticsData();
  }, [timeFilter, legacyOrders]);

  // Dynamic calculations based on reportData
  const calculateRevenue = () => reportData.reduce((sum, o) => sum + Number(o.total_price || o.totalPrice || 0), 0);
  const pendingCount = reportData.filter(o => o.status === 'Pending').length;
  const preparingCount = reportData.filter(o => o.status === 'Preparing').length;
  const completedCount = reportData.filter(o => o.status === 'Completed').length;
  const dynamicTotalOrders = reportData.length;

  return (
    <ScrollView style={[styles.content, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Sales Analytics</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Track and analyze your business performance</Text>
        
        {/* Premium Segmented Control Filter */}
        <View style={[styles.filterContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {(['today', 'week', 'month'] as const).map(filter => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterTab, 
                timeFilter === filter ? { backgroundColor: colors.primary, shadowColor: colors.primary } : {}
              ]}
              onPress={() => setTimeFilter(filter)}
            >
              <Text style={[
                styles.filterText, 
                { color: timeFilter === filter ? '#fff' : colors.textSecondary, fontWeight: timeFilter === filter ? '800' : '600' }
              ]}>
                {filter === 'today' ? 'Today' : filter === 'week' ? 'This Week' : 'This Month'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.reportsContainer}>
        {loading ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ marginTop: 12, color: colors.textSecondary }}>Fetching historical analytics...</Text>
          </View>
        ) : (
          <>
            {/* Main Revenue Card */}
            <View style={[styles.heroCard, { backgroundColor: colors.surface }, tokens.shadow.card]}>
              <View style={styles.heroCardTop}>
                <View>
                  <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>
                    {timeFilter === 'today' ? "TODAY'S REVENUE" : timeFilter === 'week' ? "WEEKLY REVENUE" : "MONTHLY REVENUE"}
                  </Text>
                  <Text style={[styles.heroValue, { color: colors.primary }]}>₹{calculateRevenue()}</Text>
                  <View style={styles.trendContainer}>
                    <Text style={[styles.trendIcon, { color: colors.success }]}>📈</Text>
                    <Text style={[styles.trendText, { color: colors.success }]}>Active tracking range</Text>
                  </View>
                </View>
                <View style={[styles.heroIcon, { backgroundColor: colors.primary + '15' }]}>
                  <Text style={styles.heroIconText}>💰</Text>
                </View>
              </View>
            </View>

            {/* Workflow Dashboard */}
            <View style={styles.statsGrid}>
              <View style={[styles.statCard, { backgroundColor: colors.surface, borderLeftColor: colors.success }, tokens.shadow.card]}>
                <View style={[styles.statIconWrapper, { backgroundColor: colors.success + '15' }]}>
                  <Text style={styles.statIcon}>📦</Text>
                </View>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Orders</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{dynamicTotalOrders}</Text>
              </View>

              <View style={[styles.statCard, { backgroundColor: colors.surface, borderLeftColor: colors.warning }, tokens.shadow.card]}>
                <View style={[styles.statIconWrapper, { backgroundColor: colors.warning + '15' }]}>
                  <Text style={styles.statIcon}>⏳</Text>
                </View>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Pending</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{pendingCount}</Text>
              </View>
            </View>

            <View style={styles.statsGrid}>
              <View style={[styles.statCard, { backgroundColor: colors.surface, borderLeftColor: colors.primary }, tokens.shadow.card]}>
                <View style={[styles.statIconWrapper, { backgroundColor: colors.primary + '15' }]}>
                  <Text style={styles.statIcon}>👨‍🍳</Text>
                </View>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Preparing</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{preparingCount}</Text>
              </View>

              <View style={[styles.statCard, { backgroundColor: colors.surface, borderLeftColor: colors.success }, tokens.shadow.card]}>
                <View style={[styles.statIconWrapper, { backgroundColor: colors.success + '15' }]}>
                  <Text style={styles.statIcon}>✅</Text>
                </View>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Completed</Text>
                <Text style={[styles.statValue, { color: colors.text }]}>{completedCount}</Text>
              </View>
            </View>

            {/* Quick Insights List */}
            <View style={[styles.insightCard, { backgroundColor: colors.surface }, tokens.shadow.card]}>
              <Text style={[styles.insightTitle, { color: colors.text }]}>💡 Range Insights</Text>
              <View style={styles.insightItem}>
                <Text style={styles.insightBullet}>•</Text>
                <Text style={[styles.insightText, { color: colors.textSecondary }]}>
                  Average order value: ₹{dynamicTotalOrders > 0 ? Math.round(calculateRevenue() / dynamicTotalOrders) : 0}
                </Text>
              </View>
              <View style={styles.insightItem}>
                <Text style={styles.insightBullet}>•</Text>
                <Text style={[styles.insightText, { color: colors.textSecondary }]}>
                  Data period: {timeFilter === 'today' ? '24 Hours' : timeFilter === 'week' ? 'Last 7 Days' : 'Last 30 Days'}
                </Text>
              </View>
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingBottom: 70,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 24,
    borderBottomLeftRadius: 30, // Updated curve design
    borderBottomRightRadius: 30, // Updated curve design
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#fff',
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
    marginBottom: 20,
  },
  filterContainer: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12,
  },
  filterText: {
    fontSize: 13,
    letterSpacing: 0.3,
  },
  reportsContainer: {
    paddingHorizontal: 16,
  },
  heroCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    elevation: 4,
  },
  heroCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  heroValue: {
    fontSize: 40,
    fontWeight: '900',
    marginBottom: 10,
    letterSpacing: -1.5,
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendIcon: {
    fontSize: 18,
    fontWeight: '700',
  },
  trendText: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroIconText: {
    fontSize: 34,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 18,
    padding: 16,
    borderLeftWidth: 5,
    elevation: 2,
  },
  statIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statIcon: {
    fontSize: 22,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  insightCard: {
    borderRadius: 18,
    padding: 24,
    marginTop: 8,
    elevation: 2,
    marginBottom: 20,
  },
  insightTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  insightBullet: {
    fontSize: 18,
    color: '#FF6B00',
  },
  insightText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
});
