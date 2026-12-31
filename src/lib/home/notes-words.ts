/**
 * A host's notes about a person and about a call, in a person's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3t): the area "notes". The page she writes on
 * (plans/139-a-persons-box-and-notes.md: no boxes and no "Save"), the latest note beside a coming call, and her
 * notes for each call of the two (plans/164-we-talked.md, rules 8 to 15).
 *
 * Sentences only. Not here, because each stands once: the heading "My notes with Sam" (the area "person",
 * `notesWithSaid`), "Saving…" and "Something went wrong. Please try again." (the area "sign-in").
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { say } from "./say";

export const NOTES_WORDS = {
  /** The small word over the page. */
  label: "Notes",
  /**
   * The small words over a call's own note on the page after that call, in place of its bare day (the founder,
   * 24 December 2026: a date over one box and "Notes" over the next, "this part is confusing"). "My notes", as people
   * say it and as her lasting note is headed ("My notes with Sam"): the founder, 31 December 2026.
   */
  thisCall: "My notes on this call",
  /**
   * Grey, in that call's own note on the page after the call while it is empty: what the note is for, for a host
   * who has just had her first call (the sentence is the founder's own, 31 December 2026). It can take two lines.
   */
  forFutureCalls: "Anything that helps my future calls with {name}",
  /** Grey, in an empty page. */
  empty: "Write a note…",
  /** Grey, under a page that has text: a touch puts the cursor at the end. Also the way to her notes where she has written none yet. */
  add: "Add a note…",
  saved: "Saved",
  /** Under a page that is nearly full: how many characters still fit. */
  left: "{left, plural, one {# character left.} other {# characters left.}}",
  /** After a refusal: what she typed stays in the page. It follows the refusal's own sentence. */
  kept: "Your last change was not saved. What you typed is still here.",
  signedOut: "You are not signed in any more. Copy what you typed, sign in again, and write it in then.",
  someoneElse: "Someone else is signed in on this device now. Copy what you typed, sign in again as yourself, and write it in then.",
  /** Asked before a link inside Connect is followed while a change is not saved yet. */
  leave: "Your note is not saved yet. Leave this page?",
  /** Under a latest note of more than four lines: opens the rest. */
  showMore: "Show more",
  /** Over the calls of her notes that stand folded away (plans/164, rule 11). */
  earlierCalls: "{count, plural, one {# earlier call} other {# earlier calls}}",
  /** What a screen reader hears for one call's own note in the phone apps: the heading her notes have, and that call's day. "My notes with Sam, Dec 2". */
  callNote: "{title}, {day}",
} as const;
export type NotesWords = typeof NOTES_WORDS;

/** "12 characters left.", "1 character left." */
export function leftSaid(words: Pick<NotesWords, "left">, left: number, language: string): string {
  return say(words.left, { left }, language);
}

/** "Anything that helps my future calls with Sam" */
export function forFutureCallsSaid(words: Pick<NotesWords, "forFutureCalls">, name: string, language: string): string {
  return say(words.forFutureCalls, { name }, language);
}

/** "1 earlier call", "4 earlier calls". */
export function earlierCallsSaid(words: Pick<NotesWords, "earlierCalls">, count: number, language: string): string {
  return say(words.earlierCalls, { count }, language);
}
