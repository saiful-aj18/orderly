import mongoose from 'mongoose';
import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { verifyCustomerToken } from '@/lib/customer-auth';

/**
 * Returns the signed-in, active customer (plain object) or null.
 * Server-side only. Also rejects sessions issued before the last password change/reset.
 *
 * @param {{ select?: string, withPasswordHash?: boolean }} options
 */
export async function getCustomerSession({ select = 'name email phone addresses', withPasswordHash = false } = {}) {
  const cookieStore = await cookies();
  const payload = await verifyCustomerToken(cookieStore.get('orderly_customer')?.value);
  if (!payload || !mongoose.isValidObjectId(payload.sub)) return null;

  await connectDB();

  const fields = `${select} +passwordChangedAt${withPasswordHash ? ' +passwordHash' : ''}`;
  const customer = await Customer.findOne({ _id: payload.sub, isActive: true }).select(fields).lean();
  if (!customer) return null;

  if (customer.passwordChangedAt && Number(payload.iat || 0) * 1000 < customer.passwordChangedAt.getTime()) {
    return null;
  }

  delete customer.passwordChangedAt;
  return customer;
}

export const CUSTOMER_COOKIE = 'orderly_customer';

export function customerCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}
