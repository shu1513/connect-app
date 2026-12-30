"use client";

import { useEffect } from "react";

/**
 * Brings one part of the Hosting page to the top of the screen and hands it the keyboard: for a step that sends
 * her to ANOTHER part than the one she pressed in ("My photo" after an unlinking that took her photo with it; the
 * founder, 30 December 2026). The part's own look, an outline that fades once, is the style's (`warm.partLit`).
 * Draws nothing.
 */
export function ShowPart({ id }: { id: string }) {
  useEffect(() => {
    const part = document.getElementById(id);
    if (!part) return;
    // To the top, not the middle: on a phone the buttons under the heading must stay on the screen.
    part.scrollIntoView({ block: "start" });
    part.querySelector("summary")?.focus({ preventScroll: true });
  }, [id]);
  return null;
}
