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
        'orderNumber customer items total orderType paymentMethod paymentStatus status deliveryStatus deliveryTimestamps deliveryFailureReason codCollectedAmount codCollectedAt createdAt updatedAt'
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

    // The order's own workflow always wins: a rider cannot touch a finished or cancelled order.
    if (['cancelled', 'rejected', 'delivered', 'completed'].includes(order.status)) {
      return NextResponse.json(
        { message: `This order is ${order.status} and can no longer be updated.` },
        { status: 409 }
      );
    }

    // The kitchen must mark the food Ready before a rider can pick it up.
    if (
      body.deliveryStatus === 'picked_up' &&
      !['ready', 'out_for_delivery'].includes(order.status)
    ) {
      return NextResponse.json(
        { message: 'The kitchen has not marked this order Ready yet.' },
        { status: 409 }
      );
    }

    if (
      body.deliveryStatus === 'delivered' &&
      !['ready', 'out_for_delivery'].includes(order.status)
    ) {
      return NextResponse.json(
        { message: 'This order is not out for delivery.' },
        { status: 409 }
      );
    }

    // A failed delivery needs a short reason so the restaurant knows what happened.
    let failureReason = '';

    if (body.deliveryStatus === 'failed') {
      failureReason =
        typeof body.failureReason === 'string' ? body.failureReason.trim() : '';

      if (failureReason.length < 3 || failureReason.length > 300) {
        return NextResponse.json(
          { message: 'Please enter a reason (3-300 characters) for the failed delivery.' },
          { status: 400 }
        );
      }
    }

    const isUnpaidCod =
      order.paymentMethod === 'cod' && order.paymentStatus !== 'paid';

    // COD orders cannot be marked delivered unless collection is confirmed.
    if (
      body.deliveryStatus === 'delivered' &&
      isUnpaidCod &&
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
    const actor = `delivery:${rider.sub}`;
    const set = { deliveryStatus: body.deliveryStatus };
    const history = [];

    if (body.deliveryStatus === 'picked_up') {
      set['deliveryTimestamps.pickedUpAt'] = now;

      if (order.status === 'ready') {
        set.status = 'out_for_delivery';
        history.push({ status: 'out_for_delivery', changedAt: now, changedBy: actor });
      }
    }

    if (body.deliveryStatus === 'on_the_way') {
      set['deliveryTimestamps.onTheWayAt'] = now;
    }

    if (body.deliveryStatus === 'delivered') {
      set['deliveryTimestamps.deliveredAt'] = now;
      set.status = 'delivered';
      history.push({ status: 'delivered', changedAt: now, changedBy: actor });

      if (isUnpaidCod) {
        set.paymentStatus = 'paid';
        set.paidAt = now;
        set.codCollectedAmount = order.total;
        set.codCollectedAt = now;
        history.push({
          status: 'payment_paid',
          changedAt: now,
          changedBy: actor,
          note: 'Cash on delivery collected',
        });
      }
    }

    if (body.deliveryStatus === 'failed') {
      set['deliveryTimestamps.failedAt'] = now;
      set.deliveryFailureReason = failureReason;
      history.push({
        status: 'delivery_failed',
        changedAt: now,
        changedBy: actor,
        note: failureReason,
      });
    }

    // Conditional write: only applies if nobody changed the order since we read it.
    const updated = await Order.findOneAndUpdate(
      {
        _id: order._id,
        deliveryManId: activeRider._id,
        deliveryStatus: order.deliveryStatus,
        status: order.status,
      },
      {
        $set: set,
        ...(history.length ? { $push: { statusHistory: { $each: history } } } : {}),
      },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { message: 'This order was just changed by someone else. Refresh and try again.' },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      order: {
        id: String(updated._id),
        deliveryStatus: updated.deliveryStatus,
        status: updated.status,
        paymentStatus: updated.paymentStatus,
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
