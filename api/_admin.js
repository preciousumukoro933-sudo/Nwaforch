// Helpers for admin-only server functions: confirm the caller is an admin using their own sign-in token.
import { env } from './_lib.js';
export const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
export const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
export const asUser = token => (path, init = {}) => fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
export async function requireAdmin(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const r = await asUser(token)('rpc/is_admin', { method: 'POST', body: '{}' }).catch(() => null);
  const ok = r && r.ok && (await r.json()) === true;
  return ok ? asUser(token) : null;
}
export const siteUrl = req => env('SITE_URL') || `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
