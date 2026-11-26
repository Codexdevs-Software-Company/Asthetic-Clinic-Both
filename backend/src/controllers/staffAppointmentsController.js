// Staff: appointments, availability, the day schedule and dashboard statistics.
import { Appointment, Doctor, Message, Notification, Patient, Service, TimeOff, ACTIVE } from '../models/index.js';
import {
  changeStatus, createAppointment, decideReschedule, findByRef, moveAppointment, resolveDoctorService, setStaffNote, staffView, POPULATE,
} from '../services/appointments.js';
import { daySlots, windowsFor } from '../services/availability.js';
import { logActivity } from '../services/activity.js';
import { HttpError, csvCell, escapeRegex } from '../utils/http.js';
import { addDays, clinicClock, fmtTime } from '../utils/time.js';
import {
  decideRescheduleInput, listQuery, rangeQuery, scheduleQuery, staffAvailabilityQuery, staffBookInput, staffUpdateInput,
} from '../validators.js';
import { doctorView } from './views.js';

const now = (req) => req.app.locals.now();

/** Builds the MongoDB filter for the appointment list and export. */
async function buildFilter(q, today) {
  const and = [];
  if (q.from) and.push({ date: { $gte: q.from } });
  if (q.to) and.push({ date: { $lte: q.to } });
  if (q.doctor) and.push({ doctor: q.doctor });
  if (q.patient) and.push({ patient: q.patient });
  if (q.status === 'active') and.push({ status: { $in: ACTIVE } });
  else if (q.status === 'requests') and.push({ date: { $gte: today } }, { $or: [{ status: 'pending' }, { 'rescheduleRequest.status': 'pending' }] });
  else if (q.status) and.push({ status: q.status });
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    const digits = q.q.replace(/\D/g, '');
    const who = [{ name: rx }, { email: rx }];
    if (digits.length >= 4) who.push({ phone: new RegExp(escapeRegex(digits.replace(/^0/, '92'))) }, { phone: new RegExp(escapeRegex(digits)) });
    const ids = (await Patient.find({ $or: who }).select('_id').limit(500).lean()).map((p) => p._id);
    and.push({ $or: [{ ref: new RegExp(escapeRegex(q.q.toUpperCase())) }, { patient: { $in: ids } }] });
  }
  return and.length ? { $and: and } : {};
}

