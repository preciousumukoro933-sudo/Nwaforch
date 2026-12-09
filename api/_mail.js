// Email sending through Brevo SMTP (the same Brevo account used for sign-in emails).
// Vercel env vars:
//   SMTP_USER    Brevo SMTP login (looks like xxxx@smtp-brevo.com)
//   SMTP_PASS    Brevo SMTP key
//   MAIL_FROM    the verified Brevo sender email (default preciousumukoro933@gmail.com)
//   ORDER_EMAILS   who gets new-order alerts, comma separated (default preciousumukoro933@gmail.com)
//   PROJECT_EMAILS who gets project requests, comma separated (default preciousumukoro933@gmail.com, chachaonyx@gmail.com)
import nodemailer from 'nodemailer';
import { env } from './_lib.js';

const FROM = env('MAIL_FROM') || 'preciousumukoro933@gmail.com';
export const ORDER_TO = (env('ORDER_EMAILS') || 'preciousumukoro933@gmail.com').split(',').map(s => s.trim()).filter(Boolean);
export const PROJECT_TO = (env('PROJECT_EMAILS') || 'preciousumukoro933@gmail.com,chachaonyx@gmail.com').split(',').map(s => s.trim()).filter(Boolean);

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

export async function sendMail({ to, subject, html, replyTo }) {
  const t = transport(); if (!t) return { skipped: true };
  try {
    await t.sendMail({ from: { name: 'Shop With Onyx', address: FROM }, to, subject, html, replyTo });
    return { ok: true };
  } catch (e) { console.error('mail failed', subject, e && e.message); return { error: e && e.message }; }
}
export async function verifyMail() {
  const t = transport(); if (!t) return { ok: false, error: 'not configured' };
  try { await t.verify(); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e).replace(/[A-Za-z0-9._%+-]+@smtp-brevo\.com/g, '[login]').slice(0, 300), code: e && e.code, responseCode: e && e.responseCode }; }
}
export async function testSend(to) {
  const t = transport(); if (!t) return { ok: false, error: 'not configured' };
  try { const i = await t.sendMail({ from: { name: 'Shop With Onyx', address: FROM }, to, subject: 'Shop With Onyx email test', html: layout('Email test', '<p>If you can read this, order emails are working.</p>') }); return { ok: true, accepted: (i.accepted || []).length, rejected: (i.rejected || []).length, response: String(i.response || '').slice(0, 200), from_is_gmail: /@gmail\.com$/i.test(FROM) }; }
  catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 300), responseCode: e && e.responseCode }; }
}
