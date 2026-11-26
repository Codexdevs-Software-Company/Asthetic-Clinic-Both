// Patient record. Created when a patient registers online, or by staff for phone and walk-in patients
// (who may never have a login). A later online registration with the same email claims the record.
import mongoose from 'mongoose';

const { Schema } = mongoose;

const patientSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  phone: { type: String, required: true, trim: true, maxlength: 24 }, // stored as +923001234567
  email: { type: String, trim: true, lowercase: true, maxlength: 120 },
  dateOfBirth: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  gender: { type: String, enum: ['female', 'male', 'other', 'unspecified'], default: 'unspecified' },
  consentContact: { type: Boolean, default: false }, // WhatsApp / SMS / email about bookings
  staffNotes: { type: String, maxlength: 2000 },     // administrative only — clinical notes stay in medical records
  source: { type: String, enum: ['website', 'phone', 'whatsapp', 'walk-in'], default: 'website' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  erasedAt: Date,
}, { timestamps: true });

patientSchema.index({ user: 1 }, { unique: true, sparse: true });
patientSchema.index({ phone: 1 });
patientSchema.index({ email: 1 });
patientSchema.index({ name: 1 });

export const Patient = mongoose.model('Patient', patientSchema);
