import { rateLimit } from 'express-rate-limit';

/**
 * Strict rate limiter for login and registration endpoints to mitigate brute-force attacks.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      statusCode: 429,
    },
  },
});

/**
 * General API rate limiter for normal endpoints (webhooks are excluded).
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip(req) {
    return (
      req.path === '/health' ||
      req.path === '/health/live' ||
      req.path === '/health/ready'
    );
  },
  message: {
    success: false,
    message: 'Too many requests. Please slow down and try again shortly.',
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      statusCode: 429,
    },
  },
});
