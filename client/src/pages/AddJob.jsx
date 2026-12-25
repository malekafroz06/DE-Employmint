import Quill from "quill";
import React, { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import { AppContext } from "../context/AppContext";
import { toast } from "react-toastify";
import { motion } from "framer-motion";

// "Mumbai, Pune\nDelhi; pune" → ["Mumbai", "Pune", "Delhi"]: split on commas,
// semicolons, line breaks, tabs and "|"; drop blanks and repeats (any case)
const parseLocations = (text) => {
  const seen = new Set();
  return String(text || "")
    .split(/[,;|\r\n\t]+/)
    .map((l) => l.trim().replace(/\s+/g, " "))
    .filter((l) => {
      const key = l.toLowerCase();
      if (!l || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

// Job Channel Options
const JobChannels = [
  "Agency Channel", "Bancassurance", "Direct Sales", "Digital/Online Sales",
  "Broker Channel", "Corporate / Group Channel", "POSP (Point of Sales Person)",
  "Worksite Marketing", "Alternate Channels", "Franchisee/Entrepreneurial",
  "Sub Broker", "IAF", "DSA", "Other"
];

// Sector → Categories (same grouping as the Job Categories page / Edit Candidate)
const SectorCategories = {
  "Capital Market": [
    "Stock Market", "Asset Management", "Portfolio Management",
    "Wealth Management", "Alternative Investment Fund", "Investment Banking",
  ],
  "NBFC Sector": [
    "Asset Finance Company (AFC)", "Loan Company (LC)", "Microfinance Institution (MFI)",
    "Housing Finance Company (HFC)", "Gold Loan NBFC", "Retail NBFC (Consumer Finance)",
  ],
  "Insurance Sector": ["Life Insurance", "General Insurance"],
  "Prop Trading": ["Fundamental Analysis", "Technical Analysis", "Quant Analysis", "Algo Trading"],
};
const JobSectors = Object.keys(SectorCategories);
// The "type your own" choice in the Sector / Category / Channel dropdowns.
// Its value stays "Other" (that's what the rest of the form checks); it is shown as "Add".
const OTHER = "Other";
const optionLabel = (v) => (v === OTHER ? "Add" : v);

// Optional candidate requirements
const GENDER_OPTIONS = ["Any", "Male", "Female"];
const AGE_LIMITS = { min: 18, max: 70 };
const formatAgeRange = (min, max) =>
  min && max ? `${min}–${max} yrs` : min ? `${min}+ yrs` : max ? `Up to ${max} yrs` : "";
// Preset categories for a sector — none for "Other" (category and product are typed in)
const categoriesFor = (sector) => SectorCategories[sector] || [];
const DEFAULT_SECTOR = JobSectors[0];
const DEFAULT_CATEGORY = SectorCategories[DEFAULT_SECTOR][0];

// Products per Category
const CategoryProducts = {
  // ── Capital Market ──────────────────────────────────────────────
  "Stock Market": [
    "Equity", "Commodity", "Currency", "PMS", "AIF", "Insurance", "Bond", "MF"
  ],
  "Asset Management": [
    "Mutual Fund", "SIP", "ETF"
  ],
  "Portfolio Management": [
    "Discretionary Portfolio Management",
    "Non-Discretionary Portfolio Management"
  ],
  "Wealth Management": [
    "Wealth Planning", "Investment Advisory"
  ],
  "Alternative Investment Fund": [
    "Private Equity", "Venture Capital", "Hedge Funds"
  ],
  "Investment Banking": [
    "IPO Advisory", "M&A", "Capital Raising", "Debt Syndication"
  ],

  // ── NBFC Sector ─────────────────────────────────────────────────
  "Asset Finance Company (AFC)": [
    "Commercial Vehicle Loans",
    "Construction Equipment Loans",
    "Tractor Loan",
    "Used Commercial Vehicle Loan",
    "Car Finance",
    "Useed Car Finance",
    "Passenger Vehicle Finance",
    "Machinery Finance",
    "Equipment Finance"
  ],
  "Loan Company (LC)": [
    "Personal Loans", "Business Loans", "MSME Loans"
  ],
  "Microfinance Institution (MFI)": [
    "Group Loans", "Small Ticket Loans", "Micro Loans",
    "Women Group Lending", "Rural Credit"
  ],
  "Housing Finance Company (HFC)": [
    "Home Loans",
    "Loan Against Property (LAP)",
    "Affordable Housing Loans"
  ],
  "Gold Loan NBFC": [
    "Gold Loans (Secured Loans)"
  ],
  "Retail NBFC (Consumer Finance)": [
    "Consumer Durable Loans"
  ],

  // ── Insurance Sector ─────────────────────────────────────────────
  "Life Insurance": [
    "Term Plans", "Endowment Plan", "ULIPs"
  ],
  "General Insurance": [
    "Motor Insurance", "Health Insurance", "Travel Insurance",
    "Property Insurance", "Fire Insurance", "Marine Insurance",
    "Burglary Insurance"
  ],

  // ── Prop Trading ─────────────────────────────────────────────────
  "Fundamental Analysis": [
    "Buy Side", "Sell Side"
  ],
  "Technical Analysis": [
    "Derivative", "Non Derivative"
  ],
  "Quant Analysis": [
    "Quant Modeling"
  ],
  "Algo Trading": [
    "Algorithmic Trading Strategies"
  ],

  // ── Fallback ──────────────────────────────────────────────────────
  "Other": []
};

const AddJob = () => {
  const [designation, setDesignation] = useState("");
  // --- Multi-location state: one text box, the list is parsed from it ---
  const [locationText, setLocationText] = useState("");
  const locations = parseLocations(locationText);

  const [level, setLevel] = useState("Fresher");
  const [jobchannel, setJobChannel] = useState("Agency Channel");
  const [jobsector, setJobSector] = useState(DEFAULT_SECTOR);
  const [otherSector, setOtherSector] = useState("");
  const [jobcategory, setJobCategory] = useState(DEFAULT_CATEGORY);
  const [selectedProducts, setSelectedProducts] = useState(
    [CategoryProducts[DEFAULT_CATEGORY][0]]
  );

  const [noticeperiod, setNoticeperiod] = useState("Immediate Joiner");
  const [department, setDepartment] = useState("");
  const [salary, setSalary] = useState("");
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [gender, setGender] = useState("Any");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formStep, setFormStep] = useState(1);

  // Track whether the recruiter has actually chosen a category / product, so the
  // pre-selected defaults don't silently narrow the candidate-pool insights.
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [productTouched, setProductTouched] = useState(false);

  const [showOtherChannel, setShowOtherChannel] = useState(false);
  const [otherChannel, setOtherChannel] = useState("");
  const [showOtherCategory, setShowOtherCategory] = useState(false);
  const [otherCategory, setOtherCategory] = useState("");

  const editorRef = useRef(null);
  const quillRef = useRef(null);

  const { backendUrl, companyToken } = useContext(AppContext);

  // ── Edit mode: /dashboard/edit-job/:id loads the job into this same form ──
  const { id: editJobId } = useParams();
  const isEditMode = !!editJobId;
  const navigate = useNavigate();
  const [isLoadingJob, setIsLoadingJob] = useState(isEditMode);

  useEffect(() => {
    if (!isEditMode || !companyToken) return;
    const loadJob = async () => {
      try {
        const { data } = await axios.get(`${backendUrl}/api/company/job/${editJobId}`, {
          headers: { token: companyToken },
        });
        if (!data.success) {
          toast.error(data.message || "Job not found");
          navigate("/dashboard/manage-job");
          return;
        }
        const job = data.data;

        setDesignation(job.designation || job.title || "");
        setSalary(job.salary ? String(job.salary) : "");
        setLocationText(parseLocations(job.location).join(", "));
        setLevel(job.level || "Fresher");
        setNoticeperiod(job.noticeperiod && job.noticeperiod !== "Not specified" ? job.noticeperiod : "Immediate Joiner");
        setDepartment(job.department || "");
        setAgeMin(job.ageMin ? String(job.ageMin) : "");
        setAgeMax(job.ageMax ? String(job.ageMax) : "");
        setGender(GENDER_OPTIONS.includes(job.gender) ? job.gender : "Any");

        // Sector: saved one, else the sector that contains the saved category,
        // else a typed-in sector ("Other"), else the default
        const savedSector = (job.sector || "").trim();
        const sectorOfCategory = JobSectors.find((s) => SectorCategories[s].includes(job.jobcategory));
        let sector;
        if (SectorCategories[savedSector]) sector = savedSector;
        else if (sectorOfCategory) sector = sectorOfCategory;
        else if (savedSector && savedSector !== "Not specified") sector = "Other";
        else sector = DEFAULT_SECTOR;
        setJobSector(sector);
        setOtherSector(sector === "Other" ? savedSector : "");

        if (categoriesFor(sector).includes(job.jobcategory)) {
          setJobCategory(job.jobcategory);
          setShowOtherCategory(false);
          setOtherCategory("");
        } else {
          setJobCategory("Other");
          setShowOtherCategory(true);
          setOtherCategory(job.jobcategory && job.jobcategory !== "Not specified" ? job.jobcategory : "");
        }

        const products = Array.isArray(job.product) && job.product.length > 0
          ? job.product
          : (job.designation || "").split(",").map((p) => p.trim()).filter(Boolean);
        setSelectedProducts(products);

        if (JobChannels.includes(job.jobchannel)) {
          setJobChannel(job.jobchannel);
          setShowOtherChannel(false);
          setOtherChannel("");
        } else {
          setJobChannel("Other");
          setShowOtherChannel(true);
          setOtherChannel(job.jobchannel && job.jobchannel !== "Not specified" ? job.jobchannel : "");
        }

        setCategoryTouched(true);
        setProductTouched(true);

        if (quillRef.current) quillRef.current.root.innerHTML = job.description || "";
      } catch (error) {
        toast.error(error.response?.data?.message || error.message || "Failed to load job");
        navigate("/dashboard/manage-job");
      } finally {
        setIsLoadingJob(false);
      }
    };
    loadJob();
  }, [editJobId, companyToken, backendUrl]);

  // ── Live candidate-pool insights (dynamic counts under Basic Info) ─────────
  const [insights, setInsights] = useState({
    availableCandidates: 0,
    strongMatches: 0,
    activelyLooking: 0,
    noticePeriodUnder30: 0,
    expectedCtcWithinBudget: 0,
  });
  const [insightsLoading, setInsightsLoading] = useState(false);

  useEffect(() => {
    if (!companyToken) return;
    const controller = new AbortController();
    const finalCategory = categoryTouched
      ? (jobcategory === "Other" ? otherCategory.trim() : jobcategory)
      : "";
    const finalProduct = productTouched ? (selectedProducts[0] || "") : "";
    const timer = setTimeout(async () => {
      try {
        setInsightsLoading(true);
        const { data } = await axios.get(`${backendUrl}/api/company/candidate-insights`, {
          headers: { token: companyToken },
          params: {
            designation: designation.trim(),
            category: finalCategory,
            product: finalProduct,
            salary: Number(salary) > 0 ? Number(salary) : "",
          },
          signal: controller.signal,
        });
        if (data.success) setInsights(data.data);
      } catch (err) {
        if (!axios.isCancel(err)) console.error("Failed to load candidate insights", err);
      } finally {
        setInsightsLoading(false);
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [designation, jobcategory, otherCategory, selectedProducts, salary, categoryTouched, productTouched, companyToken, backendUrl]);

  // ── Location helpers ──────────────────────────────────────────────────────
  // A single-line box drops line breaks from pasted text, so turn pasted
  // lists (Excel column, WhatsApp, one city per line) into "A, B, C"
  const handleLocationPaste = (e) => {
    const pasted = e.clipboardData.getData("text");
    if (!/[\r\n\t]/.test(pasted)) return; // plain text: let the browser paste it
    e.preventDefault();
    const insert = parseLocations(pasted).join(", ");
    const { selectionStart, selectionEnd, value } = e.target;
    const before = value.slice(0, selectionStart).replace(/[\s,;]*$/, "");
    const after = value.slice(selectionEnd).replace(/^[\s,;]*/, "");
    setLocationText([before, insert, after].filter(Boolean).join(", "));
  };

  // Tidy the text to "A, B, C" when leaving the box
  const handleLocationBlur = () => setLocationText(locations.join(", "));

  // ── Product (checkbox) helpers ────────────────────────────────────────────
  const handleProductToggle = (p) => {
    setProductTouched(true);
    setSelectedProducts((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  // ── Products the recruiter types in ("+ Add" next to the product chips) ───
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProduct, setNewProduct] = useState("");
  const presetProducts = CategoryProducts[jobcategory] || [];
  // Selected products that aren't presets of this category (added by hand, or saved earlier)
  const customProducts = selectedProducts.filter((p) => p && !presetProducts.includes(p));
  // With no presets to pick from, the add box is always open
  const isAddingProduct = showAddProduct || presetProducts.length === 0;

  const addProduct = () => {
    const name = newProduct.trim().replace(/\s+/g, " ");
    if (!name) return;
    setProductTouched(true);
    // Same product typed again (any case) → select the existing one instead of adding a copy
    const existing = [...presetProducts, ...selectedProducts].find((p) => p.toLowerCase() === name.toLowerCase());
    const value = existing || name;
    setSelectedProducts((prev) => (prev.includes(value) ? prev : [...prev.filter(Boolean), value]));
    setNewProduct("");
    if (presetProducts.length > 0) setShowAddProduct(false);
  };

  const removeProduct = (p) => {
    setProductTouched(true);
    setSelectedProducts((prev) => prev.filter((x) => x !== p));
  };

  // ── Sector change → reset category (and its products) to the sector's first ─
  const handleSectorChange = (e) => {
    const value = e.target.value;
    setJobSector(value);
    if (value !== "Other") setOtherSector("");
    // "Other" sector has no preset categories, so its category is "Other" (typed in)
    handleCategoryChange({ target: { value: categoriesFor(value)[0] || "Other" } });
  };

  // ── Category change ───────────────────────────────────────────────────────
  const handleCategoryChange = (e) => {
    const value = e.target.value;
    setCategoryTouched(true);
    setProductTouched(false);
    setJobCategory(value);
    // Reset selected products to first item of new category
    const products = CategoryProducts[value] || [];
    setSelectedProducts(products.length > 0 ? [products[0]] : []);
    setShowAddProduct(false);
    setNewProduct("");
    if (value === "Other") {
      setShowOtherCategory(true);
    } else {
      setShowOtherCategory(false);
      setOtherCategory("");
    }
  };

  // ── Channel change ────────────────────────────────────────────────────────
  const handleChannelChange = (e) => {
    const value = e.target.value;
    setJobChannel(value);
    if (value === "Other") {
      setShowOtherChannel(true);
    } else {
      setShowOtherChannel(false);
      setOtherChannel("");
    }
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const onSubmitHandler = async (e) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      const description = quillRef.current ? quillRef.current.root.innerHTML : "";
      const salaryNum = Number(salary);

      if (!designation.trim()) { toast.error("Designation is required"); setFormStep(1); return; }
      if (salaryNum <= 0 || isNaN(salaryNum)) { toast.error("Please enter a valid salary"); setFormStep(1); return; }
      if (locations.length === 0) { toast.error("Please add at least one location"); setFormStep(1); return; }
      if (jobchannel === "Other" && !otherChannel.trim()) { toast.error("Please specify the channel"); setFormStep(2); return; }
      if (jobsector === "Other" && !otherSector.trim()) { toast.error("Please specify the sector"); setFormStep(2); return; }
      if (jobcategory === "Other" && !otherCategory.trim()) { toast.error("Please specify the category"); setFormStep(2); return; }
      if (selectedProducts.filter(Boolean).length === 0) { toast.error("Please select at least one product"); setFormStep(2); return; }

      const textContent = quillRef.current ? quillRef.current.getText().trim() : "";
      if (!textContent) { toast.error("Job description is required"); setFormStep(2); return; }
      const ageError = validateAge();
      if (ageError) { toast.error(ageError); setFormStep(2); return; }

      const finalChannel = jobchannel === "Other" ? otherChannel.trim() : jobchannel;
      const finalCategory = jobcategory === "Other" ? otherCategory.trim() : jobcategory;

      const jobPayload = {
        title: designation.trim(),      // ← keep 'title' key for backend compatibility
        designation: designation.trim(), // ← also save as designation
        description,
        location: locations.join(", "),
        product: selectedProducts.filter(Boolean), // ← send as array, not joined string
        level,
        jobchannel: finalChannel,
        jobcategory: finalCategory,
        noticeperiod,
        salary: salaryNum,
        sector: jobsector === "Other" ? otherSector.trim() : jobsector,
        department: department.trim(),
        ageMin: ageMin ? Number(ageMin) : null,
        ageMax: ageMax ? Number(ageMax) : null,
        gender,
      };
      const headers = { headers: { token: companyToken, "Content-Type": "application/json" } };

      if (isEditMode) {
        const { data } = await axios.put(`${backendUrl}/api/company/job/${editJobId}`, jobPayload, headers);
        if (data.success) {
          toast.success("Job updated successfully!");
          navigate("/dashboard/manage-job");
        } else {
          toast.error(data.message || "Failed to update job");
        }
        return;
      }

     const { data } = await axios.post(backendUrl + "/api/company/post-job", jobPayload, headers);

     if (data.success) {
      toast.success("Job posted successfully!");
      setDesignation("");  // ← was setTitle("") - this was causing the error
      setSalary("");
      setLocationText("");
      setLevel("Fresher");
      setJobChannel("Agency Channel");
      setJobSector(DEFAULT_SECTOR);
      setOtherSector("");
      setJobCategory(DEFAULT_CATEGORY);
      setSelectedProducts([CategoryProducts[DEFAULT_CATEGORY][0]]);
      setCategoryTouched(false);
      setProductTouched(false);
      setNoticeperiod("Immediate Joiner");
      setShowOtherChannel(false);
      setOtherChannel("");
      setShowOtherCategory(false);
      setOtherCategory("");
      setDepartment("");
      setAgeMin("");
      setAgeMax("");
      setGender("Any");
      if (quillRef.current) quillRef.current.root.innerHTML = "";
      setFormStep(1);
    } else {
        toast.error(data.message || "Failed to post job");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || (isEditMode ? "Failed to update job" : "Failed to post job"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Preview gating ────────────────────────────────────────────────────────
  const moveToPreview = () => {
    if (!quillRef.current) { toast.error("Editor not ready"); return; }
    const textContent = quillRef.current.getText().trim();
    if (!textContent) { toast.error("Please add a job description before previewing"); return; }
    if (jobchannel === "Other" && !otherChannel.trim()) { toast.error("Please specify the channel"); return; }
    if (jobsector === "Other" && !otherSector.trim()) { toast.error("Please specify the sector"); return; }
    if (jobcategory === "Other" && !otherCategory.trim()) { toast.error("Please specify the category"); return; }
    if (newProduct.trim()) { toast.error(`Click "Add" to add "${newProduct.trim()}" as a product, or clear the box`); return; }
    if (selectedProducts.filter(Boolean).length === 0) { toast.error("Please select at least one product"); return; }
    const ageError = validateAge();
    if (ageError) { toast.error(ageError); return; }
    setFormStep(3);
  };

  // Age is optional; either end may be left empty
  function validateAge() {
    const min = ageMin ? Number(ageMin) : null;
    const max = ageMax ? Number(ageMax) : null;
    for (const n of [min, max]) {
      if (n !== null && (!Number.isInteger(n) || n < AGE_LIMITS.min || n > AGE_LIMITS.max)) {
        return `Age must be a whole number between ${AGE_LIMITS.min} and ${AGE_LIMITS.max}`;
      }
    }
    if (min !== null && max !== null && min > max) return "Minimum age cannot be more than maximum age";
    return "";
  }

  // ── Quill init ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!quillRef.current && editorRef.current) {
      quillRef.current = new Quill(editorRef.current, {
        theme: "snow",
        modules: {
          toolbar: [
            ["bold", "italic", "underline", "strike"],
            ["blockquote", "code-block"],
            [{ header: 1 }, { header: 2 }],
            [{ list: "ordered" }, { list: "bullet" }],
            [{ indent: "-1" }, { indent: "+1" }],
            [{ size: ["small", false, "large", "huge"] }],
            [{ header: [1, 2, 3, 4, 5, 6, false] }],
            [{ color: [] }, { background: [] }],
            [{ align: [] }],
            ["clean"],
            ["link", "image"],
          ],
        },
        placeholder: "Create a detailed job description...",
      });
    }
  }, []);

  const formVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  const getDisplayChannel = () => (jobchannel === "Other" ? otherChannel : jobchannel);
  const getDisplayCategory = () => (jobcategory === "Other" ? otherCategory : jobcategory);
  const getDisplaySector = () => (jobsector === "Other" ? otherSector : jobsector);

  const isStep1Valid =
  designation.trim() && Number(salary) > 0 && !isNaN(Number(salary)) && locations.length > 0;

  return (
    <div className="max-w-4xl mx-auto relative">
      {isLoadingJob && (
        <div className="absolute inset-0 z-20 bg-white/80 flex items-start justify-center pt-40">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-500" />
        </div>
      )}
      <div className="mb-8 mt-8">
        <h2 className="text-2xl md:text-3xl font-bold text-primary">
          {isEditMode ? "Edit Job" : "Post a New Position"}
        </h2>
        <p className="text-gray-500 mt-1">
          {isEditMode ? "Update the details of your job listing" : "Create a job listing to attract the perfect candidates"}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="mb-10">
        <div className="flex justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">Basic Info</span>
          <span className="text-sm font-medium text-gray-700">Job Details</span>
          <span className="text-sm font-medium text-gray-700">{isEditMode ? "Preview & Update" : "Preview & Post"}</span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-red-500 to-red-600 transition-all duration-300 ease-in-out"
            style={{ width: `${(formStep / 3) * 100}%` }}
          />
        </div>
      </div>

      {/* ── Live Candidate Pool Insights — shown on every step ── */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold text-gray-700">Candidate Pool Insights</h4>
          <span className="text-xs text-gray-400">
            {insightsLoading ? "Updating…" : "Updates as you fill the form"}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {[
            { label: "Available Candidates", value: insights.availableCandidates, color: "text-gray-800", ring: "border-gray-200" },
            { label: "Strong Matches", value: insights.strongMatches, color: "text-red-600", ring: "border-red-200" },
            { label: "Actively Looking", value: insights.activelyLooking, color: "text-emerald-600", ring: "border-emerald-200" },
            { label: "Notice ≤ 30 days", value: insights.noticePeriodUnder30, color: "text-amber-600", ring: "border-amber-200" },
            { label: "Expected CTC within budget", value: insights.expectedCtcWithinBudget, color: "text-violet-600", ring: "border-violet-200" },
          ].map((box) => (
            <div
              key={box.label}
              className={`bg-white rounded-xl shadow-sm border ${box.ring} p-4 flex flex-col justify-between transition-all duration-200`}
            >
              <span className={`text-2xl font-bold ${box.color} ${insightsLoading ? "opacity-40" : ""}`}>
                {Number(box.value || 0).toLocaleString()}
              </span>
              <span className="mt-1 text-xs font-medium text-gray-500 leading-tight">{box.label}</span>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={onSubmitHandler} className="relative">
        {/* ── Step 1: Basic Info ── */}
        <motion.div
          className={formStep === 1 ? "block" : "hidden"}
          initial="hidden" animate="visible" variants={formVariants}
        >
          <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
            <div className="flex items-center mb-6">
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-semibold mr-3">1</div>
              <h3 className="text-xl font-semibold text-gray-800">Job Basics</h3>
            </div>

            <div className="space-y-6">
              {/* Job Designation */}
              <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Designation <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. Branch Manager, Zonal Head, Sales Executive"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all duration-200"
                />
                {designation && (
                  <span className="absolute right-3 top-3 text-green-500">✔</span>
                )}
              </div>
            </div>

              {/* Salary */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Salary (Annual) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-500">₹</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 75000"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    required
                    className="w-full pl-8 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none transition-all duration-200"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500">Enter the annual salary in INR</p>
              </div>

              {/* ── Multi-location input ── */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Location(s) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  onPaste={handleLocationPaste}
                  onBlur={handleLocationBlur}
                  placeholder="e.g. Mumbai, Pune, Ahmedabad"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none text-sm transition-all duration-200"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Type or paste locations separated by commas — a pasted list (one per line) works too. Add "Remote" for remote work.
                </p>
                {locations.length > 0 && (
                  <p className="mt-1 text-xs text-gray-700">
                    <span className="font-semibold">{locations.length} location{locations.length === 1 ? "" : "s"}:</span>{" "}
                    {locations.join(" · ")}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setFormStep(2)}
              disabled={!isStep1Valid}
              className={`px-6 py-3 bg-red-600 text-white font-medium rounded-lg shadow-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-200 ${!isStep1Valid ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              Continue to Job Details →
            </button>
          </div>
        </motion.div>

        {/* ── Step 2: Job Details ── */}
        <motion.div
          className={formStep === 2 ? "block" : "hidden"}
          initial="hidden" animate="visible" variants={formVariants}
        >
          <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
            <div className="flex items-center mb-6">
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-semibold mr-3">2</div>
              <h3 className="text-xl font-semibold text-gray-800">Job Details</h3>
            </div>

            <div className="space-y-6">
              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Job Description <span className="text-red-500">*</span>
                </label>
                {/* Clicking anywhere in the box focuses the editor (Quill's own typing area is only one line tall when empty) */}
                <div className="job-description-editor" onClick={(e) => { if (!e.target.closest(".ql-toolbar")) quillRef.current?.focus(); }}>
                  <div ref={editorRef} className="w-full border border-gray-300 rounded-b-lg" />
                </div>
                <p className="mt-1 text-xs text-gray-500">Be specific about responsibilities, requirements, and benefits</p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

                {/* Sector */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sector</label>
                  <select
                    value={jobsector}
                    onChange={handleSectorChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none bg-white transition-all duration-200"
                  >
                    {[...JobSectors, OTHER].map((s) => (
                      <option key={s} value={s}>{optionLabel(s)}</option>
                    ))}
                  </select>
                  {jobsector === "Other" && (
                    <input
                      type="text"
                      placeholder="Add sector"
                      value={otherSector}
                      onChange={(e) => setOtherSector(e.target.value)}
                      className="w-full mt-2 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                    />
                  )}
                </div>

                {/* Category — only the selected sector's categories */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={jobcategory}
                    onChange={handleCategoryChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none bg-white transition-all duration-200"
                  >
                    {[...categoriesFor(jobsector), OTHER].map((cat) => (
                      <option key={cat} value={cat}>{optionLabel(cat)}</option>
                    ))}
                  </select>
                  {showOtherCategory && (
                    <input
                      type="text"
                      placeholder="Add category"
                      value={otherCategory}
                      onChange={(e) => setOtherCategory(e.target.value)}
                      className="w-full mt-2 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                    />
                  )}
                </div>

                {/* ── Product checkboxes ── */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Product <span className="text-red-500">*</span>
                    <span className="ml-1 text-xs text-gray-400">(select all that apply)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Preset products for the category — click to select / unselect */}
                    {presetProducts.map((p) => (
                      <label
                        key={p}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border cursor-pointer text-sm font-medium transition-all duration-200 select-none ${
                          selectedProducts.includes(p)
                            ? "bg-red-600 border-red-600 text-white"
                            : "bg-white border-gray-300 text-gray-700 hover:border-red-400"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={selectedProducts.includes(p)}
                          onChange={() => handleProductToggle(p)}
                        />
                        {selectedProducts.includes(p) && (
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                        {p}
                      </label>
                    ))}

                    {/* Products the recruiter added — click ✕ to remove */}
                    {customProducts.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-2 pl-4 pr-2 py-2 rounded-full border bg-red-600 border-red-600 text-white text-sm font-medium"
                      >
                        {p}
                        <button
                          type="button"
                          onClick={() => removeProduct(p)}
                          aria-label={`Remove ${p}`}
                          className="w-5 h-5 inline-flex items-center justify-center rounded-full hover:bg-white/20"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
                          </svg>
                        </button>
                      </span>
                    ))}

                    {/* Add a product of your own */}
                    {isAddingProduct ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus={presetProducts.length > 0}
                          placeholder="Product name"
                          value={newProduct}
                          onChange={(e) => setNewProduct(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") { e.preventDefault(); addProduct(); }
                            if (e.key === "Escape" && presetProducts.length > 0) { setShowAddProduct(false); setNewProduct(""); }
                          }}
                          className="w-48 px-4 py-2 border border-gray-300 rounded-full text-sm focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                        />
                        <button
                          type="button"
                          onClick={addProduct}
                          disabled={!newProduct.trim()}
                          className="px-4 py-2 rounded-full bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                        >
                          Add
                        </button>
                        {presetProducts.length > 0 && (
                          <button
                            type="button"
                            onClick={() => { setShowAddProduct(false); setNewProduct(""); }}
                            className="px-3 py-2 rounded-full text-sm text-gray-500 hover:text-gray-800"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAddProduct(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-dashed border-red-400 text-red-600 text-sm font-medium hover:bg-red-50 transition-all duration-200"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                        </svg>
                        Add
                      </button>
                    )}
                  </div>
                  {selectedProducts.length > 0 && (
                    <p className="mt-1 text-xs text-gray-500">
                      Selected: {selectedProducts.join(", ")}
                    </p>
                  )}
                </div>

                {/* Experience Level */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Experience Level</label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none bg-white transition-all duration-200"
                  >
                    <option value="Fresher">Fresher</option>
                    <option value="1-3 years">1-3 years</option>
                    <option value="3-5 years">3-5 years</option>
                    <option value="Above 5 years">Above 5 years</option>
                  </select>
                </div>

                {/* Channel */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Channel</label>
                  <select
                    value={jobchannel}
                    onChange={handleChannelChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none bg-white transition-all duration-200"
                  >
                    {JobChannels.map((ch, i) => (
                      <option key={i} value={ch}>{optionLabel(ch)}</option>
                    ))}
                  </select>
                  {showOtherChannel && (
                    <input
                      type="text"
                      placeholder="Add channel"
                      value={otherChannel}
                      onChange={(e) => setOtherChannel(e.target.value)}
                      className="w-full mt-2 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                    />
                  )}
                </div>

                {/* Notice Period */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notice Period</label>
                  <select
                    value={noticeperiod}
                    onChange={(e) => setNoticeperiod(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none bg-white transition-all duration-200"
                  >
                    <option value="Immediate Joiner">Immediate Joiner</option>
                    <option value="30 days">30 days</option>
                    <option value="60 days">60 days</option>
                    <option value="90 days">90 days</option>
                  </select>
                </div>

                {/* Department */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                  <input
                    type="text"
                    placeholder="e.g. Sales, Operations, HR"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                  />
                </div>

                {/* Age (optional range) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Age <span className="ml-1 text-xs text-gray-400">(optional)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={AGE_LIMITS.min}
                      max={AGE_LIMITS.max}
                      placeholder="From"
                      aria-label="Minimum age"
                      value={ageMin}
                      onChange={(e) => setAgeMin(e.target.value)}
                      className="w-full min-w-0 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                    />
                    <span className="text-gray-400 text-sm">to</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={AGE_LIMITS.min}
                      max={AGE_LIMITS.max}
                      placeholder="To"
                      aria-label="Maximum age"
                      value={ageMax}
                      onChange={(e) => setAgeMax(e.target.value)}
                      className="w-full min-w-0 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none transition-all duration-200"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Years. Leave empty if there is no age limit.</p>
                </div>

                {/* Gender */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none bg-white transition-all duration-200"
                  >
                    {GENDER_OPTIONS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>

              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setFormStep(1)}
              className="px-6 py-3 bg-gray-200 text-gray-700 font-medium rounded-lg hover:bg-gray-300 transition-all duration-200">
              ← Back
            </button>
            <button type="button" onClick={moveToPreview}
              className="px-6 py-3 bg-red-600 text-white font-medium rounded-lg shadow-md hover:bg-red-700 transition-all duration-200">
              Preview Job →
            </button>
          </div>
        </motion.div>

        {/* ── Step 3: Preview & Submit ── */}
        <motion.div
          className={formStep === 3 ? "block" : "hidden"}
          initial="hidden" animate="visible" variants={formVariants}
        >
          <div className="bg-white rounded-2xl shadow-lg p-8 mb-6">
            <div className="flex items-center mb-6">
              <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-semibold mr-3">3</div>
              <h3 className="text-xl font-semibold text-gray-800">{isEditMode ? "Preview & Update" : "Preview & Post"}</h3>
            </div>

            <div className="p-6 border border-dashed border-gray-300 rounded-xl bg-gray-50">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{designation || "Designation"}</h3>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {locations.map((loc) => (
                      <span key={loc} className="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">{loc}</span>
                    ))}
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">{getDisplaySector()}</span>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-fuchsia-100 text-fuchsia-800">{getDisplayCategory()}</span>
                    {selectedProducts.map((p) => (
                      <span key={p} className="px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">{p}</span>
                    ))}
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">{level}</span>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-violet-100 text-violet-800">{getDisplayChannel()}</span>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">{noticeperiod}</span>
                    {formatAgeRange(ageMin, ageMax) && (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-sky-100 text-sky-800">Age {formatAgeRange(ageMin, ageMax)}</span>
                    )}
                    {gender !== "Any" && (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-800">{gender}</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-lg font-bold text-gray-900">₹{salary ? Number(salary).toLocaleString() : "0"}</span>
                  <p className="text-sm text-gray-500">per year</p>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4 mt-4">
                <h4 className="font-medium text-gray-700 mb-2">Job Description</h4>
                <div className="prose max-w-none">
                  {quillRef.current && (
                    <div dangerouslySetInnerHTML={{ __html: quillRef.current.root.innerHTML }} />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setFormStep(2)}
              className="px-6 py-3 bg-gray-200 text-gray-700 font-medium rounded-lg hover:bg-gray-300 transition-all duration-200">
              ← Edit Details
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`px-8 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white font-medium rounded-lg shadow-md hover:from-red-700 hover:to-red-800 transition-all duration-200 ${isSubmitting ? "opacity-70 cursor-not-allowed" : ""}`}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {isEditMode ? "Updating..." : "Posting..."}
                </span>
              ) : isEditMode ? "Update Job ✓" : "Post Job ✓"}
            </button>
          </div>
        </motion.div>
      </form>
    </div>
  );
};

export default AddJob;