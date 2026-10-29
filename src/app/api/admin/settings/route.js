import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import Settings from '@/models/Settings';
import { getSettings } from '@/lib/settings';
import { sanitizeSettings } from '@/lib/settings-validation.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ settings: await getSettings() });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Load settings failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load settings.' }, { status: unauthorized ? 401 : 500 });
  }
}

export async function PATCH(request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json().catch(() => null);
    const result = sanitizeSettings(body);
    if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
    if (Object.keys(result.value).length === 0) return NextResponse.json({ message: 'Nothing to update.' }, { status: 400 });

    await connectDB();
    await Settings.updateOne(
      { key: 'main' },
      { $set: { ...result.value, updatedBy: String(admin.email || 'admin') }, $setOnInsert: { key: 'main' } },
      { upsert: true }
    );
    return NextResponse.json({ success: true, settings: await getSettings() });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Save settings failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not save settings.' }, { status: unauthorized ? 401 : 500 });
  }
}
