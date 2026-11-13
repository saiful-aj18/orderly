import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

/**
 * Edge middleware — runs before every matched request.
 *
 * 1. Admin pages: /admin/* (except /admin/login) redirect to the login
 *    page when there is no valid admin JWT. The APIs were already guarded,
 *    but the sub-pages (products, orders, settings, …) are client
 *    components with no server-side check, so an unauthenticated visitor
 *    could previously load the whole admin shell / UI. This closes that gap.
 * 2. CSRF origin check: state-changing /api calls made from a browser
 *    must come from this site's origin. SameSite=lax cookies already
 *    block most cross-site POSTs, this is defence in depth for
 *    same-site / subdomain attacks. Webhooks and the payment gateway
 *    callbacks are exempt — they post from Meta / SSLCommerz, not from
 *    a browser, and they verify signatures / server-side validation
 *    instead (see messenger-security.mjs and sslcommerz.js).
 *
 * Edge runtime note: this file must stay free of Node-only imports
 * (no mongoose, no fs, no bcrypt). `jose` is Edge-compatible.
 */

const textEncoder = new TextEncoder();

async function isAdmin(request) {
  const secret = process.env.JWT_SECRET;
  const token = request.cookies.get('orderly_admin')?.value;
  if (!secret || secret.length < 32 || !token) return false;
  try {
    const { payload } = await jwtVerify(token, textEncoder.encode(secret));
    return payload?.role === 'admin';
  } catch {
    return false;
  }
}

function originAllowed(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser clients (curl, server-to-server)
  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }
  const allowed = new Set([new URL(request.url).origin]);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowed.add(new URL(siteUrl).origin);
    } catch {
      // ignore a malformed NEXT_PUBLIC_SITE_URL here; the request origin
      // check above still applies
    }
  }
  return allowed.has(originUrl.origin);
}

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // --- CSRF check for state-changing API calls -------------------------
  const isStateChanging = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(
    request.method
  );
  const isWebhookOrGateway =
    pathname.startsWith('/api/webhooks/') ||
    pathname.startsWith('/api/payments/sslcommerz/');
  if (
    pathname.startsWith('/api/') &&
    isStateChanging &&
    !isWebhookOrGateway &&
    !originAllowed(request)
  ) {
    return NextResponse.json(
      { message: 'Request origin is not allowed.' },
      { status: 403 }
    );
  }

  // --- Admin page guard -------------------------------------------------
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    // /admin/login itself must stay reachable; everything else needs a
    // valid admin session. Static assets under /admin do not exist, so
    // no extra carve-out is needed here.
    if (!(await isAdmin(request))) {
      const loginUrl = new URL('/admin/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except Next internals, static files and the hero media.
    '/((?!_next/static|_next/image|favicon.ico|hero/).*)',
  ],
};
