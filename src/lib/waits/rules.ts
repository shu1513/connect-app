/**
 * The rule of "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): from the times that
 * are open for a waiting person right now and what he already knows, which of them are news, and
 * whether he is told now. Plain logic that reads nothing from the database, so it can be tested on its own. (The
 * file the moment writer builds on opens the database, so a test of this file stands in for "@/db".)
 */
import { Temporal } from "@js-temporal/polyfill";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { markAt, WAIT_HOURS } from "@/lib/home/wait-hours";
import { momentInSentence } from "@/lib/moment-written";
import { WAIT_EMAIL, type WaitEmailWords } from "./email-words";

const HOUR = 3_600_000;

export const WAIT = {
  /** One person gets at most one message about one host in this long. */
  tellEveryMs: 24 * HOUR,
  /** How often the helper looks. */
  roundEveryMs: 5 * 60_000,
  /** A message names at most this many times, then "and 4 more". */
  namedTimes: 3,
  /** "She is available now" (plans/160): one person gets at most one phone notification about one host in this long. */
  nowEveryMs: 24 * HOUR,
  /** Such a notification is held this long, and looked at again before it goes: a host who switched on by mistake tells nobody. */
  nowHoldMs: 60_000,
  /** How often the helper looks for people to tell that a host is available now. */
  nowRoundEveryMs: 60_000,
  /** In one stretch she is available in, a notification that was dropped before it went is written again at most this often in all. */
  nowTries: 3,
} as const;

/** Whether this moment is inside an hour the person marked, on the clock his marks are in. */
export function markedNow(marks: readonly number[], timeZone: string, now: number | Date): boolean {
  const mark = markAt(now, timeZone);
  return mark !== null && marks.includes(mark);
}

/**
 * The end of the run of marked hours this moment is in: the start of the first hour after it that he did not mark,
 * on the clock his marks are in. Null outside his marks. Found by asking that clock a quarter of an hour at a
 * time (every clock on earth is set to a quarter), so a zone half an hour off, and the night a clock is moved, come
 * out right. Someone who marked the whole week has no end: about a week from now.
 */
export function markedUntil(marks: readonly number[], timeZone: string, now: number | Date): number | null {
  const QUARTER = 15 * 60_000;
  const at = new Date(now).getTime();
  const marked = new Set(marks);
  const inside = (moment: number) => {
    const mark = markAt(moment, timeZone);
    return mark !== null && marked.has(mark);
  };
  if (!inside(at)) return null;
  let moment = Math.floor(at / QUARTER) * QUARTER + QUARTER;
  for (let step = 0; step < WAIT_HOURS.inAWeek * 4 && inside(moment); step++) moment += QUARTER;
  return moment;
}

/**
 * The key of the phone notification "she is available now": the host, the stretch she is available in, and which
 * try it is. One stretch makes one notification; a second or third try is only written after the one before was
 * dropped unsent (waits.ts, `tellNow`).
 */
export const nowKey = (hostId: string, period: string, attempt = 0): string => `time-wait-now:${hostId}:${period}${attempt > 0 ? `:${attempt}` : ""}`;

/** Whether a notification's state means it never reached him: it does not count against the one a day. */
export const nowNotSent = (status: string): boolean => status === "not_wanted" || status === "expired" || status === "refused";

/**
 * Where a host's calendar ends: the start of the day after its last one, on her own clock. The rule for open
 * times lays out `horizonWeeks * 7` calendar days beginning with her today (slots.ts, hoursAsStretches).
 */
export function calendarEnd(now: Date, timeZone: string, horizonWeeks: number): number {
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(timeZone).toPlainDate();
  return today.add({ days: horizonWeeks * 7 }).toZonedDateTime({ timeZone, plainTime: Temporal.PlainTime.from("00:00") }).epochMilliseconds;
}

/** Of these start times, the ones that begin inside an hour the person marked, on the clock his marks are in. */
export function insideMarks(starts: number[], marks: number[], timeZone: string): number[] {
  const marked = new Set(marks);
  return starts.filter((start) => {
    const mark = markAt(start, timeZone);
    return mark !== null && marked.has(mark);
  });
}

export type Look = {
  /** The times open for him now that start inside an hour he marked. */
  matching: number[];
  /** The times he knew of at the last look. */
  known: number[];
  /** How far her calendar reached at the last look. */
  lookedUntil: number;
  /** How far it reaches now. */
  calendarEnd: number;
  /** His call's length, in milliseconds: a call that ends beyond the old end of the calendar did not fit before. */
  lengthMs: number;
  /** When he was last told, or null. */
  toldAt: number | null;
  now: number;
};

export type Looked = {
  /** What he knows of from now on. Saved on every look. */
  known: number[];
  /** Saved on every look. */
  lookedUntil: number;
  /** The times that are news, the earliest first. Told now only if `tell`; otherwise they stay news. */
  news: number[];
  tell: boolean;
};

