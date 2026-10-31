import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBdPhone, parseOrderText } from '../src/lib/messenger-parser.mjs';
import { appSecretProof, safeEqual, signBody, verifySignature } from '../src/lib/messenger-security.mjs';
import { IDLE_RESET_MS, applyOrderResult, money, newConversation, step } from '../src/lib/messenger-bot.mjs';

const products = [
  { id: '1', name: 'Chicken Burger', price: 250, category: 'Burgers', available: true },
  { id: '2', name: 'Beef Burger', price: 300, category: 'Burgers', available: true },
  { id: '3', name: 'Coke', price: 60, category: 'Drinks', available: true },
  { id: '4', name: 'Coke Zero', price: 70, category: 'Drinks', available: true },
  { id: '5', name: 'Pizza', price: 500, category: 'Mains', available: false },
];
const settings = { restaurantName: 'Test Kitchen', deliveryFee: 60, freeDeliveryAbove: 0, minimumOrder: 0 };
const NOW = new Date('2026-10-30T10:00:00Z');
const text = (value) => ({ kind: 'text', text: value, payload: null });
const tap = (payload) => ({ kind: 'text', text: '', payload });

function run(conv, input, at = NOW) {
  return step(conv, input, { products, settings, now: at });
}

// ---------- security ----------
test('signature: valid, tampered, missing, malformed', () => {
  const body = '{"object":"page"}';
  const header = signBody(body, 'secret');
  assert.equal(verifySignature(body, header, 'secret'), true);
  assert.equal(verifySignature(`${body} `, header, 'secret'), false);
  assert.equal(verifySignature(body, header, 'other'), false);
  assert.equal(verifySignature(body, undefined, 'secret'), false);
  assert.equal(verifySignature(body, 'sha256=abc', 'secret'), false);
  assert.equal(verifySignature(body, 'md5=abc', 'secret'), false);
  assert.equal(verifySignature(body, header, ''), false);
});

test('safeEqual and appSecretProof', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
  assert.equal(safeEqual(undefined, 'x'), false);
  assert.match(appSecretProof('token', 'secret'), /^[a-f0-9]{64}$/);
});

// ---------- parser ----------
test('phone numbers', () => {
  assert.equal(normalizeBdPhone('01712345678'), '01712345678');
  assert.equal(normalizeBdPhone('+8801712345678'), '01712345678');
  assert.equal(normalizeBdPhone('017-1234 5678'), '01712345678');
  assert.equal(normalizeBdPhone('০১৭১২৩৪৫৬৭৮'), '01712345678');
  assert.equal(normalizeBdPhone('0121234567'), null);
  assert.equal(normalizeBdPhone('12345'), null);
  assert.equal(normalizeBdPhone('abc'), null);
});

test('parses quantities and names', () => {
  const r = parseOrderText('2 chicken burger, 1 coke', products);
  assert.deepEqual(r.items.map((i) => [i.product.id, i.quantity]), [['1', 2], ['3', 1]]);
  assert.deepEqual(r.notFound, []);
});

test('quantity styles: trailing, x, words, Bangla digits, "and"', () => {
  assert.deepEqual(parseOrderText('coke x3', products).items.map((i) => i.quantity), [3]);
  assert.deepEqual(parseOrderText('2x chicken burger', products).items.map((i) => i.quantity), [2]);
  assert.deepEqual(parseOrderText('two beef burger', products).items.map((i) => i.quantity), [2]);
  assert.deepEqual(parseOrderText('২ coke', products).items.map((i) => i.quantity), [2]);
  assert.equal(parseOrderText('chicken burger and coke', products).items.length, 2);
  assert.equal(parseOrderText('I want a chicken burger please', products).items[0].product.id, '1');
});

test('same item twice is merged; quantity is capped', () => {
  const r = parseOrderText('1 coke, 2 coke', products);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].quantity, 3);
  assert.equal(parseOrderText('500 coke', products).items[0].quantity, 99);
});

