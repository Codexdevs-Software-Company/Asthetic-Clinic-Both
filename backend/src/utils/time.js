// Booking dates are clinic-local "YYYY-MM-DD" strings and times are minutes after clinic midnight,
// so the server's own time zone never matters.
import { clinic } from '../config/clinic.js';

const pad = (n) => String(n).padStart(2, '0');
const OFFSET_MS = clinic.utcOffsetMinutes * 60000;

/** Current clinic-local date and minute of the day. */
export function clinicClock(nowMs = Date.now()) {
  const d = new Date(nowMs + OFFSET_MS);
  return { date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

export const isDate = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s); // rejects 2026-02-30, 2026-13-01
};
export const isHHMM = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const weekday = (date) => new Date(date + 'T00:00:00Z').getUTCDay();
export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Absolute UTC timestamp (ms) of a clinic-local date and minute. */
export const instant = (date, minutes) => Date.parse(date + 'T00:00:00Z') + minutes * 60000 - OFFSET_MS;

export function fmtTime(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
}
export function fmtDate(date) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
