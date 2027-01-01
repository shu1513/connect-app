"use client";

import { startTransition, useEffect } from "react";
import { messagesShownAction } from "./actions";

/**
 * Tells the server that this person's browser has shown the app's notices, once their side of the Messages page is
 * really on the screen and in front. The page itself never writes while it is drawn: a page can be drawn without
 * anybody looking at it (when a browser fetches it ahead of a click, or in a tab in the background), and that must
 * not count as having read anything. The server then draws the page again, so the number in the top bar and the
 * bold line follow at once (plans/202, rule D2). Draws nothing.
 */
export function MessagesShown({ shownIds }: { shownIds: string[] }) {
  // The ids as one string: the effect runs again only when the messages on the page are other ones.
  const shown = shownIds.join(",");
  useEffect(() => {
    const tell = () => {
      if (document.visibilityState !== "visible") return;
      // A server action called from an effect goes inside a transition (this Next.js version's guide on server actions).
      // If the telling fails, the messages simply stay marked as new until the next visit.
      startTransition(() => {
        messagesShownAction(shown.split(",")).catch(() => undefined);
      });
    };
    tell();
    // A tab that was drawn in the background says so when the person comes to it.
    document.addEventListener("visibilitychange", tell);
    return () => document.removeEventListener("visibilitychange", tell);
  }, [shown]);
  return null;
}
