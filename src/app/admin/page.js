
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import AdminDashboardPage from './AdminDashboardPage';

export default async function AdminIndex() {
  const cookieStore = await cookies();
  const adminCookie = cookieStore.get('admin_session');

  if (!adminCookie) {
    redirect('/admin/login');
  }

  return <AdminDashboardPage />;
}