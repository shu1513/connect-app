/**
 * The day a week starts on in the month calendar of a host's open times, for a reader of a language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2e): Monday in German, Sunday in American
 * English, Saturday in Arabic. Counted as the calendar counts: 0 Sunday, 1 Monday … 6 Saturday.
 *
 * The rule follows the one for dates (`dateLocaleOf`, ./languages.ts):
 *
 *   - An English page is exactly as before there were languages: the device's own way, and Sunday when the
 *     device cannot say. Someone in London goes on seeing Monday first.
 *   - A page in the device's own language: the device's own way too. A phone set to Austrian German says
 *     Monday, a browser set to Mexican Spanish says Sunday, and a person who chose another day in their
 *     phone's settings keeps it.
 *   - A page in a language the device does not speak (Lena reads German on an English phone): the custom of
 *     that language. The device's own knowledge of languages is asked first; the phone apps' engine has none,
 *     so the answers for our 25 languages are also written out below.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { ENGLISH, languageOf, type Language } from "./languages";

/**
 * Where no device can say: the first day of the week for each of our languages, as the world's shared list of
 * such customs has it for the country a language is most spoken in (Unicode CLDR 49; a test holds this to what
 * the device itself answers, where it can).
 */
export const WEEK_STARTS: Readonly<Record<Language, number>> = {
  en: 0,
  de: 1,
  fr: 1,
  es: 1,
  it: 1,
  "pt-BR": 0,
  "pt-PT": 0,
  "zh-Hans": 1,
  "zh-Hant": 0,
  ja: 0,
  ko: 0,
  nl: 1,
  pl: 1,
  tr: 1,
  id: 0,
  ar: 6,
  hi: 0,
  sv: 1,
  da: 1,
  nb: 1,
  fi: 1,
  el: 1,
  cs: 1,
  hu: 1,
  ro: 1,
};

/**
 * What this device knows about the weeks of a language or a place ("de", "en-GB"): 0 Sunday … 6 Saturday. Null
 * where it has no such knowledge (an older browser, the phone apps' engine) or does not know the tag.
 */
export function weekInfoOf(tag: string): number | null {
  try {
    // (Browsers name it two ways: a function in the newer ones, a plain value in the older.)
    const locale = new Intl.Locale(tag) as Intl.Locale & { getWeekInfo?: () => { firstDay?: unknown }; weekInfo?: { firstDay?: unknown } };
    const firstDay = locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay;
    // The device counts 1 Monday … 7 Sunday.
    return typeof firstDay === "number" && Number.isInteger(firstDay) && firstDay >= 1 && firstDay <= 7 ? firstDay % 7 : null;
  } catch {
    return null;
  }
}

/** The custom of a language, whatever the device: asked of the device where it knows, read from the list where not. */
export function weekStartOfLanguage(language: Language): number {
  return weekInfoOf(language) ?? WEEK_STARTS[language];
}

/**
 * The first day of the week on a page or a screen in `language`.
 *
 * `own`: what the browser or the phone calls its own language ("de-AT"), when known. `ownStart`: the day the
 * device's own weeks start on (0 Sunday … 6 Saturday), or null when it cannot say.
 */
export function weekStartFor(language: Language, own: string | null | undefined, ownStart: number | null): number {
  if (language === ENGLISH) return ownStart ?? 0;
  if (own && ownStart !== null && languageOf(own) === language) return ownStart;
  return weekStartOfLanguage(language);
}
