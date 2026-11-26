// Appointment workflow. Every change — by a patient, by staff, or by the system — goes through here, so the
// rules, slot locks, status history, activity log, notifications and live updates always stay in step.
import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import { Appointment, Doctor, Service, ACTIVE } from '../models/index.js';
import { rules } from '../config/clinic.js';
import { HttpError, notFound } from '../utils/http.js';
import { clinicClock, fmtDate, fmtTime, instant } from '../utils/time.js';
import { daySlots, dayReason } from './availability.js';
import { acquire, releaseAll, releaseExcept, settle, slotTaken, unitsFor } from './slotLocks.js';
import { actorOf, logActivity } from './activity.js';
import { notifyPatient, notifyStaff } from './notifications.js';
import { publish } from './events.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const newRef = () => 'BK-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const isStaff = (u) => u && (u.role === 'admin' || u.role === 'staff');
const when = (date, start) => `${fmtDate(date)}, ${fmtTime(start)}`;

export const POPULATE = [
  { path: 'patient', select: 'name phone email user consentContact erasedAt dateOfBirth gender' },
  { path: 'doctor', select: 'name slug bufferMinutes' },
  { path: 'service', select: 'name slug duration video' },
];

export async function findByRef(ref) {
  const a = await Appointment.findOne({ ref: String(ref).toUpperCase() }).populate(POPULATE);
  if (!a) throw notFound('Appointment');
  return a;
}

/** Resolves and checks the doctor + service pair. by: 'slug' (website) or 'id' (dashboard). */
export async function resolveDoctorService({ doctor, service }, { by = 'slug', online = true } = {}) {
  const [d, s] = await Promise.all([
    Doctor.findOne(by === 'slug' ? { slug: doctor } : { _id: doctor }),
    Service.findOne(by === 'slug' ? { slug: service } : { _id: service }),
  ]);
  if (!d || !d.active || (online && !d.acceptsOnlineBooking)) throw new HttpError(404, 'unknown_doctor', online ? 'That doctor is not taking online bookings.' : 'That doctor is not active.');
  if (!s || !s.active) throw new HttpError(404, 'unknown_service', 'That treatment is not available for booking.');
  if (s.video && !rules.videoConsultations) throw new HttpError(400, 'video_unavailable', 'Video consultations are not offered at the moment.');
  if (d.services.length && !d.services.some((x) => String(x) === String(s._id))) throw new HttpError(400, 'not_offered', `${d.name} does not offer ${s.name}.`);
  return { doctor: d, service: s };
}

async function assertBookable(doctor, date, start, duration, nowMs, opts) {
  const { status, slots } = await daySlots(doctor, date, duration, nowMs, opts);
  if (status !== 'open') throw new HttpError(409, 'day_unavailable', dayReason(status));
  if (!slots.includes(start)) throw slotTaken();
}

