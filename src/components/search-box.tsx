"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { SearchSuggestion } from "@/app/api/search/route";
import { HostPhoto } from "@/components/host-photo";
import { warm } from "@/components/warm-ui";

/** How long typing must pause before the list under the box is looked up. */
const PAUSE_MS = 200;

/**
 * The search box. While someone types, a few matching hosts drop down under it; picking one opens
 * their page. Pressing Enter or "Search" still runs the full search as before. Without the page's
 * script it is the plain form (plans/67-search-as-you-type.md).
 *
 * `said`: the box's words in the reader's language, handed over by the page (plans/171, part 2, piece 2b): this
 * part runs in the browser, which holds no translations.
 */
export function SearchBox({
  typed = "",
  min,
  max,
  said,
  className = "mt-6",
  inputClassName = "",
  describedBy,
  compact = false,
}: {
  /** The small box of the magnifying glass in the top bar (find-glass.tsx): one short line with no button (Enter searches), and the cursor is in it as it opens. */
  compact?: boolean;
  typed?: string;
  min: number;
  max: number;
  /** What a screen reader says for the box, the grey words in it, and the button's word. */
  said: { label: string; placeholder: string; button: string };
  /** Where the box sits on its page. */
  className?: string;
  /** Extra look for the box and its button (a focus ring, say). */
  inputClassName?: string;
  describedBy?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(typed);
  const [hosts, setHosts] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  /** Only the newest lookup counts. */
  const newest = useRef(0);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(timer.current ?? undefined), []);

  /** Looks up the list for what is typed, once typing pauses. */
  function lookUp(text: string) {
    const mine = ++newest.current;
    clearTimeout(timer.current ?? undefined);
    setActive(-1);
    if (text.trim().replace(/^@+/, "").length < min) {
      setHosts([]);
      return;
    }
    timer.current = setTimeout(async () => {
      let found: SearchSuggestion[] = [];
      try {
        const answer = await fetch(`/api/search?q=${encodeURIComponent(text.slice(0, 200))}`);
        const data = (await answer.json()) as { hosts?: SearchSuggestion[] };
        if (Array.isArray(data.hosts)) found = data.hosts;
      } catch {
        // Nothing to list.
      }
      if (mine !== newest.current) return;
      setHosts(found);
      // A line marked in the list before this one (an arrow key pressed while waiting) is not a line of this one.
      setActive(-1);
    }, PAUSE_MS);
  }

  const shown = open && hosts.length > 0;

  function go(host: SearchSuggestion) {
    setOpen(false);
    router.push(`/@${host.handle}`);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && hosts.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % hosts.length);
    } else if (event.key === "ArrowUp" && hosts.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? hosts.length - 1 : i - 1));
    } else if (event.key === "Escape") {
      // Some browsers empty a search box on Escape. With the list open, Escape only closes the list.
      if (shown) event.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (event.key === "Enter" && shown && active >= 0) {
      event.preventDefault();
      // As a press on that line, so a page that asks before it is left with something unsaved asks here too (see `data-leaves` below).
      document.getElementById(`${listId}-${active}`)?.click();
    }
  }

  return (
    <div className={`relative ${className}`}>
      <form action="/search" method="get" className={compact ? `${warm.searchPill} ${warm.searchSmall}` : warm.searchPill} onSubmit={() => setOpen(false)}>
        <label className="min-w-0 flex-1">
          <span className="sr-only">{said.label}</span>
          <input
            name="q"
            type="search"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setOpen(true);
              lookUp(event.target.value);
            }}
            onFocus={() => setOpen(true)}
            // A press on the list does not take the cursor out of the box (see the list below), so this never closes it under a click.
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            maxLength={max}
            dir="auto"
            autoComplete="off"
            role="combobox"
            aria-expanded={shown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
            placeholder={said.placeholder}
            autoFocus={compact}
            aria-describedby={describedBy}
            className={`${warm.searchInput} w-full ${inputClassName}`}
          />
        </label>
        {!compact && (
          <button type="submit" className={`${warm.button} ${inputClassName}`}>
            {said.button}
          </button>
        )}
      </form>
      {shown && (
        <ul id={listId} role="listbox" data-search-suggestions className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-3xl border border-[#e7e5e4] bg-white text-start shadow-lg">
          {hosts.map((host, i) => (
            <li
              key={host.handle}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // It leads to her page. From the small box of the top bar that can be away from the hours calendar or a
              // person's notes with something unsaved: marked like "Sign out", those pages ask first (plans/201).
              data-leaves
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => go(host)}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 text-sm ${i === active ? "bg-[#fff7ed]" : ""}`}
            >
              <HostPhoto photoId={host.photoId} name={host.name} small />
              <span className="min-w-0">
                <span className="block truncate font-bold">{host.main}</span>
                {/* The server's two lines: what the typed words found leads, an account always with its network (heading.ts, typedHeading). */}
                {host.below && <span className="block truncate text-[#57534e]">{host.below}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
