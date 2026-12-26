"use client";

import { useSyncExternalStore } from "react";
import { addDays } from "@/lib/home/calendar";

/**
 * The days on the pictures of "Become a host" (the founder, 25 December 2026): the reader's own today and the days
 * after it, so no picture shows days that are over. The saved pictures stay as they are; only these words are
 * written over them, each on a patch of the picture's own background. What Maya's screens show besides is made up
 * and stays where it is.
 *
 * The words are measured in a picture's own dots (each is 750 wide) and grow and shrink with it. They are English
 * and written from the left, like the pictures, and in the way the real screens write them.
 *
 * `today` (and `zoneName`): the server's guess at the reader's date and time zone, for the first moment and for a
 * browser without scripts. The browser then puts its own in. The zone comes as its finished short name: the
 * browser never writes the server's zone itself, because it may write it another way ("GMT", "GMT+0") or not know it.
 */
const subscribe = () => () => {};
/** Today's date on the reader's own device, as "2026-12-25". */
const browserDay = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const useToday = (guess: string) => useSyncExternalStore(subscribe, browserDay, () => guess);
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
const written = (day: string, how: Intl.DateTimeFormatOptions) => plainDay(day).toLocaleDateString("en-US", { ...how, timeZone: "UTC" });
/** The short name of the browser's own time zone on a day, as the real screens write it after a time: "EST", "PDT", "GMT+1". */
const ownZoneOn = (day: string) => new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(plainDay(day)).find((part) => part.type === "timeZoneName")?.value ?? "";
/** Over the top of a picture, as wide as it is. */
const OVER = "pointer-events-none absolute inset-x-0 top-0 block h-auto w-full";
/** The page's own background, which is the calendar picture's too. */
const PAPER = "#fffbf7";
/** The middle of each of the calendar picture's three days. */
const DAY_MIDDLES = [217.5, 414.5, 611.5];

/**
 * The month and the three days on the picture of Maya's calendar: today and the two days after it ("December 2026",
 * "25 Fri"). Her green hours stay where they are, so the first day is always the one open from 2:00 to 4:00 PM.
 * When three days reach into the next month, the month is today's: there is room for one.
 */
export function WeekDates({ today }: { today: string }) {
  const first = useToday(today);
  return (
    <svg viewBox="0 0 750 190" aria-hidden="true" className={OVER} style={{ direction: "ltr" }} data-week-dates={first}>
      <rect x="24" y="40" width="330" height="60" fill={PAPER} />
      <text x="34" y="79" fontSize="32" fontWeight="600" fill="#1c1917">
        {written(first, { month: "long", year: "numeric" })}
      </text>
      <rect x="124" y="130" width="584" height="44" fill={PAPER} />
      {DAY_MIDDLES.map((middle, index) => (
        <text key={middle} x={middle} y="161" fontSize="24" textAnchor="middle" fill="#57534e">
          {written(addDays(first, index), { weekday: "short", day: "numeric" })}
        </text>
      ))}
    </svg>
  );
}

/**
 * The two times on the picture of Sam's request. He asks for the day after tomorrow at 10:00 AM, when the calendar
 * picture's third day opens: a time that is still ahead whenever the page is read. Maya has until tomorrow, just
 * after midnight, to answer. Both are followed by the short name of the reader's own time zone.
 */
export function RequestDates({ today, zoneName }: { today: string; zoneName: string }) {
  const first = useToday(today);
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const line = (day: string, time: string) => `${written(day, { month: "short", day: "numeric" })}, ${time} ${inBrowser ? ownZoneOn(day) : zoneName}`;
  return (
    <svg viewBox="0 0 750 250" aria-hidden="true" className={OVER} style={{ direction: "ltr" }} data-request-dates={first}>
      <rect x="60" y="60" width="648" height="50" fill="#ffffff" />
      <text x="66" y="95" fontSize="32" fontWeight="500" fill="#1c1917">
        {line(addDays(first, 2), "10:00 AM")}
      </text>
      <rect x="172" y="206" width="536" height="42" fill="#ffffff" />
      <text x="178" y="234" fontSize="28" fill="#57534e">
        Answer by {line(addDays(first, 1), "12:24 AM")}
      </text>
    </svg>
  );
}
