import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const METHODS = ['cod', 'cash', 'sslcommerz', 'card', 'mobile_banking', 'other'];

export async function GET(request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.min(100000, Number.parseInt(searchParams.get('page') || '1', 10) || 1));
    const limit = 20;
    const status = searchParams.get('status') || '';
    const method = searchParams.get('method') || '';
    const search = (searchParams.get('search') || '').trim().slice(0, 100);

    const query = {};
    if (STATUSES.includes(status)) query.paymentStatus = status;
    if (METHODS.includes(method)) query.paymentMethod = method;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { orderNumber: { $regex: escaped, $options: 'i' } },
        { transactionId: { $regex: escaped, $options: 'i' } },
        { 'customer.name': { $regex: escaped, $options: 'i' } },
        { 'customer.phone': { $regex: escaped, $options: 'i' } },
      ];
    }

    await connectDB();
    const [orders, total, byStatus, byMethod] = await Promise.all([
      Order.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select('orderNumber customer.name customer.phone total source status paymentMethod paymentStatus transactionId paidAt codCollectedAmount createdAt statusHistory')
        .lean(),
      Order.countDocuments(query),
      // Summary over ALL orders, regardless of the table filters.
      Order.aggregate([{ $group: { _id: '$paymentStatus', count: { $sum: 1 }, amount: { $sum: '$total' } } }]),
      Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: '$paymentMethod', count: { $sum: 1 }, amount: { $sum: '$total' } } }]),
    ]);

    const summary = Object.fromEntries(STATUSES.map((s) => [s, { count: 0, amount: 0 }]));
    for (const row of byStatus) if (summary[row._id]) summary[row._id] = { count: row.count, amount: row.amount };

    return NextResponse.json({
      summary,
      paidByMethod: byMethod.map((row) => ({ method: row._id, count: row.count, amount: row.amount })),
      payments: orders.map((order) => ({
        id: String(order._id),
        orderNumber: order.orderNumber,
        customerName: order.customer?.name || '',
        customerPhone: order.customer?.phone || '',
        total: order.total,
        source: order.source,
        orderStatus: order.status,
        method: order.paymentMethod,
        status: order.paymentStatus,
        transactionId: order.transactionId || '',
        paidAt: order.paidAt || null,
        createdAt: order.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin payments failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load payments.' }, { status: unauthorized ? 401 : 500 });
  }
}
