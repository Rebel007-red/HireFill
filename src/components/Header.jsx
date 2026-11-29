
import React from "react";

export default function Header() {
  return (
    <header className="top-header">
      <div className="brand">
        <div className="brand-icon">R</div>
        <div>
          <h2>Registration Portal</h2>
          <p>Applicant Registration System</p>
        </div>
      </div>

      <span className="secure-label">
        ● Secure Registration
      </span>
    </header>
  );
}
