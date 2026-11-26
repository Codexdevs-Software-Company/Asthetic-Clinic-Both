// End-to-end API tests: every route group, every role, and the full appointment workflow.
// Uses an in-memory MongoDB (mongodb-memory-server) unless MONGODB_URI_TEST is set.
// Fixed clinic clock: Monday 30 Nov 2026, 09:00 PKT (UTC+5).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.REMINDERS = 'off';
process.env.BOOKING_CONFIRMATION = 'pending';

const mongoose = (await import('mongoose')).default;
const { connectDb, disconnectDb } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { hashPassword } = await import('../src/services/auth.js');
const { sendDueReminders, sweepLocks } = await import('../src/services/reminders.js');
const M = await import('../src/models/index.js');

let memory = null;
let clock = Date.parse('2026-11-30T04:00:00Z');
let server, base;
const T = {}; // tokens
const ids = {};

before(async () => {
  let uri = process.env.MONGODB_URI_TEST;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memory = await MongoMemoryServer.create();
    uri = memory.getUri('clinic-test');
  }
  await connectDb(uri);
  await mongoose.connection.db?.dropDatabase?.();
  mongoose._reset?.();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  // Starting catalogue (what `npm run seed` loads), plus two staff accounts.
  const consult = await M.Department.create({ name: 'Consultations', slug: 'consultations' });
  const skin = await M.Department.create({ name: 'Skin', slug: 'skin' });
  ids.consultation = (await M.Service.create({ name: 'First Consultation', slug: 'consultation', department: consult._id, duration: 30 }))._id;
  ids.hydrafacial = (await M.Service.create({ name: 'HydraFacial', slug: 'hydrafacial', department: skin._id, duration: 60 }))._id;
  ids.skinDept = String(skin._id);
  const hours = [1, 2, 3, 4, 5].flatMap((day) => [{ day, start: '10:00', end: '13:30' }, { day, start: '14:30', end: '19:00' }]).concat({ day: 6, start: '10:00', end: '15:00' });
  ids.drM = (await M.Doctor.create({ name: 'Dr. Mujahid', slug: 'dr-mujahid', weeklyHours: hours, department: consult._id }))._id;
  await M.TimeOff.create({ date: '2026-12-25', start: 0, end: 1440, reason: 'Holiday' });
  await M.User.create({ email: 'admin@clinic.test', name: 'Clinic Admin', role: 'admin', passwordHash: await hashPassword('admin password 1') });
  await M.User.create({ email: 'desk@clinic.test', name: 'Reception', role: 'staff', passwordHash: await hashPassword('desk password 1') });

  server = createApp({ now: () => clock, origins: ['http://localhost:5173'] }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.closeAllConnections?.();
  server?.close();
  await disconnectDb();
  await memory?.stop();
});

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text(), headers: res.headers };
};
const ok = (r, status = 200) => { assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };
const book = (token, o = {}) => call('POST', '/me/appointments', { service: 'consultation', doctor: 'dr-mujahid', date: '2026-12-01', start: 600, consent: { policy: true, contact: true }, ...o }, token);
const register = (name, email, phone, password = 'patient pass 1') => call('POST', '/auth/register', { name, email, phone, password });

test('health and public catalogue', async () => {
  assert.equal(ok(await call('GET', '/health')).ok, true);
  const c = ok(await call('GET', '/catalog'));
  assert.equal(c.doctors.length, 1);
  assert.equal(c.doctors[0].slug, 'dr-mujahid');
  assert.ok(c.services.find((s) => s.slug === 'hydrafacial'));
  assert.equal(c.rules.confirmation, 'pending');
  const d = ok(await call('GET', '/doctors/dr-mujahid')).doctor;
  assert.equal(d.hours.find((h) => h.day === 1).windows.length, 2);
  assert.equal((await call('GET', '/doctors/nobody')).status, 404);
});

