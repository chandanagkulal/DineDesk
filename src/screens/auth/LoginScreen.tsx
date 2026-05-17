import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Linking,
} from 'react-native';
import AppInput from '../../components/AppInput';

import AppButton from '../../components/AppButton';
import { supabase } from '../../lib/supabase';
import InAppBrowser from 'react-native-inappbrowser-reborn';

export default function Login({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Listen for OAuth callback
  useEffect(() => {
    // Check auth state immediately
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        try {
          // Fetch user profile to check role (do NOT insert here)
          const { data: profileData, error: profileError } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', session.user.id)
            .maybeSingle();
          if (profileError) {
            console.warn('checkAuth profile select error:', profileError);
            // If we cannot read profile, fall back to UserDashboard to avoid blocking
            navigation.navigate('UserDashboard');
            return;
          }
          if (!profileData) {
            // No profile row yet — send user to profile setup (do NOT create here)
            navigation.navigate('ProfileSetup');
            return;
          }
          if (profileData.role === 'CanteenStaff') {
            navigation.navigate('StaffDashboard');
          } else {
            navigation.navigate('UserDashboard');
          }
        } catch (err) {
          console.error('checkAuth unexpected error:', err);
          navigation.navigate('UserDashboard');
        }
      }
    };

    checkAuth();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth event:', event);

      if (event === 'SIGNED_IN' && session?.user) {
        try {
          console.log('[Login] SIGNED_IN for user:', session.user.id);
          // Only SELECT on sign-in. If profile exists, route accordingly. If missing, go to ProfileSetup.
          const { data: existingProfile, error: fetchError } = await supabase
            .from('profiles')
            .select('id, role')
            .eq('id', session.user.id)
            .maybeSingle();

          if (fetchError) {
            console.error('[Login] profile select error:', fetchError);
            Alert.alert('Login Error', 'Unable to load profile. Check console.');
            return;
          }

          if (!existingProfile) {
            console.log('[Login] profile missing for:', session.user.id, 'navigating to ProfileSetup');
            navigation.navigate('ProfileSetup');
            return;
          }

          // Profile exists — route based on role
          console.log('[Login] profile found:', existingProfile);
          if (existingProfile.role && existingProfile.role.toLowerCase() === 'canteenstaff') {
            navigation.navigate('StaffDashboard');
          } else if (existingProfile.role && existingProfile.role.toLowerCase() === 'admin') {
            navigation.navigate('AdminDashboard');
          } else {
            navigation.navigate('UserDashboard');
          }
        } catch (err: any) {
          console.error('Profile select unexpected error:', err);
          Alert.alert('Login Error', 'Unexpected error during login. Check console.');
        }
      }
    });

    // Handle deep links for OAuth callback
    const handleDeepLink = async (event: { url: string }) => {
      if (event.url) {
        console.log('📲 Deep link received:', event.url);
        // Close InAppBrowser if open
        if (InAppBrowser.close) {
          InAppBrowser.close();
        }
        // Check if it's an auth callback
        if (event.url.includes('auth/callback') || event.url.includes('access_token')) {
          console.log('🔐 Processing OAuth callback...');
          try {
            const url = new URL(event.url.replace('dinedesk://', 'https://placeholder.com/'));
            const access_token = url.searchParams.get('access_token');
            const refresh_token = url.searchParams.get('refresh_token');
            if (access_token && refresh_token) {
              setLoading(true);
              const { data, error } = await supabase.auth.setSession({
                access_token,
                refresh_token,
              });
              setLoading(false);
              if (error) {
                console.error('Session error:', error);
                Alert.alert('Login Error', error.message);
              }
            }
          } catch (err) {
            setLoading(false);
            console.error('URL parsing error:', err);
          }
        }
      }
    };

    const linkSubscription = Linking.addEventListener('url', handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription?.unsubscribe();
      linkSubscription.remove();
    };
  }, [navigation]);

  // 🔐 PASSWORD LOGIN
  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter email and password');
      return;
    }

    setLoading(true);
    const start = Date.now();
    console.log('Attempting login for:', email.trim());
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password.trim(),
    });
    setLoading(false);

    if (error) {
      console.error('Login error:', error);
      if (error.message.includes('Invalid login credentials')) {
        Alert.alert(
          '❌ Login Failed',
          'Invalid email or password.\n\nIf you don\'t have an account, please tap "Sign up" below to register.',
          [
            { text: 'OK', style: 'cancel' },
            { text: 'Sign Up', onPress: () => navigation.navigate('Register') }
          ]
        );
      } else {
        Alert.alert('❌ Login Failed', error.message);
      }
      return;
    }

    if (data.user) {
      console.log('Login successful for:', data.user.email, 'in', Date.now() - start, 'ms');
      // Navigate immediately for faster UX
      navigation.navigate('UserDashboard');
      // Optionally, fetch profile in the background if needed
      // const { data: profileData, error: profileError } = await supabase
      //   .from('profiles')
      //   .select('role')
      //   .eq('id', data.user.id)
      //   .maybeSingle();
      // if (profileData?.role === 'CanteenStaff') {
      //   navigation.navigate('StaffDashboard');
      // }
    }
  };

  // 🔑 GOOGLE LOGIN
  const continueWithGoogle = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: 'dinedesk://auth/callback',
          skipBrowserRedirect: true, // Prevents auto browser open
        },
      });

      if (error) {
        setLoading(false);
        Alert.alert('❌ Error', error.message);
        return;
      }

      if (data?.url) {
        if (await InAppBrowser.isAvailable()) {
          await InAppBrowser.open(data.url, {
            dismissButtonStyle: 'close',
            preferredBarTintColor: '#6200ee',
            preferredControlTintColor: 'white',
            showTitle: true,
          });
        } else {
          setLoading(false);
          Alert.alert('Error', 'In-app browser not available');
        }
      } else {
        setLoading(false);
        Alert.alert('Error', 'No OAuth URL received from Supabase');
      }
    } catch (err: any) {
      setLoading(false);
      Alert.alert('❌ Error', err.message || 'Google login failed');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome Back</Text>
          <Text style={styles.subtitle}>Login to your account</Text>

          <AppInput
            placeholder="Email address"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
            icon="✉️"
          />
          <View style={styles.passwordContainer}>
            <AppInput
              placeholder="Password"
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

          <AppButton
            title={loading ? 'Logging in...' : 'Login'}
            onPress={handleLogin}
            disabled={loading}
          />

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.or}>OR</Text>
            <View style={styles.line} />
          </View>

          <AppButton
            title="Continue with Google"
            type="secondary"
            onPress={continueWithGoogle}
            disabled={loading}
          />

          <Text style={styles.signupText}>
            Don't have an account?{' '}
            <Text
              style={styles.signupLink}
              onPress={() => navigation.navigate('Register')}
            >
              Sign up
            </Text>
          </Text>

          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => navigation.navigate('CanteenStaffLogin')}
            disabled={loading}
          >
            <Text style={styles.linkBtnText}>🍽️ Canteen Staff Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => navigation.navigate('AdminLogin')}
            disabled={loading}
          >
            <Text style={styles.linkBtnText}>👨‍💼 Admin Login</Text>
          </TouchableOpacity>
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
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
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
  signupText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 18,
  },
  signupLink: {
    color: '#3B82F6',
    fontWeight: '700',
  },
  adminBtn: {
    marginTop: 20,
    paddingVertical: 12,
    alignItems: 'center',
  },
  adminBtnText: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '600',
  },
    linkBtn: {
      marginTop: 12,
      alignItems: 'center',
      paddingVertical: 8,
    },
    linkBtnText: {
      color: '#7B61FF',
      fontWeight: 'bold',
      fontSize: 16,
      textDecorationLine: 'none',
    },
});
