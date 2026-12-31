"use client";

import { useTransition } from "react";
import { TimeZoneSelect } from "@/components/time-zone-select";
import type { ZONE_WORDS } from "@/lib/time-zones";

/**
 * "Time zone" right over the calendar a host paints her hours on (the founder, 30 December 2026: the calendar said
 * which zone its times are in, and offered no way to change it there). The list of the short time zones, saved as
 * soon as she picks one, with no button of its own, as on the hours screen of `/start` (src/app/start/zone-form.tsx).
 * ("More time zones…" only swaps the list: nothing is sent until a zone is picked.)
 *
 * `action`: what saves it and draws the page again where it stands, handed in by the page: her hours page, or the box
 * "Members-only hours" on Hosting. It is called by itself, not by sending the form: the page is not opened anew, so
 * hours she has painted and not saved yet stay, and the list keeps the zone she picked (a form that is sent is put
 * back to what it showed before). The form's own sending is only for a browser without the page's script.
 */
export function CalendarZone({ zones, saved, owner, words, label, save, action }: { zones: string[]; saved: string; /** Whose calendar it is: it goes back with the form. */ owner: string; words: typeof ZONE_WORDS; label: string; save: string; action: (formData: FormData) => void | Promise<void> }) {
  const [, start] = useTransition();
  return (
    <form
      action={action}
      onChange={(event) => {
        const list = event.target;
        if (!(list instanceof HTMLSelectElement) || !zones.includes(list.value)) return;
        const sent = new FormData(event.currentTarget);
        start(() => action(sent));
      }}
      className="mt-3 max-w-sm"
      data-calendar-zone
    >
      <input type="hidden" name="owner" value={owner} />
      {/* No word over the list (the founder, 31 December 2026): a list of time zones says what it is. A screen reader is still told. */}
      <label className="block text-sm">
        <span className="sr-only">{label}</span>
        <TimeZoneSelect zones={zones} saved={saved} words={words} />
      </label>
      <noscript>
        <button type="submit">{save}</button>
      </noscript>
    </form>
  );
}
