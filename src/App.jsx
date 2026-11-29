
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

const initialFormData = {
  recruiterName: "",
  interviewDate: "",
  fullName: "",
  dateOfBirth: "",
  gender: "",
  phoneNumber: "",
  email: "",
  maritalStatus: "",

  fatherName: "",
  fatherDOB: "",
  motherName: "",
  motherDOB: "",
  spouseName: "",
  spouseDOB: "",

  nomineeName: "",
  nomineeRelationship: "",
  nomineeDOB: "",

  qualification: "",
  stream: "",
  passoutYear: "",
  aadhaarNumber: "",
  panNumber: "",
  bloodGroup: "",

  emergencyName: "",
  emergencyRelationship: "",
  emergencyPhone: "",

  permanentStreet: "",
  permanentVillage: "",
  permanentPost: "",
  permanentTalukCity: "",
  permanentDistrict: "",
  permanentState: "",
  permanentPinCode: "",

  presentStreet: "",
  presentVillage: "",
  presentPost: "",
  presentTalukCity: "",
  presentDistrict: "",
  presentState: "",
  presentPinCode: "",

  sameAsPermanent: false,

  pickupPoint: "",
  cabDistance: "",
};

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

  const [formData, setFormData] = useState(initialFormData);
  const [files, setFiles] = useState({});

  const [recruiters, setRecruiters] = useState([]);
  const [recruiterLoading, setRecruiterLoading] = useState(true);
  const [recruiterError, setRecruiterError] = useState("");

  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [notification, setNotification] = useState(null);

  const showNotification = (message, type = "error") => {
    setNotification({ message, type, id: Date.now() });
  };

  useEffect(() => {
    if (!notification) return undefined;
    const timeoutId = window.setTimeout(() => setNotification(null), 6000);
    return () => window.clearTimeout(timeoutId);
  }, [notification]);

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
      showNotification("Invalid file format. Please select an accepted PDF, JPG or PNG file.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      showNotification("Each document must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    const currentTotal = Object.entries(files).reduce(
      (total, [id, existingFile]) =>
        total + (id === documentId ? 0 : existingFile.size),
      0
    );

    if (currentTotal + file.size > MAX_TOTAL_SIZE) {
      showNotification("The combined size of all documents must not exceed 15 MB.");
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
    const required = (value) =>
      value !== undefined &&
      value !== null &&
      String(value).trim() !== "";

    if (currentStep === 0) {
      if (
        !required(formData.recruiterName) ||
        !required(formData.interviewDate)
      ) {
        showNotification("Please complete recruiter and interview details.");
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
        !required(fullName) ||
        !required(dateOfBirth) ||
        !required(gender) ||
        !required(phoneNumber) ||
        !required(email) ||
        !required(maritalStatus)
      ) {
        showNotification("Please complete all required personal details.");
        return false;
      }

      if (!/^(?:\+91[- ]?)?[6-9]\d{9}$/.test(phoneNumber.trim())) {
        showNotification("Please enter a valid Indian mobile number.");
        return false;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        showNotification("Please enter a valid email address.");
        return false;
      }

      if (dateOfBirth > new Date().toISOString().split("T")[0]) {
        showNotification("Date of birth cannot be in the future.");
        return false;
      }
    }

    if (currentStep === 2) {
      const { fatherName, motherName } = formData;

      if (!required(fatherName) || !required(motherName)) {
        showNotification("Please enter your father's and mother's names.");
        return false;
      }

      if (
        formData.maritalStatus === "Married" &&
        (!required(formData.spouseName) || !required(formData.spouseDOB))
      ) {
        showNotification("Please complete your spouse name and date of birth.");
        return false;
      }

      // Other family and nominee details are optional.
    }

    if (currentStep === 3) {
      const {
        qualification,
        passoutYear,
        aadhaarNumber,
        panNumber,
      } = formData;

      if (
        !required(qualification) ||
        !required(passoutYear) ||
        !required(aadhaarNumber) ||
        !required(panNumber)
      ) {
        showNotification("Please complete the required Education & ID details.");
        return false;
      }

      if (!/^[2-9]\d{11}$/.test(aadhaarNumber.trim())) {
        showNotification("Please enter a valid 12-digit Aadhaar number.");
        return false;
      }

      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber.trim().toUpperCase())) {
        showNotification("Please enter a valid PAN number.");
        return false;
      }

      const year = Number(passoutYear);

      if (
        !Number.isInteger(year) ||
        year < 1967 ||
        year > new Date().getFullYear()
      ) {
        showNotification("Please select a valid passout year.");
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
        !required(emergencyName) ||
        !required(emergencyRelationship) ||
        !required(emergencyPhone)
      ) {
        showNotification("Please complete emergency contact details.");
        return false;
      }

      if (!/^[6-9]\d{9}$/.test(emergencyPhone.trim())) {
        showNotification("Please enter a valid 10-digit Indian mobile number.");
        return false;
      }
    }

    if (currentStep === 5) {
      const permanentFields = [
        "permanentStreet",
        "permanentVillage",
        "permanentPost",
        "permanentTalukCity",
        "permanentDistrict",
        "permanentState",
        "permanentPinCode",
      ];

      const presentFields = [
        "presentStreet",
        "presentVillage",
        "presentPost",
        "presentTalukCity",
        "presentDistrict",
        "presentState",
        "presentPinCode",
      ];

      const missingPermanent = permanentFields.some(
        (field) => !required(formData[field])
      );

      const missingPresent =
        !formData.sameAsPermanent &&
        presentFields.some((field) => !required(formData[field]));

      if (missingPermanent || missingPresent) {
        showNotification("Please complete all required address fields.");
        return false;
      }

      const pinRegex = /^\d{6}$/;

      if (!pinRegex.test(formData.permanentPinCode.trim())) {
        showNotification("Please enter a valid permanent address PIN code.");
        return false;
      }

      if (
        !formData.sameAsPermanent &&
        !pinRegex.test(formData.presentPinCode.trim())
      ) {
        showNotification("Please enter a valid present address PIN code.");
        return false;
      }
    }

    if (currentStep === 6) {
      const { pickupPoint, cabDistance } = formData;

      if (!required(pickupPoint) || !required(cabDistance)) {
        showNotification("Please complete CAB transportation details.");
        return false;
      }

      const distance = Number(cabDistance);

      if (!Number.isFinite(distance) || distance < 0.1 || distance > 500) {
        showNotification("Please enter a valid distance between 0.1 and 500 KM.");
        return false;
      }
    }

    if (currentStep === 7) {
      const requiredDocuments = [
        "aadhaarCard",
        "panCard",
        "tenthMarksCard",
        "passportPhoto",
        "bankProof",
        "policeVerification",
      ];
      const missingDocuments = requiredDocuments.filter(
        (documentId) => !files[documentId]
      );

      if (missingDocuments.length > 0) {
        showNotification(
          `Please upload all 6 mandatory documents. ${missingDocuments.length} document(s) are missing.`
        );
        return false;
      }

      const totalSize = Object.values(files).reduce(
        (total, file) => total + (file?.size || 0),
        0
      );

      if (totalSize > 15 * 1024 * 1024) {
        showNotification("The combined document size must not exceed 15 MB.");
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
      showNotification("Please complete the security verification.");
      return;
    }

    const workerUrl = import.meta.env.VITE_WORKER_API_URL;

    if (!workerUrl) {
      showNotification("Upload service is not configured.");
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

      showNotification(
        `Your registration has been submitted successfully. Reference: ${result.submissionId}`,
        "success"
      );

      sessionStorage.removeItem(SUBMISSION_ID_STORAGE_KEY);
      setSubmissionId("");

      setFiles({});

      setFormData(initialFormData);

      setCurrentStep(0);
      window.scrollTo({ top: 0, behavior: "smooth" });

    } catch (error) {
      console.error("Registration submission failed:", error.message);
      showNotification(error.message || "Unable to submit. Please try again.");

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
        return <AddressDetails {...sectionProps} setFormData={setFormData} />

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
      {notification && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            top: "20px",
            right: "20px",
            zIndex: 9999,
            width: "min(390px, calc(100vw - 32px))",
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
            padding: "14px 14px 14px 16px",
            borderRadius: "10px",
            background: "#ffffff",
            color: "#172033",
            borderLeft: `4px solid ${notification.type === "success" ? "#16a34a" : "#dc2626"}`,
            boxShadow: "0 8px 28px rgba(15, 23, 42, 0.18)",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              flex: "0 0 auto",
              width: "22px",
              height: "22px",
              display: "grid",
              placeItems: "center",
              borderRadius: "50%",
              background: notification.type === "success" ? "#dcfce7" : "#fee2e2",
              color: notification.type === "success" ? "#15803d" : "#b91c1c",
              fontWeight: 700,
            }}
          >
            {notification.type === "success" ? "✓" : "!"}
          </span>
          <p style={{ flex: 1, margin: "1px 0 0", lineHeight: 1.5, fontSize: "14px" }}>
            {notification.message}
          </p>
          <button
            type="button"
            aria-label="Close notification"
            onClick={() => setNotification(null)}
            style={{
              flex: "0 0 auto",
              border: 0,
              background: "transparent",
              color: "#64748b",
              fontSize: "22px",
              lineHeight: 1,
              padding: "0 2px",
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
      )}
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
