import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { demoProducts } from '@/lib/demo-products';
import { requireAdmin } from '@/lib/admin-guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!process.env.MONGODB_URI) {
    return NextResponse.json({
      products: demoProducts,
      mode: 'demo',
    });
  }

  try {
    await connectDB();

    const products = await Product.find({})
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      products,
      mode: 'database',
    });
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
    const description = String(body.description || '').trim();
    const price = Number(body.price);

    if (
      !name ||
      !category ||
      !image ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return NextResponse.json(
        {
          message: 'Name, category, image and a valid price are required.',
        },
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
      description,
      price,
      isAvailable: body.isAvailable !== false,
      featured: Boolean(body.featured),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error('Create product error:', error);

    const unauthorized = error.message === 'UNAUTHORIZED';

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Please log in as admin.'
          : error.code === 11000
            ? 'A product with this information already exists.'
            : error.message || 'Could not create product.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}