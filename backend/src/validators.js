// Request validation. Every body and query string goes through one of these before it reaches a service,
// so handlers only ever see well-typed primitives (no objects that could act as MongoDB operators).
import { z } from 'zod';
import mongoose from 'mongoose';
import { isDate, isHHMM } from './utils/time.js';
import { STATUSES, SOURCES } from './models/index.js';

const text = (max) => z.string().trim().max(max);
const optText = (max) => z.string().trim().max(max).optional().transform((v) => v || undefined);

export const phoneOk = (v) => { const s = String(v).replace(/[\s-]/g, ''); return /^(\+?92|0)?3\d{9}$/.test(s) || /^\+\d{8,15}$/.test(s); };
/** 0300 1234567 / +92 300 1234567 → +923001234567 */
export function normalizePhone(phone) {
  let d = String(phone).replace(/\D/g, '');
  if (d.startsWith('0')) d = '92' + d.slice(1);
  if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return '+' + d;
}

export const id = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');
export const dateStr = z.string().refine(isDate, 'Use a date in the form YYYY-MM-DD');
export const minute = z.coerce.number().int().min(0).max(1440);
const fiveMin = (schema) => schema.refine((v) => v % 5 === 0, 'Times must be on a 5-minute grid');
export const phone = z.string().trim().max(24).refine(phoneOk, 'Enter a valid mobile number, e.g. 0300 1234567').transform(normalizePhone);
export const email = z.string().trim().toLowerCase().max(120).email('Check the email address');
const optEmail = z.union([z.literal(''), email]).optional().transform((v) => v || undefined);
const password = z.string().min(8, 'Use at least 8 characters').max(200);
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes').max(60);
const bool = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);

// ── Auth ──────────────────────────────────────────────────────
export const registerInput = z.object({
  name: text(80).min(2, 'Please enter your full name'),
  email,
  phone,
  password,
  consentContact: z.boolean().default(true),
});
export const loginInput = z.object({ email, password: z.string().min(1).max(200), audience: z.enum(['staff', 'patient']).optional() });
export const profileInput = z.object({
  name: text(80).min(2).optional(),
  phone: phone.optional(),
  dateOfBirth: z.union([z.literal(''), dateStr]).optional(),
  gender: z.enum(['female', 'male', 'other', 'unspecified']).optional(),
  consentContact: z.boolean().optional(),
});
export const passwordInput = z.object({ current: z.string().min(1).max(200), next: password });

// ── Public / availability ─────────────────────────────────────
export const availabilityQuery = z.object({ service: slug, doctor: slug, visitType: z.enum(['in-person', 'video']).optional(), date: dateStr.optional() });
export const contactInput = z.object({
  name: text(80).min(2, 'Please enter your name'),
  phone,
  email: optEmail,
  message: text(2000).min(5, 'Please write a short message'),
  website: z.string().max(0, 'Invalid submission').optional(), // honeypot
});

// ── Patient booking ───────────────────────────────────────────
export const bookInput = z.object({
  service: slug,
  doctor: slug,
  date: dateStr,
  start: fiveMin(minute),
  visitType: z.enum(['in-person', 'video']).default('in-person'),
  returning: z.union([z.boolean(), z.enum(['new', 'returning'])]).default(false).transform((v) => v === true || v === 'returning'),
  note: optText(500),
  consent: z.object({ policy: z.boolean(), contact: z.boolean().default(false) }).refine((c) => c.policy, 'Please accept the cancellation policy'),
});
export const cancelInput = z.object({ reason: optText(300) });
export const rescheduleRequestInput = z.object({ date: dateStr, start: fiveMin(minute), reason: optText(300) });
export const myListQuery = z.object({ scope: z.enum(['upcoming', 'past', 'all']).default('all') });

