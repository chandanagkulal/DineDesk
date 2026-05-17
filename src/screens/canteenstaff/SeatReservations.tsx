
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Button, Alert, TouchableOpacity, ScrollView, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/ThemeContext';

interface Reservation {
  id: string;
  seatNumber?: string;
  seat_number?: string;
  userName?: string;
  user_id?: string;
  timeSlot?: string;
  reservation_time_slot?: string;
  status: string;
}

export default function SeatReservations() {
  // Dynamic seat, date, and time slot selection
  const [seats, setSeats] = useState<string[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<string>('');
  const [reservationDate, setReservationDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [timeSlot, setTimeSlot] = useState('');
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('17:00');
  const { colors } = useTheme();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchReservations();
    // Fetch seats
    (async () => {
      const { data: seatRows } = await supabase.from('seats').select('seat_number');
      setSeats((seatRows || []).map((s: any) => s.seat_number));
    })();
    // Fetch open/close times
    (async () => {
      const { data: settings } = await supabase
        .from('business_settings')
        .select('opening_time, closing_time')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();
      if (settings) {
        setOpeningTime(settings.opening_time || '09:00');
        setClosingTime(settings.closing_time || '17:00');
      }
    })();
  }, []);

  // Generate time slots
  useEffect(() => {
    function parseTime(str: string) {
      let [h, m] = str.replace(/\s*AM|\s*PM/i, '').split(':').map(Number);
      if (/PM/i.test(str) && h < 12) h += 12;
      if (/AM/i.test(str) && h === 12) h = 0;
      return { h, m };
    }
    const { h: openH, m: openM } = parseTime(openingTime);
    const { h: closeH, m: closeM } = parseTime(closingTime);
    const slots: string[] = [];
    let cur = new Date(reservationDate);
    cur.setHours(openH, openM, 0, 0);
    const end = new Date(reservationDate);
    end.setHours(closeH, closeM, 0, 0);
    while (cur < end) {
      const slotStart = new Date(cur);
      cur.setMinutes(cur.getMinutes() + 60);
      if (cur > end) cur.setTime(end.getTime());
      const slotEnd = new Date(cur);
      const fmt = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
      slots.push(`${fmt(slotStart)}-${fmt(slotEnd)}`);
    }
    setTimeSlots(slots);
    if (!timeSlot && slots.length > 0) setTimeSlot(slots[0]);
  }, [openingTime, closingTime, reservationDate]);

  const fetchReservations = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('seat_reservations')
      .select('*')
      .order('timeSlot');
    if (!error && data) {
      setReservations(data);
    }
    setLoading(false);
  };

  // Example validation: prevent double-booking for same seat/time
  const validateAndReserve = async (seatNumber: string, timeSlot: string, userName: string) => {
    setSubmitting(true);
    // Check if seat is already reserved for the time slot
    const { data: existing, error } = await supabase
      .from('seat_reservations')
      .select('*')
      .eq('seatNumber', seatNumber)
      .eq('timeSlot', timeSlot)
      .eq('status', 'reserved');
    if (error) {
      Alert.alert('Error', 'Could not validate reservation.');
      setSubmitting(false);
      return;
    }
    if (existing && existing.length > 0) {
      Alert.alert('Seat Unavailable', 'This seat is already reserved for the selected time slot.');
      setSubmitting(false);
      return;
    }
    // Proceed to reserve
    const { error: insertError } = await supabase
      .from('seat_reservations')
      .insert([{ seatNumber, timeSlot, userName, status: 'reserved' }]);
    if (insertError) {
      Alert.alert('Error', 'Could not reserve seat.');
    } else {
      Alert.alert('Success', 'Seat reserved successfully!');
      fetchReservations();
    }
    setSubmitting(false);
  };

  // Walk-in reservation handler (dynamic)
  const handleWalkInReservation = async () => {
    if (!selectedSeat || !timeSlot) {
      Alert.alert('Select seat and time slot');
      return;
    }
    setSubmitting(true);
    const selectedDay = reservationDate.toISOString().slice(0, 10);
    // Check for any reservation (Confirmed or Walk-in)
    const { data: existing, error } = await supabase
      .from('seat_reservations')
      .select('*')
      .eq('seat_number', selectedSeat)
      .eq('reservation_time_slot', timeSlot)
      .eq('reservation_date', selectedDay)
      .in('status', ['Confirmed', 'Walk-in']);
    if (error) {
      Alert.alert('Error', 'Could not validate reservation.');
      setSubmitting(false);
      return;
    }
    if (existing && existing.length > 0) {
      Alert.alert('Seat Unavailable', 'This seat is already reserved for the selected time slot.');
      setSubmitting(false);
      return;
    }
    // Insert walk-in reservation (no user_id, status 'Walk-in')
    const { error: insertError } = await supabase
      .from('seat_reservations')
      .insert([{ seat_number: selectedSeat, reservation_time_slot: timeSlot, reservation_date: selectedDay, user_id: null, status: 'Walk-in', created_by: 'staff' }]);
    if (insertError) {
      Alert.alert('Error', 'Could not reserve seat for walk-in.');
    } else {
      Alert.alert('Success', 'Walk-in seat reserved!');
      fetchReservations();
    }
    setSubmitting(false);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}> 
      <Text style={[styles.header, { color: colors.text }]}>Seat Reservations (Staff Walk-in)</Text>
      {/* Date Picker */}
      <TouchableOpacity
        style={{ marginBottom: 12, alignSelf: 'flex-start', backgroundColor: colors.surface, borderRadius: 8, padding: 10, borderWidth: 1, borderColor: colors.primary }}
        onPress={() => setShowDatePicker(true)}
      >
        <Text style={{ color: colors.primary, fontWeight: 'bold' }}>Reservation Date: {reservationDate.toLocaleDateString()}</Text>
      </TouchableOpacity>
      {showDatePicker && (
        <DateTimePicker
          value={reservationDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event: any, selectedDate?: Date) => {
            setShowDatePicker(false);
            if (selectedDate) setReservationDate(selectedDate);
          }}
        />
      )}
      {/* Time Slot Picker */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 }}>
        {timeSlots.map((slot) => (
          <TouchableOpacity
            key={slot}
            onPress={() => setTimeSlot(slot)}
            style={{
              backgroundColor: timeSlot === slot ? colors.primary : colors.surface,
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: 8,
              paddingVertical: 8,
              paddingHorizontal: 14,
              margin: 4,
            }}
          >
            <Text style={{ color: timeSlot === slot ? '#fff' : colors.primary, fontWeight: 'bold' }}>{slot}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {/* Seat Picker */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16 }}>
        {seats.map((seat) => (
          <TouchableOpacity
            key={seat}
            onPress={() => setSelectedSeat(seat)}
            style={{
              backgroundColor: selectedSeat === seat ? colors.primary : colors.surface,
              borderColor: colors.primary,
              borderWidth: 1,
              borderRadius: 8,
              paddingVertical: 8,
              paddingHorizontal: 14,
              margin: 4,
            }}
          >
            <Text style={{ color: selectedSeat === seat ? '#fff' : colors.primary, fontWeight: 'bold' }}>{seat}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={{ backgroundColor: colors.primary, padding: 12, borderRadius: 8, marginBottom: 12, alignItems: 'center' }}
        onPress={handleWalkInReservation}
        disabled={submitting}
      >
        <Text style={{ color: '#fff', fontWeight: 'bold' }}>{submitting ? 'Reserving...' : 'Reserve Walk-in'}</Text>
      </TouchableOpacity>
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} />
      ) : (
        <FlatList
          data={reservations}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <View style={[styles.reservationCard, { backgroundColor: colors.surface }]}> 
              <Text style={{ color: colors.text }}>Seat: {item.seatNumber ?? item.seat_number ?? ''}</Text>
              <Text style={{ color: colors.textSecondary }}>User: {item.userName ?? item.user_id ?? 'Walk-in'}</Text>
              <Text style={{ color: colors.textSecondary }}>Time: {item.timeSlot ?? item.reservation_time_slot ?? ''}</Text>
              <Text style={{ color: colors.textSecondary }}>Status: {item.status}</Text>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 40 }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { fontSize: 20, fontWeight: 'bold', marginBottom: 16 },
  reservationCard: { padding: 14, borderRadius: 8, marginBottom: 10, elevation: 1 },
});
