import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import MessengerConversation from '@/models/MessengerConversation';
import Order from '@/models/Order';
import { checkPageConnection, getMessengerConfig } from '@/lib/messenger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Shows which settings exist (never the secrets themselves) and, on request, tests the Page token with Meta.
export async function GET(request) {
  try {
    await requireAdmin();
    const config = getMessengerConfig();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, '') || '';

    const result = {
      configured: {
        FACEBOOK_APP_SECRET: Boolean(config.appSecret),
        FACEBOOK_PAGE_ACCESS_TOKEN: Boolean(config.pageAccessToken),
        FACEBOOK_VERIFY_TOKEN: Boolean(config.verifyToken),
        FACEBOOK_PAGE_ID: Boolean(config.pageId),
        NEXT_PUBLIC_SITE_URL: Boolean(siteUrl),
      },
      webhookUrl: siteUrl ? `${siteUrl}/api/webhooks/messenger` : '',
      connection: null,
      stats: null,
    };

    await connectDB();
    const [conversations, waiting, orders] = await Promise.all([
      MessengerConversation.countDocuments({}),
      MessengerConversation.countDocuments({ needsHuman: true }),
      Order.countDocuments({ source: 'facebook' }),
    ]);
    result.stats = { conversations, waiting, orders };

    if (new URL(request.url).searchParams.get('check') === '1') {
      try {
        result.connection = { ok: true, ...(await checkPageConnection()) };
      } catch (error) {
        result.connection = { ok: false, message: error.message };
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Messenger status failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load Messenger status.' }, { status: unauthorized ? 401 : 500 });
  }
}
