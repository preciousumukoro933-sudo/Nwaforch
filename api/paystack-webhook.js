// Paystack → POST /api/paystack-webhook (set this URL in Paystack → Settings → API Keys & Webhooks)
import { send, readRaw, db, env, hmac, safeEqual, markPaid } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const raw = await readRaw(req);
  const secret = env('PAYSTACK_SECRET_KEY');
  if (!secret || !safeEqual(hmac('sha512', secret, raw), req.headers['x-paystack-signature'] || '')) return send(res, 401, { error: 'Invalid signature' });
  try {
    const evt = JSON.parse(raw);
    if (evt.event === 'charge.success') {
      const d = evt.data; const [order] = await db(`orders?select=id&payment_reference=eq.${encodeURIComponent(d.reference)}`);
      if (order) await markPaid(order.id, 'paystack', d.reference, d.amount / 100, d.currency, { id: d.id, channel: d.channel, paid_at: d.paid_at, via: 'webhook' });
    }
    return send(res, 200, { received: true });
  } catch (e) { console.error('paystack webhook', e); return send(res, 500, { error: 'Webhook error' }); }
}
