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

function unauthorizedResponse() {
  return NextResponse.json(
    { message: 'Delivery authentication required.' },
    { status: 401 }
  );
}

export async function GET() {
  try {
    const rider = await requireDeliveryMan();

    if (!rider?.sub || !mongoose.isValidObjectId(rider.sub)) {
      return unauthorizedResponse();
    }

    await connectDB();

    const activeRider = await DeliveryMan.findById(rider.sub)
      .select('_id isActive')
      .lean();

    if (!activeRider?.isActive) {
      return NextResponse.json(
        { message: 'Delivery account is inactive.' },
        { status: 403 }
      );
    }

    // A rider can only retrieve orders assigned to their own account.
    const orders = await Order.find({
      deliveryManId: activeRider._id,
      deliveryStatus: {
        $in: [
          'assigned',
          'picked_up',
          'on_the_way',
          'delivered',
          'failed',
        ],
      },
    })
      .select(
        'orderNumber customer items total paymentMethod paymentStatus status deliveryStatus deliveryTimestamps createdAt updatedAt'
      )
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({ orders });
  } catch (error) {
    if (error?.message === 'UNAUTHORIZED') {
      return unauthorizedResponse();
    }

    console.error('Delivery orders fetch failed:', error);

    return NextResponse.json(
      { message: 'Could not load delivery orders.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const rider = await requireDeliveryMan();

    if (!rider?.sub || !mongoose.isValidObjectId(rider.sub)) {
      return unauthorizedResponse();
    }

    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body.orderId !== 'string' ||
      !mongoose.isValidObjectId(body.orderId) ||
      !['picked_up', 'on_the_way', 'delivered', 'failed'].includes(
        body.deliveryStatus
      )
    ) {
      return NextResponse.json(
        { message: 'Invalid order or delivery status.' },
        { status: 400 }
      );
    }

    // COD collection confirmation is accepted only as a boolean.
    if (
      body.codCollected !== undefined &&
      typeof body.codCollected !== 'boolean'
    ) {
      return NextResponse.json(
        { message: 'Invalid COD collection confirmation.' },
        { status: 400 }
      );
    }

    await connectDB();

    const activeRider = await DeliveryMan.findById(rider.sub)
      .select('_id isActive')
      .lean();

    if (!activeRider?.isActive) {
      return NextResponse.json(
        { message: 'Delivery account is inactive.' },
        { status: 403 }
      );
    }

    // Never trust a rider ID supplied by the browser.
    // The authenticated rider must own this assignment.
    const order = await Order.findOne({
      _id: body.orderId,
      deliveryManId: activeRider._id,
    });

    if (!order) {
      return NextResponse.json(
        { message: 'Assigned order not found.' },
        { status: 404 }
      );
    }

    const allowedNextStates = nextStates[order.deliveryStatus];

    if (!allowedNextStates?.includes(body.deliveryStatus)) {
      return NextResponse.json(
        {
          message: `Cannot change delivery from ${order.deliveryStatus} to ${body.deliveryStatus}.`,
        },
        { status: 409 }
      );
    }

    // COD orders cannot be marked delivered unless collection is confirmed.
    if (
      body.deliveryStatus === 'delivered' &&
      order.paymentMethod === 'cod' &&
      order.paymentStatus !== 'paid' &&
      body.codCollected !== true
    ) {
      return NextResponse.json(
        {
          message:
            'Confirm COD cash collection before marking this order delivered.',
        },
        { status: 400 }
      );
    }

    const now = new Date();

    order.deliveryStatus = body.deliveryStatus;

    if (body.deliveryStatus === 'picked_up') {
      order.deliveryTimestamps.pickedUpAt = now;
    }

    if (body.deliveryStatus === 'on_the_way') {
      order.deliveryTimestamps.onTheWayAt = now;
    }

    if (body.deliveryStatus === 'delivered') {
      order.deliveryTimestamps.deliveredAt = now;
      order.status = 'delivered';

      order.statusHistory.push({
        status: 'delivered',
        changedAt: now,
        changedBy: `delivery:${rider.sub}`,
      });

      if (order.paymentMethod === 'cod') {
        order.paymentStatus = 'paid';
      }
    }

    if (body.deliveryStatus === 'failed') {
      order.statusHistory.push({
        status: 'delivery_failed',
        changedAt: now,
        changedBy: `delivery:${rider.sub}`,
      });
    }

    await order.save();

    return NextResponse.json({
      success: true,
      order: {
        id: String(order._id),
        deliveryStatus: order.deliveryStatus,
        status: order.status,
        paymentStatus: order.paymentStatus,
      },
    });
  } catch (error) {
    if (error?.message === 'UNAUTHORIZED') {
      return unauthorizedResponse();
    }

    console.error('Delivery order update failed:', error);

    return NextResponse.json(
      { message: 'Could not update delivery status.' },
      { status: 500 }
    );
  }
}
