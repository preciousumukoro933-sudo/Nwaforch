// Visit tracking: reads the visitor's IP (hashed, never stored raw) and country from Vercel,
// skips bots, then records the page view in Supabase.
// Optional Vercel env var: TRACK_SALT (any long random text) to make IP hashes unique to this site.
import crypto from 'node:crypto';
import { send, readJson, env } from './_lib.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const SALT = env('TRACK_SALT') || 'shopwithonyx-visits-v1';
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp|telegram|discord|vercel|python|curl|wget|axios|node-fetch|go-http|java\/|monitor|uptime|scan/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const ua = String(req.headers['user-agent'] || '');
  // Real browsers always send a language and never call themselves headless
  if (!ua || BOT.test(ua) || !req.headers['accept-language'] || /headless/i.test(String(req.headers['sec-ch-ua'] || ''))) return send(res, 204, {});
  const b = await readJson(req);
  if (!/^[0-9a-f-]{36}$/i.test(b.visitor || '')) return send(res, 400, { error: 'bad visitor' });
  const ip = String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim();
  const ipHash = ip ? crypto.createHash('sha256').update(SALT + '|' + ip).digest('hex').slice(0, 32) : null;
  const dec = v => { try { return decodeURIComponent(String(v || '')); } catch { return ''; } };
  const country = String(req.headers['x-vercel-ip-country'] || '').slice(0, 2);
  const city = dec(req.headers['x-vercel-ip-city']).slice(0, 80);
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const r = await fetch(`${SB_URL}/rest/v1/rpc/track_view2`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token || SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_visitor: b.visitor, p_path: String(b.path || '/').slice(0, 200), p_referrer: String(b.referrer || '').slice(0, 200), p_device: String(b.device || '').slice(0, 20), p_new_session: !!b.fresh, p_ip_hash: ipHash, p_country: country, p_city: city })
  }).catch(() => null);
  return send(res, r && r.ok ? 204 : 202, {});
}
