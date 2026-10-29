import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';
import { parseReportRange } from '@/lib/report-range.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Sales = every order except cancelled / rejected. "Collected" = money actually paid.
export async function GET(request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const range = parseReportRange({ from: searchParams.get('from') || undefined, to: searchParams.get('to') || undefined });
    if (!range.ok) return NextResponse.json({ message: range.message }, { status: 400 });

    const inRange = { createdAt: { $gte: range.from, $lt: range.to } };
    const counted = { ...inRange, status: { $nin: ['cancelled', 'rejected'] } };

    await connectDB();
    const [sales, statusRows, topProducts] = await Promise.all([
      Order.aggregate([
        { $match: counted },
        {
          $facet: {
            totals: [{
              $group: {
                _id: null,
                orders: { $sum: 1 },
                sales: { $sum: '$total' },
                discounts: { $sum: '$discount' },
                deliveryFees: { $sum: '$deliveryFee' },
                collected: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
              },
            }],
            bySource: [{ $group: { _id: '$source', orders: { $sum: 1 }, sales: { $sum: '$total' } } }, { $sort: { sales: -1 } }],
            byPayment: [{ $group: { _id: '$paymentMethod', orders: { $sum: 1 }, sales: { $sum: '$total' } } }, { $sort: { sales: -1 } }],
            byType: [{ $group: { _id: '$orderType', orders: { $sum: 1 }, sales: { $sum: '$total' } } }, { $sort: { sales: -1 } }],
            daily: [
              { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } }, orders: { $sum: 1 }, sales: { $sum: '$total' } } },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),
      Order.aggregate([{ $match: inRange }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: counted },
        { $unwind: '$items' },
        { $group: { _id: { id: '$items.product', name: '$items.name' }, quantity: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
        { $sort: { quantity: -1, revenue: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const facet = sales[0] || {};
    const totals = facet.totals?.[0] || { orders: 0, sales: 0, discounts: 0, deliveryFees: 0, collected: 0 };
    const label = (rows) => (rows || []).map((row) => ({ key: row._id || 'unknown', orders: row.orders, sales: row.sales }));

    // Fill days with no orders so the chart has no gaps.
    const dailyMap = new Map((facet.daily || []).map((row) => [row._id, row]));
    const daily = [];
    for (let i = 0; i < range.days; i += 1) {
      const date = new Date(new Date(`${range.fromStr}T00:00:00Z`).getTime() + i * 86400000).toISOString().slice(0, 10);
      const row = dailyMap.get(date);
      daily.push({ date, orders: row?.orders || 0, sales: row?.sales || 0 });
    }

    return NextResponse.json({
      range: { from: range.fromStr, to: range.toStr, days: range.days },
      totals: {
        orders: totals.orders,
        sales: totals.sales,
        collected: totals.collected,
        outstanding: totals.sales - totals.collected,
        discounts: totals.discounts,
        deliveryFees: totals.deliveryFees,
        averageOrder: totals.orders ? Math.round((totals.sales / totals.orders) * 100) / 100 : 0,
      },
      bySource: label(facet.bySource),
      byPayment: label(facet.byPayment),
      byType: label(facet.byType),
      byStatus: statusRows.map((row) => ({ key: row._id, count: row.count })),
      daily,
      topProducts: topProducts.map((row) => ({ name: row._id.name, quantity: row.quantity, revenue: row.revenue })),
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin report failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not build the report.' }, { status: unauthorized ? 401 : 500 });
  }
}
