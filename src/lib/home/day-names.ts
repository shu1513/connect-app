/**
 * The names of the days of the week and of the hours of a day, where they are DRAWN for a person: the letters
 * over the week bars, the rows of the small week, the hours a follower chooses between
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a).
 *
 * And what a host's screens need besides (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3a; rule 1,
 * "hours, days and months are written by the date helper, never by hand"): a clock time with its minutes
 * ("9:00 AM", `clockTimeSaid`), a month's name (`monthSaid`), and a plain day written out
 * ("Monday, December 21", `plainDaySaid`).
 *
 * English reads exactly as it was written by hand before there were languages ("Mon", "2 PM"). Every other
 * language is asked of the device's own knowledge of dates ("Mo", "14 Uhr"), so nothing here is translated by
 * anyone. The names that RULES read (which weekday a moment falls on) are not these: they stay English inside.
 *
 * A name or a time that stands INSIDE a sentence follows that sentence: while the sentence still waits in English
 * for its translation, what is put into its blanks is English too, so nobody reads "Montag, 09:00 to 17:00".
 * `sentenceLanguage` says which language that is.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { ENGLISH, languageOf, type Language } from "./languages";
import { markedEnglish } from "./translated";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Monday 5 January 2026, at noon on the world's clock: the days after it are the days of one week. */
const A_MONDAY = Date.UTC(2026, 0, 5, 12);
const A_DAY = 86_400_000;

/** One writer for each language (or a device's own way of it, "es-MX") and form, made once: making one is what takes the time, and a week has 168 hours. */
const WRITERS = new Map<string, Intl.DateTimeFormat>();
function writerOf(language: string, form: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${language}/${form}`;
  let writer = WRITERS.get(key);
  if (!writer) {
    // Never more than a few hundred are kept: a device's tag arrives from outside, and what is kept must have an end.
    if (WRITERS.size >= WRITERS_KEPT) WRITERS.clear();
    WRITERS.set(key, (writer = new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" })));
  }
  return writer;
}
const WRITERS_KEPT = 300;

/**
 * A device's own tag cut down to what an hour's form hangs on: the page's language and the device's region,
 * "es-MX". Everything else a tag can carry (variants, extensions, anything a stranger typed into a request)
 * is dropped, so that only a short list of tags can ever be asked for. A language that names its own region or
 * has none in the tag stays as it is ("pt-BR", "de").
 */
export function regionTag(own: string, language: Language): string {
  const region = /^[A-Za-z]{2,3}(?:[-_][A-Za-z]{4})?[-_]([A-Za-z]{2}|\d{3})(?:[-_]|$)/.exec(own)?.[1];
  return !region || /-[A-Z]{2}$/.test(language) ? language : `${language}-${region.toUpperCase()}`;
}

/**
 * A day of the week (1 Monday to 7 Sunday) by its name: one letter ("M"), short ("Mon") or whole ("Monday").
 * Nothing for a number that is no weekday.
 */
export function weekdaySaid(weekday: number, form: "letter" | "short" | "long", language: Language): string {
  const english = (form === "letter" ? LETTERS : form === "short" ? SHORT : LONG)[weekday - 1] ?? "";
  if (language === ENGLISH || english === "") return english;
  try {
    return writerOf(language, form, { weekday: form === "letter" ? "narrow" : form }).format(A_MONDAY + (weekday - 1) * A_DAY);
  } catch {
    // A device that does not know the language: English, as everywhere.
    return english;
  }
}

/**
 * An hour of the day (0 to 23) by its name: "12 AM", "1 AM", … "11 PM"; with `small`, "12 am" … "11 pm", as the
 * list a follower chooses from has always written it. Another language writes its own way ("14 Uhr", "14 h").
 *
 * `own`: what the browser or the phone calls its own language ("es-MX"), when known. Where that IS the page's
 * language, the hour is written the device's own way, as its dates and clock times are (`dateLocaleOf`,
 * ./languages.ts): a Mexican phone that reads Spanish writes "2 p.m.", where Spanish alone would write "14"
 * (plans/171, piece 2f). It is named here, never left to the device, so that the server writes the same hour
 * as the device would. English takes no notice of it: it reads to the letter as it always did.
 */
export function hourSaid(hour: number, language: Language, small = false, own?: string | null): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  const half = hour < 12 ? "AM" : "PM";
  const english = `${twelve} ${small ? half.toLowerCase() : half}`;
  if (language === ENGLISH) return english;
  const moment = A_MONDAY + (hour - 12) * 3_600_000;
  if (own && languageOf(own) === language) {
    try {
      // (Some devices write their language with an underscore, "es_MX".)
      return writerOf(regionTag(own, language), "hour", { hour: "numeric" }).format(moment);
    } catch {
      // A tag the device's knowledge of dates cannot read: the language's own way, below.
    }
  }
  try {
    return writerOf(language, "hour", { hour: "numeric" }).format(moment);
  } catch {
    return english;
  }
}

/**
 * The tag a date is written by: the page's language, or the device's own way of it where the device's language IS
 * the page's (an Austrian phone that reads German: "de-AT"), as `hourSaid` above does for an hour.
 */
function tagFor(language: Language, own: string | null | undefined): string {
  return own && languageOf(own) === language ? regionTag(own, language) : language;
}

/**
 * A time of day with its minutes, from the minutes since midnight (0 to 1439): 540 is "9:00 AM", 1110 "6:30 PM",
 * 0 "12:00 AM". English reads to the letter as `clockWords` (src/lib/booking/calendar-words.ts and ./hours-draft.ts)
 * and the apps' `clockRead` have always written it by hand; another language writes it its own way ("18:30").
 * `own`: as for `hourSaid`. The end of a day ("midnight", 1440) is a word, not a time: `clockSaid` in
 * ./time-words.ts says it. Nothing for what is no minute of a day.
 */
export function clockTimeSaid(minutes: number, language: Language, own?: string | null): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 1440) return "";
  const hour = Math.floor(minutes / 60);
  const english = `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  if (language === ENGLISH) return english;
  try {
    return writerOf(tagFor(language, own), "clock", { hour: "numeric", minute: "2-digit" }).format(A_MONDAY - 12 * 3_600_000 + minutes * 60_000);
  } catch {
    // A device that does not know the language: English, as everywhere.
    return english;
  }
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * A month (1 January to 12 December) by its name, short ("Dec") or whole ("December"). English is written here;
 * another language is asked of the device's knowledge of dates. Nothing for a number that is no month.
 */
export function monthSaid(month: number, form: "short" | "long", language: Language): string {
  const english = (form === "short" ? MONTHS_SHORT : MONTHS_LONG)[month - 1] ?? "";
  if (language === ENGLISH || english === "") return english;
  try {
    return writerOf(language, `month/${form}`, { month: form }).format(Date.UTC(2026, month - 1, 15, 12));
  } catch {
    return english;
  }
}

/**
 * The ways a plain day is written out on a host's screens, each as English has always written it:
 *
 *   "weekdayLong"       "Monday, December 21"   (her hours, a date with its own hours)
 *   "weekdayShort"      "Sat, Dec 19"           (a marked time in the apps' form of "Propose another time")
 *   "weekdayShortYear"  "Sat, Dec 12, 2026"     (a note with a date)
 *   "short"             "Dec 28"                (a reminder, a last call in this year)
 *   "shortYear"         "Dec 28, 2025"          (the same in another year; the date line of a note)
 *   "long"              "November 18"           (the day of a call, in the sentences before a tip is paid)
 */
export type DayForm = "weekdayLong" | "weekdayShort" | "weekdayShortYear" | "short" | "shortYear" | "long";
const DAY_FORMS: Record<DayForm, Intl.DateTimeFormatOptions> = {
  weekdayLong: { weekday: "long", month: "long", day: "numeric" },
  weekdayShort: { weekday: "short", month: "short", day: "numeric" },
  weekdayShortYear: { weekday: "short", month: "short", day: "numeric", year: "numeric" },
  short: { month: "short", day: "numeric" },
  shortYear: { month: "short", day: "numeric", year: "numeric" },
  long: { month: "long", day: "numeric" },
};

/**
 * A plain day ("2026-12-21", a day with no clock time and no time zone) written out. English is the American
 * way, whatever the device, exactly as each of these was written before there were languages; another language
 * writes the day its own way ("Montag, 21. Dezember"), and the device's own way of that language where it has
 * one (`own`, as for `hourSaid`). The same on the server, in every browser and on every phone. Nothing for what
 * is no day.
 */
export function plainDaySaid(day: string, form: DayForm, language: Language, own?: string | null): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  const moment = Date.parse(`${day}T12:00:00Z`);
  // "2026-02-29" is no day either: the clock would read it as March 1.
  if (Number.isNaN(moment) || new Date(moment).toISOString().slice(0, 10) !== day) return "";
  const american = () => writerOf("en-US", `day/${form}`, DAY_FORMS[form]).format(moment);
  if (language === ENGLISH) return american();
  try {
    return writerOf(tagFor(language, own), `day/${form}`, DAY_FORMS[form]).format(moment);
  } catch {
    return american();
  }
}

