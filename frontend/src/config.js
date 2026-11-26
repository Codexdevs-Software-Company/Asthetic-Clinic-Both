// ─────────────────────────────────────────────────────────────
// Clinic details — replace every placeholder in square brackets.
// Everything on the site reads from this file and data.js.
// ─────────────────────────────────────────────────────────────
export const clinic = {
  name: 'Dr. Mujahid Aesthetics',
  shortName: 'Dr. Mujahid',
  tagline: 'Your skin, our priority',
  doctor: 'Dr. Mujahid',
  doctorTitle: '[Qualification] · Aesthetic Physician',
  registration: 'PMDC Reg. No. [Number]',
  experienceYears: null, // e.g. 12 — leave null to hide until verified
  city: '[City]',
  address: '[Street address], [Area], [City]',
  landmark: '[Landmark / parking note]',
  phone: '+92 300 0000000',
  whatsapp: '923000000000', // international format, digits only
  email: 'hello@drmujahid.com',
  hours: [
    ['Monday – Friday', '10:00 AM – 7:00 PM'],
    ['Saturday', '10:00 AM – 3:00 PM'],
    ['Sunday', 'Closed'],
  ],
  social: { instagram: '#', facebook: '#', tiktok: '#' },
  mapUrl: 'https://maps.google.com/?q=Dr+Mujahid+Aesthetics',
  timeZoneLabel: 'PKT',
  utcOffsetMinutes: 300, // Pakistan Standard Time (UTC+5)
};

// Booking rules are enforced by the clinic API and sent to the site with the catalogue (GET /api/catalog);
// doctors' working hours are managed in the staff dashboard. These values are only used for wording in
// static pages (FAQs, legal) — keep them in step with the API's BOOKING_* settings.
export const bookingRules = {
  cancellationCutoffHours: 12,
  windowDays: 60,
};
