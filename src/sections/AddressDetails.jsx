
import React from "react";

export default function AddressDetails({ formData, handleChange }) {
  return (
    <div className="form-grid">
      {/* Permanent Address */}
      <div className="field-group address-field">
        <label htmlFor="permanentAddress">
          Permanent Address <span>*</span>
        </label>

        <textarea
          id="permanentAddress"
          name="permanentAddress"
          placeholder="Enter your complete permanent address"
          value={formData.permanentAddress}
          onChange={handleChange}
          rows={4}
          maxLength={500}
          required
        />
      </div>

      {/* Same as Permanent Address */}
      <div className="field-group address-checkbox">
        <label className="checkbox-label" htmlFor="sameAsPermanent">
          <input
            id="sameAsPermanent"
            name="sameAsPermanent"
            type="checkbox"
            checked={formData.sameAsPermanent}
            onChange={handleChange}
          />
          <span>Present address is same as permanent address</span>
        </label>
      </div>

      {/* Present Address */}
      <div className="field-group address-field">
        <label htmlFor="presentAddress">
          Present Address <span>*</span>
        </label>

        <textarea
          id="presentAddress"
          name="presentAddress"
          placeholder="Enter your complete present address"
          value={formData.presentAddress}
          onChange={handleChange}
          rows={4}
          maxLength={500}
          required
          disabled={formData.sameAsPermanent}
        />

        {formData.sameAsPermanent && (
          <small className="field-hint">
            Present address is copied from your permanent address.
          </small>
        )}
      </div>
    </div>
  );
}
