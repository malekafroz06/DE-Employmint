import User from "../models/User.js";
import Resume from "../models/Resume.js";

// Every candidate on the portal, one entry per real person: portal sign-ups
// (User) plus resumes any recruiter uploaded through Resume Parsing (Resume).
// The same person can sign up and also have their resume uploaded by one or
// more recruiters, so records are matched by email, then by mobile number.
// Sign-ups come first so a candidate's own profile wins over parsed resume
// details; empty fields are filled from later records. `firstSeen` is when
// they first appeared anywhere.
//
// Hiring Pulse and Post Job's "Candidate Pool Insights" both count from this,
// so their totals always match.

const splitList = (value) =>
  String(value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const loadRecords = async () => {
  const [userDocs, resumeDocs] = await Promise.all([
    User.find({}, {
      email: 1, emailId: 1, mobileNo: 1, createdAt: 1,
      currentDesignation: 1, sector: 1, category: 1, jobCategory: 1, selectedProducts: 1,
      jobChangeStatus: 1, noticePeriod: 1, totalExperience: 1, currentCTC: 1, expectedCTC: 1,
    }).lean(),
    Resume.find({}, {
      "parsedData.email": 1,
      "parsedData.phone": 1,
      category: 1,
      "candidateProfile.professional": 1,
      createdAt: 1,
      uploadDate: 1,
    }).lean(),
  ]);

  return [
    ...userDocs.map((u) => ({
      email: u.emailId || u.email,
      phone: u.mobileNo,
      at: u.createdAt,
      designation: u.currentDesignation,
      categories: [u.sector, u.category, u.jobCategory],
      products: splitList(u.selectedProducts),
      jobChangeStatus: u.jobChangeStatus,
      noticePeriod: u.noticePeriod,
      totalExperience: u.totalExperience,
      currentCTC: u.currentCTC,
      expectedCTC: u.expectedCTC,
    })),
    ...resumeDocs.map((r) => {
      const p = r.candidateProfile?.professional || {};
      return {
        email: r.parsedData?.email,
        phone: r.parsedData?.phone,
        at: r.createdAt || r.uploadDate,
        designation: p.currentDesignation,
        categories: [p.sector, p.category, r.category],
        products: splitList(p.product),
        jobChangeStatus: p.jobChangeStatus,
        noticePeriod: p.noticePeriod,
        totalExperience: p.totalExperience,
        currentCTC: p.currentCTC,
        expectedCTC: p.expectedCTC,
      };
    }),
  ];
};

const SINGLE_FIELDS = ["designation", "jobChangeStatus", "noticePeriod", "totalExperience", "currentCTC", "expectedCTC"];

export const loadCandidatePool = async () => {
  const records = await loadRecords();

  const people = [];
  const byEmail = new Map();
  const byPhone = new Map();
  records.forEach((rec) => {
    const email = String(rec.email || "").trim().toLowerCase();
    // Placeholder addresses created for sign-ups without an email aren't real identities
    const emailKey = email && !/@(clerk\.user|placeholder\.internal)$/.test(email) ? email : "";
    const digits = String(rec.phone || "").replace(/\D/g, "");
    const phoneKey = digits.length >= 10 ? digits.slice(-10) : "";
    const at = rec.at ? new Date(rec.at).getTime() : 0;

    let person = (emailKey && byEmail.get(emailKey)) || (phoneKey && byPhone.get(phoneKey));
    if (!person) {
      person = { firstSeen: at, categories: [], products: [] };
      SINGLE_FIELDS.forEach((f) => { person[f] = ""; });
      people.push(person);
    }
    if (at && (!person.firstSeen || at < person.firstSeen)) person.firstSeen = at;
    SINGLE_FIELDS.forEach((f) => {
      if (!person[f] && rec[f]) person[f] = String(rec[f]);
    });
    rec.categories.forEach((c) => {
      const v = String(c || "").trim();
      if (v && v !== "Not specified" && !person.categories.includes(v)) person.categories.push(v);
    });
    rec.products.forEach((v) => {
      if (!person.products.includes(v)) person.products.push(v);
    });
    if (emailKey) byEmail.set(emailKey, person);
    if (phoneKey) byPhone.set(phoneKey, person);
  });
  return people;
};
