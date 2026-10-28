
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { createAdminToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request) {
  try {
    // Shared Redis rate limit: 5 attempts per IP / 15 minutes.
    let rateLimit;

    try {
      rateLimit = await checkRateLimit(request, 'login');
    } catch (error) {
      console.error('Login rate limiter unavailable:', error);

      return NextResponse.json(
        { message: 'Login service temporarily unavailable.' },
        { status: 503 }
      );
    }

    if (!rateLimit.success) {
      return NextResponse.json(
        { message: 'Too many login attempts. Please try again later.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateLimit.retryAfter),
          },
        }
      );
    }

    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body.email !== 'string' ||
      typeof body.password !== 'string' ||
      body.email.length > 254 ||
      body.password.length > 1024
    ) {
      return NextResponse.json(
        { message: 'Invalid email or password.' },
        { status: 400 }
      );
    }

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      console.error('Admin credentials are not configured.');

      return NextResponse.json(
        { message: 'Login service is not configured.' },
        { status: 500 }
      );
    }

    const emailMatches =
      body.email.trim().toLowerCase() ===
      adminEmail.trim().toLowerCase();

    const submitted = Buffer.from(body.password);
    const expected = Buffer.from(adminPassword);
    const passwordMatches = submitted.length === expected.length && timingSafeEqual(submitted, expected);

    if (!emailMatches || !passwordMatches) {
      return NextResponse.json(
        { message: 'Email or password is incorrect.' },
        { status: 401 }
      );
    }

    const token = await createAdminToken(adminEmail);

    const response = NextResponse.json({ success: true });

    response.cookies.set('orderly_admin', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch (error) {
    console.error('Admin login failed:', error);

    return NextResponse.json(
      { message: 'Login failed. Please try again.' },
      { status: 500 }
    );
  }
}
