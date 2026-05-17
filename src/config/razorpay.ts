// Razorpay Configuration
// Get your test/live keys from https://dashboard.razorpay.com/app/keys

export const RAZORPAY_KEY_ID = 'rzp_test_NgwEwXk1hnhpL6';

// Note: Key Secret should NEVER be hardcoded in client-side code
// In production, use a backend API endpoint to create payment orders
export const RAZORPAY_CONFIG = {
  description: 'DineDesk Canteen Payment',
  timeout: 60000, // 60 seconds
  currency: 'INR',
  theme: {
    color: '#8B5CF6',
  },
};
