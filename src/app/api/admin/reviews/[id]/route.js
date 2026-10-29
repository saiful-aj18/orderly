import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Review from '@/models/Review';
import { invalidateProducts } from '@/lib/products';

export const runtime = 'nodejs';

// Hide or show a review (moderation). Hidden reviews are excluded from ratings.
export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json().catch(() => null);

    if (!mongoose.isValidObjectId(id) || !body || !['visible', 'hidden'].includes(body.status)) {
      return NextResponse.json({ message: 'Invalid review or status.' }, { status: 400 });
    }

    await connectDB();
    const review = await Review.findByIdAndUpdate(
      id,
      { $set: { status: body.status, moderatedBy: String(admin.email || 'admin'), moderatedAt: new Date() } },
      { new: true }
    ).select('status').lean();

    if (!review) return NextResponse.json({ message: 'Review not found.' }, { status: 404 });

    invalidateProducts();
    return NextResponse.json({ success: true, status: review.status });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Moderate review failed:', error);
    return NextResponse.json(
      { message: unauthorized ? 'Admin authentication required.' : 'Could not update the review.' },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
