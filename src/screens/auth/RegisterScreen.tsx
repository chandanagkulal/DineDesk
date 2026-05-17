import React, { useState } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { supabase } from '../../lib/supabase';

export default function Register({ navigation }: any) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  // Only allow Student and CollegeStaff
  const [role, setRole] = useState('Student');
  const [loading, setLoading] = useState(false);

  const validateForm = () => {
    if (!name.trim() || !email.trim() || !phone.trim() || !password.trim() || !confirmPassword.trim()) {
      Alert.alert('Error', 'Please fill all fields');
      return false;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return false;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }

    if (!/^\d{10}$/.test(phone)) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    // Only allow Student and CollegeStaff roles
    if (role !== 'Student' && role !== 'CollegeStaff') {
      Alert.alert('Error', 'Only Student and College Staff can register.');
      return;
    }

    setLoading(true);

    // 1️⃣ Create auth user with password (NO EMAIL VERIFICATION)
    const { data: authData, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password: password.trim(),
      options: {
        emailRedirectTo: undefined,
        data: {
          full_name: name.trim(),
          phone: phone.trim(),
          role: role,
        },
      },
    });

    if (signUpError) {
      setLoading(false);
      Alert.alert('❌ Registration Failed', signUpError.message);
      return;
    }

    if (!authData.user) {
      setLoading(false);
      Alert.alert('Error', 'Failed to create user');
      return;
    }

    // 2️⃣ Create profile in profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .insert([
        {
          id: authData.user.id,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          role: role, // Only Student and CollegeStaff allowed
          is_active: true,
        },
      ]);

    if (profileError) {
      console.error('Profile error:', profileError);
      // Still continue even if profile creation fails
    }

    // 3️⃣ Always send user to Login after registration
    setLoading(false);
    Alert.alert(
      '✅ Registration Successful',
      'Your account has been created! Please login to continue.',
      [
        {
          text: 'Go to Login',
          onPress: () => navigation.navigate('Login'),
        },
      ]
    );
  };

  // 🔑 GOOGLE SIGN UP
  const continueWithGoogle = async () => {
    setLoading(true);
    try {
      // Only allow Google sign-up for Student and CollegeStaff
      if (role !== 'Student' && role !== 'CollegeStaff') {
        Alert.alert('Error', 'Only Student and College Staff can register.');
        setLoading(false);
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'https://drhkxyhffyndzvsgdufd.supabase.co/auth/v1/callback',
        },
      });

      if (error) {
        Alert.alert('❌ Google Error', error.message);
        setLoading(false);
        return;
      }

      // Wait a moment for auth state to update
      setTimeout(async () => {
        const { data: { user } } = await supabase.auth.getUser();

        if (user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .insert([
              {
                id: user.id,
                name: user.user_metadata?.full_name || 'Google User',
                email: user.email,
                phone: user.user_metadata?.phone || '',
                role: role, // Use selected role
                is_active: true,
              },
            ]);

          if (profileError && profileError.code !== 'PGRST116') {
            console.log('Profile creation issue:', profileError);
          }

          Alert.alert('✅ Welcome', 'Google sign-up successful!');
          navigation.navigate('UserDashboard');
        }
        setLoading(false);
      }, 1000);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Google sign-up failed');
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
          <Text style={styles.cardTitle}>Create Account</Text>
          <Text style={styles.subtitle}>Register to access DineDesk</Text>

          <AppInput
            placeholder="Full Name"
            value={name}
            onChangeText={setName}
            editable={!loading}
            icon="👤"
          />

          <AppInput
            placeholder="Email address"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
            icon="✉️"
          />

          <AppInput
            placeholder="Phone (10 digits)"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            editable={!loading}
            icon="📱"
            maxLength={10}
          />

          <View style={styles.passwordContainer}>
            <AppInput
              placeholder="Password (min 6 characters)"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              editable={!loading}
              icon="🔒"
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowPassword(!showPassword)}
            >
              <Text style={{ fontSize: 18 }}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.passwordContainer}>
            <AppInput
              placeholder="Confirm Password"
              secureTextEntry={!showConfirmPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              editable={!loading}
              icon="🔒"
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              <Text style={{ fontSize: 18 }}>{showConfirmPassword ? '👁️' : '👁️‍🗨️'}</Text>
            </TouchableOpacity>
          </View>

          {/* ROLE PICKER (restricted) */}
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
            title={loading ? 'Creating Account...' : 'Sign Up'}
            onPress={handleRegister}
            disabled={loading}
          />

          <Text style={styles.loginText}>
            Already have an account?{' '}
            <Text
              style={styles.loginLink}
              onPress={() => navigation.navigate('Login')}
            >
              Login
            </Text>
          </Text>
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
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  logo: {
    fontSize: 60,
    marginBottom: 12,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#111827',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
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
    marginBottom: 18,
  },
  passwordContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  eyeIcon: {
    position: 'absolute',
    right: 16,
    top: 16,
    zIndex: 10,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    marginBottom: 16,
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
  termsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  checkbox: {
    fontSize: 20,
    marginRight: 10,
    fontWeight: 'bold',
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: '#6B7280',
  },
  termsLink: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  or: {
    marginHorizontal: 12,
    color: '#6B7280',
    fontWeight: '600',
  },
  loginText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 16,
  },
  loginLink: {
    color: '#3B82F6',
    fontWeight: '700',
  },
});
