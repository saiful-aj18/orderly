# SSLCOMMERZ setup for Orderly

## Credentials

Set these in `.env.local` for local development and in Vercel Project Settings → Environment Variables for deployment:

```env
SSLCOMMERZ_STORE_ID=your_store_id
SSLCOMMERZ_STORE_PASSWORD=your_store_password
SSLCOMMERZ_IS_SANDBOX=true
NEXT_PUBLIC_SITE_URL=https://your-deployed-domain.example
```

Use sandbox credentials with `SSLCOMMERZ_IS_SANDBOX=true`. Use the live merchant credentials and set it to `false` only after the merchant account is approved for production. Do not prefix the store password with `NEXT_PUBLIC_`, commit it, or paste it into source code.

## Payment flow

1. Checkout lets the customer select Cash on Delivery or SSLCOMMERZ online payment.
2. The server creates the order and calculates item prices and total from MongoDB.
3. `/api/payments/sslcommerz/initiate` creates a gateway session using the order total and a server-created transaction reference.
4. `/api/payments/sslcommerz/callback` and `/api/payments/sslcommerz/ipn` validate the transaction with the selected SSLCOMMERZ validation API before changing payment status.
5. Amount, BDT currency and transaction ID are compared with the stored order. Repeated notifications do not mark an already-paid order again.

## IPN configuration

In the SSLCOMMERZ merchant panel, configure the IPN listener URL to:

`https://YOUR_PUBLIC_DOMAIN/api/payments/sslcommerz/ipn`

The URL must be publicly reachable over HTTPS. `localhost` will not work for gateway callbacks; use a deployed preview/staging URL or an HTTPS tunnel for local testing.

## Before going live

- Keep `SSLCOMMERZ_IS_SANDBOX=true` while testing.
- Test success, failure, cancellation, wrong amount, repeated IPN and network interruption.
- Confirm the merchant account is approved and the live Store ID/password were issued by SSLCOMMERZ.
- Configure `NEXT_PUBLIC_SITE_URL` to the exact production origin, deploy, then configure the IPN URL.
- Never mark an order paid based only on the browser redirect. This implementation calls the SSLCOMMERZ validation API.

## Security note

If credentials have been pasted into a public chat, ticket, repository, or screenshot, rotate/reset them with SSLCOMMERZ before using them for live payments. The values shared in a conversation are not embedded in this source code.
