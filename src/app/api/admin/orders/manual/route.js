import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { getFinalPrice } from '@/lib/pricing';
import { reserveStock, restoreStock } from '@/lib/stock';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    if (!body || !body.customer || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return NextResponse.json({ message: 'Customer details and order items are required.' }, { status: 400 });
    }
    const source = ['facebook', 'pos', 'phone', 'whatsapp'].includes(body.source) ? body.source : null;
    const orderType = ['delivery', 'takeaway', 'dine-in'].includes(body.orderType) ? body.orderType : 'delivery';
    const paymentMethod = ['cod', 'cash', 'sslcommerz', 'mobile_banking', 'other'].includes(body.paymentMethod) ? body.paymentMethod : 'cod';
    const name = String(body.customer.name || '').trim();
    const phone = String(body.customer.phone || '').trim();
    const address = String(body.customer.address || (orderType !== 'delivery' ? 'N/A' : '')).trim();
    if (!source || name.length < 2 || name.length > 100 || phone.length < 7 || phone.length > 30 || (orderType === 'delivery' && address.length < 5)) {
      return NextResponse.json({ message: 'Invalid source or customer details.' }, { status: 400 });
    }
    const quantities = new Map();
    for (const item of body.items) {
      const id = item?.productId || item?._id || item?.product;
      const quantity = item?.quantity;
      if (typeof id !== 'string' || !mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return NextResponse.json({ message: 'Invalid product or quantity.' }, { status: 400 });
      }
      quantities.set(id, (quantities.get(id) || 0) + quantity);
      if (quantities.get(id) > 99) return NextResponse.json({ message: 'Maximum quantity per product is 99.' }, { status: 400 });
    }
    await connectDB();
    const products = await Product.find({ _id: { $in: [...quantities.keys()] }, isAvailable: true }).lean();
    if (products.length !== quantities.size) return NextResponse.json({ message: 'One or more products are unavailable.' }, { status: 400 });
    const items = products.map((product) => ({ product: product._id, name: product.name, price: getFinalPrice(product), quantity: quantities.get(String(product._id)) }));
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const feeInput = Number(process.env.DELIVERY_FEE || 0);
    const deliveryFee = orderType === 'delivery' && Number.isFinite(feeInput) && feeInput >= 0 ? feeInput : 0;
    // Deduct stock atomically; an item that is sold out stops the order.
    const stock = await reserveStock(items);
    if (!stock.ok) {
      return NextResponse.json(
        { message: stock.available > 0 ? `Only ${stock.available} of "${stock.productName}" left.` : `"${stock.productName}" is out of stock.` },
        { status: 409 }
      );
    }
    let order;
    try {
      order = await Order.create({
        customer: { name, phone, address, notes: String(body.customer.notes || '').slice(0, 1000) },
        items, subtotal, deliveryFee, total: subtotal + deliveryFee, source, orderType,
        paymentMethod, paymentStatus: 'pending', status: 'pending',
        stockReservations: stock.reservations,
        statusHistory: [{ status: 'pending', changedAt: new Date(), changedBy: String(admin.email || 'admin') }],
      });
    } catch (createError) {
      await restoreStock(stock.reservations);
      throw createError;
    }
    return NextResponse.json({ success: true, orderId: order._id, orderNumber: order.orderNumber, total: order.total }, { status: 201 });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    console.error('Manual order creation failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not create manual order.' }, { status: unauthorized ? 401 : 500 });
  }
}
