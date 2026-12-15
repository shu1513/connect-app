"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Shows a stored UTC time in the viewer's own time zone.
 * The server cannot know the viewer's zone, so it sends the UTC time and the
 * local version appears once the page is running in the browser.
 *
 * With `minutes`, a call's start and end: "Dec 15, 1:55 PM – 2:25 PM PST" (the founder, 14 December 2026:
 * a person sees at once when the call is over). The zone stands once, after the end.
 * `mobile/src/lib/home-rules.ts` (`localSpan`) writes the same for the phone apps.
 */
export function LocalTime({ iso, seconds = false, year = false, dateOnly = false, minutes }: { iso: string; seconds?: boolean; year?: boolean; dateOnly?: boolean; minutes?: number }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  // Only the day, with its year: for a day in the past that needs no time beside it ("the last on Nov 12, 2026").
  if (dateOnly) {
    return <time dateTime={iso}>{inBrowser ? new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : iso.slice(0, 10)}</time>;
  }

  if (minutes && minutes > 0) {
    const start = new Date(iso);
    const end = new Date(start.getTime() + minutes * 60_000);
    // On the night the clocks change, the start and the end carry different zone names: then each has its own.
    const zoneOf = (moment: Date) => new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(moment).find((part) => part.type === "timeZoneName")?.value;
    const from = start.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: zoneOf(start) === zoneOf(end) ? undefined : "short" });
    const to = end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    return <time dateTime={iso}>{inBrowser ? `${from} – ${to}` : iso.replace("T", " ").replace(/(\.\d+)?Z$/, " UTC")}</time>;
  }

  const text = inBrowser
    ? new Date(iso).toLocaleString(undefined, {
        // Only where dates from other years stand side by side (past calls).
        year: year ? "numeric" : undefined,
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: seconds ? "2-digit" : undefined,
        timeZoneName: seconds ? undefined : "short",
      })
    : iso.replace("T", " ").replace(/(\.\d+)?Z$/, " UTC");

  return <time dateTime={iso}>{text}</time>;
}
