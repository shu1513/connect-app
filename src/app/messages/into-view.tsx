"use client";

import { useEffect } from "react";

/**
 * A Messages page opened for one proposal ("?proposal=<id>" in its address: coming back from logging in, from the
 * identity check, or after "None of these work") begins at that proposal's message. Only when the page is opened:
 * a time pressed later changes the address too, and the page must stay where the person is looking. Draws nothing.
 */
export function IntoView() {
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("proposal");
    if (id) document.getElementById(`proposal-${id}`)?.scrollIntoView({ block: "start" });
  }, []);
  return null;
}
