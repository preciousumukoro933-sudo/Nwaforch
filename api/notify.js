// Public notifications: new consultation bookings and accepted quotes.
import bookingNotify from './_booking-notify.js';
import quoteAccepted from './_quote-accepted.js';
import followups from './_followups.js';
import { mailReady, ORDER_TO, verifyMail } from './_mail.js';
import { env } from './_lib.js';
export default function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a');
  if (a === 'followups') return followups(req, res);
  if (a === 'smtp') { res.setHeader('Content-Type', 'application/json'); return verifyMail().then(r => res.end(JSON.stringify(r))); }
  if (a === 'status') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ email_ready: mailReady(), has_smtp_user: !!env('SMTP_USER'), has_smtp_pass: !!env('SMTP_PASS'), has_mail_from: !!env('MAIL_FROM'), order_recipients: ORDER_TO.length })); }
  return (a === 'quote' ? quoteAccepted : bookingNotify)(req, res);
}
