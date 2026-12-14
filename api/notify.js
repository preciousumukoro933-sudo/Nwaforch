// Public notifications: new consultation bookings and accepted quotes.
import bookingNotify from './_booking-notify.js';
import quoteAccepted from './_quote-accepted.js';
import followups from './_followups.js';
export default function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a');
  if (a === 'followups') return followups(req, res);
  return (a === 'quote' ? quoteAccepted : bookingNotify)(req, res);
}
