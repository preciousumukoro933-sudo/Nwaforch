// Places an order (no card payment yet): saves it in the database for the signed-in customer,
// then emails the shop (info@, admin@, sales@) and a confirmation to the customer.
import { send, readJson, env } from './_lib.js';
import { sendMail, layout, rows, h, ORDER_TO, TEAM, mailReady } from './_mail.js';
import { pushNow } from './_push.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const site = req => (env('SITE_URL') || 'https://shopwithonyx.com');
const money = (n, c) => n === null || n === undefined || n === '' ? 'Price on request' : (c === 'GBP' ? '£' : '₦') + Number(n).toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return send(res, 401, { error: 'Please sign in to place your order.' });
  const b = await readJson(req);
  const items = Array.isArray(b.items) ? b.items.slice(0, 30).map(i => ({ id: String(i.id || ''), vid: i.vid ? String(i.vid) : null, size: i.size ? String(i.size).slice(0, 10) : null, colour: i.colour ? String(i.colour).replace(/[<>]/g, '').slice(0, 40) : null, qty: Math.max(1, Math.min(20, parseInt(i.qty, 10) || 1)) })) : [];
  const c = b.contact || {};
  const contact = { name: String(c.name || '').slice(0, 120), phone: String(c.phone || '').slice(0, 40), address: String(c.address || '').slice(0, 300), city: String(c.city || '').slice(0, 80), postcode: String(c.postcode || '').slice(0, 20), country: String(c.country || '').slice(0, 60), notes: String(c.notes || '').slice(0, 1000) };

  const r = await fetch(`${SB_URL}/rest/v1/rpc/create_order_request`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_items: items, p_contact: contact, p_currency: b.currency === 'GBP' ? 'GBP' : 'NGN' })
  });
  const o = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (o && (o.message || o.error_description)) || 'We couldn’t place your order. Please try again.';
    return send(res, r.status === 401 ? 401 : 400, { error: /JWT|token/i.test(msg) ? 'Please sign in again to place your order.' : msg });
  }

  const cur = o.currency;
  const itemRows = (o.items || []).map(i => `<tr><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7">${h(i.name)} × ${h(i.quantity)}</td><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7;text-align:right">${i.unit_price === null ? 'Price on request' : money(i.unit_price * i.quantity, cur)}</td></tr>`).join('');
  const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:8px 0 16px">${itemRows}
    ${o.is_preorder || (o.has_unpriced && !Number(o.subtotal)) ? '' : `<tr><td style="padding:10px;font-weight:bold">Subtotal${o.has_unpriced ? ' (items with a price)' : ''}</td><td style="padding:10px;text-align:right;font-weight:bold">${money(o.subtotal, cur)}</td></tr>`}</table>`;
  const adminLink = `${site(req)}/admin#orders`;
  // Outside Nigeria: DHL delivery and an approximate total in the customer's own currency
  const abroad = !/^nigeria$/i.test(String(o.country || contact.country || 'Nigeria').trim());
  const L = b.local && /^[A-Z]{3}$/.test(String(b.local.currency)) && Number(b.local.amount) > 0 ? { cur: b.local.currency, amt: Number(b.local.amount) } : null;
  const localTxt = L ? `≈ ${L.cur} ${L.amt.toLocaleString('en-GB', { maximumFractionDigits: 2 })} (approximate, at the rate on the day)` : '';
  const intlRows = abroad ? [['Delivery', `International, by DHL to ${o.country}. Agree the DHL fee with the customer.`], ...(L ? [[`Total in ${L.cur}`, localTxt]] : [])] : [];
  const intlCust = abroad ? `<p style="font-size:15px;line-height:1.6">Your items ship from Nigeria by <b>DHL</b>. We’ll email you the DHL fee and your full total${L ? ` in ${h(L.cur)}` : ''} before you pay.${L ? ` Your items come to about <b>${h(L.cur)} ${h(L.amt.toLocaleString('en-GB', { maximumFractionDigits: 2 }))}</b> before delivery.` : ''}</p>` : '';

  const shop = sendMail({
    to: ORDER_TO, replyTo: o.email,
    subject: o.is_preorder ? `📚 New PRE-ORDER ${o.order_number} from ${o.name}` : `🛍️ New order ${o.order_number} from ${o.name}`,
    html: layout(o.is_preorder ? `New pre-order ${o.order_number}` : `New order ${o.order_number}`, `${o.is_preorder ? '<p style="font-size:15px;line-height:1.6;background:#FFF6E5;padding:12px 14px;border-radius:10px"><b>This is a pre-order</b> for a book that isn’t out yet. No payment has been taken. Reply to agree the price and payment, and let them know when it launches.</p>' : ''}${table}${rows([['Customer', o.name], ['Email', o.email], ['Phone', o.phone], ['Address', [o.address, o.city, o.postcode, o.country].filter(Boolean).join(', ')], ['Notes', o.notes], ['Currency', cur], ...intlRows, ['Placed', new Date(o.created_at).toLocaleString('en-GB', { timeZone: 'Europe/London' })]])}
      <p style="margin:20px 0 0"><a href="${adminLink}" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p>
      <p style="font-size:13px;color:#6B5D64">Reply to this email to contact the customer. Delivery cost and payment still need to be confirmed with them.</p>`)
  });
  // Nigeria (naira) orders: add a WhatsApp chat button once a number is set in Admin -> Site settings
  let waBtn = '';
  if (cur !== 'GBP' && !abroad && !o.is_preorder) {
    try {
      const st = await fetch(`${SB_URL}/rest/v1/settings?key=eq.contact&select=value`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } }).then(x => x.json());
      let d = String((st[0] && st[0].value && st[0].value.whatsapp) || '').replace(/\D/g, ''); if (d.startsWith('0') && d.length === 11) d = '234' + d.slice(1);
      if (d.length >= 10) waBtn = `<p style="margin:14px 0 0"><a href="https://wa.me/${d}?text=${encodeURIComponent('Hi Shop With Onyx! I just placed order ' + o.order_number + ' on your website.')}" style="background:#25D366;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Message us on WhatsApp</a></p>`;
    } catch {}
  }
  const customer = sendMail({
    to: o.email, replyTo: TEAM.sales,
    subject: o.is_preorder ? `Your pre-order is confirmed (${o.order_number})` : `We’ve received your order ${o.order_number}`,
    html: layout(o.is_preorder ? 'You’re on the list! 📚' : 'Thank you for your order!', `${o.is_preorder
      ? `<p style="font-size:15px;line-height:1.6">Hi ${h(o.name.split(' ')[0])}, thank you for pre-ordering! Your pre-order <b>${h(o.order_number)}</b> is confirmed, and you’ll be <b>among the first to receive the book</b> as soon as it’s published.</p><p style="font-size:15px;line-height:1.6">You haven’t been charged anything. We’ll email you about the price, delivery and how to pay before the launch.</p>`
      : `<p style="font-size:15px;line-height:1.6">Hi ${h(o.name.split(' ')[0])}, we’ve received your order <b>${h(o.order_number)}</b>. We’ll contact you soon to confirm the ${o.has_unpriced ? 'prices, ' : ''}delivery cost and how to pay.</p>${intlCust}`}${table}
      <p style="margin:20px 0 0"><a href="${site(req)}/account#orders" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">View my orders</a></p>${waBtn}`)
  });
  const [m1] = await Promise.all([shop, customer, pushNow()]);
  return send(res, 200, { order_number: o.order_number, emailed: !!(m1 && m1.ok), mail_configured: mailReady() });
}
