import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import { applyValidatedPayment, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const result = String(searchParams.get('status') || searchParams.get('result') || '').toUpperCase();
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || origin;
  if (['VALID', 'VALIDATED', 'SUCCESS'].includes(result) && searchParams.get('val_id')) {
    try {
      const validation = await validateSslCommerzPayment(String(searchParams.get('val_id')));
      if (String(validation.tran_id || '') !== String(searchParams.get('tran_id') || '')) throw new Error('Transaction ID mismatch.');
      await connectDB();
      await applyValidatedPayment(validation);
      return NextResponse.redirect(new URL('/payment/sslcommerz/success', base));
    } catch (error) {
      console.error('SSLCOMMERZ GET callback validation failed:', error.message);
    }
  }
  const target = result === 'CANCEL' || result === 'CANCELLED' ? '/payment/sslcommerz/cancelled' : '/payment/sslcommerz/failed';
  return NextResponse.redirect(new URL(target, base));
}

export async function POST(request) {
  try {
    const form = await request.formData();
    const valId = form.get('val_id');
    const tranId = form.get('tran_id');
    const configOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
    if (typeof tranId !== 'string' || !tranId) return NextResponse.redirect(new URL('/payment/sslcommerz/failed', configOrigin || new URL(request.url).origin));

    // A redirect is not proof of payment: verify directly with SSLCOMMERZ.
    if (form.get('status') !== 'VALID' && form.get('status') !== 'VALIDATED' && typeof valId !== 'string') {
      return NextResponse.redirect(new URL('/payment/sslcommerz/failed', configOrigin || new URL(request.url).origin));
    }
    const validation = await validateSslCommerzPayment(String(valId || ''));
    if (String(validation.tran_id) !== tranId) throw new Error('Transaction ID mismatch.');
    await connectDB();
    await applyValidatedPayment(validation);
    return NextResponse.redirect(new URL('/payment/sslcommerz/success', configOrigin || new URL(request.url).origin));
  } catch (error) {
    console.error('SSLCOMMERZ callback validation failed:', error.message);
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || new URL(request.url).origin;
    return NextResponse.redirect(new URL('/payment/sslcommerz/failed', origin));
  }
}
