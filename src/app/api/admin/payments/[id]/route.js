import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Order from '@/models/Order';

export const runtime = 'nodejs';

/**
 * Admin payment actions on one order:
 *  - mark_paid: for money received outside the gateway (cash, bKash/Nagad to the restaurant, bank).
 *               Online (SSLCOMMERZ) payments can ONLY become paid through gateway validation.
 *  - refund:    records that the money was returned. For SSLCOMMERZ the refund itself must be
 *               made in the SSLCOMMERZ merchant panel; this only records it in Orderly.
 * Each action is one conditional update, so a double click cannot apply it twice.
 */
export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const action = body?.action;
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 200) : '';

    if (!mongoose.isValidObjectId(id) || !['mark_paid', 'refund'].includes(action)) {
      return NextResponse.json({ message: 'Invalid order or action.' }, { status: 400 });
    }

    await connectDB();
    const now = new Date();
    const actor = String(admin.email || 'admin');

    if (action === 'mark_paid') {
      const result = await Order.updateOne(
        {
          _id: id,
          paymentStatus: { $in: ['pending', 'failed'] },
          paymentMethod: { $ne: 'sslcommerz' },
          status: { $nin: ['cancelled', 'rejected'] },
        },
        {
          $set: { paymentStatus: 'paid', paidAt: now },
          $push: { statusHistory: { status: 'payment_paid', changedAt: now, changedBy: actor, note: note || 'Marked as paid by admin' } },
        }
      );
      if (result.modifiedCount !== 1) {
        return NextResponse.json(
          { message: 'This payment cannot be marked as paid (online payments are confirmed by the gateway only, and cancelled orders cannot be paid).' },
          { status: 409 }
        );
      }
      return NextResponse.json({ success: true, status: 'paid' });
    }

    const result = await Order.updateOne(
      { _id: id, paymentStatus: 'paid' },
      {
        $set: { paymentStatus: 'refunded' },
        $push: { statusHistory: { status: 'payment_refunded', changedAt: now, changedBy: actor, note: note || 'Refund recorded by admin' } },
      }
    );
    if (result.modifiedCount !== 1) {
      return NextResponse.json({ message: 'Only a paid order can be refunded.' }, { status: 409 });
    }
    return NextResponse.json({ success: true, status: 'refunded' });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin payment action failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not update the payment.' }, { status: unauthorized ? 401 : 500 });
  }
}
