import Admin from '../models/Admin.js';
import User from '../models/User.js';
import Company from '../models/Company.js';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import SubUser from '../models/SubUser.js';
import ContactInquiry from '../models/ContactInquiry.js';
import EmployerProfile from '../models/EmployerProfile.js';
import bcrypt from 'bcryptjs';
import { parseJobRequirements } from '../utils/jobRequirements.js';
import jwt from 'jsonwebtoken';
import SibApiV3Sdk from '@getbrevo/brevo';

const apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();
apiInstance.setApiKey(
  SibApiV3Sdk.TransactionalEmailsApiApiKeys.apiKey,
  process.env.BREVO_API_KEY
);

// ─── Auth ────────────────────────────────────────────────────────────────────

export const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase().trim() });
    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: admin._id, isAdmin: true },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      token,
      admin: { id: admin._id, name: admin.name, email: admin.email },
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getAdminProfile = async (req, res) => {
  res.json({ success: true, admin: req.admin });
};

// ─── Dashboard Stats ─────────────────────────────────────────────────────────

export const getStats = async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      totalUsers,
      totalCompanies,
      totalJobs,
      totalApplications,
      totalSubUsers,
      recentUsers,
      recentCompanies,
      recentJobs,
      applicationsByStatus,
      jobsByCategory,
    ] = await Promise.all([
      User.countDocuments(),
      Company.countDocuments(),
      Job.countDocuments(),
      JobApplication.countDocuments(),
      SubUser.countDocuments(),
      User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      Company.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
      Job.countDocuments({ date: { $gte: thirtyDaysAgo.getTime() } }),
      JobApplication.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Job.aggregate([
        { $group: { _id: '$jobcategory', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalCompanies,
        totalJobs,
        totalApplications,
        totalSubUsers,
        recentUsers,
        recentCompanies,
        recentJobs,
        applicationsByStatus,
        jobsByCategory,
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Users ───────────────────────────────────────────────────────────────────

export const getUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name email resume createdAt');

    res.json({
      success: true,
      users,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    await JobApplication.deleteMany({ userId: req.params.id });
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Companies ───────────────────────────────────────────────────────────────

// Case-insensitive "contains" match for user-typed search text.
const searchPattern = (text) => ({ $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });

// Ids of companies whose employer profile matches: contact person,
// designation or location.
const companyIdsByProfile = (pattern) =>
  EmployerProfile.find({
    $or: [
      { contactPersonName: pattern },
      { contactPersonDesignation: pattern },
      { location: pattern },
    ],
  }).distinct('companyId');

// companyId -> { contactPersonName, contactPersonDesignation, location }
const loadEmployerContacts = async (companyIds) => {
  const profiles = await EmployerProfile.find({ companyId: { $in: companyIds } })
    .select('companyId contactPersonName contactPersonDesignation location')
    .lean();
  return new Map(profiles.map((p) => [String(p.companyId), {
    contactPersonName: p.contactPersonName || '',
    contactPersonDesignation: p.contactPersonDesignation || '',
    location: p.location || '',
  }]));
};

const EMPTY_CONTACT = { contactPersonName: '', contactPersonDesignation: '', location: '' };

export const getCompanies = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    let query = {};
    if (search) {
      const pattern = searchPattern(search);
      query = {
        $or: [
          { name: pattern },
          { email: pattern },
          { _id: { $in: await companyIdsByProfile(pattern) } },
        ],
      };
    }

    const total = await Company.countDocuments(query);
    const companyDocs = await Company.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name email phone image createdAt lastLoginAt')
      .lean();

    const companyIds = companyDocs.map((c) => c._id);
    const countBy = (Model) =>
      Model.aggregate([
        { $match: { companyId: { $in: companyIds } } },
        { $group: { _id: '$companyId', count: { $sum: 1 } } },
      ]).then((rows) => new Map(rows.map((r) => [String(r._id), r.count])));

    const [contacts, jobCounts, applicationCounts] = await Promise.all([
      loadEmployerContacts(companyIds),
      countBy(Job),
      countBy(JobApplication),
    ]);
    const companies = companyDocs.map((c) => {
      const id = String(c._id);
      return {
        ...c,
        ...(contacts.get(id) || EMPTY_CONTACT),
        jobCount: jobCounts.get(id) || 0,
        applicationCount: applicationCounts.get(id) || 0,
        lastLoginAt: c.lastLoginAt || null,
      };
    });

    res.json({
      success: true,
      companies,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (error) {
    console.error('Get companies error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteCompany = async (req, res) => {
  try {
    const company = await Company.findByIdAndDelete(req.params.id);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }
    await Job.deleteMany({ companyId: req.params.id });
    await JobApplication.deleteMany({ companyId: req.params.id });
    await SubUser.deleteMany({ parentCompanyId: req.params.id });
    res.json({ success: true, message: 'Company deleted successfully' });
  } catch (error) {
    console.error('Delete company error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Jobs ────────────────────────────────────────────────────────────────────

export const getJobs = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    let query = {};
    if (search) {
      // Match the job title, or the employer: company name, contact person,
      // designation or location.
      const pattern = searchPattern(search);
      const [byName, byProfile] = await Promise.all([
        Company.find({ name: pattern }).distinct('_id'),
        companyIdsByProfile(pattern),
      ]);
      query = {
        $or: [
          { title: pattern },
          { companyId: { $in: [...byName, ...byProfile] } },
        ],
      };
    }

    const total = await Job.countDocuments(query);
    const jobDocs = await Job.find(query)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('companyId', 'name image')
      .select('title designation location level salary visible date companyId jobcategory sector')
      .lean();

    const contacts = await loadEmployerContacts(
      jobDocs.map((j) => j.companyId?._id).filter(Boolean)
    );
    const jobs = jobDocs.map((j) => (j.companyId
      ? { ...j, companyId: { ...j.companyId, ...(contacts.get(String(j.companyId._id)) || EMPTY_CONTACT) } }
      : j));

    res.json({
      success: true,
      jobs,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (error) {
    console.error('Get jobs error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteJob = async (req, res) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    await JobApplication.deleteMany({ jobId: req.params.id });
    res.json({ success: true, message: 'Job deleted successfully' });
  } catch (error) {
    console.error('Delete job error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Full job post for the admin edit form
export const getJobById = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('companyId', 'name image email');
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    res.json({ success: true, job });
  } catch (error) {
    console.error('Get job error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Super admin can edit any company's job post (same fields recruiters can edit)
export const updateJobByAdmin = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    const {
      title, designation, description, location, salary, level, sector,
      jobcategory, jobchannel, noticeperiod, product, department, visible,
    } = req.body;

    const str = (v) => (typeof v === 'string' ? v.trim() : '');

    if (title !== undefined) {
      if (!str(title)) return res.status(400).json({ success: false, message: 'Job title is required' });
      job.title = str(title);
    }
    if (description !== undefined) {
      const plain = String(description).replace(/<[^>]*>/g, '').trim();
      if (!plain) return res.status(400).json({ success: false, message: 'Job description is required' });
      job.description = description;
    }
    if (location !== undefined) {
      if (!str(location)) return res.status(400).json({ success: false, message: 'Location is required' });
      job.location = str(location);
    }
    if (salary !== undefined) {
      const num = Number(salary);
      if (!(num > 0)) return res.status(400).json({ success: false, message: 'Please enter a valid salary' });
      job.salary = num;
    }
    if (level !== undefined) {
      if (!str(level)) return res.status(400).json({ success: false, message: 'Experience level is required' });
      job.level = str(level);
    }
    if (designation !== undefined) job.designation = str(designation);
    if (sector !== undefined) job.sector = str(sector);
    if (department !== undefined) job.department = str(department);
    if (jobcategory !== undefined) job.jobcategory = str(jobcategory) || 'Not specified';
    if (jobchannel !== undefined) job.jobchannel = str(jobchannel) || 'Not specified';
    if (noticeperiod !== undefined) job.noticeperiod = str(noticeperiod) || 'Not specified';
    if (product !== undefined) {
      job.product = (Array.isArray(product) ? product : String(product).split(','))
        .map((p) => String(p).trim())
        .filter(Boolean);
    }
    if (visible !== undefined) job.visible = Boolean(visible);
    if (['ageMin', 'ageMax', 'gender'].some((k) => req.body[k] !== undefined)) {
      const r = parseJobRequirements({
        ageMin: req.body.ageMin !== undefined ? req.body.ageMin : job.ageMin,
        ageMax: req.body.ageMax !== undefined ? req.body.ageMax : job.ageMax,
        gender: req.body.gender !== undefined ? req.body.gender : job.gender,
      });
      if (r.error) return res.status(400).json({ success: false, message: r.error });
      job.ageMin = r.ageMin;
      job.ageMax = r.ageMax;
      job.gender = r.gender;
    }

    const saved = await job.save();
    await saved.populate('companyId', 'name image email');
    res.json({ success: true, message: 'Post updated successfully', job: saved });
  } catch (error) {
    console.error('Admin update job error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const toggleJobVisibility = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }
    job.visible = !job.visible;
    await job.save();
    res.json({ success: true, message: `Job ${job.visible ? 'shown' : 'hidden'}`, visible: job.visible });
  } catch (error) {
    console.error('Toggle job visibility error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Applications ─────────────────────────────────────────────────────────────

export const getApplications = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status || '';

    const query = status ? { status } : {};

    const total = await JobApplication.countDocuments(query);
    const applicationDocs = await JobApplication.find(query)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('companyId', 'name image')
      .populate('jobId', 'title location level')
      .populate('userId', 'name email image')
      .lean();

    // Send the candidate's name instead of their raw account id.
    const applications = applicationDocs.map(({ userId, ...a }) => ({
      ...a,
      candidate: userId && typeof userId === 'object'
        ? { name: userId.name || '', email: userId.email || '', image: userId.image || '' }
        : null,
    }));

    res.json({
      success: true,
      applications,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteApplication = async (req, res) => {
  try {
    const app = await JobApplication.findByIdAndDelete(req.params.id);
    if (!app) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    res.json({ success: true, message: 'Application deleted successfully' });
  } catch (error) {
    console.error('Delete application error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Contact Inquiries ────────────────────────────────────────────────────────

export const getInquiries = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const status = req.query.status || '';

    const query = status ? { status } : {};

    const total = await ContactInquiry.countDocuments(query);
    const inquiries = await ContactInquiry.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      success: true,
      inquiries,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    });
  } catch (error) {
    console.error('Get inquiries error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const replyToInquiry = async (req, res) => {
  try {
    const { replyMessage } = req.body;
    if (!replyMessage || !replyMessage.trim()) {
      return res.status(400).json({ success: false, message: 'Reply message is required' });
    }

    const inquiry = await ContactInquiry.findById(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ success: false, message: 'Inquiry not found' });
    }

    // Send reply email via Brevo
    const sendSmtpEmail = new SibApiV3Sdk.SendSmtpEmail();
    sendSmtpEmail.subject = 'Re: Your Inquiry to DE employmint';
    sendSmtpEmail.to = [{ email: inquiry.workEmail, name: inquiry.fullName }];
    // Must be a sender verified in Brevo
    sendSmtpEmail.sender = { name: 'DE employmint', email: process.env.SENDER_EMAIL || process.env.EMAIL_FROM };
    sendSmtpEmail.htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #FF0000, #CC0000); padding: 24px; border-radius: 8px 8px 0 0; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">DE employmint</h1>
        </div>
        <div style="background: #f9f9f9; padding: 32px; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb;">
          <p style="color: #374151; font-size: 16px; margin-top: 0;">Dear <strong>${inquiry.fullName}</strong>,</p>
          <p style="color: #374151; font-size: 15px;">Thank you for reaching out to us. Here is our response to your inquiry:</p>
          <div style="background: white; border-left: 4px solid #FF0000; padding: 16px 20px; border-radius: 4px; margin: 20px 0;">
            <p style="color: #1f2937; font-size: 15px; margin: 0; white-space: pre-line;">${replyMessage}</p>
          </div>
          <p style="color: #6b7280; font-size: 14px; margin-bottom: 0;">
            If you have any further questions, feel free to reach out to us.<br/>
            <strong>DE employmint Team</strong>
          </p>
        </div>
      </div>
    `;

    await apiInstance.sendTransacEmail(sendSmtpEmail);

    // Update inquiry status
    inquiry.reply = replyMessage;
    inquiry.status = 'replied';
    inquiry.repliedAt = new Date();
    await inquiry.save();

    res.json({ success: true, message: 'Reply sent successfully', inquiry });
  } catch (error) {
    console.error('Reply inquiry error:', error);
    res.status(500).json({ success: false, message: 'Failed to send reply' });
  }
};

export const deleteInquiry = async (req, res) => {
  try {
    const inquiry = await ContactInquiry.findByIdAndDelete(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ success: false, message: 'Inquiry not found' });
    }
    res.json({ success: true, message: 'Inquiry deleted successfully' });
  } catch (error) {
    console.error('Delete inquiry error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