// ── Staff: appointments ───────────────────────────────────────
export const listQuery = z.object({
  from: dateStr.optional(), to: dateStr.optional(),
  status: z.enum([...STATUSES, 'active', 'requests']).optional(),
  doctor: id.optional(),
  patient: id.optional(),
  q: text(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export const staffBookInput = z.object({
  patient: id.optional(),
  newPatient: z.object({ name: text(80).min(2, 'Enter the patient’s full name'), phone, email: optEmail }).optional(),
  service: id,
  doctor: id,
  date: dateStr,
  start: fiveMin(minute),
  visitType: z.enum(['in-person', 'video']).default('in-person'),
  returning: z.union([z.boolean(), z.enum(['new', 'returning'])]).default(false).transform((v) => v === true || v === 'returning'),
  note: optText(500),
  source: z.enum(SOURCES).default('phone'),
  status: z.enum(['pending', 'confirmed']).default('confirmed'),
  consentContact: z.boolean().default(true),
}).refine((v) => Boolean(v.patient) !== Boolean(v.newPatient), 'Choose an existing patient or enter a new one');
export const staffUpdateInput = z.object({
  status: z.enum(STATUSES).optional(),
  reason: optText(300),
  staffNote: z.string().trim().max(1000).optional(),
  date: dateStr.optional(),
  start: fiveMin(minute).optional(),
  notifyPatient: z.boolean().default(true),
}).refine((v) => (v.date == null) === (v.start == null), 'Send both date and start to move an appointment')
  .refine((v) => v.status !== 'rejected' || v.reason, 'Give the patient a reason for rejecting the request');
export const decideRescheduleInput = z.object({ decision: z.enum(['approve', 'decline']), response: optText(300), notifyPatient: z.boolean().default(true) });
export const staffAvailabilityQuery = z.object({ service: id, doctor: id, date: dateStr, exclude: z.string().regex(/^BK-[A-Z0-9]{6}$/).optional() });
export const scheduleQuery = z.object({ date: dateStr.optional(), doctor: id.optional() });

// ── Staff: patients ───────────────────────────────────────────
export const patientQuery = z.object({ q: text(80).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25) });
export const patientInput = z.object({
  name: text(80).min(2),
  phone,
  email: optEmail,
  dateOfBirth: z.union([z.literal(''), dateStr]).optional().transform((v) => v || undefined),
  gender: z.enum(['female', 'male', 'other', 'unspecified']).default('unspecified'),
  consentContact: z.boolean().default(true),
  staffNotes: z.string().trim().max(2000).optional(),
  source: z.enum(SOURCES).default('phone'),
});
export const patientUpdate = patientInput.partial().omit({ source: true });

// ── Staff: catalogue ──────────────────────────────────────────
export const departmentInput = z.object({ name: text(60).min(2), slug, description: optText(300), sortOrder: z.coerce.number().int().default(0), active: z.boolean().default(true) });
export const serviceInput = z.object({
  name: text(80).min(2), slug, department: id, description: optText(300),
  duration: z.coerce.number().int().min(5).max(480).refine((v) => v % 5 === 0, 'Use a multiple of 5 minutes'),
  price: z.union([z.null(), z.coerce.number().min(0)]).optional(),
  video: z.boolean().default(false), consultFirst: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0), active: z.boolean().default(true),
});
const windowInput = z.object({ day: z.coerce.number().int().min(0).max(6), start: z.string().refine(isHHMM, 'Use HH:MM'), end: z.string().refine(isHHMM, 'Use HH:MM') })
  .refine((w) => w.end > w.start, 'A working window must end after it starts')
  .refine((w) => Number(w.start.slice(3)) % 5 === 0 && Number(w.end.slice(3)) % 5 === 0, 'Use times on a 5-minute grid');
export const doctorInput = z.object({
  name: text(80).min(2), slug, title: optText(120), qualifications: optText(200), registrationNo: optText(60),
  bio: optText(2000), photoUrl: z.union([z.literal(''), z.string().trim().url().max(500)]).optional().transform((v) => v || undefined),
  department: z.union([z.literal(''), z.null(), id]).optional().transform((v) => v || null),
  specialties: z.array(text(60).min(1)).max(20).default([]),
  services: z.array(id).max(200).default([]),
  weeklyHours: z.array(windowInput).max(42).default([]),
  slotStepMinutes: z.coerce.number().int().min(5).max(120).refine((v) => v % 5 === 0).default(30),
  bufferMinutes: z.coerce.number().int().min(0).max(60).refine((v) => v % 5 === 0).default(10),
  acceptsOnlineBooking: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export const hoursInput = z.object({ weeklyHours: z.array(windowInput).max(42), slotStepMinutes: doctorInput.shape.slotStepMinutes.optional(), bufferMinutes: doctorInput.shape.bufferMinutes.optional() });
export const timeOffInput = z.object({
  doctor: z.union([z.literal(''), z.null(), id]).optional().transform((v) => v || null),
  date: dateStr,
  toDate: dateStr.optional(), // block a run of days in one go
  start: minute.default(0), end: minute.default(1440),
  reason: optText(200),
}).refine((v) => v.end > v.start, 'End must be after start').refine((v) => !v.toDate || v.toDate >= v.date, 'The last day must be on or after the first');
export const timeOffQuery = z.object({ from: dateStr.optional(), doctor: id.optional() });

// ── Staff: users, messages, misc ──────────────────────────────
export const userInput = z.object({ name: text(80).min(2), email, role: z.enum(['admin', 'staff']).default('staff'), password: z.string().min(10, 'Use at least 10 characters').max(200), doctor: id.optional() });
export const userUpdate = z.object({ name: text(80).min(2).optional(), role: z.enum(['admin', 'staff']).optional(), active: z.boolean().optional(), password: z.string().min(10, 'Use at least 10 characters').max(200).optional() });
export const messageStatus = z.object({ status: z.enum(['new', 'read', 'archived']) });
export const messageQuery = z.object({ status: z.enum(['new', 'read', 'archived', 'all']).default('all') });
export const readInput = z.object({ ids: z.array(id).max(200).optional(), all: z.boolean().optional() });
export const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(200).default(50), q: text(80).optional() });
export const rangeQuery = z.object({ from: dateStr.optional(), to: dateStr.optional(), doctor: id.optional() });
export { bool };
