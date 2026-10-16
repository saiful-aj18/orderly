import { cookies } from 'next/headers';
import { verifyAdminToken } from '@/lib/auth';

export async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get('orderly_admin')?.value;
  const admin = await verifyAdminToken(token);
  if (!admin) throw new Error('UNAUTHORIZED');
  return admin;
}
