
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

export async function checkRateLimit(request, type) {
  const availableLimiters = getLimiters();
  const limiter = availableLimiters[type];

  if (!limiter) {
    throw new Error(`Unknown rate-limit type: ${type}`);
  }

  const forwardedFor = request.headers.get('x-forwarded-for');

  const ip =
    request.headers.get('x-real-ip') ||
    forwardedFor?.split(',')[0]?.trim() ||
    '';

  if (!ip || ip === 'unknown') {
    throw new Error(
      'Could not determine request IP for rate limiting.'
    );
  }

  const result = await limiter.limit(ip);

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
