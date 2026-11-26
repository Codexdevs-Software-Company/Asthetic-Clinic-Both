import { HttpError } from '../utils/http.js';
import { settings } from '../config/env.js';

/** Every error leaves the API as { error: { code, message, details? } }. */
export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'ZodError') {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return res.status(400).json({ error: { code: 'invalid_input', message: details[0]?.message || 'Please check the form.', details } });
  }
  if (err?.name === 'ValidationError' && err.errors) { // Mongoose schema validation
    const details = Object.entries(err.errors).map(([field, e]) => ({ field, message: e.message }));
    return res.status(400).json({ error: { code: 'invalid_input', message: details[0]?.message || 'Please check the form.', details } });
  }
  if (err?.name === 'CastError') return res.status(400).json({ error: { code: 'invalid_id', message: 'That id is not valid.' } });
  if (err?.code === 11000) return res.status(409).json({ error: { code: 'duplicate', message: 'Something with that name, email or slug already exists.' } });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'invalid_json', message: 'The request body is not valid JSON.' } });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'The request is too large.' } });
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } });
  console.error(err);
  res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong. Please try again or contact the clinic.', ...(settings.isProd ? {} : { debug: String(err?.message || err) }) } });
}

export const notFoundHandler = (_req, _res, next) => next(new HttpError(404, 'not_found', 'No such endpoint.'));
