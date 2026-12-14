// Public notifications: new consultation bookings, messages and accepted quotes; also the visitor's country.
import bookingNotify from './_booking-notify.js';
import quoteAccepted from './_quote-accepted.js';
import followups from './_followups.js';
export default function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a');
  if (a === 'followups') return followups(req, res);
  if (a === 'geo') { // visitor's country from Vercel (no personal data kept)
    res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ country: String(req.headers['x-vercel-ip-country'] || '') }));
  }
  return (a === 'quote' ? quoteAccepted : bookingNotify)(req, res);
}
