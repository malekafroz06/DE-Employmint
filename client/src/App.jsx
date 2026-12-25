import React, { useContext, useEffect } from "react";
import { Route, Routes, Navigate, useNavigate, useLocation } from "react-router-dom";
import { useUser, useClerk } from '@clerk/clerk-react';
import { toast } from "react-toastify";
import Home from "./pages/Home";
import Applications from "./pages/Applications";
import ApplyJob from "./pages/ApplyJob";
import JobListing from "./pages/JobListing";
import JobCategories from "./components/JobCategories";
import JobAlert from "./pages/Jobalert"
import RecruiterLogin from "./components/RecruiterLogin";
import { AppContext } from "./context/AppContext";
import Dashboard from "./pages/Dashboard";
import AddJob from "./pages/AddJob";
import EmployerProfile from "./pages/EmployerProfile";
import ManageJobs from "./pages/ManageJobs";
import ViewApplications from "./pages/ViewApplications";
import ManagePackage from "./pages/ManagePackage";
import MyProfile from "./components/MyProfile";
import ResumeParsing from "./components/ResumeParsing";
import AppliedJobs from "./components/AppliedJobs";
import BulkUpload from './pages/BulkUpload';
import SearchResume from './pages/SearchResume';
import JobAlerts from "./components/JobAlerts";
import MainDashboard from "./pages/Maindashboard";
import HiringPulse from "./pages/HiringPulse";
import ViewPlans from "./pages/ViewPlans";
import JoinLink from "./components/JoinLink";
import "quill/dist/quill.snow.css";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import PublicCompanyProfile from './pages/PublicCompanyProfile';
import MyTeam from "./pages/MyTeam";
import ContactUs from "./pages/ContactUs";
import AboutUs from "./pages/AboutUs";
import VisionMission from "./pages/VisionMission";
import AssessmentPage from "./pages/AssessmentPage";
import PrivacyPolicy from "./pages/PrivacyPolicy";

// ✅ FIXED: Route Protection Component for Main Recruiter Only
const ProtectFromSubUsers = ({ children }) => {
  const { companyData } = useContext(AppContext);
  
  if (companyData?.isSubUser) {
    toast.error(`${companyData.roleType?.toUpperCase() || 'Sub-user'} users can only access Applications page`);
    return <Navigate to="/dashboard/view-applications" replace />;
  }
  
  return children;
};

// ✅ FIXED: Permission-Based Route Protection for Sub-Users
const PermissionProtectedRoute = ({ children, permission }) => {
  const { companyData } = useContext(AppContext);
  
  if (!companyData?.isSubUser) {
    return children;
  }
  
  const hasPermission = companyData?.permissions?.[permission];
  
  if (!hasPermission) {
    const permissionNames = {
      canPostJobs: 'Post Jobs',
      canManageBulkUpload: 'Bulk Upload & Search Resume'
    };
    
    toast.error(`${companyData.roleType?.toUpperCase() || 'Sub-user'} users need "${permissionNames[permission]}" permission. Contact your admin.`);
    return <Navigate to="/dashboard/view-applications" replace />;
  }
  
  return children;
};

// Demo-Friendly Protected Route Component
const DemoFriendlyRecruiterRoute = ({ children, requireAuth = false }) => {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const { companyToken } = useContext(AppContext);
  
  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500"></div>
      </div>
    );
  }
  
  const isLoggedInRecruiter = !!companyToken || (user && (
    user.publicMetadata?.role === 'recruiter' || 
    user.publicMetadata?.accountType === 'company' || 
    user.publicMetadata?.lastLoginType === 'recruiter'
  ));
  
  if (requireAuth && !isLoggedInRecruiter) {
    toast.error("Please login to access this feature");
    window.location.href = '/';
    return null;
  }
  
  return children;
};

