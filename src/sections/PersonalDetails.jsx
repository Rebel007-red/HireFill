
import React from "react";

export default function PersonalDetails({
  formData,
  handleChange,
}) {
  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="form-grid">
      <div className="field-group">
        <label htmlFor="fullName">
          Full Name (As per Aadhaar) <span>*</span>
        </label>

        <input
          id="fullName"
          name="fullName"
          type="text"
          placeholder="Enter your full name"
          value={formData.fullName}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="dateOfBirth">
          Date of Birth <span>*</span>
        </label>

        <input
          id="dateOfBirth"
          name="dateOfBirth"
          type="date"
          max={today}
          value={formData.dateOfBirth}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="gender">
          Gender <span>*</span>
        </label>

        <select
          id="gender"
          name="gender"
          value={formData.gender}
          onChange={handleChange}
          required
        >
          <option value="">Select Gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="field-group">
        <label htmlFor="phoneNumber">
          Phone Number <span>*</span>
        </label>

        <input
          id="phoneNumber"
          name="phoneNumber"
          type="tel"
          placeholder="Enter 10-digit mobile number"
          value={formData.phoneNumber}
          onChange={handleChange}
          maxLength={13}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="email">
          Email Address <span>*</span>
        </label>

        <input
          id="email"
          name="email"
          type="email"
          placeholder="example@email.com"
          value={formData.email}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="maritalStatus">
          Marital Status <span>*</span>
        </label>

        <select
          id="maritalStatus"
          name="maritalStatus"
          value={formData.maritalStatus}
          onChange={handleChange}
          required
        >
          <option value="">Select Marital Status</option>
          <option value="Unmarried">Unmarried</option>
          <option value="Married">Married</option>
        </select>
      </div>
    </div>
  );
}
