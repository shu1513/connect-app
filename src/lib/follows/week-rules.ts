/**
 * The week bars beside a followed host who is not available now (plans/154-week-bars-for-followed-hosts.md; the
 * founder's idea, 20 December 2026): seven small bars, one for each of the next seven days from today, filled on a
 * day with a time that can really be booked, as her own page would offer it to anyone for her shortest call. The
 * days are the days of the viewer's saved time zone. A host with no such time in the seven days has no bars at all.
 *
 * The plain rules: no database. Asking for the hosts' open times is in week.ts.
 */
import { Temporal } from "@js-temporal/polyfill";
import { todayIn } from "@/lib/booking/slots";

export type WeekDay = { day: string; letter: string; name: string; open: boolean };

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The seven days from today in this time zone, each open or not; null when none of them is open. */
export function weekOf(starts: Date[], timeZone: string, now: Date): WeekDay[] | null {
  const open = new Set(starts.map((start) => todayIn(timeZone, start)));
  const today = Temporal.PlainDate.from(todayIn(timeZone, now));
  const days = [0, 1, 2, 3, 4, 5, 6].map((ahead) => {
    const date = today.add({ days: ahead });
    return { day: date.toString(), letter: LETTERS[date.dayOfWeek - 1], name: NAMES[date.dayOfWeek - 1], open: open.has(date.toString()) };
  });
  return days.some((day) => day.open) ? days : null;
}

/** What a screen reader says for the bars: "Open times: Thu, Sat". */
export function weekLabel(week: WeekDay[]): string {
  return `Open times: ${week.filter((day) => day.open).map((day) => day.name).join(", ")}`;
}

/** The bars as the phone apps are sent them: the label and, for each day, its letter and whether it is open. Null with no week. */
export function weekFor(week: WeekDay[] | undefined): { label: string; days: Array<{ letter: string; open: boolean }> } | null {
  return week ? { label: weekLabel(week), days: week.map((day) => ({ letter: day.letter, open: day.open })) } : null;
}
