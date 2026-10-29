/**
 * Cached menu loader. The database is only hit once per cache window
 * (60s) or right after the admin changes a product (revalidateTag).
 * This is the main speed fix: before, EVERY visitor waited for MongoDB.
 *
 * v2: adds stock (trackStock / stock / inStock) and review summary (ratingAvg / ratingCount).
 */
import { unstable_cache, revalidateTag } from 'next/cache';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import Review from '@/models/Review';
import { demoProducts } from '@/lib/demo-products';

export const PRODUCTS_TAG = 'products';

async function loadRatings() {
  try {
    const rows = await Review.aggregate([
      { $match: { status: 'visible' } },
      { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { avg: Math.round(row.avg * 10) / 10, count: row.count }]));
  } catch (error) {
    console.error('Could not load review summary:', error.message);
    return new Map();
  }
}

async function loadProducts() {
  if (!process.env.MONGODB_URI) {
    return { products: demoProducts, mode: 'demo' };
  }

  await connectDB();

  const [docs, ratings] = await Promise.all([
    Product.find({})
      .select(
        'name slug description price discountPercent category image imagePublicId isAvailable featured trackStock stock createdAt'
      )
      .sort({ createdAt: -1 })
      .lean(),
    loadRatings(),
  ]);

  // Plain JSON only (ObjectId / Date cannot cross the server -> client border).
  const products = docs.map((p) => {
    const trackStock = Boolean(p.trackStock);
    const stock = Math.max(0, Number(p.stock) || 0);
    const rating = ratings.get(String(p._id));

    return {
      _id: String(p._id),
      name: p.name,
      slug: p.slug,
      description: p.description || '',
      price: Number(p.price) || 0,
      discountPercent: Number(p.discountPercent) || 0,
      category: p.category,
      image: p.image,
      imagePublicId: p.imagePublicId || '',
      isAvailable: p.isAvailable !== false,
      featured: Boolean(p.featured),
      trackStock,
      stock,
      // false only when the admin tracks stock and it has run out
      inStock: !trackStock || stock > 0,
      ratingAvg: rating?.avg || 0,
      ratingCount: rating?.count || 0,
    };
  });

  return { products, mode: 'database' };
}

export const getProducts = unstable_cache(loadProducts, ['menu-products-v2'], {
  revalidate: 60,
  tags: [PRODUCTS_TAG],
});

// Call after create / update / delete (and stock or review changes) so the menu updates instantly.
export function invalidateProducts() {
  revalidateTag(PRODUCTS_TAG);
}
