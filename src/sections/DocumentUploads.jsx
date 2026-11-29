
import React, { useEffect, useState } from "react";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SIZE = 15 * 1024 * 1024;

const DOCUMENTS = [
  {
    id: "aadhaarCard",
    title: "Aadhaar Card",
    description: "Upload a clear copy of your Aadhaar Card",
    required: true,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "panCard",
    title: "PAN Card",
    description: "Upload a clear copy of your PAN Card",
    required: true,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "tenthMarksCard",
    title: "10th Marks Card",
    description: "Upload your 10th standard marks card",
    required: true,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "twelfthMarksCard",
    title: "12th Marks Card",
    description: "Upload your 12th standard marks card",
    required: false,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "degreeDiplomaCertificate",
    title: "Degree / Diploma Certificate",
    description: "Upload your degree or diploma certificate",
    required: false,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "passportPhoto",
    title: "Passport Size Photo",
    description: "Upload a recent passport-size photograph",
    required: true,
    accept: ".jpg,.jpeg,.png",
    types: ["image/jpeg", "image/png"],
  },
  {
    id: "bankProof",
    title: "Bank Passbook",
    description: "Upload the first page of your passbook or a cancelled cheque",
    required: true,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "graduationMarksheets",
    title: "Graduation Marksheets",
    description: "Upload your graduation marksheets",
    required: false,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
  {
    id: "policeVerification",
    title: "Police Verification",
    description: "Upload your Police Verification",
    required: true,
    accept: ".pdf,.jpg,.jpeg,.png",
    types: ["application/pdf", "image/jpeg", "image/png"],
  },
];

export default function DocumentUploads({
  files,
  handleFileChange,
  removeFile,
}) {
  const [previews, setPreviews] = useState({});

  useEffect(() => {
    const nextPreviews = {};

    Object.entries(files).forEach(([id, file]) => {
      if (file && file.type?.startsWith("image/")) {
        nextPreviews[id] = URL.createObjectURL(file);
      }
    });

    setPreviews(nextPreviews);

    return () => {
      Object.values(nextPreviews).forEach((url) =>
        URL.revokeObjectURL(url)
      );
    };
  }, [files]);

  const totalSize = Object.values(files).reduce(
    (total, file) => total + (file?.size || 0),
    0
  );

  const uploadedCount = DOCUMENTS.filter((doc) => files[doc.id]).length;

  const mandatoryCount = DOCUMENTS.filter(
    (doc) => doc.required
  ).length;

  const uploadedMandatoryCount = DOCUMENTS.filter(
    (doc) => doc.required && files[doc.id]
  ).length;

  return (
    <div className="documents-section">
      <div className="documents-intro">
        <p>
          Six documents are mandatory. The remaining three are optional.
          Accepted formats are PDF, JPG, JPEG and PNG.
          Passport photo must be an image.
        </p>

        <div className="documents-summary">
          <span>
            {uploadedMandatoryCount} of {mandatoryCount} mandatory uploaded
          </span>
          <span>
            {uploadedCount} of {DOCUMENTS.length} total selected
          </span>
          <span>
            {(totalSize / (1024 * 1024)).toFixed(2)} MB of 15 MB
          </span>
        </div>

        <div className="documents-progress-track">
          <div
            className="documents-progress-fill"
            style={{
              width: `${(uploadedMandatoryCount / mandatoryCount) * 100}%`,
            }}
          />
        </div>
      </div>

      <div className="documents-grid">
        {DOCUMENTS.map((doc, index) => {
          const file = files[doc.id];

          return (
            <div className="document-card" key={doc.id}>
              <div className="document-card-heading">
                <span className="document-number">{index + 1}</span>

                <div>
                  <h3>
                    {doc.title}{" "}
                    {doc.required ? (
                      <span>*</span>
                    ) : (
                      <small className="field-hint">Optional</small>
                    )}
                  </h3>

                  <p>{doc.description}</p>
                </div>
              </div>

              {!file ? (
                <label className="document-upload-area">
                  <span className="document-upload-icon">＋</span>
                  <strong>Choose file</strong>
                  <span>
                    {doc.accept.includes(".pdf")
                      ? "PDF, JPG or PNG"
                      : "JPG or PNG"}
                  </span>

                  <input
                    type="file"
                    accept={doc.accept}
                    onChange={(event) =>
                      handleFileChange(event, doc.id, doc.types)
                    }
                  />
                </label>
              ) : (
                <div className="document-file-preview">
                  {file.type?.startsWith("image/") && previews[doc.id] ? (
                    <img
                      className="document-image-preview"
                      src={previews[doc.id]}
                      alt={`${doc.title} preview`}
                    />
                  ) : (
                    <div className="document-pdf-preview">
                      <span>PDF</span>
                    </div>
                  )}

                  <div className="document-file-details">
                    <strong title={file.name}>{file.name}</strong>
                    <span>
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                    <span className="document-selected-label">
                      File selected
                    </span>
                  </div>

                  <div className="document-file-actions">
                    <label className="document-replace-btn">
                      Replace
                      <input
                        type="file"
                        accept={doc.accept}
                        onChange={(event) =>
                          handleFileChange(event, doc.id, doc.types)
                        }
                      />
                    </label>

                    <button
                      type="button"
                      className="document-remove-btn"
                      onClick={() => removeFile(doc.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="documents-size-note">
        Maximum 5 MB per file and 15 MB total.
        Six mandatory documents must be uploaded.
        Optional documents can be submitted later.
      </p>
    </div>
  );
}
