import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { createCustomerToken } from '@/lib/customer-auth';
import { CUSTOMER_COOKIE, customerCookieOptions, getCustomerSession } from '@/lib/customer-guard';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'change-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const customer = await getCustomerSession({ select: '_id email', withPasswordHash: true });
    if (!customer) return NextResponse.json({ message: 'Please sign in first.' }, { status: 401 });

    const body = await request.json().catch(() => null);
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || currentPassword.length > 128 || newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json({ message: 'New password must be 8–128 characters.' }, { status: 400 });
    }
    if (!(await bcrypt.compare(currentPassword, customer.passwordHash))) {
      return NextResponse.json({ message: 'Your current password is incorrect.' }, { status: 400 });
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ message: 'Choose a password different from the current one.' }, { status: 400 });
    }

    await connectDB();
    // Every session issued before this moment (other devices too) stops working.
    await Customer.updateOne(
      { _id: customer._id },
      {
        $set: {
          passwordHash: await bcrypt.hash(newPassword, 12),
          passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
        },
        $unset: { passwordResetTokenHash: '', passwordResetExpires: '' },
      }
    );

    // Keep THIS browser signed in with a fresh session.
    const token = await createCustomerToken(customer);
    const response = NextResponse.json({ success: true, message: 'Your password has been changed.' });
    response.cookies.set(CUSTOMER_COOKIE, token, customerCookieOptions());
    return response;
  } catch (error) {
    console.error('Change password failed:', error);
    return NextResponse.json({ message: 'Could not change the password right now.' }, { status: 500 });
  }
}
