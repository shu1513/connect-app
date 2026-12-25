/**
 * "We talked 7 times · Since March" and "Last time Dec 2" (plans/164-we-talked.md, rules 1 to 4): what a host is
 * told about her and the customer of a call, and what the customer is told on her page. The founder, 22 December
 * 2026: the two photos side by side stand for "you and Sam", and the words are his ("I prefer "We talked 7 times"").
 *
 * Plain words and plain rules, in the folder the phone apps read too, so the website and the apps can never say it
 * differently. Nothing here decides who may be told: whoever draws these has been handed the numbers already.
 *
 * The two lines are said in the reader's language (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2k): their sentences are `WE_TALKED_WORDS`, the area "we-talked", and whoever draws them hands the sentences as
 * said to the reader, and the reader's language. What only a host reads on her own pages (a person's row, "Sam's
 * page", what he paid, her folded notes) is still built here in English, and moves with part 3.
 */
import { ENGLISH } from "./languages";
import { moneyText } from "./money";
import { say } from "./say";

/**
 * The sentences of the two lines. Sentences only: the functions that fill one stand below.
 *
 * `times`: how many calls the two had (never 0). "once" and "twice" are said as a person would. `month`: a month
 * as the reader's language writes it, with its year when that is not this year ("March", "March 2025"). `day`: a
 * day the same way ("Dec 2", "Dec 2, 2025").
 */
export const WE_TALKED_WORDS = {
  /** Beside the two photos, which say who "we" are. */
  weTalked: "{times, plural, one {We talked once} =2 {We talked twice} other {We talked # times}}",
  /** Where no two photos stand beside the line: the other person by name. */
  namedTalked: "{times, plural, one {{name} and I talked once} =2 {{name} and I talked twice} other {{name} and I talked # times}}",
  since: "Since {month}",
  lastTime: "Last time {day}",
  /** The first line whole, from the second call on: "We talked 7 times · Since March". */
  line: "{talked} · {since}",
} as const;

export type WeTalkedWords = typeof WE_TALKED_WORDS;

/**
 * Who reads: their language, their time zone, and how their device writes a date in that language (`locale`, where
 * it has a way of its own: an Austrian phone that reads German). An English reader's dates are American, as they
 * always were here, whatever the device.
 */
export type TalkedReader = { language: string; timeZone?: string; locale?: string };

/** How often and when two people have talked, as it is handed to a page: by the rule of "People I have talked to". */
export type Talked = {
  /** The calls the two really had. */
  times: number;
  /** When the first of them started; null when there was none. */
  firstAt: string | null;
  /** When the last of them started; null when there was none. */
  lastAt: string | null;
};

/** "once", "twice", "3 times": for a person's row on a host's own page (`rowWords`), which is still English. */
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
export function talkedWords(words: Pick<WeTalkedWords, "weTalked" | "namedTalked">, times: number, name: string | null, language: string): string {
  return name ? say(words.namedTalked, { times, name }, language) : say(words.weTalked, { times }, language);
}

/**
 * How a date inside one of these sentences is written. English the American way, to the letter as before. Another
 * language its own way, but only once its sentence is translated: while the sentence still waits in English, its
 * date is English too, so nobody reads "Since März" (the same rule as a person's average, ./small-words.ts).
 */
function dateWay(said: string, english: string, reader: TalkedReader): string {
  if (reader.language === ENGLISH || said.includes(english)) return "en-US";
  return reader.locale ?? reader.language;
}

function partOf(moment: Date, way: string, timeZone: string | undefined, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(way, { ...options, timeZone }).format(moment);
  } catch {
    // A device that does not know this language's dates: the American way, which every device knows.
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(moment);
  }
}
/** The year a moment falls in, where the reader is: only ever compared, never shown. */
const yearOf = (moment: Date, timeZone: string | undefined) => new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone }).format(moment);

