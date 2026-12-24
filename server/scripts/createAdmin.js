// Manage super admin accounts for the admin panel.
//
//   node scripts/createAdmin.js --email you@example.com --name "Your Name"
//       Create an admin, or reset the password of an existing one. Asks for the
//       password (typed twice, not shown).
//   node scripts/createAdmin.js --list
//       Show every admin account.
//   node scripts/createAdmin.js --remove old@example.com
//       Delete an admin account.
//
// Uses MONGODB_URI from the server's .env, so run it on the machine whose
// database you want to change.
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import readline from 'readline';
import Admin from '../models/Admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const has = (name) => process.argv.includes(`--${name}`);

// Read a line without echoing what is typed
const askHidden = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(question)) rl.output.write(s);
      else if (s.includes('\n') || s.includes('\r')) rl.output.write('\n');
    };
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
  });

const done = async (code = 0) => {
  if (mongoose.connection.readyState) await mongoose.disconnect();
  process.exit(code);
};
const fail = async (msg) => { console.error(`\n✖ ${msg}\n`); await done(1); };

if (!process.env.MONGODB_URI) await fail('MONGODB_URI is not set in the server .env');

if (has('list')) {
  await mongoose.connect(`${process.env.MONGODB_URI}/job-portal`);
  const admins = await Admin.find({}, { name: 1, email: 1, createdAt: 1 }).sort({ createdAt: 1 }).lean();
  if (!admins.length) console.log('\nNo admin accounts yet.\n');
  else {
    console.log(`\n${admins.length} admin account(s):`);
    admins.forEach((a) => console.log(`  • ${a.email}  (${a.name}, created ${a.createdAt?.toISOString?.().slice(0, 10) || '?'})`));
    console.log('');
  }
  await done();
}

if (has('remove')) {
  const email = String(arg('remove') || '').trim().toLowerCase();
  if (!email) await fail('Give the email to remove: --remove old@example.com');
  await mongoose.connect(`${process.env.MONGODB_URI}/job-portal`);
  const res = await Admin.deleteOne({ email });
  console.log(res.deletedCount ? `\n✔ Removed admin ${email}\n` : `\nNo admin with email ${email}\n`);
  await done();
}

const email = String(arg('email') || '').trim().toLowerCase();
const name = String(arg('name') || 'Super Admin').trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  await fail('Give a valid email: node scripts/createAdmin.js --email you@example.com --name "Your Name"');
}

const password = await askHidden('Password (min 10 characters): ');
if (password.length < 10) await fail('Password must be at least 10 characters.');
const again = await askHidden('Type the password again: ');
if (again !== password) await fail('The two passwords do not match.');

await mongoose.connect(`${process.env.MONGODB_URI}/job-portal`);
const hash = await bcrypt.hash(password, 12);
const existing = await Admin.findOne({ email });
if (existing) {
  existing.password = hash;
  if (arg('name')) existing.name = name;
  await existing.save();
  console.log(`\n✔ Password updated for existing admin ${email}\n`);
} else {
  await Admin.create({ name, email, password: hash });
  console.log(`\n✔ Admin account created: ${name} <${email}>\n`);
}
await done();
