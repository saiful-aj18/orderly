import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { checkRateLimit } from '@/lib/rate-limit';
import { getFinalPrice } from '@/lib/pricing';
import { getCustomerSession } from '@/lib/customer-guard';
import { reserveStock, restoreStock } from '@/lib/stock';
import { getSettings } from '@/lib/settings';
import { calculateTotals } from '@/lib/order-totals.mjs';

function orderResponse(order, status) {
  return NextResponse.json(
    {
      success: true,
      orderId: order._id,
      orderNumber: order.orderNumber,
      message: 'Order saved successfully.',
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
    },
    { status }
  );
}

export async function POST(request) {
  try {
    // Shared Redis rate limit: 5 requests per IP / 10 minutes.
    let rateLimit;

    try {
      rateLimit = await checkRateLimit(request, 'orders');
    } catch (error) {
      console.error('Order rate limiter unavailable:', error);

      return NextResponse.json(
        { message: 'Ordering service temporarily unavailable.' },
        { status: 503 }
      );
    }

    if (!rateLimit.success) {
      return NextResponse.json(
        { message: 'Too many order requests. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfter),
          },
        }
      );
    }

    // Reject oversized request bodies.
    const contentLength = Number(
      request.headers.get('content-length') || 0
    );

    if (contentLength > 100_000) {
      return NextResponse.json(
        { message: 'Order request is too large.' },
        { status: 413 }
      );
    }

    const contentType = request.headers.get('content-type') || '';

    if (!contentType.toLowerCase().includes('application/json')) {
      return NextResponse.json(
        { message: 'Content-Type must be application/json.' },
        { status: 415 }
      );
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { message: 'Invalid order request.' },
        { status: 400 }
      );
    }

    const { customer, items } = body;

    // Idempotency: the checkout sends a unique key per order attempt. If the same key
    // arrives again (double click, retry after a lost response) we return the first order.
    const rawKey = request.headers.get('idempotency-key') || body.idempotencyKey;
    let idempotencyKey;
    if (rawKey !== undefined && rawKey !== null && rawKey !== '') {
      if (typeof rawKey !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(rawKey)) {
        return NextResponse.json(
          { message: 'Invalid idempotency key.' },
          { status: 400 }
        );
      }
      idempotencyKey = rawKey;
    }
    // Public checkout accepts only website-originated delivery orders.
    // Order source, payment status, and prices are set by the server.
    const orderType = ['delivery', 'takeaway', 'dine-in'].includes(body.orderType) ? body.orderType : 'delivery';
    const paymentMethod = body.paymentMethod === 'sslcommerz' ? 'sslcommerz' : 'cod';

     if (
      !customer ||
      typeof customer !== 'object' ||
      Array.isArray(customer) ||
      typeof customer.name !== 'string' ||
      typeof customer.phone !== 'string' ||
      typeof customer.address !== 'string'
    ) {
      return NextResponse.json(
        { message: 'Name, phone and address are required.' },
        { status: 400 }
      );
    }
    
    const name = customer.name.trim();
    const address = customer.address.trim();
    let phone = customer.phone.trim().replace(/\D/g, '');
    if (phone.startsWith('880')) phone = phone.slice(3);
    if (!phone.startsWith('0')) phone = '0' + phone;
    if (
      name.length < 2 || name.length > 100 ||
      !/^01[3-9]\d{8}$/.test(phone) ||
      address.length < 5 || address.length > 500
    ) {
      return NextResponse.json(
        { message: 'Please check your name, phone number and address.' },
        { status: 400 }
      );
    }
  
 if (
      customer.notes !== undefined &&
      (
        typeof customer.notes !== 'string' ||
        customer.notes.length > 1000
      )
    ) {
      return NextResponse.json(
        { message: 'Invalid order notes.' },
        { status: 400 }
      );
    }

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

    // Validate IDs and combine duplicate products.
    const quantities = new Map();

    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return NextResponse.json(
          { message: 'An item in your cart is invalid.' },
          { status: 400 }
        );
      }

      const rawId = item._id ?? item.product;

      if (
        typeof rawId !== 'string' ||
        !mongoose.isValidObjectId(rawId)
      ) {
        return NextResponse.json(
          { message: 'An item in your cart is invalid.' },
          { status: 400 }
        );
      }

      const id = new mongoose.Types.ObjectId(rawId).toString();
      const quantity = item.quantity;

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

      const combinedQuantity = (quantities.get(id) || 0) + quantity;

      if (combinedQuantity > 99) {
        return NextResponse.json(
          { message: 'Maximum quantity per product is 99.' },
          { status: 400 }
        );
      }

      quantities.set(id, combinedQuantity);
    }

    await connectDB();

    if (idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey })
        .select('orderNumber subtotal deliveryFee total')
        .lean();
      if (existing) return orderResponse(existing, 200);
    }

    const productIds = [...quantities.keys()].map(
      (id) => new mongoose.Types.ObjectId(id)
    );

    const products = await Product.find({
      _id: { $in: productIds },
    }).lean();

    const foundIds = new Set(
      products.map((product) => String(product._id))
    );

    const hasMissingProduct = [...quantities.keys()].some(
      (id) => !foundIds.has(id)
    );

    const hasUnavailableProduct = products.some(
      (product) => product.isAvailable !== true
    );

    if (hasMissingProduct || hasUnavailableProduct) {
      return NextResponse.json(
        {
          message:
            'Some products are unavailable. Please refresh your cart.',
        },
        { status: 400 }
      );
    }

    // Always use prices from MongoDB, never prices sent by the client.
    for (const product of products) {
      if (
        typeof product.name !== 'string' ||
        !product.name.trim() ||
        typeof product.price !== 'number' ||
        !Number.isFinite(product.price) ||
        product.price < 0
      ) {
        console.error(
          'Invalid product data for order:',
          String(product._id)
        );

        return NextResponse.json(
          { message: 'A product has invalid pricing data.' },
          { status: 500 }
        );
      }
    }

    // Price charged = discounted price, calculated on the server.
    const orderItems = products.map((product) => ({
      product: product._id,
      name: product.name,
      price: getFinalPrice(product),
      quantity: quantities.get(String(product._id)),
    }));

    // Delivery fee, free-delivery rule and minimum order come from the admin Settings page.
    const settings = await getSettings();

    if (!settings.acceptingOrders) {
      return NextResponse.json(
        { message: 'Online ordering is paused right now. Please try again later.' },
        { status: 503 }
      );
    }

    const { subtotal, deliveryFee, total } = calculateTotals({
      items: orderItems,
      orderType,
      settings,
    });

    if (settings.minimumOrder > 0 && subtotal < settings.minimumOrder) {
      return NextResponse.json(
        { message: `The minimum order is ৳${settings.minimumOrder}.` },
        { status: 400 }
      );
    }

    if (!Number.isFinite(total) || total < 0) {
      return NextResponse.json(
        { message: 'Could not calculate the order total.' },
        { status: 400 }
      );
    }

    // Take stock first (atomic, never oversells). If anything fails below it is put back.
    const stock = await reserveStock(orderItems);

    if (!stock.ok) {
      const left = stock.available;
      return NextResponse.json(
        {
          message:
            left > 0
              ? `Sorry, only ${left} of "${stock.productName}" left. Please reduce the quantity.`
              : `Sorry, "${stock.productName}" is out of stock.`,
        },
        { status: 409 }
      );
    }

    // Associate the order with the signed-in customer when a valid session exists.
    // Guest checkout remains available.
    const account = await getCustomerSession({ select: '_id' });

    let order;

    try {
      order = await Order.create({
        customerId: account?._id || null,
        customer: {
          name,
          phone,
          address,
          notes:
            typeof customer.notes === 'string'
              ? customer.notes.trim()
              : '',
        },
        items: orderItems,
        subtotal,
        deliveryFee,
        total,
        orderType,
        paymentMethod,
        paymentStatus: 'pending',
        source: 'website',
        status: 'pending',
        stockReservations: stock.reservations,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      });
    } catch (createError) {
      await restoreStock(stock.reservations);

      // A parallel request with the same key won the race: return its order.
      if (createError?.code === 11000 && idempotencyKey) {
        const existing = await Order.findOne({ idempotencyKey })
          .select('orderNumber subtotal deliveryFee total')
          .lean();
        if (existing) return orderResponse(existing, 200);
      }

      throw createError;
    }

    return orderResponse(order, 201);
  } catch (error) {
    console.error('Create order error:', error);

    return NextResponse.json(
      { message: 'Could not save your order. Please try again.' },
      { status: 500 }
    );
  }
}
