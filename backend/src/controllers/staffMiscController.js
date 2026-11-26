// Staff: time off, contact messages, the staff notification feed, staff accounts and the activity log.
import { ActivityLog, Appointment, Doctor, Message, Notification, TimeOff, User, ACTIVE } from '../models/index.js';
import { hashPassword } from '../services/auth.js';
import { logActivity } from '../services/activity.js';
import { publish } from '../services/events.js';
import { HttpError, escapeRegex } from '../utils/http.js';
import { addDays, clinicClock, fmtDate, fmtTime } from '../utils/time.js';
import { messageQuery, messageStatus, pageQuery, readInput, timeOffInput, timeOffQuery, userInput, userUpdate } from '../validators.js';

const now = (req) => req.app.locals.now();

// ── Time off ──────────────────────────────────────────────────
export async function timeOff(req, res) {
  const q = timeOffQuery.parse(req.query);
  const filter = { date: { $gte: q.from || clinicClock(now(req)).date } };
  if (q.doctor) filter.doctor = { $in: [q.doctor, null] };
  const list = await TimeOff.find(filter).sort({ date: 1, start: 1 }).limit(500).populate('doctor', 'name').populate('createdBy', 'name').lean();
  res.json({ timeOff: list.map((b) => ({ id: String(b._id), date: b.date, start: b.start, end: b.end, reason: b.reason, doctor: b.doctor ? { id: String(b.doctor._id), name: b.doctor.name } : null, createdBy: b.createdBy?.name })) });
}

export async function addTimeOff(req, res) {
  const v = timeOffInput.parse(req.body);
  let doctor = null;
  if (v.doctor) { doctor = await Doctor.findById(v.doctor); if (!doctor) throw new HttpError(404, 'not_found', 'Doctor not found.'); }
  const days = [];
  for (let d = v.date; d <= (v.toDate || v.date); d = addDays(d, 1)) { days.push(d); if (days.length > 120) throw new HttpError(400, 'too_long', 'Block at most 120 days at a time.'); }
  const created = await TimeOff.insertMany(days.map((date) => ({ doctor: doctor?._id ?? null, date, start: v.start, end: v.end, reason: v.reason, createdBy: req.user._id })));
  // Existing appointments are kept; staff are shown which ones now need moving.
  const clashes = await Appointment.find({ date: { $in: days }, status: { $in: ACTIVE }, start: { $lt: v.end }, end: { $gt: v.start }, ...(doctor ? { doctor: doctor._id } : {}) })
    .sort({ date: 1, start: 1 }).populate('patient', 'name').lean();
  const who = doctor ? doctor.name : 'whole clinic';
  await logActivity(req.user, 'time_off.create', { entity: 'time_off', entityId: created[0]._id, summary: `${who}: ${v.date}${v.toDate && v.toDate !== v.date ? ` → ${v.toDate}` : ''}${v.start === 0 && v.end === 1440 ? ' (all day)' : `, ${fmtTime(v.start)}–${fmtTime(v.end)}`}`, ip: req.ip });
  publish('schedule', { dates: days }, { staff: true });
  res.status(201).json({
    created: created.length,
    affected: clashes.map((a) => ({ ref: a.ref, date: a.date, time: fmtTime(a.start), name: a.patient?.name, doctor: a.doctorName })),
  });
}

export async function deleteTimeOff(req, res) {
  const b = await TimeOff.findById(req.params.id);
  if (!b) throw new HttpError(404, 'not_found', 'Time off not found.');
  await b.deleteOne();
  await logActivity(req.user, 'time_off.delete', { entity: 'time_off', entityId: b._id, summary: `${fmtDate(b.date)} ${fmtTime(b.start)}–${fmtTime(b.end)}`, ip: req.ip });
  publish('schedule', { dates: [b.date] }, { staff: true });
  res.json({ ok: true });
}

// ── Contact messages ──────────────────────────────────────────
export async function messages(req, res) {
  const { status } = messageQuery.parse(req.query);
  const rows = await Message.find(status === 'all' ? { status: { $ne: 'archived' } } : { status }).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ messages: rows.map((m) => ({ id: String(m._id), name: m.name, phone: m.phone, email: m.email, message: m.message, status: m.status, createdAt: m.createdAt })) });
}

