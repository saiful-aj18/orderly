import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Customer from '@/models/Customer';

export const runtime = 'nodejs';

// Disable or re-enable an account. A disabled customer cannot sign in and their session stops working.
export async function PATCH(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!mongoose.isValidObjectId(id) || typeof body?.isActive !== 'boolean') {
      return NextResponse.json({ message: 'Invalid customer or status.' }, { status: 400 });
    }

    await connectDB();
    const customer = await Customer.findByIdAndUpdate(id, { $set: { isActive: body.isActive } }, { new: true }).select('isActive').lean();
    if (!customer) return NextResponse.json({ message: 'Customer not found.' }, { status: 404 });
    return NextResponse.json({ success: true, isActive: customer.isActive });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Update customer failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not update the customer.' }, { status: unauthorized ? 401 : 500 });
  }
}
