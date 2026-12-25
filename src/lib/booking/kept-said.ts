/**
 * "A time for one person", filled for one reader (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3n):
 * the lines and labels the website's page and the phone apps' door both say, each from the sentences of the area
 * "kept-time" (src/lib/home/kept-time-words.ts) and of "kept-time-refusals" (./kept-refusals.ts).
 *
 * For the server only: it reads the translation files.
 */
import { sentenceLanguage } from "@/lib/home/day-names";
import { cardLineSaid, KEPT_TIME_WORDS, keptLineSaid, personLineSaid, startLabelSaid, type KeepHints, type KeepSaid } from "@/lib/home/kept-time-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { dayInZone, inZone } from "./calendar";
import { KEPT } from "./rules";

/**
 * A moment in her calendar's time zone, for a line of her list: "Thu, Dec 3, 2026, 8:00 PM". English is `inZone`
 * to the letter; another language writes the same parts its own way. (The smallest writer this piece needs: the
 * page of her hours has the same need for its own lines.)
 */
export function keptWhenSaid(timeZone: string, moment: Date, language: Language): string {
  if (language === ENGLISH) return inZone(timeZone, moment);
  try {
    return new Intl.DateTimeFormat(language, { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(moment);
  } catch {
    return inZone(timeZone, moment);
  }
}

/** The day alone, in her calendar's time zone: "Nov 20, 2026". English is `dayInZone` to the letter. */
export function keptDaySaid(timeZone: string, moment: Date, language: Language): string {
  if (language === ENGLISH) return dayInZone(timeZone, moment);
  try {
    return new Intl.DateTimeFormat(language, { timeZone, month: "short", day: "numeric", year: "numeric" }).format(moment);
  } catch {
    return dayInZone(timeZone, moment);
  }
}

/** A call's length in words for a blank of `sentence`: in English while that sentence still waits for its translation. */
function lengthIn(sentence: string, english: string, minutes: number, language: Language): string {
  return sentenceLanguage(sentence, english, language) === ENGLISH ? lengthSaid(LENGTH_WORDS, minutes, ENGLISH) : lengthSaid(words(language, "lengths"), minutes, language);
}

/**
 * A call's length for the line under the calendar ("Monday, December 21, 3:00 PM, for 30 minutes."), which the
 * phone apps say themselves from the area "kept-time": the form of "Propose another time" is sent it (piece 3o).
 */
export function keptChosenLengthSaid(language: Language, minutes: number): string {
  return lengthIn(words(language, "kept-time").chosen, KEPT_TIME_WORDS.chosen, minutes, language);
}

/**
 * "Start (America/Los Angeles)": the label of the day and time she types. English shows the time zone's key as it
 * always has; a reader of another language is shown the zone's name from the list (`startLabelSaid`).
 */
export function keptStartSaid(language: Language, timeZone: string): string {
  return startLabelSaid(words(language, "kept-time"), words(language, "zones"), timeZone, language);
}

/** One person to choose: "Sam Lee (last call Nov 20, 2026)", the day in her calendar's time zone. */
export function keptPersonSaid(language: Language, timeZone: string, person: { name: string; lastCallAt: Date }): string {
  const said = words(language, "kept-time");
  return personLineSaid(said, person.name, keptDaySaid(timeZone, person.lastCallAt, sentenceLanguage(said.personLine, KEPT_TIME_WORDS.personLine, language)), language);
}

/** The card's line: "2 calls with you · last call Dec 2, 2026". */
export function keptCardSaid(language: Language, timeZone: string, person: { calls: number; lastCallAt: Date }): string {
  const said = words(language, "kept-time");
  return cardLineSaid(said, person.calls, keptDaySaid(timeZone, person.lastCallAt, sentenceLanguage(said.cardLine, KEPT_TIME_WORDS.cardLine, language)), language);
}

/** One line of "Times I am keeping": "Thu, Dec 3, 2026, 8:00 PM, 30 minutes, for Sam". */
export function keptListSaid(language: Language, timeZone: string, kept: { startsAt: Date; lengthMinutes: number; name: string }): string {
  const said = words(language, "kept-time");
  return keptLineSaid(said, keptWhenSaid(timeZone, kept.startsAt, sentenceLanguage(said.line, KEPT_TIME_WORDS.line, language)), lengthIn(said.line, KEPT_TIME_WORDS.line, kept.lengthMinutes, language), kept.name, language);
}

/**
 * The three hints under the calendar, in the reader's language: the refusals the server would answer a press
 * with. `lead`: how far ahead a kept time must start; null for a host who cannot be booked, who is told no "too
 * soon".
 */
export function keptHintsSaid(language: Language, lead: { minutes: number } | null): KeepHints {
  const refusals = words(language, "kept-time-refusals");
  return { taken: refusals.taken, tooSoon: lead ? say(refusals.tooSoon, { minutes: lead.minutes }, language) : null, tooFar: say(refusals.tooFar, { days: KEPT.daysAhead }, language) };
}

/** "Remove" under a kept time, "Length" over the list of call lengths, and "Busy" in the calendar's key: each from the area that first wrote the word. */
export const keptRemoveSaid = (language: Language): string => words(language, "cards").remove;
export const keptLengthSaid = (language: Language): string => words(language, "host-page").nowLength;
export const keptBusySaid = (language: Language): string => words(language, "hours-grid").busy;

/** What the website's form is handed (`KeepTime`, src/components/keep-time.tsx). */
export function keepSaidFor(language: Language, lead: { minutes: number } | null): KeepSaid {
  const requests = words(language, "host-requests");
  return { words: words(language, "kept-time"), length: keptLengthSaid(language), busy: keptBusySaid(language), hints: keptHintsSaid(language, lead), small: words(language, "small"), ratingNew: requests.ratingNew, idConfirmed: requests.idConfirmed };
}
