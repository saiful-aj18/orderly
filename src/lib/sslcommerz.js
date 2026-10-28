import Order from '@/models/Order';

export function getSslCommerzConfig() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID?.trim();
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
  const isSandbox = process.env.SSLCOMMERZ_IS_SANDBOX !== 'false';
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

  const url = new URL(config.validationUrl);
  url.searchParams.set('val_id', valId);
  url.searchParams.set('store_id', config.storeId);
  url.searchParams.set('store_passwd', config.storePassword);
  url.searchParams.set('format', 'json');

  const response = await fetch(url, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(15000) });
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

export async function applyValidatedPayment(result) {
  const transactionId = String(result.tran_id || '');
  if (!transactionId || transactionId.length > 200) throw new Error('Invalid transaction reference.');

  const order = await Order.findOne({ transactionId });
  if (!order) throw new Error('No Orderly order matches this transaction.');
  const paidAmount = Number(result.amount);
  if (!Number.isFinite(paidAmount) || Math.abs(paidAmount - Number(order.total)) > 0.01) {
    throw new Error('Payment amount does not match the order total.');
  }
  if (String(result.currency_type || '').toUpperCase() !== 'BDT') {
    throw new Error('Payment currency does not match the order currency.');
  }

  // Idempotent: repeated callback/IPN deliveries do not reprocess a paid order.
  if (order.paymentStatus !== 'paid') {
    order.paymentStatus = 'paid';
    order.status = order.status === 'pending' ? 'confirmed' : order.status;
    order.statusHistory.push({ status: order.status, changedAt: new Date(), changedBy: 'sslcommerz' });
    await order.save();
  }
  return order;
}
