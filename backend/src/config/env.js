// Runtime settings from environment variables (or backend/.env when present).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile) && typeof process.loadEnvFile === 'function' && process.env.NODE_ENV !== 'test') process.loadEnvFile(envFile);

const env = process.env;
const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);
const isProd = env.NODE_ENV === 'production';

export const settings = {
  env: env.NODE_ENV || 'development',
  isProd,
  port: Number(env.PORT || 4000),
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/clinic',
  jwt: {
    secret: env.JWT_SECRET || (isProd ? null : 'dev-only-secret-change-me-please-0123456789'),
    staffTtl: env.JWT_STAFF_TTL || '12h',
    patientTtl: env.JWT_PATIENT_TTL || '7d',
    issuer: 'clinic-api',
  },
  // Browser origins allowed to call the API (website + dashboard), comma separated.
  allowedOrigins: list(env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4173'),
  siteUrl: (env.SITE_URL || 'http://localhost:5173').replace(/\/$/, ''),
  trustProxy: env.TRUST_PROXY || 'loopback',
  remindersEnabled: env.REMINDERS !== 'off',
  notify: {
    clinicEmail: env.CLINIC_NOTIFY_EMAIL || '',
    smtpUrl: env.SMTP_URL || '',
    mailFrom: env.MAIL_FROM || 'Clinic <no-reply@localhost>',
    whatsappToken: env.WHATSAPP_TOKEN || '',
    whatsappPhoneId: env.WHATSAPP_PHONE_NUMBER_ID || '',
    whatsappTemplate: env.WHATSAPP_TEMPLATE || '',
    whatsappLang: env.WHATSAPP_TEMPLATE_LANG || 'en',
  },
};

if (!settings.jwt.secret || settings.jwt.secret.length < 32) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters');
}
