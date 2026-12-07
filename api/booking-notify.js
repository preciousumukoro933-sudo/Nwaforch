// Emails the team and the client after a consultation is booked (runs once per booking).
import { send, readJson, env } from './_lib.js';
import { sendMail, layout, rows, h, PROJECT_TO } from './_mail.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const site = req => env('SITE_URL') || `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const b = await readJson(req);
  const ref = String(b.reference || '').slice(0, 40);
  const r = await fetch(`${SB_URL}/rest/v1/rpc/booking_for_notify`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_ref: ref }) }).catch(() => null);
  const k = r && r.ok ? await r.json() : null;
  if (!k) return send(res, 204, {});
  const when = `${k.slot_local} (${k.timezone.replace('_', ' ')} time)`;
  const detail = rows([['Reference', k.reference], ['Session', k.service], ['Length', k.minutes ? `${k.minutes} minutes` : ''], ['Requested time', when], ['Name', k.name], ['Email', k.email], ['Phone', k.phone], ['Notes', k.notes]]);
  await Promise.all([
    sendMail({ to: PROJECT_TO, replyTo: k.email, subject: `📅 New consultation request ${k.reference}: ${k.service}`,
      html: layout('New consultation request', `${detail}<p style="margin:20px 0 0"><a href="${site(req)}/admin#bookings" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p><p style="font-size:13px;color:#6B5D64">Reply to this email to confirm the time, price and how you’ll meet (call, video or in person).</p>`) }),
    sendMail({ to: k.email, replyTo: PROJECT_TO[0], subject: `We’ve received your consultation request (${k.reference})`,
      html: layout('Thank you! Your request is in.', `<p style="font-size:15px;line-height:1.6">Hi ${h(String(k.name).split(' ')[0])}, thanks for booking a <b>${h(k.service)}</b>. We’ll confirm your appointment, the price and how we’ll meet by email soon.</p>${detail}`) })
  ]);
  return send(res, 204, {});
}
