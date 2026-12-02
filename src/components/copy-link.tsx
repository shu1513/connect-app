"use client";

import { useEffect, useState } from "react";

/** For how long the button says "Copied". */
const COPIED_MS = 2000;

/**
 * "Copy your link" (plans/70-open-times-calendar.md, choices L to N): puts the full address of a
 * host's own page on the clipboard, ready to paste into a bio. When the browser refuses to copy,
 * the address is written out beside the button, to select and copy by hand. So the button works
 * the same wherever it stands, also where the page itself shows only the short "/h/handle".
 */
export function CopyLink({ address }: { address: string }) {
  // A new object with every press: a second press while "Copied" still shows starts the two seconds again.
  const [state, setState] = useState<{ said: "ready" | "copied" | "refused" }>({ said: "ready" });

  useEffect(() => {
    if (state.said !== "copied") return;
    const timer = setTimeout(() => setState({ said: "ready" }), COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      // Not there at all on a page that was not loaded safely (plain http): that is a refusal too.
      await navigator.clipboard.writeText(address);
      setState({ said: "copied" });
    } catch {
      setState({ said: "refused" });
    }
  }

  return (
    <>
      <button type="button" onClick={copy} className="rounded border border-neutral-500 px-3 py-1.5 text-sm" data-copy-link>
        {state.said === "copied" ? "Copied" : "Copy your link"}
      </button>{" "}
      {/* Always there, so a screen reader says what appears in it. */}
      <span role="status" data-copy-link-said>
        {state.said === "copied" && <span className="sr-only">Copied</span>}
        {state.said === "refused" && (
          <>
            Could not copy. Your link: <span className="select-all">{address}</span>
          </>
        )}
      </span>
    </>
  );
}