/**
 * The language a name, a time or a day INSIDE a sentence is written in: the reader's, once the sentence is
 * translated; English while it still waits in English, so that a sentence is never half one language and half
 * another ("Since März", "Montag, 09:00 to 17:00"). The rule a person's average and "Since March" follow since
 * part 2 (./small-words.ts, ./we-talked.ts).
 *
 * `said` is the sentence as it was handed out for the reader (`words(language, area).entry`), `english` the same
 * entry of the English object. A name that is drawn alone (a column's heading, a row of hours) is not inside a
 * sentence: it takes the reader's language as it is.
 */
export function sentenceLanguage(said: string, english: string, language: Language): Language {
  return language === ENGLISH || said.includes(markedEnglish(english)) ? ENGLISH : language;
}

/**
 * Words that are put INSIDE a sentence and are sentences of the words themselves: a label ("The call itself"), the
 * stand-in for a name that is missing ("the customer"), the name of a page ("Test my connection"). Handed over as
 * the reader's words have them AND in English, because which of the two is read depends on the sentence around
 * them. A plain text is the same in both: a person's name.
 */
export type Inside = string | { said: string; english: string };

/**
 * What is put inside this sentence: the reader's words once the sentence is translated, the English ones while it
 * still waits in English, so that a sentence is never half one language and half another ("Das Gespräch selbst:
 * no refund"). The enclosing sentence is chosen first: a round of translating may do the labels and hold back the
 * sentences a person relies on. `said` and `english`: the enclosing sentence, as for `sentenceLanguage`.
 */
export function insideSaid(thing: Inside, said: string, english: string, language: Language): string {
  if (typeof thing === "string") return thing;
  return sentenceLanguage(said, english, language) === language ? thing.said : thing.english;
}

/** The same words drawn ALONE (a row's label): the reader's, as they are. */
export const aloneSaid = (thing: Inside): string => (typeof thing === "string" ? thing : thing.said);
