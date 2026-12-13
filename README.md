# Orderly — Restaurant Ordering & POS for Bangladesh

Orderly is a full-stack restaurant ordering system: an online storefront customers can order from, an admin dashboard to run the restaurant, and a point-of-sale (POS) for in-store orders — built for Bangladeshi restaurants, with bKash/Nagad/card payments, WhatsApp & Messenger ordering, and delivery tracking.

**Live demo:** https://orderly73.vercel.app

## What it does

### For customers

- Browse the menu with categories, search and product cards
- Bangla/English language switcher across the whole storefront
- Cart + checkout with delivery details and delivery fee
- Pay online with SSLCommerz (bKash, Nagad, cards) or cash on delivery
- Order through WhatsApp click-to-chat or Facebook Messenger
- Customer accounts — sign up, sign in, order history, password reset by email
- Leave a review on an order
- AI chat assistant on the storefront

### For the restaurant (admin)

- Dashboard with a sales overview
- POS — take in-store orders and print receipts
- Order management — view, update and track every order
- Product management — menu items, prices, stock and photos (Cloudinary)
- Payments — SSLCommerz transactions
- Customers, reviews, delivery men and delivery tracking
- Sales reports with CSV export
- Settings — restaurant name, delivery fee, WhatsApp/Messenger links
- Messenger bot — customers can place orders by chatting on the Facebook Page

## Tech stack

- Next.js 15 (App Router) + React 19 + Tailwind CSS v4
- MongoDB + Mongoose
- JWT auth for admin, customer and delivery accounts + bcrypt password hashing
- SSLCommerz, Cloudinary, Upstash Redis (rate limiting), Resend (email), Groq AI
- Deployed on Vercel

## Quick start

Requirements: Node.js 20.9+ (Node 22 LTS recommended), npm, a MongoDB Atlas account.

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, copy the environment file with:

```powershell
Copy-Item .env.example .env.local
```

Open http://localhost:3000.

Without `MONGODB_URI`, the storefront runs in demo mode with sample menu items. Persistent product and order management needs MongoDB Atlas.

## Environment variables

Edit `.env.local` (see `.env.example` for the full list):

| Variable | What it is |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `ADMIN_EMAIL` | Admin login email |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of the admin password (preferred — never store the plaintext password) |
| `JWT_SECRET` | Long random secret, at least 32 characters |
| `NEXT_PUBLIC_RESTAURANT_NAME` | Name shown on the storefront |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp number with country code, digits only (`8801...`) |
| `NEXT_PUBLIC_MESSENGER_PAGE` | Facebook Page username or ID for Messenger links |
| `NEXT_PUBLIC_CURRENCY` | Currency label shown in the UI (`৳`) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Product photo uploads |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | AI chat assistant (Groq) |
| `DELIVERY_FEE` | Delivery fee in the configured currency |
| `META_PAGE_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN` | Messenger bot webhook |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_IS_SANDBOX` | Online payments (`true` = sandbox; set `false` only with live merchant credentials) |
| `NEXT_PUBLIC_SITE_URL` | Public base URL used by payment gateway callbacks |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email (password reset) |
| `PAYMENT_FALLBACK_EMAIL` | Email sent to SSLCommerz for guest online payments |

Restart `npm run dev` after changing `.env.local`. Delivery-man accounts are created by an authenticated admin through the API — never put rider passwords in environment variables.

## Routes

**Storefront**

- `/` — storefront: menu, categories, search
- `/cart` — cart with quantity controls
- `/checkout` — customer details, delivery, payment choice
- `/payment/sslcommerz` — online payment flow
- `/account` — customer sign-in, sign-up, order history
- `/delivery` — delivery-man portal

**Admin** (sign in at `/admin/login`)

- `/admin` — dashboard
- `/admin/pos` — point of sale + receipts
- `/admin/orders` — order list and order details
- `/admin/products` — menu management
- `/admin/payments` — payment transactions
- `/admin/customers`, `/admin/delivery`, `/admin/reports`, `/admin/reviews`, `/admin/messenger`, `/admin/settings`

**API**

- `GET /api/products` — public menu; `POST /api/products` (auth), `PATCH /api/products/:id`, `DELETE /api/products/:id`
- `/api/orders` — create and manage orders
- `/api/payments/sslcommerz` — payment init, callbacks and validation
- `/api/customer` — customer auth and profile
- `/api/delivery` — delivery-man auth and deliveries
- `/api/reviews` — order reviews
- `/api/ai-chat` — AI chat assistant
- `/api/webhooks` — Messenger webhook

## Project structure

```text
src/
  app/          # App Router pages: storefront, admin, delivery, API routes
  components/   # Product cards, header/footer, AI chat widget, map, reviews
  lib/          # Auth, MongoDB, SSLCommerz, Messenger bot, rate limiting, email
  models/       # Mongoose models: Product, Order, Customer, DeliveryMan, Review
public/         # Static assets
tests/          # Tests
```

## Docs in this repo

- `SSLCOMMERZ-SETUP.md` — payment gateway setup
- `MESSENGER-SETUP.md` — Messenger bot setup
- `SECURITY-REVIEW.md` — security review notes
- `PHASE4-DELIVERY.md` … `PHASE8-NOTES.md` — build-phase delivery notes

## Before selling / deploying

- Change all example credentials and use a unique long `JWT_SECRET`.
- Store only `ADMIN_PASSWORD_HASH`, and remove the plaintext `ADMIN_PASSWORD` fallback.
- Set `SSLCOMMERZ_IS_SANDBOX` explicitly — `false` only after receiving live merchant credentials.
- Set `NEXT_PUBLIC_SITE_URL` to the production URL so payment callbacks work.
- Add your real restaurant name, menu, prices, photos, WhatsApp number, delivery areas and opening hours.
- Use images you have permission to use; preferably upload client-owned photos to Cloudinary.
- Test an order end to end on mobile and desktop, including the WhatsApp message and the payment callback.

## Build

```bash
npm run build
npm start
```

## Author

Built by [Saiful Islam](https://github.com/saiful-aj18) — MERN stack developer. Live site: https://orderly73.vercel.app
