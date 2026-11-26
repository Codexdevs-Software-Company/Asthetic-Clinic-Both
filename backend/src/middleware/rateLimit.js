import { rateLimit } from 'express-rate-limit';

/** limit requests per IP per window. Off in tests. */
export const limiter = (limit, minutes = 15, message = 'Too many attempts. Please wait a few minutes or call the clinic.') => rateLimit({
  windowMs: minutes * 60000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: (_req, res) => res.status(429).json({ error: { code: 'rate_limited', message } }),
});
