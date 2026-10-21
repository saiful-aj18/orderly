
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

let redis;
let loginLimiter;
let orderLimiter;

function getLimiters() {
  if (loginLimiter && orderLimiter) {
    return { loginLimiter, orderLimiter };
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    throw new Error('Upstash rate limiting is not configured.');
  }

  redis = new Redis({ url, token });

  loginLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '15 m'),
    prefix: 'orderly:ratelimit:login',
    analytics: false,
  });

  orderLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '10 m'),
    prefix: 'orderly:ratelimit:orders',
    analytics: false,
  });

  return { loginLimiter, orderLimiter };
}

export async function checkRateLimit(request, type) {
  const { loginLimiter, orderLimiter } = getLimiters();

  // Vercel supplies x-real-ip for the incoming request.
  const ip = request.headers.get('x-real-ip');

  if (!ip) {
    throw new Error('Could not determine request IP for rate limiting.');
  }

  const limiter =
    type === 'login'
      ? loginLimiter
      : type === 'orders'
        ? orderLimiter
        : null;

  if (!limiter) {
    throw new Error('Unknown rate-limit type.');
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
