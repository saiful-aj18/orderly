# Phase 4 — Delivery Man Panel

## Added
- `DeliveryMan` MongoDB model with unique email, bcrypt password hash, active flag.
- Separate delivery JWT cookie (`orderly_delivery`) and server-side role verification.
- Delivery login/logout/me APIs.
- Delivery order list is scoped to the signed-in rider's assigned order IDs.
- Rider status transitions: assigned → picked_up → on_the_way → delivered, with failed-delivery support.
- Admin-only API to create/list riders: `POST/GET /api/admin/delivery-men`.
- Admin-only order assignment API: `PATCH /api/admin/orders/:id/assign` with `{ "deliveryManId": "<id>" }`; pass `null` to unassign.
- Rider interface at `/delivery` and COD collection checkbox.

## Create a rider
Sign in to Admin first, then send an authenticated request:

```bash
curl -X POST http://localhost:3000/api/admin/delivery-men \
  -H "Content-Type: application/json" \
  -b "<admin-cookie-jar>" \
  -d '{"name":"Rider One","email":"rider@example.com","phone":"+8801XXXXXXXXX","password":"Use-A-Strong-Unique-Password"}'
```

The browser's admin session cookie must be included. Do not expose rider passwords in client code or commit them.

## Assign an order
Use the admin session to `PATCH /api/admin/orders/<order-id>/assign` with JSON `{ "deliveryManId": "<rider-id>" }`. Only active riders can be assigned; only delivery-type orders are assignable.

## Limitations to test before production
- No full admin UI for creating riders/assigning them yet; the protected APIs are provided.
- COD is marked paid only when the rider checks collection at delivery; supervisors should reconcile cash separately.
- Production build and live database tests require installed dependencies and valid environment variables; they have not been claimed as passed in this phase.
