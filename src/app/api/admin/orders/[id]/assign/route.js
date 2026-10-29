import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import DeliveryMan from '@/models/DeliveryMan';
import Order from '@/models/Order';

export const runtime = 'nodejs';
export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!mongoose.isValidObjectId(id) || !body || (body.deliveryManId !== null && (typeof body.deliveryManId !== 'string' || !mongoose.isValidObjectId(body.deliveryManId)))) {
      return NextResponse.json({ message: 'Invalid order or delivery person.' }, { status: 400 });
    }
    await connectDB();
    const order = await Order.findById(id);
    if (!order) return NextResponse.json({ message: 'Order not found.' }, { status: 404 });
    if (body.deliveryManId === null) {
      order.deliveryManId = null;
      order.deliveryStatus = 'unassigned';
      order.deliveryTimestamps.assignedAt = undefined;
    } else {
      const rider = await DeliveryMan.findOne({ _id: body.deliveryManId, isActive: true }).select('_id').lean();
      if (!rider) return NextResponse.json({ message: 'Active delivery person not found.' }, { status: 404 });
      if (order.orderType !== 'delivery') return NextResponse.json({ message: 'Only delivery orders can be assigned to a rider.' }, { status: 409 });
      if (['cancelled', 'rejected', 'delivered', 'completed'].includes(order.status)) return NextResponse.json({ message: 'This order can no longer be assigned.' }, { status: 409 });
      order.deliveryManId = rider._id;
      order.deliveryStatus = 'assigned';
      order.deliveryFailureReason = '';
      order.deliveryTimestamps.assignedAt = new Date();
    }
    order.statusHistory.push({ status: `delivery_${order.deliveryStatus}`, changedAt: new Date(), changedBy: String(admin.email || 'admin') });
    await order.save();
    return NextResponse.json({ success: true, order: { id: String(order._id), deliveryManId: order.deliveryManId ? String(order.deliveryManId) : null, deliveryStatus: order.deliveryStatus } });
  } catch (error) {
    return NextResponse.json({ message: error.message === 'UNAUTHORIZED' ? 'Admin authentication required.' : 'Could not assign delivery person.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}
