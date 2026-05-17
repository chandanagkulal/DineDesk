// Example Supabase Edge Function for sending receipt emails

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY'); // Use environment variable for API key
const FROM_EMAIL = 'dinedesk05@gmail.com'; // Change to your verified sender

serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const { email, receipt } = await req.json();
    console.log('[send-receipt-email] Incoming:', { email, receipt });
    if (!email || !receipt) {
      console.warn('[send-receipt-email] Missing email or receipt', { email, receipt });
      return new Response('Missing email or receipt', { status: 400 });
    }


    let html = '';
    let subject = '';

    if (receipt.cancelled) {
      subject = 'Your DineDesk Order Was Cancelled';
      html = `
        <h2>Your order has been cancelled</h2>
        <p><strong>Order ID:</strong> ${receipt.orderId}</p>
        <p><strong>Date:</strong> ${receipt.date || ''}</p>
        <p><strong>Order Type:</strong> ${receipt.orderType || 'N/A'}</p>
        <p><strong>Receiving Time:</strong> ${receipt.timeSlot || 'N/A'}</p>
        ${receipt.orderType === 'Reservation' && receipt.seatNumber ? `<p><strong>Seat Number:</strong> ${receipt.seatNumber}</p>` : ''}
        <h3>Items:</h3>
        <ul>
          ${(receipt.items || []).map((item: any) => `<li>${item.name} x${item.quantity} - ₹${item.price}</li>`).join('')}
        </ul>
        <p><strong>Total:</strong> ₹${receipt.total || ''}</p>
        <p>If you have questions, please contact support.</p>
      `;
    } else {
      subject = 'Your DineDesk Order Receipt';
      html = `
        <h2>Thank you for your order!</h2>
        <p><strong>Order ID:</strong> ${receipt.orderId}</p>
        <p><strong>Token Number:</strong> ${receipt.tokenNumber}</p>
        <p><strong>Date:</strong> ${receipt.date}</p>
        <p><strong>Order Type:</strong> ${receipt.orderType || 'N/A'}</p>
        <p><strong>Receiving Time:</strong> ${receipt.timeSlot || 'N/A'}</p>
        ${receipt.orderType === 'Reservation' && receipt.seatNumber ? `<p><strong>Seat Number:</strong> ${receipt.seatNumber}</p>` : ''}
        <h3>Items:</h3>
        <ul>
          ${(receipt.items || []).map((item: any) => `<li>${item.name} x${item.quantity} - ₹${item.price}</li>`).join('')}
        </ul>
        <p><strong>Total:</strong> ₹${receipt.total}</p>
        <p><strong>Payment ID:</strong> ${receipt.paymentId}</p>
        <p><strong>SuperCoins Used:</strong> ${receipt.coinsUsed}</p>
        <p><strong>SuperCoins Earned:</strong> ${receipt.coinsEarned}</p>
      `;
    }

    const sendgridRes = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email }] }],
        from: { email: FROM_EMAIL },
        subject,
        content: [{ type: 'text/html', value: html }],
      }),
    });

    const sendgridText = await sendgridRes.text();
    if (!sendgridRes.ok) {
      console.error('[send-receipt-email] SendGrid error:', sendgridText);
      return new Response(`SendGrid error: ${sendgridText}`, { status: 500, headers: { 'Access-Control-Allow-Origin': '*' } });
    }

    console.log('[send-receipt-email] Email sent successfully:', { email });
    return new Response(JSON.stringify({ success: true, sendgrid: sendgridText }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  } catch (err) {
    console.error('[send-receipt-email] Error:', err);
    return new Response(`Error: ${err.message}`, { status: 500, headers: { 'Access-Control-Allow-Origin': '*' } });
  }
});
