// Time off (leave, training, holidays) and slot locks.
import mongoose from 'mongoose';

const { Schema } = mongoose;
const date = { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ };

// Blocked time. doctor = null blocks the whole clinic (public holidays, closures).
const timeOffSchema = new Schema({
  doctor: { type: Schema.Types.ObjectId, ref: 'Doctor', default: null },
  date,
  start: { type: Number, required: true, min: 0, max: 1440 },
  end: { type: Number, required: true, min: 0, max: 1440 },
  reason: { type: String, trim: true, maxlength: 200 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
timeOffSchema.index({ date: 1, doctor: 1 });

// One document per 5-minute unit a booking occupies (including the doctor's buffer).
// The unique index makes double booking impossible even when two requests arrive at the same instant:
// the second insert fails with a duplicate-key error. kind = 'request' holds a time a patient has asked
// to move to, until staff decide.
const slotLockSchema = new Schema({
  doctor: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
  date,
  minute: { type: Number, required: true, min: 0, max: 1440 },
  appointment: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true },
  kind: { type: String, enum: ['booking', 'request'], default: 'booking' },
}, { timestamps: { createdAt: true, updatedAt: false } });
slotLockSchema.index({ doctor: 1, date: 1, minute: 1 }, { unique: true });
slotLockSchema.index({ appointment: 1 });

export const TimeOff = mongoose.model('TimeOff', timeOffSchema);
export const SlotLock = mongoose.model('SlotLock', slotLockSchema);
