// Phone/desktop alerts for admins (web push). Finds every new order, request, booking, message,
// new member and live-chat request that hasn't been announced yet, and sends it to all admin devices.
// Each item is announced once (the database keeps a log), so calling this often is safe.
import crypto from 'node:crypto';
import webpush from 'web-push';
import { env } from './_lib.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const serverKey = () => { const g = env('GROQ_API_KEY'); return g ? 'swo-tr:' + crypto.createHash('sha256').update('swo-translations|' + g).digest('hex') : ''; };
const rpc = (fn, body) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function pushNow() {
  try {
    const key = serverKey(); if (!key) return { ok: false, reason: 'no key' };
    const r = await rpc('push_claim', { p_key: key }); if (!r.ok) return { ok: false, reason: 'claim failed' };
    const { events = [], subs = [], vapid = {} } = await r.json();
    if (!events.length || !subs.length || !vapid.private) return { ok: true, sent: 0 };
    webpush.setVapidDetails(vapid.subject, vapid.public, vapid.private);
    // Many at once? Send one summary instead of a flood
    const notes = events.length > 3
      ? [{ title: `🔔 ${events.length} new updates`, body: events.slice(0, 3).map(e => e.title.replace(/^\S+\s/, '')).join(' · ') + ' and more', url: '/admin', tag: 'swo-summary' }]
      : events.map(e => ({ title: e.title, body: e.body, url: e.url, tag: `swo-${e.kind}-${Math.random().toString(36).slice(2, 8)}` }));
    let sent = 0;
    await Promise.all(subs.flatMap(s => notes.map(n => webpush.sendNotification(
      { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(n), { TTL: 6 * 3600, urgency: 'high' }
    ).then(() => { sent++; }, err => {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) return rpc('push_drop', { p_key: key, p_endpoint: s.endpoint }).catch(() => {});
    }))));
    return { ok: true, sent };
  } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
}