test('patient registration and sign-in', async () => {
  const r = ok(await register('Ayesha Khan', 'ayesha@example.com', '0300 1234567'), 201);
  assert.equal(r.user.role, 'patient');
  assert.equal(r.user.phone, '+923001234567');
  T.ayesha = r.token;
  assert.equal((await register('Someone', 'AYESHA@example.com', '0300 7654321')).status, 409, 'emails are unique, case-insensitive');
  assert.equal((await register('X', 'bad', '12')).status, 400);
  T.bilal = ok(await register('Bilal Ahmed', 'bilal@example.com', '0301 2223333'), 201).token;
  T.sara = ok(await register('Sara Malik', 'sara@example.com', '0302 4445555'), 201).token;

  assert.equal((await call('POST', '/auth/login', { email: 'ayesha@example.com', password: 'wrong' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'ayesha@example.com', password: 'patient pass 1', audience: 'staff' })).status, 403, 'patients cannot sign in to the dashboard');
  T.admin = ok(await call('POST', '/auth/login', { email: 'admin@clinic.test', password: 'admin password 1', audience: 'staff' })).token;
  T.desk = ok(await call('POST', '/auth/login', { email: 'desk@clinic.test', password: 'desk password 1', audience: 'staff' })).token;
  assert.equal((await call('POST', '/auth/login', { email: 'desk@clinic.test', password: 'desk password 1', audience: 'patient' })).status, 403);
  assert.equal(ok(await call('GET', '/auth/me', null, T.ayesha)).user.name, 'Ayesha Khan');
});

test('role-based access control', async () => {
  assert.equal((await call('GET', '/me/appointments')).status, 401);
  assert.equal((await call('GET', '/admin/appointments', null, T.ayesha)).status, 403, 'patient → staff API');
  assert.equal((await call('GET', '/me/appointments', null, T.desk)).status, 403, 'staff → patient API');
  assert.equal((await call('GET', '/admin/users', null, T.desk)).status, 403, 'staff → admin-only');
  assert.equal((await call('POST', '/admin/doctors', { name: 'X', slug: 'x' }, T.desk)).status, 403);
  assert.equal(ok(await call('GET', '/admin/users', null, T.admin)).users.length, 2);
  assert.equal((await call('GET', '/admin/stats', null, 'not-a-token')).status, 401);
});

test('availability follows working hours, notice, holidays', async () => {
  const days = ok(await call('GET', '/availability/days?service=consultation&doctor=dr-mujahid')).days;
  assert.equal(days.length, 61);
  assert.equal(days.find((d) => d.date === '2026-12-06').status, 'closed', 'Sunday');
  assert.equal(days.find((d) => d.date === '2026-12-25').status, 'holiday');
  const today = ok(await call('GET', '/availability?service=consultation&doctor=dr-mujahid&date=2026-11-30'));
  assert.equal(today.slots[0].start, 660, '09:00 now + 2 h notice → first slot 11:00');
  const tue = ok(await call('GET', '/availability?service=hydrafacial&doctor=dr-mujahid&date=2026-12-01'));
  assert.equal(tue.slots[0].start, 600);
  assert.ok(!tue.slots.some((s) => s.start === 780), '13:00 + 60 min would run past the 13:30 break');
  assert.equal((await call('GET', '/availability?service=consultation&doctor=dr-mujahid&date=2026-13-01')).status, 400);
  assert.equal((await call('GET', '/availability?service[$ne]=x&doctor=dr-mujahid')).status, 400, 'operator injection is rejected');
});

