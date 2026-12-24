import express from 'express';
import adminAuthMiddleware from '../middleware/adminAuthMiddleware.js';
import {
  loginAdmin,
  getAdminProfile,
  getStats,
  getUsers,
  deleteUser,
  getCompanies,
  deleteCompany,
  getJobs,
  getJobById,
  updateJobByAdmin,
  deleteJob,
  toggleJobVisibility,
  getApplications,
  deleteApplication,
  getInquiries,
  replyToInquiry,
  deleteInquiry,
} from '../controller/adminController.js';
import { getCvs } from '../controller/adminCvController.js';

const router = express.Router();

// Brute-force guard for the login: at most 10 failed attempts in 15 minutes per IP,
// and per email address (the IP comes from proxy headers, which a client may fake;
// the per-email limit still stops password guessing on one account).
// In-memory, so it resets when the server restarts — fine for a single server.
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 10;
const loginFails = new Map(); // "ip:…" / "email:…" → { count, resetAt }

const clientIp = (req) =>
  req.headers['x-real-ip'] ||
  String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() ||
  req.socket?.remoteAddress ||
  'unknown';

const limitLoginAttempts = (req, res, next) => {
  const now = Date.now();
  const keys = [`ip:${clientIp(req)}`];
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (email) keys.push(`email:${email}`);

  for (const key of keys) {
    const e = loginFails.get(key);
    if (e && e.resetAt <= now) loginFails.delete(key);
    else if (e && e.count >= LOGIN_MAX_FAILS) {
      const minutes = Math.ceil((e.resetAt - now) / 60000);
      return res.status(429).json({ success: false, message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` });
    }
  }
  // Count the attempt as failed unless the login succeeds
  res.on('finish', () => {
    if (res.statusCode === 200) { keys.forEach((k) => loginFails.delete(k)); return; }
    if (res.statusCode !== 401) return;
    keys.forEach((k) => {
      const e = loginFails.get(k) || { count: 0, resetAt: Date.now() + LOGIN_WINDOW_MS };
      e.count++;
      loginFails.set(k, e);
    });
  });
  next();
};

// Public
router.post('/login', limitLoginAttempts, loginAdmin);

// Protected — all routes below require admin token
router.use(adminAuthMiddleware);

router.get('/profile', getAdminProfile);
router.get('/stats', getStats);

// Users
router.get('/users', getUsers);
router.delete('/users/:id', deleteUser);

// Companies
router.get('/companies', getCompanies);
router.delete('/companies/:id', deleteCompany);

// Jobs (shown as "Posts" in the admin panel)
router.get('/jobs', getJobs);
router.get('/jobs/:id', getJobById);
router.put('/jobs/:id', updateJobByAdmin);
router.delete('/jobs/:id', deleteJob);
router.patch('/jobs/:id/visibility', toggleJobVisibility);

// CVs — every resume in the database (recruiter uploads + candidates' own)
router.get('/cvs', getCvs);

// Applications
router.get('/applications', getApplications);
router.delete('/applications/:id', deleteApplication);

// Inquiries
router.get('/inquiries', getInquiries);
router.post('/inquiries/:id/reply', replyToInquiry);
router.delete('/inquiries/:id', deleteInquiry);

export default router;
