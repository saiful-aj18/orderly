import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { getFinalPrice } from '@/lib/pricing';
import { getSettings } from '@/lib/settings';
import { reserveStock, restoreStock } from '@/lib/stock';
import { calculateChange, calculateTotals } from '@/lib/order-totals.mjs';

export const runtime = 'nodejs';

const ORDER_TYPES = ['dine-in', 'takeaway', 'delivery'];
// "pos" = counter. The others are manual entry for orders that arrived another way (e.g. a Facebook chat the bot could not handle).
const SOURCES = ['pos', 'facebook', 'phone', 'whatsapp'];
const PAYMENT_METHODS = ['cash', 'card', 'mobile_banking', 'other', 'cod'];

function bad(message, status = 400) {
  return NextResponse.json({ message }, { status });
}

/**
 * Counter order. Every price and total is calculated here from the database,
 * never from the browser. The cashier is taken from the admin session.
 */
export async function POST(request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return bad('Add at least one item.');
    }

    const orderType = body.orderType === undefined ? 'dine-in' : body.orderType;
    if (!ORDER_TYPES.includes(orderType)) return bad('Invalid order type.');

    const source = body.source === undefined ? 'pos' : body.source;
    if (!SOURCES.includes(source)) return bad('Invalid order source.');

    const paymentMethod = body.paymentMethod === undefined ? 'cash' : body.paymentMethod;
    if (!PAYMENT_METHODS.includes(paymentMethod)) return bad('Invalid payment method.');
    // Pay-on-delivery only makes sense for delivery orders.
    if (paymentMethod === 'cod' && orderType !== 'delivery') return bad('Cash on delivery is only for delivery orders.');

    const rawCustomer = body.customer && typeof body.customer === 'object' ? body.customer : {};
    const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
    let name = text(rawCustomer.name, 100);
    let phone = text(rawCustomer.phone, 30);
    let address = text(rawCustomer.address, 500);
    const notes = text(rawCustomer.notes, 1000);

    if (orderType === 'delivery') {
      if (name.length < 2 || phone.length < 7 || address.length < 5) {
        return bad('Delivery orders need the customer name, phone and address.');
      }
    } else {
      name = name || 'Walk-in customer';
      phone = phone || '-';
      address = address || 'N/A';
    }

    const tableNumber = orderType === 'dine-in' ? text(body.tableNumber, 20) : '';

    const discountInput = body.discount === undefined || body.discount === '' ? 0 : Number(body.discount);
    if (!Number.isFinite(discountInput) || discountInput < 0) return bad('Discount must be zero or more.');

    const rawKey = request.headers.get('idempotency-key') || body.idempotencyKey;
    let idempotencyKey;
    if (rawKey) {
      if (typeof rawKey !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(rawKey)) return bad('Invalid idempotency key.');
      idempotencyKey = rawKey;
    }

    const quantities = new Map();
    for (const item of body.items) {
      const id = item?.productId;
      const quantity = item?.quantity;
      if (typeof id !== 'string' || !mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return bad('Invalid product or quantity.');
      }
      quantities.set(id, (quantities.get(id) || 0) + quantity);
      if (quantities.get(id) > 99) return bad('Maximum quantity per product is 99.');
    }

    await connectDB();

    const replay = (order, status) =>
      NextResponse.json(
        { success: true, orderId: String(order._id), orderNumber: order.orderNumber, total: order.total, changeDue: order.changeDue || 0 },
        { status }
      );

    if (idempotencyKey) {
      const existing = await Order.findOne({ idempotencyKey }).select('orderNumber total changeDue').lean();
      if (existing) return replay(existing, 200);
    }

    const products = await Product.find({ _id: { $in: [...quantities.keys()] }, isAvailable: true }).lean();
    if (products.length !== quantities.size) return bad('One or more products are unavailable.');

    const items = products.map((product) => ({
      product: product._id,
      name: product.name,
      price: getFinalPrice(product),
      quantity: quantities.get(String(product._id)),
    }));

    const settings = await getSettings();
    const totals = calculateTotals({ items, orderType, discount: discountInput, settings });
    if (totals.discount + 0.01 < discountInput) return bad('The discount cannot be more than the food total.');

    // Cash: the till needs to know the change. Other methods are recorded as paid in full.
    let amountTendered;
    let changeDue;
    if (paymentMethod === 'cash') {
      const tendered = body.amountTendered === undefined || body.amountTendered === '' ? totals.total : Number(body.amountTendered);
      const change = calculateChange(totals.total, tendered);
      if (!change.ok) return bad('The cash received is less than the total.');
      amountTendered = tendered;
      changeDue = change.change;
    }

    const stock = await reserveStock(items);
    if (!stock.ok) {
      return bad(stock.available > 0 ? `Only ${stock.available} of "${stock.productName}" left.` : `"${stock.productName}" is out of stock.`, 409);
    }

    const now = new Date();
    const cashier = String(admin.email || 'admin');
    const paid = paymentMethod !== 'cod';

    let order;
    try {
      order = await Order.create({
        customer: { name, phone, address, notes },
        items,
        subtotal: totals.subtotal,
        discount: totals.discount,
        deliveryFee: totals.deliveryFee,
        total: totals.total,
        source,
        orderType,
        // The kitchen can start straight away: a counter order is already confirmed.
        status: 'confirmed',
        paymentMethod,
        paymentStatus: paid ? 'paid' : 'pending',
        paidAt: paid ? now : undefined,
        cashier,
        tableNumber,
        amountTendered,
        changeDue,
        stockReservations: stock.reservations,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        statusHistory: [
          { status: 'confirmed', changedAt: now, changedBy: cashier, note: source === 'pos' ? 'Counter (POS) order' : `Manual ${source} order` },
          ...(paid ? [{ status: 'payment_paid', changedAt: now, changedBy: cashier, note: `Paid by ${paymentMethod}` }] : []),
        ],
      });
    } catch (createError) {
      await restoreStock(stock.reservations);
      if (createError?.code === 11000 && idempotencyKey) {
        const existing = await Order.findOne({ idempotencyKey }).select('orderNumber total changeDue').lean();
        if (existing) return replay(existing, 200);
      }
      throw createError;
    }

    return replay(order, 201);
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('POS order failed:', error);
    return bad(unauthorized ? 'Admin authentication required.' : 'Could not create the order.', unauthorized ? 401 : 500);
  }
}