test('patient books → request appears for staff → staff approves → patient sees it', async () => {
  const a = ok(await book(T.ayesha, { note: 'First visit' }), 201).appointment;
  assert.equal(a.status, 'pending');
  assert.match(a.ref, /^BK-[A-Z0-9]{6}$/);
  ids.ayeshaRef = a.ref;

  const reqs = ok(await call('GET', '/admin/appointments?status=requests', null, T.desk));
  assert.equal(reqs.total, 1);
  assert.equal(reqs.appointments[0].patient.name, 'Ayesha Khan');
  const feed = ok(await call('GET', '/admin/notifications', null, T.desk));
  assert.equal(feed.notifications[0].type, 'new_request');
  assert.equal(feed.unread, 1);
  assert.equal(ok(await call('GET', '/me/notifications', null, T.ayesha)).notifications[0].type, 'request_received');

  ok(await call('PATCH', `/admin/appointments/${a.ref}`, { status: 'confirmed' }, T.desk));
  const mine = ok(await call('GET', `/me/appointments/${a.ref}`, null, T.ayesha)).appointment;
  assert.equal(mine.status, 'confirmed');
  assert.deepEqual(mine.history.map((h) => h.action), ['created', 'status']);
  assert.equal(mine.history[1].by, 'The clinic');
  assert.equal(ok(await call('GET', '/me/notifications', null, T.ayesha)).notifications[0].type, 'confirmed_by_clinic');
  ok(await call('POST', '/admin/notifications/read', { all: true }, T.desk));
  assert.equal(ok(await call('GET', '/admin/notifications', null, T.desk)).unread, 0);
});

test('no double booking, even for simultaneous requests', async () => {
  const r = await book(T.bilal);
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'slot_taken');
  const near = await book(T.bilal, { start: 630 }); // 10:30 is inside 10:00–10:30 + 10 min buffer
  assert.equal(near.status, 409);
  const both = await Promise.all([book(T.bilal, { date: '2026-12-02', start: 900 }), book(T.sara, { date: '2026-12-02', start: 900 })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 409]);
  assert.equal(await M.Appointment.countDocuments({ date: '2026-12-02', start: 900 }), 1);
});

test('staff reject needs a reason and frees the time', async () => {
  const mine = ok(await call('GET', '/me/appointments?scope=upcoming', null, T.bilal)).appointments;
  const ref = (mine.find((a) => a.date === '2026-12-02') || ok(await call('GET', '/me/appointments', null, T.sara)).appointments[0]).ref;
  assert.equal((await call('PATCH', `/admin/appointments/${ref}`, { status: 'rejected' }, T.desk)).status, 400);
  const r = ok(await call('PATCH', `/admin/appointments/${ref}`, { status: 'rejected', reason: 'Doctor in surgery' }, T.desk)).appointment;
  assert.equal(r.status, 'rejected');
  assert.equal((await call('PATCH', `/admin/appointments/${ref}`, { status: 'confirmed' }, T.desk)).status, 409, 'rejected is final');
  ok(await book(T.sara, { date: '2026-12-02', start: 900 }), 201);
});

test('reschedule request: slot held, staff approve, old time freed', async () => {
  const ref = ids.ayeshaRef;
  const r = ok(await call('POST', `/me/appointments/${ref}/reschedule-request`, { date: '2026-12-03', start: 660, reason: 'Work' }, T.ayesha)).appointment;
  assert.equal(r.rescheduleRequest.status, 'pending');
  assert.equal((await call('POST', `/me/appointments/${ref}/reschedule-request`, { date: '2026-12-03', start: 720 }, T.ayesha)).status, 409, 'one open request at a time');
  const held = await book(T.bilal, { date: '2026-12-03', start: 660 });
  assert.equal(held.body.error?.code, 'slot_taken', 'requested time is held');
  const open = ok(await call('GET', '/admin/appointments?status=requests', null, T.desk)).appointments.find((x) => x.ref === ref);
  assert.equal(open.rescheduleRequest.status, 'pending', 'reschedule requests are listed with new requests');

  ok(await call('POST', `/admin/appointments/${ref}/reschedule-request`, { decision: 'approve' }, T.desk));
  const a = ok(await call('GET', `/me/appointments/${ref}`, null, T.ayesha)).appointment;
  assert.equal(a.date, '2026-12-03');
  assert.equal(a.start, 660);
  assert.equal(a.rescheduleRequest.status, 'approved');
  assert.equal(ok(await call('GET', '/me/notifications', null, T.ayesha)).notifications[0].type, 'reschedule_approved');
  ok(await book(T.bilal, { date: '2026-12-01', start: 600 }), 201); // the old time is free again
  const locks = await M.SlotLock.find({ appointment: (await M.Appointment.findOne({ ref }))._id }).lean();
  assert.ok(locks.every((l) => l.date === '2026-12-03' && l.kind === 'booking'));
  assert.equal(locks.length, 8, '30 min + 10 min buffer = 8 × 5-minute units');
});

