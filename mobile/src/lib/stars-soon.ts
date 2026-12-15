import { useEffect } from "react";

/** How often a screen reads itself again while the stars are on their way, and how many times at most (a minute). */
const EVERY_MS = 2_000;
const TRIES = 30;

/**
 * While the stars only wait for the video service to say that both have left the call
 * (plans/125-stars-at-once.md), the screen reads itself again every two seconds, a minute at most:
 * the stars come by themselves. `soon`: the server says they are seconds away. The looks go by the
 * clock, not by the last answer: one look that does not get through does not end them.
 */
export function useStarsSoon(soon: boolean, load: () => void) {
  useEffect(() => {
    if (!soon) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      if (tries >= TRIES) clearInterval(timer);
      load();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [soon, load]);
}
