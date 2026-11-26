// Password hashing (bcrypt) and signed access tokens (JWT, HS256).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { settings } from '../config/env.js';

const ROUNDS = settings.env === 'test' ? 4 : 12;

export const hashPassword = (password) => bcrypt.hash(password, ROUNDS);
export const verifyPassword = (password, hash) => (hash ? bcrypt.compare(password, hash) : Promise.resolve(false));

/** Short-lived token. tv (token version) lets the server revoke every token of a user at once. */
export function signToken(user) {
  const ttl = user.role === 'patient' ? settings.jwt.patientTtl : settings.jwt.staffTtl;
  return jwt.sign({ sub: String(user._id), role: user.role, tv: user.tokenVersion || 0 }, settings.jwt.secret, { expiresIn: ttl, issuer: settings.jwt.issuer, algorithm: 'HS256' });
}

export function readToken(token) {
  try { return jwt.verify(token, settings.jwt.secret, { algorithms: ['HS256'], issuer: settings.jwt.issuer }); } catch { return null; }
}
