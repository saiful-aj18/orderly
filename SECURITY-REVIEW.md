# Security Review — Orderly (2026-11-14)

Senior-engineer review of the full codebase in this zip, plus fixes.
Reviewer: Muse (for Omuk). The original code is in `../original/`
only for comparison — this folder is the fixed version.

## What was already strong (do not regress)

These were verified by reading the code, not assumed:

- **Pricing is server-side.** `POST /api/orders`, POS and manual orders
  recompute prices from MongoDB (`src/lib/pricing.js`,
  `src/lib/order-totals.mjs`). Client-sent prices/totals are ignored.
- **SSLCommerz success is verified server-to-server.** Callback and IPN
  re-validate `val_id` with SSLCommerz, check amount vs order total,
  currency BDT, `value_a` = order id, `risk_level`, and use one
  idempotent conditional update (`src/lib/sslcommerz.js`).
- **Password reset is sound.** `crypto.randomBytes(32)`, SHA-256 hash
  stored, 30-minute expiry, single-use conditional update, generic
  response so account existence is not disclosed.
- **Messenger webhook verifies HMAC.** `X-Hub-Signature-256` over the raw
  body (`src/lib/messenger-security.mjs`), page-ID check, 1 MB cap.
- **AuthZ is enforced on every API route.** All `/api/admin/*` call
  `requireAdmin()`, delivery routes check `deliveryManId` ownership,
  customer routes scope by session `customerId`, reviews require the
  customer's own delivered order. No `dangerouslySetInnerHTML`, `eval()`
  or `$where` anywhere. No mass assignment in profile/product/settings
  routes — each builds an explicit allow-listed `updates` object.
- **Messenger Graph calls already use `appsecret_proof`.**
  (`src/lib/messenger.js` — an earlier draft of this review flagged this
  as missing; re-checking the file showed it was already present.)
- **Rate limiting fails closed** on login / orders / AI / reviews /
  payment-init (503 when Upstash is unavailable, not fail-open).

## Fixes in this version

### CRITICAL

**C1 — Unauthenticated payment-failure forgery (order sabotage) — FIXED**
`callback/route.js` and `ipn/route.js` used to call `markPaymentFailed()`
on a bare `tran_id` + `status=FAILED/CANCELLED`, with no `val_id`.
`tran_id` is predictable (`ORD<orderId><base36-time>`), so anyone could
fail/cancel any pending SSLCommerz order with a forged POST.
Fix: failed/cancelled notifications are now acknowledged and ignored.
They carry no `val_id`, so they *cannot* be verified — the order stays
`pending` and the customer can retry inside the 2-hour payment window.
`markPaymentFailed()` was deleted outright so it cannot be re-added by
accident. Only a server-side-validated success may mark an order paid.
Files: `src/lib/sslcommerz.js`, `src/app/api/payments/sslcommerz/callback/route.js`,
`src/app/api/payments/sslcommerz/ipn/route.js`

**C2 — Rate-limit bypass via spoofed `X-Forwarded-For` — MITIGATED**
`src/lib/rate-limit.js` trusted the first `X-Forwarded-For` / `X-Real-IP`
value as the bucket key. That is only safe behind a proxy that sets the
header from the TCP peer (Vercel does this; a self-hosted nginx must be
configured with `proxy_set_header X-Forwarded-For $remote_addr`).
Fix: `checkRateLimit(request, type, identifier)` now accepts an optional
per-account identifier, and admin / customer / delivery login all pass
the target email. The bucket is now `IP + SHA-256(email)`, so rotating
IPs alone cannot brute-force one account. `request.ip` (platform-set,
when available) now wins over headers. The trust assumption is
documented in the code — read it before self-hosting behind a new proxy.
Files: `src/lib/rate-limit.js`, `src/app/api/admin/login/route.js`,
`src/app/api/customer/login/route.js`, `src/app/api/delivery/login/route.js`

