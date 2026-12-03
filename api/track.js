// POST /api/track — public order tracking by order number + the email used at checkout.
import { send, readJson, db } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const { order_number, email } = await readJson(req);
    const n = String(order_number || '').trim().toUpperCase(), e = String(email || '').trim().toLowerCase();
    if (!/^SWO-\d{6}-[A-Z0-9]{5}$/.test(n) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return send(res, 400, { error: 'Please enter your order number (e.g. SWO-261203-AB12C) and email.' });
    const [o] = await db(`orders?select=id,order_number,status,created_at,currency,total,email,shipping_method_name,items:order_items(name,quantity),events:order_events(status,created_at)&order_number=eq.${encodeURIComponent(n)}`);
    // same answer for "no such order" and "wrong email" so order numbers can't be probed
    if (!o || String(o.email).toLowerCase() !== e) return send(res, 404, { error: 'We couldn’t find an order with those details.' });
    delete o.id; delete o.email;
    return send(res, 200, { order: o });
  } catch (err) { console.error('track error', err); return send(res, 500, { error: 'Tracking is unavailable right now. Please try again.' }); }
}
