/**
 * The week bars beside a followed host who is not available now (plans/154-week-bars-for-followed-hosts.md; the
 * founder's idea, 20 December 2026): seven small bars, one for each of the next seven days from today, filled on a
 * day with a time that can really be booked, as her own page offers it for the call length it opens with. The
 * days are the days of the viewer's saved time zone. A host with no such time in the seven days has no bars at all.
 *
 * The plain rules: no database. Asking for the hosts' open times is in week.ts.
 */
import { Temporal } from "@js-temporal/polyfill";
import { todayIn } from "@/lib/booking/slots";
import { weekdaySaid } from "@/lib/home/day-names";
import { HOME_WORDS, openTimesSaid, type HomeWords } from "@/lib/home/home-words";
import { ENGLISH, type Language } from "@/lib/home/languages";

export type WeekDay = { day: string; letter: string; name: string; open: boolean };

/**
 * The seven days from today in this time zone, each open or not; null when none of them is open. Each day's
 * letter and short name are written as the reader's language writes them (src/lib/home/day-names.ts).
 */
export function weekOf(starts: Date[], timeZone: string, now: Date, language: Language): WeekDay[] | null {
  const open = new Set(starts.map((start) => todayIn(timeZone, start)));
  const today = Temporal.PlainDate.from(todayIn(timeZone, now));
  const days = [0, 1, 2, 3, 4, 5, 6].map((ahead) => {
    const date = today.add({ days: ahead });
    return { day: date.toString(), letter: weekdaySaid(date.dayOfWeek, "letter", language), name: weekdaySaid(date.dayOfWeek, "short", language), open: open.has(date.toString()) };
  });
  return days.some((day) => day.open) ? days : null;
}

/** The two sentences of the area "home" that name a week's open days. */
type WeekWords = Pick<HomeWords, "openTimes" | "list">;

/**
 * What a screen reader says for the bars: "Open times: Thu, Sat". `words`: the area "home" as said to the reader
 * (plans/171, part 2, piece 2c). Without them it is said in English: the Following page and its door answer
 * (piece 2f) do not hand a language over yet.
 */
export function weekLabel(week: WeekDay[], words: WeekWords = HOME_WORDS, language: Language = ENGLISH): string {
  return openTimesSaid(words, week.filter((day) => day.open).map((day) => day.name), language);
}

/** The bars as the phone apps are sent them: the label and, for each day, its letter and whether it is open. Null with no week. */
export function weekFor(week: WeekDay[] | undefined, words: WeekWords = HOME_WORDS, language: Language = ENGLISH): { label: string; days: Array<{ letter: string; open: boolean }> } | null {
  return week ? { label: weekLabel(week, words, language), days: week.map((day) => ({ letter: day.letter, open: day.open })) } : null;
}
