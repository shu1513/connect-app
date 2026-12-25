/**
 * The sentences of one area in one language, for the server (plans/171-the-app-in-your-language.md).
 *
 * English is written in the code, in the "words" objects. A translation is a file,
 * `src/words/<language>/<area>.json`, that keeps for each sentence's name the English sentence it
 * was made from and the translation (src/lib/home/translated.ts says what follows from that).
 *
 * The file is read plainly from the disk the first time a language is asked for an area. That
 * works alike in the website, in the always-on helper and in the tests; nothing here needs the
 * website. The finished object is kept and the file's text is let go: the website runs in 256 MB
 * and the helper in 160 MB (render.yaml), and a language nobody asks for is never read.
 *
 * Never import this from a file that runs in a browser or in the phone app: it reads the disk.
 * Those are handed their sentences by the server, already in the person's language.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { directionOf, ENGLISH, isLanguage, type Language } from "./home/languages";
import { translated, type Translations } from "./home/translated";

/** Where the translation files are, seen from where the website, the helper, the tests and the check scripts are all started: the project's own folder. */
export const WORDS_FOLDER = path.join(process.cwd(), "src", "words");

/** An area's name is a file's name: small letters, digits and dashes. Nothing else is ever looked for on the disk. */
export const AREA_NAME = /^[a-z][a-z0-9-]*$/;

/** What a translation file holds, read strictly: anything in it that is not [English, translation] under a name is left out. */
export function translationsFrom(text: string): Translations {
  const read: unknown = JSON.parse(text);
  if (read === null || typeof read !== "object" || Array.isArray(read)) throw new Error("a translation file must hold one object");
  // (Built from its entries, so that a sentence named like something every object has, "__proto__", is kept as a sentence.)
  return Object.fromEntries(
    Object.entries(read).flatMap(([name, pair]): Array<[string, readonly [string, string]]> =>
      Array.isArray(pair) && pair.length === 2 && typeof pair[0] === "string" && typeof pair[1] === "string" ? [[name, [pair[0], pair[1]]]] : [],
    ),
  );
}

/**
 * One language's translations of one area, from the disk. No file means nothing is translated
 * yet, which is no error: every sentence is then shown in English. A file that cannot be read as
 * one is said once in the log, and counts as no file.
 */
export function readTranslations(language: Language, area: string, folder: string = WORDS_FOLDER): Translations {
  if (language === ENGLISH || !isLanguage(language) || !AREA_NAME.test(area)) return {};
  let text: string;
  try {
    text = readFileSync(path.join(folder, language, `${area}.json`), "utf8");
  } catch {
    return {};
  }
  try {
    return translationsFrom(text);
  } catch (error) {
    console.error(`[words] src/words/${language}/${area}.json could not be read as translations (${error instanceof Error ? error.message.slice(0, 120) : "unknown error"})`);
    return {};
  }
}

/**
 * The same file for the tool that writes a round (scripts/words.ts): only a file that is not there
 * counts as empty. One that is there and cannot be read stops the round: read as empty, it would be
 * written over, and every translation in it lost.
 */
export function readTranslationsStrictly(language: Language, area: string, folder: string = WORDS_FOLDER): Translations {
  if (language === ENGLISH || !isLanguage(language) || !AREA_NAME.test(area)) throw new Error(`"${language}/${area}" is not a translation file`);
  let text: string;
  try {
    text = readFileSync(path.join(folder, language, `${area}.json`), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
  const read: unknown = JSON.parse(text);
  if (read === null || typeof read !== "object" || Array.isArray(read)) throw new Error("a translation file must hold one object");
  for (const [name, pair] of Object.entries(read)) {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string" || typeof pair[1] !== "string") throw new Error(`"${name}" is not [the English sentence, the translation]`);
  }
  return read as Translations;
}

const kept = new Map<string, { english: unknown; words: unknown }>();

/**
 * A test server started with WORDS_MARKED=1 writes every sentence that has no translation between two marks,
 * "‹Home›", for a reader of another language (plans/171-the-app-in-your-language/02-a-customers-way.md, rule
 * 6): a part of the plan moves sentences without translating them, and this is how a moved screen is told from
 * one that has not been moved. Never on the live site, whatever is set there, and only on a database made for
 * checking (its name ends in "_check"): a marked sentence must never be kept where real people's rows are.
 * An area of emails (its name ends in "-emails") is never marked: what it says is written down and sent.
 */
const WAITING_MARKED = process.env.WORDS_MARKED === "1" && process.env.NODE_ENV !== "production" && onCheckDatabase(process.env.DATABASE_URL);

/** Whether this address is a database made for checking. Anything that cannot be read is not one. */
export function onCheckDatabase(address: string | undefined): boolean {
  try {
    return new URL(address ?? "").pathname.endsWith("_check");
  } catch {
    return false;
  }
}

/** Whether a sentence of this area that waits for a translation is shown between the marks. */
export const waitingMarkedIn = (area: string, marked: boolean = WAITING_MARKED): boolean => marked && !area.endsWith("-emails");

/**
 * The English object `english` of the area `area`, in `language`: the same shape, each sentence
 * translated where a translation made from exactly this English sentence exists, English where
 * not. For English, the object itself.
 *
 * Kept after the first asking (not while developing, so that a changed file shows at once).
 */
export function wordsIn<T>(language: Language, area: string, english: T, folder: string = WORDS_FOLDER): T {
  if (language === ENGLISH) return english;
  const key = `${folder}\n${language}\n${area}`;
  const found = kept.get(key);
  if (found && found.english === english) return found.words as T;
  const words = translated(english, readTranslations(language, area, folder), waitingMarkedIn(area), directionOf(language) === "rtl");
  if (process.env.NODE_ENV !== "development") kept.set(key, { english, words });
  return words;
}
