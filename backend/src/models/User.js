// Every account that can sign in: clinic admins, staff and patients.
import mongoose from 'mongoose';

const { Schema } = mongoose;

export const ROLES = ['admin', 'staff', 'patient'];
export const STAFF_ROLES = ['admin', 'staff'];

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120, match: /^\S+@\S+\.\S+$/ },
  phone: { type: String, trim: true, maxlength: 24 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, required: true, default: 'patient' },
  active: { type: Boolean, default: true },
  // Bumped on password change or deactivation; tokens carrying an older value stop working.
  tokenVersion: { type: Number, default: 0 },
  patient: { type: Schema.Types.ObjectId, ref: 'Patient' }, // role = patient
  doctor: { type: Schema.Types.ObjectId, ref: 'Doctor' },   // optional: a staff login that belongs to a doctor
  lastLoginAt: Date,
}, { timestamps: true });

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, active: 1 });

export const User = mongoose.model('User', userSchema);
