// Clinic identity and booking rules that apply to every doctor.
// Doctors' own weekly hours, slot length and buffer live in MongoDB (Doctor model);
// closures and leave are TimeOff documents (doctor = null means the whole clinic).
import './env.js'; // loads backend/.env before the values below are read
const env = process.env;

export const clinic = {
  name: env.CLINIC_NAME || 'Dr. Mujahid Aesthetics',
  address: env.CLINIC_ADDRESS || '[Street address], [Area], [City]',
  phone: env.CLINIC_PHONE || '+92 300 0000000',
  email: env.CLINIC_EMAIL || 'hello@drmujahid.com',
  whatsapp: env.CLINIC_WHATSAPP || '923000000000',
  timeZoneLabel: env.CLINIC_TZ_LABEL || 'PKT',
  // Minutes east of UTC. Pakistan has no daylight saving, so a fixed offset is exact.
  utcOffsetMinutes: Number(env.CLINIC_UTC_OFFSET_MINUTES ?? 300),
};

export const rules = {
  minNoticeMinutes: Number(env.BOOKING_MIN_NOTICE_MINUTES ?? 120), // online bookings only; staff may book inside it
  windowDays: Number(env.BOOKING_WINDOW_DAYS ?? 60),
  cancellationCutoffHours: Number(env.BOOKING_CANCEL_CUTOFF_HOURS ?? 12),
  // 'pending': staff approve each online request (the workflow in the brief). 'instant': confirmed at once.
  confirmation: env.BOOKING_CONFIRMATION === 'instant' ? 'instant' : 'pending',
  maxActivePerPatient: Number(env.BOOKING_MAX_ACTIVE_PER_PATIENT ?? 4),
  videoConsultations: env.VIDEO_CONSULTATIONS !== 'off',
  // Every duration, buffer and start time is a multiple of this; slot locks use it as their grid.
  unitMinutes: 5,
};
