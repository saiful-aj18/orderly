
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import AdminDashboardPage from './AdminDashboardPage';
import { verifyAdminToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminIndex() {
  const cookieStore = await cookies();
  const adminCookie = cookieStore.get('orderly_admin')?.value;

  const admin = await verifyAdminToken(adminCookie);

  if (!admin || admin.role !== 'admin') {
    redirect('/admin/login');
  }

  return <AdminDashboardPage />;
}
