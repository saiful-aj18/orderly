/**
 * Restaurant settings: defaults and validation (pure, no database).
 */
export const SETTINGS_DEFAULTS = {
  restaurantName: 'Orderly Kitchen',
  phone: '',
  address: '',
  deliveryFee: 0,
  freeDeliveryAbove: 0,
  minimumOrder: 0,
  acceptingOrders: true,
  receiptFooter: 'Thank you for your order!',
  orderPolicy: '',
};

const textRules = {
  restaurantName: { min: 1, max: 100, label: 'Restaurant name' },
  phone: { min: 0, max: 30, label: 'Phone' },
  address: { min: 0, max: 300, label: 'Address' },
  receiptFooter: { min: 0, max: 200, label: 'Receipt footer' },
  orderPolicy: { min: 0, max: 1000, label: 'Order policy' },
};

const moneyRules = {
  deliveryFee: { max: 10000, label: 'Delivery fee' },
  freeDeliveryAbove: { max: 1000000, label: 'Free delivery above' },
  minimumOrder: { max: 100000, label: 'Minimum order' },
};

/** Validates a (partial) settings object. Unknown fields are ignored. */
export function sanitizeSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, message: 'Invalid settings.' };
  }

  const value = {};

  for (const [key, rule] of Object.entries(textRules)) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'string') return { ok: false, message: `${rule.label} must be text.` };
    const text = input[key].trim();
    if (text.length < rule.min || text.length > rule.max) {
      return { ok: false, message: `${rule.label} must be ${rule.min === 0 ? 'at most' : `${rule.min}–`} ${rule.max} characters.` };
    }
    value[key] = text;
  }

  for (const [key, rule] of Object.entries(moneyRules)) {
    if (input[key] === undefined) continue;
    const n = Number(input[key]);
    if (input[key] === '' || input[key] === null || !Number.isFinite(n) || n < 0 || n > rule.max) {
      return { ok: false, message: `${rule.label} must be a number from 0 to ${rule.max}.` };
    }
    value[key] = Math.round(n);
  }

  if (input.acceptingOrders !== undefined) {
    if (typeof input.acceptingOrders !== 'boolean') return { ok: false, message: 'Accepting orders must be on or off.' };
    value.acceptingOrders = input.acceptingOrders;
  }

  return { ok: true, value };
}
