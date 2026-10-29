# Orderly upgrade — customer account phase

This phase adds a basic customer account foundation to the existing Next.js App Router project.

## Added
- `src/models/Customer.js`: customer model with a unique normalized email, bcrypt password hash field, optional phone, and saved-address schema.
- `src/lib/customer-auth.js`: signed customer JWT with a `customer` role and seven-day expiry, using the existing `JWT_SECRET` (minimum 32 characters).
- `POST /api/customer/register`: validates registration, hashes passwords with bcryptjs, and sets an HTTP-only session cookie.
- `POST /api/customer/login`: verifies the password hash and sets an HTTP-only session cookie.
- `POST /api/customer/logout`: clears the customer cookie.
- `GET /api/customer/me`: verifies the cookie and returns a safe customer profile without password hash.
- `/account`: responsive sign-in/create-account page.
- Header includes an Account link on desktop and mobile.

## Environment
The new customer endpoints use the existing `JWT_SECRET`. Set a random secret of at least 32 characters in `.env.local` and Vercel environment settings. Do not use the example value in production. The configured rate-limit service must be available because registration and login use the project's shared `checkRateLimit` utility.

## Not yet included
- Email verification and password reset
- Profile editing and saved-address CRUD
- Customer order history and cancellation policy
- Automatic association of checkout orders with the signed-in customer
- Delivery Man panel and role
- Live Meta Messenger and SSLCommerz gateway routes
- Full POS screen and customer review moderation

## Verification
The changed JavaScript files are syntax-checked with Node. A full `npm run build` must still be run in an environment where dependencies are installed and Next.js can access any required build-time assets. External Meta/payment integrations require real sandbox credentials and configuration.

## Phase 3 — Customer order history
- Added `GET /api/customer/orders`, which requires a valid customer session and returns only orders associated with that customer.
- Website order creation now associates an order with the authenticated customer when a valid customer session is present. Guest checkout remains supported.
- The `/account` page displays recent linked orders, order status, items, payment status/method, and total.
- Existing orders placed before customer account linking are not automatically matched to accounts; linking historical guest orders requires a verified phone/email claim flow and should not be inferred from names alone.
- Validation performed: JavaScript syntax checks. A full production build still needs dependency installation and environment configuration.
