import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import { requireAdmin } from '@/lib/admin-guard';
import { invalidateProducts } from '@/lib/products';
import { normalizeDiscount } from '@/lib/pricing';
import { isSafeProductImageUrl, isValidImagePublicId } from '@/lib/image-validation.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Get one product.
export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: 'Invalid product ID.' },
        { status: 400 }
      );
    }

    const product = await Product.findById(id).lean();

    if (!product) {
      return NextResponse.json(
        { message: 'Product not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error('Get product error:', error);

    return NextResponse.json(
      { message: 'Could not load product.' },
      { status: 500 }
    );
  }
}

// Update a product.
export async function PATCH(request, { params }) {
  try {
    await requireAdmin();
    await connectDB();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: 'Invalid product ID.' },
        { status: 400 }
      );
    }

    // SECURITY (M3): see products/route.js — parse defensively, no
    // error.message leakage.
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ message: 'Invalid product data.' }, { status: 400 });
    }

    const allowedFields = [
      'name',
      'description',
      'price',
      'discountPercent',
      'category',
      'image',
      'imagePublicId',
      'isAvailable',
      'available',
      'featured',
      'trackStock',
      'stock',
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = body[field];
      }
    }

    // Validate and normalize submitted values.
    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim();

      if (!updates.name || updates.name.length > 100) {
        return NextResponse.json(
          { message: 'Product name must be between 1 and 100 characters.' },
          { status: 400 }
        );
      }
    }

    if (updates.description !== undefined) {
      updates.description = String(updates.description).trim();

      if (updates.description.length > 500) {
        return NextResponse.json(
          { message: 'Description cannot exceed 500 characters.' },
          { status: 400 }
        );
      }
    }

    if (updates.discountPercent !== undefined) {
      const raw = Number(updates.discountPercent);

      if (!Number.isFinite(raw) || raw < 0 || raw > 90) {
        return NextResponse.json(
          { message: 'Discount must be between 0 and 90 percent.' },
          { status: 400 }
        );
      }

      updates.discountPercent = normalizeDiscount(raw);
    }

    if (updates.category !== undefined) {
      updates.category = String(updates.category).trim();

      if (!updates.category) {
        return NextResponse.json(
          { message: 'Category is required.' },
          { status: 400 }
        );
      }
    }

    if (updates.price !== undefined) {
      const price = Number(updates.price);

      if (!Number.isFinite(price) || price < 0) {
        return NextResponse.json(
          { message: 'Enter a valid product price.' },
          { status: 400 }
        );
      }

      updates.price = price;
    }

    if (updates.image !== undefined) {
      updates.image = String(updates.image).trim();

      if (!updates.image || !isSafeProductImageUrl(updates.image)) {
        return NextResponse.json(
          { message: 'Product image must be a relative path or a safe https URL.' },
          { status: 400 }
        );
      }
    }

    if (updates.imagePublicId !== undefined) {
      updates.imagePublicId = String(updates.imagePublicId).trim();
      if (updates.imagePublicId && !isValidImagePublicId(updates.imagePublicId)) {
        return NextResponse.json(
          { message: 'Invalid image reference.' },
          { status: 400 }
        );
      }
    }

    if (updates.isAvailable !== undefined) {
      if (typeof updates.isAvailable !== 'boolean') {
        return NextResponse.json(
          { message: 'isAvailable must be true or false.' },
          { status: 400 }
        );
      }

      // Keep the legacy field synchronized if it exists in your app.
      updates.available = updates.isAvailable;
    } else if (updates.available !== undefined) {
      if (typeof updates.available !== 'boolean') {
        return NextResponse.json(
          { message: 'available must be true or false.' },
          { status: 400 }
        );
      }

      updates.isAvailable = updates.available;
    }

    if (updates.featured !== undefined) {
      if (typeof updates.featured !== 'boolean') {
        return NextResponse.json(
          { message: 'featured must be true or false.' },
          { status: 400 }
        );
      }
    }

    if (updates.trackStock !== undefined && typeof updates.trackStock !== 'boolean') {
      return NextResponse.json(
        { message: 'trackStock must be true or false.' },
        { status: 400 }
      );
    }

    if (updates.stock !== undefined) {
      const stock = Number(updates.stock);

      if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
        return NextResponse.json(
          { message: 'Stock must be a whole number from 0 to 100000.' },
          { status: 400 }
        );
      }

      updates.stock = stock;
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return NextResponse.json(
        { message: 'Product not found.' },
        { status: 404 }
      );
    }

    invalidateProducts();

    return NextResponse.json({
      success: true,
      message: 'Product updated successfully.',
      product,
    });
  } catch (error) {
    console.error('Update product error:', error);

    const unauthorized = error.message === 'UNAUTHORIZED';

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Could not update product.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}

// Delete a product.
export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    await connectDB();

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: 'Invalid product ID.' },
        { status: 400 }
      );
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return NextResponse.json(
        { message: 'Product not found.' },
        { status: 404 }
      );
    }

    invalidateProducts();

    return NextResponse.json({
      success: true,
      message: 'Product deleted successfully.',
      productId: id,
    });
  } catch (error) {
    console.error('Delete product error:', error);

    const unauthorized = error.message === 'UNAUTHORIZED';

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Could not delete product.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}