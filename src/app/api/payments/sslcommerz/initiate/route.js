import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import Customer from '@/models/Customer';
import { getSslCommerzConfig } from '@/lib/sslcommerz';
import { checkRateLimit } from '@/lib/rate-limit';
import { getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

const PAYMENT_WINDOW_MS = 2 * 60 * 60 * 1000; // an unpaid order can start a payment for 2 hours

export async function POST(request) {
  try {
    let limit;
    try {
      limit = await checkRateLimit(request, 'payment-init');
    } catch (error) {
      console.error('Payment rate limiter unavailable:', error.message);
      return NextResponse.json({ message: 'Online payment is temporarily unavailable.' }, { status: 503 });
    }
    if (!limit.success) {
      return NextResponse.json(
        { message: 'Too many payment attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const body = await request.json().catch(() => null);
    const orderId = body?.orderId;
    if (typeof orderId !== 'string' || !mongoose.isValidObjectId(orderId)) {
      return NextResponse.json({ message: 'A valid orderId is required.' }, { status: 400 });
    }

    const config = getSslCommerzConfig();
    await connectDB();
    const order = await Order.findById(orderId);
    if (!order) return NextResponse.json({ message: 'Order not found.' }, { status: 404 });

    if (order.paymentMethod !== 'sslcommerz') {
      return NextResponse.json({ message: 'This order was not created for online payment.' }, { status: 400 });
    }
    if (order.paymentStatus === 'paid' || ['cancelled', 'rejected'].includes(order.status)) {
      return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
    }
    if (!['pending', 'failed'].includes(order.paymentStatus)) {
      return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
    }
    if (Date.now() - new Date(order.createdAt).getTime() > PAYMENT_WINDOW_MS) {
      return NextResponse.json(
        { message: 'This order is too old to pay online. Please place a new order.' },
        { status: 409 }
      );
    }

    // An order that belongs to an account can only be paid from that account's session.
    let accountEmail = '';
    if (order.customerId) {
      const session = await getCustomerSession({ select: '_id' });
      if (!session || String(session._id) !== String(order.customerId)) {
        return NextResponse.json({ message: 'Please sign in to pay for this order.' }, { status: 403 });
      }
      const account = await Customer.findById(order.customerId).select('email').lean();
      accountEmail = account?.email || '';
    }

    // First attempt keeps the transaction reference; a retry after a failure gets a fresh one.
    const needsNewReference = !order.transactionId || order.paymentStatus === 'failed';
    let transactionId = order.transactionId;

    if (needsNewReference) {
      transactionId = `ORD${String(order._id)}${Date.now().toString(36)}`.slice(0, 45);
      const now = new Date();
      const updated = await Order.updateOne(
        { _id: order._id, paymentStatus: { $in: ['pending', 'failed'] } },
        {
          $set: { transactionId, paymentStatus: 'pending' },
          ...(order.transactionId ? { $addToSet: { paymentAttempts: order.transactionId } } : {}),
          $push: { statusHistory: { status: 'payment_initiated', changedAt: now, changedBy: 'customer' } },
        }
      );
      if (updated.modifiedCount !== 1) {
        return NextResponse.json({ message: 'This order cannot start a payment.' }, { status: 409 });
      }
    }

    const payload = new URLSearchParams({
      store_id: config.storeId,
      store_passwd: config.storePassword,
      total_amount: Number(order.total).toFixed(2),
      currency: 'BDT',
      tran_id: transactionId,
      success_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=success`,
      fail_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=failed`,
      cancel_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=cancelled`,
      ipn_url: `${config.siteUrl}/api/payments/sslcommerz/ipn`,
      shipping_method: order.orderType === 'delivery' ? 'Courier' : 'NO',
      product_name: order.items.map((item) => item.name).join(', ').slice(0, 250) || 'Restaurant order',
      product_category: 'Food',
      product_profile: 'general',
      cus_name: order.customer.name,
      cus_email: accountEmail || process.env.PAYMENT_FALLBACK_EMAIL?.trim() || 'noreply@orderly.local',
      cus_add1: order.customer.address,
      cus_city: 'Chattogram',
      cus_postcode: '4000',
      cus_country: 'Bangladesh',
      cus_phone: order.customer.phone,
      value_a: String(order._id),
    });

    const response = await fetch(config.gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload,
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 'SUCCESS' || typeof result?.GatewayPageURL !== 'string' || !result.GatewayPageURL.startsWith('https://')) {
      console.error('SSLCOMMERZ session initiation failed:', result?.failedreason || response.status);
      return NextResponse.json({ message: 'Could not start online payment. Please try again or choose Cash on Delivery.' }, { status: 502 });
    }

    return NextResponse.json({ success: true, gatewayPageURL: result.GatewayPageURL });
  } catch (error) {
    console.error('SSLCOMMERZ initiation error:', error.message);
    return NextResponse.json({ message: 'Online payment is not configured or is temporarily unavailable.' }, { status: 503 });
  }
}
