import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

const Users: React.FC = () => {
  const { colors, tokens } = useTheme();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      const { data, error } = await import('../../lib/supabase').then(m => m.supabase)
        .then(supabase => supabase.from('profiles').select('*'));
      if (!error && data) setUsers(data);
      setLoading(false);
    };
    fetchUsers();
  }, []);
  const totalUsers = users.length;
  const activeUsers = users.filter(u => u.is_active).length;
  return (
    <ScrollView style={[styles.content, { backgroundColor: colors.background }]}> 
      <View style={[styles.header, { backgroundColor: colors.surface }]}> 
        <Text style={[styles.headerTitle, { color: colors.text }]}>User Management</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>View and manage all registered users</Text>
      </View>
      <View style={styles.usersContainer}>
        <View style={[styles.statsCard, { backgroundColor: colors.surface }, tokens.shadow.card]}>
          <View style={[styles.statItem, { borderRightWidth: 1, borderRightColor: colors.background }]}> 
            <View style={[styles.statIconBox, { backgroundColor: colors.primary + '15' }]}> 
              <Text style={styles.statEmoji}>👤</Text>
            </View>
            <Text style={[styles.statNum, { color: colors.text }]}>{totalUsers}</Text>
            <Text style={[styles.statText, { color: colors.textSecondary }]}>Total Users</Text>
          </View>
          <View style={styles.statItem}>
            <View style={[styles.statIconBox, { backgroundColor: colors.success + '15' }]}> 
              <Text style={styles.statEmoji}>✅</Text>
            </View>
            <Text style={[styles.statNum, { color: colors.text }]}>{activeUsers}</Text>
            <Text style={[styles.statText, { color: colors.textSecondary }]}>Active Now</Text>
          </View>
        </View>
        {loading ? (
          <Text style={{ textAlign: 'center', color: colors.textSecondary, marginTop: 20 }}>Loading users...</Text>
        ) : users.length === 0 ? (
          <View style={[styles.emptyStateCard, { backgroundColor: colors.surface }, tokens.shadow.card]}>
            <View style={[styles.emptyIconContainer, { backgroundColor: colors.primary + '10' }]}> 
              <Text style={styles.emptyIcon}>👥</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Users</Text>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No users found in the system.</Text>
          </View>
        ) : (
          <View style={{ marginTop: 20 }}>
            {users.map((user, idx) => (
              <View key={user.id || idx} style={[styles.userRow, { backgroundColor: colors.surface }]}> 
                <Text style={{ color: colors.text, fontWeight: 'bold' }}>{user.name || user.email}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{user.role}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{user.email}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Active: {user.is_active ? 'Yes' : 'No'}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
};

export default Users;

const styles = StyleSheet.create({
  userRow: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  content: {
    flex: 1,
    paddingBottom: 70,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 24,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
  },
  usersContainer: {
    paddingHorizontal: 16,
  },
  statsCard: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statEmoji: {
    fontSize: 28,
  },
  statNum: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 4,
  },
  statText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyStateCard: {
    borderRadius: 20,
    padding: 40,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