test('declined and withdrawn requests release the held time', async () => {
  const ref = ids.ayeshaRef;
  ok(await call('POST', `/me/appointments/${ref}/reschedule-request`, { date: '2026-12-04', start: 600 }, T.ayesha));
  ok(await call('POST', `/admin/appointments/${ref}/reschedule-request`, { decision: 'decline', response: 'Fully booked that morning' }, T.desk));
  ok(await book(T.sara, { date: '2026-12-04', start: 600 }), 201);
  ok(await call('POST', `/me/appointments/${ref}/reschedule-request`, { date: '2026-12-04', start: 720 }, T.ayesha));
  ok(await call('DELETE', `/me/appointments/${ref}/reschedule-request`, null, T.ayesha));
  ok(await book(T.bilal, { date: '2026-12-04', start: 720 }), 201);
  assert.equal(ok(await call('GET', `/me/appointments/${ref}`, null, T.ayesha)).appointment.date, '2026-12-03');
});

test('patients only see their own appointments', async () => {
  assert.equal((await call('GET', `/me/appointments/${ids.ayeshaRef}`, null, T.bilal)).status, 404);
  assert.equal((await call('POST', `/me/appointments/${ids.ayeshaRef}/cancel`, {}, T.bilal)).status, 404);
  const list = ok(await call('GET', '/me/appointments', null, T.bilal)).appointments;
  assert.ok(list.length >= 1 && list.every((a) => a.ref !== ids.ayeshaRef));
  assert.equal(list[0].staffNote, undefined, 'no staff notes in patient views');
});

test('staff move notifies the patient; patient cancels before the cut-off', async () => {
  const [a] = ok(await call('GET', '/me/appointments?scope=upcoming', null, T.sara)).appointments.filter((x) => x.date === '2026-12-04');
  ok(await call('PATCH', `/admin/appointments/${a.ref}`, { date: '2026-12-05', start: 630, reason: 'Doctor away' }, T.desk));
  const moved = ok(await call('GET', `/me/appointments/${a.ref}`, null, T.sara)).appointment;
  assert.equal(moved.date, '2026-12-05');
  assert.equal(ok(await call('GET', '/me/notifications', null, T.sara)).notifications[0].type, 'rescheduled');
  const c = ok(await call('POST', `/me/appointments/${a.ref}/cancel`, { reason: 'Travelling' }, T.sara)).appointment;
  assert.equal(c.status, 'cancelled');
  assert.equal(ok(await call('GET', '/admin/notifications', null, T.desk)).notifications[0].type, 'patient_cancelled');
});

test('online changes close 12 hours before', async () => {
  const saved = clock;
  clock = Date.parse('2026-12-02T23:00:00Z'); // 04:00 PKT on 3 Dec; appointment at 11:00 → 7 h away
  const r = await call('POST', `/me/appointments/${ids.ayeshaRef}/cancel`, {}, T.ayesha);
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'too_late');
  assert.equal(ok(await call('GET', `/me/appointments/${ids.ayeshaRef}`, null, T.ayesha)).appointment.canChange, false);
  clock = saved;
});

test('outcomes only after the appointment starts', async () => {
  assert.equal((await call('PATCH', `/admin/appointments/${ids.ayeshaRef}`, { status: 'completed' }, T.desk)).body.error.code, 'not_started');
  const saved = clock;
  clock = Date.parse('2026-12-03T06:30:00Z'); // 11:30 PKT
  ok(await call('PATCH', `/admin/appointments/${ids.ayeshaRef}`, { status: 'completed' }, T.desk));
  ok(await call('PATCH', `/admin/appointments/${ids.ayeshaRef}`, { status: 'no_show' }, T.desk));
  ok(await call('PATCH', `/admin/appointments/${ids.ayeshaRef}`, { status: 'completed', staffNote: '=cmd|calc' }, T.desk));
  clock = saved;
});

