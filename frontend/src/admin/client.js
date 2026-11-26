// Staff dashboard ↔ clinic API. The staff token lives in sessionStorage, so closing the tab signs out.
import { createHttp, qs, ApiError } from '../lib/http.js';

const http = createHttp({ key: 'clinic-staff-token', storage: window.sessionStorage });
const { request: req } = http;
export { ApiError };
export const whenSignedOut = http.whenSignedOut;
const enc = encodeURIComponent;

export const api = {
  hasSession: http.hasSession,
  live: http.live,
  login: async (email, password) => { const r = await req('POST', '/auth/login', { email, password, audience: 'staff' }); http.token.set(r.token); return r.user; },
  logout: () => http.token.set(null),
  me: () => req('GET', '/auth/me').then((r) => r.user),
  changePassword: async (current, next) => { const r = await req('POST', '/auth/password', { current, next }); http.token.set(r.token); },

  stats: (params) => req('GET', `/admin/stats${qs(params)}`),
  schedule: (date, doctor) => req('GET', `/admin/schedule${qs({ date, doctor })}`),
  availability: (service, doctor, date, exclude) => req('GET', `/admin/availability${qs({ service, doctor, date, exclude })}`).then((r) => r.slots),

  appointments: (params) => req('GET', `/admin/appointments${qs(params)}`),
  appointment: (ref) => req('GET', `/admin/appointments/${enc(ref)}`),
  createAppointment: (body) => req('POST', '/admin/appointments', body).then((r) => r.appointment),
  updateAppointment: (ref, patch) => req('PATCH', `/admin/appointments/${enc(ref)}`, patch).then((r) => r.appointment),
  decideRequest: (ref, body) => req('POST', `/admin/appointments/${enc(ref)}/reschedule-request`, body).then((r) => r.appointment),
  exportCsv: (params) => req('GET', `/admin/appointments/export.csv${qs(params)}`, null, { raw: true }),

  patients: (params) => req('GET', `/admin/patients${qs(params)}`),
  patient: (id) => req('GET', `/admin/patients/${enc(id)}`),
  createPatient: (body) => req('POST', '/admin/patients', body).then((r) => r.patient),
  updatePatient: (id, body) => req('PATCH', `/admin/patients/${enc(id)}`, body).then((r) => r.patient),
  erasePatient: (id) => req('DELETE', `/admin/patients/${enc(id)}/personal-data`),

  departments: () => req('GET', '/admin/departments').then((r) => r.departments),
  saveDepartment: (id, body) => (id ? req('PATCH', `/admin/departments/${id}`, body) : req('POST', '/admin/departments', body)).then((r) => r.department),
  deleteDepartment: (id) => req('DELETE', `/admin/departments/${id}`),
  services: () => req('GET', '/admin/services').then((r) => r.services),
  saveService: (id, body) => (id ? req('PATCH', `/admin/services/${id}`, body) : req('POST', '/admin/services', body)).then((r) => r.service),
  deleteService: (id) => req('DELETE', `/admin/services/${id}`),
  doctors: () => req('GET', '/admin/doctors').then((r) => r.doctors),
  saveDoctor: (id, body) => (id ? req('PATCH', `/admin/doctors/${id}`, body) : req('POST', '/admin/doctors', body)).then((r) => r.doctor),
  saveHours: (id, body) => req('PUT', `/admin/doctors/${id}/hours`, body).then((r) => r.doctor),
  deleteDoctor: (id) => req('DELETE', `/admin/doctors/${id}`),

  timeOff: (params) => req('GET', `/admin/time-off${qs(params)}`).then((r) => r.timeOff),
  addTimeOff: (body) => req('POST', '/admin/time-off', body),
  deleteTimeOff: (id) => req('DELETE', `/admin/time-off/${id}`),

  messages: (status) => req('GET', `/admin/messages${qs({ status })}`).then((r) => r.messages),
  updateMessage: (id, status) => req('PATCH', `/admin/messages/${id}`, { status }),
  notifications: () => req('GET', '/admin/notifications'),
  readNotifications: (body) => req('POST', '/admin/notifications/read', body),

  users: () => req('GET', '/admin/users').then((r) => r.users),
  addUser: (body) => req('POST', '/admin/users', body).then((r) => r.user),
  updateUser: (id, body) => req('PATCH', `/admin/users/${id}`, body).then((r) => r.user),
  activity: (params) => req('GET', `/admin/activity${qs(params)}`),
};
