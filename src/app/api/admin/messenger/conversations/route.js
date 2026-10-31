import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import MessengerConversation from '@/models/MessengerConversation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await requireAdmin();
    const waitingOnly = new URL(request.url).searchParams.get('waiting') === '1';
    await connectDB();
    const rows = await MessengerConversation.find(waitingOnly ? { needsHuman: true } : {})
      .sort({ lastMessageAt: -1 })
      .limit(40)
      .lean();

    return NextResponse.json({
      conversations: rows.map((row) => ({
        id: String(row._id),
        user: `…${String(row.psid).slice(-6)}`,
        name: row.customer?.name || '',
        phone: row.customer?.phone || '',
        state: row.state,
        cartItems: (row.cart || []).reduce((sum, line) => sum + line.quantity, 0),
        needsHuman: Boolean(row.needsHuman),
        lastText: row.lastText || '',
        lastMessageAt: row.lastMessageAt,
      })),
    });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Messenger conversations failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not load conversations.' }, { status: unauthorized ? 401 : 500 });
  }
}
