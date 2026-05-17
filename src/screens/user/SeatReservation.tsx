import React, { useEffect, useState } from 'react';
import { useToast } from '../../components/ToastContext';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, FlatList, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';

interface Seat {
  seat_number: string;
  reserved_for?: string | null;
}

export default function SeatReservation({ navigation, route }: any) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [seats, setSeats] = useState<Seat[]>([]);
  const [reservedSeats, setReservedSeats] = useState<string[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string>('Student');
  // Remove time slot state
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('17:00');
  const reservationDate = new Date();

  // Helper to check if a slot is in the past or now (not strictly after current time)
  function isSlotPastOrNow(slotStr: string) {
    // Parse slot start time as a Date object on the reservationDate
    const slotStartStr = slotStr.split('-')[0].trim();
    const slotStart = new Date(reservationDate);
    const [time, ampm] = slotStartStr.split(' ');
    let [hour, minute] = time.split(':').map(Number);
    if (ampm && ampm.toUpperCase() === 'PM' && hour < 12) hour += 12;
    if (ampm && ampm.toUpperCase() === 'AM' && hour === 12) hour = 0;
    slotStart.setHours(hour, minute, 0, 0);
    slotStart.setSeconds(0, 0);

    // Get current time as a Date object
    const now = new Date();
    const isToday = reservationDate.toDateString() === now.toDateString();
    if (!isToday) return false;
    // Compare slot start to now (full date+time)
    const blocked = slotStart.getTime() <= now.getTime();
    // Debug logging
    console.log('[DEBUG] Slot:', slotStr, '| slotStart:', slotStart.toLocaleString(), '| now:', now.toLocaleString(), '| Blocked:', blocked);
    return blocked;
  }


  // Fetch canteen open/close times and generate slots
  useEffect(() => {
    (async () => {
      // Fetch open/close times from business_settings
      const { data: settings, error: settingsError } = await supabase
        .from('business_settings')
        .select('opening_time, closing_time')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();
      if (!settingsError && settings) {
        setOpeningTime(settings.opening_time || '09:00');
        setClosingTime(settings.closing_time || '17:00');
        console.log('[DEBUG] Opening:', settings.opening_time, 'Closing:', settings.closing_time);
      } else {
        console.log('[DEBUG] Error fetching business_settings:', settingsError);
      }
    })();
  }, []);

  // Generate time slots whenever opening/closing time or reservationDate changes


  // Fetch seats and reserved seats for selected slot/date (block if any reservation exists)
  const fetchSeatsAndReservations = async () => {
    setLoading(true);
    // Get user role
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      if (profile && profile.role) setUserRole(profile.role);
    }
    // Fetch seats
    const { data: seatRows, error: seatError } = await supabase.from('seats').select('*');
    if (seatError) {
      console.log('Error fetching seats:', seatError);
    }
    // Fetch reserved seats for this date only (only 'Confirmed' and 'Walk-in' statuses)
    const selectedDay = reservationDate.toISOString().slice(0, 10);
    console.log('[DEBUG] Reservation date used for fetch:', selectedDay);
    const { data: reservations, error: resError } = await supabase
      .from('seat_reservations')
      .select('seat_number, status, reservation_date, created_at')
      .eq('reservation_date', selectedDay)
      .in('status', ['Confirmed', 'Walk-in']);
    if (resError) {
      console.log('Error fetching reservations:', resError);
    }
    // Debug: print all reservations for this date
    if (reservations) {
      reservations.forEach((r: any) => {
        console.log(`[DEBUG] Seat ${r.seat_number} status: ${r.status} (date: ${r.reservation_date})`);
      });
    }
    // Block seats reserved by staff for walk-in users (created_by === 'staff' and status === 'Walk-in')
    const blockedSeats = (reservations || []).filter((r: any) => r.status === 'Walk-in' && r.created_by === 'staff').map((r: any) => r.seat_number);
    const allReservedSeats = (reservations || []).map((r: any) => r.seat_number);
    const reservedSeatsArr = Array.from(new Set([...allReservedSeats, ...blockedSeats]));
    setReservedSeats(reservedSeatsArr);
    console.log('[DEBUG] reservedSeats array:', reservedSeatsArr);
    // Show all seats for all users
    let allSeats = seatRows || [];
    setSeats(allSeats);
    setLoading(false);
  };

  useEffect(() => {
    fetchSeatsAndReservations();
  }, [userRole]);

  const handleReserve = async () => {
    if (!selectedSeat) {
      Alert.alert('Select a seat', 'Please select a seat to reserve.');
      return;
    }
    // No time slot validation needed
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }
    // Insert seat reservation and link to order after payment
    // Temporarily insert without order_id/token_number, will update after payment
    const { data: seatResData, error } = await supabase.from('seat_reservations').insert({
      user_id: user.id,
      seat_number: selectedSeat,
      reservation_date: reservationDate.toISOString().slice(0, 10),
      status: 'Confirmed',
    }).select('id');
    if (error) {
      Alert.alert('Error', 'Could not reserve seat.');
      return;
    }
    // Pass seatReservationId to Payment so it can update with order_id/token_number after payment
    const seatReservationId = seatResData && seatResData[0] && seatResData[0].id;
    // Force refresh of seats and reservations so UI updates
    await fetchSeatsAndReservations();
    showToast('Seat reserved successfully!', 'success');
    Alert.alert('Success', 'Seat reserved!');
    // Try to send reservation email (debug logging)
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const userEmail = user?.email;
      if (userEmail) {
        const sessionResult = await supabase.auth.getSession();
        const accessToken = sessionResult.data.session?.access_token || '';
        const receipt = {
          orderType: 'Reservation',
          seatNumber: selectedSeat,
          date: new Date().toLocaleString(),
          // Add more fields as needed
        };
        const resp = await fetch('https://drhkxyhffyndzvsgdufd.supabase.co/functions/v1/send-receipt-email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ email: userEmail, receipt }),
        });
        if (!resp.ok) {
          const text = await resp.text();
          console.warn('[DEBUG] Reservation email failed:', text);
        } else {
          console.log('[DEBUG] Reservation email sent!');
        }
      }
    } catch (e) {
      console.warn('[DEBUG] Reservation email error:', e);
    }
    navigation.navigate('Payment', {
      ...route.params,
      orderType: 'Reservation',
      seatNumber: selectedSeat,
      seatReservationId,
      // timeSlot removed
      items: route.params?.items,
      totalPrice: route.params?.totalPrice
    });
  };

  return (
    <FlatList
      data={seats}
      keyExtractor={item => item.seat_number}
      numColumns={4}
      ListHeaderComponent={
        <View style={{ backgroundColor: colors.background, padding: 16 }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 12, color: colors.text }}>Select a Seat</Text>
          {/* Time slot picker removed. Only seat selection is shown. */}
          {loading && <ActivityIndicator color={colors.primary} />}
          {!loading && seats.length === 0 && (
            <Text style={{ color: colors.text, textAlign: 'center', marginTop: 32 }}>No seats available.</Text>
          )}
        </View>
      }
      renderItem={({ item }) => {
        const isReserved = reservedSeats.includes(item.seat_number);
        const isStaffOnly = item.reserved_for === 'collegestaff';
        const isStudent = userRole === 'Student';
        const disabled = isReserved || (isStudent && isStaffOnly);
        return (
          <TouchableOpacity
            disabled={disabled}
            onPress={() => setSelectedSeat(item.seat_number)}
            style={[
              styles.seatBtn,
              isReserved && { backgroundColor: '#e74c3c' },
              isStudent && isStaffOnly && { backgroundColor: '#aaa' },
              selectedSeat === item.seat_number && !disabled && { backgroundColor: colors.success },
            ]}
          >
            <Text style={{ color: disabled ? '#fff' : colors.text }}>{item.seat_number}</Text>
            {isStudent && isStaffOnly && (
              <Text style={{ color: '#fff', fontSize: 10 }}>(Staff Only)</Text>
            )}
          </TouchableOpacity>
        );
      }}
      contentContainerStyle={{ marginBottom: 24, paddingHorizontal: 16 }}
      ListFooterComponent={
        <TouchableOpacity
          style={[styles.confirmBtn, { backgroundColor: selectedSeat ? colors.primary : colors.surface, opacity: selectedSeat ? 1 : 0.5 }]}
          onPress={handleReserve}
          disabled={!selectedSeat}
        >
          <Text style={{ color: selectedSeat ? '#fff' : colors.primary, fontWeight: 'bold', fontSize: 16 }}>Confirm Reservation</Text>
        </TouchableOpacity>
      }
    />
  );
}
const styles = StyleSheet.create({
  typeBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  seatBtn: {
    flex: 1,
    margin: 6,
    padding: 18,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbb',
    alignItems: 'center',
    minWidth: 60,
  },
  confirmBtn: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
});
