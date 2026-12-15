"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How often the page reads itself again while the stars are on their way, and for how long at most. */
const EVERY_MS = 2_000;
const TRIES = 30;

/**
 * Drawn while the stars only wait for the video service to say that both have left the call
 * (plans/125-stars-at-once.md): the page reads itself again every two seconds, for a minute at
 * most, so the stars come by themselves. It shows nothing. Once the stars are there the page no
 * longer draws this, and the asking ends.
 */
export function StarsSoon() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      if (tries >= TRIES) clearInterval(timer);
      if (document.visibilityState === "visible") router.refresh();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
