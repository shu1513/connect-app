/**
 * The languages Connect speaks, and the rule that turns what a phone or a browser says about its
 * owner into one of them (plans/171-the-app-in-your-language.md).
 *
 * The founder's list, 23 December 2026: English and 24 more. English is what anybody sees whose
 * language is not here, or is not open yet.
 *
 * It lives in this folder because the phone app's bundler reads only three folders of the website
 * (mobile/metro.config.js), and this is one of them. Plain, with nothing of the server in it, and
 * it imports nothing.
 */
export const LANGUAGES = [
  { code: "en", name: "English", english: "English" },
  { code: "de", name: "Deutsch", english: "German" },
  { code: "fr", name: "Français", english: "French" },
  { code: "es", name: "Español", english: "Spanish" },
  { code: "it", name: "Italiano", english: "Italian" },
  { code: "pt-BR", name: "Português (Brasil)", english: "Portuguese (Brazil)" },
  { code: "pt-PT", name: "Português (Portugal)", english: "Portuguese (Portugal)" },
  { code: "zh-Hans", name: "简体中文", english: "Chinese (Simplified)" },
  { code: "zh-Hant", name: "繁體中文", english: "Chinese (Traditional)" },
  { code: "ja", name: "日本語", english: "Japanese" },
  { code: "ko", name: "한국어", english: "Korean" },
  { code: "nl", name: "Nederlands", english: "Dutch" },
  { code: "pl", name: "Polski", english: "Polish" },
  { code: "tr", name: "Türkçe", english: "Turkish" },
  { code: "id", name: "Bahasa Indonesia", english: "Indonesian" },
  { code: "ar", name: "العربية", english: "Arabic" },
  { code: "hi", name: "हिन्दी", english: "Hindi" },
  { code: "sv", name: "Svenska", english: "Swedish" },
  { code: "da", name: "Dansk", english: "Danish" },
  { code: "nb", name: "Norsk", english: "Norwegian" },
  { code: "fi", name: "Suomi", english: "Finnish" },
  { code: "el", name: "Ελληνικά", english: "Greek" },
  { code: "cs", name: "Čeština", english: "Czech" },
  { code: "hu", name: "Magyar", english: "Hungarian" },
  { code: "ro", name: "Română", english: "Romanian" },
] as const;

export type Language = (typeof LANGUAGES)[number]["code"];

/** What anybody sees whose language is not known, not in the list, or not open. */
export const ENGLISH: Language = "en";

const CODES: readonly string[] = LANGUAGES.map((language) => language.code);

export function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && CODES.includes(value);
}

/** The languages written from right to left: a page or a screen in one of them is mirrored. */
const RIGHT_TO_LEFT: readonly Language[] = ["ar"];

export function directionOf(language: Language): "ltr" | "rtl" {
  return RIGHT_TO_LEFT.includes(language) ? "rtl" : "ltr";
}

/**
 * How a date or a clock time is written on a page in `language`, for `toLocaleString` and its
 * like; `own` is what the browser or the phone calls its own language ("de-AT").
 *
 * Undefined means "the device's own way", which is what every page did before there were
 * languages. It stays so on an English page: someone in London goes on reading "24 Dec, 15:00".
 * It stays so too where the device's own language IS the page's: an Austrian phone writes a date
 * the Austrian way. Only a page in a language the device does not speak names the language, so
 * that the month is not written in another language than the sentence around it.
 */
export function dateLocaleOf(language: Language, own: string | null | undefined): string | undefined {
  if (language === ENGLISH) return undefined;
  return own && languageOf(own) === language ? undefined : language;
}

/**
 * How a moment is written that stands INSIDE a sentence which names its own language (`written`), on a page or a
 * screen in `language` whose own way of writing dates is `own` (what `dateLocaleOf` gave). A sentence in the page's
 * language: the page's way. A sentence that still waits for its translation is English on a page of another
 * language: the American way, so nobody reads "taken back on 15. Dez.".
 */
export function writtenLocaleOf(written: Language, language: Language, own: string | undefined): string | undefined {
  if (written === language) return own;
  return written === ENGLISH ? "en-US" : written;
}

/** A language's name in that language, as the list a person chooses from shows it: "Deutsch", "日本語". */
export function ownNameOf(language: Language): string {
  return LANGUAGES.find((one) => one.code === language)?.name ?? language;
}

/** Portuguese as written in Portugal is also the one of these countries; every other Portuguese is Brazil's. */
const PORTUGALS = ["pt", "ao", "mz", "cv", "gw", "st", "tl"];
/** Chinese is written in traditional characters there; everywhere else in simplified ones. */
const TRADITIONAL = ["tw", "hk", "mo"];
/** The languages that need no rule: the first part of the tag is our code. */
const PLAIN = ["en", "de", "fr", "es", "it", "ja", "ko", "nl", "pl", "tr", "id", "ar", "hi", "sv", "da", "fi", "el", "cs", "hu", "ro"];

