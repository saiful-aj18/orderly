import { cookies } from 'next/headers';
import { verifyDeliveryToken } from '@/lib/delivery-auth';

export async function requireDeliveryMan() {
  const cookieStore = await cookies();
  const token = cookieStore.get('orderly_delivery')?.value;
  const rider = await verifyDeliveryToken(token);
  if (!rider) throw new Error('UNAUTHORIZED');
  return rider;
}
