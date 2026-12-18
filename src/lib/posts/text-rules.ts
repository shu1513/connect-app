/**
 * Short text posts by hosts (plans/144-text-posts-by-hosts.md): the rules that are plain logic. The numbers, how
 * the words she typed are read, and what counts as a web address. No database, nothing imported: the box in the
 * browser counts with the same reading as the server.
 *
 * The numbers are starting values, chosen by the builder with the founder's leave (the plan's answers 1 to 7).
 */

export const TEXT_POSTS = {
  /** A post holds at most this many characters. */
  wordsMax: 500,
  /** The count beside "Post" turns red when so many characters are left, or fewer. */
  countRedFrom: 20,
  /** At most this many posts within `withinHours` (M6). A deleted post does not count. */
  most: 3,
  withinHours: 24,
  /** Her page shows her newest so many text posts (M11). */
  onPage: 30,
  /** The founder's list holds the newest so many. */
  staffList: 50,
  /** The founder's few words at "Take down" are cut at this many characters. */
  noteMax: 200,
  /** When so many different people have an open report about a post, it is hidden until the founder has looked (M5). */
  hideAtReporters: 3,
  /** Only their reports of the last so many days count toward them (the founder, 17 December 2026: F8). */
  reportsWithinDays: 7,
  /** Only a reporter whose account is at least this many days old counts toward them (M5). */
  reporterDays: 3,
  /** With so many of her posts taken down she cannot post until the founder lets her again (M7). */
  strikes: 2,
} as const;

/** What a report calls a text post, as the place it was made from: `/report?textpost=<number>` (src/lib/safety/reports.ts). */
export const TEXT_POST_PLACE = "textpost";

/**
 * The words as they are kept: line breaks stay, a row of empty lines becomes one (M1), and nothing stands before
 * the first word or after the last. A tab or any other blank is a space. Characters that are no writing at all
 * (the control characters) are left out: the database refuses one of them, and none can be seen.
 *
 * The blanks at a line's end are taken off line by line. One pattern for "blanks before a line's end" takes very
 * long on a long row of blanks with a letter after it, and this runs before the length is looked at.
 *
 * The line breaks some programs paste (U+2028, U+2029) are line breaks. Words in which nothing can be seen (a lone
 * zero-width space) are nothing written; such a sign inside words that can be seen stays.
 */
export function readWords(typed: string): string {
  const words = typed
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/[^\S\n]/g, " ")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return /[^\p{Cf}\s]/u.test(words) ? words : "";
}

/** How long a post is: whole characters, so that a picture-letter counts as one (as `cutWords` counts a title). */
export function lengthOf(words: string): number {
  return Array.from(words).length;
}

/**
 * Whether the words hold a web address (M2). The rule the app already has for names (`LINKISH` in
 * src/lib/disputes/proof.ts): "http:", "https:", "www.", a letter or digit followed by a dot and two or more
 * letters, or four numbers with dots between them (192.0.2.1). Without that rule's "@" (an @name is allowed) and
 * without three numbers with dots (a date, 17.12.2026). A letter is a letter of any alphabet, so "café.com" is
 * caught as "cafe.com" is. No list of endings: a full list holds "it", "is", "so" and "to".
 *
 * Three small points beyond that rule. "www." counts only at the start of a word, so "Awww. Thank you!" goes
 * through. The words are looked at in their plain form (the wide dot of "example．com" is a dot, and an accent
 * typed as a sign of its own belongs to its letter); what is kept is still what she typed. And an accent or
 * vowel sign counts with its letter, for the alphabets that write them apart. The full stop of Chinese and
 * Japanese ("。") is not a dot here: a sentence follows it without a space, so every second post would be refused.
 *
 * So an email address is refused too, and a sentence with no space after its full stop ("See you soon.Bye"): the
 * sentence she reads says how to fix that. An address spelled out ("my site dot com") is not caught.
 */
const WEB_ADDRESS = /https?:|(?<![\p{L}\p{M}\p{N}])www\.|[\p{L}\p{M}\p{N}]\.[\p{L}\p{M}]{2,}|\d+\.\d+\.\d+\.\d+/iu;
export function hasWebAddress(words: string): boolean {
  return WEB_ADDRESS.test(words.normalize("NFKC"));
}

/** The start of a post on one line, for the box that asks before "Delete": so that she sees which post it is. */
export function firstWords(words: string, most = 80): string {
  const letters = Array.from(words.replace(/\s+/g, " "));
  return letters.length <= most ? letters.join("") : `${letters.slice(0, most).join("").trimEnd()}…`;
}

/** The founder's few words at "Take down", as they are kept: one line, cut at the limit. Empty when nothing was typed. */
export function readNote(typed: string): string {
  return Array.from(readWords(typed).replace(/\s+/g, " ")).slice(0, TEXT_POSTS.noteMax).join("");
}

/** Why a post was not posted. */
export type WriteRefusal =
  | "nothing"
  | "too_long"
  | "web_address"
  | "word"
  | "too_many"
  /** Two of her posts were taken down (M7). */
  | "stopped"
  /** She has not passed the ID check (M10). */
  | "id"
  /** The founder's switch is off, her page is not open to everyone, or her account is paused or closed. */
  | "not_now";

/** What the line she writes in holds after the server's answer: a sentence, and the words that stay in the line. */
export type WriteBoxState = { error: string | null; done: string | null; draft: string };
