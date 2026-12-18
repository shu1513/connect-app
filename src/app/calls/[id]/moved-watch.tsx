"use client";

import { useEffect } from "react";

/**
 * A call's page that is left open notices when the call was moved to another time
 * (plans/131-propose-all-free-times.md, part 2): once a minute while the tab is in front, and when the person comes
 * back to it, it asks where the call stands (our own record, nothing at Stripe), and loads the page again when the
 * start is no longer the one it was drawn with. The countdown and the room then run on the new time.
 *
 * It loads the page again for a call that was cancelled, too: the page then says so, and "Add to calendar" is
 * gone from it (plans/145, part 2a). (A call that is running cannot be cancelled, so nobody is put out of the
 * room by this.)
 */
export function MovedWatch({ callId, startsAt }: { callId: string; startsAt: string }) {
  useEffect(() => {
    let left = false;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/calls/${callId}/live`, { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { startsAt?: string; cancelled?: boolean };
        if (!left && (body.cancelled || (body.startsAt && Date.parse(body.startsAt) !== Date.parse(startsAt)))) window.location.reload();
      } catch {
        // The next look tries again.
      }
    };
    const timer = setInterval(() => void look(), 60_000);
    const back = () => void look();
    document.addEventListener("visibilitychange", back);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [callId, startsAt]);
  return null;
}
