import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';
import { releaseStock } from '@/lib/stock';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const allowedStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'];
const allowedTransitions = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: ['completed'],
  completed: [], cancelled: [], rejected: [],
};

export async function PATCH(request, { params }) {
  try {
    await requireAdmin();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: 'Invalid order ID.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const status = body.status;

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json(
        { message: 'Invalid order status.' },
        { status: 400 }
      );
    }

    await connectDB();

    const order = await Order.findById(id);
    if (!order) {
      return NextResponse.json({ message: 'Order not found.' }, { status: 404 });
    }
    if (order.status !== status && !allowedTransitions[order.status]?.includes(status)) {
      return NextResponse.json({ message: `Cannot change order from ${order.status} to ${status}.` }, { status: 409 });
    }
    if (order.status !== status) {
      order.status = status;
      order.statusHistory.push({ status, changedAt: new Date(), changedBy: 'admin' });
      if (status === 'delivered' || status === 'completed') order.deliveryTimestamps.deliveredAt = new Date();
      await order.save();

      // A cancelled or rejected order gives its stock back (safe to call twice).
      if (status === 'cancelled' || status === 'rejected') {
        await releaseStock(order._id);
      }
    }


    return NextResponse.json({
      success: true,
      message: 'Order status updated successfully.',
      order: {
        _id: String(order._id),
        status: order.status,
        orderNumber: order.orderNumber,
      },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';

    console.error('Update order status error:', error);

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Could not update order status.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}