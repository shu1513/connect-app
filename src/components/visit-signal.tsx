"use client";

import { useEffect, useRef } from "react";

/**
 * Tells the server that a host's page was opened (plans/72-page-visits.md, part 1). It draws nothing. The page
 * itself never writes while it is drawn; this is the part that does, from a real browser, so a robot that only
 * fetches the page is never counted.
 *
 * The signal is sent only once the page is really in front of the visitor (choice F): a page the browser loads
 * ahead of time, or one in a tab that is never looked at, sends nothing until it is shown. One small POST with the
 * handle. Not sent twice for one opening, not tried again when it fails, and it never holds up the page. Drawn
 * with the handle as its `key`, so going on to another host's page counts there.
 */
export function VisitSignal({ handle }: { handle: string }) {
  const sent = useRef(false);
  useEffect(() => {
    const stop = () => {
      document.removeEventListener("visibilitychange", send);
      document.removeEventListener("prerenderingchange", send);
    };
    function send() {
      // (`prerendering`: a page loaded ahead of time, in the browsers that say so.)
      if (sent.current || document.visibilityState !== "visible" || (document as { prerendering?: boolean }).prerendering) return;
      sent.current = true;
      stop();
      fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle }), keepalive: true }).catch(() => {});
    }
    document.addEventListener("visibilitychange", send);
    document.addEventListener("prerenderingchange", send);
    send();
    return stop;
  }, [handle]);
  return null;
}