async function assertPatientFree(patientId, date, start, end, excludeId) {
  const clash = await Appointment.findOne({ patient: patientId, date, status: { $in: ACTIVE }, start: { $lt: end }, end: { $gt: start }, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).select('ref').lean();
  if (clash) throw new HttpError(409, 'patient_overlap', `You already have an appointment at that time (${clash.ref}).`);
}

const changeDeadline = (a) => instant(a.date, a.start) - rules.cancellationCutoffHours * 3600000;
export const patientCanChange = (a, nowMs = Date.now()) => ACTIVE.includes(a.status) && nowMs <= changeDeadline(a);
const hasStarted = (a, nowMs) => nowMs >= instant(a.date, a.start);

function addHistory(a, user, action, { from, to, detail } = {}) {
  const { actor, actorName, actorRole } = actorOf(user);
  a.history.push({ at: new Date(), actor, actorName, actorRole, action, fromStatus: from, toStatus: to, detail });
}

/** Tells every staff browser and the patient's browsers that the appointment changed. */
function broadcast(a, action) {
  const payload = { ref: a.ref, status: a.status, action, date: a.date };
  publish('appointment', payload, { staff: true });
  const userId = a.patient?.user;
  if (userId) publish('appointment', payload, { userId });
}

// ── Create ────────────────────────────────────────────────────

/**
 * Books an appointment. patient: Patient document. Online bookings (by the patient) follow every rule;
 * staff bookings may skip the notice period and the booking window.
 */
export async function createAppointment({ patient, doctor, service, date, start, note, returning, source = 'website', status, consentContact }, { user, nowMs = Date.now(), ip } = {}) {
  const staff = isStaff(user);
  const duration = service.duration;
  const end = start + duration;
  if (!staff) {
    const today = clinicClock(nowMs).date;
    const active = await Appointment.countDocuments({ patient: patient._id, status: { $in: ACTIVE }, date: { $gte: today } });
    if (active >= rules.maxActivePerPatient) throw new HttpError(409, 'too_many', `You already have ${active} upcoming appointments. Please contact the clinic to book more.`);
  }
  await assertPatientFree(patient._id, date, start, end);
  await assertBookable(doctor, date, start, duration, nowMs, { ignoreNotice: staff, staff });

  const _id = new mongoose.Types.ObjectId();
  await acquire(doctor._id, date, unitsFor(start, end, doctor.bufferMinutes), _id);
  const initial = status || (staff || rules.confirmation === 'instant' ? 'confirmed' : 'pending');
  let a;
  try {
    for (let tries = 0; !a; tries++) {
      try {
        a = await Appointment.create({
          _id, ref: newRef(), patient: patient._id, doctor: doctor._id, service: service._id, doctorName: doctor.name, serviceName: service.name,
          date, start, end, visitType: service.video ? 'video' : 'in-person', status: initial, source, returning: Boolean(returning), note,
          consentContact: consentContact ?? patient.consentContact, createdBy: user?._id,
          history: [{ at: new Date(), ...actorOf(user), action: 'created', toStatus: initial, detail: `${service.name} with ${doctor.name}, ${when(date, start)} · via ${source}` }],
        });
      } catch (e) { if (e?.code !== 11000 || tries >= 4) throw e; } // reference clash: try another
    }
  } catch (e) { await releaseAll(_id); throw e; }

  await a.populate(POPULATE);
  await logActivity(user, 'appointment.create', { entity: 'appointment', entityId: a.ref, summary: `${patient.name} · ${service.name} with ${doctor.name}, ${when(date, start)} (${initial})`, ip });
  await notifyPatient(initial === 'pending' ? 'request_received' : 'booking_confirmed', a, a.patient);
  if (!staff) await notifyStaff(initial === 'pending' ? 'new_request' : 'new_booking', a, a.patient);
  broadcast(a, 'created');
  return a;
}

// ── Status changes ────────────────────────────────────────────

const STAFF_MOVES = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['completed', 'no_show', 'cancelled'],
  completed: ['no_show'],
  no_show: ['completed'],
  cancelled: ['confirmed'],
  rejected: [],
};

