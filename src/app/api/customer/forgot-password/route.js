import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { connectDB } from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { checkRateLimit } from '@/lib/rate-limit';
import { escapeHtml, sendEmail } from '@/lib/email';

export const runtime = 'nodejs';

const GENERIC = {
  success: true,
  message: 'If an account exists for that email, a password reset link has been sent.',
};

// Always answers the same way, so nobody can use this form to find out which emails have accounts.
export async function POST(request) {
  try {
    const limit = await checkRateLimit(request, 'forgot-password');
    if (!limit.success) {
      return NextResponse.json({ message: 'Too many attempts. Try again later.' }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ message: 'Please enter a valid email address.' }, { status: 400 });
    }

    await connectDB();
    const customer = await Customer.findOne({ email, isActive: true }).select('_id name email').lean();

    if (customer) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      await Customer.updateOne(
        { _id: customer._id },
        { $set: { passwordResetTokenHash: tokenHash, passwordResetExpires: new Date(Date.now() + 30 * 60 * 1000) } }
      );

      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()?.replace(/\/$/, '');
      if (!siteUrl) {
        console.error('NEXT_PUBLIC_SITE_URL is not set, so the reset link cannot be built.');
      } else {
        const link = `${siteUrl}/account/reset-password?token=${token}`;
        try {
          const result = await sendEmail({
            to: customer.email,
            subject: 'Reset your Orderly password',
            text: `Hi ${customer.name},\n\nUse this link to choose a new password (valid for 30 minutes):\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
            html: `<p>Hi ${escapeHtml(customer.name)},</p><p>Use this link to choose a new password (valid for 30 minutes):</p><p><a href="${link}">Reset my password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
          });
          if (!result.sent) {
            // SECURITY (M10): the old code printed the full reset link to
            // the console when NODE_ENV !== 'production'. That is safe only
            // while the env flag is correct — one misconfigured production
            // deploy would leak live reset tokens into logs. The line is
            // deleted entirely. To test the flow locally, configure Resend
            // with a test mailbox instead.
            console.error('Email provider is not configured (RESEND_API_KEY / EMAIL_FROM).');
          }
        } catch (error) {
          console.error('Password reset email failed:', error.message);
        }
      }
    }

    return NextResponse.json(GENERIC);
  } catch (error) {
    console.error('Forgot password failed:', error);
    return NextResponse.json({ message: 'Password reset is temporarily unavailable.' }, { status: 500 });
  }
}
