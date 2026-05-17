import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import AppInput from '../../components/AppInput';
import AppButton from '../../components/AppButton';
import { supabase } from '../../lib/supabase';


export default function CanteenStaffLogin({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async () => {
    setLoading(true);
    setError('');
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInError) {
        setError(signInError.message || 'Login failed');
        Alert.alert('Login Error', signInError.message || 'Login failed');
        setLoading(false);
        return;
      }
      if (!data.user) {
        setError('No user found');
        Alert.alert('Error', 'No user found');
        setLoading(false);
        return;
      }
      // Check if user is canteen staff
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();
      if (
        profileError ||
        !profileData ||
        !profileData.role ||
        profileData.role.toLowerCase() !== 'canteenstaff'.toLowerCase()
      ) {
        await supabase.auth.signOut();
        setError('Not authorized');
        Alert.alert('Access Denied', 'You are not authorized as canteen staff');
        setLoading(false);
        return;
      }
      navigation.replace('StaffDashboard'); // Ensure staff go to StaffDashboard after login
      setLoading(false);
    } catch (err: any) {
      setError('Login failed');
      Alert.alert('Login Error', err.message || 'Login failed');
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Canteen Staff Login</Text>
        <Text style={styles.subtitle}>
          Login to manage canteen operations
        </Text>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <AppInput
          placeholder="Staff Email"
          value={email}
          onChangeText={(text: string) => {
            setEmail(text);
            setError('');
          }}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!loading}
        />

        <AppInput
          placeholder="Password"
          secureTextEntry
          value={password}
          onChangeText={(text: string) => {
            setPassword(text);
            setError('');
          }}
          editable={!loading}
        />

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#10B981" />
            <Text style={styles.loadingText}>Verifying credentials...</Text>
          </View>
        ) : (
          <AppButton
            title="Login"
            onPress={login}
            disabled={!email.trim() || !password || loading}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F8',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  errorText: {
    fontSize: 13,
    color: '#EF4444',
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  loadingText: {
    marginLeft: 10,
    color: '#6B7280',
    fontSize: 15,
  },
});
