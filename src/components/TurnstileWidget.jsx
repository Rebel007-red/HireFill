
import React, { useEffect, useRef } from "react";

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export default function TurnstileWidget({ onVerify }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const renderWidget = () => {
      if (
        cancelled ||
        !containerRef.current ||
        !window.turnstile ||
        widgetIdRef.current !== null
      ) {
        return;
      }

      widgetIdRef.current = window.turnstile.render(
        containerRef.current,
        {
          sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
          action: "registration_submit",
          theme: "light",
          callback: (token) => onVerify(token),
          "expired-callback": () => onVerify(""),
          "error-callback": () => onVerify(""),
        }
      );
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.querySelector(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );

      if (!script) {
        script = document.createElement("script");
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      script.addEventListener("load", renderWidget);
      script.addEventListener("error", () => onVerify(""));

      // Handles the case where the script loads before the listener.
      const check = window.setInterval(() => {
        if (window.turnstile) {
          window.clearInterval(check);
          renderWidget();
        }
      }, 200);

      return () => {
        cancelled = true;
        window.clearInterval(check);
        script.removeEventListener("load", renderWidget);
      };
    }

    return () => {
      cancelled = true;

      if (
        widgetIdRef.current !== null &&
        window.turnstile
      ) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [onVerify]);

  return (
    <div className="turnstile-container">
      <p className="field-hint">
        Complete the security verification before submitting.
      </p>
      <div ref={containerRef} />
    </div>
  );
}
