// Sign-up (patients), sign-in (everyone), profile and password.
import { User, Patient } from '../models/index.js';
import { hashPassword, signToken, verifyPassword } from '../services/auth.js';
import { logActivity } from '../services/activity.js';
import { HttpError } from '../utils/http.js';
import { loginInput, passwordInput, profileInput, registerInput } from '../validators.js';

export async function userView(user) {
  const v = { id: String(user._id), name: user.name, email: user.email, phone: user.phone, role: user.role, lastLoginAt: user.lastLoginAt };
  if (user.role === 'patient' && user.patient) {
    const p = await Patient.findById(user.patient).lean();
    if (p) v.patient = { id: String(p._id), dateOfBirth: p.dateOfBirth, gender: p.gender, consentContact: p.consentContact };
  }
  if (user.doctor) v.doctor = String(user.doctor);
  return v;
}

export async function register(req, res) {
  const input = registerInput.parse(req.body);
  if (await User.exists({ email: input.email })) throw new HttpError(409, 'email_taken', 'An account with this email already exists. Sign in instead.');
  const user = new User({ name: input.name, email: input.email, phone: input.phone, role: 'patient', passwordHash: await hashPassword(input.password) });
  // A patient the clinic already registered by phone/walk-in (same email AND phone) gets their history.
  let patient = await Patient.findOne({ email: input.email, phone: input.phone, user: null, erasedAt: null });
  if (patient) Object.assign(patient, { user: user._id, consentContact: input.consentContact });
  else patient = new Patient({ user: user._id, name: input.name, phone: input.phone, email: input.email, consentContact: input.consentContact, source: 'website' });
  user.patient = patient._id;
  await patient.save();
  try { await user.save(); } catch (e) { if (!patient.isNew) await Patient.updateOne({ _id: patient._id }, { $unset: { user: 1 } }); throw e; }
  user.lastLoginAt = new Date(); await user.save();
  await logActivity(user, 'auth.register', { entity: 'user', entityId: user._id, summary: `${user.name} created a patient account`, ip: req.ip });
  res.status(201).json({ token: signToken(user), user: await userView(user) });
}

export async function login(req, res) {
  const { email, password, audience } = loginInput.parse(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    await logActivity(null, 'auth.login_failed', { entity: 'user', summary: email, ip: req.ip });
    throw new HttpError(401, 'bad_credentials', 'Email or password is incorrect.');
  }
  if (audience === 'staff' && user.role === 'patient') throw new HttpError(403, 'wrong_portal', 'This is a patient account. Please sign in on the clinic website.');
  if (audience === 'patient' && user.role !== 'patient') throw new HttpError(403, 'wrong_portal', 'This is a staff account. Please sign in on the staff dashboard.');
  user.lastLoginAt = new Date();
  await user.save();
  await logActivity(user, 'auth.login', { entity: 'user', entityId: user._id, ip: req.ip });
  res.json({ token: signToken(user), user: await userView(user) });
}

export async function me(req, res) {
  res.json({ user: await userView(req.user) });
}

export async function updateMe(req, res) {
  const input = profileInput.parse(req.body);
  const u = req.user;
  if (input.name) u.name = input.name;
  if (input.phone) u.phone = input.phone;
  await u.save();
  if (u.role === 'patient' && u.patient) {
    const set = {};
    for (const k of ['name', 'phone', 'gender', 'consentContact']) if (input[k] !== undefined) set[k] = input[k];
    if (input.dateOfBirth !== undefined) set.dateOfBirth = input.dateOfBirth || undefined;
    await Patient.updateOne({ _id: u.patient }, { $set: set });
  }
  await logActivity(u, 'auth.profile_update', { entity: 'user', entityId: u._id, ip: req.ip });
  res.json({ user: await userView(u) });
}

export async function changePassword(req, res) {
  const { current, next } = passwordInput.parse(req.body);
  const u = await User.findById(req.user._id).select('+passwordHash');
  if (!(await verifyPassword(current, u.passwordHash))) throw new HttpError(400, 'bad_credentials', 'Current password is incorrect.');
  u.passwordHash = await hashPassword(next);
  u.tokenVersion = (u.tokenVersion || 0) + 1; // signs out other devices
  await u.save();
  await logActivity(u, 'auth.password_change', { entity: 'user', entityId: u._id, ip: req.ip });
  res.json({ ok: true, token: signToken(u) });
}
