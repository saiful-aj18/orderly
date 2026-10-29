# Phase 8: POS + admin customers, payments, reports, settings

## Automated tests
`npm test` runs 20 tests (Node's built-in runner, no new dependency) for the pure logic:
order totals / delivery fee / discount / cash change, report date ranges (Bangladesh time), CSV injection protection, settings validation.
These do not need a database. Database flows are NOT covered by automated tests (see the manual checklist).

## New pages (admin sign-in required)
| Page | Purpose |
|---|---|
| /admin/pos | counter ordering |
| /admin/pos/receipt/[id] | printable receipt (add `?print=1` to open the print dialog) |
| /admin/orders/[id] | full order details and history (order numbers in the list link here) |
| /admin/customers | customer accounts |
| /admin/payments | payment overview and actions |
| /admin/reports | sales reports + CSV |
| /admin/settings | restaurant settings |

## New API routes (all admin only)
| Route | Purpose |
|---|---|
| POST /api/admin/pos/orders | create a counter order (server calculates everything; supports `Idempotency-Key`) |
| GET /api/admin/orders/[id] | one order in full |
| GET /api/admin/customers, PATCH /api/admin/customers/[id] | list / disable / enable |
| GET /api/admin/payments, PATCH /api/admin/payments/[id] | list / `mark_paid` / `refund` |
| GET /api/admin/reports?from=&to= | report data (YYYY-MM-DD, max 366 days) |
| GET, PATCH /api/admin/settings | settings |

## Database changes (automatic)
- New collection `settings` (one document, key `main`). Until you save the Settings page, the old `DELIVERY_FEE` variable and `NEXT_PUBLIC_RESTAURANT_NAME` are still used.
- Order: `cashier`, `tableNumber`, `amountTendered`, `changeDue`.

## Behaviour to know
- POS orders start as **Confirmed**, are marked **paid** at once (except "Pay on delivery"), and can go Ready -> Completed (a new allowed step for counter orders).
- The discount on the POS is a flat taka amount typed by the cashier; it is saved on the order. There is no discount limit per cashier role yet.
- "Mark paid" works only for non-online methods. SSLCOMMERZ payments become paid only through gateway validation. "Record refund" only records it in Orderly: refund the money in the SSLCOMMERZ merchant panel (or by cash/bKash) yourself.
- Settings now drive the website and manual orders: delivery fee, free-delivery threshold, minimum order, and pausing online orders. The checkout page does not display the fee before the order is placed (the server adds it).
- Reports: Sales = all orders except cancelled / rejected. Collected = paid orders. Days use Bangladesh time.

## Manual test checklist (needs a real database; NOT run)
1. Settings: set delivery fee 60, free delivery above 1000, minimum 200; place website orders below/above these.
2. Settings: untick "Accept online orders": website checkout must refuse, POS must still work.
3. POS: dine-in cash order with cash received > total shows correct change; receipt prints; order appears in /admin/orders with source POS and in reports.
4. POS: double-click "Place order": only one order.
5. POS: product with tracked stock 1: order 2 -> refused.
6. Payments: mark a cash/phone order paid; record a refund on a paid order; SSLCOMMERZ order has no "Mark paid" button.
7. Customers: disable an account -> that customer is signed out and cannot sign in.
8. Reports: totals equal the order list for the same dates; export CSV opens in Excel.
