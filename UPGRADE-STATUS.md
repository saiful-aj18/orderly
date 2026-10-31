# Orderly upgrade status

Incremental upgrade of the supplied Orderly project (Next.js App Router, JavaScript/JSX, Tailwind, MongoDB/Mongoose). Nothing was rewritten from scratch.

## Done and reviewed in code (see PHASE7-NOTES.md for test status)

- Customer accounts: register, login, logout, order history, profile, saved addresses, change password, forgot/reset password (email via Resend).
- Sessions are invalidated after a password change/reset.
- Orders: server-side prices, unique order numbers, idempotent checkout (double click / retry returns the same order).
- Stock control: per-product tracking, atomic deduction (no overselling), stock restored on cancel/reject.
- Reviews & ratings: verified-purchase only, one per product per order, admin hide/show, rating shown on menu cards.
- Delivery Man panel with order-workflow checks, failed-delivery reason, COD amount/time recorded.
- SSLCOMMERZ: server-side validation, amount/currency/order checks, atomic idempotent "paid", failed/cancelled handling, retry with a fresh transaction reference.
- Admin: orders (filters, status workflow, rider assignment, order details page), products (incl. stock), delivery men, reviews.
- Counter POS (/admin/pos): dine-in / takeaway / delivery, cash change, discount, server-side totals, cashier recorded, printable receipt. Orders are saved with source `pos`.
- Facebook Messenger ordering bot: signed webhook, duplicate-safe, conversation flow, order created only after CONFIRM, admin Messenger page, manual order entry with source Facebook. See MESSENGER-SETUP.md. NOT yet tested against real Meta servers.
- Admin customers (search, order count, spend, disable/enable), payments overview (mark paid, record refund), sales reports (source, payment method, order type, daily, best sellers, CSV export), settings (restaurant details, delivery fee, free-delivery rule, minimum order, pause online ordering, receipt footer, policy).

- Admin category management (categories are still plain text on each product).
- Separate cashier logins (the POS uses the admin sign-in; the cashier is the admin email).
- Refund workflow, order tracking page, customer cancellation rules, admin accounts stored in the database.
- Database-level and SSLCOMMERZ sandbox tests. Only the pure logic (totals, report dates, CSV, settings validation) has automated tests (`npm test`).

Do not describe the unfinished items as complete. Keep secrets in hosting environment variables, never in Git.
