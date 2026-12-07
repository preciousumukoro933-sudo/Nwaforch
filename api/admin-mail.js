// Admin emails: order updates and quotes (one function to stay within Vercel's free-plan limit).
import orderUpdate from './_order-update.js';
import sendQuote from './_send-quote.js';
export default function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a');
  return (a === 'quote' ? sendQuote : orderUpdate)(req, res);
}
