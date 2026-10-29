/**
 * Pure money rules shared by website checkout, manual orders and the POS.
 * No database, no framework: easy to test (see tests/order-totals.test.mjs).
 * Amounts are in taka.
 */

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// Whole, non-negative taka. Anything invalid becomes 0.
export function toMoney(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function calculateDeliveryFee({ orderType, subtotal, deliveryFee = 0, freeDeliveryAbove = 0 }) {
  if (orderType !== 'delivery') return 0;
  const fee = toMoney(deliveryFee);
  const freeFrom = toMoney(freeDeliveryAbove);
  if (freeFrom > 0 && Number(subtotal) >= freeFrom) return 0;
  return fee;
}

/**
 * @param {{ items: {price:number, quantity:number}[], orderType: string, discount?: number,
 *           settings?: {deliveryFee?: number, freeDeliveryAbove?: number} }} input
 */
export function calculateTotals({ items, orderType, discount = 0, settings = {} }) {
  const subtotal = round2(
    items.reduce((sum, item) => sum + Number(item.price) * Math.floor(Number(item.quantity)), 0)
  );

  // A discount can never be negative or bigger than the food total.
  const safeDiscount = Math.min(subtotal, Math.max(0, round2(Number(discount) || 0)));
  const afterDiscount = round2(subtotal - safeDiscount);

  const deliveryFee = calculateDeliveryFee({
    orderType,
    subtotal: afterDiscount,
    deliveryFee: settings.deliveryFee,
    freeDeliveryAbove: settings.freeDeliveryAbove,
  });

  return { subtotal, discount: safeDiscount, deliveryFee, total: round2(afterDiscount + deliveryFee) };
}

/** Cash handling at the counter. */
export function calculateChange(total, tendered) {
  const due = Number(total);
  const paid = Number(tendered);
  if (!Number.isFinite(paid) || paid < due) return { ok: false, change: 0 };
  return { ok: true, change: round2(paid - due) };
}
