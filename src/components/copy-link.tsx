"use client";

import { useEffect, useState } from "react";

/** For how long the button says "Copied". */
const COPIED_MS = 2000;

/**
 * "Copy your link" (plans/70-open-times-calendar.md, choices L to N): puts the full address of a
 * host's own page on the clipboard, ready to paste into a bio. When the browser refuses to copy,
 * the address is written out beside the button, to select and copy by hand. So the button works
 * the same wherever it stands, also where the page itself shows only the short "/h/handle".
 *
 * Also the "Copy link" of the note about Google inside another app's browser
 * (plans/73-google-in-app-browsers.md, choice F): with no address given it copies the address of the page it
 * stands on, read at the moment of the press, and says the words it is given.
 */
export function CopyLink({ address, label = "Copy your link", notCopied = "Could not copy. Your link:" }: { address?: string; label?: string; notCopied?: string }) {
  // A new object with every press: a second press while "Copied" still shows starts the two seconds again.
  const [state, setState] = useState<{ said: "ready" | "copied" } | { said: "refused"; link: string }>({ said: "ready" });

  useEffect(() => {
    if (state.said !== "copied") return;
    const timer = setTimeout(() => setState({ said: "ready" }), COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    const link = address ?? window.location.href;
    try {
      // Not there at all on a page that was not loaded safely (plain http): that is a refusal too.
      await navigator.clipboard.writeText(link);
      setState({ said: "copied" });
    } catch {
      setState({ said: "refused", link });
    }
  }

  return (
    <>
      <button type="button" onClick={copy} className="rounded border border-neutral-500 px-3 py-1.5 text-sm" data-copy-link>
        {state.said === "copied" ? "Copied" : label}
      </button>{" "}
      {/* Always there, so a screen reader says what appears in it. */}
      <span role="status" data-copy-link-said>
        {state.said === "copied" && <span className="sr-only">Copied</span>}
        {state.said === "refused" && (
          <>
            {notCopied} <span className="select-all break-all">{state.link}</span>
          </>
        )}
      </span>
    </>
  );
}