export async function changeStatus(a, to, { user, reason, notify = true, nowMs = Date.now(), ip } = {}) {
  const from = a.status;
  if (from === to) return a;
  const staff = isStaff(user);
  if (staff) {
    if (!STAFF_MOVES[from]?.includes(to)) throw new HttpError(409, 'bad_transition', `An appointment that is ${from.replace('_', '-')} cannot be marked ${to.replace('_', '-')}.`);
  } else if (!(to === 'cancelled' && ACTIVE.includes(from))) {
    throw new HttpError(403, 'forbidden', 'You can only cancel your own upcoming appointments.');
  }
  if (['completed', 'no_show'].includes(to) && !hasStarted(a, nowMs)) throw new HttpError(409, 'not_started', 'Mark the outcome once the appointment time has started.');
  if (!staff && !patientCanChange(a, nowMs)) throw new HttpError(409, 'too_late', `Online changes close ${rules.cancellationCutoffHours} hours before the appointment. Please call the clinic.`);

  if (from === 'cancelled' && to === 'confirmed') {
    // Restoring: the time must still be free.
    if (hasStarted(a, nowMs)) throw new HttpError(409, 'too_late', 'This appointment time has passed.');
    const doctor = await Doctor.findById(a.doctor._id || a.doctor);
    await assertBookable(doctor, a.date, a.start, a.end - a.start, nowMs, { ignoreNotice: true, staff: true, excludeId: a._id });
    await acquire(doctor._id, a.date, unitsFor(a.start, a.end, doctor.bufferMinutes), a._id);
    a.statusReason = undefined; a.cancelledBy = undefined;
  }
  if (['cancelled', 'rejected'].includes(to)) {
    await releaseAll(a._id);
    if (a.rescheduleRequest?.status === 'pending') { a.rescheduleRequest.status = staff ? 'declined' : 'withdrawn'; a.rescheduleRequest.decidedAt = new Date(); }
    a.statusReason = reason;
    if (to === 'cancelled') a.cancelledBy = staff ? 'clinic' : 'patient';
  }
  a.status = to;
  addHistory(a, user, 'status', { from, to, detail: reason });
  await a.save();

  const verb = { confirmed: from === 'cancelled' ? 'restore' : 'confirm', rejected: 'reject', cancelled: 'cancel', completed: 'complete', no_show: 'no_show' }[to];
  await logActivity(user, `appointment.${verb}`, { entity: 'appointment', entityId: a.ref, summary: `${a.patient?.name} · ${from} → ${to}${reason ? ` (${reason})` : ''}`, ip });
  if (notify) {
    if (to === 'confirmed' && from === 'pending') await notifyPatient('confirmed_by_clinic', a, a.patient);
    if (to === 'confirmed' && from === 'cancelled') await notifyPatient('booking_confirmed', a, a.patient);
    if (to === 'rejected') await notifyPatient('rejected', a, a.patient, { reason });
    if (to === 'cancelled') await notifyPatient(staff ? 'cancelled_by_clinic' : 'cancelled_by_patient', a, a.patient, { reason });
  }
  if (to === 'cancelled' && !staff) await notifyStaff('patient_cancelled', a, a.patient, { reason });
  broadcast(a, to);
  return a;
}

// ── Moving (staff) ────────────────────────────────────────────

export async function moveAppointment(a, date, start, { user, notify = true, reason, nowMs = Date.now(), ip } = {}) {
  if (!ACTIVE.includes(a.status)) throw new HttpError(409, 'not_active', 'Only upcoming appointments can be moved.');
  if (date === a.date && start === a.start) return a;
  const doctor = await Doctor.findById(a.doctor._id || a.doctor);
  const duration = a.end - a.start;
  await assertPatientFree(a.patient._id || a.patient, date, start, start + duration, a._id);
  await assertBookable(doctor, date, start, duration, nowMs, { ignoreNotice: true, staff: true, excludeId: a._id });
  const units = unitsFor(start, start + duration, doctor.bufferMinutes);
  await acquire(doctor._id, date, units, a._id);
  await releaseExcept(a._id, units.map((minute) => ({ date, minute })));
  await settle(a._id);

  const before = when(a.date, a.start);
  if (a.rescheduleRequest?.status === 'pending') Object.assign(a.rescheduleRequest, { status: 'declined', decidedAt: new Date(), decidedBy: user?._id, response: 'The clinic set a different time.' });
  Object.assign(a, { date, start, end: start + duration, reminders: { h24: false, h2: false } });
  addHistory(a, user, 'moved', { detail: `${before} → ${when(date, start)}${reason ? ` · ${reason}` : ''}` });
  await a.save();
  await logActivity(user, 'appointment.move', { entity: 'appointment', entityId: a.ref, summary: `${a.patient?.name} · ${before} → ${when(date, start)}`, ip });
  if (notify) await notifyPatient('rescheduled', a, a.patient, { reason });
  broadcast(a, 'moved');
  return a;
}

// ── Reschedule requests (patient asks, staff decide) ──────────

