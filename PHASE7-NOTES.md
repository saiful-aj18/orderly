# Phase 7: reliability fixes, stock, reviews, password reset

## New environment variables
| Name | Purpose |
|---|---|
| RESEND_API_KEY | API key from resend.com (password reset emails) |
| EMAIL_FROM | Sender on a domain verified in Resend |
| PAYMENT_FALLBACK_EMAIL | Optional email sent to SSLCOMMERZ for guest payments |

Upstash Redis (UPSTASH_REDIS_REST_URL / TOKEN) is REQUIRED: every rate-limited endpoint (register, login, orders, reset password, reviews, payments) returns an error without it.
NEXT_PUBLIC_SITE_URL must be your real public URL (used in reset links and payment callbacks).

## Database changes (automatic, no migration needed)
- Product: `trackStock` (default false), `stock` (default 0). Existing products behave exactly as before.
- Order: `paymentAttempts`, `paidAt`, `codCollectedAmount`, `codCollectedAt`, `deliveryFailureReason`, `deliveryTimestamps.failedAt`, `stockReservations`, `statusHistory[].note`.
- Order: new UNIQUE partial index on `transactionId` (ignores empty values). If index creation fails, look for two orders sharing one non-empty transactionId.
- Customer: `passwordResetTokenHash`, `passwordResetExpires`, `passwordChangedAt` (all hidden from queries by default).
- New collection: `reviews` (unique per order + product).

## New / changed API routes
| Route | Who | Purpose |
|---|---|---|
| POST /api/customer/forgot-password | public | email a reset link (same reply for every email) |
| POST /api/customer/reset-password | public + token | set a new password (token works once, 30 min) |
| POST /api/customer/change-password | customer | change password, signs out other devices |
| PATCH /api/customer/profile | customer | name, phone, up to 5 saved addresses |
| GET /api/customer/reviews | customer | my reviews |
| GET /api/reviews?productId= | public | visible reviews + average |
| POST /api/reviews | customer | review an item from my delivered order |
| GET /api/admin/reviews | admin | list/filter reviews |
| PATCH /api/admin/reviews/[id] | admin | hide / show a review |
| POST /api/orders | public | now accepts `Idempotency-Key` header and checks stock |
| PATCH /api/delivery/orders | rider | now checks the order workflow; failed delivery needs `failureReason` |

## Behaviour to know
- Stock is deducted when the order is placed (also for online-payment orders). If an online payment fails and the customer never retries, stock stays reserved until an admin cancels that order (cancel/reject gives stock back).
- A rider can pick up only when the admin has set the order to Ready. Pickup moves the order to Out for delivery; Delivered moves it to Delivered.
- Failed delivery keeps the order open: the admin can assign another rider.

## Manual test checklist (not run yet - needs a real database)
1. Register, sign out, "Forgot your password?", open the logged link (dev mode prints it in the server console), set a new password, sign in.
2. Change password in /account/settings: other browser session must be signed out.
3. Set a product to track stock = 2, order 3 -> error; order 2 -> product shows unavailable; cancel the order in admin -> stock back to 2.
4. Double click "place order": only one order appears.
5. Admin sets order Ready -> rider assigned -> Picked up -> On the way -> Delivered (COD: tick cash collected). Try the same on a cancelled order: must be refused.
6. Delivered order: customer sees "Rate your food" on /account, submits a review; second submit refused; admin hides it at /admin/reviews and the menu rating updates.
7. SSLCOMMERZ sandbox: pay, cancel, fail, then retry; send the IPN twice -> order is paid once.
