// An appointment and its full status history.
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'no_show'];
export const ACTIVE = ['pending', 'confirmed'];
export const SOURCES = ['website', 'phone', 'whatsapp', 'walk-in'];

const historySchema = new Schema({
  at: { type: Date, default: Date.now },
  actor: { type: Schema.Types.ObjectId, ref: 'User' },
  actorName: String,
  actorRole: { type: String, enum: ['admin', 'staff', 'patient', 'system'] },
  action: { type: String, required: true }, // created, status, moved, note, reschedule_requested, …
  fromStatus: String,
  toStatus: String,
  detail: String,
}, { _id: false });

const rescheduleSchema = new Schema({
  date: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  start: Number,
  end: Number,
  reason: { type: String, maxlength: 300 },
  status: { type: String, enum: ['pending', 'approved', 'declined', 'withdrawn'], default: 'pending' },
  requestedAt: Date,
  decidedAt: Date,
  decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  response: { type: String, maxlength: 300 },
}, { _id: false });

const appointmentSchema = new Schema({
  ref: { type: String, required: true, match: /^BK-[A-Z0-9]{6}$/ },
  patient: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctor: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
  service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
  // Snapshots keep history readable if a doctor or service is renamed or retired later.
  doctorName: { type: String, required: true },
  serviceName: { type: String, required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  start: { type: Number, required: true, min: 0, max: 1440 },
  end: { type: Number, required: true, min: 0, max: 1440 },
  visitType: { type: String, enum: ['in-person', 'video'], default: 'in-person' },
  status: { type: String, enum: STATUSES, required: true, default: 'pending' },
  source: { type: String, enum: SOURCES, default: 'website' },
  returning: { type: Boolean, default: false },
  note: { type: String, maxlength: 500 },        // from the patient
  staffNote: { type: String, maxlength: 1000 },  // staff only
  statusReason: { type: String, maxlength: 300 }, // why it was rejected or cancelled
  cancelledBy: { type: String, enum: ['patient', 'clinic'] },
  rescheduleRequest: { type: rescheduleSchema, default: undefined },
  consentContact: { type: Boolean, default: false },
  reminders: { h24: { type: Boolean, default: false }, h2: { type: Boolean, default: false } },
  history: { type: [historySchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

appointmentSchema.index({ ref: 1 }, { unique: true });
appointmentSchema.index({ doctor: 1, date: 1, status: 1 });
appointmentSchema.index({ date: 1, start: 1 });
appointmentSchema.index({ patient: 1, date: -1 });
appointmentSchema.index({ status: 1, date: 1 });
appointmentSchema.index({ 'rescheduleRequest.status': 1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