test('admin manages departments, services, doctors and hours', async () => {
  const dep = ok(await call('POST', '/admin/departments', { name: 'Laser', slug: 'laser' }, T.admin), 201).department;
  const svc = ok(await call('POST', '/admin/services', { name: 'Laser Hair Removal', slug: 'laser-hair-removal', department: dep.id, duration: 45, consultFirst: true }, T.admin), 201).service;
  assert.equal((await call('POST', '/admin/services', { name: 'Bad', slug: 'bad', department: dep.id, duration: 42 }, T.admin)).status, 400, '5-minute grid');
  const doc = ok(await call('POST', '/admin/doctors', {
    name: 'Dr. Hina Raza', slug: 'dr-hina-raza', title: 'Dermatologist', department: dep.id, services: [svc.id, String(ids.consultation)],
    weeklyHours: [{ day: 2, start: '09:00', end: '12:00' }, { day: 4, start: '15:00', end: '18:00' }],
  }, T.admin), 201).doctor;
  ids.drH = doc.id;
  assert.equal((await call('POST', '/admin/doctors', { name: 'Overlap', slug: 'overlap', weeklyHours: [{ day: 1, start: '09:00', end: '12:00' }, { day: 1, start: '11:00', end: '13:00' }] }, T.admin)).status, 400);
  assert.equal((await call('POST', '/admin/doctors', { name: 'Dup', slug: 'dr-hina-raza' }, T.admin)).status, 409);

  const cat = ok(await call('GET', '/catalog'));
  assert.equal(cat.doctors.length, 2);
  const slots = ok(await call('GET', '/availability?service=laser-hair-removal&doctor=dr-hina-raza&date=2026-12-01')).slots;
  assert.deepEqual(slots.map((s) => s.time), ['9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM'], '45 min must end by 12:00');
  assert.equal((await call('GET', '/availability/days?service=hydrafacial&doctor=dr-hina-raza')).body.error.code, 'not_offered');

  // Staff may change weekly hours, not the rest of the profile.
  ok(await call('PUT', `/admin/doctors/${doc.id}/hours`, { weeklyHours: [{ day: 2, start: '09:00', end: '13:00' }] }, T.desk));
  assert.equal(ok(await call('GET', '/availability?service=consultation&doctor=dr-hina-raza&date=2026-12-01')).slots.at(-1).time, '12:30 PM');
  assert.equal((await call('PATCH', `/admin/doctors/${doc.id}`, { name: 'Changed' }, T.desk)).status, 403);
  assert.equal((await call('DELETE', `/admin/departments/${dep.id}`, null, T.admin)).body.error.code, 'in_use');
  // Same time, different doctors: both bookable.
  ok(await book(T.sara, { doctor: 'dr-hina-raza', date: '2026-12-08', start: 600 }), 201);
  ok(await book(T.bilal, { doctor: 'dr-mujahid', date: '2026-12-08', start: 600 }), 201);
});