export async function updateMessage(req, res) {
  const { status } = messageStatus.parse(req.body);
  const m = await Message.findById(req.params.id);
  if (!m) throw new HttpError(404, 'not_found', 'Message not found.');
  m.status = status;
  await m.save();
  publish('message', { id: String(m._id) }, { staff: true });
  res.json({ ok: true });
}

// ── Staff notification feed ───────────────────────────────────
export async function notifications(req, res) {
  const rows = await Notification.find({ audience: 'staff' }).sort({ createdAt: -1 }).limit(40).lean();
  const me = String(req.user._id);
  const view = rows.map((n) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, ref: n.ref, read: (n.readBy || []).some((u) => String(u) === me), createdAt: n.createdAt }));
  res.json({ unread: view.filter((n) => !n.read).length, notifications: view });
}

export async function readNotifications(req, res) {
  const { ids, all } = readInput.parse(req.body || {});
  const filter = { audience: 'staff', readBy: { $ne: req.user._id } };
  if (!all) filter._id = { $in: ids || [] };
  await Notification.updateMany(filter, { $addToSet: { readBy: req.user._id } });
  res.json({ ok: true });
}

// ── Staff accounts (admin) ────────────────────────────────────
const userRow = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, active: u.active, doctor: u.doctor ? String(u.doctor) : null, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt });

export async function users(_req, res) {
  const list = await User.find({ role: { $in: ['admin', 'staff'] } }).sort({ active: -1, name: 1 }).lean();
  res.json({ users: list.map(userRow) });
}

export async function createUser(req, res) {
  const u = userInput.parse(req.body);
  if (await User.exists({ email: u.email })) throw new HttpError(409, 'exists', 'An account with that email already exists.');
  const user = await User.create({ name: u.name, email: u.email, role: u.role, doctor: u.doctor, passwordHash: await hashPassword(u.password) });
  await logActivity(req.user, 'user.create', { entity: 'user', entityId: user._id, summary: `${user.email} (${user.role})`, ip: req.ip });
  res.status(201).json({ user: userRow(user) });
}

export async function updateUser(req, res) {
  const input = userUpdate.parse(req.body);
  const user = await User.findById(req.params.id);
  if (!user || user.role === 'patient') throw new HttpError(404, 'not_found', 'Staff member not found.');
  const self = String(user._id) === String(req.user._id);
  if (self && (input.active === false || (input.role && input.role !== 'admin'))) throw new HttpError(400, 'self', 'You cannot remove your own admin access.');
  if (user.role === 'admin' && (input.active === false || input.role === 'staff') && (await User.countDocuments({ role: 'admin', active: true })) <= 1) throw new HttpError(400, 'last_admin', 'Keep at least one active admin.');
  if (input.name) user.name = input.name;
  if (input.role) user.role = input.role;
  if (input.active !== undefined) user.active = input.active;
  if (input.password) user.passwordHash = await hashPassword(input.password);
  if (input.role || input.active === false || input.password) user.tokenVersion = (user.tokenVersion || 0) + 1; // signs them out
  await user.save();
  await logActivity(req.user, 'user.update', { entity: 'user', entityId: user._id, summary: `${user.email}: ${Object.keys(input).filter((k) => k !== 'password').join(', ')}${input.password ? ' password reset' : ''}`, ip: req.ip });
  res.json({ user: userRow(user) });
}

// ── Activity log (admin) ──────────────────────────────────────
export async function activity(req, res) {
  const q = pageQuery.parse(req.query);
  const filter = q.q ? { $or: [{ action: new RegExp(escapeRegex(q.q), 'i') }, { actorName: new RegExp(escapeRegex(q.q), 'i') }, { summary: new RegExp(escapeRegex(q.q), 'i') }, { entityId: new RegExp(escapeRegex(q.q.toUpperCase())) }] } : {};
  const [total, rows] = await Promise.all([
    ActivityLog.countDocuments(filter),
    ActivityLog.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
  ]);
  res.json({ total, page: q.page, pageSize: q.pageSize, entries: rows.map((e) => ({ id: String(e._id), at: e.createdAt, actor: e.actorName, role: e.actorRole, action: e.action, entity: e.entity, entityId: e.entityId, summary: e.summary, ip: e.ip })) });
}
