// Public: after a client accepts a quote, tell the team (and thank the client).
import { send, readJson } from './_lib.js';
import { sendMail, layout, rows, h, PROJECT_TO, TEAM } from './_mail.js';
import { SB_URL, SB_KEY, siteUrl } from './_admin.js';

const SVC = { website: 'Website', design: 'Graphic design', both: 'Website + graphic design' };
const money = (n, c) => ({ GBP: '£', EUR: '€' }[c] || '₦') + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const done = new Set();

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const b = await readJson(req);
  const t = String(b.token || '').slice(0, 80);
  if (t.length < 24 || done.has(t)) return send(res, 204, {});
  const r = await fetch(`${SB_URL}/rest/v1/rpc/get_quote`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: t }) }).catch(() => null);
  const q = r && r.ok ? await r.json() : null;
  if (!q || !q.accepted_at || Date.now() - new Date(q.accepted_at).getTime() > 10 * 60 * 1000) return send(res, 204, {});
  done.add(t);
  const detail = rows([['Reference', q.reference], ['Client', q.name + (q.business ? ` (${q.business})` : '')], ['Email', q.email], ['Service', SVC[q.service]], ['Price', money(q.amount, q.currency)], ['Timeline', q.timeline]]);
  await Promise.all([
    sendMail({ to: PROJECT_TO, replyTo: q.email, subject: `✅ Quote accepted: ${q.reference} (${q.name})`, html: layout('Quote accepted 🎉', `${detail}<p style="margin:20px 0 0"><a href="${siteUrl(req)}/admin#projects" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p><p style="font-size:13px;color:#6B5D64">Next: reply to the client with payment details and the start date.</p>`) }),
    sendMail({ to: q.email, replyTo: TEAM.support, subject: `Thank you! Quote ${q.reference} accepted`, html: layout('Thank you for accepting!', `<p style="font-size:15px;line-height:1.6">Hi ${h(String(q.name).split(' ')[0])}, thanks for accepting our quote. We’ll email you shortly with payment details and when we’ll start.</p>${detail}`) })
  ]);
  return send(res, 204, {});
}
