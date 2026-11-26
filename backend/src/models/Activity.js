// In-app notifications, the system activity log, and contact-form messages.
import mongoose from 'mongoose';

const { Schema } = mongoose;

const deliverySchema = new Schema({
  channel: { type: String, enum: ['in-app', 'whatsapp', 'email', 'log'] },
  to: String,
  status: { type: String, enum: ['sent', 'failed', 'skipped'] },
  error: String,
  at: { type: Date, default: Date.now },
}, { _id: false });

// audience 'patient': one recipient (readAt). audience 'staff': shared feed for every staff member (readBy).
const notificationSchema = new Schema({
  audience: { type: String, enum: ['patient', 'staff'], required: true },
  recipient: { type: Schema.Types.ObjectId, ref: 'User' },
  type: { type: String, required: true },
  title: { type: String, required: true, maxlength: 160 },
  body: { type: String, maxlength: 1000 },
  appointment: { type: Schema.Types.ObjectId, ref: 'Appointment' },
  ref: String,
  readAt: Date,
  readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  deliveries: { type: [deliverySchema], default: [] },
}, { timestamps: true });
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ audience: 1, createdAt: -1 });
notificationSchema.index({ appointment: 1 });

const activitySchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User' },
  actorName: { type: String, default: 'system' },
  actorRole: { type: String, enum: ['admin', 'staff', 'patient', 'system'], default: 'system' },
  action: { type: String, required: true },   // e.g. appointment.confirm, doctor.update, auth.login_failed
  entity: String,                              // appointment, doctor, user, …
  entityId: String,
  summary: { type: String, maxlength: 300 },
  ip: String,
}, { timestamps: { createdAt: true, updatedAt: false } });
activitySchema.index({ createdAt: -1 });
activitySchema.index({ entity: 1, entityId: 1 });
activitySchema.index({ actor: 1, createdAt: -1 });

const messageSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  phone: { type: String, required: true, trim: true, maxlength: 24 },
  email: { type: String, trim: true, lowercase: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['new', 'read', 'archived'], default: 'new' },
  user: { type: Schema.Types.ObjectId, ref: 'User' }, // set when a signed-in patient wrote it
}, { timestamps: true });
messageSchema.index({ status: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
export const ActivityLog = mongoose.model('ActivityLog', activitySchema);
export const Message = mongoose.model('Message', messageSchema);
