"use client";

import { useState, useSyncExternalStore } from "react";
import { type ZONE_WORDS, zoneChoices, zoneCity } from "@/lib/time-zones";

const never = () => () => {};
/** The browser's own time zone; empty if the browser will not say. */
function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/** The two lines of the list that are not time zones. Neither is a zone's name, and neither is ever sent: see `scripted`. */
const MORE = "";
const SHORT = "short";

/**
 * The list a time zone is chosen from (plans/96-short-time-zone-list.md). It shows the short list:
 * the common zones under plain names, with the person's own zone chosen. "More time zones…" turns it
 * into the full list of `zones`, every name the server accepts, which reads "Choose a time zone…"
 * until one is picked. When nothing is saved yet, it starts on the browser's own time zone.
 *
 * `words` is the area "zones" as the page says it to its reader: the names of the short list, and the list's own lines.
 */
export function TimeZoneSelect({ zones, saved, words }: { zones: string[]; saved: string | null; words: typeof ZONE_WORDS }) {
  const guess = useSyncExternalStore(never, browserZone, () => "");
  /**
   * False until the page's script runs. "More time zones…" only works with the script (it swaps the list), so
   * until then it cannot be chosen: a browser without the script would send it in place of a zone, and the save
   * would be refused.
   */
  const scripted = useSyncExternalStore(never, () => true, () => false);
  const own = saved ?? (zones.includes(guess) ? guess : null);
  /** The zone last picked here, from either list; null while the list was not touched. */
  const [picked, setPicked] = useState<string | null>(null);
  /** Which list is shown. "opened" is the full list before anything was picked from it. */
  const [list, setList] = useState<"short" | "opened" | "full">("short");

  const { first, groups } = zoneChoices(words, own);
  const offered = [...(first ? [first.zone] : []), ...groups.flatMap((group) => group.choices.map((choice) => choice.zone))];
  /** A zone picked from the full list keeps a line in the short one, so going back does not lose it. */
  const far = picked && !offered.includes(picked) ? picked : null;

  function change(value: string) {
    if (value === MORE) return setList("opened");
    if (value === SHORT) return setList("short");
    setPicked(value);
    if (list === "opened") setList("full");
  }

  return (
    <select
      name="timeZone"
      value={list === "opened" ? "" : (picked ?? own ?? "America/New_York")}
      onChange={(event) => change(event.target.value)}
      required
      className="mt-1 w-full rounded border border-neutral-400 bg-transparent px-3 py-2"
    >
      {list === "short" ? (
        <>
          {far ? <option value={far}>{zoneCity(far)}</option> : null}
          {first ? <option value={first.zone}>{first.name}</option> : null}
          {groups.map((group) => (
            <optgroup key={group.title} label={group.title}>
              {group.choices.map((choice) => (
                <option key={choice.zone} value={choice.zone}>
                  {choice.name}
                </option>
              ))}
            </optgroup>
          ))}
          <option value={MORE} disabled={!scripted}>
            {words.more}
          </option>
        </>
      ) : (
        <>
          <option value="" disabled>
            {words.choose}
          </option>
          <option value={SHORT}>{words.backToShort}</option>
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </>
      )}
    </select>
  );
}
