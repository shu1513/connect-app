/**
 * "We talked 7 times · Since March" and "Last time Dec 2" (plans/164-we-talked.md, rules 1 to 4): what a host is
 * told about her and the customer of a call, and what the customer is told on her page. The founder, 22 December
 * 2026: the two photos side by side stand for "you and Sam", and the words are his ("I prefer "We talked 7 times"").
 *
 * Plain words and plain rules, in the folder the phone apps read too, so the website and the apps can never say it
 * differently. Nothing here decides who may be told: whoever draws these has been handed the numbers already.
 */
import { moneyText } from "./money";

/** How often and when two people have talked, as it is handed to a page: by the rule of "People you have talked to". */
export type Talked = {
  /** The calls the two really had. */
  times: number;
  /** When the first of them started; null when there was none. */
  firstAt: string | null;
  /** When the last of them started; null when there was none. */
  lastAt: string | null;
};

/** "once", "twice", "3 times". */
export function timesWords(times: number): string {
  return times === 1 ? "once" : times === 2 ? "twice" : `${times} times`;
}

/**
 * The two photos stand together only when there is something to stand for, and both are there (rule 3): the two have
 * talked, the reader has a photo, and so has the other. Otherwise there is no pair, and the sentence names the other
 * (a call's row keeps the one photo or letter it always had).
 */
export function photosTogether(times: number, ownPhotoId: string | null | undefined, photoId: string | null | undefined): boolean {
  return times > 0 && Boolean(ownPhotoId) && Boolean(photoId);
}

/** "We talked 7 times", or with a name, where no photos say who "we" are: "Sam and I talked 7 times". */
export function talkedWords(times: number, name: string | null): string {
  return `${name ? `${name} and I` : "We"} talked ${timesWords(times)}`;
}

const partOf = (moment: Date, timeZone: string | undefined, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(moment);
const yearOf = (moment: Date, timeZone: string | undefined) => partOf(moment, timeZone, { year: "numeric" });

/** "Since March"; with its year when the first call was not in this year: "Since March 2025" (the founder: no dot before the year). */
export function sinceWords(firstAt: Date, now: Date, timeZone?: string): string {
  const month = partOf(firstAt, timeZone, { month: "long" });
  const year = yearOf(firstAt, timeZone);
  return `Since ${month}${year === yearOf(now, timeZone) ? "" : ` ${year}`}`;
}

/** A call's day, "Dec 2"; with its year when that was not in this year: "Dec 2, 2025". */
export function callDayWords(at: Date, now: Date, timeZone?: string): string {
  const day = partOf(at, timeZone, { month: "short", day: "numeric" });
  const year = yearOf(at, timeZone);
  return `${day}${year === yearOf(now, timeZone) ? "" : `, ${year}`}`;
}

/** "Last time Dec 2"; with its year when that was not in this year: "Last time Dec 2, 2025". */
export function lastTimeWords(lastAt: Date, now: Date, timeZone?: string): string {
  return `Last time ${callDayWords(lastAt, now, timeZone)}`;
}

/**
 * One call in a host's notes about a person (rule 11). `hosted`: she was its host, so it has a note (`text`, null
 * while she has written none) and the customer's own words for it (`words`: what he typed when he asked for that
 * call, null when he typed nothing). A call where she was the customer has its day only (rule 14).
 */
export type CallNote = { callId: string; startsAt: string; hosted: boolean; words: string | null; text: string | null };

/** Her notes about one person: the lasting note, and the calls of the two, the newest first. */
export type NotesWith = { lasting: string | null; calls: CallNote[] };

/**
 * The note she reads beside a coming call (rule 8): the newest call's note that has words, with when that call
 * started; or, when no call has one, her lasting note (`callAt` null).
 */
export type LatestNote = { text: string; callAt: string | null };

/** Over the calls of her notes that stand folded away: "1 earlier call", "4 earlier calls" (rule 11). */
export const earlierCallsWords = (count: number): string => `${count} earlier ${count === 1 ? "call" : "calls"}`;

/** How many calls of her notes about a person stand open; the rest are behind "4 earlier calls". */
export const CALL_NOTES_OPEN = 3;

/**
 * The first line whole: "We talked 7 times · Since March". "Since" follows from the second call on: after one call
 * it would only say the month of "Last time" again.
 */
export function talkedLine(talked: Talked, name: string | null, now: Date, timeZone?: string): string {
  const since = talked.times > 1 && talked.firstAt ? ` · ${sinceWords(new Date(talked.firstAt), now, timeZone)}` : "";
  return `${talkedWords(talked.times, name)}${since}`;
}

/**
 * "Sam paid $420.00 in total" (rule 23): what the customer has paid the host, on the page about him only. The
 * founder, 23 December 2026: "Show what he paid", "with tips and membership". One number and no list of what it is
 * made of, so the phone apps, which are told nothing about a tip, say the same as the website.
 */
export const paidWords = (name: string, cents: number): string => `${name} paid ${moneyText(cents)} in total`;

/**
 * The address of the page about one person (plans/164, rule 16): only a host they were a customer of can open it.
 * Her notes about them stand open there.
 */
export const personPage = (personId: string): string => `/contacts/${encodeURIComponent(personId)}`;

/** The link to that page beside a call: "Sam's page". */
export const pageWords = (name: string): string => `${name}'s page`;

/**
 * A person's row on "People you have talked to" (rule 18): "Talked 7 times", and where they stand with her
 * membership in a word or two, when there is something between the two: "Talked 7 times · Member".
 */
export function rowWords(times: number, standing: string | null): string {
  return `Talked ${timesWords(times)}${standing ? ` · ${standing}` : ""}`;
}
