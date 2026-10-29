import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSettings } from '../src/lib/settings-validation.mjs';

test('accepts valid partial settings and trims text', () => {
  const r = sanitizeSettings({ restaurantName: '  Orderly Kitchen ', deliveryFee: '60', acceptingOrders: false });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { restaurantName: 'Orderly Kitchen', deliveryFee: 60, acceptingOrders: false });
});

test('ignores unknown fields (no mass assignment)', () => {
  const r = sanitizeSettings({ restaurantName: 'X', role: 'admin', $set: { a: 1 } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { restaurantName: 'X' });
});

test('rejects bad values', () => {
  assert.equal(sanitizeSettings({ restaurantName: '   ' }).ok, false);
  assert.equal(sanitizeSettings({ restaurantName: 123 }).ok, false);
  assert.equal(sanitizeSettings({ deliveryFee: -1 }).ok, false);
  assert.equal(sanitizeSettings({ deliveryFee: 'abc' }).ok, false);
  assert.equal(sanitizeSettings({ deliveryFee: '' }).ok, false);
  assert.equal(sanitizeSettings({ minimumOrder: 9999999 }).ok, false);
  assert.equal(sanitizeSettings({ acceptingOrders: 'yes' }).ok, false);
  assert.equal(sanitizeSettings(null).ok, false);
  assert.equal(sanitizeSettings([]).ok, false);
});