export async function list(req, res) {
  const q = listQuery.parse(req.query);
  const filter = await buildFilter(q, clinicClock(now(req)).date);
  const [total, rows] = await Promise.all([
    Appointment.countDocuments(filter),
    Appointment.find(filter).sort({ date: 1, start: 1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).populate(POPULATE),
  ]);
  res.json({ total, page: q.page, pageSize: q.pageSize, appointments: rows.map((a) => staffView(a)) });
}

export async function get(req, res) {
  const a = await findByRef(req.params.ref);
  const notes = await Notification.find({ appointment: a._id, audience: 'patient' }).sort({ createdAt: 1 }).lean();
  res.json({
    appointment: staffView(a, { full: true }),
    notifications: notes.map((n) => ({ type: n.type, title: n.title, at: n.createdAt, deliveries: n.deliveries })),
  });
}

export async function create(req, res) {
  const input = staffBookInput.parse(req.body);
  const { doctor, service } = await resolveDoctorService(input, { by: 'id', online: false });
  let patient;
  if (input.patient) {
    patient = await Patient.findById(input.patient);
    if (!patient || patient.erasedAt) throw new HttpError(404, 'not_found', 'Patient not found.');
  } else {
    patient = await Patient.findOne({ phone: input.newPatient.phone, erasedAt: null });
    if (!patient) {
      patient = await Patient.create({ ...input.newPatient, consentContact: input.consentContact, source: input.source, createdBy: req.user._id });
      await logActivity(req.user, 'patient.create', { entity: 'patient', entityId: patient._id, summary: patient.name, ip: req.ip });
    }
  }
  const a = await createAppointment({
    patient, doctor, service, date: input.date, start: input.start, note: input.note, returning: input.returning,
    source: input.source, status: input.status, consentContact: input.consentContact,
  }, { user: req.user, nowMs: now(req), ip: req.ip });
  res.status(201).json({ appointment: staffView(a) });
}

export async function update(req, res) {
  const u = staffUpdateInput.parse(req.body);
  const a = await findByRef(req.params.ref);
  const opts = { user: req.user, nowMs: now(req), notify: u.notifyPatient, reason: u.reason, ip: req.ip };
  if (u.date != null) await moveAppointment(a, u.date, u.start, opts);
  if (u.status && u.status !== a.status) await changeStatus(a, u.status, opts);
  if (u.staffNote !== undefined && u.staffNote !== (a.staffNote || '')) await setStaffNote(a, u.staffNote, opts);
  res.json({ appointment: staffView(a, { full: true }) });
}

export async function decide(req, res) {
  const { decision, response, notifyPatient } = decideRescheduleInput.parse(req.body);
  const a = await findByRef(req.params.ref);
  await decideReschedule(a, decision, { user: req.user, response, notify: notifyPatient, nowMs: now(req), ip: req.ip });
  res.json({ appointment: staffView(a, { full: true }) });
}

export async function exportCsv(req, res) {
  const q = listQuery.parse(req.query);
  const rows = await Appointment.find(await buildFilter(q, clinicClock(now(req)).date)).sort({ date: 1, start: 1 }).limit(20000).populate(POPULATE);
  const head = ['ref', 'date', 'time', 'duration', 'doctor', 'service', 'visit_type', 'status', 'patient', 'phone', 'email', 'source', 'created_at'];
  const lines = rows.map((a) => [a.ref, a.date, fmtTime(a.start), a.end - a.start, a.doctorName, a.serviceName, a.visitType, a.status, a.patient?.name, a.patient?.phone, a.patient?.email, a.source, a.createdAt?.toISOString()].map(csvCell).join(','));
  await logActivity(req.user, 'appointments.export', { entity: 'appointment', summary: `${rows.length} rows, ${q.from || 'start'} → ${q.to || 'end'}`, ip: req.ip });
  res.type('text/csv').attachment(`appointments-${q.from || 'all'}-${q.to || 'all'}.csv`).send([head.join(','), ...lines].join('\n'));
}

/** Free times for staff bookings: same rules as online, but no notice period or booking window. */
export async function availability(req, res) {
  const q = staffAvailabilityQuery.parse(req.query);
  const { doctor, service } = await resolveDoctorService(q, { by: 'id', online: false });
  let excludeId;
  let duration = service.duration;
  if (q.exclude) { const a = await Appointment.findOne({ ref: q.exclude }).select('_id start end').lean(); excludeId = a?._id; if (a) duration = a.end - a.start; }
  const { status, slots } = await daySlots(doctor, q.date, duration, now(req), { ignoreNotice: true, staff: true, excludeId });
  res.json({ date: q.date, status, duration, slots: slots.map((s) => ({ start: s, time: fmtTime(s) })) });
}

/** One day for the schedule screen: doctors' working hours, appointments, time off, free times. */
export async function schedule(req, res) {
  const q = scheduleQuery.parse(req.query);
  const date = q.date || clinicClock(now(req)).date;
  const doctors = await Doctor.find({ active: true }).sort({ sortOrder: 1, name: 1 });
  const selected = q.doctor ? doctors.find((d) => String(d._id) === q.doctor) : doctors[0];
  if (q.doctor && !selected) throw new HttpError(404, 'not_found', 'Doctor not found.');
  const docFilter = selected ? { doctor: selected._id } : {};
  const [appts, off, consult] = await Promise.all([
    Appointment.find({ date, status: { $nin: ['cancelled', 'rejected'] }, ...docFilter }).sort({ start: 1 }).populate(POPULATE),
    TimeOff.find({ date, doctor: { $in: [selected?._id ?? null, null] } }).sort({ start: 1 }).lean(),
    Service.findOne({ active: true, video: false }).sort({ duration: 1, sortOrder: 1 }).lean(),
  ]);
  const free = selected && consult ? await daySlots(selected, date, consult.duration, now(req), { ignoreNotice: true, staff: true }) : { status: 'closed', slots: [] };
  res.json({
    date,
    doctors: doctors.map((d) => ({ id: String(d._id), name: d.name, slug: d.slug })),
    doctor: selected ? { ...doctorView(selected, { staff: true }), windows: windowsFor(selected, date) } : null,
    dayStatus: free.status,
    appointments: appts.map((a) => staffView(a)),
    timeOff: off.map((b) => ({ id: String(b._id), start: b.start, end: b.end, reason: b.reason, clinicWide: !b.doctor })),
    free: consult ? { service: { id: String(consult._id), name: consult.name, duration: consult.duration }, slots: free.slots.map((s) => ({ start: s, time: fmtTime(s) })) } : null,
  });
}

/** Counts for the dashboard and reports. Aggregations run in MongoDB. */
export async function stats(req, res) {
  const q = rangeQuery.parse(req.query);
  const today = clinicClock(now(req)).date;
  const doc = q.doctor ? { doctor: (await Doctor.findById(q.doctor).select('_id'))?._id } : {};
  const from30 = addDays(today, -30);
  const group = (match, by, limit) => Appointment.aggregate([{ $match: { ...doc, ...match } }, { $group: { _id: `$${by}`, n: { $sum: 1 } } }, { $sort: { n: -1 } }, ...(limit ? [{ $limit: limit }] : [])]);
  const [todayN, next7, pending, requests, newMessages, patients, last30, byDay, bySource, topServices, byDoctor] = await Promise.all([
    Appointment.countDocuments({ ...doc, date: today, status: { $nin: ['cancelled', 'rejected'] } }),
    Appointment.countDocuments({ ...doc, date: { $gte: today, $lte: addDays(today, 6) }, status: { $in: ACTIVE } }),
    Appointment.countDocuments({ ...doc, status: 'pending', date: { $gte: today } }),
    Appointment.countDocuments({ ...doc, 'rescheduleRequest.status': 'pending', status: { $in: ACTIVE } }),
    Message.countDocuments({ status: 'new' }),
    Patient.countDocuments({ erasedAt: null }),
    group({ date: { $gte: from30, $lte: today } }, 'status'),
    group({ date: { $gte: addDays(today, -29), $lte: addDays(today, 14) }, status: { $nin: ['cancelled', 'rejected'] } }, 'date'),
    group({ date: { $gte: addDays(today, -90) } }, 'source'),
    group({ date: { $gte: addDays(today, -90) }, status: { $nin: ['cancelled', 'rejected'] } }, 'serviceName', 6),
    group({ date: { $gte: from30, $lte: addDays(today, 30) }, status: { $nin: ['cancelled', 'rejected'] } }, 'doctorName'),
  ]);
  const rows = (list, key) => list.map((x) => ({ [key]: x._id, n: x.n }));
  res.json({
    today: { date: today, appointments: todayN },
    next7Days: next7, pending, requests, newMessages, patients,
    last30Days: rows(last30, 'status'),
    byDay: rows(byDay, 'date').sort((a, b) => a.date.localeCompare(b.date)),
    bySource: rows(bySource, 'source'),
    topServices: rows(topServices, 'name'),
    byDoctor: rows(byDoctor, 'name'),
  });
}
