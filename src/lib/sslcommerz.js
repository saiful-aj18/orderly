import Order from '@/models/Order';

export function getSslCommerzConfig() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  // SECURITY (H6): sandbox mode must be explicit. The old default
  // (`!== 'false'`) silently used the sandbox gateway whenever the variable
  // was unset — including in production, where real payments would then
  // never actually settle. Set SSLCOMMERZ_IS_SANDBOX=true for testing,
  // false only with live merchant credentials.
  const sandboxRaw = process.env.SSLCOMMERZ_IS_SANDBOX?.trim();
  if (sandboxRaw !== 'true' && sandboxRaw !== 'false') {
    throw new Error('SSLCOMMERZ_IS_SANDBOX must be explicitly set to "true" or "false".');
  }
  const isSandbox = sandboxRaw === 'true';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, '');

  if (!storeId || !storePassword) {
    throw new Error('SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be configured.');
  }
  if (!siteUrl || !/^https?:\/\//i.test(siteUrl)) {
    throw new Error('NEXT_PUBLIC_SITE_URL must be configured to your public website URL.');
  }

  return {
    storeId,
    storePassword,
    isSandbox,
    siteUrl,
    gatewayUrl: isSandbox
      ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php',
    validationUrl: isSandbox
      ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php',
  };
}

export async function validateSslCommerzPayment(valId) {
  const config = getSslCommerzConfig();
  if (typeof valId !== 'string' || !valId.trim() || valId.length > 100) {
    throw new Error('Missing or invalid SSLCOMMERZ validation ID.');
  }

  // SECURITY (H6): credentials go in the POST body, never in the URL.
  // A GET query string is logged by proxies, the gateway and server logs;
  // the store password must not appear there.
  const body = new URLSearchParams({
    val_id: valId,
    store_id: config.storeId,
    store_passwd: config.storePassword,
    format: 'json',
  });

  const response = await fetch(config.validationUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('SSLCOMMERZ validation service returned an error.');
  const result = await response.json();
  if (!['VALID', 'VALIDATED'].includes(String(result.status || '').toUpperCase())) {
    throw new Error('SSLCOMMERZ did not validate this payment.');
  }
  if (String(result.currency_type || '').toUpperCase() !== 'BDT') {
    throw new Error('Unexpected payment currency.');
  }
  return result;
}

// An order can have several gateway sessions (a retry after a failed attempt gets a new transaction ID).
function byTransaction(transactionId) {
  return { $or: [{ transactionId }, { paymentAttempts: transactionId }] };
}

/**
 * Marks a gateway-verified payment as paid.
 *
 * Idempotent and race-safe: the "paid" write is ONE conditional update
 * (only from pending/failed), so repeated or simultaneous callback + IPN
 * deliveries change the order exactly once.
 */
export async function applyValidatedPayment(result) {
  const transactionId = String(result.tran_id || '');
  if (!transactionId || transactionId.length > 200) throw new Error('Invalid transaction reference.');

  const order = await Order.findOne(byTransaction(transactionId))
    .select('total paymentMethod paymentStatus status transactionId')
    .lean();
  if (!order) throw new Error('No Orderly order matches this transaction.');
  if (order.paymentMethod !== 'sslcommerz') throw new Error('This order was not created for online payment.');

  // The gateway echoes value_a (we sent the order id) - it must point at the same order.
  if (result.value_a && String(result.value_a) !== String(order._id)) {
    throw new Error('Order reference does not match this transaction.');
  }

  const paidAmount = Number(result.amount);
  if (!Number.isFinite(paidAmount) || Math.abs(paidAmount - Number(order.total)) > 0.01) {
    throw new Error('Payment amount does not match the order total.');
  }
  if (String(result.currency_type || '').toUpperCase() !== 'BDT') {
    throw new Error('Payment currency does not match the order currency.');
  }
  // SSLCOMMERZ marks suspicious payments with risk_level 1: keep these for manual review.
  if (String(result.risk_level ?? '0') === '1') {
    throw new Error('Payment was flagged as risky and needs manual review.');
  }

  if (order.paymentStatus === 'paid') return order; // already processed

  const now = new Date();
  const claimed = await Order.updateOne(
    { _id: order._id, paymentStatus: { $in: ['pending', 'failed'] } },
    {
      $set: { paymentStatus: 'paid', paidAt: now },
      $push: {
        statusHistory: {
          status: 'payment_paid',
          changedAt: now,
          changedBy: 'sslcommerz',
          note: `Validated payment ${String(result.bank_tran_id || result.val_id || '').slice(0, 80)}`,
        },
      },
    }
  );

  // Only the delivery that actually flipped the payment moves the order forward.
  if (claimed.modifiedCount === 1) {
    await Order.updateOne(
      { _id: order._id, status: 'pending' },
      {
        $set: { status: 'confirmed' },
        $push: { statusHistory: { status: 'confirmed', changedAt: now, changedBy: 'sslcommerz' } },
      }
    );
  }

  return order;
}

// NOTE (C1): there used to be a `markPaymentFailed()` here, called from
// the callback and IPN routes on a bare `tran_id` + `status=FAILED`.
// That was an unauthenticated order-sabotage hole: `tran_id` is predictable
// (`ORD<orderId><base36-time>`), so anyone could fail/cancel any pending
// SSLCommerz order with a forged POST, no val_id needed.
// Failed/cancelled gateway notifications carry no val_id, so they cannot
// be server-side verified at all. They are therefore NOT trusted to change
// order state anymore: the order simply stays `pending` (the customer can
// retry within the 2-hour payment window in initiate/route.js, and an
// unpaid order never becomes `confirmed`). Only a `validateSslCommerzPayment`
// success — verified server-to-server — may mark an order paid.
// The function was deleted outright so it cannot be re-introduced by
// accident; do not add an unauthenticated failed-state write back.
