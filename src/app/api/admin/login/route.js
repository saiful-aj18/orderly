
import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createAdminToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

// Compare two strings in constant time without leaking their length:
// hash both sides first, then compare the fixed-length digests.
function timingSafeStringEqual(a, b) {
  const left = createHash('sha256').update(String(a)).digest();
  const right = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(left, right);
}

export async function POST(request) {
  try {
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

    // Rate limit is per (IP, email) — see rate-limit.js (C2). Parsing the
    // body first is what lets us scope the bucket to the target account,
    // so rotating IPs alone cannot brute-force this login.
    let rateLimit;

    try {
      rateLimit = await checkRateLimit(request, 'login', body.email);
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

    const adminEmail = process.env.ADMIN_EMAIL;
    // Preferred: ADMIN_PASSWORD_HASH (bcrypt, cost 12). Generate it with:
    //   node -e "console.log(require('bcryptjs').hashSync('your-password', 12))"
    // and put ONLY the hash in .env.local — never commit the plain password.
    const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || (!adminPasswordHash && !adminPassword)) {
      console.error('Admin credentials are not configured.');

      return NextResponse.json(
        { message: 'Login service is not configured.' },
        { status: 500 }
      );
    }

    if (adminPassword && !adminPasswordHash) {
      // Plaintext fallback is kept for existing deployments, but warn once
      // so it is not left in place silently. The hash above is the fix.
      console.warn(
        'SECURITY: ADMIN_PASSWORD is set in plaintext. Set ADMIN_PASSWORD_HASH instead and remove ADMIN_PASSWORD.'
      );
    }

    const emailMatches = timingSafeStringEqual(
      body.email.trim().toLowerCase(),
      adminEmail.trim().toLowerCase()
    );

    let passwordMatches = false;
    if (adminPasswordHash) {
      try {
        passwordMatches = await bcrypt.compare(body.password, adminPasswordHash);
      } catch {
        passwordMatches = false;
      }
    } else {
      // Fallback path: compare SHA-256 digests so the raw comparison does
      // not leak the password length (the old code compared raw buffers
      // and short-circuited when lengths differed).
      passwordMatches = timingSafeStringEqual(body.password, adminPassword);
    }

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
