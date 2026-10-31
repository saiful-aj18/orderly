import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
import { getSettings } from '@/lib/settings';
import { applyMessengerProfile, messengerConfigured } from '@/lib/messenger';

export const runtime = 'nodejs';

// One click: sets the Get Started button, greeting and menu on the Page's Messenger.
export async function POST() {
  try {
    await requireAdmin();
    if (!messengerConfigured()) {
      return NextResponse.json({ message: 'Set FACEBOOK_APP_SECRET, FACEBOOK_PAGE_ACCESS_TOKEN and FACEBOOK_VERIFY_TOKEN first.' }, { status: 400 });
    }
    const settings = await getSettings();
    await applyMessengerProfile(settings.restaurantName);
    return NextResponse.json({ success: true });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Messenger setup failed:', error.message);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : error.message || 'Meta rejected the request.' }, { status: unauthorized ? 401 : 502 });
  }
}