test('time off blocks booking and reports clashes', async () => {
  const r = ok(await call('POST', '/admin/time-off', { doctor: String(ids.drM), date: '2026-12-03', reason: 'Conference' }, T.desk), 201);
  assert.equal(r.created, 1);
  assert.ok(r.affected.some((a) => a.ref === ids.ayeshaRef) === false, 'completed visits are not "affected"');
  const day = ok(await call('GET', '/availability?service=consultation&doctor=dr-mujahid&date=2026-12-03'));
  assert.equal(day.status, 'off');
  assert.equal(day.slots.length, 0);
  const multi = ok(await call('POST', '/admin/time-off', { date: '2026-12-14', toDate: '2026-12-16', start: 600, end: 720 }, T.desk), 201);
  assert.equal(multi.created, 3);
  const list = ok(await call('GET', '/admin/time-off?from=2026-12-01', null, T.desk)).timeOff;
  assert.ok(list.some((b) => b.doctor === null && b.date === '2026-12-15'));
  const slots = ok(await call('GET', '/availability?service=consultation&doctor=dr-mujahid&date=2026-12-15')).slots;
  assert.ok(slots.every((s) => s.start >= 720 + 10 || s.start + 30 + 10 <= 600));
  ok(await call('DELETE', `/admin/time-off/${list.find((b) => b.date === '2026-12-15').id}`, null, T.desk));
});

test('staff phone booking for a new patient; patient later registers and sees it', async () => {
  const r = ok(await call('POST', '/admin/appointments', {
    newPatient: { name: 'Nadia Iqbal', phone: '0333 9998888', email: 'nadia@example.com' },
    service: String(ids.consultation), doctor: String(ids.drM), date: '2026-11-30', start: 600, source: 'phone',
  }, T.desk), 201).appointment;
  assert.equal(r.status, 'confirmed', 'staff bookings are confirmed and may skip the 2-hour notice');
  const found = ok(await call('GET', '/admin/patients?q=0333%20999', null, T.desk)).patients;
  assert.equal(found.length, 1);
  assert.equal(found[0].hasAccount, false);
  ids.nadia = found[0].id;
  const reg = ok(await register('Nadia Iqbal', 'nadia@example.com', '03339998888'), 201);
  const mine = ok(await call('GET', '/me/appointments', null, reg.token)).appointments;
  assert.equal(mine[0].ref, r.ref, 'record claimed by matching email + phone');
  T.nadia = reg.token;
});

test('patient records: search, edit, history; erasure is admin-only', async () => {
  const p = ok(await call('GET', `/admin/patients/${ids.nadia}`, null, T.desk));
  assert.equal(p.appointments.length, 1);
  ok(await call('PATCH', `/admin/patients/${ids.nadia}`, { staffNotes: 'Prefers mornings', gender: 'female' }, T.desk));
  assert.equal((await call('DELETE', `/admin/patients/${ids.nadia}/personal-data`, null, T.desk)).status, 403);
  assert.equal((await call('DELETE', `/admin/patients/${ids.nadia}/personal-data`, null, T.admin)).body.error.code, 'has_upcoming');
  ok(await call('PATCH', `/admin/appointments/${p.appointments[0].ref}`, { status: 'cancelled', reason: 'Requested erasure' }, T.desk));
  ok(await call('DELETE', `/admin/patients/${ids.nadia}/personal-data`, null, T.admin));
  assert.equal((await call('GET', '/auth/me', null, T.nadia)).status, 401, 'erased account is signed out');
  assert.equal(ok(await call('GET', `/admin/patients/${ids.nadia}`, null, T.desk)).patient.name, '[erased]');
});

test('live updates over Server-Sent Events', async () => {
  const ctrl = new AbortController();
  const res = await fetch(base + '/events', { headers: { Authorization: `Bearer ${T.desk}` }, signal: ctrl.signal });
  assert.equal(res.headers.get('content-type'), 'text/event-stream');
  const reader = res.body.getReader();
  let text = '';
  const until = async (pattern) => { while (!pattern.test(text)) { const { value, done } = await reader.read(); if (done) break; text += new TextDecoder().decode(value); } };
  await until(/event: ready/);
  const pctrl = new AbortController();
  const pres = await fetch(base + '/events', { headers: { Authorization: `Bearer ${T.bilal}` }, signal: pctrl.signal });
  const preader = pres.body.getReader();
  let ptext = '';
  const puntil = async (pattern) => { while (!pattern.test(ptext)) { const { value, done } = await preader.read(); if (done) break; ptext += new TextDecoder().decode(value); } };
  await puntil(/event: ready/);

  const a = ok(await book(T.bilal, { date: '2026-12-09', start: 900 }), 201).appointment;
  await until(new RegExp(`event: appointment\\ndata: .*${a.ref}`));
  ok(await call('PATCH', `/admin/appointments/${a.ref}`, { status: 'confirmed' }, T.desk));
  await puntil(new RegExp(`"ref":"${a.ref}","status":"confirmed"`));
  assert.match(ptext, /event: notification/);
  ctrl.abort(); pctrl.abort();
});

