import { useContext, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useClerk, useUser } from "@clerk/clerk-react";
import { AppContext } from "../context/AppContext";

// Shareable sign-up links: /join/recruiter and /join/candidate.
// Opens the home page with the matching login popup; anyone already signed in
// in that role goes straight to their own area instead.
const JoinLink = ({ as }) => {
  const navigate = useNavigate();
  const { openSignIn } = useClerk();
  const { isLoaded, isSignedIn } = useUser();
  const { companyToken, setShowRecruiterLogin } = useContext(AppContext);
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;

    if (as === "recruiter") {
      handled.current = true;
      let storedToken = null;
      try { storedToken = localStorage.getItem("companyToken"); } catch { /* storage unavailable */ }
      if (companyToken || storedToken) {
        navigate("/dashboard", { replace: true });
      } else {
        navigate("/", { replace: true });
        setShowRecruiterLogin(true);
      }
      return;
    }

    // Candidate: wait until Clerk knows whether someone is signed in
    if (!isLoaded) return;
    handled.current = true;
    if (isSignedIn) {
      navigate("/applications", { replace: true });
    } else {
      navigate("/", { replace: true });
      // After signing in, land in the candidate area (new candidates continue to Resume Parsing)
      openSignIn({ forceRedirectUrl: "/applications" });
    }
  }, [as, isLoaded, isSignedIn, companyToken]);

  return null;
};

export default JoinLink;
