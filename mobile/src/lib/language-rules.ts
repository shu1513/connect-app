/**
 * The plain logic of the app's language (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1c).
 * No phone in it, so it can be tested on its own.
 *
 * The app decides nothing about languages. It tells the server which languages the phone is set to, in the
 * owner's order, with every request; the server answers in the person's own choice, else the first of those
 * that the founder has opened, else English, and says which one in its opening answer. The app says its own
 * screens in that same language, so a screen never mixes two.
 */
import { ENGLISH, isLanguage, type Language } from "../../../src/lib/home/languages";

/** A language as a phone names it: "de", "de-CH", "zh-Hans-CN". Nothing else goes into the app's mark. */
const TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
/**
 * A phone's tag without what it says about calendars and digits: an Android phone names Arabic as
 * "ar-EG-u-nu-latn" and German as "de-DE-u-ca-gregory". Everything from the first one-letter piece on is such
 * an addition, and says nothing about the language.
 */
function plain(tag: string): string {
  const pieces = tag.split("-");
  const addition = pieces.findIndex((piece, place) => place > 0 && piece.length === 1);
  return (addition === -1 ? pieces : pieces.slice(0, addition)).join("-");
}
/** More than a few says nothing more: the first that is open counts. */
const MOST = 8;

/**
 * What the app says about its phone in the mark "x-connect-language": the phone's languages in the owner's
 * order, as a browser writes them ("de-CH,de,en"). A phone that names none, or nothing that reads as a
 * language, is said as English: the mark is still sent, because it is also how the server knows that this copy
 * of the app can speak other languages at all.
 */
export function phoneTags(locales: readonly { languageTag?: unknown }[] | null | undefined): string {
  const tags: string[] = [];
  for (const locale of locales ?? []) {
    const tag = typeof locale?.languageTag === "string" ? plain(locale.languageTag.trim()) : "";
    if (TAG.test(tag) && !tags.includes(tag) && tags.length < MOST) tags.push(tag);
  }
  return tags.length > 0 ? tags.join(",") : ENGLISH;
}

/**
 * The language the server's opening answer names, when it names one of ours. Null for a server from before the
 * plan, or anything else: the app then stays as it is.
 */
export function languageNamed(start: unknown): Language | null {
  const named = start !== null && typeof start === "object" && "language" in start ? start.language : null;
  return isLanguage(named) ? named : null;
}

/** What the phone kept as the language of last time, read back: one of ours, or English. */
export function keptLanguage(kept: unknown): Language {
  return isLanguage(kept) ? kept : ENGLISH;
}
