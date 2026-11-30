// Demo data for testing the Hiring Pulse page locally.
//
//   node scripts/seedHiringPulseDemo.mjs           add the demo data (replaces any earlier demo data)
//   node scripts/seedHiringPulseDemo.mjs --remove  delete the demo data only
//
// Every record is tagged seedTag: "hiring-pulse-demo", so --remove never touches
// real data. Dates are relative to today, so "this month" / "last 30 days" always
// have data. Refuses to run against a database that looks like production.
import "dotenv/config";
import mongoose from "mongoose";

const SEED_TAG = "hiring-pulse-demo";
const MAX_REAL_JOBS = 50; // more real jobs than this suggests production — refuse
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const startOfThisMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
const daysThisMonth = Math.max(1, Math.floor((now - startOfThisMonth) / DAY));

// Spread n items over this month (all inside the 30-day "active" window)
const thisMonthDates = (n) => Array.from({ length: n }, (_, i) => now - Math.floor(((i + 0.5) / n) * daysThisMonth) * DAY - 3600_000);
// A date k days before the start of this month (last month and earlier)
const beforeThisMonth = (k) => startOfThisMonth - k * DAY;

const oid = () => new mongoose.Types.ObjectId();

// ── Companies (Credfin Ltd has two HR accounts: should count as one company) ──
const companies = [
  { key: "credfin1", name: "Credfin Ltd", email: "hr@credfin.demo", phone: "9000000001", monthsAgo: 2 },
  { key: "credfin2", name: "Credfin Ltd.", email: "ops@credfin.demo", phone: "9000000002", monthsAgo: 0 },
  { key: "hdfclife", name: "HDFC Life Insurance Ltd", email: "talent@hdfclife.demo", phone: "9000000003", monthsAgo: 3 },
  { key: "bajaj", name: "Bajaj Finserv Ltd", email: "hiring@bajaj.demo", phone: "9000000004", monthsAgo: 1 },
  { key: "kotak", name: "Kotak Securities Ltd", email: "hr@kotaksec.demo", phone: "9000000005", monthsAgo: 0 },
  { key: "muthoot", name: "Muthoot Finance Ltd", email: "jobs@muthoot.demo", phone: "9000000006", monthsAgo: 4 },
  { key: "aditya", name: "Aditya Birla Capital", email: "careers@abc.demo", phone: "9000000007", monthsAgo: 0 },
  { key: "iifl", name: "IIFL Finance", email: "hr@iifl.demo", phone: "9000000008", monthsAgo: 1 },
].map((c) => ({ ...c, _id: oid() }));
const co = Object.fromEntries(companies.map((c) => [c.key, c._id]));

// ── Job templates: role → sector / category / product / channel / salary ──
const ROLES = {
  rm: { designation: "Relationship Manager", sector: "NBFC Sector", category: "Housing Finance Company (HFC)", product: ["Home Loans"], channel: "Direct Sales", salary: 400000, level: "1-3 years" },
  bm: { designation: "Branch Manager", sector: "NBFC Sector", category: "Gold Loan NBFC", product: ["Gold Loans (Secured Loans)"], channel: "Direct Sales", salary: 900000, level: "Above 5 years" },
  sm: { designation: "Sales Manager", sector: "Insurance Sector", category: "Life Insurance", product: ["Term Plans", "ULIPs"], channel: "Agency Channel", salary: 600000, level: "3-5 years" },
  ed: { designation: "Equity Dealer", sector: "Capital Market", category: "Stock Market", product: ["Equity"], channel: "Sub Broker", salary: 450000, level: "1-3 years" },
  reg: { designation: "Regional Manager", sector: "Insurance Sector", category: "General Insurance", product: ["Health Insurance", "Motor Insurance"], channel: "Bancassurance", salary: 1500000, level: "Above 5 years" },
  am: { designation: "Area Manager", sector: "NBFC Sector", category: "Microfinance Institution (MFI)", product: ["Group Loans"], channel: "Direct Sales", salary: 700000, level: "3-5 years" },
  cm: { designation: "Credit Manager", sector: "NBFC Sector", category: "Asset Finance Company (AFC)", product: ["Car Finance"], channel: "DSA", salary: 800000, level: "3-5 years" },
  co: { designation: "Collection Officer", sector: "NBFC Sector", category: "Loan Company (LC)", product: ["Personal Loans"], channel: "Direct Sales", salary: 300000, level: "Fresher" },
};

