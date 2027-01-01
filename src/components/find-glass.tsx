"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SearchBox } from "@/components/search-box";
import { warm } from "@/components/warm-ui";

/**
 * Search in the top bar, for a signed-in person: a magnifying glass (plans/201-search-glass-in-the-top-bar.md).
 * A press opens a small search box under the bar, with the cursor in it. Matching hosts drop down under the box as
 * on the search page, and Enter leads to that page with its full results.
 *
 * The box closes on a second press on the glass, on Escape (the first Escape closes the list of hosts, which the
 * box does itself), on Tab, on a press anywhere else, and by moving to another page. A press elsewhere closes it
 * once the press is over (a click): on a phone the box is a line of the bar, and closing it moves the page, which
 * must not happen between a finger going down on a link and coming up.
 *
 * Without the page's script the glass is a plain link to the search page. A page that already has the large search
 * box shows no glass: the styles take it away (warm-ui.css).
 */
export function FindGlass({ label, min, max, said }: { /** What a screen reader says for the glass: the search page's own name. */ label: string; min: number; max: number; said: { label: string; placeholder: string; button: string } }) {
  const path = usePathname();
  // The box is open on the page it was opened on: moving to another page closes it by itself.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const wrap = useRef<HTMLSpanElement>(null);
  const glass = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const away = (event: MouseEvent) => {
      if (event.target instanceof Node && !wrap.current?.contains(event.target)) setOpenOn(null);
    };
    document.addEventListener("click", away);
    return () => document.removeEventListener("click", away);
  }, [open]);

  return (
    <span
      ref={wrap}
      className={warm.findWrap}
      onKeyDown={(event) => {
        if (!open) return;
        // The keyboard moves on from the box: the box does not stay open behind it.
        if (event.key === "Tab" && event.target instanceof HTMLInputElement) setOpenOn(null);
        // The first Escape closes the list of hosts (the box does that itself); the next one closes the box.
        if (event.key === "Escape" && !wrap.current?.querySelector("[data-search-suggestions]")) {
          setOpenOn(null);
          glass.current?.focus();
        }
      }}
    >
      <Link
        ref={glass}
        href="/search"
        className={warm.find}
        aria-label={label}
        aria-expanded={open}
        data-find-link
        // It leads nowhere: a page that asks before it is left with something unsaved (the hours calendar, a person's notes) does not ask for this press.
        data-stays
        onClick={(event) => {
          // A press with a key held opens the search page in a new tab, as for any link.
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          setOpenOn(open ? null : path);
        }}
      >
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5 21 21" />
        </svg>
      </Link>
      {open && (
        <div className={warm.findBox} data-find-box>
          <SearchBox compact min={min} max={max} said={said} className="" />
        </div>
      )}
    </span>
  );
}
