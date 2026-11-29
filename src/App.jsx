
import React, { useEffect, useState } from "react";
import "./App.css";

import { db } from "./firebase";
import AdminDashboard from "./AdminDashboard";
import FirebaseConnectionTest from "./FirebaseConnectionTest";

import {
  collection,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";

import Header from "./components/Header";
import ProgressBar from "./components/ProgressBar";
import FormNavigation from "./components/FormNavigation";
import TurnstileWidget from "./components/TurnstileWidget";

import InterviewDetails from "./sections/InterviewDetails";
import PersonalDetails from "./sections/PersonalDetails";
import FamilyNominee from "./sections/FamilyNominee";
import EducationID from "./sections/EducationID";
import EmergencyContact from "./sections/EmergencyContact";
import AddressDetails from "./sections/AddressDetails";
import CabTransportation from "./sections/CabTransportation";
import DocumentUploads from "./sections/DocumentUploads";

const steps = [
  "Interview Details",
  "Personal Details",
  "Family & Nominee",
  "Education & ID",
  "Emergency Contact",
  "Address Details",
  "CAB Transportation",
  "Document Uploads",
];

const SUBMISSION_ID_STORAGE_KEY = "applicantPortalSubmissionId";

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.split(",")[1]);
    };

    reader.onerror = () => {
      reject(new Error(`Unable to read ${file.name}`));
    };

    reader.readAsDataURL(file);
  });
}

