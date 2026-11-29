
import React from "react";

export default function CabTransportation({ formData, handleChange }) {
  return (
    <div className="form-grid">
      {/* Pickup Point */}
      <div className="field-group">
        <label htmlFor="pickupPoint">
          CAB Pickup Point <span>*</span>
        </label>

        <input
          id="pickupPoint"
          name="pickupPoint"
          type="text"
          placeholder="Enter your preferred pickup point"
          value={formData.pickupPoint}
          onChange={handleChange}
          maxLength={150}
          required
        />
      </div>

      {/* Distance */}
      <div className="field-group">
        <label htmlFor="cabDistance">
          Distance from Workplace (KM) <span>*</span>
        </label>

        <input
          id="cabDistance"
          name="cabDistance"
          type="number"
          placeholder="Enter distance in kilometres"
          value={formData.cabDistance}
          onChange={handleChange}
          min="0.1"
          max="500"
          step="0.1"
          required
        />

        <small className="field-hint">
          Enter the approximate one-way distance in kilometres.
        </small>
      </div>
    </div>
  );
}
