// Background jobs inside the API process: 24 h / 2 h reminders and a sweep for orphaned slot locks.
// Each reminder is claimed with a conditional update first, so two API instances never send it twice.
import { Appointment, SlotLock, ACTIVE } from '../models/index.js';
import { addDays, clinicClock, instant } from '../utils/time.js';
import { notifyPatient } from './notifications.js';

const HOUR = 3600000;

export async function sendDueReminders(nowMs = Date.now()) {
  const today = clinicClock(nowMs).date;
  const due = await Appointment.find({ status: 'confirmed', consentContact: true, date: { $gte: today, $lte: addDays(today, 2) }, $or: [{ 'reminders.h24': false }, { 'reminders.h2': false }] })
    .populate({ path: 'patient', select: 'name phone email user erasedAt' });
  let sent = 0;
  for (const a of due) {
    const until = instant(a.date, a.start) - nowMs;
    if (until <= 0) continue;
    let kind = null;
    if (!a.reminders.h2 && until <= 2 * HOUR) {
      const r = await Appointment.updateOne({ _id: a._id, 'reminders.h2': false }, { $set: { 'reminders.h2': true, 'reminders.h24': true } });
      if (r.modifiedCount) kind = 'reminder_2h';
    } else if (!a.reminders.h24 && until <= 24 * HOUR && until > 2 * HOUR) {
      const r = await Appointment.updateOne({ _id: a._id, 'reminders.h24': false }, { $set: { 'reminders.h24': true } });
      if (r.modifiedCount) kind = 'reminder_24h';
    }
    if (kind) { await notifyPatient(kind, a, a.patient); sent++; }
  }
  return sent;
}

/**
 * Removes locks left behind by an interrupted request (e.g. the process stopped between locking a slot and
 * saving the appointment), and request locks whose request is no longer pending.
 */
export async function sweepLocks(nowMs = Date.now()) {
  const old = new Date(nowMs - 10 * 60000);
  const ids = await SlotLock.distinct('appointment', { createdAt: { $lt: old } });
  if (!ids.length) return 0;
  const live = await Appointment.find({ _id: { $in: ids }, status: { $in: ACTIVE } }).select('_id rescheduleRequest').lean();
  const alive = new Set(live.map((a) => String(a._id)));
  const dead = ids.filter((i) => !alive.has(String(i)));
  const noRequest = live.filter((a) => a.rescheduleRequest?.status !== 'pending').map((a) => a._id);
  let removed = 0;
  if (dead.length) removed += (await SlotLock.deleteMany({ appointment: { $in: dead } })).deletedCount || 0;
  if (noRequest.length) removed += (await SlotLock.deleteMany({ appointment: { $in: noRequest }, kind: 'request' })).deletedCount || 0;
  return removed;
}

export function startBackgroundJobs({ reminders = true, everyMinutes = 5 } = {}) {
  const tick = async () => {
    try { if (reminders) await sendDueReminders(); await sweepLocks(); } catch (e) { console.error('[jobs]', e.message); }
  };
  const first = setTimeout(tick, 5000);
  const t = setInterval(tick, everyMinutes * 60000);
  first.unref(); t.unref();
  return () => { clearTimeout(first); clearInterval(t); };
}
