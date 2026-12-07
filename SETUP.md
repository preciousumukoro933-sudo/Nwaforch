# Shop With Onyx — setup notes

Static storefront (plain HTML/CSS/JS, no build step) + Vercel serverless functions in `/api` + Supabase (project `ShopwithOnyx`, ref `ajuvjnlvlefvkeygrhjr`).

## 1. Vercel environment variables (Project → Settings → Environment Variables)
| Name | Where to get it |
|---|---|
| `SUPABASE_URL` | `https://ajuvjnlvlefvkeygrhjr.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API keys → `service_role` (secret, server only) |
| `PAYSTACK_SECRET_KEY` | Paystack dashboard → Settings → API Keys & Webhooks (`sk_test_…` first, then `sk_live_…`) |
| `STRIPE_SECRET_KEY` | Stripe dashboard → Developers → API keys (`sk_test_…`, then `sk_live_…`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → endpoint below → Signing secret (`whsec_…`) |
| `SITE_URL` (optional) | Your final domain, e.g. `https://shopwithonyx.com` |

Redeploy after adding them. Until a payment key is added, checkout shows a clear "payments aren't switched on yet" message — no payment is ever faked.

## 2. Webhooks (so orders are marked paid even if the customer closes the tab)
- Paystack → Settings → API Keys & Webhooks → Webhook URL: `https://YOUR-DOMAIN/api/paystack-webhook`
- Stripe → Developers → Webhooks → Add endpoint `https://YOUR-DOMAIN/api/stripe-webhook`, event `checkout.session.completed`

## 3. Supabase Auth (Authentication → URL Configuration)
- Site URL: your live domain
- Redirect URLs: `https://YOUR-DOMAIN/**`
- Custom SMTP (Authentication → Emails → SMTP, e.g. Brevo): required before launch — Supabase's built-in email only reaches project team members and is limited to a few emails per hour, so customer verification/reset emails won't arrive without it.

## 4. Admin
`chachaonyx@gmail.com` becomes an admin automatically when that email signs up. Admin dashboard: `/admin`.
To add another admin: `insert into admin_emails(email) values ('someone@example.com');` before they sign up, or
`update profiles set is_admin = true where email = 'someone@example.com';` after.

## 5. Before launch: replace sample content (all editable in /admin)
- 8 sample hair products (marked "Sample" in admin): names, real product photos, prices, sizes and stock. Photos are free Pexels stock images until replaced.
- Delivery rates (₦3,000 / ₦6,000 / £4.99 / £9.99) are sample amounts
- Business School and Services sessions: descriptions, pricing (blank = "Price on request") and weekly hours (Mon–Fri 10:00–16:00 UK time)
- Book covers (generated designs until real cover images are uploaded), Banking with God Amazon link, The Gentle Writer details
- Contact details, WhatsApp number and announcement bar (Site settings)

## 6. Pages
Home · Shop · Product · Cart · Checkout (sign-in required) · Books (/books) · Learn (/learn) · Services (/services) · Consultation booking · About · Contact · Track order (/track) · Wishlist · Account · Admin


## AI assistant (Groq, free tier)
1. Go to https://console.groq.com and sign in (free, no card).
2. API Keys → Create API Key → copy it.
3. Vercel → Project → Settings → Environment Variables → add `GROQ_API_KEY` = your key (all environments). Redeploy.
4. Optional: `GROQ_MODEL` (default `openai/gpt-oss-120b`; falls back to `openai/gpt-oss-20b`). Groq retired the Llama 3.x models on 16 Aug 2026..
The assistant answers from live products, books, services and delivery rates, plus the rules in `api/chat.js`.

## Visitor tracking
Every page view is counted with an anonymous browser ID (functions `track_view` and `heartbeat`). Admin → Overview shows people online now (members vs guests), visitors today and this week, members, guests, top pages, devices, new members and recent AI questions. It refreshes every 15 seconds.

## Ordering without card payments
`CFG.onlinePayments` in `assets/js/core.js` is `false`, so the cart sends orders on WhatsApp (number from Admin → Site settings). Set it to `true` once Paystack/Stripe keys are added.

## Order & project emails (Brevo SMTP)
Orders are placed on the site (sign-in required) and saved in Admin → Orders. Project requests from /start-project are saved in Admin → Project requests. Both also send emails.
Add these in Vercel → Settings → Environment Variables, then redeploy:
- `SMTP_USER`: Brevo SMTP login (e.g. xxxx@smtp-brevo.com)
- `SMTP_PASS`: Brevo SMTP key
- `MAIL_FROM`: verified Brevo sender email (default preciousumukoro933@gmail.com)
- `ORDER_EMAILS`: who gets new-order emails, comma separated (default preciousumukoro933@gmail.com)
- `PROJECT_EMAILS`: who gets project requests (default preciousumukoro933@gmail.com,chachaonyx@gmail.com)
Without SMTP settings, orders and requests are still saved and shown in Admin; only the emails are skipped.
