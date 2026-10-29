import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Review from '@/models/Review';
import Product from '@/models/Product';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = 20;

    const filter = {};
    if (['visible', 'hidden'].includes(status)) filter.status = status;
    const rating = Number.parseInt(searchParams.get('rating') || '', 10);
    if (rating >= 1 && rating <= 5) filter.rating = rating;

    await connectDB();
    const [reviews, total] = await Promise.all([
      Review.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Review.countDocuments(filter),
    ]);

    const productIds = [...new Set(reviews.map((review) => String(review.product)))];
    const products = await Product.find({ _id: { $in: productIds } }).select('name').lean();
    const names = new Map(products.map((product) => [String(product._id), product.name]));

    return NextResponse.json({
      reviews: reviews.map((review) => ({
        id: String(review._id),
        productId: String(review.product),
        productName: names.get(String(review.product)) || 'Deleted product',
        orderId: String(review.order),
        customerName: review.customerName,
        rating: review.rating,
        comment: review.comment,
        status: review.status,
        createdAt: review.createdAt,
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Admin reviews failed:', error);
    return NextResponse.json(
      { message: unauthorized ? 'Admin authentication required.' : 'Could not load reviews.' },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
