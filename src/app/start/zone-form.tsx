"use client";

import { TimeZoneSelect } from "@/components/time-zone-select";
import type { ZONE_WORDS } from "@/lib/time-zones";
import { saveZoneFromStart } from "./actions";

/**
 * "My time zone" over the week she paints her hours on (plans/181-steps-on-their-own-pages.md): the list of the
 * hours page, saved as soon as she picks a zone, with no button of its own. ("More time zones…" only swaps the
 * list: nothing is sent until a zone is picked.) Without the page's script a small button sends it.
 */
export function ZoneForm({ zones, saved, words, label, save }: { zones: string[]; saved: string; words: typeof ZONE_WORDS; label: string; save: string }) {
  return (
    <form
      action={saveZoneFromStart}
      onChange={(event) => {
        const list = event.target;
        if (list instanceof HTMLSelectElement && zones.includes(list.value) && list.value !== saved) event.currentTarget.requestSubmit();
      }}
      data-start-zone
    >
      <label className="block text-sm">
        {label}
        <TimeZoneSelect zones={zones} saved={saved} words={words} />
      </label>
      <noscript>
        <button type="submit">{save}</button>
      </noscript>
    </form>
  );
}
