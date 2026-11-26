// Creates the first admin account (or resets an existing staff account's password).
//   npm run create-admin -- --email doctor@clinic.com --name "Dr. Mujahid" --role admin
// Leave out --password to be asked for it.
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { settings } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { hashPassword } from '../src/services/auth.js';

const { values: a } = parseArgs({ options: { email: { type: 'string' }, name: { type: 'string' }, role: { type: 'string', default: 'admin' }, password: { type: 'string' } } });
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = (a.email || (await rl.question('Email: '))).trim().toLowerCase();
const name = (a.name || (await rl.question('Name: '))).trim() || email;
const password = a.password || (await rl.question('Password (min 10 characters): '));
rl.close();
if (!/^\S+@\S+\.\S+$/.test(email)) { console.error('Invalid email'); process.exit(1); }
if (password.length < 10) { console.error('Password must be at least 10 characters'); process.exit(1); }
if (!['admin', 'staff'].includes(a.role)) { console.error('Role must be admin or staff'); process.exit(1); }

await connectDb(settings.mongoUri);
const existing = await User.findOne({ email });
if (existing && existing.role === 'patient') { console.error('That email belongs to a patient account.'); process.exit(1); }
if (existing) {
  Object.assign(existing, { name, role: a.role, active: true, passwordHash: await hashPassword(password), tokenVersion: (existing.tokenVersion || 0) + 1 });
  await existing.save();
  console.log(`Updated ${email} (${a.role}).`);
} else {
  await User.create({ email, name, role: a.role, passwordHash: await hashPassword(password) });
  console.log(`Created ${email} (${a.role}). Sign in at the staff dashboard (admin.html).`);
}
await disconnectDb();