// [role, company, locations] — posted THIS month (active jobs)
const thisMonthJobs = [
  ["rm", "credfin1", "Ahmedabad, Surat"], ["rm", "credfin1", "Pune"], ["rm", "credfin2", "Mumbai, Thane"],
  ["rm", "credfin2", "Ahmedabad"], ["rm", "bajaj", "Nagpur"], ["rm", "iifl", "Rajkot, Vadodara"],
  ["rm", "aditya", "Pune, Nashik"], ["rm", "bajaj", "Indore"],
  ["bm", "muthoot", "Ahmedabad"], ["bm", "muthoot", "Surat"], ["bm", "muthoot", "Nagpur, Akola"],
  ["bm", "iifl", "Jaipur"], ["bm", "bajaj", "Lucknow"], ["bm", "muthoot", "PAN India"],
  ["sm", "hdfclife", "Mumbai"], ["sm", "hdfclife", "Pune, Ahmedabad"], ["sm", "hdfclife", "Bangalore"],
  ["sm", "aditya", "Delhi"], ["sm", "hdfclife", "Chennai"],
  ["ed", "kotak", "Mumbai"], ["ed", "kotak", "Ahmedabad, Rajkot"], ["ed", "kotak", "Surat"], ["ed", "kotak", "Kolkata"],
  ["reg", "hdfclife", "Mumbai"], ["reg", "aditya", "Bangalore, Hyderabad"], ["reg", "bajaj", "Delhi"],
  ["am", "iifl", "Nagpur"], ["am", "muthoot", "Patna"], ["am", "credfin1", "Varanasi, Lucknow"],
  ["cm", "bajaj", "Ahmedabad"], ["cm", "credfin2", "Jaipur"],
  ["co", "iifl", "Surat"], ["co", "credfin1", "Ahmedabad"],
];
// Same role / city in different case — Hiring Pulse should group these together
const caseVariantJobs = [["rm-lower", "bajaj", "pune"]];

// [role, company, days before this month] — LAST month (not active any more; feed "vs last month")
const lastMonthJobs = [
  ["rm", "credfin1", 3], ["rm", "bajaj", 6], ["rm", "iifl", 9], ["rm", "aditya", 12], ["rm", "credfin1", 15], ["rm", "bajaj", 18],
  ["ed", "kotak", 4], ["ed", "kotak", 10], ["ed", "kotak", 20],
  ["sm", "hdfclife", 7], ["sm", "hdfclife", 14],
  ["reg", "hdfclife", 21],
  ["bm", "muthoot", 5], ["bm", "muthoot", 25],
];
// Older months, for the monthly hiring trend chart: [months back, count]
const olderMonths = [[2, 9], [3, 6], [4, 11], [5, 4], [6, 7]];

const buildJob = (roleKey, companyKey, location, date) => {
  const r = roleKey === "rm-lower" ? { ...ROLES.rm, designation: "relationship manager" } : ROLES[roleKey];
  return {
    _id: oid(),
    title: r.designation,
    designation: r.designation,
    description: `<p>Demo posting for ${r.designation}. Generated by seedHiringPulseDemo.mjs.</p>`,
    location,
    product: r.product,
    department: "Sales",
    level: r.level,
    noticeperiod: "30 days",
    salary: r.salary,
    sector: r.sector,
    jobcategory: r.category,
    jobchannel: r.channel,
    date,
    visible: true,
    companyId: co[companyKey],
    seedTag: SEED_TAG,
  };
};

const jobs = [];
const activeDates = thisMonthDates(thisMonthJobs.length + caseVariantJobs.length);
[...thisMonthJobs, ...caseVariantJobs].forEach(([role, company, location], i) => jobs.push(buildJob(role, company, location, activeDates[i])));
lastMonthJobs.forEach(([role, company, days]) => jobs.push(buildJob(role, company, "Mumbai", beforeThisMonth(days))));
olderMonths.forEach(([monthsBack, count]) => {
  const keys = Object.keys(ROLES);
  for (let i = 0; i < count; i++) {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - monthsBack, 3 + i * 3).getTime();
    jobs.push(buildJob(keys[i % keys.length], companies[i % companies.length].key, "Ahmedabad", d));
  }
});
const activeJobs = jobs.slice(0, thisMonthJobs.length + caseVariantJobs.length);

// ── Candidates who signed up (User) ──
const NOTICE = ["Immediate", "15 days", "1 month", "30 days", "2 months", "60 days", "Immediate", "3 months"];
const EXPERIENCE = ["3 years", "5 years 6 months", "Fresher", "6 months", "8 years", "2 years", "4 years", "10+ years"];
const users = Array.from({ length: 14 }, (_, i) => {
  const thisMonth = i < 9;
  const created = thisMonth ? now - ((i * 2 + 1) % daysThisMonth) * DAY : beforeThisMonth(3 + i * 2);
  return {
    _id: `seed_hp_user_${i + 1}`,
    name: `Demo Candidate ${i + 1}`,
    fullName: `Demo Candidate ${i + 1}`,
    email: `candidate${i + 1}@demo.test`,
    emailId: `candidate${i + 1}@demo.test`,
    mobileNo: `98000000${String(i + 1).padStart(2, "0")}`,
    image: "/default-avatar.png",
    resume: "",
    noticePeriod: NOTICE[i % NOTICE.length],
    totalExperience: EXPERIENCE[i % EXPERIENCE.length],
    createdAt: new Date(created),
    updatedAt: new Date(created),
    seedTag: SEED_TAG,
  };
});

