// Website & graphic design project requests: saves the brief, emails the team (PROJECT_EMAILS)
// and sends the client a confirmation with their reference number.
import { send, readJson, env } from './_lib.js';
import { sendMail, layout, rows, h, PROJECT_TO, TEAM, mailReady } from './_mail.js';
import { pushNow } from './_push.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const site = req => (env('SITE_URL') || 'https://shopwithonyx.com');
const SVC = { website: 'Website', design: 'Graphic design', both: 'Website + graphic design' };
const LABELS = {
  site_type: 'Type of website', current_site: 'Current website', current_url: 'Current website link', pages: 'Number of pages', features: 'Features needed',
  domain: 'Domain name', branding: 'Logo & brand colours', content: 'Content (text & photos)', examples: 'Websites they like',
  design_items: 'Designs needed', design_count: 'How many designs', design_use: 'Print or online', design_brand: 'Brand files ready', design_style: 'Style they like',
  heard: 'How they found us'
};
const clean = v => Array.isArray(v) ? v.slice(0, 20).map(x => String(x).slice(0, 80)) : String(v ?? '').slice(0, 600);

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const b = await readJson(req);
  if (b.website_url) return send(res, 200, { reference: 'OK' }); // honeypot: bots fill hidden fields
  const answers = {}; for (const k of Object.keys(LABELS)) if (b.answers && b.answers[k] !== undefined) answers[k] = clean(b.answers[k]);
  const payload = {
    service: b.service, name: clean(b.name), email: clean(b.email), phone: clean(b.phone), business: clean(b.business), country: clean(b.country),
    budget: clean(b.budget), deadline: clean(b.deadline), description: String(b.description || '').slice(0, 3000), answers
  };
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const r = await fetch(`${SB_URL}/rest/v1/rpc/submit_project_request`, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${token || SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p: payload })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return send(res, 400, { error: (j && j.message) || 'We couldn’t send your request. Please try again.' });

  const ref = j.reference;
  const detail = rows([
    ['Reference', ref], ['Service', SVC[payload.service]], ['Name', payload.name], ['Email', payload.email], ['Phone / WhatsApp', payload.phone],
    ['Business', payload.business], ['Country', payload.country], ['Budget', payload.budget], ['Needed by', payload.deadline],
    ...Object.entries(answers).map(([k, v]) => [LABELS[k], v]), ['About the project', payload.description]
  ]);
  const team = sendMail({
    to: PROJECT_TO, replyTo: payload.email,
    subject: `🎨 New ${SVC[payload.service].toLowerCase()} request ${ref} from ${payload.name}`,
    html: layout(`New project request ${ref}`, `${detail}
      <p style="margin:20px 0 0"><a href="${site(req)}/admin#projects" style="background:#C8175D;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p>
      <p style="font-size:13px;color:#6B5D64">Reply to this email to contact the client directly.</p>`)
  });
  const client = sendMail({
    to: payload.email, replyTo: TEAM.support,
    subject: `We’ve received your project request (${ref})`,
    html: layout('Thank you! We’ve got your request.', `<p style="font-size:15px;line-height:1.6">Hi ${h(String(payload.name).split(' ')[0])}, thanks for telling us about your ${h(SVC[payload.service].toLowerCase())} project. Your reference is <b>${h(ref)}</b>.</p>
      <p style="font-size:15px;line-height:1.6">We’ll look at your details and get back to you soon with any questions and a price. Once you’re happy with the price, we’ll get to work.</p>${detail}`)
  });
  const [m1] = await Promise.all([team, client, pushNow()]);
  return send(res, 200, { reference: ref, emailed: !!(m1 && m1.ok), mail_configured: mailReady() });
}
