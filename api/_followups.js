// Daily job: friendly follow-up emails for orders still "New" after 2 days, and one last reminder after 5 days.
// Stops for an order once the admin changes its status, ticks "Customer replied", or turns follow-ups off.
import crypto from 'node:crypto';
import { send, env } from './_lib.js';
import { sendMail, layout, h, ORDER_TO, TEAM, mailReady } from './_mail.js';
import { SB_URL, SB_KEY, siteUrl } from './_admin.js';
import { sendPending } from './_booking-notify.js';

const serverKey = () => { const g = env('GROQ_API_KEY'); return g ? 'swo-tr:' + crypto.createHash('sha256').update('swo-translations|' + g).digest('hex') : ''; };
const rpc = (fn, body) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const DEF = {
  first: 'We hope you’re doing well! We noticed we haven’t heard from you about your order {order}. Are you still interested? Just reply to this email if you have any questions about price, sizes or delivery, and we’ll be happy to help.',
  last: 'Just a gentle reminder about your order {order}. We’re keeping it for you, but we’ll close it soon if we don’t hear back. Reply to this email any time if you’d still like it.'
};

export default async function followups(req, res) {
  const pending = await sendPending(req).catch(() => null); // safety net for bookings and messages
  const key = serverKey();
  if (!key || !mailReady()) return send(res, 200, { ok: false, reason: 'not configured' });
  const r = await rpc('followups_due', { p_key: key }).catch(() => null);
  if (!r || !r.ok) return send(res, 200, { ok: false, reason: 'lookup failed', status: r && r.status });
  const due = await r.json();
  let msgs = DEF;
  try { const s = await fetch(`${SB_URL}/rest/v1/settings?key=eq.followup_messages&select=value`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } }).then(x => x.json()); if (s[0] && s[0].value) msgs = { ...DEF, ...s[0].value }; } catch {}
  const site = siteUrl(req); let sent = 0;
  for (const o of due) {
    const c = await rpc('followup_claim', { p_key: key, p_order: o.id, p_stage: o.stage }).then(x => x.ok ? x.json() : false).catch(() => false);
    if (c !== true) continue;
    const first = String(o.full_name || '').split(' ')[0] || 'there';
    const text = String(o.stage === 1 ? msgs.first : msgs.last).replace(/\{order\}/g, o.order_number).replace(/\{name\}/g, first);
    const title = o.stage === 1 ? 'Still interested in your order?' : 'A gentle reminder about your order';
    const html = layout(title, `<p style="font-size:15px;line-height:1.6">Hi ${h(first)},</p>
      <p style="font-size:15px;line-height:1.6">${h(text)}</p>
      ${o.items ? `<p style="font-size:14px;line-height:1.6;background:#FFF4F6;border-radius:10px;padding:12px 14px"><b>Your order ${h(o.order_number)}</b><br>${h(o.items)}</p>` : ''}
      <p style="margin:20px 0 0"><a href="${site}/account#orders" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">View my order</a></p>
      <p style="font-size:13px;color:#6B5D64">You can simply reply to this email.</p>`);
    const m = await sendMail({ to: o.email, replyTo: TEAM.sales, subject: `${title} (${o.order_number})`, html });
    if (m.ok) sent++;
  }
  return send(res, 200, { ok: true, due: due.length, sent, pending });
}
