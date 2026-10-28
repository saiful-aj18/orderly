import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import Customer from '@/models/Customer';
import { verifyCustomerToken } from '@/lib/customer-auth';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const payload = await verifyCustomerToken(cookieStore.get('orderly_customer')?.value);
    if (!payload) return NextResponse.json({ message: 'Please sign in to view your orders.' }, { status: 401 });
    await connectDB();
    const customerExists = await Customer.exists({ _id: payload.sub, isActive: true });
    if (!customerExists) return NextResponse.json({ message: 'Customer account not found.' }, { status: 401 });
    const orders = await Order.find({ customerId: payload.sub }).sort({ createdAt: -1 }).limit(50).select('orderNumber customer items subtotal deliveryFee total source orderType status paymentMethod paymentStatus deliveryStatus createdAt updatedAt').lean();
    return NextResponse.json({ orders: orders.map((order) => ({ ...order, _id: String(order._id), items: order.items.map((item) => ({ ...item, _id: item._id ? String(item._id) : undefined, product: item.product ? String(item.product) : undefined })) })) });
  } catch (error) {
    console.error('Customer order history failed:', error);
    return NextResponse.json({ message: 'Could not load your order history.' }, { status: 500 });
  }
}
