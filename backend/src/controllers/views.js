// JSON shapes for catalogue documents.
import { fmtTime, toMin } from '../utils/time.js';

export const departmentView = (d) => ({ id: String(d._id), name: d.name, slug: d.slug, description: d.description, sortOrder: d.sortOrder, active: d.active });

export const serviceView = (s) => ({
  id: String(s._id), name: s.name, slug: s.slug, description: s.description, duration: s.duration, price: s.price ?? null,
  video: s.video, consultFirst: s.consultFirst, sortOrder: s.sortOrder, active: s.active,
  department: s.department?._id ? { id: String(s.department._id), name: s.department.name, slug: s.department.slug } : { id: String(s.department) },
});

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "Monday: 10:00 AM – 1:30 PM, 2:30 PM – 7:00 PM" lines for profiles. */
export const hoursSummary = (weeklyHours) => DAY.map((name, day) => {
  const wins = weeklyHours.filter((w) => w.day === day).sort((a, b) => a.start.localeCompare(b.start));
  return { day, name, windows: wins.map((w) => ({ start: w.start, end: w.end, label: `${fmtTime(toMin(w.start))} – ${fmtTime(toMin(w.end))}` })) };
});

export function doctorView(d, { staff = false } = {}) {
  const v = {
    id: String(d._id), name: d.name, slug: d.slug, title: d.title, qualifications: d.qualifications, registrationNo: d.registrationNo,
    bio: d.bio, photoUrl: d.photoUrl, specialties: d.specialties || [],
    department: d.department?._id ? { id: String(d.department._id), name: d.department.name, slug: d.department.slug } : d.department ? { id: String(d.department) } : null,
    services: (d.services || []).map((s) => (s?._id ? { id: String(s._id), name: s.name, slug: s.slug } : { id: String(s) })),
    offersAllServices: !(d.services || []).length,
    hours: hoursSummary(d.weeklyHours || []),
    acceptsOnlineBooking: d.acceptsOnlineBooking,
  };
  if (staff) Object.assign(v, { weeklyHours: (d.weeklyHours || []).map((w) => ({ day: w.day, start: w.start, end: w.end })), slotStepMinutes: d.slotStepMinutes, bufferMinutes: d.bufferMinutes, sortOrder: d.sortOrder, active: d.active });
  return v;
}

export const patientRecordView = (p, extra = {}) => ({
  id: String(p._id), name: p.name, phone: p.phone, email: p.email, dateOfBirth: p.dateOfBirth, gender: p.gender,
  consentContact: p.consentContact, staffNotes: p.staffNotes, source: p.source, hasAccount: Boolean(p.user), erased: Boolean(p.erasedAt),
  createdAt: p.createdAt, updatedAt: p.updatedAt, ...extra,
});
