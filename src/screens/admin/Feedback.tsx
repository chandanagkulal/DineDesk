import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { supabase } from '../../lib/supabase';

export const Feedback: React.FC = () => {
  const { colors, tokens } = useTheme();
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null); // feedback id being saved
  const [responses, setResponses] = useState<{ [id: string]: string }>({});

  useEffect(() => {
    fetchFeedbacks();
  }, []);

  const fetchFeedbacks = async () => {
    setLoading(true);
    // Join profiles to get user name
    const { data, error } = await supabase
      .from('feedback')
      .select('*, profiles:profiles(user_id:id, name)')
      .order('created_at', { ascending: false });
    if (!error && data) {
      setFeedbacks(data);
      // Initialize responses state
      const resp: { [id: string]: string } = {};
      data.forEach((f: any) => { resp[f.id] = f.response || ''; });
      setResponses(resp);
    }
    setLoading(false);
  };

  const handleResponseChange = (id: string, text: string) => {
    setResponses((prev) => ({ ...prev, [id]: text }));
  };

  const handleSaveResponse = async (id: string) => {
    setSaving(id);
    const response = responses[id];
    const { error } = await supabase
      .from('feedback')
      .update({ response })
      .eq('id', id);
    setSaving(null);
    if (error) {
      Alert.alert('Error', 'Failed to save response: ' + error.message);
    } else {
      Alert.alert('Success', 'Response saved!');
      fetchFeedbacks();
    }
  };

  return (
    <View style={[styles.content, { backgroundColor: colors.background }]}> 
      <View style={[styles.header, { backgroundColor: colors.primary }]}> 
        <Text style={styles.headerTitle}>Feedback Management</Text>
        <Text style={styles.headerSubtitle}>View and respond to user feedback</Text>
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={styles.feedbackContainer}>
          {feedbacks.length === 0 ? (
            <View style={[styles.emptyStateCard, { backgroundColor: colors.surface }]}> 
              <View style={[styles.emptyIconContainer, { backgroundColor: colors.primary + '22' }]}> 
                <Text style={styles.emptyIcon}>📝</Text>
              </View>
              <Text style={styles.emptyTitle}>No Feedback Yet</Text>
              <Text style={styles.emptyText}>There is no feedback from users yet. Encourage users to share their experience!</Text>
            </View>
          ) : (
            feedbacks.map((fb: any) => {
              // Get user name from joined profile if available
              const userName = fb.profiles?.name || 'Anonymous';
              // Show rating as stars if present
              const rating = fb.rating ? '★'.repeat(fb.rating) + '☆'.repeat(5 - fb.rating) : null;
              // Show category if present
              const category = fb.category ? fb.category.replace('_', ' ') : null;
              // Format date
              const dateStr = fb.created_at ? new Date(fb.created_at).toLocaleString() : '';
              return (
                <View key={fb.id} style={{ marginBottom: 24, backgroundColor: colors.surface, borderRadius: 16, padding: 16, elevation: 2 }}>
                  <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 4 }}>Feedback</Text>
                  {rating && (
                    <Text style={{ color: colors.warning, fontWeight: '700', marginBottom: 2 }}>{rating}</Text>
                  )}
                  {category && (
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 2 }}>Category: {category}</Text>
                  )}
                  <Text style={{ color: colors.text, marginBottom: 8 }}>{fb.comments || fb.message || ''}</Text>
                  <Text style={{ fontSize: 12, color: colors.text + '99', marginBottom: 8 }}>By: {userName} | {dateStr}</Text>
                  <Text style={{ fontWeight: '600', marginBottom: 4 }}>Admin Response:</Text>
                  <TextInput
                    style={{
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 8,
                      padding: 8,
                      marginBottom: 8,
                      backgroundColor: colors.background,
                    }}
                    placeholder="Write a response..."
                    value={responses[fb.id]}
                    onChangeText={(text) => handleResponseChange(fb.id, text)}
                    multiline
                  />
                  <TouchableOpacity
                    style={{
                      backgroundColor: colors.primary,
                      borderRadius: 8,
                      paddingVertical: 10,
                      alignItems: 'center',
                      opacity: saving === fb.id ? 0.6 : 1,
                    }}
                    onPress={() => handleSaveResponse(fb.id)}
                    disabled={saving === fb.id}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700' }}>{saving === fb.id ? 'Saving...' : 'Save Response'}</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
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
  feedbackContainer: {
    paddingHorizontal: 16,
  },
  ratingOverview: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    gap: 20,
  },
  ratingLeft: {
    alignItems: 'center',
    paddingRight: 20,
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
  },
  ratingScore: {
    fontSize: 48,
    fontWeight: '900',
    marginBottom: 8,
  },
  starsContainer: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  star: {
    fontSize: 14,
  },
  ratingCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  ratingBars: {
    flex: 1,
    gap: 6,
  },
  ratingBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '600',
    width: 28,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  barCount: {
    fontSize: 11,
    fontWeight: '600',
    width: 20,
    textAlign: 'right',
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
