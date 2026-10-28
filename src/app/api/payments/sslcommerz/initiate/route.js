import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import { getSslCommerzConfig } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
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

    // Reuse the same transaction reference for retries to avoid duplicate payment sessions.
    if (!order.transactionId) {
      order.transactionId = `ORD${String(order._id)}${Date.now().toString(36)}`.slice(0, 45);
      await order.save();
    }

    const payload = new URLSearchParams({
      store_id: config.storeId,
      store_passwd: config.storePassword,
      total_amount: Number(order.total).toFixed(2),
      currency: 'BDT',
      tran_id: order.transactionId,
      success_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=success`,
      fail_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=failed`,
      cancel_url: `${config.siteUrl}/api/payments/sslcommerz/callback?result=cancelled`,
      ipn_url: `${config.siteUrl}/api/payments/sslcommerz/ipn`,
      shipping_method: order.orderType === 'delivery' ? 'Courier' : 'NO',
      product_name: order.items.map((item) => item.name).join(', ').slice(0, 250) || 'Restaurant order',
      product_category: 'Food',
      product_profile: 'general',
      cus_name: order.customer.name,
      cus_email: 'customer@orderly.local',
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
