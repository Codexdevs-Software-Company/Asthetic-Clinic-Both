// Departments (specialties), the treatments/services patients can book, and doctors with their weekly schedule.
import mongoose from 'mongoose';
import { isHHMM, toMin } from '../utils/time.js';

const { Schema } = mongoose;
const slug = { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 60 };
const multipleOf5 = { validator: (v) => v % 5 === 0, message: 'Must be a multiple of 5 minutes' };

const departmentSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  slug,
  description: { type: String, trim: true, maxlength: 300 },
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
departmentSchema.index({ slug: 1 }, { unique: true });

const serviceSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug,
  department: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
  description: { type: String, trim: true, maxlength: 300 },
  duration: { type: Number, required: true, min: 5, max: 480, validate: multipleOf5 },
  price: { type: Number, min: 0 },              // indicative, PKR; null = quoted after consultation
  video: { type: Boolean, default: false },     // delivered as a video call
  consultFirst: { type: Boolean, default: false }, // new patients should see the doctor first
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
serviceSchema.index({ slug: 1 }, { unique: true });
serviceSchema.index({ department: 1, active: 1 });

const windowSchema = new Schema({
  day: { type: Number, required: true, min: 0, max: 6 }, // 0 = Sunday
  start: { type: String, required: true, validate: { validator: isHHMM, message: 'Use HH:MM' } },
  end: { type: String, required: true, validate: { validator: isHHMM, message: 'Use HH:MM' } },
}, { _id: false });

const doctorSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug,
  title: { type: String, trim: true, maxlength: 120 },          // e.g. "Aesthetic Physician"
  qualifications: { type: String, trim: true, maxlength: 200 },
  registrationNo: { type: String, trim: true, maxlength: 60 },
  bio: { type: String, trim: true, maxlength: 2000 },
  photoUrl: { type: String, trim: true, maxlength: 500 },
  department: { type: Schema.Types.ObjectId, ref: 'Department' },
  specialties: [{ type: String, trim: true, maxlength: 60 }],
  services: [{ type: Schema.Types.ObjectId, ref: 'Service' }], // empty = every active service
  weeklyHours: { type: [windowSchema], default: [] },
  slotStepMinutes: { type: Number, default: 30, min: 5, max: 120, validate: multipleOf5 },
  bufferMinutes: { type: Number, default: 10, min: 0, max: 60, validate: multipleOf5 },
  acceptsOnlineBooking: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
doctorSchema.index({ slug: 1 }, { unique: true });
doctorSchema.index({ active: 1, sortOrder: 1 });

doctorSchema.path('weeklyHours').validate(function check(list) {
  for (const w of list) if (toMin(w.end) <= toMin(w.start)) return false;
  for (let d = 0; d <= 6; d++) {
    const day = list.filter((w) => w.day === d).map((w) => [toMin(w.start), toMin(w.end)]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < day.length; i++) if (day[i][0] < day[i - 1][1]) return false;
  }
  return true;
}, 'Each working window must end after it starts, and windows on the same day must not overlap.');

export const Department = mongoose.model('Department', departmentSchema);
export const Service = mongoose.model('Service', serviceSchema);
export const Doctor = mongoose.model('Doctor', doctorSchema);
