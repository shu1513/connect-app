/**
 * The names of the days of the week and of the hours of a day, where they are DRAWN for a person: the letters
 * over the week bars, the rows of the small week, the hours a follower chooses between
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a).
 *
 * English reads exactly as it was written by hand before there were languages ("Mon", "2 PM"). Every other
 * language is asked of the device's own knowledge of dates ("Mo", "14 Uhr"), so nothing here is translated by
 * anyone. The names that RULES read (which weekday a moment falls on) are not these: they stay English inside.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { ENGLISH, languageOf, type Language } from "./languages";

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
