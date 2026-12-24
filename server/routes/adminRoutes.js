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

// Brute-force guard for the login: at most 10 failed attempts per IP in 15 minutes.
// (In-memory, so it resets when the server restarts — fine for a single server.)
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 10;
const loginFails = new Map(); // ip → { count, resetAt }

const clientIp = (req) =>
  String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.headers['x-real-ip'] ||
  req.socket?.remoteAddress ||
  'unknown';

const limitLoginAttempts = (req, res, next) => {
  const ip = clientIp(req);
  const now = Date.now();
  const entry = loginFails.get(ip);
  if (entry && entry.resetAt <= now) loginFails.delete(ip);
  const current = loginFails.get(ip);
  if (current && current.count >= LOGIN_MAX_FAILS) {
    const minutes = Math.ceil((current.resetAt - now) / 60000);
    return res.status(429).json({ success: false, message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` });
  }
  // Count the attempt as failed unless the login succeeds
  res.on('finish', () => {
    if (res.statusCode === 200) { loginFails.delete(ip); return; }
    if (res.statusCode !== 401) return;
    const e = loginFails.get(ip) || { count: 0, resetAt: Date.now() + LOGIN_WINDOW_MS };
    e.count++;
    loginFails.set(ip, e);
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
