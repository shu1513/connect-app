"use client";

import { useEffect } from "react";

/**
 * Opens the part of the Hosting page that the address names after "#" (plans/183-hosting-rows-open-in-place.md):
 * "/host#paid" from the home page, "/host#membership" from an email. The browser has already scrolled to the part's
 * row; this opens it. Draws nothing.
 */
export function OpenPart() {
  useEffect(() => {
    const open = () => {
      const part = document.getElementById(location.hash.slice(1));
      const fold = part?.hasAttribute("data-part") ? part.querySelector("details") : null;
      if (fold) fold.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
