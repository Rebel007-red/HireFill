
import React from "react";

export default function FormNavigation({
  currentStep,
  totalSteps,
  onPrevious,
  onNext,
  submitting = false,
}) {
  const isLastStep = currentStep === totalSteps - 1;

  return (
    <div className="form-actions">
      <button
        type="button"
        className="previous-btn"
        onClick={onPrevious}
        disabled={currentStep === 0 || submitting}
      >
        Previous
      </button>

      <button
        type="button"
        className="next-btn"
        onClick={onNext}
        disabled={submitting}
      >
        {submitting
          ? "Submitting..."
          : isLastStep
            ? "Submit Application"
            : "Next Step"}
      </button>
    </div>
  );
}
