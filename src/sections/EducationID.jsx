
import React from "react";

export default function EducationID({ formData, handleChange }) {
  const currentYear = new Date().getFullYear();

  const qualifications = [
    "10th",
    "12th",
    "ITI",
    "Diploma",
    "Graduate",
    "Post Graduate",
    "Other",
  ];

  const bloodGroups = [
    "A+",
    "A-",
    "B+",
    "B-",
    "O+",
    "O-",
    "AB+",
    "AB-",
  ];

  return (
    <div className="form-grid">
      {/* Qualification */}
      <div className="field-group">
        <label htmlFor="qualification">
          Highest Qualification <span>*</span>
        </label>

        <select
          id="qualification"
          name="qualification"
          value={formData.qualification}
          onChange={handleChange}
          required
        >
          <option value="">Select Qualification</option>
          {qualifications.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      {/* Stream */}
      <div className="field-group">
        <label htmlFor="stream">
          Stream / Specialization <span>*</span>
        </label>

        <input
          id="stream"
          name="stream"
          type="text"
          placeholder="e.g. Mechanical, Computer Science"
          value={formData.stream}
          onChange={handleChange}
          maxLength={100}
          required
        />
      </div>

      {/* Passout Year */}
      <div className="field-group">
        <label htmlFor="passoutYear">
          Passout Year <span>*</span>
        </label>

        <select
          id="passoutYear"
          name="passoutYear"
          value={formData.passoutYear}
          onChange={handleChange}
          required
        >
          <option value="">Select Passout Year</option>

          {Array.from(
            { length: 60 },
            (_, index) => currentYear - index
          ).map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>

      {/* Aadhaar */}
      <div className="field-group">
        <label htmlFor="aadhaarNumber">
          Aadhaar Number <span>*</span>
        </label>

        <input
          id="aadhaarNumber"
          name="aadhaarNumber"
          type="text"
          inputMode="numeric"
          placeholder="Enter 12-digit Aadhaar number"
          value={formData.aadhaarNumber}
          onChange={handleChange}
          maxLength={12}
          required
        />
      </div>

      {/* PAN */}
      <div className="field-group">
        <label htmlFor="panNumber">
          PAN Number <span>*</span>
        </label>

        <input
          id="panNumber"
          name="panNumber"
          type="text"
          placeholder="e.g. ABCDE1234F"
          value={formData.panNumber}
          onChange={handleChange}
          maxLength={10}
          style={{ textTransform: "uppercase" }}
          required
        />
      </div>

      {/* Blood Group */}
      <div className="field-group">
        <label htmlFor="bloodGroup">
          Blood Group <span>*</span>
        </label>

        <select
          id="bloodGroup"
          name="bloodGroup"
          value={formData.bloodGroup}
          onChange={handleChange}
          required
        >
          <option value="">Select Blood Group</option>

          {bloodGroups.map((group) => (
            <option key={group} value={group}>
              {group}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
