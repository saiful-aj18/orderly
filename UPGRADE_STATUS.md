# Orderly upgrade status (2026-10-28)

This is an incremental upgrade of the supplied Orderly project, not a rewrite. Existing Next.js App Router, JavaScript/JSX, Tailwind, product APIs, storefront, cart, checkout, language switching, GSAP, Cloudinary, and AI chat files were retained.

## Implemented in this pass

- Expanded the existing Order schema compatibly with unique order numbers, customer reference, subtotal/discount/delivery fee, source, order type, payment method/status, transaction reference, delivery assignment/status/timestamps, idempotency key, and status history.
- Existing public checkout still computes product prices from MongoDB and now saves source `website`, order type, payment method, payment status, subtotal, delivery fee, and generated order number. Delivery fee comes from server-only `DELIVERY_FEE` and defaults to zero.
- Added an admin-protected manual order endpoint at `POST /api/admin/orders/manual` for `facebook`, `pos`, `phone`, and `whatsapp` sources. It validates products and computes prices on the server.
- Expanded admin order status values and added transition validation/history to `PATCH /api/admin/orders/[id]`.
- Admin login password comparison now uses constant-time comparison for equal-length values.
- Added placeholder-only environment variable names for future Meta Messenger and SSLCommerz configuration.

## Not yet implemented / not production verified

- Customer registration/login/profile/password reset and customer order history.
- Dedicated Delivery Man accounts, rider-only authorization, and delivery dashboard.
- Full Meta Messenger webhook, signature validation, conversational bot, and duplicate-event handling. Meta credentials/permissions are required.
- SSLCommerz payment initiation, server-side validation callbacks, refunds, and idempotency. Gateway credentials and sandbox tests are required.
- Customer review creation/eligibility/moderation.
- Full browser POS screen/receipt printing and complete reports UI. The protected manual-order API is a foundation, not a finished POS screen.
- Full automated integration tests and end-to-end testing.

Do not describe the unfinished integrations above as complete. Configure secrets in hosting environment variables; never commit real `.env` values.