/**
 * One language tag as a phone or a browser writes it ("de-AT", "pt_BR", "zh-Hant-HK", "es-419")
 * turned into one of our languages, or null when it is none of them.
 */
export function languageOf(tag: string): Language | null {
  const parts = tag.trim().toLowerCase().split(/[-_]/);
  const first = parts[0];
  // What follows a single letter ("-x-", "-u-") is a private note or a setting, not a way of writing or a place.
  const note = parts.findIndex((part, place) => place > 0 && part.length === 1);
  const rest = parts.slice(1, note === -1 ? undefined : note);
  if (first === "zh") {
    // The way of writing, when the tag names it, says more than the place: "zh-Hans-HK" is simplified.
    if (rest.includes("hant")) return "zh-Hant";
    if (rest.includes("hans")) return "zh-Hans";
    return rest.some((part) => TRADITIONAL.includes(part)) ? "zh-Hant" : "zh-Hans";
  }
  if (first === "pt") return rest.some((part) => PORTUGALS.includes(part)) ? "pt-PT" : "pt-BR";
  // Both ways of writing Norwegian, and the old code for the two together.
  if (first === "nb" || first === "nn" || first === "no") return "nb";
  // The code some older phones still send for Indonesian.
  if (first === "in") return "id";
  return PLAIN.includes(first) ? (first as Language) : null;
}

/**
 * The language for someone, from the tags their phone or browser gave, in their own order of
 * preference: the first one that is ours AND open. English is always open, and it is the answer
 * when nothing fits. So someone who reads Arabic first and French second gets French while Arabic
 * is still closed.
 */
export function languageFor(tags: readonly string[], open: readonly string[]): Language {
  for (const tag of tags) {
    const language = languageOf(tag);
    if (language && (language === ENGLISH || open.includes(language))) return language;
  }
  return ENGLISH;
}

/** No browser sends more than a handful; a longer header is cut, not refused. */
const MOST_TAGS = 20;

/**
 * The tags of a browser's "Accept-Language" header, or of the mark the phone app sends, in the
 * person's order of preference. "de-CH,de;q=0.9,en;q=0.8" gives ["de-CH", "de", "en"]. A tag the
 * person ruled out (q=0) and "any" (*) are left out. Whatever is not a tag is skipped.
 */
export function tagsOf(header: string | null | undefined): string[] {
  if (!header) return [];
  const found: Array<{ tag: string; weight: number; place: number }> = [];
  for (const [place, piece] of header.slice(0, 1000).split(",").entries()) {
    const [first, ...settings] = piece.split(";");
    const tag = first.trim();
    if (!/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{1,8})*$/.test(tag)) continue;
    // The weight a browser gives a language: "q=0.8". A weight that is no number from 0 to 1 is no weight: the tag is skipped.
    const q = settings.map((setting) => /^\s*q\s*=(.*)$/i.exec(setting)?.[1].trim()).find((value) => value !== undefined);
    const weight = q === undefined ? 1 : /^(0(\.\d{0,3})?|1(\.0{0,3})?)$/.test(q) ? Number(q) : 0;
    if (weight <= 0) continue;
    found.push({ tag, weight, place });
  }
  return found
    .sort((a, b) => b.weight - a.weight || a.place - b.place)
    .slice(0, MOST_TAGS)
    .map((one) => one.tag);
}

/**
 * The list of open languages as the founder's switch keeps it: codes with commas between them.
 * Anything in it that is not one of our codes is dropped, and English is never in it: it is open
 * always.
 */
export function openLanguagesFrom(kept: string | null | undefined): Language[] {
  const seen = new Set<Language>();
  for (const piece of (kept ?? "").split(",")) {
    const code = piece.trim();
    if (isLanguage(code) && code !== ENGLISH) seen.add(code);
  }
  return LANGUAGES.map((language) => language.code).filter((code) => seen.has(code));
}

/**
 * The language in effect for one person at one moment.
 *
 *   - `chosen`: the language they picked themselves on their account page (or, signed out, with
 *     the small link), or null.
 *   - `tags`: what their phone or browser says.
 *   - `open`: the languages the founder has opened.
 *   - `founder`: a founder's account may look at a language that is still closed, by choosing it.
 *
 * A choice that is closed (again) counts as no choice: the phone or browser is asked next.
 */
export function languageInEffect(asked: { chosen: string | null | undefined; tags: readonly string[]; open: readonly string[]; founder?: boolean }): Language {
  const { chosen } = asked;
  if (isLanguage(chosen) && (chosen === ENGLISH || asked.open.includes(chosen) || asked.founder === true)) return chosen;
  return languageFor(asked.tags, asked.open);
}
