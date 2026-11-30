import express from "express";
import ContactInquiry from "../models/ContactInquiry.js";
import { sendContactConfirmationEmail, sendContactNotificationEmail } from "../services/emailService.js";

const router = express.Router();

// POST /api/contact — submit a new inquiry (public)
router.post("/", async (req, res) => {
  try {
    const { fullName, workEmail, phoneNumber, company, additionalInfo } = req.body;

    if (!fullName || !workEmail || !phoneNumber || !company) {
      return res.status(400).json({ success: false, message: "All required fields must be filled." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(workEmail).trim())) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address." });
    }

    // Saved first: the admin panel lists every inquiry, even if an email fails
    const inquiry = await ContactInquiry.create({
      fullName,
      workEmail,
      phoneNumber,
      company,
      additionalInfo: additionalInfo || "",
    });

    // Confirmation to the sender, plus an alert to the team if CONTACT_NOTIFY_EMAIL is set.
    // A failed email is logged but never fails the submission.
    const [confirmation] = await Promise.allSettled([
      sendContactConfirmationEmail(inquiry),
      sendContactNotificationEmail(inquiry),
    ]).then((results) => {
      results.forEach((r, i) => {
        if (r.status === "rejected") {
          console.error(`Contact ${i === 0 ? "confirmation" : "notification"} email failed:`, r.reason?.response?.text || r.reason?.message || r.reason);
        }
      });
      return results;
    });

    res.status(201).json({
      success: true,
      message: "Inquiry submitted successfully.",
      emailSent: confirmation.status === "fulfilled",
      inquiry,
    });
  } catch (error) {
    console.error("Contact inquiry error:", error);
    res.status(500).json({ success: false, message: "Server error. Please try again." });
  }
});

export default router;
