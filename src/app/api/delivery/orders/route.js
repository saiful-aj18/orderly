import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import DeliveryMan from '@/models/DeliveryMan';
import { requireDeliveryMan } from '@/lib/delivery-guard';

export const runtime = 'nodejs';
const nextStates = {
  assigned: ['picked_up', 'failed'],
  picked_up: ['on_the_way', 'failed'],
  on_the_way: ['delivered', 'failed'],
};

export async function GET() {
  try {
    const rider = await requireDeliveryMan();
    await connectDB();
    const activeRider = await DeliveryMan.findById(rider.sub).select('_id isActive').lean();
    if (!activeRider?.isActive) return NextResponse.json({ message: 'Delivery account is inactive.' }, { status: 401 });
    const orders = await Order.find({ deliveryManId: new mongoose.Types.ObjectId(rider.sub), deliveryStatus: { $in: ['assigned', 'picked_up', 'on_the_way', 'delivered', 'failed'] } })
      .select('orderNumber customer items total paymentMethod paymentStatus status deliveryStatus deliveryTimestamps createdAt updatedAt')
      .sort({ updatedAt: -1 }).limit(100).lean();
    return NextResponse.json({ orders });
  } catch (error) {
    return NextResponse.json({ message: 'Delivery authentication required.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}

export async function PATCH(request) {
  try {
    const rider = await requireDeliveryMan();
    const body = await request.json().catch(() => null);
    if (!body || typeof body.orderId !== 'string' || !mongoose.isValidObjectId(body.orderId) || !['picked_up', 'on_the_way', 'delivered', 'failed'].includes(body.deliveryStatus)) {
      return NextResponse.json({ message: 'Invalid order or delivery status.' }, { status: 400 });
    }
    await connectDB();
    const activeRider = await DeliveryMan.findById(rider.sub).select('_id isActive').lean();
    if (!activeRider?.isActive) return NextResponse.json({ message: 'Delivery account is inactive.' }, { status: 401 });
    const order = await Order.findOne({ _id: body.orderId, deliveryManId: activeRider._id });
    if (!order) return NextResponse.json({ message: 'Assigned order not found.' }, { status: 404 });
    if (!nextStates[order.deliveryStatus]?.includes(body.deliveryStatus)) return NextResponse.json({ message: `Cannot change delivery from ${order.deliveryStatus} to ${body.deliveryStatus}.` }, { status: 409 });
    const now = new Date();
    order.deliveryStatus = body.deliveryStatus;
    if (body.deliveryStatus === 'picked_up') order.deliveryTimestamps.pickedUpAt = now;
    if (body.deliveryStatus === 'on_the_way') order.deliveryTimestamps.onTheWayAt = now;
    if (body.deliveryStatus === 'delivered') {
      order.deliveryTimestamps.deliveredAt = now;
      order.status = 'delivered';
      order.statusHistory.push({ status: 'delivered', changedAt: now, changedBy: `delivery:${rider.sub}` });
      if (order.paymentMethod === 'cod' && body.codCollected === true) order.paymentStatus = 'paid';
    }
    if (body.deliveryStatus === 'failed') order.statusHistory.push({ status: 'delivery_failed', changedAt: now, changedBy: `delivery:${rider.sub}` });
    await order.save();
    return NextResponse.json({ success: true, order: { id: String(order._id), deliveryStatus: order.deliveryStatus, status: order.status, paymentStatus: order.paymentStatus } });
  } catch (error) {
    console.error('Delivery order update failed:', error);
    return NextResponse.json({ message: error.message === 'UNAUTHORIZED' ? 'Delivery authentication required.' : 'Could not update delivery status.' }, { status: error.message === 'UNAUTHORIZED' ? 401 : 500 });
  }
}
