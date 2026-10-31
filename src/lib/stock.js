/**
 * Atomic stock handling.
 *
 * reserveStock():  deducts stock for tracked products with ONE conditional update per item
 *                  (stock >= quantity), so two simultaneous orders can never oversell.
 *                  If any item fails, everything already deducted is put back.
 * releaseStock():  gives stock back for an order (cancel / reject). It "claims" the
 *                  reservation list first, so calling it twice never adds stock twice.
 */
import mongoose from 'mongoose';
import Product from '@/models/Product';
import Order from '@/models/Order';
import { invalidateProducts } from '@/lib/products';

function safeInvalidate() {
  try { invalidateProducts(); } catch { /* not in a request context (e.g. a script) */ }
}

export async function restoreStock(reservations) {
  for (const item of reservations || []) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
  }
  if (reservations?.length) safeInvalidate();
}

/**
 * @param {{ product: any, quantity: number }[]} items
 * @returns {Promise<{ok: true, reservations: {product: any, quantity: number}[]} | {ok: false, productId: string, productName: string, available: number}>}
 */
export async function reserveStock(items) {
  const reservations = [];

  for (const item of items) {
    if (!item.product) continue;

    const result = await Product.updateOne(
      { _id: item.product, trackStock: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }
    );

    if (result.modifiedCount === 1) {
      reservations.push({ product: item.product, quantity: item.quantity });
      continue;
    }

    // Nothing was deducted: either the product does not track stock (fine)
    // or there is not enough of it left.
    const product = await Product.findById(item.product).select('name trackStock stock').lean();
    if (product?.trackStock) {
      await restoreStock(reservations);
      return { ok: false, productId: String(item.product), productName: product.name, available: Math.max(0, Number(product.stock) || 0) };
    }
  }

  if (reservations.length) safeInvalidate();
  return { ok: true, reservations };
}

export async function releaseStock(orderId) {
  if (!mongoose.isValidObjectId(orderId)) return;

  // Claim the reservation list so a repeated call finds nothing left to give back.
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, 'stockReservations.0': { $exists: true } },
    { $set: { stockReservations: [] } },
    { new: false }
  ).select('stockReservations').lean();

  if (claimed?.stockReservations?.length) {
    await restoreStock(claimed.stockReservations);
  }
}
