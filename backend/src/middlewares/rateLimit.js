import rateLimit from 'express-rate-limit';
import { config } from '../config/index.js';

/**
 * Per-IP rate limit for public endpoints. The kiosk itself hits this from a
 * single IP with many sessions, so we lean on session-level throttling in the
 * socket layer as well. This middleware protects against scrapers and
 * misbehaving clients hitting REST directly.
 */
export const publicLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.RATE_LIMIT_PER_MIN,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
});

/**
 * Tighter limit for expensive AI/voice endpoints — prevents a single client
 * from draining LLM/TTS budget.
 */
export const aiLimiter = rateLimit({
  windowMs: 60_000,
  limit: Math.max(20, Math.floor(config.RATE_LIMIT_PER_MIN / 2)),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'AI_RATE_LIMITED', message: 'Please slow down' } },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  message: { ok: false, error: { code: 'AUTH_RATE_LIMITED', message: 'Too many login attempts' } },
});
