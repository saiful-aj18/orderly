import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Order from '@/models/Order';
import Review from '@/models/Review';
import { getCustomerSession } from '@/lib/customer-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { invalidateProducts } from '@/lib/products';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// "Rahim Uddin" -> "Rahim U." (customer privacy)
function publicName(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// Public: visible reviews + summary for one product.
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    if (!productId || !mongoose.isValidObjectId(productId)) {
      return NextResponse.json({ message: 'A valid productId is required.' }, { status: 400 });
    }

    const page = Math.max(1, Math.min(50, Number.parseInt(searchParams.get('page') || '1', 10) || 1));
    const limit = 10;
    const productObjectId = new mongoose.Types.ObjectId(productId);

    await connectDB();
    const [reviews, summaryRows] = await Promise.all([
      Review.find({ product: productObjectId, status: 'visible' })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('rating comment customerName createdAt')
        .lean(),
      Review.aggregate([
        { $match: { product: productObjectId, status: 'visible' } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
    ]);

    return NextResponse.json({
      summary: {
        average: summaryRows[0] ? Math.round(summaryRows[0].avg * 10) / 10 : 0,
        count: summaryRows[0]?.count || 0,
      },
      page,
      reviews: reviews.map((review) => ({
        id: String(review._id),
        rating: review.rating,
        comment: review.comment,
        name: publicName(review.customerName),
        createdAt: review.createdAt,
      })),
    });
  } catch (error) {
    console.error('Load reviews failed:', error);
    return NextResponse.json({ message: 'Could not load reviews.' }, { status: 500 });
  }
}

// Customer: review one product from one of their own delivered orders.
export async function POST(request) {
  try {
    let limit;
    try {
      limit = await checkRateLimit(request, 'review');
    } catch (error) {
      console.error('Review rate limiter unavailable:', error.message);
      return NextResponse.json({ message: 'Reviews are temporarily unavailable.' }, { status: 503 });
    }
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: 'name' });
    if (!customer) {
      return NextResponse.json({ message: 'Please sign in to leave a review.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (
      !body ||
      typeof body.orderId !== 'string' || !mongoose.isValidObjectId(body.orderId) ||
      typeof body.productId !== 'string' || !mongoose.isValidObjectId(body.productId) ||
      !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 ||
      (body.comment !== undefined && typeof body.comment !== 'string')
    ) {
      return NextResponse.json({ message: 'Please choose a rating from 1 to 5.' }, { status: 400 });
    }

    const comment = (body.comment || '').trim();
    if (comment.length > 1000) {
      return NextResponse.json({ message: 'Review text cannot exceed 1000 characters.' }, { status: 400 });
    }

    await connectDB();

    // Eligibility is decided here, on the server: the order must belong to this customer,
    // be delivered/completed, and actually contain this product.
    const order = await Order.findOne({
      _id: body.orderId,
      customerId: customer._id,
      status: { $in: ['delivered', 'completed'] },
      'items.product': new mongoose.Types.ObjectId(body.productId),
    }).select('_id').lean();

    if (!order) {
      return NextResponse.json(
        { message: 'You can only review items from your own delivered orders.' },
        { status: 403 }
      );
    }

    try {
      await Review.create({
        product: body.productId,
        order: order._id,
        customer: customer._id,
        customerName: customer.name,
        rating: body.rating,
        comment,
      });
    } catch (error) {
      if (error?.code === 11000) {
        return NextResponse.json({ message: 'You have already reviewed this item.' }, { status: 409 });
      }
      throw error;
    }

    invalidateProducts();
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('Create review failed:', error);
    return NextResponse.json({ message: 'Could not save your review.' }, { status: 500 });
  }
}