/**
 * One look for one waiting person.
 *
 * 1. A time he knew of that is no longer open is forgotten: if it opens a second time, it is news again.
 * 2. A matching time he does not know of is news. Except one that only came into view because her calendar's far
 *    end moved on: that is news only when none of the times he knows of is still open. Otherwise he already has
 *    a time to take, and a customer who marked hours in which she is usually free would hear of the new far day
 *    every day. Such a time joins what he knows silently.
 * 3. News is told at once, all of it in one message, unless he was told in the last 24 hours. Then it waits and
 *    stays news. What closed and what joined silently is saved all the same.
 * 4. Once he is told, he knows of everything that matches.
 */
export function lookAt(look: Look): Looked {
  const matching = [...new Set(look.matching)].sort((a, b) => a - b);
  const open = new Set(matching);
  const stillKnown = look.known.filter((start) => open.has(start));
  const knows = new Set(stillKnown);
  const hasOneToTake = stillKnown.length > 0;
  const news: number[] = [];
  const silent: number[] = [];
  for (const start of matching) {
    if (knows.has(start)) continue;
    const cameIntoView = start + look.lengthMs > look.lookedUntil;
    if (cameIntoView && hasOneToTake) silent.push(start);
    else news.push(start);
  }
  const tell = news.length > 0 && (look.toldAt === null || look.now - look.toldAt >= WAIT.tellEveryMs);
  return { known: tell ? matching : [...stillKnown, ...silent].sort((a, b) => a - b), lookedUntil: look.calendarEnd, news, tell };
}

/**
 * The key of the message, its email and its phone notification: the wait, and the moment he was told. A message that
 * names a time only a member can book ends in ":m": the phone apps do not show that one (part 3), because they may
 * not name a member's times while memberships are switched off for them.
 */
export const waitKey = (waitId: string, toldAt: Date, membersOnly = false): string => `time-wait:${waitId}:${toldAt.getTime()}${membersOnly ? ":m" : ""}`;

/** Reads such a key. Null for any other. */
export function readWaitKey(key: string): { waitId: string; toldAt: number } | null {
  const parts = /^time-wait:([0-9a-f-]{36}):(\d{1,16})(:m)?$/.exec(key);
  return parts ? { waitId: parts[1], toldAt: Number(parts[2]) } : null;
}

/**
 * The postal address for the last line of the email "Maya has a time open". US law asks for the sender's
 * address in an email that offers something for sale, also when the person asked for it; while there is none,
 * the email is written (its words are the message inside the app) and not sent. A setting of this email's own:
 * the follower emails have theirs (`FOLLOW_EMAILS_ADDRESS`), which the founder keeps empty. Read each time.
 */
export function waitEmailsAddress(): string | null {
  const address = (process.env.TIME_OPENS_EMAILS_ADDRESS ?? "").replace(/\s+/g, " ").trim();
  return address === "" ? null : address;
}

/** Why the email is not sent while there is no address. */
export const NO_ADDRESS_YET = "not sent by email: no postal address yet (plans/149)";

/** The sentences of the message, and the language they are in: the receiver's (waits.ts). */
export type WaitWritten = { words: WaitEmailWords; language: Language };

/**
 * The words of the message and its email: the host, and the times, the earliest first.
 *
 * `written`: the sentences in the language of the person who is told (the area "wait-email"); left out, English.
 * A time is written on the clock his marks are in, in the language of the sentence it stands in or under (the
 * subject; the heading over the lines of times): English while that sentence still waits for its translation.
 */
export function waitMessage(hostName: string, news: number[], timeZone: string, written: WaitWritten = { words: WAIT_EMAIL, language: ENGLISH }): { subject: string; text: string } {
  const { words, language } = written;
  const sorted = [...news].sort((a, b) => a - b);
  const one = sorted.length === 1;
  const timeUnder = (start: number, said: string, english: string) => momentInSentence({ timeZone }, new Date(start), said, english, language, { day: "short" });
  const [heading, headingEnglish] = one ? [words.one, WAIT_EMAIL.one] : [words.many, WAIT_EMAIL.many];
  const named = sorted.slice(0, WAIT.namedTimes).map((start) => timeUnder(start, heading, headingEnglish));
  const more = sorted.length - named.length;
  const subject = one
    ? say(words.subjectOne, { host: hostName, time: timeUnder(sorted[0], words.subjectOne, WAIT_EMAIL.subjectOne) }, language)
    : say(words.subjectMany, { host: hostName, count: sorted.length }, language);
  const text = `${say(heading, { host: hostName }, language)}\n\n${named.join("\n")}${more > 0 ? `\n${say(words.more, { more }, language)}` : ""}`;
  return { subject, text };
}
