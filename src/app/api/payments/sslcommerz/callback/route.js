import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { applyValidatedPayment, validateSslCommerzPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

function siteBase(request) {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || new URL(request.url).origin;
}

// 303 turns the gateway's POST into a GET on our result page (a plain 307 would re-POST to a page).
function redirectTo(request, path) {
  return NextResponse.redirect(new URL(path, siteBase(request)), 303);
}

/**
 * One handler for both the gateway's POST and a browser GET.
 * A redirect alone is never proof of payment: success is always re-verified
 * with SSLCOMMERZ's validation API before any order is marked paid.
 */
async function handle(request, { result, status, tranId, valId }) {
  const outcome = String(result || '').toLowerCase();
  const gatewayStatus = String(status || '').toUpperCase();

  const looksSuccessful = outcome === 'success' || ['VALID', 'VALIDATED'].includes(gatewayStatus);

  if (looksSuccessful && valId) {
    try {
      const validation = await validateSslCommerzPayment(String(valId));
      if (!tranId || String(validation.tran_id || '') !== String(tranId)) {
        throw new Error('Transaction ID mismatch.');
      }
      await connectDB();
      await applyValidatedPayment(validation);
      return redirectTo(request, '/payment/sslcommerz/success');
    } catch (error) {
      console.error('SSLCOMMERZ callback validation failed:', error.message);
      return redirectTo(request, '/payment/sslcommerz/failed');
    }
  }

  const cancelled = outcome === 'cancelled' || ['CANCELLED', 'CANCEL'].includes(gatewayStatus);

  // SECURITY (C1): do NOT mark the order failed here. A failed/cancelled
  // callback carries no val_id, so it cannot be verified server-side, and
  // tran_id is predictable — anyone could forge this request and cancel
  // other people's pending orders. The order stays `pending` and the
  // customer can retry; only a validated success (above) changes state.
  return redirectTo(request, cancelled ? '/payment/sslcommerz/cancelled' : '/payment/sslcommerz/failed');
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  return handle(request, {
    result: searchParams.get('result'),
    status: searchParams.get('status'),
    tranId: searchParams.get('tran_id'),
    valId: searchParams.get('val_id'),
  });
}

export async function POST(request) {
  const { searchParams } = new URL(request.url);
  let form = null;
  try {
    form = await request.formData();
  } catch {
    form = null;
  }

  const field = (name) => {
    const value = form?.get(name);
    return typeof value === 'string' ? value : null;
  };

  return handle(request, {
    result: searchParams.get('result'),
    status: field('status'),
    tranId: field('tran_id'),
    valId: field('val_id'),
  });
}
