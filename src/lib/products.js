/**
 * Cached menu loader. The database is only hit once per cache window
 * (60s) or right after the admin changes a product (revalidateTag).
 * This is the main speed fix: before, EVERY visitor waited for MongoDB.
 */
import { unstable_cache, revalidateTag } from 'next/cache';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { demoProducts } from '@/lib/demo-products';

export const PRODUCTS_TAG = 'products';

async function loadProducts() {
  if (!process.env.MONGODB_URI) {
    return { products: demoProducts, mode: 'demo' };
  }

  await connectDB();

  const docs = await Product.find({})
    .select(
      'name slug description price discountPercent category image imagePublicId isAvailable featured createdAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  // Plain JSON only (ObjectId / Date cannot cross the server -> client border).
  const products = docs.map((p) => ({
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
  }));

  return { products, mode: 'database' };
}

export const getProducts = unstable_cache(loadProducts, ['menu-products-v1'], {
  revalidate: 60,
  tags: [PRODUCTS_TAG],
});

// Call after create / update / delete so the menu updates instantly.
export function invalidateProducts() {
  revalidateTag(PRODUCTS_TAG);
}