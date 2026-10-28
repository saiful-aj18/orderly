# Phase 6 — Admin Order Management

## Added
- Protected `GET /api/admin/orders` endpoint with pagination (`page`, `limit`), search, and filters for order status, source, and payment status.
- New `/admin/orders` page with all-order listing, search, filters, item/price/payment details, status updates, and rider assignment.
- Added Order Management to the Admin sidebar.
- Uses existing `requireAdmin`, `Order` model, order status API, and rider assignment API.

## Notes
- The API returns up to 50 orders per page and uses database-side filtering/pagination.
- Status updates follow the transition rules already enforced by `/api/admin/orders/[id]`; invalid transitions will show an error rather than silently changing status.
- Rider assignment is restricted by the existing assignment API to active riders and delivery orders.
- Payment status is displayed and filterable. This phase does not implement gateway payment/refund actions.

## Verification
- `node --check` passed for the new order API, order page, and updated AdminShell.
- Full `npm run build`, database integration tests, and live browser tests have not been run in this environment. Configure `.env` and install dependencies before testing locally.