function App() {
  const [currentStep, setCurrentStep] = useState(0);

  const [formData, setFormData] = useState({
    recruiterName: "",
    interviewDate: "",
    fullName: "",
    dateOfBirth: "",
    gender: "",
    phoneNumber: "",
    email: "",
    maritalStatus: "",

    // Family details
    fatherName: "",
    fatherDOB: "",
    motherName: "",
    motherDOB: "",
    spouseName: "",
    spouseDOB: "",

    // Nominee details
    nomineeName: "",
    nomineeRelationship: "",
    nomineeDOB: "",

    // Education and ID details
    qualification: "",
    stream: "",
    passoutYear: "",
    aadhaarNumber: "",
    panNumber: "",
    bloodGroup: "",

    // Emergency Contact Details
    emergencyName: "",
    emergencyRelationship: "",
    emergencyPhone: "",

    // Address Details
    permanentAddress: "",
    presentAddress: "",
    sameAsPermanent: false,

    // CAB Transportation Details
    pickupPoint: "",
    cabDistance: "",
  });
  const [files, setFiles] = useState({});

  const [recruiters, setRecruiters] = useState([]);
  const [recruiterLoading, setRecruiterLoading] = useState(true);
  const [recruiterError, setRecruiterError] = useState("");

  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileKey, setTurnstileKey] = useState(0);

  const handleTurnstileVerify = React.useCallback((token) => {
    setTurnstileToken(token);
  }, []);

  const [submissionId, setSubmissionId] = useState(() => {
    return sessionStorage.getItem(SUBMISSION_ID_STORAGE_KEY) || "";
  });

  // Load active recruiters from Firestore
  useEffect(() => {
    const recruitersQuery = query(
      collection(db, "recruiters"),
      where("isActive", "==", true)
    );

    const unsubscribe = onSnapshot(
      recruitersQuery,
      (snapshot) => {
        const recruiterList = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        recruiterList.sort((a, b) =>
          (a.name || "").localeCompare(b.name || "")
        );

        setRecruiters(recruiterList);
        setRecruiterLoading(false);
        setRecruiterError("");
      },
      (error) => {
        console.error("Recruiter loading error:", error);
        setRecruiterError("Unable to load recruiter names.");
        setRecruiterLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);


  const handleChange = (event) => {
    const { name, type, checked } = event.target;
    let value = type === "checkbox" ? checked : event.target.value;

    if (name === "panNumber") {
      value = value.toUpperCase();
    }

    if (name === "aadhaarNumber") {
      value = value.replace(/\D/g, "").slice(0, 12);
    }

    if (name === "emergencyPhone") {
      value = value.replace(/\D/g, "").slice(0, 10);
    }

    setFormData((previous) => {
      // Clear spouse information when applicant is unmarried
      if (name === "maritalStatus" && value !== "Married") {
        return {
          ...previous,
          maritalStatus: value,
          spouseName: "",
          spouseDOB: "",
        };
      }

      // Copy permanent address when checkbox is selected
      if (name === "sameAsPermanent") {
        return {
          ...previous,
          sameAsPermanent: value,
          presentAddress: value
            ? previous.permanentAddress
            : previous.presentAddress,
        };
      }

      // Keep present address synchronized while checkbox is selected
      if (name === "permanentAddress") {
        return {
          ...previous,
          permanentAddress: value,
          presentAddress: previous.sameAsPermanent
            ? value
            : previous.presentAddress,
        };
      }

      return {
        ...previous,
        [name]: value,
      };
    });
  };

  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  const MAX_TOTAL_SIZE = 15 * 1024 * 1024;

  const handleFileChange = (event, documentId, allowedTypes) => {
    const file = event.target.files?.[0];

    // Allows the same file to be selected again after removal.
    event.target.value = "";

    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
      alert("Invalid file format. Please select an accepted PDF, JPG or PNG file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert("Each document must be 5 MB or smaller.");
      return;
    }

    const currentTotal = Object.entries(files).reduce(
      (total, [id, existingFile]) =>
        total + (id === documentId ? 0 : existingFile.size),
      0
    );

    if (currentTotal + file.size > MAX_TOTAL_SIZE) {
      alert("The combined size of all documents must not exceed 15 MB.");
      return;
    }

    setFiles((previous) => ({
      ...previous,
      [documentId]: file,
    }));
  };

  const removeFile = (documentId) => {
    setFiles((previous) => {
      const updated = { ...previous };
      delete updated[documentId];
      return updated;
    });
  };



  const validateCurrentStep = () => {
    if (currentStep === 0) {
      if (!formData.recruiterName || !formData.interviewDate) {
        alert("Please complete all required interview details.");
        return false;
      }
    }

    if (currentStep === 1) {
      const {
        fullName,
        dateOfBirth,
        gender,
        phoneNumber,
        email,
        maritalStatus,
      } = formData;

      if (
        !fullName.trim() ||
        !dateOfBirth ||
        !gender ||
        !phoneNumber.trim() ||
        !email.trim() ||
        !maritalStatus
      ) {
        alert("Please complete all required personal details.");
        return false;
      }

      const phoneRegex = /^(?:\+91[- ]?)?[6-9]\d{9}$/;

      if (!phoneRegex.test(phoneNumber.trim())) {
        alert("Please enter a valid Indian mobile number.");
        return false;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(email.trim())) {
        alert("Please enter a valid email address.");
        return false;
      }

      const today = new Date().toISOString().split("T")[0];

      if (dateOfBirth > today) {
        alert("Date of birth cannot be in the future.");
        return false;
      }
    }
    if (currentStep === 2) {
      const {
        fatherName,
        fatherDOB,
        motherName,
        motherDOB,
        spouseName,
        spouseDOB,
        nomineeName,
        nomineeRelationship,
        nomineeDOB,
        maritalStatus,
      } = formData;

      if (
        !fatherName.trim() ||
        !fatherDOB ||
        !motherName.trim() ||
        !motherDOB ||
        !nomineeName.trim() ||
        !nomineeRelationship ||
        !nomineeDOB
      ) {
        alert("Please complete all required family and nominee details.");
        return false;
      }

      if (
        maritalStatus === "Married" &&
        (!spouseName.trim() || !spouseDOB)
      ) {
        alert("Please complete your spouse details.");
        return false;
      }
    }
    if (currentStep === 3) {
      const {
        qualification,
        stream,
        passoutYear,
        aadhaarNumber,
        panNumber,
        bloodGroup,
      } = formData;

      if (
        !qualification ||
        !stream.trim() ||
        !passoutYear ||
        !aadhaarNumber.trim() ||
        !panNumber.trim() ||
        !bloodGroup
      ) {
        alert("Please complete all required Education & ID details.");
        return false;
      }

      // Aadhaar: 12 digits, first digit cannot be zero
      const aadhaarRegex = /^[2-9]\d{11}$/;

      if (!aadhaarRegex.test(aadhaarNumber.trim())) {
        alert("Please enter a valid 12-digit Aadhaar number.");
        return false;
      }

      // Standard Indian PAN format
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

      if (!panRegex.test(panNumber.trim().toUpperCase())) {
        alert("Please enter a valid PAN number (e.g. ABCDE1234F).");
        return false;
      }

      const year = Number(passoutYear);

      if (
        !Number.isInteger(year) ||
        year < 1967 ||
        year > new Date().getFullYear()
      ) {
        alert("Please select a valid passout year.");
        return false;
      }
    }
    if (currentStep === 4) {
      const {
        emergencyName,
        emergencyRelationship,
        emergencyPhone,
      } = formData;

      if (
        !emergencyName.trim() ||
        !emergencyRelationship ||
        !emergencyPhone.trim()
      ) {
        alert("Please complete all required emergency contact details.");
        return false;
      }

      const phoneRegex = /^[6-9]\d{9}$/;

      if (!phoneRegex.test(emergencyPhone.trim())) {
        alert("Please enter a valid 10-digit Indian mobile number.");
        return false;
      }
    }
    if (currentStep === 5) {
      const {
        permanentAddress,
        presentAddress,
      } = formData;

      if (!permanentAddress.trim()) {
        alert("Please enter your permanent address.");
        return false;
      }

      if (!presentAddress.trim()) {
        alert("Please enter your present address.");
        return false;
      }
    }
    if (currentStep === 6) {
      const { pickupPoint, cabDistance } = formData;

      if (!pickupPoint.trim() || !cabDistance) {
        alert("Please complete all required CAB transportation details.");
        return false;
      }

      const distance = Number(cabDistance);

      if (
        !Number.isFinite(distance) ||
        distance < 0.1 ||
        distance > 500
      ) {
        alert("Please enter a valid distance between 0.1 and 500 KM.");
        return false;
      }
    }
    if (currentStep === 7) {
      const requiredDocuments = [
        "aadhaarCard",
        "panCard",
        "tenthMarksCard",
        "twelfthMarksCard",
        "degreeDiplomaCertificate",
        "passportPhoto",
        "bankProof",
        "graduationMarksheets",
        "policeVerification",
      ];

      const missingDocuments = requiredDocuments.filter(
        (documentId) => !files[documentId]
      );

      if (missingDocuments.length > 0) {
        alert(
          `Please upload all nine required documents. ${missingDocuments.length} document(s) are still missing.`
        );
        return false;
      }

      const totalSize = Object.values(files).reduce(
        (total, file) => total + file.size,
        0
      );

      if (totalSize > 15 * 1024 * 1024) {
        alert("The combined document size must not exceed 15 MB.");
        return false;
      }
    }

    return true;
  };

  const nextStep = () => {
    if (!validateCurrentStep()) return;

    setCurrentStep((previous) =>
      Math.min(previous + 1, steps.length - 1)
    );

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const previousStep = () => {
    setCurrentStep((previous) =>
      Math.max(previous - 1, 0)
    );

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitApplication = async () => {
    if (submitting) return;

    if (!validateCurrentStep()) return;

    if (!turnstileToken) {
      alert("Please complete the security verification.");
      return;
    }

    const workerUrl = import.meta.env.VITE_WORKER_API_URL;

    if (!workerUrl) {
      alert("Upload service is not configured.");
      return;
    }

    setSubmitting(true);

    try {
      const uploadedFiles = await Promise.all(
        Object.entries(files).map(async ([id, file]) => ({
          id,
          name: file.name,
          mimeType: file.type,
          base64: await fileToBase64(file),
        }))
      );

      let activeSubmissionId = submissionId;

      if (!activeSubmissionId) {
        activeSubmissionId = crypto.randomUUID();

        sessionStorage.setItem(
          SUBMISSION_ID_STORAGE_KEY,
          activeSubmissionId
        );

        setSubmissionId(activeSubmissionId);
      }

      // const payload = {
      //   submissionId: crypto.randomUUID(),

      //   // This field currently holds the selected recruiter ID.
      //   recruiterId: formData.recruiterName,

      //   applicantData: formData,
      //   files: uploadedFiles,
      //   turnstileToken,
      // };

      const payload = {
        submissionId: activeSubmissionId,
        recruiterId: formData.recruiterName,
        applicantData: formData,
        files: uploadedFiles,
        turnstileToken,
      };

      const response = await fetch(workerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Registration submission failed."
        );
      }

      alert(
        `Registration submitted successfully!\nReference: ${result.submissionId}`
      );

      sessionStorage.removeItem(SUBMISSION_ID_STORAGE_KEY);
      setSubmissionId("");

      setFiles({});

      setFormData((previous) => ({
        ...previous,
        aadhaarNumber: "",
        panNumber: "",
      }));

      setCurrentStep(0);
      window.scrollTo({ top: 0, behavior: "smooth" });

    } catch (error) {
      console.error("Registration submission failed:", error.message);
      alert(error.message || "Unable to submit. Please try again.");

    } finally {
      setSubmitting(false);
      setTurnstileToken("");
      setTurnstileKey((previous) => previous + 1);
    }
  };

  // Preserve admin dashboard
  if (window.location.pathname === "/admin") {
    return <AdminDashboard />;
  }

  const sectionProps = {
    formData,
    handleChange,
  };

  const renderSection = () => {
    switch (currentStep) {
      case 0:
        return (
          <InterviewDetails
            {...sectionProps}
            recruiters={recruiters}
            recruiterLoading={recruiterLoading}
            recruiterError={recruiterError}
          />
        );

      case 1:
        return <PersonalDetails {...sectionProps} />;

      case 2:
        return <FamilyNominee {...sectionProps} />;

      case 3:
        return <EducationID {...sectionProps} />;

      case 4:
        return <EmergencyContact {...sectionProps} />;

      case 5:
        return <AddressDetails {...sectionProps} />;

      case 6:
        return <CabTransportation {...sectionProps} />;

      case 7:
        return (
          <DocumentUploads
            files={files}
            handleFileChange={handleFileChange}
            removeFile={removeFile}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="app-container">
      <Header />

      <main className="main-content">
        <section className="welcome-section">
          <span className="eyebrow">APPLICATION FORM</span>

          <h1>Complete Your Registration</h1>

          <p>
            Please provide accurate information as per your
            official documents. All mandatory fields must
            be completed.
          </p>
        </section>

        <ProgressBar
          currentStep={currentStep}
          steps={steps}
        />

        <section className="form-card">
          <div className="form-heading">
            <div>
              <span className="section-number">
                SECTION {String(currentStep + 1).padStart(2, "0")}
              </span>

              <h2>{steps[currentStep]}</h2>

              <p>
                {currentStep === 0
                  ? "Enter your interview and recruiter information."
                  : currentStep === 1
                    ? "Enter your personal information as per your official documents."
                    : "Complete the information requested in this section."}
              </p>
            </div>

            <div className="section-icon">✦</div>
          </div>

          {renderSection()}

          {currentStep === 7 && (
            <TurnstileWidget
              key={turnstileKey}
              onVerify={handleTurnstileVerify}
            />
          )}

          <FormNavigation
            currentStep={currentStep}
            totalSteps={steps.length}
            onPrevious={previousStep}
            onNext={
              currentStep === steps.length - 1
                ? submitApplication
                : nextStep
            }
            submitting={submitting}
          />
        </section>

        <footer className="page-footer">
          <p>Applicant Registration Portal</p>
          <p>All rights reserved.</p>
        </footer>
      </main>
      {/* <FirebaseConnectionTest/> */}
    </div>
  );
}

export default App;
