// POST /api/verify — confirms a payment directly with Paystack/Stripe, then returns the order summary.
import { send, readJson, db, env, markPaid, markFailed } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const { provider, reference } = await readJson(req);
    if (!/^[\w-]{6,200}$/.test(String(reference || ''))) return send(res, 400, { error: 'Missing payment reference.' });
    const [order] = await db(`orders?select=id,order_number,status,total,currency,email,payment_provider&payment_reference=eq.${encodeURIComponent(reference)}`);
    if (!order) return send(res, 404, { error: 'We couldn’t find this order.' });

    if (order.status === 'pending_payment' || order.status === 'payment_failed') {
      if (provider === 'paystack' && order.payment_provider === 'paystack') {
        const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${env('PAYSTACK_SECRET_KEY')}` } });
        const j = await r.json(); const d = j.data || {};
        if (j.status && d.status === 'success') await markPaid(order.id, 'paystack', reference, d.amount / 100, d.currency, { id: d.id, channel: d.channel, paid_at: d.paid_at });
        else if (j.status && ['failed', 'abandoned', 'reversed'].includes(d.status)) await markFailed(order.id);
      } else if (provider === 'stripe' && order.payment_provider === 'stripe') {
        const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` } });
        const s = await r.json();
        if (r.ok && s.payment_status === 'paid') await markPaid(order.id, 'stripe', reference, s.amount_total / 100, String(s.currency).toUpperCase(), { id: s.id, payment_intent: s.payment_intent });
        else if (r.ok && s.status === 'expired') await markFailed(order.id);
      }
    }
    const [o] = await db(`orders?select=order_number,status,subtotal,shipping_total,total,currency,email,created_at,items:order_items(name,quantity,unit_price,image_url)&id=eq.${order.id}`);
    return send(res, 200, { order: o });
  } catch (e) {
    console.error('verify error', e);
    return send(res, 500, { error: 'We couldn’t confirm your payment yet. Please refresh in a moment.' });
  }
}
