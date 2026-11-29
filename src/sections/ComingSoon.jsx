
import React from "react";

export default function ComingSoon({ title }) {
  return (
    <div className="coming-soon">
      <div className="coming-icon">✦</div>
      <h3>{title}</h3>
      <p>
        This section is being prepared.
        Your progress and previously entered information
        will remain saved while navigating.
      </p>
    </div>
  );
}
