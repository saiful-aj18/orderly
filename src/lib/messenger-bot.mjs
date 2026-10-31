/**
 * The Messenger ordering conversation, as a PURE state machine (no database, no network).
 *
 *   step(conversation, input, ctx)  ->  { conversation, replies, action }
 *
 * The webhook handler loads the conversation and the menu, calls step(), saves the result,
 * creates the order when `action.type === 'create_order'` (only after the customer typed/tapped
 * CONFIRM), and finally sends the replies. Keeping this pure makes it easy to test.
 *
 * States: idle -> ordering -> ask_name -> ask_phone -> ask_address -> ask_notes -> confirm -> idle
 */
import { calculateTotals } from './order-totals.mjs';
import { matchCartLines, normalizeBdPhone, normalizeText, parseOrderText } from './messenger-parser.mjs';

export const IDLE_RESET_MS = 12 * 60 * 60 * 1000;
export const MAX_MISSES = 3;
const MAX_CHUNK = 1800;

const PAYLOADS = new Set(['GET_STARTED', 'MENU', 'CART', 'CHECKOUT', 'CANCEL', 'CONFIRM', 'EDIT', 'SKIP', 'HUMAN', 'HELP']);

const WORDS = {
  MENU: ['menu', 'menus', 'items', 'list', 'মেনু'],
  CART: ['cart', 'basket', 'my cart', 'কার্ট'],
  CHECKOUT: ['checkout', 'check out', 'done', 'finish', 'place order', 'order now', 'confirm', 'confirm order'],
  CANCEL: ['cancel', 'cancel order', 'reset', 'start over', 'clear', 'বাতিল'],
  HELP: ['help', 'hi', 'hello', 'hey', 'hlw', 'start', 'হ্যালো', 'হাই', 'salam', 'assalamu alaikum', 'assalamualaikum', 'আসসালামু আলাইকুম'],
  HUMAN: ['human', 'agent', 'support', 'staff', 'person', 'representative', 'call me'],
  YES: ['confirm', 'confirm order', 'yes', 'y', 'ok', 'okay', 'yep', 'ha', 'han', 'হ্যাঁ', 'হা', 'জি'],
  SKIP: ['skip', 'no', 'none', 'nope', 'na', 'no notes', 'না'],
  EDIT: ['edit', 'change', 'back'],
};
const SETS = Object.fromEntries(Object.entries(WORDS).map(([key, list]) => [key, new Set(list.map((word) => normalizeText(word)))]));

const ASK_STATES = new Set(['ask_name', 'ask_phone', 'ask_address', 'ask_notes']);

// ---------- small helpers ----------

