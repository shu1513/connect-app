"use client";

import { useSyncExternalStore } from "react";
import { addDays } from "@/lib/home/calendar";

const subscribe = () => () => {};
/** Today's date on the reader's own device, as "2026-12-25". */
const browserDay = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
/** Noon of a calendar day, read as a plain date: its name never slips to a neighbour. */
const plainDay = (day: string) => new Date(`${day}T12:00:00Z`);
/** The page's own background, which is the picture's too. */
const PAPER = "#fffbf7";
/** The middle of each of the picture's three days, in the picture's own dots (it is 750 wide). */
const DAY_MIDDLES = [217.5, 414.5, 611.5];

/**
 * The month and the three days on the picture of Maya's calendar (the founder, 25 December 2026): the reader's own
 * today and the two days after it, so the picture never shows days that are over. The saved picture stays as it is;
 * only these words are written over it, each on a patch of the picture's own background. Her green hours are made
 * up and stay where they are.
 *
 * The words are measured in the picture's own dots and grow and shrink with it. They are English and written from
 * the left, like the picture, and in the way the real calendar writes them ("December 2026", "25 Fri"). When three
 * days reach into the next month, the month is today's: there is room for one.
 *
 * `today`: the server's guess at the reader's date, for the first moment and for a browser without scripts. The
 * browser then puts its own date in.
 */
export function WeekDates({ today }: { today: string }) {
  const first = useSyncExternalStore(subscribe, browserDay, () => today);
  const month = plainDay(first).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <svg viewBox="0 0 750 190" aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 block h-auto w-full" style={{ direction: "ltr" }} data-week-dates={first}>
      <rect x="24" y="40" width="330" height="60" fill={PAPER} />
      <text x="34" y="79" fontSize="32" fontWeight="600" fill="#1c1917">
        {month}
      </text>
      <rect x="124" y="130" width="584" height="44" fill={PAPER} />
      {DAY_MIDDLES.map((middle, index) => (
        <text key={middle} x={middle} y="161" fontSize="24" textAnchor="middle" fill="#57534e">
          {plainDay(addDays(first, index)).toLocaleDateString("en-US", { weekday: "short", day: "numeric", timeZone: "UTC" })}
        </text>
      ))}
    </svg>
  );
}
