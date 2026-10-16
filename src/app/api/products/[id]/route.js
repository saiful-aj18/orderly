import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { requireAdmin } from '@/lib/admin-guard';

export async function PATCH(request, { params }) {
  try {
    await requireAdmin();
    await connectDB();
    const { id } = await params;
    const body = await request.json();
    const allowed = ['name', 'description', 'price', 'category', 'image', 'available', 'featured'];
    const update = {};
    for (const key of allowed) if (body[key] !== undefined) update[key] = body[key];
    const product = await Product.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!product) return NextResponse.json({ message: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ product });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json({ message: unauthorized ? 'Please log in as admin.' : error.message || 'Could not update product.' }, { status: unauthorized ? 401 : 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    await requireAdmin();
    await connectDB();
    const { id } = await params;
    const product = await Product.findByIdAndDelete(id);
    if (!product) return NextResponse.json({ message: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    return NextResponse.json({ message: unauthorized ? 'Please log in as admin.' : error.message || 'Could not delete product.' }, { status: unauthorized ? 401 : 500 });
  }
}
