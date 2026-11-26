// Patient and staff notifications.
// Every notification is stored in MongoDB and pushed live to open browsers (in-app). Patients who agreed to
// be contacted also get WhatsApp (Cloud API) and/or email when those channels are configured in .env.
import { Notification } from '../models/index.js';
import { settings } from '../config/env.js';
import { clinic } from '../config/clinic.js';
import { fmtDate, fmtTime } from '../utils/time.js';
import { publish } from './events.js';

const cfg = settings.notify;
let mailerPromise = null;
const mailer = () => {
  if (!cfg.smtpUrl) return null;
  mailerPromise ||= import('nodemailer').then((m) => (m.default || m).createTransport(cfg.smtpUrl));
  return mailerPromise;
};

const when = (a) => `${fmtDate(a.date)} at ${fmtTime(a.start)} ${clinic.timeZoneLabel}`;
const portal = () => `${settings.siteUrl}/#account`;

/** Title and text for each event. a = appointment; p = patient. */
export function compose(kind, a, p, extra = {}) {
  const first = (p?.name || 'there').split(' ')[0];
  const what = a ? `${a.serviceName} with ${a.doctorName}` : '';
  const where = a?.visitType === 'video' ? 'Video consultation — the link is sent before your appointment.' : `Address: ${clinic.address}`;
  const reason = extra.reason ? `\nReason: ${extra.reason}` : '';
  const sig = `\n— ${clinic.name}, ${clinic.phone}`;
  switch (kind) {
    case 'request_received': return { title: `Request received · ${a.ref}`, body: `Hi ${first}, we have your request for ${what} on ${when(a)}. The clinic will confirm it shortly; you can follow it at ${portal()}.${sig}` };
    case 'booking_confirmed': return { title: `Booking confirmed · ${a.ref}`, body: `Hi ${first}, your ${what} is confirmed for ${when(a)}.\n${where}\nManage it at ${portal()}.${sig}` };
    case 'confirmed_by_clinic': return { title: `Appointment approved · ${a.ref}`, body: `Hi ${first}, the clinic has approved your ${what} on ${when(a)}.\n${where}${sig}` };
    case 'rejected': return { title: `Request not accepted · ${a.ref}`, body: `Hi ${first}, sorry — the clinic could not accept your request for ${what} on ${when(a)}.${reason}\nPlease choose another time at ${settings.siteUrl}/#book or call ${clinic.phone}.${sig}` };
    case 'cancelled_by_clinic': return { title: `Appointment cancelled · ${a.ref}`, body: `Hi ${first}, the clinic has cancelled your ${what} on ${when(a)}.${reason}\nTo book again visit ${settings.siteUrl}/#book or call ${clinic.phone}.${sig}` };
    case 'cancelled_by_patient': return { title: `Cancelled · ${a.ref}`, body: `Hi ${first}, your ${what} on ${when(a)} is cancelled. We hope to see you another time.${sig}` };
    case 'rescheduled': return { title: `New time · ${a.ref}`, body: `Hi ${first}, your ${what} has moved to ${when(a)}.${reason}\n${where}${sig}` };
    case 'reschedule_approved': return { title: `New time approved · ${a.ref}`, body: `Hi ${first}, the clinic approved your new time: ${what} on ${when(a)}.${sig}` };
    case 'reschedule_declined': return { title: `New time not available · ${a.ref}`, body: `Hi ${first}, the clinic could not move your appointment. It stays on ${when(a)}.${reason}${sig}` };
    case 'reminder_24h':
    case 'reminder_2h': return { title: `Reminder: ${a.serviceName} ${kind === 'reminder_24h' ? 'tomorrow' : 'today'}`, body: `Hi ${first}, a reminder of your ${what} on ${when(a)}.\n${where}${sig}` };
    // Staff feed
    case 'new_request': return { title: `New request ${a.ref}: ${a.serviceName}`, body: `${p.name} requested ${what} on ${when(a)}.${a.note ? `\nNote: ${a.note}` : ''}` };
    case 'new_booking': return { title: `New booking ${a.ref}: ${a.serviceName}`, body: `${p.name} booked ${what} on ${when(a)}.` };
    case 'patient_cancelled': return { title: `Cancelled by patient ${a.ref}`, body: `${p.name} cancelled ${what} on ${when(a)}.${reason}` };
    case 'reschedule_requested': return { title: `Reschedule request ${a.ref}`, body: `${p.name} asked to move ${what} to ${fmtDate(extra.toDate)} at ${fmtTime(extra.toStart)}.${reason}` };
    case 'reschedule_withdrawn': return { title: `Request withdrawn ${a.ref}`, body: `${p.name} withdrew the request to move ${what}.` };
    case 'new_message': return { title: `Message from ${extra.name}`, body: extra.text };
    default: throw new Error(`Unknown notification ${kind}`);
  }
}

