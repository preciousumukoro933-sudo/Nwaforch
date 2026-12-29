// Email sending through Brevo SMTP (the same Brevo account used for sign-in emails).
// Vercel env vars:
//   SMTP_USER    Brevo SMTP login (looks like xxxx@smtp-brevo.com)
//   SMTP_PASS    Brevo SMTP key
//   MAIL_FROM    the verified Brevo sender email (default preciousumukoro933@gmail.com)
//   Who receives which alert is set in ROUTE below (ORDER_EMAILS / PROJECT_EMAILS are no longer used).
import nodemailer from 'nodemailer';
import { env } from './_lib.js';

// Mail servers only send "from" their own mailbox, so when the login is an email address on another domain
// than MAIL_FROM (e.g. after moving to info@shopwithonyx.com), send from the login address.
const LOGIN = env('SMTP_USER') || '';
const dom = v => ((String(v).match(/@([^>\s]+)/) || [])[1] || '').toLowerCase();
const FROM = (/@/.test(LOGIN) && dom(LOGIN) !== dom(env('MAIL_FROM') || '') && !/brevo/.test(LOGIN))
  ? LOGIN
  : (env('MAIL_FROM') || 'preciousumukoro933@gmail.com');
// Who gets which email (all business inboxes are on Zoho). info@ and admin@ see everything.
const D = '@shopwithonyx.com';
export const TEAM = { info: 'info' + D, admin: 'admin' + D, sales: 'sales' + D, support: 'support' + D };
const ALL = [TEAM.info, TEAM.admin];
export const ROUTE = {
  order: [...ALL, TEAM.sales],      // orders, pre-orders, product questions
  support: [...ALL, TEAM.support],  // "talk to us", website and design work (IT)
  booking: [...ALL]                 // Speak to Onyx (consultation) bookings
};
// Contact form topic -> inboxes
const SALES_TOPICS = /order|book|hair|beauty|lace|fabric|product|bag|shoe/i;
export function contactRoute(topic) {
  const t = String(topic || '');
  if (/consult|speak to onyx/i.test(t)) return ROUTE.booking;
  if (/website|design|service/i.test(t)) return ROUTE.support;
  if (SALES_TOPICS.test(t)) return ROUTE.order;
  return ROUTE.support;
}
export const ORDER_TO = ROUTE.order;
export const PROJECT_TO = ROUTE.support;

let tx = null;
function transport() {
  if (!env('SMTP_USER') || !env('SMTP_PASS')) return null;
  if (!tx) tx = nodemailer.createTransport({ host: env('SMTP_HOST') || 'smtp-relay.brevo.com', port: Number(env('SMTP_PORT') || 587), secure: false, auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') } });
  return tx;
}
export const mailReady = () => !!transport();

export const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Simple branded email layout
export function layout(title, bodyHtml, footer = '') {
  return `<!doctype html><html><body style="margin:0;background:#FFF4F6;font-family:Arial,Helvetica,sans-serif;color:#2A0D21">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF4F6;padding:24px 12px"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="background:#2A0D21;padding:20px 24px;color:#fff;font-size:18px;font-weight:bold;letter-spacing:2px">SHOP WITH ONYX</td></tr>
    <tr><td style="padding:24px">
      <h1 style="margin:0 0 16px;font-size:22px;color:#C8175D">${h(title)}</h1>
      ${bodyHtml}
    </td></tr>
    <tr><td style="padding:16px 24px;background:#FFF4F6;font-size:12px;color:#6B5D64">${footer || 'Shop With Onyx · Your destination for more'}</td></tr>
  </table></td></tr></table></body></html>`;
}
export const rows = pairs => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">${pairs.filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => `<tr><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7;color:#6B5D64;width:40%;vertical-align:top">${h(k)}</td><td style="padding:8px 10px;border-bottom:1px solid #F2E1E7;vertical-align:top">${Array.isArray(v) ? v.map(h).join(', ') : h(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`;

// Records each send (no passwords) so problems can be checked in the database.
function logMail(subject, ok, info) {
  const url = (env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co') + '/rest/v1/mail_log';
  const key = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
  return fetch(url, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ subject: String(subject || '').slice(0, 250), ok, info: String(info || '').slice(0, 550) }) }).catch(() => {});
}
const cfg = () => `host=${env('SMTP_HOST') || '(brevo default)'} user=${env('SMTP_USER') ? env('SMTP_USER').replace(/^(.{3}).*(@.*)$/, '$1…$2') : '(missing)'} pass=${env('SMTP_PASS') ? env('SMTP_PASS').length + ' chars' : '(missing)'} from=${FROM}`;

export async function sendMail({ to, subject, html, replyTo }) {
  const t = transport(); if (!t) { await logMail(subject, false, 'not configured: ' + cfg()); return { skipped: true }; }
  try {
    await t.sendMail({ from: { name: 'Shop With Onyx', address: FROM }, to, subject, html, replyTo });
    await logMail(subject, true, 'to ' + [].concat(to).length + ' · ' + cfg());
    return { ok: true };
  } catch (e) { console.error('mail failed', subject, e && e.message); await logMail(subject, false, String((e && e.message) || e) + ' · ' + cfg()); return { error: e && e.message }; }
}
