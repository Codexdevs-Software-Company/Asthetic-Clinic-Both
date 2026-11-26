// Staff: patient records.
import { Appointment, Patient, User, ACTIVE } from '../models/index.js';
import { staffView, POPULATE } from '../services/appointments.js';
import { logActivity } from '../services/activity.js';
import { HttpError, escapeRegex } from '../utils/http.js';
import { clinicClock } from '../utils/time.js';
import { patientInput, patientQuery, patientUpdate } from '../validators.js';
import { patientRecordView } from './views.js';

const now = (req) => req.app.locals.now();

async function load(id) {
  const p = await Patient.findById(id);
  if (!p) throw new HttpError(404, 'not_found', 'Patient not found.');
  return p;
}

export async function list(req, res) {
  const q = patientQuery.parse(req.query);
  const filter = { erasedAt: null };
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    const digits = q.q.replace(/\D/g, '');
    filter.$or = [{ name: rx }, { email: rx }];
    if (digits.length >= 4) filter.$or.push({ phone: new RegExp(escapeRegex(digits.replace(/^0/, '92'))) }, { phone: new RegExp(escapeRegex(digits)) });
  }
  const [total, rows] = await Promise.all([
    Patient.countDocuments(filter),
    Patient.find(filter).sort({ name: 1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
  ]);
  const today = clinicClock(now(req)).date;
  const ids = rows.map((p) => p._id);
  const appts = await Appointment.find({ patient: { $in: ids } }).select('patient date start status').lean();
  const by = new Map();
  for (const a of appts) {
    const k = String(a.patient);
    if (!by.has(k)) by.set(k, { visits: 0, next: null, last: null });
    const s = by.get(k);
    if (a.status === 'completed') s.visits++;
    if (ACTIVE.includes(a.status) && a.date >= today && (!s.next || a.date < s.next)) s.next = a.date;
    if (a.status === 'completed' && (!s.last || a.date > s.last)) s.last = a.date;
  }
  res.json({ total, page: q.page, pageSize: q.pageSize, patients: rows.map((p) => patientRecordView(p, by.get(String(p._id)) || { visits: 0, next: null, last: null })) });
}

export async function get(req, res) {
  const p = await load(req.params.id);
  const appts = await Appointment.find({ patient: p._id }).sort({ date: -1, start: -1 }).limit(200).populate(POPULATE);
  res.json({ patient: patientRecordView(p), appointments: appts.map((a) => staffView(a)) });
}

export async function create(req, res) {
  const input = patientInput.parse(req.body);
  const dup = await Patient.findOne({ phone: input.phone, erasedAt: null }).select('_id name').lean();
  if (dup) throw new HttpError(409, 'exists', `${dup.name} already has this phone number.`, { id: String(dup._id) });
  const p = await Patient.create({ ...input, createdBy: req.user._id });
  await logActivity(req.user, 'patient.create', { entity: 'patient', entityId: p._id, summary: p.name, ip: req.ip });
  res.status(201).json({ patient: patientRecordView(p) });
}

export async function update(req, res) {
  const input = patientUpdate.parse(req.body);
  const p = await load(req.params.id);
  if (p.erasedAt) throw new HttpError(409, 'erased', 'This record was erased.');
  if (input.phone && input.phone !== p.phone && (await Patient.exists({ phone: input.phone, erasedAt: null, _id: { $ne: p._id } }))) throw new HttpError(409, 'exists', 'Another patient has this phone number.');
  Object.assign(p, input);
  await p.save();
  if (p.user && (input.name || input.phone)) await User.updateOne({ _id: p.user }, { $set: { ...(input.name ? { name: input.name } : {}), ...(input.phone ? { phone: input.phone } : {}) } });
  await logActivity(req.user, 'patient.update', { entity: 'patient', entityId: p._id, summary: p.name, ip: req.ip });
  res.json({ patient: patientRecordView(p) });
}

/** Right to erasure: removes who the patient is but keeps appointment slots for reporting. Admin only. */
export async function erase(req, res) {
  const p = await load(req.params.id);
  const today = clinicClock(now(req)).date;
  if (await Appointment.exists({ patient: p._id, status: { $in: ACTIVE }, date: { $gte: today } })) throw new HttpError(409, 'has_upcoming', 'Cancel this patient’s upcoming appointments first.');
  const name = p.name;
  Object.assign(p, { name: '[erased]', phone: '[erased]', email: undefined, dateOfBirth: undefined, staffNotes: undefined, consentContact: false, erasedAt: new Date() });
  await p.save();
  await Appointment.updateMany({ patient: p._id }, { $unset: { note: 1, staffNote: 1 } });
  if (p.user) await User.updateOne({ _id: p.user }, { $set: { active: false, name: '[erased]', email: `erased-${p._id}@erased.invalid` }, $unset: { phone: 1 }, $inc: { tokenVersion: 1 } });
  await logActivity(req.user, 'patient.erase', { entity: 'patient', entityId: p._id, summary: `Personal data erased (was ${name.slice(0, 1)}.)`, ip: req.ip });
  res.json({ ok: true });
}
