
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

let redis;

const limiters = {};

function getLimiters() {
  if (
    limiters.login &&
    limiters.orders &&
    limiters['ai-chat'] &&
    limiters['ai-order-status']
  ) {
    return limiters;
  }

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

  limiters.login = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '15 m'),
    prefix: 'orderly:ratelimit:login',
    analytics: false,
  });

  limiters.orders = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '10 m'),
    prefix: 'orderly:ratelimit:orders',
    analytics: false,
  });

  limiters['ai-chat'] = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, '1 m'),
    prefix: 'orderly:ratelimit:ai-chat',
    analytics: false,
  });

  limiters['ai-order-status'] = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '10 m'),
    prefix: 'orderly:ratelimit:ai-order-status',
    analytics: false,
  });

  return limiters;
}

export async function checkRateLimit(request, type) {
  const availableLimiters = getLimiters();
  const limiter = availableLimiters[type];

  if (!limiter) {
    throw new Error(`Unknown rate-limit type: ${type}`);
  }

  // Support common proxy headers. Prefer Vercel's x-real-ip.
  const forwardedFor = request.headers.get('x-forwarded-for');

  const ip =
    request.headers.get('x-real-ip') ||
    forwardedFor?.split(',')[0]?.trim() ||
    'unknown';

  if (ip === 'unknown') {
    throw new Error('Could not determine request IP for rate limiting.');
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
