
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import Order from '@/models/Order';

export async function POST(request) {
  try {
    await connectDB();

    const body = await request.json();
    const { customer, items } = body;

    // Validate customer information
    if (
      !customer ||
      typeof customer.name !== 'string' ||
      !customer.name.trim() ||
      typeof customer.phone !== 'string' ||
      !customer.phone.trim() ||
      typeof customer.address !== 'string' ||
      !customer.address.trim()
    ) {
      return NextResponse.json(
        { message: 'Name, phone and address are required.' },
        { status: 400 }
      );
    }

    // Validate order items
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { message: 'Your cart is empty.' },
        { status: 400 }
      );
    }

    if (items.length > 50) {
      return NextResponse.json(
        { message: 'Too many items in one order.' },
        { status: 400 }
      );
    }

    // Validate product IDs and quantities
    const quantities = new Map();

    for (const item of items) {
      const id = String(item._id || item.product || '');

      if (!mongoose.isValidObjectId(id)) {
        return NextResponse.json(
          { message: 'An item in your cart is invalid.' },
          { status: 400 }
        );
      }

      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
      ) {
        return NextResponse.json(
          { message: 'Invalid item quantity.' },
          { status: 400 }
        );
      }

      quantities.set(
        id,
        (quantities.get(id) || 0) + quantity
      );
    }

    const productIds = [...quantities.keys()];

    // Find products by MongoDB ID
    const products = await Product.find({
      _id: { $in: productIds }
    }).lean();

    const foundIds = new Set(
      products.map((product) => String(product._id))
    );

    const missingIds = productIds.filter(
      (id) => !foundIds.has(id)
    );

    // Use the actual MongoDB field: isAvailable
    const unavailableProducts = products.filter(
      (product) => product.isAvailable !== true
    );

    if (
      missingIds.length > 0 ||
      unavailableProducts.length > 0
    ) {
      console.error('Order product validation failed:', {
        requestedIds: productIds,
        foundIds: products.map(
          (product) => String(product._id)
        ),
        missingIds,
        unavailableProducts: unavailableProducts.map(
          (product) => ({
            id: String(product._id),
            isAvailable: product.isAvailable
          })
        )
      });

      return NextResponse.json(
        {
          message:
            'Some products are unavailable. Please refresh your cart.'
        },
        { status: 400 }
      );
    }

    // Build order items using database prices
    const orderItems = products.map((product) => ({
      product: product._id,
      name: product.name,
      price: product.price,
      quantity: quantities.get(String(product._id))
    }));

    const total = orderItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    // Save order to MongoDB
    const order = await Order.create({
      customer: {
        name: customer.name.trim().slice(0, 100),
        phone: customer.phone.trim().slice(0, 30),
        address: customer.address.trim().slice(0, 500),
        notes:
          typeof customer.notes === 'string'
            ? customer.notes.trim().slice(0, 1000)
            : ''
      },
      items: orderItems,
      total,
      status: 'pending'
    });

    return NextResponse.json(
      {
        success: true,
        orderId: order._id,
        message: 'Order saved successfully.',
        total: order.total
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create order error:', error);

    return NextResponse.json(
      {
        message: 'Could not save your order. Please try again.'
      },
      { status: 500 }
    );
  }
}
