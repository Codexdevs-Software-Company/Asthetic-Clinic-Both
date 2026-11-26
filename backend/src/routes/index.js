// All REST routes. Roles: public (no sign-in) · patient · staff (admin + staff) · admin.
import { Router } from 'express';
import { ah } from '../utils/http.js';
import { authenticate, adminOnly, patientOnly, staffOnly } from '../middleware/auth.js';
import { limiter } from '../middleware/rateLimit.js';
import * as auth from '../controllers/authController.js';
import * as pub from '../controllers/publicController.js';
import * as patient from '../controllers/patientController.js';
import * as events from '../controllers/eventsController.js';
import * as appts from '../controllers/staffAppointmentsController.js';
import * as patients from '../controllers/staffPatientsController.js';
import * as catalog from '../controllers/staffCatalogController.js';
import * as misc from '../controllers/staffMiscController.js';

export function apiRoutes() {
  const r = Router();

  // ── Public ──────────────────────────────────────────────────
  r.get('/health', ah(pub.health));
  r.get('/catalog', ah(pub.catalog));
  r.get('/doctors', ah(pub.doctors));
  r.get('/doctors/:slug', ah(pub.doctor));
  r.get('/availability/days', limiter(300), ah(pub.availabilityDays));
  r.get('/availability', limiter(600), ah(pub.availabilitySlots));
  r.post('/contact', limiter(5), ah(pub.contact));

  // ── Authentication ──────────────────────────────────────────
  r.post('/auth/register', limiter(10, 60, 'Too many sign-ups from this connection. Please try again later.'), ah(auth.register));
  r.post('/auth/login', limiter(10, 15, 'Too many sign-in attempts. Try again in 15 minutes.'), ah(auth.login));
  r.get('/auth/me', authenticate, ah(auth.me));
  r.patch('/auth/me', authenticate, ah(auth.updateMe));
  r.post('/auth/password', authenticate, limiter(10), ah(auth.changePassword));

  // ── Live updates (any signed-in user) ───────────────────────
  r.get('/events', authenticate, events.stream);

  // ── Patient portal ──────────────────────────────────────────
  const me = Router();
  me.use(authenticate, patientOnly);
  me.get('/appointments', ah(patient.list));
  me.post('/appointments', limiter(20), ah(patient.book));
  me.get('/appointments/:ref', ah(patient.get));
  me.post('/appointments/:ref/cancel', limiter(30), ah(patient.cancel));
  me.post('/appointments/:ref/reschedule-request', limiter(30), ah(patient.reschedule));
  me.delete('/appointments/:ref/reschedule-request', ah(patient.withdraw));
  me.get('/notifications', ah(patient.notifications));
  me.post('/notifications/read', ah(patient.readNotifications));
  r.use('/me', me);

  // ── Staff dashboard ─────────────────────────────────────────
  const s = Router();
  s.use(authenticate, staffOnly);
  s.get('/stats', ah(appts.stats));
  s.get('/appointments', ah(appts.list));
  s.get('/appointments/export.csv', ah(appts.exportCsv));
  s.post('/appointments', ah(appts.create));
  s.get('/appointments/:ref', ah(appts.get));
  s.patch('/appointments/:ref', ah(appts.update));
  s.post('/appointments/:ref/reschedule-request', ah(appts.decide));
  s.get('/availability', ah(appts.availability));
  s.get('/schedule', ah(appts.schedule));

  s.get('/patients', ah(patients.list));
  s.post('/patients', ah(patients.create));
  s.get('/patients/:id', ah(patients.get));
  s.patch('/patients/:id', ah(patients.update));
  s.delete('/patients/:id/personal-data', adminOnly, ah(patients.erase));

  s.get('/departments', ah(catalog.departments));
  s.post('/departments', adminOnly, ah(catalog.createDepartment));
  s.patch('/departments/:id', adminOnly, ah(catalog.updateDepartment));
  s.delete('/departments/:id', adminOnly, ah(catalog.deleteDepartment));
  s.get('/services', ah(catalog.services));
  s.post('/services', adminOnly, ah(catalog.createService));
  s.patch('/services/:id', adminOnly, ah(catalog.updateService));
  s.delete('/services/:id', adminOnly, ah(catalog.deleteService));
  s.get('/doctors', ah(catalog.doctors));
  s.post('/doctors', adminOnly, ah(catalog.createDoctor));
  s.get('/doctors/:id', ah(catalog.doctor));
  s.patch('/doctors/:id', adminOnly, ah(catalog.updateDoctor));
  s.put('/doctors/:id/hours', ah(catalog.updateHours));
  s.delete('/doctors/:id', adminOnly, ah(catalog.deleteDoctor));

  s.get('/time-off', ah(misc.timeOff));
  s.post('/time-off', ah(misc.addTimeOff));
  s.delete('/time-off/:id', ah(misc.deleteTimeOff));
  s.get('/messages', ah(misc.messages));
  s.patch('/messages/:id', ah(misc.updateMessage));
  s.get('/notifications', ah(misc.notifications));
  s.post('/notifications/read', ah(misc.readNotifications));

  s.get('/users', adminOnly, ah(misc.users));
  s.post('/users', adminOnly, ah(misc.createUser));
  s.patch('/users/:id', adminOnly, ah(misc.updateUser));
  s.get('/activity', adminOnly, ah(misc.activity));
  r.use('/admin', s);

  return r;
}
