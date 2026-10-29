import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'reset-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    // Only a 64-character hex string can be a real token (this also blocks object/operator injection).
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return NextResponse.json({ message: 'This reset link is invalid or has expired.' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ message: 'Password must be 8–128 characters.' }, { status: 400 });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const passwordHash = await bcrypt.hash(password, 12);
    await connectDB();

    // One conditional update: the token works once and only before it expires.
    const result = await Customer.updateOne(
      { passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() }, isActive: true },
      {
        $set: { passwordHash, passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000) },
        $unset: { passwordResetTokenHash: '', passwordResetExpires: '' },
      }
    );

    if (result.modifiedCount !== 1) {
      return NextResponse.json({ message: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Your password has been changed. You can sign in now.' });
  } catch (error) {
    console.error('Reset password failed:', error);
    return NextResponse.json({ message: 'Could not reset the password right now.' }, { status: 500 });
  }
}