/** "Since March"; with its year when the first call was not in this year: "Since March 2025" (the founder: no dot before the year). */
export function sinceWords(words: Pick<WeTalkedWords, "since">, firstAt: Date, now: Date, reader: TalkedReader): string {
  const thisYear = yearOf(firstAt, reader.timeZone) === yearOf(now, reader.timeZone);
  const month = partOf(firstAt, dateWay(words.since, WE_TALKED_WORDS.since, reader), reader.timeZone, thisYear ? { month: "long" } : { month: "long", year: "numeric" });
  return say(words.since, { month }, reader.language);
}

/** A day as `way` writes it, "Dec 2"; with its year when that was not in this year: "Dec 2, 2025". */
function dayIn(way: string, at: Date, now: Date, timeZone: string | undefined): string {
  const thisYear = yearOf(at, timeZone) === yearOf(now, timeZone);
  return partOf(at, way, timeZone, thisYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
}

/** A call's day, "Dec 2"; with its year when that was not in this year: "Dec 2, 2025". It stands alone, over a note or a video, so it follows the reader's language as every date on a page does. */
export function callDayWords(at: Date, now: Date, reader: TalkedReader): string {
  return dayIn(reader.language === ENGLISH ? "en-US" : (reader.locale ?? reader.language), at, now, reader.timeZone);
}

/** "Last time Dec 2"; with its year when that was not in this year: "Last time Dec 2, 2025". */
export function lastTimeWords(words: Pick<WeTalkedWords, "lastTime">, lastAt: Date, now: Date, reader: TalkedReader): string {
  return say(words.lastTime, { day: dayIn(dateWay(words.lastTime, WE_TALKED_WORDS.lastTime, reader), lastAt, now, reader.timeZone) }, reader.language);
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
// plans/171, part 3: a host's screen, moved later.
export const earlierCallsWords = (count: number): string => `${count} earlier ${count === 1 ? "call" : "calls"}`;

/** How many calls of her notes about a person stand open; the rest are behind "4 earlier calls". */
export const CALL_NOTES_OPEN = 3;

/**
 * The first line whole: "We talked 7 times · Since March". "Since" follows from the second call on: after one call
 * it would only say the month of "Last time" again.
 */
export function talkedLine(words: Pick<WeTalkedWords, "weTalked" | "namedTalked" | "since" | "line">, talked: Talked, name: string | null, now: Date, reader: TalkedReader): string {
  const said = talkedWords(words, talked.times, name, reader.language);
  if (talked.times <= 1 || !talked.firstAt) return said;
  return say(words.line, { talked: said, since: sinceWords(words, new Date(talked.firstAt), now, reader) }, reader.language);
}

/**
 * "Sam paid $420.00 in total" (rule 23): what the customer has paid the host, on the page about him only. The
 * founder, 23 December 2026: "Show what he paid", "with tips and membership". One number and no list of what it is
 * made of, so the phone apps, which are told nothing about a tip, say the same as the website.
 */
// plans/171, part 3: a host's screen, moved later.
export const paidWords = (name: string, cents: number): string => `${name} paid ${moneyText(cents)} in total`;

/**
 * The address of the page about one person (plans/164, rule 16): only a host they were a customer of can open it.
 * Her notes about them stand open there.
 */
export const personPage = (personId: string): string => `/contacts/${encodeURIComponent(personId)}`;

/** The link to that page beside a call: "Sam's page". */
// plans/171, part 3: a host's screen, moved later.
export const pageWords = (name: string): string => `${name}'s page`;

/**
 * A person's row on "People I have talked to" (rule 18): "Talked 7 times", and where they stand with her
 * membership in a word or two, when there is something between the two: "Talked 7 times · Member".
 */
// plans/171, part 3: a host's screen, moved later.
export function rowWords(times: number, standing: string | null): string {
  return `Talked ${timesWords(times)}${standing ? ` · ${standing}` : ""}`;
}
