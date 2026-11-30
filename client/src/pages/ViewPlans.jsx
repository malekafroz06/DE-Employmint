import React, { useContext, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Check, Sparkles, Crown, Building2 } from "lucide-react";
import { AppContext } from "../context/AppContext";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const RED = "#FF0000";
const NAVY = "#020330";

// Recruiter plans. Prices and features are sample content — edit them here.
// cta: "dashboard" goes to the recruiter dashboard (the page is recruiter-only);
//      "contact" goes to Contact Us, since online payments aren't set up yet.
const PLANS = [
  {
    key: "free",
    name: "Free",
    icon: Sparkles,
    tagline: "For recruiters trying DE employmint",
    price: "₹0",
    period: "/month",
    features: [
      "2 active job posts",
      "View and manage applications",
      "10 resume parses per month",
      "Basic Candidate Library search",
      "Share jobs on LinkedIn & WhatsApp",
    ],
    cta: { label: "Go to Dashboard", action: "dashboard" },
  },
  {
    key: "premium",
    name: "Premium",
    icon: Crown,
    tagline: "For teams hiring every month",
    price: "₹2,999",
    period: "/month",
    popular: true,
    features: [
      "Unlimited job posts",
      "Unlimited Resume Parse (incl. scanned PDFs)",
      "Full Candidate Library with all filters",
      "Candidate assessments & remarks",
      "Hiring Pulse market insights",
      "Team access for HR, consultancy & management",
      "Priority support",
    ],
    cta: { label: "Contact Sales", action: "contact" },
  },
  {
    key: "custom",
    name: "Custom",
    icon: Building2,
    tagline: "For enterprises and bulk hiring",
    price: "Let's talk",
    period: "",
    features: [
      "Everything in Premium",
      "Bulk hiring at enterprise volume",
      "Custom team roles and permissions",
      "Dedicated account manager",
      "Custom integrations and reports",
    ],
    cta: { label: "Contact Us", action: "contact" },
  },
];

// The recruiter login is restored from localStorage just after the first render,
// so check storage too — otherwise a refresh would bounce signed-in recruiters
const hasStoredRecruiterLogin = () => {
  try {
    return !!localStorage.getItem("companyToken");
  } catch {
    return false;
  }
};

const ViewPlans = () => {
  const navigate = useNavigate();
  const { companyToken, setShowRecruiterLogin } = useContext(AppContext);
  const isRecruiter = !!companyToken || hasStoredRecruiterLogin();

  // Plans are for signed-in recruiters only: send everyone else home with the recruiter login open
  useEffect(() => {
    if (!isRecruiter) {
      setShowRecruiterLogin(true);
      navigate("/", { replace: true });
    }
  }, [isRecruiter]);

  if (!isRecruiter) return null;

  // Plans aren't final yet: the full page shows only when running locally
  // (npm run dev); the live site shows "Coming Soon".
  if (!import.meta.env.DEV) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-4 py-16">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 sm:p-12 max-w-lg w-full text-center"
          >
            <div className="w-14 h-14 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ backgroundColor: "#FEE2E2" }}>
              <Sparkles size={26} style={{ color: RED }} />
            </div>
            <p className="text-xs font-extrabold uppercase tracking-wide mb-2" style={{ color: RED }}>
              Recruiter Plans
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold mb-3" style={{ color: NAVY }}>
              Coming Soon
            </h1>
            <p className="text-gray-500 text-sm sm:text-base mb-8">
              We're putting the finishing touches on our recruiter plans. Check back soon!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate("/dashboard/manage-job")}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-md hover:shadow-lg transition-all"
                style={{ backgroundColor: RED }}
              >
                Go to Dashboard
              </button>
              <button
                onClick={() => navigate("/contact")}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50 transition-all"
              >
                Contact Us
              </button>
            </div>
          </motion.div>
        </div>
        <Footer />
      </div>
    );
  }

  const handleCta = (action) => {
    if (action === "contact") navigate("/contact");
    else navigate("/dashboard/manage-job");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-center mb-12"
        >
          <p className="text-xs font-extrabold uppercase tracking-wide mb-2" style={{ color: RED }}>
            Recruiter Plans
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mb-3" style={{ color: NAVY }}>
            Choose the plan that fits your hiring
          </h1>
          <p className="text-gray-500 text-sm sm:text-base max-w-xl mx-auto">
            Start free and upgrade as your team grows. Every plan gives you access to BFSI talent on DE employmint.
          </p>
        </motion.div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan, i) => {
            const Icon = plan.icon;
            return (
              <motion.div
                key={plan.key}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className={`relative flex flex-col bg-white rounded-2xl p-6 sm:p-8 border ${
                  plan.popular ? "border-red-500 shadow-xl md:-translate-y-2" : "border-gray-200 shadow-sm"
                }`}
              >
                {plan.popular && (
                  <span
                    className="absolute -top-3 left-1/2 -translate-x-1/2 text-white text-xs font-bold px-3 py-1 rounded-full shadow"
                    style={{ backgroundColor: RED }}
                  >
                    Most Popular
                  </span>
                )}

                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: "#FEE2E2", color: RED }}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold" style={{ color: NAVY }}>{plan.name}</h2>
                    <p className="text-xs text-gray-500">{plan.tagline}</p>
                  </div>
                </div>

                <div className="mb-6">
                  <span className="text-4xl font-extrabold" style={{ color: NAVY }}>{plan.price}</span>
                  {plan.period && <span className="text-gray-500 text-sm ml-1">{plan.period}</span>}
                </div>

                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <Check className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "#16A34A" }} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <motion.button
                  onClick={() => handleCta(plan.cta.action)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`w-full py-3 rounded-xl font-semibold text-sm transition-colors ${
                    plan.popular ? "text-white shadow-lg" : "border-2 hover:bg-red-50"
                  }`}
                  style={plan.popular ? { backgroundColor: RED, boxShadow: "0 0 20px rgba(255, 0, 0, 0.25)" } : { borderColor: RED, color: RED }}
                >
                  {plan.cta.label}
                </motion.button>
              </motion.div>
            );
          })}
        </div>

        <p className="text-center text-xs text-gray-400 mt-10">
          Need help choosing? <button onClick={() => navigate("/contact")} className="underline hover:text-gray-600">Talk to our team</button>.
        </p>
      </div>

      <Footer />
    </div>
  );
};

export default ViewPlans;
