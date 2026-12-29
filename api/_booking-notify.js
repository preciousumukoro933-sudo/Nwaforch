// Emails the admin about every new consultation booking and contact message.
// Runs right after a customer books or sends a message, and again in the daily job as a safety net.
// Each item is sent once; if an email fails it is released and retried on the next run.
import crypto from 'node:crypto';
import { send, env } from './_lib.js';
import { sendMail, layout, rows, h, ROUTE, TEAM, contactRoute, mailReady } from './_mail.js';
import { pushNow } from './_push.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const site = req => (env('SITE_URL') || 'https://shopwithonyx.com');
const serverKey = () => { const g = env('GROQ_API_KEY'); return g ? 'swo-tr:' + crypto.createHash('sha256').update('swo-translations|' + g).digest('hex') : ''; };
const rpc = (fn, body) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const btn = (url, label) => `<p style="margin:20px 0 0"><a href="${url}" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">${label}</a></p>`;

export async function sendPending(req) {
  await pushNow();
  const key = serverKey();
  if (!key || !mailReady()) { await fetch(`${SB_URL}/rest/v1/mail_log`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ subject: 'pending check', ok: false, info: `server key ${key ? 'ok' : 'MISSING (GROQ_API_KEY)'}, mail ${mailReady() ? 'ok' : 'NOT configured'}` }) }).catch(() => {}); return { ok: false, reason: 'not configured' }; }
  const r = await rpc('notify_claim_pending', { p_key: key }).catch(() => null);
  if (!r || !r.ok) { const t = r ? await r.text().catch(() => '') : 'no response'; await fetch(`${SB_URL}/rest/v1/mail_log`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ subject: 'pending lookup', ok: false, info: String(t).slice(0, 500) }) }).catch(() => {}); return { ok: false, reason: 'lookup failed' }; }
  const { bookings = [], messages = [] } = await r.json();
  const base = site(req); let sent = 0, failed = 0;
  const release = (kind, id) => rpc('notify_release', { p_key: key, p_kind: kind, p_id: id }).catch(() => {});

  for (const k of bookings) {
    const when = `${k.slot_local} (${String(k.timezone).replace('_', ' ')} time)`;
    const detail = rows([['Reference', k.reference], ['Session', k.service], ['Length', k.minutes ? `${k.minutes} minutes` : ''], ['Requested time', when], ['Name', k.name], ['Email', k.email], ['Phone', k.phone], ['Notes', k.notes]]);
    const m = await sendMail({ to: ROUTE.booking, replyTo: k.email, subject: `📅 New consultation request ${k.reference}: ${k.service}`,
      html: layout('New consultation request', `${detail}${btn(base + '/admin#bookings', 'Open in admin')}<p style="font-size:13px;color:#6B5D64">Reply to this email to confirm the time, price and how you’ll meet (call, video or in person).</p>`) });
    if (!m.ok) { failed++; await release('booking', k.id); continue; }
    sent++;
    await sendMail({ to: k.email, replyTo: TEAM.info, subject: `We’ve received your consultation request (${k.reference})`,
      html: layout('Thank you! Your request is in.', `<p style="font-size:15px;line-height:1.6">Hi ${h(String(k.name).split(' ')[0])}, thanks for booking a <b>${h(k.service)}</b>. We’ll confirm your appointment, the price and how we’ll meet by email soon.</p>${detail}`) });
  }

  for (const c of messages) {
    const detail = rows([['Topic', c.topic], ['Name', c.name], ['Email', c.email], ['Message', c.message]]);
    const m = await sendMail({ to: contactRoute(c.topic), replyTo: c.email, subject: `✉️ New message from ${c.name}${c.topic ? ': ' + c.topic : ''}`,
      html: layout('New message from the website', `${detail}${btn(base + '/admin#messages', 'Open in admin')}<p style="font-size:13px;color:#6B5D64">Reply to this email to answer the customer directly.</p>`) });
    if (!m.ok) { failed++; await release('message', c.id); continue; }
    sent++;
    await sendMail({ to: c.email, replyTo: contactRoute(c.topic)[2] || TEAM.info, subject: 'We’ve received your message',
      html: layout('Thank you for your message', `<p style="font-size:15px;line-height:1.6">Hi ${h(String(c.name).split(' ')[0])}, thanks for reaching out to Shop With Onyx. We’ve got your message and will reply by email soon.</p>${detail}`) });
  }
  return { ok: true, sent, failed };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  await sendPending(req);
  return send(res, 204, {});
}
