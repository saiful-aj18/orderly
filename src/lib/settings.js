import { connectDB } from '@/lib/mongodb';
import Settings from '@/models/Settings';
import { SETTINGS_DEFAULTS } from '@/lib/settings-validation.mjs';

function envDefaults() {
  const envFee = Number(process.env.DELIVERY_FEE || 0);
  return {
    ...SETTINGS_DEFAULTS,
    restaurantName: process.env.NEXT_PUBLIC_RESTAURANT_NAME?.trim() || SETTINGS_DEFAULTS.restaurantName,
    // The old DELIVERY_FEE variable still works until the admin saves a fee on the Settings page.
    deliveryFee: Number.isFinite(envFee) && envFee >= 0 ? envFee : 0,
  };
}

/** Saved settings layered over the defaults (and the legacy DELIVERY_FEE variable). */
export async function getSettings() {
  const defaults = envDefaults();
  await connectDB();
  const saved = await Settings.findOne({ key: 'main' }).lean();
  if (!saved) return defaults;

  const merged = { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (saved[key] !== undefined && saved[key] !== null) merged[key] = saved[key];
  }
  return merged;
}
