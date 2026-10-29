import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateChange, calculateDeliveryFee, calculateTotals, toMoney } from '../src/lib/order-totals.mjs';

test('toMoney rounds and rejects bad values', () => {
  assert.equal(toMoney(10.6), 11);
  assert.equal(toMoney(-5), 0);
  assert.equal(toMoney('abc'), 0);
  assert.equal(toMoney(undefined), 0);
});

test('delivery fee applies only to delivery orders', () => {
  assert.equal(calculateDeliveryFee({ orderType: 'delivery', subtotal: 300, deliveryFee: 60 }), 60);
  assert.equal(calculateDeliveryFee({ orderType: 'takeaway', subtotal: 300, deliveryFee: 60 }), 0);
  assert.equal(calculateDeliveryFee({ orderType: 'dine-in', subtotal: 300, deliveryFee: 60 }), 0);
});

test('free delivery above a threshold', () => {
  const base = { orderType: 'delivery', deliveryFee: 60, freeDeliveryAbove: 1000 };
  assert.equal(calculateDeliveryFee({ ...base, subtotal: 999 }), 60);
  assert.equal(calculateDeliveryFee({ ...base, subtotal: 1000 }), 0);
  assert.equal(calculateDeliveryFee({ ...base, subtotal: 5000 }), 0);
  // 0 means "no free-delivery rule"
  assert.equal(calculateDeliveryFee({ orderType: 'delivery', subtotal: 99999, deliveryFee: 60, freeDeliveryAbove: 0 }), 60);
});

test('totals: subtotal, discount, delivery fee', () => {
  const t = calculateTotals({
    items: [{ price: 250, quantity: 2 }, { price: 120, quantity: 1 }],
    orderType: 'delivery',
    discount: 20,
    settings: { deliveryFee: 60 },
  });
  assert.deepEqual(t, { subtotal: 620, discount: 20, deliveryFee: 60, total: 660 });
});

test('discount is clamped to 0..subtotal', () => {
  const items = [{ price: 100, quantity: 1 }];
  assert.equal(calculateTotals({ items, orderType: 'takeaway', discount: 500 }).total, 0);
  assert.equal(calculateTotals({ items, orderType: 'takeaway', discount: -50 }).discount, 0);
  assert.equal(calculateTotals({ items, orderType: 'takeaway', discount: 'x' }).total, 100);
});

test('free delivery uses the amount AFTER the discount', () => {
  const settings = { deliveryFee: 60, freeDeliveryAbove: 1000 };
  const items = [{ price: 1000, quantity: 1 }];
  assert.equal(calculateTotals({ items, orderType: 'delivery', discount: 0, settings }).deliveryFee, 0);
  assert.equal(calculateTotals({ items, orderType: 'delivery', discount: 100, settings }).deliveryFee, 60);
});

test('decimal prices do not drift', () => {
  const t = calculateTotals({ items: [{ price: 0.1, quantity: 3 }], orderType: 'takeaway' });
  assert.equal(t.total, 0.3);
});

test('cash change', () => {
  assert.deepEqual(calculateChange(660, 1000), { ok: true, change: 340 });
  assert.deepEqual(calculateChange(660, 660), { ok: true, change: 0 });
  assert.equal(calculateChange(660, 600).ok, false);
  assert.equal(calculateChange(660, 'abc').ok, false);
});
