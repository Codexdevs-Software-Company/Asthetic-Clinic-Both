// Authentication (JWT bearer token) and role-based authorization.
import { User } from '../models/index.js';
import { readToken } from '../services/auth.js';
import { HttpError } from '../utils/http.js';

const unauthorized = () => new HttpError(401, 'unauthorized', 'Please sign in again.');

/** Requires a valid token for an active account; sets req.user. The token's version must be current. */
export async function authenticate(req, _res, next) {
  try {
    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    const claims = m && readToken(m[1]);
    if (!claims) return next(unauthorized());
    const user = await User.findById(claims.sub);
    if (!user || !user.active || (user.tokenVersion || 0) !== claims.tv || user.role !== claims.role) return next(unauthorized());
    req.user = user;
    next();
  } catch (e) { next(e); }
}

/** Allows only the listed roles, e.g. allow('admin', 'staff'). */
export const allow = (...roles) => (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'forbidden', 'You do not have permission to do that.'));
  next();
};

export const staffOnly = allow('admin', 'staff');
export const adminOnly = allow('admin');
export const patientOnly = allow('patient');
