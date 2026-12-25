/**
 * The refusals of a host's hours whose sentence names a day or a length of time
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3l; rule 1 of part 3: a day and a length are written
 * by the helpers, never by hand).
 *
 * A refusal is thrown deep inside a database step, where nobody knows who reads. So what stands in such a blank is
 * made twice. Where it is thrown (`filled`), the blank gets the English words, which make the refusal's message as it
 * always read, and beside them the plain thing itself is kept: the weekday's number, the date, the minutes. Where
 * it is caught (`refusedFor`), the page or the door that knows its reader has the day or the length written again
 * in the reader's language, and then says the refusal as every refusal is said (`refusalSaid`, `refuseWith`).
 *
 * For the server only: it asks for the areas' sentences in a language.
 */
import { plainDaySaid, sentenceLanguage, weekdaySaid } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { type LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { Refusal } from "@/lib/home/refusal";
import type { Values } from "@/lib/home/say";
import { membershipRefusedFor } from "@/lib/membership/refused";
import { timeWords } from "@/lib/membership/rules";
import { words } from "@/words/areas";
import { HOURS_REFUSALS, type HoursRefusals } from "./hours-refusals";

/** What a refusal's blanks are filled with where it is thrown: the English words, and the thing they say. */
export const filled = {
  /** A day of the week, 1 Monday to 7 Sunday: "Wednesday". */
  weekday: (weekday: number) => ({ weekday: weekdaySaid(weekday, "long", ENGLISH), weekdayIs: weekday }),
  /** A date, "2026-12-21": "Monday, December 21". */
  date: (day: string) => ({ date: plainDaySaid(day, "weekdayLong", ENGLISH), dateIs: day }),
  /** What her members need a month and what her hours give, in minutes: "2 hours", "1 hour 30 minutes" (as a membership's time has always been written). */
  room: (neededMinutes: number, offeredMinutes: number) => ({ needed: timeWords(neededMinutes), offered: timeWords(offeredMinutes), neededMinutes, offeredMinutes }),
};

/**
 * A refusal of her hours for its reader: the same refusal, with the day or the length in its blanks written in the
 * reader's language. Every refusal for an English reader is handed back as it came. While the sentence still waits
 * for its translation it is said in English, and so is what stands in its blanks.
 *
 * Saving her hours can also be refused by a membership's own rule (an offer of less time to a member, src/lib/
 * booking/calendar.ts, `saveCut`): a refusal that is none of her hours' goes on to `membershipRefusedFor`, which
 * does the same for a length in a membership's sentence, and hands every other refusal back as it came.
 *
 * `said`: the areas "hours-refusals" and "lengths" in the reader's language; left out, they are asked for (a test
 * hands in its own).
 */
export function refusedFor(error: Refusal, language: Language, said?: { refusals: HoursRefusals; lengths: typeof LENGTH_WORDS }): Refusal {
  if (language === ENGLISH) return error;
  const name = (Object.keys(HOURS_REFUSALS) as Array<keyof HoursRefusals>).find((one) => HOURS_REFUSALS[one] === error.sentence);
  if (!name) return membershipRefusedFor(error, language);
  const into = sentenceLanguage((said?.refusals ?? words(language, "hours-refusals"))[name], HOURS_REFUSALS[name], language);
  if (into === ENGLISH) return error;
  const { weekdayIs, dateIs, neededMinutes, offeredMinutes } = error.values;
  const lengths = said?.lengths ?? words(language, "lengths");
  const again: Values = {};
  if (typeof weekdayIs === "number") again.weekday = weekdaySaid(weekdayIs, "long", into);
  if (typeof dateIs === "string") again.date = plainDaySaid(dateIs, "weekdayLong", into);
  if (typeof neededMinutes === "number") again.needed = lengthSaid(lengths, neededMinutes, into);
  if (typeof offeredMinutes === "number") again.offered = lengthSaid(lengths, offeredMinutes, into);
  return Object.keys(again).length === 0 ? error : new Refusal(error.sentence, { ...error.values, ...again });
}