async function whatsapp(to, text) {
  const body = cfg.whatsappTemplate
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: cfg.whatsappTemplate, language: { code: cfg.whatsappLang }, components: [{ type: 'body', parameters: [{ type: 'text', text }] }] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: text } };
  const res = await fetch(`https://graph.facebook.com/v21.0/${cfg.whatsappPhoneId}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${cfg.whatsappToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function deliver(notificationId, channel, to, fn) {
  let entry;
  try { await fn(); entry = { channel, to, status: 'sent' }; }
  catch (e) { entry = { channel, to, status: 'failed', error: String(e.message).slice(0, 300) }; console.warn(`[notify] ${channel} failed: ${e.message}`); }
  await Notification.updateOne({ _id: notificationId }, { $push: { deliveries: { ...entry, at: new Date() } } });
}

/** External channels run after the response; their outcome is recorded on the notification. */
async function sendExternal(n, p, a, msg) {
  if (!a?.consentContact || !p || p.erasedAt) return;
  const jobs = [];
  if (cfg.whatsappToken && cfg.whatsappPhoneId) {
    const to = p.phone.replace(/\D/g, '');
    jobs.push(deliver(n._id, 'whatsapp', to, () => whatsapp(to, `${msg.title}\n${msg.body}`)));
  }
  const m = mailer();
  if (m && p.email) jobs.push(deliver(n._id, 'email', p.email, async () => (await m).sendMail({ from: cfg.mailFrom, to: p.email, subject: msg.title, text: msg.body })));
  if (!jobs.length && settings.env === 'development') console.log(`[notify:${n.type}] → ${p.phone}\n${msg.body}\n`);
  await Promise.all(jobs);
}

/** Notify the patient of an appointment. p = Patient document (lean or full). */
export async function notifyPatient(kind, a, p, extra = {}) {
  const msg = compose(kind, a, p, extra);
  const n = await Notification.create({
    audience: 'patient', recipient: p?.user || undefined, type: kind, title: msg.title, body: msg.body, appointment: a._id, ref: a.ref,
    deliveries: p?.user ? [{ channel: 'in-app', to: String(p.user), status: 'sent' }] : [],
  });
  if (p?.user) publish('notification', { id: String(n._id), type: kind, title: msg.title, ref: a.ref }, { userId: p.user });
  sendExternal(n, p, a, msg).catch((e) => console.error('[notify]', e));
  return n;
}

/** Add to the shared staff feed (and email the clinic inbox if configured). */
export async function notifyStaff(kind, a, p, extra = {}) {
  const msg = compose(kind, a, p, extra);
  const n = await Notification.create({ audience: 'staff', type: kind, title: msg.title, body: msg.body, appointment: a?._id, ref: a?.ref });
  publish('notification', { id: String(n._id), type: kind, title: msg.title, ref: a?.ref }, { staff: true });
  const m = mailer();
  if (m && cfg.clinicEmail) deliver(n._id, 'email', cfg.clinicEmail, async () => (await m).sendMail({ from: cfg.mailFrom, to: cfg.clinicEmail, subject: msg.title, text: msg.body })).catch(() => {});
  return n;
}
