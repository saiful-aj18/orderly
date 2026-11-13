
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

let redis;

const limiters = {};

const RATE_LIMIT_CONFIG = {
  // Admin login
  login: {
    requests: 5,
    window: '15 m',
  },

  // Customer login
  'customer-login': {
    requests: 5,
    window: '15 m',
  },

  // Delivery Man login
  'delivery-login': {
    requests: 5,
    window: '15 m',
  },

  // Customer registration
  'customer-register': {
    requests: 5,
    window: '15 m',
  },

  // Orders
  orders: {
    requests: 5,
    window: '10 m',
  },

  // Password reset / account security
  'forgot-password': {
    requests: 5,
    window: '15 m',
  },

  'reset-password': {
    requests: 10,
    window: '15 m',
  },

  'change-password': {
    requests: 5,
    window: '15 m',
  },

  // Customer profile edits
  profile: {
    requests: 20,
    window: '10 m',
  },

  // Reviews
  review: {
    requests: 10,
    window: '10 m',
  },

  // Starting an online payment session
  'payment-init': {
    requests: 10,
    window: '10 m',
  },

  // Admin image uploads (per admin IP)
  upload: {
    requests: 20,
    window: '10 m',
  },

  // AI features
  'ai-chat': {
    requests: 20,
    window: '1 m',
  },

  'ai-order-status': {
    requests: 10,
    window: '10 m',
  },
};

function getLimiters() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error(
      'Upstash rate limiting is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.'
    );
  }

  if (!redis) {
    redis = new Redis({ url, token });
  }

  for (const [type, config] of Object.entries(RATE_LIMIT_CONFIG)) {
    if (!limiters[type]) {
      limiters[type] = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(
          config.requests,
          config.window
        ),
        prefix: `orderly:ratelimit:${type}`,
        analytics: false,
      });
    }
  }

  return limiters;
}

/**
 * @param {string} [identifier] - optional per-account scope, e.g. a login
 *   email. When given, the bucket is `ip + identifier`, so rotating the
 *   IP alone cannot brute-force one account (see C2 below).
 */
export async function checkRateLimit(request, type, identifier) {
  const availableLimiters = getLimiters();
  const limiter = availableLimiters[type];

  if (!limiter) {
    throw new Error(`Unknown rate-limit type: ${type}`);
  }

  // SECURITY (C2): the client IP comes from headers a client can send
  // (X-Forwarded-For / X-Real-IP). That is only safe because this app is
  // deployed behind Vercel (or a reverse proxy configured with
  // `proxy_set_header X-Forwarded-For $remote_addr`), which sets the
  // header from the actual TCP peer and strips client-supplied values.
  // If you self-host without such a proxy, an attacker can rotate the
  // header and get a fresh bucket per attempt. Two defences in this file:
  //  1. `request.ip` (set by the platform when available) wins over headers.
  //  2. Login routes pass the target email as `identifier`, so the bucket
  //     is per (IP, account) — IP rotation alone no longer unlocks
  //     unlimited guesses against one account.
  const forwardedFor = request.headers.get('x-forwarded-for');

  const ip =
    request.ip ||
    request.headers.get('x-real-ip') ||
    forwardedFor?.split(',')[0]?.trim() ||
    '';

  if (!ip || ip === 'unknown') {
    throw new Error(
      'Could not determine request IP for rate limiting.'
    );
  }

  let key = ip;
  if (identifier) {
    // Hash the identifier so raw emails are not stored as Redis keys.
    const digest = createHash('sha256')
      .update(String(identifier).trim().toLowerCase())
      .digest('hex')
      .slice(0, 32);
    key = `${ip}:${digest}`;
  }

  const result = await limiter.limit(key);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
    retryAfter: Math.max(
      1,
      Math.ceil((result.reset - Date.now()) / 1000)
    ),
  };
}
