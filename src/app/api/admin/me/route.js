import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
export async function GET() {
  try {
    const admin = await requireAdmin();
    return NextResponse.json({ authenticated: true, email: admin.email });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