export function money(value) {
  const n = Math.round(Number(value) * 100) / 100;
  return `৳${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function newConversation(psid) {
  return {
    psid,
    state: 'idle',
    cart: [],
    customer: { name: '', phone: '', address: '', notes: '' },
    misses: 0,
    needsHuman: false,
    orderSeq: 0,
    shownTotal: 0,
    lastMessageAt: null,
    lastText: '',
  };
}

const clone = (conversation) => ({
  ...conversation,
  cart: conversation.cart.map((line) => ({ ...line })),
  customer: { ...conversation.customer },
});

const qr = (title, payload) => ({ title: title.slice(0, 20), payload });
const QR_MAIN = [qr('Menu', 'MENU'), qr('My cart', 'CART'), qr('Checkout', 'CHECKOUT')];
const QR_CART = [qr('Checkout', 'CHECKOUT'), qr('Menu', 'MENU'), qr('Cancel order', 'CANCEL')];

/** Splits long text at line breaks; quick replies go on the last chunk only. */
export function expandReply(reply) {
  const chunks = [];
  let current = '';
  for (const line of String(reply.text).split('\n')) {
    if ((current + '\n' + line).length > MAX_CHUNK && current) {
      chunks.push(current);
      current = line.slice(0, MAX_CHUNK);
    } else {
      current = current ? `${current}\n${line}` : line.slice(0, MAX_CHUNK);
    }
  }
  if (current) chunks.push(current);
  return chunks.map((text, index) => ({
    text,
    ...(index === chunks.length - 1 && reply.quickReplies?.length ? { quickReplies: reply.quickReplies.slice(0, 13) } : {}),
  }));
}

const result = (conversation, replies, action = null) => ({
  conversation,
  replies: replies.flatMap(expandReply),
  action,
});

function resetOrder(conv) {
  conv.state = 'idle';
  conv.cart = [];
  conv.customer = { ...conv.customer, notes: '' };
  conv.shownTotal = 0;
  conv.misses = 0;
  return conv;
}

/** Cart lines with CURRENT prices; lines whose product is gone or unavailable are dropped and reported. */
function syncCart(conv, products) {
  const byId = new Map(products.map((product) => [product.id, product]));
  const lines = [];
  const removed = [];
  for (const line of conv.cart) {
    const product = byId.get(line.productId);
    if (!product || product.available === false) {
      removed.push(line.name);
      continue;
    }
    lines.push({ productId: line.productId, name: product.name, quantity: line.quantity, price: product.price });
  }
  conv.cart = lines.map(({ productId, name, quantity }) => ({ productId, name, quantity }));
  return { lines, removed };
}

function totalsFor(lines, settings) {
  return calculateTotals({ items: lines, orderType: 'delivery', settings });
}

function cartText(lines, settings) {
  if (lines.length === 0) return 'Your cart is empty.';
  const totals = totalsFor(lines, settings);
  const rows = lines.map((line) => `${line.quantity} × ${line.name} — ${money(line.price * line.quantity)}`);
  return [
    'Your cart:',
    ...rows,
    `Subtotal: ${money(totals.subtotal)}`,
    totals.deliveryFee > 0 ? `Delivery fee: ${money(totals.deliveryFee)} (added at checkout)` : null,
  ].filter(Boolean).join('\n');
}

function menuText(products, settings) {
  const available = products.filter((product) => product.available !== false);
  if (available.length === 0) return 'Sorry, the menu is not available right now. Please try again later.';
  const groups = new Map();
  for (const product of available) {
    const key = product.category || 'Menu';
    groups.set(key, [...(groups.get(key) || []), product]);
  }
  const lines = [`🍽 ${settings.restaurantName || 'Our'} menu`];
  for (const [category, list] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push('', category);
    for (const product of list.sort((a, b) => a.name.localeCompare(b.name))) lines.push(`• ${product.name} — ${money(product.price)}`);
  }
  lines.push('', 'To order, type what you want, for example:', '2 chicken burger, 1 coke');
  return lines.join('\n');
}

const welcomeText = (settings) =>
  [`Welcome to ${settings.restaurantName || 'our restaurant'}! 👋`, 'Type MENU to see our food, or just type your order like:', '2 chicken burger, 1 coke', '', 'Need a person? Type HUMAN.'].join('\n');

function summaryText(conv, lines, settings) {
  const totals = totalsFor(lines, settings);
  return [
    'Please check your order:',
    ...lines.map((line) => `${line.quantity} × ${line.name} — ${money(line.price * line.quantity)}`),
    `Subtotal: ${money(totals.subtotal)}`,
    totals.deliveryFee > 0 ? `Delivery fee: ${money(totals.deliveryFee)}` : null,
    `Total: ${money(totals.total)} (pay cash on delivery)`,
    '',
    `Name: ${conv.customer.name}`,
    `Phone: ${conv.customer.phone}`,
    `Address: ${conv.customer.address}`,
    conv.customer.notes ? `Notes: ${conv.customer.notes}` : null,
    '',
    'Tap CONFIRM to place the order.',
  ].filter((line) => line !== null).join('\n');
}

const QR_CONFIRM = [qr('Confirm order', 'CONFIRM'), qr('Edit cart', 'EDIT'), qr('Cancel order', 'CANCEL')];

// ---------- commands ----------

function detectCommand(input, state) {
  if (input.payload && PAYLOADS.has(input.payload)) return input.payload;
  if (input.kind !== 'text') return null;

  const text = normalizeText(input.text);
  if (!text) return null;

  if (!ASK_STATES.has(state) && /^(remove|delete|বাদ) \S/.test(text)) return 'REMOVE';

  // While we are asking for name / phone / address, only a few exact words are commands.
  if (ASK_STATES.has(state)) {
    if (SETS.CANCEL.has(text)) return 'CANCEL';
    if (SETS.HUMAN.has(text)) return 'HUMAN';
    return null;
  }

  if (state === 'confirm') {
    if (SETS.YES.has(text)) return 'CONFIRM';
    if (SETS.EDIT.has(text)) return 'EDIT';
  }

  for (const key of ['MENU', 'CART', 'CHECKOUT', 'CANCEL', 'HELP', 'HUMAN']) {
    if (SETS[key].has(text)) return key;
  }
  return null;
}

function beginCheckout(conv, products, settings) {
  const { lines, removed } = syncCart(conv, products);
  const notices = removed.length ? [`Sorry, ${removed.join(', ')} ${removed.length > 1 ? 'are' : 'is'} not available now, so I removed ${removed.length > 1 ? 'them' : 'it'}.`] : [];

  if (lines.length === 0) {
    conv.state = 'idle';
    return result(conv, [...notices.map((text) => ({ text })), { text: 'Your cart is empty. Type MENU to see our food.', quickReplies: [qr('Menu', 'MENU')] }]);
  }

  const totals = totalsFor(lines, settings);
  if (settings.minimumOrder > 0 && totals.subtotal < settings.minimumOrder) {
    conv.state = 'ordering';
    return result(conv, [
      ...notices.map((text) => ({ text })),
      { text: `The minimum order is ${money(settings.minimumOrder)}. Your food total is ${money(totals.subtotal)}. Please add more items.`, quickReplies: [qr('Menu', 'MENU'), qr('My cart', 'CART')] },
    ]);
  }

  conv.state = 'ask_name';
  conv.misses = 0;
  return result(conv, [...notices.map((text) => ({ text })), { text: "Great! What's your full name?", quickReplies: [qr('Cancel order', 'CANCEL')] }]);
}

function fallback(conv, parsedProblems) {
  conv.misses += 1;
  if (conv.misses >= MAX_MISSES) {
    conv.needsHuman = true;
    return result(conv, [{ text: "I'm having trouble understanding. I've asked our team to help you; someone will reply here soon. 🙏\n(Type MENU any time to use the ordering assistant again.)", quickReplies: [qr('Menu', 'MENU')] }]);
  }
  return result(conv, [
    ...parsedProblems,
    { text: "Sorry, I couldn't understand that.\nType MENU to see our food, or send your order like:\n2 chicken burger, 1 coke\nType HUMAN to talk to a person.", quickReplies: [qr('Menu', 'MENU'), qr('Talk to a person', 'HUMAN')] },
  ]);
}

// ---------- the state machine ----------

/**
 * @param {object} conversation  plain object (see newConversation)
 * @param {{kind: 'text'|'postback'|'attachment'|'unsupported', text?: string, payload?: string|null}} input
 * @param {{products: {id: string, name: string, price: number, category?: string, available?: boolean}[], settings: object, now?: Date}} ctx
 */
export function step(conversation, input, ctx) {
  const { products, settings, now = new Date() } = ctx;
  let conv = clone(conversation);

  if (conv.state !== 'idle' && conv.lastMessageAt && now.getTime() - new Date(conv.lastMessageAt).getTime() > IDLE_RESET_MS) {
    conv = resetOrder(conv);
  }
  conv.lastMessageAt = now;
  conv.lastText = String(input.text || '').slice(0, 300);

  const command = detectCommand(input, conv.state);

  // A person is handling this chat: stay silent unless the customer asks for the bot again.
  if (conv.needsHuman && !['MENU', 'CANCEL', 'GET_STARTED'].includes(command)) return result(conv, []);

  if (input.kind !== 'text' && input.kind !== 'postback') {
    return result(conv, [{ text: 'Sorry, I can only read text messages. Please type your order, or type MENU.', quickReplies: [qr('Menu', 'MENU'), qr('Talk to a person', 'HUMAN')] }]);
  }

  switch (command) {
    case 'GET_STARTED':
    case 'HELP':
      conv.needsHuman = false;
      conv.misses = 0;
      return result(conv, [{ text: welcomeText(settings), quickReplies: QR_MAIN }]);

    case 'MENU':
      conv.needsHuman = false;
      conv.misses = 0;
      if (ASK_STATES.has(conv.state) || conv.state === 'confirm') conv.state = 'ordering';
      return result(conv, [{ text: menuText(products, settings), quickReplies: QR_MAIN }]);

    case 'CART': {
      const { lines } = syncCart(conv, products);
      return result(conv, [{ text: cartText(lines, settings), quickReplies: lines.length ? QR_CART : [qr('Menu', 'MENU')] }]);
    }

    case 'CANCEL':
      conv.needsHuman = false;
      resetOrder(conv);
      return result(conv, [{ text: 'Your order has been cancelled. Type MENU whenever you want to order again.', quickReplies: [qr('Menu', 'MENU')] }]);

    case 'HUMAN':
      conv.needsHuman = true;
      return result(conv, [{ text: 'OK! A member of our team will reply here soon. 🙏\n(Type MENU any time to use the ordering assistant again.)', quickReplies: [qr('Menu', 'MENU')] }]);

    case 'EDIT': {
      conv.state = 'ordering';
      const { lines } = syncCart(conv, products);
      return result(conv, [{ text: `${cartText(lines, settings)}\n\nAdd more items, or type "remove burger" to remove one.`, quickReplies: lines.length ? QR_CART : [qr('Menu', 'MENU')] }]);
    }

    case 'CHECKOUT':
      return beginCheckout(conv, products, settings);

    case 'CONFIRM':
      if (conv.state === 'confirm') return result(conv, [], { type: 'create_order' });
      if (conv.cart.length) return beginCheckout(conv, products, settings);
      return result(conv, [{ text: 'Your cart is empty. Type MENU to see our food.', quickReplies: [qr('Menu', 'MENU')] }]);

    case 'REMOVE': {
      const target = normalizeText(input.text).replace(/^(remove|delete|বাদ) /, '');
      const indexes = matchCartLines(target, conv.cart);
      if (indexes.length !== 1) {
        return result(conv, [{ text: indexes.length ? 'That matches more than one item. Please type the full name.' : `I couldn't find that in your cart.\n${cartText(syncCart(conv, products).lines, settings)}`, quickReplies: QR_CART }]);
      }
      const [removed] = conv.cart.splice(indexes[0], 1);
      if (conv.cart.length === 0) conv.state = 'idle';
      else if (conv.state === 'confirm') conv.state = 'ordering';
      const { lines } = syncCart(conv, products);
      return result(conv, [{ text: `Removed ${removed.name}.\n${cartText(lines, settings)}`, quickReplies: lines.length ? QR_CART : [qr('Menu', 'MENU')] }]);
    }

    default:
      break;
  }

  // ----- free text, depending on the state -----
  const text = String(input.text || '').trim();

  switch (conv.state) {
    case 'ask_name': {
      if (text.length < 2 || text.length > 100 || !/\p{L}/u.test(text)) {
        return result(conv, [{ text: 'Please type your full name (at least 2 letters).', quickReplies: [qr('Cancel order', 'CANCEL')] }]);
      }
      conv.customer.name = text;
      conv.state = 'ask_phone';
      return result(conv, [{ text: `Thanks, ${text}! What's your mobile number? (for example 01712345678)`, quickReplies: [qr('Cancel order', 'CANCEL')] }]);
    }

    case 'ask_phone': {
      const phone = normalizeBdPhone(text);
      if (!phone) return result(conv, [{ text: "That doesn't look like a Bangladesh mobile number. Please type it like 01712345678.", quickReplies: [qr('Cancel order', 'CANCEL')] }]);
      conv.customer.phone = phone;
      conv.state = 'ask_address';
      return result(conv, [{ text: 'What is your full delivery address? (house, road, area)', quickReplies: [qr('Cancel order', 'CANCEL')] }]);
    }

    case 'ask_address': {
      if (text.length < 5 || text.length > 300) return result(conv, [{ text: 'Please type your full delivery address (5–300 characters).', quickReplies: [qr('Cancel order', 'CANCEL')] }]);
      conv.customer.address = text;
      conv.state = 'ask_notes';
      return result(conv, [{ text: 'Any delivery instructions or notes for the kitchen? (or tap Skip)', quickReplies: [qr('Skip', 'SKIP'), qr('Cancel order', 'CANCEL')] }]);
    }

    case 'ask_notes': {
      const skip = input.payload === 'SKIP' || SETS.SKIP.has(normalizeText(text));
      conv.customer.notes = skip ? '' : text.slice(0, 300);
      const { lines, removed } = syncCart(conv, products);
      if (lines.length === 0) {
        conv.state = 'idle';
        return result(conv, [{ text: `Sorry, ${removed.join(', ')} ${removed.length > 1 ? 'are' : 'is'} no longer available. Type MENU to start again.`, quickReplies: [qr('Menu', 'MENU')] }]);
      }
      conv.state = 'confirm';
      conv.shownTotal = totalsFor(lines, settings).total;
      const notice = removed.length ? `Note: ${removed.join(', ')} ${removed.length > 1 ? 'were' : 'was'} removed (not available).\n\n` : '';
      return result(conv, [{ text: notice + summaryText(conv, lines, settings), quickReplies: QR_CONFIRM }]);
    }

    case 'confirm':
      return result(conv, [{ text: 'Tap CONFIRM to place your order, EDIT to change your cart, or CANCEL.', quickReplies: QR_CONFIRM }]);

    default: {
      // idle / ordering: read items from the message
      const parsed = parseOrderText(text, products);
      const notices = [];
      if (parsed.ambiguous.length) notices.push({ text: parsed.ambiguous.map((item) => `"${item.text}" matches several items: ${item.options.join(', ')}. Please type the full name.`).join('\n') });
      if (parsed.unavailable.length) notices.push({ text: `Sorry, ${parsed.unavailable.join(', ')} ${parsed.unavailable.length > 1 ? 'are' : 'is'} not available right now.` });
      if (parsed.notFound.length) notices.push({ text: `I couldn't find: ${parsed.notFound.map((item) => `"${item}"`).join(', ')}.` });

      if (parsed.items.length === 0) {
        // Only count it as a miss when we really understood nothing (not when the item was just unavailable).
        if (parsed.unavailable.length && !parsed.notFound.length && !parsed.ambiguous.length) {
          return result(conv, [...notices, { text: 'Type MENU to see what is available.', quickReplies: [qr('Menu', 'MENU')] }]);
        }
        return fallback(conv, notices);
      }

      for (const { product, quantity } of parsed.items) {
        const existing = conv.cart.find((line) => line.productId === product.id);
        if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
        else conv.cart.push({ productId: product.id, name: product.name, quantity });
      }
      conv.state = 'ordering';
      conv.misses = 0;

      const added = parsed.items.map(({ product, quantity }) => `${quantity} × ${product.name}`).join(', ');
      const { lines } = syncCart(conv, products);
      return result(conv, [...notices, { text: `Added: ${added}\n\n${cartText(lines, settings)}\n\nSend more items, or tap Checkout.`, quickReplies: QR_CART }]);
    }
  }
}