test('ambiguous, unavailable, not found', () => {
  const ambiguous = parseOrderText('burger', products);
  assert.equal(ambiguous.items.length, 0);
  assert.deepEqual(ambiguous.ambiguous[0].options.sort(), ['Beef Burger', 'Chicken Burger']);
  // "coke" is an exact match, so it is NOT ambiguous with "Coke Zero"
  assert.equal(parseOrderText('coke', products).items[0].product.id, '3');
  const unavailable = parseOrderText('pizza', products);
  assert.deepEqual(unavailable.unavailable, ['Pizza']);
  assert.equal(unavailable.items.length, 0);
  assert.deepEqual(parseOrderText('sushi', products).notFound, ['sushi']);
  assert.equal(parseOrderText('', products).items.length, 0);
});

// ---------- conversation ----------
test('full ordering flow, with order created only after CONFIRM', () => {
  let conv = newConversation('1234567');

  let r = run(conv, text('hi'));
  assert.match(r.replies[0].text, /Welcome to Test Kitchen/);

  r = run(r.conversation, text('2 chicken burger, 1 coke'));
  assert.equal(r.conversation.state, 'ordering');
  assert.equal(r.conversation.cart.length, 2);
  assert.match(r.replies[0].text, /Subtotal: ৳560/);

  r = run(r.conversation, tap('CHECKOUT'));
  assert.equal(r.conversation.state, 'ask_name');

  r = run(r.conversation, text('Rahim Uddin'));
  assert.equal(r.conversation.state, 'ask_phone');

  r = run(r.conversation, text('12345')); // invalid -> stays
  assert.equal(r.conversation.state, 'ask_phone');
  assert.match(r.replies[0].text, /01712345678/);

  r = run(r.conversation, text('+8801712345678'));
  assert.equal(r.conversation.customer.phone, '01712345678');

  r = run(r.conversation, text('House 5, Road 3, Khulshi'));
  assert.equal(r.conversation.state, 'ask_notes');

  r = run(r.conversation, tap('SKIP'));
  assert.equal(r.conversation.state, 'confirm');
  assert.equal(r.conversation.shownTotal, 620); // 560 + 60 delivery
  assert.match(r.replies[0].text, /Total: ৳620/);
  assert.equal(r.action, null); // nothing is created yet

  // anything else in "confirm" does NOT create an order
  r = run(r.conversation, text('thanks'));
  assert.equal(r.action, null);

  r = run(r.conversation, tap('CONFIRM'));
  assert.deepEqual(r.action, { type: 'create_order' });

  const done = applyOrderResult(r.conversation, { ok: true, orderNumber: 'ORD-1', total: 620 }, { products, settings });
  assert.equal(done.conversation.state, 'idle');
  assert.equal(done.conversation.cart.length, 0);
  assert.equal(done.conversation.orderSeq, 1);
  assert.match(done.replies[0].text, /ORD-1/);
});

test('typing "confirm" as text also confirms, but only in the confirm state', () => {
  let conv = newConversation('1234567');
  let r = run(conv, text('1 coke'));
  r = run(r.conversation, text('confirm')); // not in confirm state: acts as checkout
  assert.equal(r.conversation.state, 'ask_name');
  assert.equal(r.action, null);
});

test('cancel clears the cart and state', () => {
  let r = run(newConversation('1234567'), text('2 coke'));
  r = run(r.conversation, text('cancel'));
  assert.equal(r.conversation.cart.length, 0);
  assert.equal(r.conversation.state, 'idle');
});

test('remove an item from the cart', () => {
  let r = run(newConversation('1234567'), text('2 chicken burger, 1 coke'));
  r = run(r.conversation, text('remove burger'));
  assert.deepEqual(r.conversation.cart.map((l) => l.productId), ['3']);
  r = run(r.conversation, text('remove sushi'));
  assert.equal(r.conversation.cart.length, 1);
});

test('three misunderstood messages hand over to a person, then the bot is silent', () => {
  let r = run(newConversation('1234567'), text('asdf'));
  assert.equal(r.conversation.needsHuman, false);
  r = run(r.conversation, text('qwer'));
  r = run(r.conversation, text('zxcv'));
  assert.equal(r.conversation.needsHuman, true);
  r = run(r.conversation, text('hello?'));
  assert.deepEqual(r.replies, []); // silent
  r = run(r.conversation, text('menu')); // customer asks for the bot again
  assert.equal(r.conversation.needsHuman, false);
  assert.match(r.replies[0].text, /menu/i);
});

