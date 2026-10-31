import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/mongodb';
import { requireAdmin } from '@/lib/admin-guard';
import MessengerConversation from '@/models/MessengerConversation';

export const runtime = 'nodejs';

// "Handled": the team replied in the Page inbox, so the bot may answer this customer again.
export async function PATCH(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ message: 'Invalid conversation.' }, { status: 400 });

    await connectDB();
    const result = await MessengerConversation.updateOne({ _id: id }, { $set: { needsHuman: false, misses: 0 }, $inc: { version: 1 } });
    if (result.matchedCount !== 1) return NextResponse.json({ message: 'Conversation not found.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    const unauthorized = error.message === 'UNAUTHORIZED';
    if (!unauthorized) console.error('Resolve conversation failed:', error);
    return NextResponse.json({ message: unauthorized ? 'Admin authentication required.' : 'Could not update the conversation.' }, { status: unauthorized ? 401 : 500 });
  }
}
