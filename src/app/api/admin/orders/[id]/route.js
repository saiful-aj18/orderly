import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const allowedStatuses = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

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

    const order = await Order.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!order) {
      return NextResponse.json(
        { message: 'Order not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Order status updated successfully.',
      order: {
        _id: String(order._id),
        status: order.status,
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