"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How often the page reads itself again while the call's record is on its way, and how often at most. */
const EVERY_MS = 1_000;
const TRIES = 15;

/**
 * Drawn on "Next call with …" while it is not known yet whether the call took place: the call is over, and the
 * video service has not said that both have left it, a second or two (plans/157-next-call-first.md). It shows
 * nothing and says nothing; the page reads itself again every second. Once the record is there the page draws her
 * calendar, or sends the person on. If it does not come, the person is sent on to the call's page (`onward`),
 * where the stars wait the same way.
 */
export function NextSoon({ onward }: { onward: string }) {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      if (tries >= TRIES) {
        clearInterval(timer);
        router.replace(onward);
      } else router.refresh();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router, onward]);
  return <span hidden data-next-call="soon" />;
}
