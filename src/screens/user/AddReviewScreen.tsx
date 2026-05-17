
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ScrollView } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { supabase } from '../../lib/supabase';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';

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

const SUGGESTIONS: string[] = [
  'How was your food?',
  'Was the service fast?',
  'Would you recommend us?',
  'Share your honest experience!'
];

type Props = NativeStackScreenProps<RootStackParamList, 'AddReview'>;

const AddReviewScreen: React.FC<Props> = ({ route, navigation }) => {
  const { userId } = route.params;
  const { colors } = useTheme();
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [selectedCompliments, setSelectedCompliments] = useState<Compliment[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);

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
    const { error } = await supabase.from('feedback').insert({
      user_id: userId,
      rating,
      comments: fullComment,
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('Error', 'Error submitting feedback: ' + error.message);
      return;
    }
    Alert.alert('Success', 'Thank you for your feedback!');
    navigation.goBack();
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', backgroundColor: colors.background }}>
      <View style={styles.modalCard}>
        <Text style={styles.modalTitle}>Add a Review</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 8 }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity key={star} onPress={() => setRating(star)}>
              <Text style={[styles.star, rating >= star && { color: '#FFD700' }]}>★</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.complimentLabel}>Quick Compliments (tap to add):</Text>
        <View style={styles.complimentGrid}>
          {COMPLIMENTS.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.complimentBtn, selectedCompliments.includes(c) && styles.complimentBtnActive]}
              onPress={() => handleCompliment(c)}
            >
              <Text style={[styles.complimentText, selectedCompliments.includes(c) && { color: '#9B5DE5' }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Suggestions */}
        {SUGGESTIONS.length > 0 && (
          <View style={{ marginBottom: 8 }}>
            <Text style={{ color: '#7C3AED', fontWeight: 'bold', marginBottom: 4 }}>Suggestions:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((s, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={{ backgroundColor: '#E0E7FF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, margin: 2 }}
                  onPress={() => setComment(comment ? comment + ' ' + s : s)}
                >
                  <Text style={{ color: '#6366F1', fontSize: 13 }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        <View style={styles.inputBox}>
          <Text style={styles.inputLabel}>Write your compliments or feedback here...</Text>
          <TextInput
            style={styles.input}
            multiline
            value={comment}
            onChangeText={setComment}
            placeholder="Type here..."
          />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.cancelBtn}>
            <Text style={{ color: '#FF4D4F', fontWeight: 'bold' }}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleSubmit}
            style={[styles.submitBtn, { opacity: submitting ? 0.6 : 1 }]}
            disabled={submitting}
          >
            <Text style={{ color: '#fff', fontWeight: 'bold' }}>Submit</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    margin: 24,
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

export default AddReviewScreen;
