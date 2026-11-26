// Date and time helpers for the booking screens. Availability itself always comes from the clinic API,
// which also guarantees that a time can never be booked twice.
import { clinic } from './config.js';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtTime = (min) => {
  const h = Math.floor(min / 60), m = min % 60;
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
};
export const longDate = (s) => fromYmd(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** "Now" in the clinic's time zone, as a Date whose local fields are clinic time. */
export function clinicNow() {
  const n = new Date();
  return new Date(n.getTime() + (clinic.utcOffsetMinutes + n.getTimezoneOffset()) * 60000);
}

/** Google Calendar link and .ics text for a confirmed appointment. */
export function calendarLinks(a) {
  const [y, m, d] = a.date.split('-').map(Number);
  const utc = (min) => new Date(Date.UTC(y, m - 1, d, 0, min - clinic.utcOffsetMinutes)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const s = utc(a.start), e = utc(a.start + a.duration);
  const title = `${a.service.name} with ${a.doctor.name}`;
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${s}/${e}&location=${encodeURIComponent(clinic.address)}&details=${encodeURIComponent('Booking ' + a.ref)}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Clinic//Booking//EN', 'BEGIN:VEVENT', `UID:${a.ref}@clinic`, `DTSTAMP:${s}`, `DTSTART:${s}`, `DTEND:${e}`, `SUMMARY:${title}`, `LOCATION:${clinic.address}`, `DESCRIPTION:Booking ${a.ref}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return { google, ics };
}

export const phoneOk = (v) => /^(\+?92|0)?3\d{9}$/.test(v.replace(/[\s-]/g, '')) || /^\+\d{8,15}$/.test(v.replace(/[\s-]/g, ''));
export const emailOk = (v) => /^\S+@\S+\.\S+$/.test(v);
