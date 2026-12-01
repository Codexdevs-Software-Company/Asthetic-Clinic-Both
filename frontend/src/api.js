// Website ↔ clinic API. Patients' sign-in is kept in localStorage so they stay signed in on this device.
import { createHttp, qs, ApiError } from "./lib/http.js";

const http = createHttp({
  key: "clinic-patient-token",
  storage: window.localStorage,
});
const { request: req } = http;
export { ApiError };

export const api = {
  // session
  hasSession: http.hasSession,
  whenSignedOut: http.whenSignedOut,
  live: http.live,
  register: async (body) => {
    const r = await req("POST", "/auth/register", body);
    http.token.set(r.token);
    return r.user;
  },
  login: async (email, password) => {
    const r = await req("POST", "/auth/login", {
      email,
      password,
      audience: "patient",
    });
    http.token.set(r.token);
    return r.user;
  },
  logout: () => http.token.set(null),
  me: () => req("GET", "/auth/me").then((r) => r.user),
  updateMe: (body) => req("PATCH", "/auth/me", body).then((r) => r.user),
  changePassword: async (current, next) => {
    const r = await req("POST", "/auth/password", { current, next });
    http.token.set(r.token);
  },

  // public
  catalog: () => req("GET", "/catalog"),
  doctor: (slug) =>
    req("GET", `/doctors/${encodeURIComponent(slug)}`).then((r) => r.doctor),
  days: (service, doctor) =>
    req("GET", `/availability/days${qs({ service, doctor })}`),
  slots: (service, doctor, date) =>
    req("GET", `/availability${qs({ service, doctor, date })}`).then((r) =>
      r.slots.map((s) => s.start),
    ),
  contact: (body) => req("POST", "/contact", body),

  // patient portal
  appointments: (scope = "all") =>
    req("GET", `/me/appointments${qs({ scope })}`).then((r) => r.appointments),
  appointment: (ref) =>
    req("GET", `/me/appointments/${encodeURIComponent(ref)}`).then(
      (r) => r.appointment,
    ),
  book: (body) =>
    req("POST", "/me/appointments", body).then((r) => r.appointment),
  cancel: (ref, reason) =>
    req("POST", `/me/appointments/${encodeURIComponent(ref)}/cancel`, {
      reason,
    }).then((r) => r.appointment),
  requestReschedule: (ref, date, start, reason) =>
    req(
      "POST",
      `/me/appointments/${encodeURIComponent(ref)}/reschedule-request`,
      { date, start, reason },
    ).then((r) => r.appointment),
  withdrawRequest: (ref) =>
    req(
      "DELETE",
      `/me/appointments/${encodeURIComponent(ref)}/reschedule-request`,
    ).then((r) => r.appointment),
  notifications: () => req("GET", "/me/notifications"),
  readNotifications: (body) => req("POST", "/me/notifications/read", body),
};
