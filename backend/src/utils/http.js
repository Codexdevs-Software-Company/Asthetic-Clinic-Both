export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status; this.code = code; this.details = details;
  }
}

export const notFound = (what = 'Item') => new HttpError(404, 'not_found', `${what} not found.`);

/** Wraps an async route handler so rejected promises reach the error handler (Express 4). */
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Escapes user text for use inside a RegExp (search boxes). */
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** CSV cell, quoted when needed and protected against spreadsheet formula injection. */
export function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s;
}
