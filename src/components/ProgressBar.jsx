
import React from "react";

export default function ProgressBar({
  currentStep,
  steps,
}) {
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <section className="progress-card">
      <div className="progress-info">
        <span>
          Step {currentStep + 1} of {steps.length}
        </span>

        <strong>{Math.round(progress)}% completed</strong>
      </div>

      <div className="progress-track">
        <div
          className="progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="step-labels">
        <span>{steps[currentStep]}</span>
        <span>
          {steps.length - currentStep - 1} steps remaining
        </span>
      </div>
    </section>
  );
}
