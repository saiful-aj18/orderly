import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { applyValidatedPayment, markPaymentFailed, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

// Server-to-server notification. Safe to receive many times: applyValidatedPayment() is idempotent.
export async function POST(request) {
  try {
    const form = await request.formData();
    const status = String(form.get('status') || '').toUpperCase();
    const valId = form.get('val_id');
    const tranId = String(form.get('tran_id') || '');

    if (['FAILED', 'CANCELLED', 'CANCEL'].includes(status)) {
      await connectDB();
      await markPaymentFailed(tranId, status === 'FAILED' ? 'failed' : 'cancelled');
      return NextResponse.json({ received: true, processed: false });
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
