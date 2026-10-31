import Order from '@/models/Order';
import Product from '@/models/Product';
import { getFinalPrice } from '@/lib/pricing';
import { reserveStock, restoreStock } from '@/lib/stock';
import { calculateTotals } from '@/lib/order-totals.mjs';

/**
 * Creates the order for a Messenger conversation. Called ONLY after the customer confirmed.
 * Prices, availability, stock and totals are re-checked against the database here.
 *
 * Idempotent: the key is `fb-<psid>-<orderSeq>`, so the same confirmation can never create two orders.
 */
export async function createMessengerOrder(conversation, settings) {
  const idempotencyKey = `fb-${conversation.psid}-${conversation.orderSeq}`;

  const existing = await Order.findOne({ idempotencyKey }).select('orderNumber total').lean();
  if (existing) return { ok: true, orderNumber: existing.orderNumber, total: existing.total };

  const ids = conversation.cart.map((line) => line.productId);
  const products = await Product.find({ _id: { $in: ids }, isAvailable: true }).lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  const items = [];
  for (const line of conversation.cart) {
    const product = byId.get(line.productId);
    if (!product) return { ok: false, reason: 'unavailable', productId: line.productId, productName: line.name, available: 0 };
    items.push({ product: product._id, name: product.name, price: getFinalPrice(product), quantity: Math.min(99, line.quantity) });
  }
  if (items.length === 0) return { ok: false, reason: 'error' };

  const totals = calculateTotals({ items, orderType: 'delivery', settings });
  if (Math.abs(totals.total - Number(conversation.shownTotal)) > 0.01) {
    return { ok: false, reason: 'price_changed', total: totals.total };
  }

  const stock = await reserveStock(items);
  if (!stock.ok) {
    return { ok: false, reason: 'stock', productId: stock.productId, productName: stock.productName, available: stock.available };
  }

  try {
    const order = await Order.create({
      customer: {
        name: conversation.customer.name,
        phone: conversation.customer.phone,
        address: conversation.customer.address,
        notes: conversation.customer.notes || '',
      },
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      deliveryFee: totals.deliveryFee,
      total: totals.total,
      source: 'facebook',
      orderType: 'delivery',
      status: 'pending',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      sourceReference: `messenger:${conversation.psid}`,
      idempotencyKey,
      stockReservations: stock.reservations,
      statusHistory: [{ status: 'pending', changedAt: new Date(), changedBy: 'messenger', note: 'Ordered via Facebook Messenger' }],
    });
    return { ok: true, orderNumber: order.orderNumber, total: order.total };
  } catch (error) {
    await restoreStock(stock.reservations);
    if (error?.code === 11000) {
      const duplicate = await Order.findOne({ idempotencyKey }).select('orderNumber total').lean();
      if (duplicate) return { ok: true, orderNumber: duplicate.orderNumber, total: duplicate.total };
    }
    console.error('Messenger order creation failed:', error.message);
    return { ok: false, reason: 'error' };
  }
}
