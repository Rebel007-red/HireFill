
import React from "react";

export default function EmergencyContact({ formData, handleChange }) {
  return (
    <div className="form-grid">
      {/* Contact Name */}
      <div className="field-group">
        <label htmlFor="emergencyName">
          Emergency Contact Name <span>*</span>
        </label>

        <input
          id="emergencyName"
          name="emergencyName"
          type="text"
          placeholder="Enter contact person's full name"
          value={formData.emergencyName}
          onChange={handleChange}
          maxLength={100}
          required
        />
      </div>

      {/* Relationship */}
      <div className="field-group">
        <label htmlFor="emergencyRelationship">
          Relationship <span>*</span>
        </label>

        <select
          id="emergencyRelationship"
          name="emergencyRelationship"
          value={formData.emergencyRelationship}
          onChange={handleChange}
          required
        >
          <option value="">Select Relationship</option>
          <option value="Father">Father</option>
          <option value="Mother">Mother</option>
          <option value="Spouse">Spouse</option>
          <option value="Son">Son</option>
          <option value="Daughter">Daughter</option>
          <option value="Brother">Brother</option>
          <option value="Sister">Sister</option>
          <option value="Friend">Friend</option>
          <option value="Relative">Other Relative</option>
          <option value="Other">Other</option>
        </select>
      </div>

      {/* Phone Number */}
      <div className="field-group">
        <label htmlFor="emergencyPhone">
          Emergency Contact Phone Number <span>*</span>
        </label>

        <input
          id="emergencyPhone"
          name="emergencyPhone"
          type="tel"
          inputMode="numeric"
          placeholder="Enter 10-digit mobile number"
          value={formData.emergencyPhone}
          onChange={handleChange}
          maxLength={10}
          required
        />
      </div>
    </div>
  );
}
