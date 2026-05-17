import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { supabase } from '../../lib/supabase';

export default function ProfileSetupScreen({ navigation }: any) {
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Student');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    // Fetch the current user on load
    const getUserInfo = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
      } else {
        Alert.alert('Error', 'No user session found. Please login again.');
        navigation.replace('Login');
      }
    };
    getUserInfo();
  }, []);

  const handleCompleteSetup = async () => {
    if (!user) return;
    
    setLoading(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .upsert([
          {
            id: user.id,
            name: user.user_metadata?.full_name || 'Google User',
            email: user.email,
            phone: phone.trim(),
            role: role,
            is_active: true,
          },
        ], { onConflict: 'id', ignoreDuplicates: false });

      if (error) throw error;

      // Navigate to correct dashboard based on role
      if (role === 'CollegeStaff') {
        navigation.replace('StaffDashboard');
      } else {
        navigation.replace('UserDashboard');
      }
    } catch (err: any) {
      console.error('Error completing profile:', err);
      Alert.alert('Setup Failed', err.message || 'Could not complete profile setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Complete Your Profile</Text>
          <Text style={styles.subtitle}>Let us know a little more about you to get started.</Text>

          <AppInput
            placeholder="Phone Number (Optional)"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            editable={!loading}
            icon="📱"
            maxLength={10}
          />

          <View style={styles.pickerWrapper}>
            <Text style={styles.pickerLabel}>Select Role</Text>
            <Picker
              selectedValue={role}
              onValueChange={(value) => setRole(value)}
              style={styles.picker}
              enabled={!loading}
            >
              <Picker.Item label="Student" value="Student" />
              <Picker.Item label="College Staff" value="CollegeStaff" />
            </Picker>
          </View>

          <AppButton
            title={loading ? 'Saving...' : 'Complete Setup'}
            onPress={handleCompleteSetup}
            disabled={loading}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 26,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 22,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    marginBottom: 24,
    overflow: 'hidden',
    backgroundColor: '#F9FAFB',
  },
  pickerLabel: {
    fontSize: 12,
    color: '#6B7280',
    paddingLeft: 12,
    paddingTop: 8,
  },
  picker: {
    height: 48,
    width: '100%',
  },
});
