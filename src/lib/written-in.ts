import { EMAIL_FRAME } from "./email-frame-words";
import { ENGLISH, type Language } from "./home/languages";
import { readTranslations, waitingMarkedIn, WORDS_FOLDER } from "./words";

const FRAME = "email-frame";
const kept = new Map<string, boolean>();

/**
 * Whether what the app writes to a person has been translated into this language yet. An email is made of whole
 * sentences from several groups, some of them shared with screens that were translated in an earlier round: written
 * for a language whose emails still wait, it would come out as English with a translated line here and there. So
 * until the emails' own greeting ("Hi {name},", the first sentence of the group "email-frame") has a translation in a
 * language, everything written to a person of that language is English, whole. One round of translating fills the
 * greeting and the emails together; a round that leaves the emails out leaves the greeting out.
 *
 * Asked of the translation file itself, not of the words: a language whose greeting reads "Hi {name}," like the
 * English one is translated all the same. A translation made from an older English greeting does not count.
 * On a test server that marks waiting sentences every language counts, so that a moved email shows its marks.
 * (The two sign-in emails of part 1 are translated already and ask `languageOfAccount`, not this.)
 *
 * Kept after the first asking (not while developing, so that a changed file shows at once).
 */
export function writtenIn(language: Language, folder: string = WORDS_FOLDER, marked: boolean = waitingMarkedIn(FRAME)): boolean {
  if (language === ENGLISH || marked) return true;
  const key = `${folder}\n${language}`;
  const found = kept.get(key);
  if (found !== undefined) return found;
  const written = readTranslations(language, FRAME, folder).hi?.[0] === EMAIL_FRAME.hi;
  if (process.env.NODE_ENV !== "development") kept.set(key, written);
  return written;
}
