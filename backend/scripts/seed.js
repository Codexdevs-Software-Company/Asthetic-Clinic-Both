// Loads the clinic's starting catalogue into MongoDB: departments, treatments, the doctor and weekly hours,
// and clinic holidays — the values that used to be hard-coded in the website's config.js / data.js.
// Safe to run again: existing records (matched by slug) are left as they are unless --force is given.
// No patients or appointments are created.
//   npm run seed            (add what is missing)
//   npm run seed -- --force (overwrite catalogue records with these values)
import { parseArgs } from 'node:util';
import { settings } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Department, Doctor, Service, TimeOff } from '../src/models/index.js';

const { values: args } = parseArgs({ options: { force: { type: 'boolean', default: false } } });

const departments = [
  { slug: 'consultations', name: 'Consultations', description: 'Assessment, follow-up and video visits', sortOrder: 0 },
  { slug: 'skin', name: 'Skin', description: 'Clearer, smoother, brighter skin', sortOrder: 1 },
  { slug: 'injectables', name: 'Injectables', description: 'Subtle, natural-looking refinement', sortOrder: 2 },
  { slug: 'laser', name: 'Laser', description: 'Hair removal and even skin tone', sortOrder: 3 },
  { slug: 'hair', name: 'Hair', description: 'Support for thinning hair', sortOrder: 4 },
  { slug: 'body', name: 'Body', description: 'Skin care beyond the face', sortOrder: 5 },
];

// [slug, name, department, duration, consultFirst, video]
const services = [
  ['consultation', 'First Consultation', 'consultations', 30, false],
  ['follow-up', 'Follow-up / Review Visit', 'consultations', 20, false],
  ['video', 'Video Consultation', 'consultations', 20, false, true],
  ['acne-scars', 'Acne & Acne Scar Treatment', 'skin', 45, true],
  ['chemical-peels', 'Chemical Peels', 'skin', 45, true],
  ['hydrafacial', 'HydraFacial & Deep Cleansing', 'skin', 60, false],
  ['microneedling-prp', 'Microneedling & PRP for Skin', 'skin', 60, true],
  ['pigmentation', 'Skin Brightening & Pigmentation Care', 'skin', 45, true],
  ['rejuvenation', 'Anti-Aging & Skin Rejuvenation', 'skin', 45, true],
  ['botox', 'Botox for Fine Lines', 'injectables', 30, true],
  ['fillers', 'Dermal & Lip Fillers', 'injectables', 45, true],
  ['laser-hair-removal', 'Laser Hair Removal', 'laser', 45, true],
  ['laser-pigmentation', 'Laser for Pigmentation & Tone', 'laser', 45, true],
  ['prp-hair', 'Hair Loss Consultation & PRP', 'hair', 60, true],
  ['stretch-marks', 'Stretch Mark & Body Skin', 'body', 45, true],
  ['skin-tags', 'Mole, Wart & Skin Tag Removal', 'body', 30, true],
];

const weekday = [['10:00', '13:30'], ['14:30', '19:00']];
const hours = [
  ...[1, 2, 3, 4].flatMap((day) => weekday.map(([start, end]) => ({ day, start, end }))),
  { day: 5, start: '10:00', end: '12:30' }, { day: 5, start: '14:30', end: '19:00' }, // Friday prayer break
  { day: 6, start: '10:00', end: '15:00' },
];

const doctor = {
  slug: 'dr-mujahid', name: 'Dr. Mujahid', title: 'Aesthetic Physician', qualifications: '[Qualification]', registrationNo: 'PMDC Reg. No. [Number]',
  bio: 'Dr. Mujahid leads every consultation and treatment personally, with honest advice and natural-looking results.',
  specialties: ['Skin', 'Injectables', 'Laser', 'Hair'], weeklyHours: hours, slotStepMinutes: 30, bufferMinutes: 10, sortOrder: 0,
};

const holidays = ['2026-12-25', '2027-01-01'];

async function upsert(Model, slug, data) {
  const existing = await Model.findOne({ slug });
  if (existing && !args.force) return [existing, false];
  if (existing) { Object.assign(existing, data); await existing.save(); return [existing, true]; }
  return [await Model.create({ slug, ...data }), true];
}

await connectDb(settings.mongoUri);
const dept = {};
let n = 0;
for (const d of departments) { const [doc, changed] = await upsert(Department, d.slug, d); dept[d.slug] = doc; n += changed; }
for (const [i, [slug, name, dep, duration, consultFirst, video = false]] of services.entries()) {
  const [, changed] = await upsert(Service, slug, { name, department: dept[dep]._id, duration, consultFirst, video, sortOrder: i });
  n += changed;
}
const [, docChanged] = await upsert(Doctor, doctor.slug, { ...doctor, department: dept.consultations._id });
n += docChanged;
for (const date of holidays) {
  if (!(await TimeOff.exists({ date, doctor: null }))) { await TimeOff.create({ date, doctor: null, start: 0, end: 1440, reason: 'Clinic holiday' }); n++; }
}
console.log(n ? `Seeded ${n} record(s).` : 'Nothing to add — the catalogue is already set up (use --force to overwrite).');
await disconnectDb();
