import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { demoProducts } from '@/lib/demo-products';
import { requireAdmin } from '@/lib/admin-guard';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!process.env.MONGODB_URI) return NextResponse.json({ products: demoProducts, mode: 'demo' });
  try {
    await connectDB();
    const products = await Product.find({}).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ products, mode: 'database' });
  } catch (error) {
    return NextResponse.json({ message: 'Could not load products from database.', detail: error.message }, { status: 500 });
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
    const price = Number(body.price);
    const description = String(body.description || '').trim();
    if (!name || !category || !image || !Number.isFinite(price) || price < 0) {
      return NextResponse.json({ message: 'Name, category, image URL and a valid price are required.' }, { status: 400 });
    }
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString(36)}`;
    const product = await Product.create({ name, slug, category, image, price, description, isAvailable: body.isAvailable !== false, featured: Boolean(body.featured) });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json({ message: unauthorized ? 'Please log in as admin.' : error.message || 'Could not create product.' }, { status: unauthorized ? 401 : 500 });
  }
}