test('HUMAN keyword hands over immediately', () => {
  const r = run(newConversation('1234567'), text('human'));
  assert.equal(r.conversation.needsHuman, true);
});

test('attachments get a clear fallback', () => {
  const r = run(newConversation('1234567'), { kind: 'attachment', text: '', payload: null });
  assert.match(r.replies[0].text, /only read text/);
});

test('an unavailable-only message is not counted as a miss', () => {
  const r = run(newConversation('1234567'), text('pizza'));
  assert.equal(r.conversation.misses, 0);
  assert.match(r.replies[0].text, /not available/);
});

test('a half-finished order is dropped after 12 hours', () => {
  let r = run(newConversation('1234567'), text('2 coke'));
  const later = new Date(NOW.getTime() + IDLE_RESET_MS + 1000);
  r = run(r.conversation, text('hello'), later);
  assert.equal(r.conversation.cart.length, 0);
  assert.equal(r.conversation.state, 'idle');
});

test('minimum order is enforced at checkout', () => {
  let r = step(newConversation('1234567'), text('1 coke'), { products, settings: { ...settings, minimumOrder: 200 }, now: NOW });
  r = step(r.conversation, tap('CHECKOUT'), { products, settings: { ...settings, minimumOrder: 200 }, now: NOW });
  assert.equal(r.conversation.state, 'ordering');
  assert.match(r.replies[0].text, /minimum order is ৳200/);
});

test('a product that became unavailable is removed at checkout', () => {
  let r = run(newConversation('1234567'), text('1 coke, 1 chicken burger'));
  const changed = products.map((p) => (p.id === '3' ? { ...p, available: false } : p));
  r = step(r.conversation, tap('CHECKOUT'), { products: changed, settings, now: NOW });
  assert.deepEqual(r.conversation.cart.map((l) => l.productId), ['1']);
  assert.match(r.replies[0].text, /Coke is not available/);
});

test('server outcomes: price changed, out of stock, error', () => {
  const ctx = { products, settings };
  let r = run(newConversation('1234567'), text('2 coke'));
  const conv = { ...r.conversation, state: 'confirm', shownTotal: 180, customer: { name: 'A B', phone: '01712345678', address: 'Somewhere 12', notes: '' } };

  const changed = applyOrderResult(conv, { ok: false, reason: 'price_changed', total: 200 }, ctx);
  assert.equal(changed.conversation.state, 'confirm');
  assert.equal(changed.conversation.shownTotal, 200);
  assert.match(changed.replies[0].text, /changed/);

  const stock = applyOrderResult(conv, { ok: false, reason: 'stock', productId: '3', productName: 'Coke', available: 1 }, ctx);
  assert.equal(stock.conversation.cart[0].quantity, 1);
  assert.equal(stock.conversation.state, 'ordering');

  const gone = applyOrderResult(conv, { ok: false, reason: 'unavailable', productId: '3', productName: 'Coke', available: 0 }, ctx);
  assert.equal(gone.conversation.cart.length, 0);
  assert.equal(gone.conversation.state, 'idle');

  const failed = applyOrderResult(conv, { ok: false, reason: 'error' }, ctx);
  assert.equal(failed.conversation.state, 'confirm');
});

test('long menus are split into chunks under the Messenger limit', () => {
  const many = Array.from({ length: 120 }, (_, i) => ({ id: `p${i}`, name: `Item number ${i} with a long name`, price: 100 + i, category: `Cat ${i % 7}`, available: true }));
  const r = step(newConversation('1234567'), text('menu'), { products: many, settings, now: NOW });
  assert.ok(r.replies.length > 1);
  assert.ok(r.replies.every((reply) => reply.text.length <= 2000));
  assert.ok(r.replies.slice(0, -1).every((reply) => !reply.quickReplies));
  assert.ok(r.replies.at(-1).quickReplies.length > 0);
});

test('money formatting', () => {
  assert.equal(money(1234.5), '৳1,234.5');
  assert.equal(money(60), '৳60');
});