export async function requestReschedule(a, date, start, reason, { user, nowMs = Date.now(), ip } = {}) {
  if (!patientCanChange(a, nowMs)) throw new HttpError(409, 'too_late', `Online changes close ${rules.cancellationCutoffHours} hours before the appointment. Please call the clinic.`);
  if (a.rescheduleRequest?.status === 'pending') throw new HttpError(409, 'request_open', 'You already asked to move this appointment. Withdraw that request first.');
  if (date === a.date && start === a.start) throw new HttpError(400, 'same_time', 'Choose a different date or time.');
  const doctor = await Doctor.findById(a.doctor._id || a.doctor);
  const duration = a.end - a.start;
  await assertPatientFree(a.patient._id, date, start, start + duration, a._id);
  await assertBookable(doctor, date, start, duration, nowMs, { excludeId: a._id });
  // Hold the requested time so nobody else takes it while staff decide.
  await acquire(doctor._id, date, unitsFor(start, start + duration, doctor.bufferMinutes), a._id, 'request');

  a.rescheduleRequest = { date, start, end: start + duration, reason, status: 'pending', requestedAt: new Date() };
  addHistory(a, user, 'reschedule_requested', { detail: `${when(a.date, a.start)} → ${when(date, start)}${reason ? ` · ${reason}` : ''}` });
  await a.save();
  await logActivity(user, 'appointment.reschedule_request', { entity: 'appointment', entityId: a.ref, summary: `Asked to move to ${when(date, start)}`, ip });
  await notifyStaff('reschedule_requested', a, a.patient, { toDate: date, toStart: start, reason });
  broadcast(a, 'reschedule_requested');
  return a;
}

const currentUnits = (a, doctor) => unitsFor(a.start, a.end, doctor.bufferMinutes).map((minute) => ({ date: a.date, minute }));

export async function withdrawReschedule(a, { user, ip } = {}) {
  if (a.rescheduleRequest?.status !== 'pending') throw new HttpError(409, 'no_request', 'There is no open request to withdraw.');
  const doctor = await Doctor.findById(a.doctor._id || a.doctor);
  await releaseExcept(a._id, currentUnits(a, doctor));
  Object.assign(a.rescheduleRequest, { status: 'withdrawn', decidedAt: new Date() });
  addHistory(a, user, 'reschedule_withdrawn');
  await a.save();
  await logActivity(user, 'appointment.reschedule_withdraw', { entity: 'appointment', entityId: a.ref, ip });
  await notifyStaff('reschedule_withdrawn', a, a.patient);
  broadcast(a, 'reschedule_withdrawn');
  return a;
}

export async function decideReschedule(a, decision, { user, response, notify = true, nowMs = Date.now(), ip } = {}) {
  const r = a.rescheduleRequest;
  if (r?.status !== 'pending') throw new HttpError(409, 'no_request', 'This appointment has no open reschedule request.');
  if (!ACTIVE.includes(a.status)) throw new HttpError(409, 'not_active', 'This appointment is no longer active.');
  const doctor = await Doctor.findById(a.doctor._id || a.doctor);
  if (decision === 'approve') {
    // Time off may have been added since the request; the held locks already guard against other bookings.
    const { status } = await daySlots(doctor, r.date, r.end - r.start, nowMs, { ignoreNotice: true, staff: true, excludeId: a._id });
    if (status !== 'open') throw new HttpError(409, 'day_unavailable', `${dayReason(status)} Decline the request instead.`);
    const units = unitsFor(r.start, r.end, doctor.bufferMinutes);
    await acquire(doctor._id, r.date, units, a._id);
    await releaseExcept(a._id, units.map((minute) => ({ date: r.date, minute })));
    await settle(a._id);
    const before = when(a.date, a.start);
    const wasPending = a.status === 'pending';
    Object.assign(a, { date: r.date, start: r.start, end: r.end, status: 'confirmed', reminders: { h24: false, h2: false } });
    Object.assign(r, { status: 'approved', decidedAt: new Date(), decidedBy: user._id, response });
    addHistory(a, user, 'reschedule_approved', { from: wasPending ? 'pending' : undefined, to: wasPending ? 'confirmed' : undefined, detail: `${before} → ${when(r.date, r.start)}` });
  } else {
    await releaseExcept(a._id, currentUnits(a, doctor));
    Object.assign(r, { status: 'declined', decidedAt: new Date(), decidedBy: user._id, response });
    addHistory(a, user, 'reschedule_declined', { detail: response });
  }
  await a.save();
  await logActivity(user, `appointment.reschedule_${decision}`, { entity: 'appointment', entityId: a.ref, summary: `${a.patient?.name}${response ? ` · ${response}` : ''}`, ip });
  if (notify) await notifyPatient(decision === 'approve' ? 'reschedule_approved' : 'reschedule_declined', a, a.patient, { reason: response });
  broadcast(a, `reschedule_${decision}d`);
  return a;
}

