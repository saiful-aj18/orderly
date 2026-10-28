import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const validStatuses = ['pending','confirmed','preparing','ready','out_for_delivery','delivered','completed','cancelled','rejected'];
const validSources = ['website','facebook','pos','phone','whatsapp'];
const validPayments = ['pending','paid','failed','refunded'];

export async function GET(request) {
  try {
    await requireAdmin();
    await connectDB();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.min(100000, Number.parseInt(searchParams.get('page') || '1', 10) || 1));
    const limit = Math.max(1, Math.min(50, Number.parseInt(searchParams.get('limit') || '20', 10) || 20));
    const search = (searchParams.get('search') || '').trim().slice(0, 100);
    const status = searchParams.get('status') || '';
    const source = searchParams.get('source') || '';
    const paymentStatus = searchParams.get('paymentStatus') || '';
    const query = {};
    if (validStatuses.includes(status)) query.status = status;
    if (validSources.includes(source)) query.source = source;
    if (validPayments.includes(paymentStatus)) query.paymentStatus = paymentStatus;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { orderNumber: { $regex: escaped, $options: 'i' } },
        { 'customer.name': { $regex: escaped, $options: 'i' } },
        { 'customer.phone': { $regex: escaped, $options: 'i' } },
      ];
    }
    const [orders, total] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate('deliveryManId', 'name email phone')
        .select('orderNumber customer items subtotal discount deliveryFee total source orderType status paymentMethod paymentStatus transactionId deliveryManId deliveryStatus createdAt updatedAt statusHistory')
        .lean(),
      Order.countDocuments(query),
    ]);
    return NextResponse.json({ success: true, orders: orders.map((order) => ({
      ...order,
      _id: String(order._id),
      customerId: order.customerId ? String(order.customerId) : null,
      deliveryManId: order.deliveryManId ? { ...order.deliveryManId, _id: String(order.deliveryManId._id) } : null,
      items: (order.items || []).map((item) => ({ ...item, product: item.product ? String(item.product) : null })),
    })), pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load orders.' }, { status: unauthorized ? 401 : 500 });
  }
}
