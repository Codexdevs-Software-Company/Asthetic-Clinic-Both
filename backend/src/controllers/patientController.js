// The signed-in patient's own appointments and notifications.
import { Appointment, Notification, Patient } from '../models/index.js';
import {
  changeStatus, createAppointment, findByRef, patientView, requestReschedule, resolveDoctorService, withdrawReschedule, POPULATE,
} from '../services/appointments.js';
import { HttpError } from '../utils/http.js';
import { clinicClock } from '../utils/time.js';
import { bookInput, cancelInput, myListQuery, readInput, rescheduleRequestInput } from '../validators.js';

const now = (req) => req.app.locals.now();

async function myPatient(req) {
  const p = await Patient.findOne({ _id: req.user.patient, user: req.user._id });
  if (!p || p.erasedAt) throw new HttpError(403, 'no_record', 'Your patient record is not available. Please contact the clinic.');
  return p;
}

/** Loads an appointment and checks it belongs to the signed-in patient (404 otherwise, to avoid leaking refs). */
async function own(req) {
  const a = await findByRef(req.params.ref).catch(() => null);
  if (!a || String(a.patient?._id) !== String(req.user.patient)) throw new HttpError(404, 'not_found', 'Appointment not found.');
  return a;
}

export async function list(req, res) {
  const { scope } = myListQuery.parse(req.query);
  const today = clinicClock(now(req)).date;
  const filter = { patient: req.user.patient };
  if (scope === 'upcoming') Object.assign(filter, { date: { $gte: today }, status: { $in: ['pending', 'confirmed'] } });
  if (scope === 'past') filter.$or = [{ date: { $lt: today } }, { status: { $in: ['cancelled', 'rejected', 'completed', 'no_show'] } }];
  const rows = await Appointment.find(filter).sort(scope === 'upcoming' ? { date: 1, start: 1 } : { date: -1, start: -1 }).limit(200).populate(POPULATE);
  res.json({ appointments: rows.map((a) => patientView(a, now(req))) });
}

export async function get(req, res) {
  res.json({ appointment: patientView(await own(req), now(req)) });
}

export async function book(req, res) {
  const input = bookInput.parse(req.body);
  const patient = await myPatient(req);
  const { doctor, service } = await resolveDoctorService(input);
  const a = await createAppointment({
    patient, doctor, service, date: input.date, start: input.start, note: input.note, returning: input.returning, source: 'website', consentContact: input.consent.contact,
  }, { user: req.user, nowMs: now(req), ip: req.ip });
  res.status(201).json({ appointment: patientView(a, now(req)) });
}

export async function cancel(req, res) {
  const { reason } = cancelInput.parse(req.body || {});
  const a = await own(req);
  if (a.status === 'cancelled') return res.json({ appointment: patientView(a, now(req)) });
  await changeStatus(a, 'cancelled', { user: req.user, reason, nowMs: now(req), ip: req.ip });
  res.json({ appointment: patientView(a, now(req)) });
}

export async function reschedule(req, res) {
  const { date, start, reason } = rescheduleRequestInput.parse(req.body);
  const a = await own(req);
  await requestReschedule(a, date, start, reason, { user: req.user, nowMs: now(req), ip: req.ip });
  res.json({ appointment: patientView(a, now(req)) });
}

export async function withdraw(req, res) {
  const a = await own(req);
  await withdrawReschedule(a, { user: req.user, ip: req.ip });
  res.json({ appointment: patientView(a, now(req)) });
}

export async function notifications(req, res) {
  const rows = await Notification.find({ audience: 'patient', recipient: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({
    unread: rows.filter((n) => !n.readAt).length,
    notifications: rows.map((n) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, ref: n.ref, read: Boolean(n.readAt), createdAt: n.createdAt })),
  });
}

export async function readNotifications(req, res) {
  const { ids, all } = readInput.parse(req.body || {});
  const filter = { audience: 'patient', recipient: req.user._id, readAt: null };
  if (!all) filter._id = { $in: ids || [] };
  await Notification.updateMany(filter, { $set: { readAt: new Date() } });
  res.json({ ok: true });
}
