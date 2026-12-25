"use client";

import { useEffect, useRef } from "react";
import { autoRefundSeenAction, autoRefundShownAction } from "@/app/auto-refund/actions";

/**
 * The home row "Sam requested and got an automatic refund" (plans/177-automatic-refund-row-and-my-calls.md, part 1)
 * is shown on two looks at her home page at most. The page itself never writes while it is drawn; these two parts
 * do, from a real browser, and they draw nothing.
 */

/**
 * Tells the server that her home page is in front of her with these rows on it: once when it opens in a tab she is
 * looking at, and once each time she comes back to the tab. Never on a timer: a page left open is one look. The
 * server counts a look within the hour after the last as the same one. If the telling fails, the next look tells.
 */
export function AutoRefundShown({ callIds }: { callIds: string[] }) {
  const ids = callIds.join(",");
  const told = useRef("");
  useEffect(() => {
    if (ids === "") return;
    const tell = () => {
      if (document.visibilityState !== "visible") return;
      autoRefundShownAction(ids.split(",")).catch(() => {});
    };
    // Once for these rows, also when the effect is run twice (as it is while developing).
    if (told.current !== ids) {
      told.current = ids;
      tell();
    }
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [ids]);
  return null;
}

/**
 * Stands inside the notice on the call's page, for the call's host alone. Once the notice itself is on her screen
 * (not merely somewhere on a long page), the row has done its work and is put away.
 */
export function AutoRefundSeen({ callId }: { callId: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const here = mark.current;
    if (!here) return;
    let told = false;
    const watch = new IntersectionObserver((entries) => {
      if (told || document.visibilityState !== "visible" || !entries.some((entry) => entry.isIntersecting)) return;
      told = true;
      watch.disconnect();
      autoRefundSeenAction(callId).catch(() => {});
    });
    watch.observe(here);
    return () => watch.disconnect();
  }, [callId]);
  return <span ref={mark} aria-hidden="true" data-auto-refund-seen={callId} />;
}
