// Stripe → POST /api/stripe-webhook (add in Stripe → Developers → Webhooks; event: checkout.session.completed)
import { send, readRaw, db, env, hmac, safeEqual, markPaid } from './_lib.js';

function verify(raw, header, secret) {
  const parts = Object.fromEntries(String(header || '').split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k, v]));
  const sigs = String(header || '').split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!parts.t || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
  const expected = hmac('sha256', secret, `${parts.t}.${raw}`);
  return sigs.some(s => safeEqual(s, expected));
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const raw = await readRaw(req);
  const secret = env('STRIPE_WEBHOOK_SECRET');
  if (!secret || !verify(raw, req.headers['stripe-signature'], secret)) return send(res, 400, { error: 'Invalid signature' });
  try {
    const evt = JSON.parse(raw);
    if (evt.type === 'checkout.session.completed' || evt.type === 'checkout.session.async_payment_succeeded') {
      const s = evt.data.object;
      if (s.payment_status === 'paid') {
        const [order] = await db(`orders?select=id&payment_reference=eq.${encodeURIComponent(s.id)}`);
        if (order) await markPaid(order.id, 'stripe', s.id, s.amount_total / 100, String(s.currency).toUpperCase(), { id: s.id, payment_intent: s.payment_intent, via: 'webhook' });
      }
    }
    return send(res, 200, { received: true });
  } catch (e) { console.error('stripe webhook', e); return send(res, 500, { error: 'Webhook error' }); }
}
