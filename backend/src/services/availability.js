// Availability engine: the single source of truth for which times can be booked with a doctor.
// Free time = the doctor's weekly working windows − active appointments − times held by pending reschedule
// requests − time off (the doctor's own and clinic-wide), keeping the doctor's buffer between visits.
import { Appointment, TimeOff, ACTIVE } from '../models/index.js';
import { rules } from '../config/clinic.js';
import { addDays, clinicClock, toMin, weekday } from '../utils/time.js';

export const windowsFor = (doctor, date) => doctor.weeklyHours
  .filter((w) => w.day === weekday(date))
  .map((w) => [toMin(w.start), toMin(w.end)])
  .sort((a, b) => a[0] - b[0]);

/** Busy intervals per date for one doctor across a date range. */
async function busyByDate(doctorId, from, to, excludeId) {
  const notMe = excludeId ? { _id: { $ne: excludeId } } : {};
  const [appts, requests, off] = await Promise.all([
    Appointment.find({ doctor: doctorId, date: { $gte: from, $lte: to }, status: { $in: ACTIVE }, ...notMe }).select('date start end').lean(),
    Appointment.find({ doctor: doctorId, 'rescheduleRequest.status': 'pending', 'rescheduleRequest.date': { $gte: from, $lte: to }, ...notMe }).select('rescheduleRequest').lean(),
    TimeOff.find({ date: { $gte: from, $lte: to }, doctor: { $in: [doctorId, null] } }).select('date start end doctor').lean(),
  ]);
  const map = new Map();
  const add = (date, s, e, kind) => { if (!map.has(date)) map.set(date, []); map.get(date).push({ s, e, kind }); };
  appts.forEach((a) => add(a.date, a.start, a.end, 'appointment'));
  requests.forEach((a) => add(a.rescheduleRequest.date, a.rescheduleRequest.start, a.rescheduleRequest.end, 'request'));
  off.forEach((b) => add(b.date, b.start, b.end, b.doctor ? 'time_off' : 'clinic_closed'));
  return map;
}

/** 'open' | 'past' | 'too_far' | 'closed' (no working hours) | 'holiday' (clinic closed all day) | 'off' (doctor away all day) */
export function dayStatus(doctor, date, nowMs, busy = [], { patient = true } = {}) {
  const today = clinicClock(nowMs).date;
  if (date < today) return 'past';
  if (patient && date > addDays(today, rules.windowDays)) return 'too_far';
  const wins = windowsFor(doctor, date);
  if (!wins.length) return 'closed';
  const covers = (kind) => busy.some((x) => x.kind === kind && x.s <= wins[0][0] && x.e >= wins.at(-1)[1]);
  if (covers('clinic_closed')) return 'holiday';
  if (covers('time_off')) return 'off';
  return 'open';
}

function computeSlots(doctor, date, duration, nowMs, busy, { ignoreNotice = false } = {}) {
  const clock = clinicClock(nowMs);
  const earliest = date === clock.date ? clock.minutes + (ignoreNotice ? 0 : rules.minNoticeMinutes) : -1;
  const step = doctor.slotStepMinutes || 30;
  const buffer = doctor.bufferMinutes ?? 10;
  const out = [];
  for (const [a, b] of windowsFor(doctor, date)) {
    for (let s = a; s + duration <= b; s += step) {
      if (s < earliest) continue;
      const e = s + duration;
      if (!busy.some((x) => s < x.e + buffer && x.s < e + buffer)) out.push(s);
    }
  }
  return out;
}

/**
 * Free start times for one doctor, date and duration.
 * options: ignoreNotice (staff may book inside the notice period), excludeId (an appointment being moved),
 * staff (no booking-window limit).
 */
export async function daySlots(doctor, date, duration, nowMs = Date.now(), options = {}) {
  const busy = (await busyByDate(doctor._id, date, date, options.excludeId)).get(date) || [];
  const status = dayStatus(doctor, date, nowMs, busy, { patient: !options.staff });
  return { status, slots: status === 'open' ? computeSlots(doctor, date, duration, nowMs, busy, options) : [], busy };
}
export const freeSlots = async (...args) => (await daySlots(...args)).slots;

/** Every day in the online booking window with whether it still has a free time. Two queries in total. */
export async function bookingDays(doctor, duration, nowMs = Date.now()) {
  const today = clinicClock(nowMs).date;
  const last = addDays(today, rules.windowDays);
  const busy = await busyByDate(doctor._id, today, last);
  return Array.from({ length: rules.windowDays + 1 }, (_, i) => {
    const date = addDays(today, i);
    const b = busy.get(date) || [];
    const status = dayStatus(doctor, date, nowMs, b);
    const slots = status === 'open' ? computeSlots(doctor, date, duration, nowMs, b).length : 0;
    return { date, available: slots > 0, slots, status: status === 'open' && !slots ? 'full' : status };
  });
}

/** Explains why a time cannot be booked, for clear error messages. */
export function dayReason(status) {
  return {
    past: 'That date has passed.',
    too_far: `Online bookings open up to ${rules.windowDays} days ahead.`,
    closed: 'The doctor does not work on that day.',
    holiday: 'The clinic is closed that day.',
    off: 'The doctor is away that day.',
  }[status];
}