**C3 — Single shared admin credential, plaintext env password — PARTIALLY FIXED**
Full fix (DB-backed per-admin accounts, revocation, MFA) is a migration
and is listed under Follow-ups, not done here. What changed now:
`ADMIN_PASSWORD_HASH` (bcrypt, cost 12) is supported and preferred;
when set it wins over `ADMIN_PASSWORD`. The plaintext fallback still
works for existing deploys but now logs a warning on every login, and
the old raw-buffer comparison (which leaked password length) was
replaced with a SHA-256-digest timing-safe compare. Generate the hash
with `node -e "console.log(require('bcryptjs').hashSync('…', 12))"`.
File: `src/app/api/admin/login/route.js`, `.env.example`

### HIGH

**H1 — No security headers, no middleware / CSRF defence — FIXED**
`next.config.mjs` set only a hero `Cache-Control`. Now it sends
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy`, `Permissions-Policy` (camera/mic/geolocation off),
`Cross-Origin-Opener-Policy: same-origin` and HSTS on every route, and
the unused `avatars.githubusercontent.com` image remotePattern was
removed (every extra pattern widens the image-optimizer fetch surface).
New `src/middleware.js` (Edge-safe, `jose` only): redirects
unauthenticated visitors from *all* `/admin/*` pages to `/admin/login`
(previously only `/admin` itself checked server-side — the sub-pages are
client components with no server check), and rejects state-changing
`/api/*` calls whose `Origin` does not match this site. Webhooks and
SSLCommerz callbacks are exempt from the Origin check (they post from
Meta / the gateway and verify signatures / server-side validation
instead). No CSP header was added on purpose: Next.js App Router needs
inline scripts for RSC streaming, so a naive CSP breaks the storefront.
Add one only after testing it with `next build && next start`.
Files: `next.config.mjs`, `src/middleware.js` (new)

**H4 — AI-chat history role-spoofing — FIXED**
`getSafeHistory()` accepted client-supplied `{role:'assistant'}`
turns verbatim, letting an attacker plant fake assistant replies to
steer/jailbreak the model. It now accepts only `role:'user'` turns.
Cost: a little conversational continuity (the server keeps no
cross-request memory here). The route stays unauthenticated and
IP-rate-limited; adding a captcha / sign-in requirement is a product
decision, see Follow-ups.
File: `src/app/api/ai-chat/route.js`

**H5 — Upload trusted client MIME type only — FIXED**
`POST /api/admin/upload` checked only `file.type` (browser-supplied,
spoofable). It now verifies the file's magic bytes
(`src/lib/image-validation.mjs`: JPEG/PNG/WebP/AVIF) and rejects the
upload when the bytes do not match the claimed type. Also added a
rate limit: 20 uploads / 10 min per IP, fail-closed 503.
Files: `src/lib/image-validation.mjs` (new), `src/app/api/admin/upload/route.js`,
`src/lib/rate-limit.js`, `tests/image-validation.test.mjs` (new)

**H6 — SSLCommerz secret in URL; sandbox was the silent default — FIXED**
Validation used to `GET` the validator URL with `store_passwd` in the
query string (logged by proxies/gateway). It now `POST`s the credentials
in the form body. `SSLCOMMERZ_IS_SANDBOX` must now be explicitly
`"true"` or `"false"` — an unset value throws instead of silently
meaning sandbox in production.
File: `src/lib/sslcommerz.js`, `.env.example`

**H8 — Product image URL stored unchecked — FIXED**
`POST/PATCH /api/products` accepted any `image` string. It now rejects
`javascript:`/`data:`/`blob:` URLs, URLs with embedded credentials,
`http:` (non-localhost) URLs, and localhost / private-network hosts
(SSRF via the image optimizer). Relative paths and normal `https:` URLs
pass. `imagePublicId` is validated against `^[A-Za-z0-9/_-]+$`.
Files: `src/lib/image-validation.mjs`, `src/app/api/products/route.js`,
`src/app/api/products/[id]/route.js`

### MEDIUM

**M3 — Error-message leakage from `request.json()` — FIXED**
Product create/update called `await request.json()` without `.catch()`
and returned `error.message` with a 500. Both now parse defensively
(400 on bad JSON) and return generic messages.
Files: `src/app/api/products/route.js`, `src/app/api/products/[id]/route.js`

**M7 — Hardcoded real WhatsApp number in source — FIXED**
`src/components/Footer.js` fell back to `8801844824334` when
`NEXT_PUBLIC_WHATSAPP_NUMBER` was unset, leaking the owner's number in
the repo and the client bundle. The fallback is now empty; the
WhatsApp/call rows are hidden when the variable is unset. **If that
number was ever the real one, treat it as already public.**
File: `src/components/Footer.js`

**M10 — Reset link printed to console in dev — FIXED**
`forgot-password` logged the full reset link when `NODE_ENV !==
'production'` — one misconfigured production deploy would leak live
reset tokens into logs. The line is deleted. Test the flow with a
Resend test mailbox instead.
File: `src/app/api/customer/forgot-password/route.js`

## Deliberately NOT changed (and why)

- **`__Host-` cookie prefix / `SameSite=strict` / shorter customer session (H2).**
  `__Host-` requires `Secure` always, which breaks `http://localhost`
  development, and `SameSite=strict` breaks top-level navigation into
  checkout from WhatsApp/Messenger links. Cookies stay `httpOnly`,
  `secure` in production, `SameSite=lax`, path `/`. Revisit if the app
  ever runs HTTPS-only including dev (e.g. via a local tunnel).
- **Guest orders payable by anyone knowing the order id (H7).** The id
  is a random Mongo ObjectId (unguessable), and "paying" means sending
  the restaurant real money for someone else's food — there is no
  profitable attack here. An OTP step would break guest checkout UX.
  Accepted as low risk.
- **No email verification; register returns 409 on duplicate (M2).**
  Standard behaviour for most storefronts; verification email is a
  product feature, not a one-line fix. Noted as a follow-up.
- **Order-status lookup is phone-only (M1), idempotency keys are global
  not per-customer (M8).** Phone + order id is a reasonable check for a
  food-order status page; scoping idempotency keys per customer/phone
  and adding captcha for guest checkout are follow-ups, not done here
  to avoid breaking existing checkout clients.
- **Unbounded admin reads / deep pagination (M4), POS discount uncapped
  (M5), no delivery password-reset flow (M9).** Real, but each needs a
  product decision (dashboard aggregation, discount policy, rider
  self-service). Listed as follow-ups below.

## Follow-ups for Omuk (do these before / soon after deploy)

1. **Rotate secrets.** `JWT_SECRET` (≥32 random chars), `ADMIN_PASSWORD`
   → set `ADMIN_PASSWORD_HASH` and delete `ADMIN_PASSWORD` from the env,
   `META_APP_SECRET`, `SSLCOMMERZ_STORE_PASSWORD`. Never reuse the
   `.env.example` placeholder values — one of them (`ChangeThisPassword123!`)
   was a real-looking default.
2. **Set `SSLCOMMERZ_IS_SANDBOX` explicitly** (`true` in staging, `false`
   only with live credentials). The app now refuses to start payments
   without it.
3. **Confirm Upstash is configured** (`UPSTASH_REDIS_REST_URL` /
   `UPSTASH_REDIS_REST_TOKEN`). Without it, login, orders, AI and uploads
   fail closed with 503 — by design, but check it before launch.
4. **Set `NEXT_PUBLIC_SITE_URL` to the real production URL** (https).
   Callbacks, reset links and the middleware Origin check depend on it.
5. **Run `npm audit` and `npm run build` locally** — the sandbox used for
   this review could not reach the npm audit endpoint (registry policy),
   so dependency vulnerabilities were not checked here.
6. **Later (not in this patch):** DB-backed admin accounts + token
   revocation, email verification, dashboard aggregation instead of
   `Order.find({})`, POS discount cap + admin audit log, delivery
   password reset, captcha on guest checkout / AI chat if abuse appears.

## How to verify

```bash
npm install
cp .env.example .env.local   # then fill in real values (see Follow-ups)
node --test tests/*.mjs     # includes tests/image-validation.test.mjs (45 tests)
npm run lint
npm run build && npm start
```

Smoke-test after deploy: unauthenticated `/admin/products` redirects to
`/admin/login`; a forged SSLCommerz `FAILED` POST no longer changes an
order; an upload of a renamed `.exe` / script as `.jpg` is rejected;
`ADMIN_PASSWORD_HASH` login works and `ADMIN_PASSWORD` login warns in
the server log.
