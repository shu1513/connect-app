/**
 * Hours and stretches of time that a host's screens say inside their sentences, in a person's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3a; rule 1): the end of a day ("midnight"), how
 * much more time is needed ("2 more hours and 30 minutes"), and a number of weeks.
 *
 * The names of days, hours and months need no sentence: the device knows them (./day-names.ts). A call's length
 * ("1 hour 30 minutes") is `lengthSaid` (./length-words.ts).
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { clockTimeSaid } from "./day-names";
import type { Language } from "./languages";
import { say } from "./say";

export const TIME_WORDS = {
  /** The end of a day, where a stretch of hours ends there: "9:00 AM to midnight". */
  midnight: "midnight",
  /** How much is still to add: "30 more minutes". */
  moreMinutes: "{minutes, plural, one {# more minute} other {# more minutes}}",
  /** The same in whole hours: "1 more hour". */
  moreHours: "{hours, plural, one {# more hour} other {# more hours}}",
  /** The same with hours and minutes: "2 more hours and 30 minutes". */
  moreHoursMinutes: "{hours, plural, one {# more hour} other {# more hours}} and {minutes, plural, one {# minute} other {# minutes}}",
  /** How far ahead a host can be booked: "8 weeks". */
  weeks: "{weeks, plural, one {# week} other {# weeks}}",
} as const;
export type TimeWords = typeof TIME_WORDS;

/**
 * A time of day from the minutes since midnight, as a host's hours say it: 1110 is "6:30 PM", 0 "12:00 AM", and
 * the end of a day, 1440, "midnight". English reads to the letter as `clockWords` has always written it; another
 * language writes the time its own way ("18:30") and says its own word for midnight. `own`: what the browser or
 * the phone calls its own language, as for `hourSaid` (./day-names.ts).
 */
export function clockSaid(words: Pick<TimeWords, "midnight">, minutes: number, language: Language, own?: string | null): string {
  return minutes === 1440 ? words.midnight : clockTimeSaid(minutes, language, own);
}

/**
 * The same for a time as a form sends it ("18:30"). As the end of a stretch, "00:00" is midnight. What is no time
 * of day is given back as it was typed, as `typedClockWords` (src/lib/booking/calendar-words.ts) does.
 */
export function typedClockSaid(words: Pick<TimeWords, "midnight">, typed: string, language: Language, end = false, own?: string | null): string {
  const [hour, minute] = typed.split(":").map(Number);
  const minutes = hour * 60 + minute;
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return typed;
  return clockSaid(words, end && minutes === 0 ? 1440 : minutes, language, own);
}

/** 30 is "30 more minutes", 60 "1 more hour", 150 "2 more hours and 30 minutes": one counted sentence each, never glued. */
export function moreSaid(words: Pick<TimeWords, "moreMinutes" | "moreHours" | "moreHoursMinutes">, minutes: number, language: string): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return say(words.moreMinutes, { minutes: rest }, language);
  if (rest === 0) return say(words.moreHours, { hours }, language);
  return say(words.moreHoursMinutes, { hours, minutes: rest }, language);
}

/** "8 weeks", and "1 week" for one. */
export function weeksSaid(words: Pick<TimeWords, "weeks">, weeks: number, language: string): string {
  return say(words.weeks, { weeks }, language);
}
