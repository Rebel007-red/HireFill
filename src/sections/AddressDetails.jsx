import React, { useEffect } from "react";

const ADDRESS_FIELDS = [
  ["Street", "Street"],
  ["Village", "Village"],
  ["Post", "Post Office"],
  ["TalukCity", "Taluk / City"],
  ["District", "District"],
  ["State", "State"],
  ["PinCode", "PIN Code"],
];

export default function AddressDetails({
  formData,
  handleChange,
  setFormData,
}) {
  // Keep present address synchronized whenever permanent address changes
  // while "same as permanent" is selected.
  useEffect(() => {
    if (!formData.sameAsPermanent || !setFormData) return;

    setFormData((previous) => {
      const updates = {};

      ADDRESS_FIELDS.forEach(([suffix]) => {
        const permanentKey = `permanent${suffix}`;
        const presentKey = `present${suffix}`;

        if (previous[presentKey] !== previous[permanentKey]) {
          updates[presentKey] = previous[permanentKey];
        }
      });

      return Object.keys(updates).length
        ? { ...previous, ...updates }
        : previous;
    });
  }, [
    formData.sameAsPermanent,
    formData.permanentStreet,
    formData.permanentVillage,
    formData.permanentPost,
    formData.permanentTalukCity,
    formData.permanentDistrict,
    formData.permanentState,
    formData.permanentPinCode,
    setFormData,
  ]);

  const renderAddressFields = (type, disabled = false) => (
    <>
      {ADDRESS_FIELDS.map(([suffix, label]) => {
        const name = `${type}${suffix}`;
        const isPin = suffix === "PinCode";

        return (
          <div className="field-group" key={name}>
            <label htmlFor={name}>
              {label} <span>*</span>
            </label>

            <input
              id={name}
              name={name}
              type="text"
              placeholder={`Enter ${label.toLowerCase()}`}
              value={formData[name] || ""}
              onChange={handleChange}
              maxLength={isPin ? 6 : 150}
              required={!disabled}
              disabled={disabled}
              inputMode={isPin ? "numeric" : "text"}
              pattern={isPin ? "[0-9]{6}" : undefined}
            />
          </div>
        );
      })}
    </>
  );

  return (
    <div className="form-grid">
      <div className="address-section-heading">
        <h3>Permanent Address</h3>
      </div>

      {renderAddressFields("permanent")}

      <div className="field-group address-checkbox">
        <label className="checkbox-label" htmlFor="sameAsPermanent">
          <input
            id="sameAsPermanent"
            name="sameAsPermanent"
            type="checkbox"
            checked={Boolean(formData.sameAsPermanent)}
            onChange={handleChange}
          />
          <span>Present address is same as permanent address</span>
        </label>
      </div>

      <div className="address-section-heading">
        <h3>Present Address</h3>
      </div>

      {renderAddressFields(
        "present",
        Boolean(formData.sameAsPermanent)
      )}

      {formData.sameAsPermanent && (
        <small className="field-hint">
          Present address is automatically copied from your permanent address.
        </small>
      )}
    </div>
  );
}