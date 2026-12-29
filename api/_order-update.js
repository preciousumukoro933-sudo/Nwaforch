// Admin: email the customer about an order update (status, total, delivery fee, payment instructions).
import { send, readJson } from './_lib.js';
import { sendMail, layout, rows, h, ORDER_TO, TEAM, mailReady } from './_mail.js';
import { requireAdmin, siteUrl } from './_admin.js';

const money = (n, c) => n === null || n === undefined ? 'Price on request' : (c === 'GBP' ? '£' : '₦') + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const COPY = {
  new: ['We’ve received your order', 'Thank you! We’ve received your order and will be in touch soon.'],
  confirmed: ['Your order is confirmed', 'Good news! Your order is confirmed. Here is your total and how to pay.'],
  pending_payment: ['Waiting for your payment', 'Your order is ready. We’re waiting for your payment.'],
  paid: ['Payment received', 'Thank you! We’ve received your payment and are preparing your order.'],
  processing: ['We’re preparing your order', 'Your order is being prepared.'],
  shipped: ['Your order is on its way', 'Your order has been sent and is on its way to you.'],
  out_for_delivery: ['Out for delivery', 'Your order is out for delivery today.'],
  delivered: ['Your order has been delivered', 'Your order has been delivered. We hope you love it!'],
  cancelled: ['Your order has been cancelled', 'Your order has been cancelled. If you have any questions, just reply to this email.'],
  payment_failed: ['Payment unsuccessful', 'Your payment didn’t go through. Please reply to this email and we’ll help.']
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const db = await requireAdmin(req);
  if (!db) return send(res, 403, { error: 'Admins only' });
  const b = await readJson(req);
  const id = String(b.order_id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'Bad order' });
  const r = await db(`orders?id=eq.${id}&select=*,items:order_items(name,quantity,unit_price)`);
  const o = r.ok ? (await r.json())[0] : null;
  if (!o) return send(res, 404, { error: 'Order not found' });
  let pay = '';
  if (b.include_payment) {
    const s = await db('private_settings?key=eq.payment_instructions&select=value');
    const v = s.ok ? (await s.json())[0] : null; pay = v && typeof v.value === 'string' ? v.value.trim() : '';
  }
  const [title, lead] = COPY[o.status] || ['Update on your order', 'There’s an update on your order.'];
  const cur = o.currency;
  const items = (o.items || []).map(i => `<tr><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7">${h(i.name)} × ${h(i.quantity)}</td><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7;text-align:right">${i.unit_price === null ? '' : money(i.unit_price * i.quantity, cur)}</td></tr>`).join('');
  const totals = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:8px 0 16px">${items}
    <tr><td style="padding:8px 10px">Items</td><td style="padding:8px 10px;text-align:right">${money(o.subtotal, cur)}</td></tr>
    <tr><td style="padding:8px 10px">Delivery</td><td style="padding:8px 10px;text-align:right">${money(o.shipping_total || 0, cur)}</td></tr>
    <tr><td style="padding:10px;font-weight:bold;font-size:16px">Total</td><td style="padding:10px;text-align:right;font-weight:bold;font-size:16px;color:#C8175D">${money(o.total, cur)}</td></tr></table>`;
  const msg = String(b.message || '').trim().slice(0, 1500);
  const html = layout(title, `<p style="font-size:15px;line-height:1.6">Hi ${h(String(o.full_name || '').split(' ')[0] || 'there')}, ${h(lead)}</p>
    ${msg ? `<p style="font-size:15px;line-height:1.6;background:#FFF4F6;border-radius:10px;padding:12px 14px">${h(msg).replace(/\n/g, '<br>')}</p>` : ''}
    ${rows([['Order', o.order_number], ['Status', title]])}${totals}
    ${pay ? `<h3 style="margin:18px 0 8px;font-size:16px">How to pay</h3><p style="font-size:14px;line-height:1.6;background:#FFF8E6;border-radius:10px;padding:12px 14px">${h(pay).replace(/\n/g, '<br>')}</p><p style="font-size:13px;color:#6B5D64">Please use your order number <b>${h(o.order_number)}</b> as the payment reference.</p>` : ''}
    <p style="margin:20px 0 0"><a href="${siteUrl(req)}/account#orders" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">View my order</a></p>
    <p style="font-size:13px;color:#6B5D64">Questions? Just reply to this email.</p>`);
  if (!mailReady()) return send(res, 200, { emailed: false, error: 'Email isn’t set up yet (SMTP settings in Vercel)' });
  const m = await sendMail({ to: o.email, replyTo: TEAM.sales, subject: `${title}: ${o.order_number}`, html });
  return send(res, 200, { emailed: !!m.ok, error: m.error || undefined });
}
