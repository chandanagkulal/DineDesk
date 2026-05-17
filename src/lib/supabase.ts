
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Read from process.env if available, otherwise use sane defaults
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://drhkxyhffyndzvsgdufd.supabase.co').trim();
const SUPABASE_ANON_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRyaGt4eWhmZnluZHp2c2dkdWZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxNTg3NDgsImV4cCI6MjA3OTczNDc0OH0.l3gV6fDJ0cVnLEly8ujsCoY1pYRAOKcv9ty8GBgCGxA'
).trim();

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    '❌ CRITICAL: Supabase credentials not configured!',
    '\nSet SUPABASE_URL and SUPABASE_ANON_KEY in your environment or update src/lib/supabase.ts defaults.'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
