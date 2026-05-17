import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { supabase } from '../../lib/supabase';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';

// Compliment options

type Compliment =
  | '😋 Delicious food!'
  | '⚡ Fast service'
  | '👍 Great quality'
  | '🔥 Amazing taste'
  | '💯 Excellent staff'
  | '✨ Fresh & healthy';

const COMPLIMENTS: Compliment[] = [
  '😋 Delicious food!',
  '⚡ Fast service',
  '👍 Great quality',
  '🔥 Amazing taste',
  '💯 Excellent staff',
  '✨ Fresh & healthy',
];

type Feedback = {
  id: string;
  user_id: string;
  order_id?: string;
  rating: number;
  comments: string;
  created_at: string;
  response?: string; // Admin response (optional)
};


interface FeedbackScreenProps {
  userId: string;
}

const FeedbackScreen: React.FC<FeedbackScreenProps> = ({ userId }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isFocused = useIsFocused();
  const { colors } = useTheme();
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  // const [modalVisible, setModalVisible] = useState(false);
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [suggestions, setSuggestions] = useState<string[]>([
    'How was your food?',
    'Was the service fast?',
    'Would you recommend us?',
    'Share your honest experience!'
  ]);
  const [selectedCompliments, setSelectedCompliments] = useState<Compliment[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isFocused) {
      fetchFeedbacks();
    }
  }, [isFocused]);

  const fetchFeedbacks = async () => {
    const { data, error } = await supabase
      .from('feedback')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) setFeedbacks(data as Feedback[]);
  };

  const handleCompliment = (compliment: Compliment) => {
    setSelectedCompliments((prev) =>
      prev.includes(compliment)
        ? prev.filter((c) => c !== compliment)
        : [...prev, compliment]
    );
  };

  const handleSubmit = async () => {
    if (!rating) {
      Alert.alert('Validation', 'Please select a rating.');
      return;
    }
    if (!userId) {
      Alert.alert('Validation', 'User ID missing!');
      return;
    }
    setSubmitting(true);
    const fullComment = [...selectedCompliments, comment].filter(Boolean).join(' ');
    console.log('Submitting feedback:', { userId, rating, fullComment });
    const { error } = await supabase.from('feedback').insert({
      user_id: userId,
      rating,
      comments: fullComment,
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('Error', 'Error submitting feedback: ' + error.message);
      console.log('Supabase error:', error);
      return;
    }
    // setModalVisible(false); // Modal removed, no longer needed
    setRating(0);
    setComment('');
    setSelectedCompliments([]);
    fetchFeedbacks();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}> 
        <Text style={[styles.headerTitle, { color: colors.surface }]}>Your Feedback</Text>
        <Text style={[styles.headerSubtitle, { color: colors.surface + 'CC' }]}>Ratings and reviews you submitted</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('AddReview', { userId })}
        >
          <Text style={[styles.addButtonText, { color: colors.primary }]}>Add Review</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={feedbacks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.surface }] }>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Text style={[styles.starIcon, { color: colors.primary }]}>5★</Text>
                <Text style={[styles.ratingText, { color: colors.primary }]}>{item.rating}/5</Text>
              </View>
              <Text style={[styles.comment, { color: colors.text }]}>{item.comments}</Text>
              {item.response ? (
                <View style={[styles.responseBox, { backgroundColor: colors.primary + '15' }] }>
                  <Text style={[styles.responseLabel, { color: colors.primary }]}>Admin Response:</Text>
                  <Text style={[styles.responseText, { color: colors.text }]}>{item.response}</Text>
                </View>
              ) : null}
              <Text style={[styles.date, { color: colors.textSecondary }]}>{new Date(item.created_at).toLocaleString()}</Text>
            </View>
        )}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.textSecondary, marginTop: 32 }}>No feedback yet.</Text>}
      />
      {/* Modal removed: now handled by AddReviewScreen */}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    alignItems: 'flex-start',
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
  addButton: {
    position: 'absolute',
    right: 20,
    top: 60,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 6,
    elevation: 2,
  },
  addButtonText: {
    color: '#9B5DE5',
    fontWeight: 'bold',
    fontSize: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  starIcon: {
    fontSize: 20,
    color: '#9B5DE5',
    marginRight: 6,
  },
  ratingText: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#9B5DE5',
  },
  comment: {
    fontSize: 15,
    color: '#333',
    marginBottom: 6,
  },
  date: {
    fontSize: 12,
    color: '#888',
  },
    responseBox: {
      backgroundColor: '#F3E8FF',
      borderRadius: 10,
      padding: 10,
      marginTop: 8,
      marginBottom: 4,
    },
    responseLabel: {
      color: '#7C3AED',
      fontWeight: 'bold',
      fontSize: 13,
      marginBottom: 2,
    },
    responseText: {
      color: '#333',
      fontSize: 14,
    },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    width: '90%',
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#9B5DE5',
    textAlign: 'center',
  },
  star: {
    fontSize: 32,
    color: '#ccc',
    marginHorizontal: 2,
  },
  complimentLabel: {
    fontSize: 14,
    color: '#888',
    marginTop: 8,
    marginBottom: 4,
  },
  complimentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  complimentBtn: {
    backgroundColor: '#F3E8FF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    margin: 4,
  },
  complimentBtnActive: {
    backgroundColor: '#fff',
    borderColor: '#9B5DE5',
    borderWidth: 1.5,
  },
  complimentText: {
    color: '#7C3AED',
    fontWeight: 'bold',
    fontSize: 13,
  },
  inputBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    marginTop: 8,
    padding: 8,
  },
  inputLabel: {
    color: '#888',
    fontSize: 13,
    marginBottom: 2,
  },
  input: {
    minHeight: 40,
    color: '#333',
    fontSize: 15,
  },
  cancelBtn: {
    marginRight: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  submitBtn: {
    backgroundColor: '#9B5DE5',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 24,
  },
});

export default FeedbackScreen;
