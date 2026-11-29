
import React from "react";

export default function InterviewDetails({
  formData,
  handleChange,
  recruiters,
  recruiterLoading,
  recruiterError,
}) {
  return (
    <div className="form-grid">
      <div className="field-group">
        <label htmlFor="recruiterName">
          Recruiter Name <span>*</span>
        </label>

        <select
          id="recruiterName"
          name="recruiterName"
          value={formData.recruiterName}
          onChange={handleChange}
          required
          disabled={recruiterLoading || recruiters.length === 0}
        >
          <option value="">
            {recruiterLoading
              ? "Loading recruiters..."
              : recruiters.length === 0
                ? "No active recruiters available"
                : "Select Recruiter"}
          </option>

          {recruiters.map((recruiter) => (
            <option key={recruiter.id} value={recruiter.id}>
              {recruiter.name}
            </option>
          ))}
        </select>

        {recruiterError && (
          <p className="error-message">{recruiterError}</p>
        )}
      </div>

      <div className="field-group">
        <label htmlFor="interviewDate">
          Interview Date <span>*</span>
        </label>

        <input
          id="interviewDate"
          name="interviewDate"
          type="date"
          value={formData.interviewDate}
          onChange={handleChange}
          required
        />
      </div>
    </div>
  );
}
