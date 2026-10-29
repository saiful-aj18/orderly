import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import { getCustomerSession } from '@/lib/customer-guard';

export async function GET() {
  try {
    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in to view your orders.' }, { status: 401 });
    await connectDB();
    const orders = await Order.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(50).select('orderNumber customer items subtotal deliveryFee total source orderType status paymentMethod paymentStatus deliveryStatus createdAt updatedAt').lean();
    return NextResponse.json({ orders: orders.map((order) => ({ ...order, _id: String(order._id), items: order.items.map((item) => ({ ...item, _id: item._id ? String(item._id) : undefined, product: item.product ? String(item.product) : undefined })) })) });
  } catch (error) {
    console.error('Customer order history failed:', error);
    return NextResponse.json({ message: 'Could not load your order history.' }, { status: 500 });
  }
}