export async function setStaffNote(a, note, { user, ip } = {}) {
  a.staffNote = note || undefined;
  addHistory(a, user, 'note');
  await a.save();
  await logActivity(user, 'appointment.note', { entity: 'appointment', entityId: a.ref, ip });
  broadcast(a, 'note');
  return a;
}

// ── Views ─────────────────────────────────────────────────────

const requestView = (r) => (r ? { date: r.date, start: r.start, end: r.end, time: fmtTime(r.start), reason: r.reason, status: r.status, requestedAt: r.requestedAt, decidedAt: r.decidedAt, response: r.response } : null);
const PATIENT_ACTIONS = new Set(['created', 'status', 'moved', 'reschedule_requested', 'reschedule_withdrawn', 'reschedule_approved', 'reschedule_declined']);

/** What a patient sees: no staff notes, staff names shown as "The clinic". */
export function patientView(a, nowMs = Date.now()) {
  return {
    ref: a.ref,
    service: { name: a.serviceName, slug: a.service?.slug, duration: a.end - a.start },
    doctor: { name: a.doctorName, slug: a.doctor?.slug },
    date: a.date, start: a.start, end: a.end, duration: a.end - a.start, time: fmtTime(a.start),
    visitType: a.visitType, status: a.status, statusReason: a.statusReason, cancelledBy: a.cancelledBy, note: a.note,
    rescheduleRequest: requestView(a.rescheduleRequest),
    canChange: patientCanChange(a, nowMs), changeBy: new Date(changeDeadline(a)).toISOString(),
    createdAt: a.createdAt, updatedAt: a.updatedAt,
    history: a.history.filter((h) => PATIENT_ACTIONS.has(h.action)).map((h) => ({ at: h.at, action: h.action, from: h.fromStatus, to: h.toStatus, by: h.actorRole === 'patient' ? 'You' : h.actorRole === 'system' ? 'System' : 'The clinic', detail: h.detail })),
  };
}

/** What clinic staff see. */
export function staffView(a, { full = false } = {}) {
  const p = a.patient || {};
  const v = {
    id: String(a._id), ref: a.ref,
    patient: { id: p._id ? String(p._id) : undefined, name: p.name, phone: p.phone, email: p.email, hasAccount: Boolean(p.user), erased: Boolean(p.erasedAt) },
    name: p.name, phone: p.phone, email: p.email, // flat copies for tables
    doctor: { id: String(a.doctor?._id || a.doctor), name: a.doctorName, slug: a.doctor?.slug },
    service: { id: String(a.service?._id || a.service), name: a.serviceName, slug: a.service?.slug },
    date: a.date, start: a.start, end: a.end, duration: a.end - a.start, time: fmtTime(a.start),
    visitType: a.visitType, status: a.status, statusReason: a.statusReason, cancelledBy: a.cancelledBy, source: a.source, returning: a.returning,
    note: a.note, staffNote: a.staffNote, consentContact: a.consentContact,
    rescheduleRequest: requestView(a.rescheduleRequest),
    createdAt: a.createdAt, updatedAt: a.updatedAt,
  };
  if (full) {
    v.reminders = a.reminders;
    v.history = a.history.map((h) => ({ at: h.at, action: h.action, from: h.fromStatus, to: h.toStatus, by: h.actorName, role: h.actorRole, detail: h.detail }));
  }
  return v;
}
