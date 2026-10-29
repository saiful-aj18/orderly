/**
 * - GET reads from the cached loader (no DB hit on every request)
 * - POST saves discountPercent + imagePublicId and refreshes the cache
 */
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { requireAdmin } from '@/lib/admin-guard';
import { getProducts, invalidateProducts } from '@/lib/products';
import { normalizeDiscount } from '@/lib/pricing';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const data = await getProducts();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Load products error:', error);
    return NextResponse.json(
      { message: 'Could not load products from database.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    await connectDB();

    const body = await request.json();
    const name = String(body.name || '').trim();
    const category = String(body.category || '').trim();
    const image = String(body.image || '').trim();
    const imagePublicId = String(body.imagePublicId || '').trim();
    const price = Number(body.price);
    const description = String(body.description || '').trim();
    const discountPercent = normalizeDiscount(body.discountPercent);
    const trackStock = body.trackStock === true;
    const stock = Number(body.stock ?? 0);

    if (trackStock && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) {
      return NextResponse.json(
        { message: 'Stock must be a whole number from 0 to 100000.' },
        { status: 400 }
      );
    }

    if (!name || !category || !image || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { message: 'Name, category, image URL and a valid price are required.' },
        { status: 400 }
      );
    }

    const slug = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`;

    const product = await Product.create({
      name,
      slug,
      category,
      image,
      imagePublicId,
      price,
      discountPercent,
      description,
      isAvailable: body.isAvailable !== false,
      featured: Boolean(body.featured),
      trackStock,
      stock: trackStock ? stock : 0,
    });

    invalidateProducts();

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json(
      {
        message: unauthorized
          ? 'Please log in as admin.'
          : error.message || 'Could not create product.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}