import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Modal, Image } from 'react-native';
import * as ImagePicker from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import { styles } from './styles';
import { supabase } from '../../lib/supabase';
import { SUPABASE_URL } from '../../config/env';

// --- Types ---
interface ProfileTabProps {
  colors: any;
  logout: () => void;
  openDrawer: () => void;
  superCoins: number;
  orders: any[];
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone: string;
  created_at: string;
  avatar_url?: string;
}

interface Order {
  id: string;
  status: string;
  totalPrice: number;
  created_at: string;
  tokenNumber?: string;
  items: any[];
  itemCount: number;
  [key: string]: any;
}

export function ProfileTab(props: ProfileTabProps) {
  const { colors, logout, openDrawer, superCoins, orders } = props;
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(false); // default to false
  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false);
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [passwordLoading, setPasswordLoading] = useState<boolean>(false);
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>('');
  const [editPhone, setEditPhone] = useState<string>('');
  const [editLoading, setEditLoading] = useState<boolean>(false);
  const [avatarUploading, setAvatarUploading] = useState<boolean>(false);
  // Pick and upload profile picture
  const handlePickAvatar = async () => {
    try {
      setAvatarUploading(true);
      ImagePicker.launchImageLibrary(
        { mediaType: 'photo', quality: 0.7 },
        async (response) => {
          try {
            if (response.didCancel || !response.assets || response.assets.length === 0) {
              setAvatarUploading(false);
              return;
            }
            const asset = response.assets[0];
            if (!asset.uri) {
              setAvatarUploading(false);
              Alert.alert('Error', 'No image selected.');
              return;
            }
            console.log('Picked image asset:', asset);
            const fileName = `avatar_${userProfile?.id}_${Date.now()}.jpg`;
            // Use react-native-fs to read the file as base64
            let base64Data;
            try {
              // Remove file:// if present
              const filePath = asset.uri.startsWith('file://') ? asset.uri.replace('file://', '') : asset.uri;
              base64Data = await RNFS.readFile(filePath, 'base64');
              console.log('Read file as base64, length:', base64Data.length);
            } catch (fsErr) {
              console.error('Failed to read image file with RNFS:', fsErr, asset.uri);
              Alert.alert('Error', 'Failed to read image file. Try a different image.');
              setAvatarUploading(false);
              return;
            }
            // Use FormData and file URI for upload
            try {
              const formData = new FormData();
              formData.append('file', {
                uri: asset.uri,
                name: fileName,
                type: asset.type || 'image/jpeg',
              });
              // Get Supabase URL from config
              const supabaseUrl = SUPABASE_URL.replace(/\/$/, '');
              const uploadUrl = `${supabaseUrl}/storage/v1/object/avatars/${fileName}`;
              // Get access token
              const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
              if (sessionError || !sessionData?.session?.access_token) {
                throw new Error('Could not get Supabase access token');
              }
              const accessToken = sessionData.session.access_token;
              const response = await fetch(uploadUrl, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${accessToken}`,
                  'x-upsert': 'true',
                },
                body: formData,
              });
              if (!response.ok) {
                throw new Error('Failed to upload image to Supabase Storage');
              }
              // Get public URL
              const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(fileName);
              const avatarUrl = urlData?.publicUrl;
              if (!avatarUrl) {
                console.error('Failed to get public URL for uploaded avatar');
                throw new Error('Failed to get public URL');
              }
              // Update profile
              const { error: updateError } = await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userProfile?.id);
              if (updateError) {
                console.error('Supabase profile update error:', updateError);
                throw updateError;
              }
              setUserProfile(userProfile ? { ...userProfile, avatar_url: avatarUrl } : null);
              Alert.alert('Success', 'Profile picture updated!');
            } catch (uploadErr) {
              console.error('Image upload error:', uploadErr);
              let errorMsg = 'Failed to upload avatar';
              if (typeof uploadErr === 'object' && uploadErr && 'message' in uploadErr) {
                errorMsg = (uploadErr as any).message;
              }
              Alert.alert('Error', errorMsg);
            }
          } catch (err: any) {
            console.error('Avatar upload error:', err);
            Alert.alert('Error', err.message || 'Failed to upload avatar');
          } finally {
            setAvatarUploading(false);
          }
        }
      );
    } catch (err: any) {
      setAvatarUploading(false);
      console.error('Outer avatar upload error:', err);
      Alert.alert('Error', err.message || 'Failed to upload avatar');
    }
  };

  useEffect(() => {
    const fetchUserProfile = async () => {
      let hadProfile = !!userProfile;
      try {
        if (!hadProfile) setLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }
        // Fetch user profile from database
        const { data: profileData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();
        if (profileData) {
          // If phone missing in profile but present in auth metadata (from registration), persist it
          const regPhone = (user.user_metadata as any)?.phone || '';
          if (!profileData.phone && regPhone) {
            try {
              await supabase.from('profiles').update({ phone: regPhone }).eq('id', user.id);
              profileData.phone = regPhone;
            } catch {}
          }
          setUserProfile(profileData);
        } else {
          // Fallback to auth user data
          setUserProfile({
            id: user.id,
            email: user.email || '',
            name: user.user_metadata?.full_name || 'User',
            phone: user.user_metadata?.phone || '',
            created_at: user.created_at || new Date().toISOString(),
          });
        }
        // Fetch wishlist items for this user (same as WishlistTab)
        const { data: wishlistData, error: wishlistError } = await supabase
          .from('wishlist')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        if (!wishlistError && wishlistData) {
          setWishlist(wishlistData);
        } else {
          setWishlist([]);
        }
        // Fetch orders for this user (scoped by user_id). Normalize for UI.
        const { data: myOrders } = await supabase
          .from('orders')
          .select('id,status,total_price,created_at,token_number')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });
        const normalized = (myOrders || []).map((o: any) => ({
          id: o.id,
          status: o.status,
          totalPrice: Number(o.total_price || 0),
          created_at: o.created_at,
          tokenNumber: o.token_number,
          items: [] as any[],
          itemCount: 0 as number,
        }));
        // Fetch item counts for these orders
        const orderIds = normalized.map((o: any) => o.id);
        if (orderIds.length > 0) {
          const { data: orderItemsRows } = await supabase
            .from('order_items')
            .select('order_id')
            .in('order_id', orderIds);
          const counts = new Map<string, number>();
          (orderItemsRows || []).forEach((r: any) => {
            counts.set(r.order_id, (counts.get(r.order_id) || 0) + 1);
          });
          normalized.forEach((o: any) => {
            o.itemCount = counts.get(o.id) || 0;
          });
        }
        setUserOrders(normalized);
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        if (!hadProfile) setLoading(false);
      }
    };
    fetchUserProfile();

    // Realtime subscription for user's orders to reflect status changes instantly
    const setupRealtime = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const channel = supabase
        .channel('user-orders')
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${user.id}`
        }, () => {
          // Refresh orders on any change
          fetchUserProfile();
        })
        .subscribe();

      return () => {
        try { supabase.removeChannel(channel); } catch {}
      };
    };

    const teardown = setupRealtime();
    return () => {
      // Cleanup subscription on unmount
      if (typeof teardown === 'function') {
        try { (teardown as any)(); } catch {}
      }
    };
  }, []);

  const handleEditProfile = () => {
    if (userProfile) {
      setEditName(userProfile.name);
      setEditPhone(userProfile.phone);
      setShowEditModal(true);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Name cannot be empty');
      return;
    }

    setEditLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          name: editName,
          phone: editPhone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userProfile?.id);

      if (error) throw error;

      setUserProfile({
        ...userProfile!,
        name: editName,
        phone: editPhone,
      });
      
      Alert.alert('Success', '✅ Profile updated successfully!');
      setShowEditModal(false);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to update profile');
    } finally {
      setEditLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          onPress: () => {},
          style: 'cancel'
        },
        {
          text: 'Logout',
          onPress: logout,
          style: 'destructive'
        }
      ]
    );
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword || !currentPassword) {
      Alert.alert('Error', 'Please fill in all password fields');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }

    setPasswordLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      
      Alert.alert('Success', '✅ Password changed successfully!');
      setShowPasswordModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to change password');
    } finally {
      setPasswordLoading(false);
    }
  };


  // Only show loading if there is no cached profile data
  if (loading && !userProfile) {
    return (
      <View style={[styles.content, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[{ color: colors.text, marginTop: 16 }]}>Loading profile...</Text>
      </View>
    );
  }

  const formattedEmail = userProfile?.email || 'user@example.com';
  const displayName = userProfile?.name || 'User';
  const displayPhone = userProfile?.phone || 'Not added';
  const avatarUrl = userProfile?.avatar_url;
  const activeOrders = userOrders.filter(o => o.status !== 'Completed');
  const completedOrders = userOrders.filter(o => o.status === 'Completed');
  const ordersCount = completedOrders.length;


  return (
    <ScrollView style={styles.content}>
      {/* Previous multi-line header */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 24,
        backgroundColor: colors.surface,
        elevation: 4,
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      }}>
        <TouchableOpacity
          style={[styles.menuButton, { backgroundColor: colors.primary }]}
          onPress={() => openDrawer && openDrawer()}
        >
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
        </View>
        {/* Spacer for symmetry */}
        <View style={{ width: 50 }} />
      </View>

      <View style={[styles.profileCard, { backgroundColor: colors.surface, marginHorizontal: 16, marginBottom: 20, borderRadius: 16, padding: 20, alignItems: 'center', borderColor: colors.border, borderWidth: 1 }]}> 
        <TouchableOpacity onPress={handlePickAvatar} disabled={avatarUploading} style={{ marginBottom: 12 }}>
          <View style={{ position: 'relative', width: 90, height: 90, alignItems: 'center', justifyContent: 'center' }}>
            {avatarUploading ? (
              <ActivityIndicator size="large" color={colors.primary} />
            ) : avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary + '20', borderColor: colors.border, borderWidth: 1 }} />
            ) : (
              <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center', borderColor: colors.border, borderWidth: 1 }}>
                <Text style={{ fontSize: 40 }}>👤</Text>
              </View>
            )}
            {/* Pencil icon overlay */}
            <View style={{
              position: 'absolute',
              bottom: 4,
              right: 4,
              backgroundColor: colors.surface,
              borderRadius: 12,
              padding: 2,
              borderWidth: 1,
              borderColor: colors.primary,
              elevation: 2,
            }}>
              <Text style={{ fontSize: 16, color: colors.primary }}>✏️</Text>
            </View>
          </View>
          <Text style={{ color: colors.primary, fontSize: 12, textAlign: 'center', marginTop: 4 }}>Change Photo</Text>
        </TouchableOpacity>
        <Text style={[styles.profileName, { color: colors.text, fontSize: 22, fontWeight: '700', marginBottom: 4 }]}>{displayName}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 2 }}>{formattedEmail}</Text>
        {/* Phone number is now only shown here, removed from Account section below */}
        <View style={{ flexDirection: 'row', marginTop: 16, alignItems: 'center' }}>
          <View style={{ alignItems: 'center', marginHorizontal: 16 }}>
            <Text style={{ color: colors.primary, fontSize: 20, fontWeight: '700' }}>{ordersCount}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Orders</Text>
          </View>
          <View style={{ width: 1, height: 30, backgroundColor: colors.border }} />
          <View style={{ alignItems: 'center', marginHorizontal: 16 }}>
            <Text style={{ color: colors.primary, fontSize: 20, fontWeight: '700' }}>{superCoins}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Super Coins</Text>
          </View>
          <View style={{ width: 1, height: 30, backgroundColor: colors.border }} />
          <View style={{ alignItems: 'center', marginHorizontal: 16 }}>
            <Text style={{ color: colors.primary, fontSize: 20, fontWeight: '700' }}>{wishlist.length}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Favorites</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[{
            backgroundColor: colors.primary,
            borderRadius: 8,
            paddingHorizontal: 24,
            paddingVertical: 10,
            marginTop: 16
          }]}
          onPress={handleEditProfile}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 14 }}>Edit Profile</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.section, { backgroundColor: colors.background }]}> 
        <TouchableOpacity
          style={[{
            backgroundColor: colors.surface,
            borderRadius: 12,
            padding: 16,
            marginBottom: 10,
            flexDirection: 'row',
            alignItems: 'center'
          }]}
          onPress={() => Alert.alert('Member Since', `Joined on ${new Date(userProfile?.created_at || '').toLocaleDateString()}`)}
        >
          <View style={[{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: '#3B82F620',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12
          }]}>
            <Text style={{ fontSize: 24 }}>📅</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[{ color: colors.text, fontWeight: '600', fontSize: 15, marginBottom: 2 }]}>Member Since</Text>
            <Text style={[{ color: colors.textSecondary, fontSize: 12 }]}>Joined {new Date(userProfile?.created_at || '').toLocaleDateString()}</Text>
          </View>
          <Text style={{ fontSize: 18, color: colors.textSecondary }}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 12 }]}>Security</Text>
        <TouchableOpacity
          style={[{
            backgroundColor: colors.surface,
            borderRadius: 12,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center'
          }]}
          onPress={() => setShowPasswordModal(true)}
        >
          <View style={[{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: colors.danger + '15',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 12
          }]}>
            <Text style={{ fontSize: 24 }}>🔑</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[{ color: colors.text, fontWeight: '600', fontSize: 15, marginBottom: 2 }]}>Change Password</Text>
            <Text style={[{ color: colors.textSecondary, fontSize: 12 }]}>Update your password</Text>
          </View>
          <Text style={{ fontSize: 18, color: colors.textSecondary }}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Active Orders Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 4 }]}>Active Orders</Text>
        <Text style={[{ color: colors.textSecondary, fontSize: 12, marginBottom: 12 }]}>Pending, Preparing, Ready</Text>
        {activeOrders && activeOrders.length > 0 ? (
          activeOrders.map((order) => (
            <View
              key={order.id}
              style={[{
                backgroundColor: colors.surface,
                borderRadius: 12,
                padding: 12,
                marginBottom: 10,
                borderLeftWidth: 4,
                borderLeftColor: order.status === 'Ready' ? colors.primary : order.status === 'Preparing' ? colors.warning : colors.border
              }]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={[{ color: colors.text, fontWeight: '600', fontSize: 14 }]}>Token #{order.tokenNumber ?? '—'}</Text>
                <Text style={[{ color: colors.textSecondary, fontSize: 11, backgroundColor: colors.primary + '15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }]}>{order.status}</Text>
              </View>
              <Text style={[{ color: colors.textSecondary, fontSize: 12, marginBottom: 4 }]}>
                {(order.itemCount ?? (order.items?.length || 0))} items • ₹{order.totalPrice || 0}
              </Text>
              <Text style={[{ color: colors.textSecondary, fontSize: 11 }]}>
                {new Date(order.created_at).toLocaleString()}
              </Text>
            </View>
          ))
        ) : (
          <View style={[{ backgroundColor: colors.surface, borderRadius: 12, padding: 20, alignItems: 'center', borderColor: colors.border, borderWidth: 1 }]}> 
            <Text style={[{ color: colors.textSecondary, fontSize: 14 }]}>No active orders</Text>
          </View>
        )}
      </View>

      <View style={[styles.section, { backgroundColor: colors.background }]}> 
        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 4 }]}>Order History</Text>
        <Text style={[{ color: colors.textSecondary, fontSize: 12, marginBottom: 12 }]}>Orders linked to {formattedEmail}</Text>
        {completedOrders && completedOrders.length > 0 ? (
          completedOrders.slice(0, 5).map((order, idx) => (
            <View
              key={order.id || idx}
              style={[{
                backgroundColor: colors.surface,
                borderRadius: 12,
                padding: 12,
                marginBottom: 10,
                borderLeftWidth: 4,
                borderLeftColor: order.status === 'Completed' ? colors.success : order.status === 'Ready' ? colors.primary : colors.warning
              }]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={[{ color: colors.text, fontWeight: '600', fontSize: 14 }]}>Order #{order.id?.slice(-6) || 'Unknown'}</Text>
                <Text style={[{ color: colors.textSecondary, fontSize: 11, backgroundColor: colors.primary + '15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }]}>{order.status || 'Pending'}</Text>
              </View>
              <Text style={[{ color: colors.textSecondary, fontSize: 12, marginBottom: 4 }]}>
                {(order.itemCount ?? (order.items?.length || 0))} items • ₹{order.totalPrice || 0}
              </Text>
              <Text style={[{ color: colors.textSecondary, fontSize: 11 }]}>
                {order.timestamp || new Date(order.created_at).toLocaleDateString()}
              </Text>
            </View>
          ))
        ) : (
          <View style={[{ backgroundColor: colors.surface, borderRadius: 12, padding: 20, alignItems: 'center', borderColor: colors.border, borderWidth: 1 }]}>
            <Text style={[{ color: colors.textSecondary, fontSize: 14 }]}>No orders yet</Text>
          </View>
        )}
      </View>

      <View style={[styles.section, { marginBottom: 30, backgroundColor: colors.background }]}> 
        <TouchableOpacity
          style={[styles.logoutBtn2, { backgroundColor: colors.danger, borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderColor: colors.border, borderWidth: 1 }]}
          onPress={handleLogout}
        >
          <Text style={{ fontSize: 20, marginRight: 8 }}>🚪</Text>
          <Text style={[styles.logoutBtnText, { fontSize: 16, fontWeight: '600' }]}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Password Change Modal */}
      <Modal
        visible={showPasswordModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', paddingHorizontal: 20 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 18, padding: 24, elevation: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>Change Password</Text>
              <TouchableOpacity onPress={() => setShowPasswordModal(false)}>
                <Text style={{ color: colors.textSecondary, fontSize: 28, fontWeight: '400' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={{
                backgroundColor: '#F8F8F8',
                borderRadius: 12,
                padding: 16,
                marginBottom: 14,
                color: colors.text,
                borderWidth: 1,
                borderColor: '#F0F0F0',
                fontSize: 15,
              }}
              placeholder="Current Password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            <TextInput
              style={{
                backgroundColor: '#F8F8F8',
                borderRadius: 12,
                padding: 16,
                marginBottom: 14,
                color: colors.text,
                borderWidth: 1,
                borderColor: '#F0F0F0',
                fontSize: 15,
              }}
              placeholder="New Password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <TextInput
              style={{
                backgroundColor: '#F8F8F8',
                borderRadius: 12,
                padding: 16,
                marginBottom: 22,
                color: colors.text,
                borderWidth: 1,
                borderColor: '#F0F0F0',
                fontSize: 15,
              }}
              placeholder="Confirm New Password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <TouchableOpacity
              style={{
                backgroundColor: colors.primary,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
                marginBottom: 12,
                opacity: passwordLoading ? 0.6 : 1
              }}
              onPress={handleChangePassword}
              disabled={passwordLoading}
            >
              {passwordLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Update Password</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                backgroundColor: colors.surface,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#F0F0F0',
              }}
              onPress={() => setShowPasswordModal(false)}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        visible={showEditModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', paddingHorizontal: 20 }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: 18, padding: 24, elevation: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <Text style={{ color: colors.textSecondary, fontSize: 28, fontWeight: '400' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={{
                backgroundColor: '#F8F8F8',
                borderRadius: 12,
                padding: 16,
                marginBottom: 14,
                color: colors.text,
                borderWidth: 1,
                borderColor: '#F0F0F0',
                fontSize: 15,
              }}
              placeholder="Full Name"
              placeholderTextColor={colors.textSecondary}
              value={editName}
              onChangeText={setEditName}
            />

            <TextInput
              style={{
                backgroundColor: '#F8F8F8',
                borderRadius: 12,
                padding: 16,
                marginBottom: 22,
                color: colors.text,
                borderWidth: 1,
                borderColor: '#F0F0F0',
                fontSize: 15,
              }}
              placeholder="Phone Number"
              placeholderTextColor={colors.textSecondary}
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
            />

            <TouchableOpacity
              style={{
                backgroundColor: colors.primary,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
                marginBottom: 12,
                opacity: editLoading ? 0.6 : 1
              }}
              onPress={handleSaveProfile}
              disabled={editLoading}
            >
              {editLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Save Changes</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                backgroundColor: colors.surface,
                borderRadius: 12,
                paddingVertical: 16,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#F0F0F0',
              }}
              onPress={() => setShowEditModal(false)}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
