import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { applyValidatedPayment, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

// Server-to-server notification. Safe to receive many times: applyValidatedPayment() is idempotent.
//
// SECURITY (C1): failed/cancelled notifications are NOT trusted to change
// order state. They carry no val_id, so they cannot be verified
// server-side, and tran_id is predictable — a forged FAILED IPN could
// otherwise cancel any pending order. Failed IPNs are acknowledged and
// ignored; the order stays `pending` and the customer can retry within
// the payment window. Only a validated VALID/VALIDATED notification
// (verified with SSLCommerz below) may mark an order paid.
export async function POST(request) {
  try {
    const form = await request.formData();
    const status = String(form.get('status') || '').toUpperCase();
    const valId = form.get('val_id');
    const tranId = String(form.get('tran_id') || '');

    if (['FAILED', 'CANCELLED', 'CANCEL'].includes(status)) {
      return NextResponse.json({ received: true, processed: false, ignored: 'unverifiable-failure-notification' });
    }

    if (status !== 'VALID' && status !== 'VALIDATED') {
      return NextResponse.json({ received: true, ignored: true });
    }
    if (typeof valId !== 'string' || !valId) {
      return NextResponse.json({ message: 'Missing validation ID.' }, { status: 400 });
    }

    const validation = await validateSslCommerzPayment(valId);
    if (String(validation.tran_id || '') !== tranId) {
      return NextResponse.json({ message: 'Transaction ID mismatch.' }, { status: 400 });
    }
    await connectDB();
    await applyValidatedPayment(validation);
    return NextResponse.json({ received: true, processed: true });
  } catch (error) {
    console.error('SSLCOMMERZ IPN processing failed:', error.message);
    return NextResponse.json({ message: 'Could not validate payment notification.' }, { status: 400 });
  }
}