/**
 * Applies the outcome of the server's order creation.
 * @param {{ok: true, orderNumber: string, total: number} | {ok: false, reason: 'price_changed', total: number} | {ok: false, reason: 'stock'|'unavailable', productId: string, productName: string, available: number} | {ok: false, reason: 'error'}} outcome
 */
export function applyOrderResult(conversation, outcome, ctx) {
  const { products, settings } = ctx;
  const conv = clone(conversation);

  if (outcome.ok) {
    conv.state = 'idle';
    conv.cart = [];
    conv.customer = { ...conv.customer, notes: '' };
    conv.shownTotal = 0;
    conv.misses = 0;
    conv.orderSeq += 1;
    return result(conv, [{ text: `✅ Order placed! Your order number is ${outcome.orderNumber}.\nTotal: ${money(outcome.total)} — please pay cash on delivery.\nWe may call you on ${conversation.customer.phone} if needed. Thank you!`, quickReplies: [qr('Menu', 'MENU')] }]);
  }

  if (outcome.reason === 'price_changed') {
    const { lines } = syncCart(conv, products);
    conv.state = 'confirm';
    conv.shownTotal = outcome.total;
    return result(conv, [{ text: `Prices or fees have changed since you checked.\n\n${summaryText(conv, lines, settings)}`, quickReplies: QR_CONFIRM }]);
  }

  if (outcome.reason === 'stock' || outcome.reason === 'unavailable') {
    const line = conv.cart.find((item) => item.productId === outcome.productId);
    let message;
    if (line && outcome.reason === 'stock' && outcome.available > 0) {
      line.quantity = Math.min(line.quantity, outcome.available);
      message = `Sorry, only ${outcome.available} of ${outcome.productName} left. I changed your cart to ${line.quantity}.`;
    } else {
      conv.cart = conv.cart.filter((item) => item.productId !== outcome.productId);
      message = `Sorry, ${outcome.productName} is not available right now, so I removed it.`;
    }
    conv.state = conv.cart.length ? 'ordering' : 'idle';
    const { lines } = syncCart(conv, products);
    return result(conv, [{ text: `${message}\n\n${cartText(lines, settings)}`, quickReplies: lines.length ? QR_CART : [qr('Menu', 'MENU')] }]);
  }

  // Unexpected failure: nothing was saved, the customer can try again.
  conv.state = 'confirm';
  return result(conv, [{ text: "Sorry, I couldn't place the order just now. Please tap CONFIRM to try again, or type HUMAN to talk to a person.", quickReplies: [qr('Confirm order', 'CONFIRM'), qr('Talk to a person', 'HUMAN')] }]);
}
