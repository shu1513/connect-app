"use client";

import { useEffect, useRef, useState } from "react";
import { SHARE_LINK_COPIED_MS, SHARE_LINK_WORDS, shareOrCopy } from "@/lib/share-link";

/** For how long the copy-only button says "Copied". */
const COPIED_MS = 2000;

/**
 * The "Copy link" of the note about Google inside another app's browser (plans/73-google-in-app-browsers.md,
 * choice F): it only copies. With no address given it copies the address of the page it stands on, read at the
 * moment of the press. When the browser refuses to copy, the address is written out beside the button, to select
 * and copy by hand. It never opens a share menu (plans/74-share-your-link.md, choice G).
 */
export function CopyLink({ address, label, notCopied }: { address?: string; label: string; notCopied: string }) {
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

/**
 * "Share your link" (plans/74-share-your-link.md): the full address of a host's own page, handed to the browser's
 * share menu where it offers one, and copied where it offers none or sharing fails. When copying is refused too,
 * the address is written out beside the button. The rule is `shareOrCopy` in src/lib/share-link.ts. The pages put
 * the tip line under it.
 */
export function ShareLink({ address }: { address: string }) {
  // A new object with every press: a second copy while the sentence still shows starts its four seconds again.
  const [state, setState] = useState<{ said: "nothing" | "copied" | "refused" }>({ said: "nothing" });
  // A second press while the share menu is still open is not a failure of sharing: it is left alone.
  const busy = useRef(false);

  useEffect(() => {
    if (state.said !== "copied") return;
    const timer = setTimeout(() => setState({ said: "nothing" }), SHARE_LINK_COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function press() {
    if (busy.current) return;
    busy.current = true;
    try {
      const outcome = await shareOrCopy(address, {
        // Only the address, with no sentence in front of it, as the phone apps share it (choice B).
        share: typeof navigator.share === "function" ? (url) => navigator.share({ url }) : undefined,
        // Not there at all on a page that was not loaded safely (plain http): that is a refusal too.
        copy: (link) => navigator.clipboard.writeText(link),
      });
      // Shared, or the menu closed: nothing is said, and what stood there before stays.
      if (outcome === "copied" || outcome === "refused") setState({ said: outcome });
    } finally {
      busy.current = false;
    }
  }

  return (
    <>
      <button type="button" onClick={press} className="rounded border border-neutral-500 px-3 py-1.5 text-sm" data-share-link>
        {SHARE_LINK_WORDS.button}
      </button>{" "}
      {/* Always there, so a screen reader says what appears in it. */}
      <span role="status" data-share-link-said>
        {state.said === "copied" && SHARE_LINK_WORDS.copied}
        {state.said === "refused" && (
          <>
            {SHARE_LINK_WORDS.notCopied} <span className="select-all break-all">{address}</span>
          </>
        )}
      </span>
    </>
  );
}
