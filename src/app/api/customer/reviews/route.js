import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Review from '@/models/Review';
import { getCustomerSession } from '@/lib/customer-guard';

export const dynamic = 'force-dynamic';

// The signed-in customer's own reviews (so the order history knows which items are already reviewed).
export async function GET() {
  try {
    const customer = await getCustomerSession({ select: '_id' });
    if (!customer) return NextResponse.json({ message: 'Please sign in.' }, { status: 401 });

    await connectDB();
    const reviews = await Review.find({ customer: customer._id })
      .sort({ createdAt: -1 })
      .limit(200)
      .select('order product rating comment status createdAt')
      .lean();

    return NextResponse.json({
      reviews: reviews.map((review) => ({
        id: String(review._id),
        orderId: String(review.order),
        productId: String(review.product),
        rating: review.rating,
        comment: review.comment,
        status: review.status,
      })),
    });
  } catch (error) {
    console.error('Load customer reviews failed:', error);
    return NextResponse.json({ message: 'Could not load your reviews.' }, { status: 500 });
  }
}
