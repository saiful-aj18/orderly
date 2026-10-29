import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Customer from '@/models/Customer';
import Order from '@/models/Order';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.min(100000, Number.parseInt(searchParams.get('page') || '1', 10) || 1));
    const limit = 20;
    const search = (searchParams.get('search') || '').trim().slice(0, 100);
    const status = searchParams.get('status');

    const query = {};
    if (status === 'active') query.isActive = true;
    if (status === 'disabled') query.isActive = false;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { email: { $regex: escaped, $options: 'i' } },
        { phone: { $regex: escaped, $options: 'i' } },
      ];
    }

    await connectDB();
    const [customers, total] = await Promise.all([
      Customer.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('name email phone isActive createdAt').lean(),
      Customer.countDocuments(query),
    ]);

    // Order count and spend for just this page (cancelled / rejected orders do not count).
    const stats = await Order.aggregate([
      { $match: { customerId: { $in: customers.map((c) => c._id) }, status: { $nin: ['cancelled', 'rejected'] } } },
      { $group: { _id: '$customerId', orders: { $sum: 1 }, spent: { $sum: '$total' }, lastOrderAt: { $max: '$createdAt' } } },
    ]);
    const byCustomer = new Map(stats.map((row) => [String(row._id), row]));

    return NextResponse.json({
      customers: customers.map((customer) => {
        const row = byCustomer.get(String(customer._id));
        return {
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
          phone: customer.phone || '',
          isActive: customer.isActive,
          createdAt: customer.createdAt,
          orders: row?.orders || 0,
          spent: row?.spent || 0,
          lastOrderAt: row?.lastOrderAt || null,
        };
      }),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin customers failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load customers.' }, { status: unauthorized ? 401 : 500 });
  }
}
