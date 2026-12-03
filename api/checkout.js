// POST /api/checkout — validates the bag against the database, creates the order and starts payment.
import { send, readJson, db, env, siteUrl, userFromToken, uuid } from './_lib.js';

const clean = (v, n = 160) => String(v ?? '').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const b = await readJson(req);
    const currency = b.currency === 'NGN' ? 'NGN' : b.currency === 'GBP' ? 'GBP' : null;
    if (!currency) return send(res, 400, { error: 'Unsupported currency.' });
    const provider = currency === 'NGN' ? 'paystack' : 'stripe';
    const secret = env(provider === 'paystack' ? 'PAYSTACK_SECRET_KEY' : 'STRIPE_SECRET_KEY');
    if (!secret) return send(res, 503, { error: `Online payment in ${currency === 'NGN' ? 'naira (Paystack)' : 'pounds (Stripe)'} isn’t switched on yet. Please try again soon.` });

    const user = await userFromToken(req);
    if (!user) return send(res, 401, { error: 'Please sign in to complete your order.' });
    const items = Array.isArray(b.items) ? b.items.filter(i => uuid(i.id) && (!i.vid || uuid(i.vid)) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 50).slice(0, 50) : [];
    if (!items.length) return send(res, 400, { error: 'Your bag is empty.' });
    const email = clean(b.email, 200), full_name = clean(b.full_name, 120), phone = clean(b.phone, 40);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !full_name) return send(res, 400, { error: 'Please enter your name and a valid email.' });
    const a = b.address || {};
    const address = { line1: clean(a.line1), line2: clean(a.line2), city: clean(a.city, 80), state: clean(a.state, 80), postcode: clean(a.postcode, 20), country: clean(a.country, 80) };
    if (!address.line1 || !address.city || !address.country) return send(res, 400, { error: 'Please complete your delivery address.' });
    if (!uuid(b.shipping_method_id)) return send(res, 400, { error: 'Please choose a delivery option.' });

    const ids = [...new Set(items.map(i => i.id))];
    const products = await db(`products?select=id,name,sale_type,status,stock,price_ngn,price_gbp,images:product_images(url,sort),variants:product_variants(id,label,price_ngn,price_gbp,stock)&id=in.(${ids.join(',')})`);
    const lines = [];
    for (const i of items) {
      const p = products.find(x => x.id === i.id);
      if (!p || p.status !== 'active') return send(res, 409, { error: 'An item in your bag is no longer available.' });
      if (p.sale_type !== 'direct') return send(res, 409, { error: `${p.name} is sold on Amazon and can’t be bought here.` });
      const variants = p.variants || [];
      let v = null;
      if (variants.length) { v = variants.find(x => x.id === i.vid); if (!v) return send(res, 409, { error: `Please choose an option for ${p.name}.` }); }
      const src = v || p, label = v ? `${p.name} (${v.label})` : p.name;
      const price = currency === 'NGN' ? src.price_ngn : src.price_gbp;
      if (price === null) return send(res, 409, { error: `${label} isn’t available in ${currency}.` });
      if (i.qty > src.stock) return send(res, 409, { error: src.stock ? `Only ${src.stock} of ${label} left.` : `${label} has just sold out.` });
      const img = (p.images || []).sort((x, y) => x.sort - y.sort)[0];
      lines.push({ product_id: p.id, variant_id: v ? v.id : null, variant_label: v ? v.label : null, name: label, image_url: img ? img.url : null, unit_price: Number(price), quantity: i.qty });
    }
    const [ship] = await db(`shipping_methods?select=id,name,price,currency,active&id=eq.${b.shipping_method_id}`);
    if (!ship || !ship.active || ship.currency !== currency) return send(res, 400, { error: 'Please choose a valid delivery option.' });

    const subtotal = Math.round(lines.reduce((s, l) => s + l.unit_price * l.quantity, 0) * 100) / 100;
    const shipping_total = Number(ship.price);
    const total = Math.round((subtotal + shipping_total) * 100) / 100;
    const [order] = await db('orders', { method: 'POST', prefer: 'return=representation', body: {
      user_id: user.id, email, full_name, phone, currency, subtotal, shipping_total, total,
      shipping_method_id: ship.id, shipping_method_name: ship.name, shipping_address: { full_name, phone, ...address }, payment_provider: provider
    } });
    await db('order_items', { method: 'POST', body: lines.map(l => ({ ...l, order_id: order.id })) });
    await db('order_events', { method: 'POST', body: { order_id: order.id, status: 'pending_payment', note: 'Order placed' } });
    if (user && b.save_address) {
      await db('addresses', { method: 'POST', body: { user_id: user.id, full_name, phone, ...address, label: 'Delivery address' } }).catch(() => {});
    }

    const site = siteUrl(req);
    let url, reference;
    if (provider === 'paystack') {
      reference = `${order.order_number}-${Date.now().toString(36)}`;
      const r = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, amount: Math.round(total * 100), currency: 'NGN', reference, callback_url: `${site}/order?provider=paystack`, metadata: { order_id: order.id, order_number: order.order_number } })
      });
      const j = await r.json();
      if (!r.ok || !j.status) throw Object.assign(new Error(j.message || 'Paystack could not start the payment.'), { status: 502 });
      url = j.data.authorization_url;
    } else {
      const f = new URLSearchParams();
      f.set('mode', 'payment'); f.set('customer_email', email); f.set('client_reference_id', order.id);
      f.set('metadata[order_id]', order.id); f.set('payment_intent_data[metadata][order_id]', order.id);
      f.set('success_url', `${site}/order?provider=stripe&session_id={CHECKOUT_SESSION_ID}`);
      f.set('cancel_url', `${site}/checkout?cancelled=1`);
      const all = [...lines.map(l => ({ name: l.name, amount: l.unit_price, qty: l.quantity })), ...(shipping_total > 0 ? [{ name: `Delivery: ${ship.name}`, amount: shipping_total, qty: 1 }] : [])];
      all.forEach((l, i) => {
        f.set(`line_items[${i}][quantity]`, String(l.qty));
        f.set(`line_items[${i}][price_data][currency]`, 'gbp');
        f.set(`line_items[${i}][price_data][unit_amount]`, String(Math.round(l.amount * 100)));
        f.set(`line_items[${i}][price_data][product_data][name]`, l.name);
      });
      const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: f });
      const j = await r.json();
      if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'Stripe could not start the payment.'), { status: 502 });
      url = j.url; reference = j.id;
    }
    await db(`orders?id=eq.${order.id}`, { method: 'PATCH', body: { payment_reference: reference } });
    return send(res, 200, { url, order_number: order.order_number });
  } catch (e) {
    console.error('checkout error', e);
    return send(res, e.status || 500, { error: e.status && e.status < 500 ? e.message : (e.status === 503 ? e.message : 'We couldn’t start your payment. Please try again.') });
  }
}
