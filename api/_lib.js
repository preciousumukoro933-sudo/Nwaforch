// Shared helpers for the serverless API (runs on Vercel, never in the browser).
// Required environment variables (Vercel → Project → Settings → Environment Variables):
//   SUPABASE_URL                 https://ajuvjnlvlefvkeygrhjr.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY    Supabase → Project Settings → API → service_role key (keep secret)
//   PAYSTACK_SECRET_KEY          Paystack dashboard → Settings → API Keys (sk_live_… or sk_test_…)
//   STRIPE_SECRET_KEY            Stripe dashboard → Developers → API keys (sk_live_… or sk_test_…)
//   STRIPE_WEBHOOK_SECRET        Stripe → Developers → Webhooks → your endpoint → Signing secret (whsec_…)
//   SITE_URL (optional)          e.g. https://shopwithonyx.com — used for payment return links
import crypto from 'node:crypto';

export const env = name => (process.env[name] || '').trim();
const SB = () => env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
// Reads the untouched request body from the stream (needed for webhook signature checks).
// Must be called before anything reads req.body, which would parse and consume it.
export async function readRaw(req) {
  const chunks = []; for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}
export async function readJson(req) {
  const raw = await readRaw(req); try { return JSON.parse(raw || '{}'); } catch { return {}; }
}
export function siteUrl(req) {
  const fixed = env('SITE_URL'); if (fixed) return fixed.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host; const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
}
// Supabase REST with the service role key (bypasses RLS — server only)
export async function db(path, { method = 'GET', body, prefer } = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) throw Object.assign(new Error('Server is missing SUPABASE_SERVICE_ROLE_KEY.'), { status: 503 });
  const r = await fetch(`${SB()}/rest/v1/${path}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await r.text(); const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw Object.assign(new Error((data && (data.message || data.hint)) || `Database error ${r.status}`), { status: 500 });
  return data;
}
export async function userFromToken(req) {
  const h = req.headers.authorization || ''; const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) return null;
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${SB()}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null; return r.json();
}
export async function markPaid(order_id, provider, reference, amount, currency, raw) {
  return db('rpc/mark_order_paid', { method: 'POST', body: { p_order: order_id, p_provider: provider, p_reference: reference, p_amount: amount, p_currency: currency, p_raw: raw } });
}
export async function markFailed(order_id) {
  await db(`orders?id=eq.${order_id}&status=eq.pending_payment`, { method: 'PATCH', body: { status: 'payment_failed' } });
}
export const hmac = (alg, secret, data) => crypto.createHmac(alg, secret).update(data, 'utf8').digest('hex');
export const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
export const uuid = v => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v));