test('password change signs out other sessions', async () => {
  const old = T.bilal;
  const r = ok(await call('POST', '/auth/password', { current: 'patient pass 1', next: 'new patient pass 2' }, old));
  assert.equal((await call('GET', '/auth/me', null, old)).status, 401);
  assert.equal(ok(await call('GET', '/auth/me', null, r.token)).user.email, 'bilal@example.com');
  T.bilal = r.token;
});

test('admin can deactivate staff; last admin is protected', async () => {
  const users = ok(await call('GET', '/admin/users', null, T.admin)).users;
  const desk = users.find((u) => u.email === 'desk@clinic.test');
  const admin = users.find((u) => u.email === 'admin@clinic.test');
  assert.equal((await call('PATCH', `/admin/users/${admin.id}`, { active: false }, T.admin)).status, 400);
  const extra = ok(await call('POST', '/admin/users', { name: 'Temp', email: 'temp@clinic.test', role: 'staff', password: 'temporary pass' }, T.admin), 201).user;
  ok(await call('PATCH', `/admin/users/${extra.id}`, { active: false }, T.admin));
  assert.equal((await call('POST', '/auth/login', { email: 'temp@clinic.test', password: 'temporary pass' })).status, 401);
  assert.ok(desk.active);
});

test('reports, CSV export and activity log', async () => {
  const s = ok(await call('GET', '/admin/stats', null, T.desk));
  assert.ok(s.next7Days >= 3);
  assert.ok(s.byDoctor.find((x) => x.name === 'Dr. Mujahid'));
  assert.ok(s.topServices.length >= 1);
  assert.equal(s.patients, 3, 'erased records are not counted');
  const csv = await call('GET', '/admin/appointments/export.csv?from=2026-11-01&to=2026-12-31', null, T.desk);
  assert.equal(csv.status, 200);
  assert.match(csv.body, /^ref,date,time/);
  const log = ok(await call('GET', '/admin/activity?q=appointment.confirm', null, T.admin));
  assert.ok(log.total >= 2);
  assert.equal((await call('GET', '/admin/activity', null, T.desk)).status, 403);
});

test('reminders are sent once, and orphaned locks are swept', async () => {
  const [a] = ok(await call('GET', '/me/appointments?scope=upcoming', null, T.bilal)).appointments.filter((x) => x.status === 'confirmed');
  const at = Date.parse(`${a.date}T00:00:00Z`) + a.start * 60000 - 5 * 3600000; // the appointment instant in UTC
  assert.equal(await sendDueReminders(at - 20 * 3600000), 1);
  assert.equal(await sendDueReminders(at - 19 * 3600000), 0, 'never twice');
  assert.equal(await sendDueReminders(at - 1 * 3600000), 1, '2-hour reminder');
  const orphan = new mongoose.Types.ObjectId();
  await M.SlotLock.create({ doctor: ids.drM, date: '2026-12-20', minute: 600, appointment: orphan });
  assert.equal(await sweepLocks(), 0, 'fresh locks are left alone (a booking may be mid-way)');
  assert.ok((await sweepLocks(Date.now() + 3600000)) >= 1);
  assert.equal(await M.SlotLock.countDocuments({ appointment: orphan }), 0);
});

test('error shapes', async () => {
  const r = await call('POST', '/me/appointments', { service: 'consultation' }, T.sara);
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'invalid_input');
  assert.ok(Array.isArray(r.body.error.details));
  assert.equal((await call('GET', '/nope')).status, 404);
  const bad = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(bad.status, 400);
});
