import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Product from '@/models/Product';
import Order from '@/models/Order';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    await requireAdmin();
    await connectDB();

    const [products, orders] = await Promise.all([
      Product.find({}).lean(),
      Order.find({}).sort({ createdAt: -1 }).lean(),
    ]);

    const allOrders = orders;
    const nonCancelledOrders = allOrders.filter(
      (order) => order.status !== 'cancelled'
    );

    const revenue = nonCancelledOrders.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

    const pendingOrders = allOrders.filter(
      (order) => order.status === 'pending'
    ).length;

    const completedOrders = allOrders.filter(
      (order) => order.status === 'completed'
    ).length;

    const availableProducts = products.filter(
      (product) =>
        product.isAvailable !== undefined
          ? product.isAvailable === true
          : product.available !== false
    ).length;

    const categoryCounts = products.reduce((result, product) => {
      const category = product.category || 'Other';
      result[category] = (result[category] || 0) + 1;
      return result;
    }, {});

    // Revenue chart: last 7 calendar days, including today.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const revenueChart = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));

      const nextDate = new Date(date);
      nextDate.setDate(date.getDate() + 1);

      const dayRevenue = nonCancelledOrders
        .filter((order) => {
          const createdAt = new Date(order.createdAt);
          return createdAt >= date && createdAt < nextDate;
        })
        .reduce((sum, order) => sum + Number(order.total || 0), 0);

      return {
        date: date.toISOString().slice(0, 10),
        label: date.toLocaleDateString('en-US', {
          weekday: 'short',
        }),
        revenue: dayRevenue,
      };
    });

    const recentOrders = allOrders.slice(0, 8).map((order) => ({
      _id: String(order._id),
      customerName: order.customer?.name || 'Customer',
      phone: order.customer?.phone || '',
      total: Number(order.total || 0),
      status: order.status || 'pending',
      createdAt: order.createdAt,
      itemCount: Array.isArray(order.items)
        ? order.items.reduce(
            (sum, item) => sum + Number(item.quantity || 0),
            0
          )
        : 0,
    }));

    return NextResponse.json({
      stats: {
        revenue,
        totalOrders: allOrders.length,
        pendingOrders,
        completedOrders,
        totalProducts: products.length,
        availableProducts,
      },
      revenueChart,
      categoryCounts,
      recentOrders,
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);

    const unauthorized = error.message === 'UNAUTHORIZED';

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Could not load dashboard data.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
