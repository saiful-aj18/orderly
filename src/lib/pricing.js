/**
 * One place for discount math. Used by the storefront, cart AND the order API,
 * so the price a customer sees is always the price the server charges.
 *
 * Product shape: { price: <original price>, discountPercent: 0-90 }
 */

export const MAX_DISCOUNT = 90;

// Safe 0-90 integer. Anything invalid becomes 0 (no discount).
export function normalizeDiscount(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, MAX_DISCOUNT);
}

// Final (discounted) price, rounded to whole taka.
export function getFinalPrice(product) {
  const price = Number(product?.price);
  if (!Number.isFinite(price) || price < 0) return 0;

  const discount = normalizeDiscount(product?.discountPercent);
  if (!discount) return price;

  return Math.max(0, Math.round(price * (1 - discount / 100)));
}

export function hasDiscount(product) {
  return normalizeDiscount(product?.discountPercent) > 0;
}