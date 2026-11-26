// Slot locks: the database-level guarantee against double booking.
// A booking from start to end, plus the doctor's buffer, occupies every 5-minute unit in [start, end + buffer).
// Two bookings for the same doctor clash exactly when they share a unit, so a unique index on
// (doctor, date, minute) lets MongoDB reject the second one atomically — no transaction or replica set needed.
import { SlotLock } from '../models/index.js';
import { rules } from '../config/clinic.js';
import { HttpError } from '../utils/http.js';

const U = rules.unitMinutes;

export function unitsFor(start, end, buffer) {
  const out = [];
  for (let m = start; m < end + buffer; m += U) out.push(m);
  return out;
}

const key = (date, minute) => `${date}|${minute}`;
const isDuplicate = (e) => e?.code === 11000 || e?.writeErrors?.some?.((w) => (w.code ?? w.err?.code) === 11000);

export const slotTaken = () => new HttpError(409, 'slot_taken', 'Sorry, that time has just been taken. Please choose another time.');

/**
 * Locks the given units for an appointment. Units the appointment already holds are skipped,
 * so an appointment can move to an overlapping time. Throws slot_taken (and leaves nothing behind) on a clash.
 */
export async function acquire(doctorId, date, units, appointmentId, kind = 'booking') {
  const held = await SlotLock.find({ appointment: appointmentId, doctor: doctorId, date, minute: { $in: units } }).select('minute').lean();
  const mine = new Set(held.map((l) => l.minute));
  const fresh = units.filter((m) => !mine.has(m));
  if (!fresh.length) return;
  try {
    await SlotLock.insertMany(fresh.map((minute) => ({ doctor: doctorId, date, minute, appointment: appointmentId, kind })), { ordered: true });
  } catch (e) {
    // Roll back whatever this call managed to insert before the clash.
    await SlotLock.deleteMany({ appointment: appointmentId, doctor: doctorId, date, minute: { $in: fresh } });
    if (isDuplicate(e)) throw slotTaken();
    throw e;
  }
}

/** Releases every lock of the appointment except those listed in keep [{date, minute}]. */
export async function releaseExcept(appointmentId, keep = []) {
  const k = new Set(keep.map((x) => key(x.date, x.minute)));
  const locks = await SlotLock.find({ appointment: appointmentId }).select('_id date minute').lean();
  const drop = locks.filter((l) => !k.has(key(l.date, l.minute))).map((l) => l._id);
  if (drop.length) await SlotLock.deleteMany({ _id: { $in: drop } });
}

export const releaseAll = (appointmentId) => SlotLock.deleteMany({ appointment: appointmentId });

/** Marks all remaining locks of an appointment as normal booking locks (after a request is approved). */
export const settle = (appointmentId) => SlotLock.updateMany({ appointment: appointmentId }, { $set: { kind: 'booking' } });
