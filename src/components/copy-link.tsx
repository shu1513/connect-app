"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SHARE_LINK_COPIED_MS, SHARE_LINK_WORDS, SHARE_PLACES, shareOrCopy } from "@/lib/share-link";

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

/** One line of the share menu: a name, and under it a small line that says what a press does. */
const MENU_LINE = "warm-focus flex min-h-11 w-full cursor-pointer flex-col items-start justify-center rounded-lg px-3 py-2 text-left hover:bg-[#fff7ed]";

/**
 * "Share your link" (plans/87-share-menu.md): a press opens Connect's own small menu for the full address of a
 * host's own page. "Copy link" copies it. Facebook opens Facebook's "write a post" with the link in it. Instagram,
 * TikTok and Linktree take no link from another website, so their lines copy it and open the service, and the
 * sentence beside the button says where to paste. "More…", on a phone or tablet whose browser has a share menu,
 * hands the link to that menu (the rule `shareOrCopy`, which was the whole button in plans/74-share-your-link.md).
 * When copying is refused, the address is written out beside the button. The services and the words are in
 * src/lib/share-link.ts. The pages put the tip line under the button.
 */
export function ShareLink({ address }: { address: string }) {
  const [open, setOpen] = useState(false);
  // Asked at the press that opens the menu, not while the page is drawn: the server cannot know it.
  const [more, setMore] = useState(false);
  // A new object with every press: a second copy while the sentence still shows starts its four seconds again.
  const [state, setState] = useState<{ said: "nothing" | "copied" | "refused" } | { said: "place"; words: string }>({ said: "nothing" });
  const menu = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Only "Link copied. Paste it in your bio." goes away again. A service's sentence stays, to be read when she
  // comes back from the other tab; the next press on the button takes it away.
  useEffect(() => {
    if (state.said !== "copied") return;
    const timer = setTimeout(() => setState({ said: "nothing" }), SHARE_LINK_COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  // The browser's own window: it lies over the whole page, keeps the keyboard inside, and closes on Escape.
  useEffect(() => {
    // Not a second time while it is open: browsers answer that with an error.
    if (open && !menu.current?.open) menu.current?.showModal();
  }, [open]);

  function press(event: React.MouseEvent<HTMLButtonElement>) {
    // Safari on a Mac does not put the keyboard on a button that is clicked with the mouse. The window hands the
    // keyboard back, when it closes, to whatever had it before: so the button takes it first.
    event.currentTarget.focus({ preventScroll: true });
    // "More…" only where the browser has a share menu and a finger is the main way of pointing (choice E): a
    // computer's share menu is the list the founder did not want.
    setMore(typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches);
    setState({ said: "nothing" });
    setOpen(true);
  }

  /** Closes the window the browser's way, which puts the keyboard back on the button; `onClose` then takes it away. */
  const close = () => menu.current?.close();

  /** Copies the address and says so: with a service's own sentence, or with the plain one. */
  async function copy(words?: string | null) {
    close();
    try {
      // Reached for at once, within the press: some browsers allow copying only then. Not there at all on a page
      // that was not loaded safely (plain http): that is a refusal too.
      await navigator.clipboard.writeText(address);
      setState(words ? { said: "place", words } : { said: "copied" });
    } catch {
      setState({ said: "refused" });
    }
  }

  /** A press on a service's line, also with the middle button of a mouse, which opens the link without a "click". */
  const choose = (said: string | null) => (said ? void copy(said) : close());

  async function shareMore() {
    close();
    const outcome = await shareOrCopy(address, {
      // Only the address, with no sentence in front of it, as the phone apps share it (plans/74, choice B).
      share: (url) => navigator.share({ url }),
      copy: (link) => navigator.clipboard.writeText(link),
    });
    // Shared, or the phone's menu closed: nothing is said.
    if (outcome === "copied" || outcome === "refused") setState({ said: outcome });
  }

  return (
    <>
      <button type="button" onClick={press} className="rounded border border-neutral-500 px-3 py-1.5 text-sm" aria-haspopup="dialog" data-share-link>
        {SHARE_LINK_WORDS.button}
      </button>{" "}
      {/* Always there, so a screen reader says what appears in it. */}
      <span role="status" data-share-link-said>
        {state.said === "copied" && SHARE_LINK_WORDS.copied}
        {state.said === "place" && state.words}
        {state.said === "refused" && (
          <>
            {SHARE_LINK_WORDS.notCopied} <span className="select-all break-all">{address}</span>
          </>
        )}
      </span>
      {/* Drawn at the end of the page, not here: the button stands inside sentences and inside the calendar's small
          box, where a window cannot be (choice A). A click on the dimmed page beside it closes it. */}
      {open &&
        createPortal(
          <dialog
            ref={menu}
            aria-labelledby={titleId}
            onClose={() => setOpen(false)}
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
            className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-[#e7e5e4] bg-white p-0 text-left text-base text-[#1c1917] shadow-xl backdrop:bg-black/40"
            data-share-menu
          >
            <div className="p-2">
              <h2 id={titleId} className="px-3 pt-2 text-lg font-bold">
                {SHARE_LINK_WORDS.button}
              </h2>
              <p className="px-3 pb-2 text-sm break-all text-[#57534e]">{address}</p>
              <button type="button" onClick={() => void copy()} className={`${MENU_LINE} font-semibold`} data-share-choice="copy">
                {SHARE_LINK_WORDS.copy}
              </button>
              {SHARE_PLACES.map((place) => (
                // A real link, followed by the browser itself: a new tab opened from code after the copy would be
                // stopped as a pop-up. Without "opener" and "referrer", the service learns nothing of this page.
                <a key={place.key} href={place.opens(address)} target="_blank" rel="noopener noreferrer" onClick={() => choose(place.said)} onAuxClick={(event) => event.button === 1 && choose(place.said)} className={MENU_LINE} data-share-choice={place.key}>
                  <span className="font-semibold">{place.name}</span>
                  <span className="text-sm text-[#57534e]">{place.note}</span>
                </a>
              ))}
              {more && (
                <button type="button" onClick={() => void shareMore()} className={MENU_LINE} data-share-choice="more">
                  <span className="font-semibold">{SHARE_LINK_WORDS.more}</span>
                  <span className="text-sm text-[#57534e]">{SHARE_LINK_WORDS.moreNote}</span>
                </button>
              )}
              <button type="button" onClick={close} className={`${MENU_LINE} mt-1 items-center! border-t border-[#e7e5e4] font-semibold`} data-share-choice="close">
                {SHARE_LINK_WORDS.close}
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
