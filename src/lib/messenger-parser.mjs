/**
 * Understands what a customer types in Messenger ("2 chicken burger, 1 coke") (pure, no database).
 */
const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toAsciiDigits(value) {
  return String(value).replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)));
}

export function normalizeText(value = '') {
  return toAsciiDigits(String(value).normalize('NFKC').toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Bangladesh mobile number -> 01XXXXXXXXX, or null. Accepts +880 / 880 / spaces / dashes / Bangla digits. */
export function normalizeBdPhone(value = '') {
  const cleaned = toAsciiDigits(String(value)).replace(/[\s\-().]/g, '');
  const match = cleaned.match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  return match ? match[1] : null;
}

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, dui: 2, tin: 3, 'এক': 1, 'দুই': 2, 'তিন': 3, 'চার': 4, 'পাঁচ': 5,
};

const STOP_WORDS = new Set([
  'please', 'plz', 'pls', 'i', 'want', 'need', 'order', 'give', 'get', 'me', 'a', 'an', 'the', 'of', 'to', 'add',
  'chai', 'chaichi', 'dao', 'den', 'lagbe', 'with', 'extra', 'more',
]);

const tokens = (text) => normalizeText(text).split(' ').filter(Boolean);

function findProducts(text, products, allowContained = false) {
  const wanted = tokens(text).filter((token) => !STOP_WORDS.has(token));
  if (wanted.length === 0 || wanted.join('').length < 2) return [];
  const joined = wanted.join(' ');

  const entries = products.map((product) => ({ product, name: normalizeText(product.name), parts: tokens(product.name) }));

  const exact = entries.filter((entry) => entry.name === joined);
  if (exact.length) return exact.map((entry) => entry.product);

  // Every word the customer typed is the start of some word in the product name.
  const byWords = entries.filter((entry) => wanted.every((word) => word.length >= 2 && entry.parts.some((part) => part.startsWith(word))));
  if (byWords.length) return byWords.map((entry) => entry.product);

  // Last resort: the customer wrote extra words around the full product name ("chicken burger tasty").
  if (!allowContained) return [];
  const padded = ` ${joined} `;
  return entries.filter((entry) => entry.name.length >= 3 && padded.includes(` ${entry.name} `)).map((entry) => entry.product);
}

function quantityCandidates(normalized) {
  const list = [];
  const leading = normalized.match(/^(\d{1,3})\s*(?:x|pcs|pc|pieces|piece|ta|টা)?\s+(.+)$/);
  if (leading) list.push({ name: leading[2], quantity: Number(leading[1]) });

  const [first, ...rest] = normalized.split(' ');
  if (rest.length && NUMBER_WORDS[first] !== undefined) list.push({ name: rest.join(' '), quantity: NUMBER_WORDS[first] });

  list.push({ name: normalized, quantity: 1 });

  const trailing = normalized.match(/^(.+?)\s+(?:x\s*)?(\d{1,3})\s*(?:pcs|pc|pieces|piece|ta|টা)?$/);
  if (trailing) list.push({ name: trailing[1], quantity: Number(trailing[2]) });

  return list;
}

/**
 * @param {string} text
 * @param {{id: string, name: string, available?: boolean}[]} products
 * @returns {{items: {product: object, quantity: number}[], ambiguous: {text: string, options: string[]}[], notFound: string[], unavailable: string[]}}
 */
export function parseOrderText(text, products, maxQuantity = 99) {
  const result = { items: [], ambiguous: [], notFound: [], unavailable: [] };
  const merged = new Map();

  const segments = String(text || '')
    .split(/[,;\n+&]+|\s+and\s+|\s+ar\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const normalized = normalizeText(segment);
    if (!normalized) continue;

    let handled = false;
    let ambiguous = null;

    // Strict matching first (so "coke x3" is 3 cokes, not 1), then the looser "contains" match.
    for (const allowContained of [false, true]) {
      for (const candidate of quantityCandidates(normalized)) {
        if (candidate.quantity < 1) continue;
        const found = findProducts(candidate.name, products, allowContained);

        if (found.length === 1) {
          const [product] = found;
          if (product.available === false) {
            if (!result.unavailable.includes(product.name)) result.unavailable.push(product.name);
          } else {
            merged.set(product.id, {
              product,
              quantity: Math.min(maxQuantity, (merged.get(product.id)?.quantity || 0) + candidate.quantity),
            });
          }
          handled = true;
          break;
        }
        if (found.length > 1 && !ambiguous) ambiguous = { text: segment.slice(0, 60), options: found.slice(0, 5).map((p) => p.name) };
      }
      if (handled) break;
    }

    if (!handled) {
      if (ambiguous) result.ambiguous.push(ambiguous);
      else result.notFound.push(segment.slice(0, 60));
    }
  }

  result.items = [...merged.values()];
  return result;
}

/** Which cart lines does "burger" refer to? Returns indexes. */
export function matchCartLines(text, cart) {
  const wanted = tokens(text).filter((token) => !STOP_WORDS.has(token));
  if (wanted.length === 0) return [];
  const exact = cart.map((line, index) => ({ index, name: normalizeText(line.name) })).filter((entry) => entry.name === wanted.join(' '));
  if (exact.length) return exact.map((entry) => entry.index);
  return cart
    .map((line, index) => ({ index, parts: tokens(line.name) }))
    .filter((entry) => wanted.every((word) => word.length >= 2 && entry.parts.some((part) => part.startsWith(word))))
    .map((entry) => entry.index);
}
