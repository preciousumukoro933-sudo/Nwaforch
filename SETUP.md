# ShopwithOnyx — setup notes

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

## 5. Placeholders to replace (all editable in /admin)
- Hair products 1–6 (names, photos, prices, stock) — marked "Placeholder"
- Delivery rates (₦3,000 / ₦6,000 / £4.99 / £9.99) — placeholder amounts
- Consultation service, pricing and weekly hours (Mon–Fri 10:00–16:00 UK time)
- Banking with God Amazon link, book cover photos
- Contact details and announcement bar (Site settings)
