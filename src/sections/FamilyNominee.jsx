
import React from "react";

export default function FamilyNominee({ formData, handleChange }) {
  const today = new Date().toISOString().split("T")[0];

  return (
    <div className="form-grid">
      {/* Father's Details */}
      <div className="field-group">
        <label htmlFor="fatherName">
          Father's Name (As per Aadhaar) <span>*</span>
        </label>
        <input
          id="fatherName"
          name="fatherName"
          type="text"
          placeholder="Enter father's full name"
          value={formData.fatherName}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="fatherDOB">
          Father's Date of Birth <span>*</span>
        </label>
        <input
          id="fatherDOB"
          name="fatherDOB"
          type="date"
          max={today}
          value={formData.fatherDOB}
          onChange={handleChange}
          required
        />
      </div>

      {/* Mother's Details */}
      <div className="field-group">
        <label htmlFor="motherName">
          Mother's Name (As per Aadhaar) <span>*</span>
        </label>
        <input
          id="motherName"
          name="motherName"
          type="text"
          placeholder="Enter mother's full name"
          value={formData.motherName}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="motherDOB">
          Mother's Date of Birth <span>*</span>
        </label>
        <input
          id="motherDOB"
          name="motherDOB"
          type="date"
          max={today}
          value={formData.motherDOB}
          onChange={handleChange}
          required
        />
      </div>

      {/* Spouse Details - Married Applicants Only */}
      {formData.maritalStatus === "Married" && (
        <>
          <div className="field-group">
            <label htmlFor="spouseName">
              Spouse's Name (As per Aadhaar) <span>*</span>
            </label>
            <input
              id="spouseName"
              name="spouseName"
              type="text"
              placeholder="Enter spouse's full name"
              value={formData.spouseName}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="spouseDOB">
              Spouse's Date of Birth <span>*</span>
            </label>
            <input
              id="spouseDOB"
              name="spouseDOB"
              type="date"
              max={today}
              value={formData.spouseDOB}
              onChange={handleChange}
              required
            />
          </div>
        </>
      )}

      {/* Nominee Details */}
      <div className="field-group">
        <label htmlFor="nomineeName">
          Nominee's Name (As per Aadhaar) <span>*</span>
        </label>
        <input
          id="nomineeName"
          name="nomineeName"
          type="text"
          placeholder="Enter nominee's full name"
          value={formData.nomineeName}
          onChange={handleChange}
          required
        />
      </div>

      <div className="field-group">
        <label htmlFor="nomineeRelationship">
          Relationship with Nominee <span>*</span>
        </label>
        <select
          id="nomineeRelationship"
          name="nomineeRelationship"
          value={formData.nomineeRelationship}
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
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="field-group">
        <label htmlFor="nomineeDOB">
          Nominee's Date of Birth <span>*</span>
        </label>
        <input
          id="nomineeDOB"
          name="nomineeDOB"
          type="date"
          max={today}
          value={formData.nomineeDOB}
          onChange={handleChange}
          required
        />
      </div>
    </div>
  );
}
