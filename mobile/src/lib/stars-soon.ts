import { useEffect, useRef } from "react";

/** How often a screen reads itself again while the stars are on their way, and how many times at most (a minute). */
const EVERY_MS = 2_000;
const TRIES = 30;

/**
 * While the stars only wait for the video service to say that both have left the call
 * (plans/125-stars-at-once.md), the screen reads itself again every two seconds, a minute at most:
 * the stars come by themselves. `soon`: the server says they are seconds away. `reads`: a number
 * that goes up with every reading of the screen, so the next look is timed from the last answer.
 */
export function useStarsSoon(soon: boolean, reads: number, load: () => void) {
  const tries = useRef(0);
  useEffect(() => {
    if (!soon) {
      tries.current = 0;
      return;
    }
    if (tries.current >= TRIES) return;
    const timer = setTimeout(() => {
      tries.current++;
      load();
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [soon, reads, load]);
}