// After a candidate signs in, land them on Resume Parsing. Happens once per
// sign-in (keyed on Clerk's lastSignInAt), so they can move around freely
// afterwards and a page reload doesn't send them back; the next login does.
// Exception: a candidate who already has a resume and signed in from a job's
// Apply page stays there to finish applying.
const promptedSignIns = new Set(); // fallback when localStorage is unavailable
const CandidateResumePrompt = () => {
  const { user } = useUser();
  const { userData, companyToken } = useContext(AppContext);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user || !userData || companyToken) return;
    if (userData._id && userData._id !== user.id) return; // data still from a previous user
    const resume = userData.resume;
    const hasResume = typeof resume === "string" && resume.trim() && resume !== "undefined" && resume !== "null";
    if (hasResume && location.pathname.startsWith("/apply-job/")) return;

    const key = `resumePrompted_${user.id}_${user.lastSignInAt ? new Date(user.lastSignInAt).getTime() : ""}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      if (promptedSignIns.has(key)) return;
    }
    promptedSignIns.add(key);
    if (location.pathname !== "/applications/resume-parsing") {
      navigate("/applications/resume-parsing");
    }
  }, [user, userData, companyToken]);

  return null;
};

const App = () => {
  const { showRecruiterLogin, companyToken } = useContext(AppContext);

  return (
    <div>
      {showRecruiterLogin && <RecruiterLogin />}
      <CandidateResumePrompt />
      <ToastContainer />
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<Home />} />
        <Route path="/apply-job/:id" element={<ApplyJob />} />
        <Route path="/job/:id" element={<ApplyJob />} />
        <Route path="/JobAlert" element={<JobAlert />} />
        {/* Shareable sign-up links; /recruiter-login kept for old links */}
        <Route path="/join/recruiter" element={<JoinLink as="recruiter" />} />
        <Route path="/join/candidate" element={<JoinLink as="candidate" />} />
        <Route path="/recruiter-login" element={<JoinLink as="recruiter" />} />
        <Route path="/applications" element={<Applications />}>
          <Route path="resume-parsing" element={<ResumeParsing />} />
          <Route path="my-profile" element={<MyProfile />} />
          <Route path="applied-jobs" element={<AppliedJobs />} />
          <Route path="job-alerts" element={<JobAlerts />} />
        </Route>
        <Route path="/JobCategories" element={<JobCategories />} />
        <Route path="/JobListing" element={<JobListing />} />
        <Route path="/hiring-pulse" element={<HiringPulse />} />
        <Route path="/plans" element={<ViewPlans />} />
        <Route path="/company/:id" element={<PublicCompanyProfile />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/assessment" element={<AssessmentPage />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/vision-mission" element={<VisionMission />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />

        {/* DASHBOARD ROUTES - With Sub-User Protection */}
        <Route 
          path="/dashboard" 
          element={
            <DemoFriendlyRecruiterRoute>
              <Dashboard />
            </DemoFriendlyRecruiterRoute>
          }
        >
          {/* ✅ OPEN TO ALL: Applications (sub-users and main recruiters) */}
          <Route 
            path="view-applications" 
            element={
              <DemoFriendlyRecruiterRoute>
                <ViewApplications />
              </DemoFriendlyRecruiterRoute>
            } 
          />

          {/* ✅ NEW: Main Dashboard - Analytics Dashboard */}
          <Route 
            path="main-dashboard" 
            element={
              <DemoFriendlyRecruiterRoute>
                <ProtectFromSubUsers>
                  <MainDashboard />
                </ProtectFromSubUsers>
              </DemoFriendlyRecruiterRoute>
            } 
          />

          {/* ✅ MAIN RECRUITER ONLY: My Team */}
          <Route 
            path="my-team" 
            element={
              <DemoFriendlyRecruiterRoute>
                <ProtectFromSubUsers>
                  <MyTeam />
                </ProtectFromSubUsers>
              </DemoFriendlyRecruiterRoute>
            } 
          />

          {/* ✅ FIXED: Add Job - Permission-based (canPostJobs) */}
          <Route 
            path="add-job" 
            element={
              <DemoFriendlyRecruiterRoute>
                <PermissionProtectedRoute permission="canPostJobs">
                  <AddJob />
                </PermissionProtectedRoute>
              </DemoFriendlyRecruiterRoute>
            } 
          />
          
          {/* Edit Job - same form as Add Job, prefilled (key forces a fresh form vs. add-job) */}
          <Route
            path="edit-job/:id"
            element={
              <DemoFriendlyRecruiterRoute>
                <PermissionProtectedRoute permission="canPostJobs">
                  <AddJob key="edit-job" />
                </PermissionProtectedRoute>
              </DemoFriendlyRecruiterRoute>
            }
          />

          {/* ✅ FIXED: Manage Jobs - Permission-based (canPostJobs) */}
          <Route 
            path="manage-job" 
            element={
              <DemoFriendlyRecruiterRoute>
                <PermissionProtectedRoute permission="canPostJobs">
                  <ManageJobs />
                </PermissionProtectedRoute>
              </DemoFriendlyRecruiterRoute>
            } 
          />

          {/* ✅ FIXED: Bulk Upload - Permission-based (canManageBulkUpload) */}
          <Route 
            path="bulk-upload" 
            element={
              <DemoFriendlyRecruiterRoute>
                <PermissionProtectedRoute permission="canManageBulkUpload">
                  <BulkUpload />
                </PermissionProtectedRoute>
              </DemoFriendlyRecruiterRoute>
            } 
          />

          {/* ✅ FIXED: Search Resume - Permission-based (canManageBulkUpload) */}
          <Route 
            path="search-resume" 
            element={
              <DemoFriendlyRecruiterRoute>
                <PermissionProtectedRoute permission="canManageBulkUpload">
                  <SearchResume />
                </PermissionProtectedRoute>
              </DemoFriendlyRecruiterRoute>
            } 
          />
          
          {/* ✅ MAIN RECRUITER ONLY: Profile */}
          <Route 
            path="profile" 
            element={
              <DemoFriendlyRecruiterRoute>
                <ProtectFromSubUsers>
                  <EmployerProfile />
                </ProtectFromSubUsers>
              </DemoFriendlyRecruiterRoute>
            } 
          />
          
          {/* ✅ MAIN RECRUITER ONLY: Manage Package */}
          <Route 
            path="manage-package" 
            element={
              <DemoFriendlyRecruiterRoute>
                <ProtectFromSubUsers>
                  <ManagePackage />
                </ProtectFromSubUsers>
              </DemoFriendlyRecruiterRoute>
            } 
          />
        </Route>
      </Routes>
    </div>
  );
};

export default App;