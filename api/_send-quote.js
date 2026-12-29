// Admin: email a quote to the client with a link to view and accept it.
import { send, readJson } from './_lib.js';
import { sendMail, layout, rows, h, PROJECT_TO, TEAM, mailReady } from './_mail.js';
import { requireAdmin, siteUrl } from './_admin.js';

const SVC = { website: 'Website', design: 'Graphic design', both: 'Website + graphic design' };
const money = (n, c) => ({ GBP: '£', EUR: '€' }[c] || '₦') + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const db = await requireAdmin(req);
  if (!db) return send(res, 403, { error: 'Admins only' });
  const b = await readJson(req);
  const id = String(b.project_id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'Bad request' });
  const r = await db(`project_requests?id=eq.${id}&select=*`);
  const p = r.ok ? (await r.json())[0] : null;
  if (!p || !p.quote_token || p.quote_amount === null) return send(res, 400, { error: 'Save the price first' });
  const link = `${siteUrl(req)}/quote?t=${encodeURIComponent(p.quote_token)}`;
  const html = layout(`Your quote: ${p.reference}`, `<p style="font-size:15px;line-height:1.6">Hi ${h(String(p.name).split(' ')[0])}, thank you for telling us about your ${h(SVC[p.service].toLowerCase())} project. Here is our quote.</p>
    ${rows([['Reference', p.reference], ['Service', SVC[p.service]], ['Price', money(p.quote_amount, p.quote_currency)], ['Timeline', p.quote_timeline], ['What’s included', p.quote_details]])}
    <p style="margin:22px 0 8px"><a href="${link}" style="background:#C8175D;color:#fff;padding:14px 24px;border-radius:999px;text-decoration:none;font-weight:bold">View &amp; accept quote</a></p>
    <p style="font-size:13px;color:#6B5D64">Have questions or want changes? Just reply to this email. Once you accept, we’ll send the next steps and payment details.</p>`);
  if (!mailReady()) return send(res, 200, { emailed: false, error: 'Email isn’t set up yet (SMTP settings in Vercel)' });
  const m = await sendMail({ to: p.email, replyTo: TEAM.support, subject: `Your quote from Shop With Onyx (${p.reference})`, html });
  return send(res, 200, { emailed: !!m.ok, error: m.error || undefined });
}
