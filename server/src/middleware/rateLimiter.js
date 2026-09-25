import rateLimit from 'express-rate-limit';
import { RateLimiterMemory } from 'rate-limiter-flexible';

/**
 * Strict Rate Limiter for Authentication Endpoints (Login, Register, OTP, Password Reset)
 * Fixed Window: 10 attempts per 5 minutes per client IP.
 */
export const authRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Masyadong maraming login/auth attempts. Mangyaring maghintay ng 5 minuto bago sumubok muli.',
    code: 'RATE_LIMIT_EXCEEDED'
  }
});

/**
 * General API Rate Limiter
 * Fixed Window: 200 requests per minute per IP across standard CRUD endpoints.
 */
export const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Masyadong mabilis ang iyong mga requests. Maghintay nang sandali.',
    code: 'RATE_LIMIT_EXCEEDED'
  }
});

/**
 * Token Bucket Rate Limiter for AI / LLM Endpoints (Groq & Google Gemini Vision)
 * Employs Token Bucket pattern via RateLimiterMemory:
 * - 20 points (tokens) capacity per 60 seconds
 * - Refills smoothly
 * - Blocks for 30 seconds if exhausted to prevent API quota starvation and unexpected bills
 * - Keyed by Authenticated User ID (or IP for guests) to avoid unfairly penalizing multiple users on shared Philippine WiFi/ISP NATs.
 */
const aiTokenBucket = new RateLimiterMemory({
  points: 20, // 20 AI interactions
  duration: 60, // per 60 seconds
  blockDuration: 30 // Penalty block 30 seconds if exceeded
});

export const aiRateLimiter = async (req, res, next) => {
  const identifier = req.userId ? `user_${req.userId}` : `ip_${req.ip}`;
  try {
    await aiTokenBucket.consume(identifier, 1);
    next();
  } catch (rejRes) {
    const secsLeft = Math.round(rejRes.msBeforeNext / 1000) || 1;
    res.set('Retry-After', String(secsLeft));
    return res.status(429).json({
      success: false,
      error: `Sandali lang! Masyadong mabilis ang AI requests mo. Maghintay ng ${secsLeft} segundo bago magtanong muli.`,
      code: 'AI_RATE_LIMIT_EXCEEDED',
      retryAfterSeconds: secsLeft
    });
  }
};