// ── Resumes recruiters uploaded (Resume). The first 3 are the same people as
//    candidates 1-3 above (same email / phone), so they must count only once ──
const resumes = Array.from({ length: 12 }, (_, i) => {
  const shared = i < 3;
  const name = shared ? `Demo Candidate ${i + 1}` : `Uploaded Candidate ${i + 1}`;
  const created = new Date(i < 8 ? now - ((i * 3 + 2) % daysThisMonth) * DAY : beforeThisMonth(5 + i));
  return {
    companyId: companies[i % companies.length]._id,
    fileName: `seed-hp-resume-${i + 1}.pdf`,
    originalName: `${name.replace(/\s+/g, "_")}_Resume.pdf`,
    fileSize: 120000,
    fileType: "pdf",
    filePath: `uploads/resumes/seed-hp-resume-${i + 1}.pdf`,
    extractedText: "",
    rejected: false,
    accepted: false,
    assessmentData: {},
    parsedData: {
      name,
      email: shared ? `CANDIDATE${i + 1}@demo.test` : `uploaded${i + 1}@demo.test`, // different case on purpose
      phone: shared ? `+91 98000000${String(i + 1).padStart(2, "0")}` : `97000000${String(i + 1).padStart(2, "0")}`,
      skills: [],
      experience: "",
      education: "",
      summary: "",
    },
    candidateProfile: {
      personal: { gender: "", dob: "", city: "Ahmedabad", state: "Gujarat", maritalStatus: "", languages: "", preferredLocation: "" },
      professional: { noticePeriod: NOTICE[(i + 3) % NOTICE.length], totalExperience: EXPERIENCE[(i + 2) % EXPERIENCE.length] },
      skills: [],
      education: [],
      lastVerified: null,
    },
    uploadDate: created,
    status: "processed",
    metadata: { uploadBatch: SEED_TAG },
    createdAt: created,
    updatedAt: created,
    seedTag: SEED_TAG,
  };
});

// ── Applications: most this month (Application Intelligence), some last month ──
// Weighted so Relationship Manager and Sales Manager get the most applications
const APPLY_WEIGHT = { rm: 3, bm: 2, sm: 3, ed: 2, reg: 1, am: 1, cm: 1, co: 1 };
const applications = [];
const appDates = thisMonthDates(60);
let n = 0;
[...thisMonthJobs, ...caseVariantJobs].forEach(([role], jobIndex) => {
  const weight = APPLY_WEIGHT[role === "rm-lower" ? "rm" : role];
  for (let k = 0; k < weight; k++) {
    const job = activeJobs[jobIndex];
    applications.push({
      userId: users[n % users.length]._id,
      companyId: job.companyId,
      jobId: job._id,
      jobTitle: job.designation,
      status: ["pending", "Accepted", "Rejected"][n % 3],
      date: appDates[n % appDates.length],
      seedTag: SEED_TAG,
    });
    n++;
  }
});
jobs.slice(activeJobs.length, activeJobs.length + 8).forEach((job, i) => {
  applications.push({ userId: users[i]._id, companyId: job.companyId, jobId: job._id, jobTitle: job.designation, status: "pending", date: job.date + DAY, seedTag: SEED_TAG });
});

const companyDocs = companies.map((c) => {
  const created = c.monthsAgo === 0 ? new Date(now - 2 * DAY) : new Date(new Date().getFullYear(), new Date().getMonth() - c.monthsAgo, 10);
  return { _id: c._id, name: c.name, email: c.email, phone: c.phone, password: "", image: "", createdAt: created, updatedAt: created, seedTag: SEED_TAG };
});

// ── Run ──
const COLLECTIONS = { jobs, companies: companyDocs, jobapplications: applications, users, resumes };

const main = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set (run from the server folder)");
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const realJobs = await db.collection("jobs").countDocuments({ seedTag: { $ne: SEED_TAG } });
  if (realJobs > MAX_REAL_JOBS && !process.argv.includes("--force")) {
    throw new Error(`Database "${db.databaseName}" has ${realJobs} real jobs — this looks like production. Refusing to touch it.`);
  }

  // Always clear earlier demo data first, so running twice doesn't duplicate it
  for (const name of Object.keys(COLLECTIONS)) {
    const { deletedCount } = await db.collection(name).deleteMany({ seedTag: SEED_TAG });
    if (deletedCount) console.log(`Removed ${deletedCount} demo ${name}`);
  }
  if (process.argv.includes("--remove")) {
    console.log("Demo data removed.");
    return;
  }

  for (const [name, docs] of Object.entries(COLLECTIONS)) {
    await db.collection(name).insertMany(docs);
    console.log(`Added ${docs.length} demo ${name}`);
  }
  console.log(`\nDone (database "${db.databaseName}"). Open /hiring-pulse to see it.`);
  console.log("Remove it later with: node scripts/seedHiringPulseDemo.mjs --remove");
};

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
