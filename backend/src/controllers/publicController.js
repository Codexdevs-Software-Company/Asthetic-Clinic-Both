// Endpoints the public website calls without signing in.
import mongoose from 'mongoose';
import { Department, Doctor, Message, Service } from '../models/index.js';
import { clinic, rules } from '../config/clinic.js';
import { bookingDays, daySlots } from '../services/availability.js';
import { resolveDoctorService } from '../services/appointments.js';
import { notifyStaff } from '../services/notifications.js';
import { logActivity } from '../services/activity.js';
import { publish } from '../services/events.js';
import { HttpError } from '../utils/http.js';
import { fmtTime } from '../utils/time.js';
import { availabilityQuery, contactInput } from '../validators.js';
import { departmentView, doctorView, serviceView } from './views.js';

const now = (req) => req.app.locals.now();
const publicRules = { windowDays: rules.windowDays, minNoticeMinutes: rules.minNoticeMinutes, cancellationCutoffHours: rules.cancellationCutoffHours, confirmation: rules.confirmation, videoConsultations: rules.videoConsultations };

export async function health(_req, res) {
  const db = mongoose.connection.readyState === 1 ? 'up' : 'down';
  res.status(db === 'up' ? 200 : 503).json({ ok: db === 'up', db, time: new Date().toISOString() });
}

/** Everything the booking pages need in one request. */
export async function catalog(_req, res) {
  const [departments, services, doctors] = await Promise.all([
    Department.find({ active: true }).sort({ sortOrder: 1, name: 1 }).lean(),
    Service.find({ active: true }).sort({ sortOrder: 1, name: 1 }).populate('department', 'name slug').lean(),
    Doctor.find({ active: true }).sort({ sortOrder: 1, name: 1 }).populate('department', 'name slug').populate('services', 'name slug').lean(),
  ]);
  res.set('Cache-Control', 'no-cache'); // revalidate every time (ETag) so staff changes show at once
  res.json({
    clinic, rules: publicRules,
    departments: departments.map(departmentView),
    services: services.filter((s) => !s.video || rules.videoConsultations).map(serviceView),
    doctors: doctors.map((d) => doctorView(d)),
  });
}

export async function doctors(_req, res) {
  const list = await Doctor.find({ active: true }).sort({ sortOrder: 1, name: 1 }).populate('department', 'name slug').populate('services', 'name slug').lean();
  res.json({ doctors: list.map((d) => doctorView(d)) });
}

export async function doctor(req, res) {
  const d = await Doctor.findOne({ slug: String(req.params.slug).toLowerCase(), active: true }).populate('department', 'name slug').populate('services', 'name slug duration').lean();
  if (!d) throw new HttpError(404, 'not_found', 'Doctor not found.');
  res.json({ doctor: doctorView(d) });
}

export async function availabilityDays(req, res) {
  const q = availabilityQuery.parse(req.query);
  const { doctor, service } = await resolveDoctorService(q);
  res.set('Cache-Control', 'no-store');
  res.json({ doctor: doctor.slug, service: service.slug, duration: service.duration, days: await bookingDays(doctor, service.duration, now(req)) });
}

export async function availabilitySlots(req, res) {
  const q = availabilityQuery.parse(req.query);
  if (!q.date) throw new HttpError(400, 'invalid_input', 'Choose a date.');
  const { doctor, service } = await resolveDoctorService(q);
  const { status, slots } = await daySlots(doctor, q.date, service.duration, now(req));
  res.set('Cache-Control', 'no-store');
  res.json({ doctor: doctor.slug, service: service.slug, duration: service.duration, date: q.date, status, slots: slots.map((start) => ({ start, time: fmtTime(start) })) });
}

export async function contact(req, res) {
  const m = contactInput.parse(req.body);
  const msg = await Message.create({ name: m.name, phone: m.phone, email: m.email, message: m.message });
  await logActivity(null, 'message.create', { entity: 'message', entityId: msg._id, summary: `From ${m.name}`, ip: req.ip });
  await notifyStaff('new_message', null, null, { name: m.name, text: `${m.name} (${m.phone}${m.email ? ', ' + m.email : ''}) wrote:\n\n${m.message}` });
  publish('message', { id: String(msg._id) }, { staff: true });
  res.status(201).json({ ok: true, id: String(msg._id) });
}
