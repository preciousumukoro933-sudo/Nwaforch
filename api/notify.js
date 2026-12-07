// Public notifications: new consultation bookings and accepted quotes.
import bookingNotify from './_booking-notify.js';
import quoteAccepted from './_quote-accepted.js';
export default function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a');
  return (a === 'quote' ? quoteAccepted : bookingNotify)(req, res);
}
