"use client";

import { useContext, useSyncExternalStore } from "react";
import { useDateLocale, usePageLanguage } from "@/components/page-language";
import { writtenLocaleOf, type Language } from "@/lib/home/languages";
import { ViewZone } from "@/components/view-zone";

const subscribe = () => () => {};

/**
 * Shows a stored UTC time in the viewer's own time zone.
 * The server cannot know the viewer's zone, so it sends the UTC time and the
 * local version appears once the page is running in the browser.
 *
 * With `minutes`, a call's start and end: "Dec 15, 1:55 PM – 2:25 PM PST" (the founder, 14 December 2026:
 * a person sees at once when the call is over). The zone stands once, after the end.
 * `mobile/src/lib/home-rules.ts` (`localSpan`) writes the same for the phone apps.
 *
 * Under a host's calendar whose visitor picked another time zone (plans/148-time-zone-on-a-host-page.md), the
 * time is written in that zone, like the calendar's own times. Everywhere else `timeZone` is undefined: the browser's own.
 *
 * `written`: the language of the sentence this moment stands in, where the sentence names it (a sentence about money
 * owed back, plans/171, piece 4h): one that still waits for its translation is English on a page of another language,
 * and its moment is written the English way too. Left out, as everywhere else: the page's way.
 */
export function LocalTime({ iso, seconds = false, year = false, dateOnly = false, dayOnly = false, minutes, written }: { iso: string; seconds?: boolean; year?: boolean; dateOnly?: boolean; dayOnly?: boolean; minutes?: number; written?: Language }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const timeZone = useContext(ViewZone) ?? undefined;
  // The month's name is in the page's language (plans/171); on an English page, and where the browser speaks the page's language, the browser's own way as before.
  const page = usePageLanguage();
  const own = useDateLocale();
  const locale = written === undefined ? own : writtenLocaleOf(written, page, own);

  // Only the day, with its year: for a day in the past that needs no time beside it ("the last on Nov 12, 2026").
  if (dateOnly) {
    return <time dateTime={iso}>{inBrowser ? new Date(iso).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric", timeZone }) : iso.slice(0, 10)}</time>;
  }

  // Only the day, without its year: beside a call of the last days ("Dec 24 call").
  if (dayOnly) {
    return <time dateTime={iso}>{inBrowser ? new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone }) : iso.slice(0, 10)}</time>;
  }

  if (minutes && minutes > 0) {
    const start = new Date(iso);
    const end = new Date(start.getTime() + minutes * 60_000);
    // On the night the clocks change, the start and the end carry different zone names: then each has its own.
    const zoneOf = (moment: Date) => new Intl.DateTimeFormat(locale, { timeZoneName: "short", timeZone }).formatToParts(moment).find((part) => part.type === "timeZoneName")?.value;
    const from = start.toLocaleString(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: zoneOf(start) === zoneOf(end) ? undefined : "short", timeZone });
    const to = end.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone });
    return <time dateTime={iso}>{inBrowser ? `${from} – ${to}` : iso.replace("T", " ").replace(/(\.\d+)?Z$/, " UTC")}</time>;
  }

  const text = inBrowser
    ? new Date(iso).toLocaleString(locale, {
        // Only where dates from other years stand side by side (past calls).
        year: year ? "numeric" : undefined,
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: seconds ? "2-digit" : undefined,
        timeZoneName: seconds ? undefined : "short",
        timeZone,
      })
    : iso.replace("T", " ").replace(/(\.\d+)?Z$/, " UTC");

  return <time dateTime={iso}>{text}</time>;
}
