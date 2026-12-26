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
  // The rows told of in this look. A row that arrives while the page stays open is told of alone: the others have
  // not been looked at again, and must not use up their second showing.
  const told = useRef(new Set<string>());
  useEffect(() => {
    if (ids === "") return;
    const all = ids.split(",");
    const tell = (which: string[]) => {
      if (which.length === 0 || document.visibilityState !== "visible") return;
      for (const id of which) told.current.add(id);
      autoRefundShownAction(which).catch(() => {
        for (const id of which) told.current.delete(id);
      });
    };
    tell(all.filter((id) => !told.current.has(id)));
    // Coming back to the tab is a new look, at every row.
    const back = () => {
      if (document.visibilityState !== "visible") return;
      told.current = new Set();
      tell(all);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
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
    let inView = false;
    const tell = () => {
      if (told || !inView || document.visibilityState !== "visible") return;
      told = true;
      autoRefundSeenAction(callId).catch(() => {
        told = false;
      });
    };
    const watch = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      tell();
    });
    watch.observe(here);
    // A page opened in a tab behind another: told once she comes to it.
    document.addEventListener("visibilitychange", tell);
    return () => {
      watch.disconnect();
      document.removeEventListener("visibilitychange", tell);
    };
  }, [callId]);
  return <span ref={mark} aria-hidden="true" data-auto-refund-seen={callId} />;
}
