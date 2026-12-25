/**
 * What a host reads while she is not taking calls (plans/99-host-misses-calls.md, plans/155), in her language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3r): the box on her home page and her Hosting page,
 * on the website and in the phone apps, and what "Take calls again" answers with.
 *
 * Two areas, both said by the server only (the apps draw the box the server sends):
 *
 * - `CALLS_PAUSE_WORDS` ("calls-pause"): the box and what the press answers.
 * - `CALLS_PAUSE_REFUSALS` ("calls-pause-refusals"): what the press is refused with. The first of them is also the
 *   box's second paragraph for a host only the app's people can start again; it stands once, here.
 *
 * Sentences only, each whole. A call she missed is named inside its sentence: the person in a blank, the moment at
 * a mark ("<one></one>"), which the reader's own device writes in its own time zone. What the pause means for her
 * follows the reason in the same paragraph, so it is a blank at the end of the reason's sentence (`{means}`): a
 * language decides itself what stands between two sentences.
 *
 * Her emails and what the founder reads stay English (./words.ts).
 */
import type { Part } from "@/lib/booking/book-words";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import type { PauseLift } from "./rules";

export const CALLS_PAUSE_WORDS = {
  title: "You are not taking calls at the moment.",
  button: "Take calls again",
  /** After the press. Only members whose membership was paused meanwhile are written to (plans/155, rule 6a), and they are named only when there are some. */
  takingAgain: "You are taking calls again.",
  takingAgainMembers: "You are taking calls again. Your paused members have been told.",
  /** The box of a host who was away (plans/155): how many requests ran out meanwhile. One sentence, and the button. */
  awayRanOut: "{count, plural, one {A request ran out while you were away.} other {# requests ran out while you were away.}}",
  /** Why she is paused, the first time: with the two calls, with the one that is still known, with none. */
  missedTwo: "You were not there for two booked calls in a row: with {first} on <one></one>, and with {second} on <two></two>. {means}",
  missedTwoOne: "You were not there for two booked calls in a row: with {first} on <one></one>. {means}",
  missedTwoNone: "You were not there for two booked calls in a row. {means}",
  /** Why she is paused again, after she started again herself: with the call, or without. */
  missedNext: "After you started taking calls again, you were not there for your next booked call: with {first} on <one></one>. {means}",
  missedNextNone: "After you started taking calls again, you were not there for your next booked call. {means}",
  /** What the pause means; and the same where members are not named: the phone apps while memberships are switched off for them. */
  means: "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.",
  meansNoMembers: "So nobody can book you, and the calls you had coming were cancelled.",
  /** The way back, the first time. */
  startAgain: "You can start again now. If you are then not there for your next booked call, your hosting is paused again, and only {app} can start it again.",
} as const;
export type CallsPauseWords = typeof CALLS_PAUSE_WORDS;

export const CALLS_PAUSE_REFUSALS = {
  /** A press that is refused: only the app's people can lift this pause. Also the last paragraph of that host's box. */
  onlyApp: "Only {app} can start your hosting again. Write to {supportEmail}.",
  accountPaused: "Your account is paused, so you cannot start taking calls again at the moment.",
} as const;
export type CallsPauseRefusals = typeof CALLS_PAUSE_REFUSALS;

/** A call she was not there for: who waited, and when it was to start. */
export type MissedCall = { name: string; startsAt: Date };

export type PauseBox = { title: string; paragraphs: Part[][]; button: string | null };

/** The two areas for one reader, and the reader's language. */
export type PauseSaid = { words: CallsPauseWords; refusals: CallsPauseRefusals; language: Language };

/** The same in English, as the code writes it: for the checks, and for whoever was handed no reader. */
export const PAUSE_ENGLISH: PauseSaid = { words: CALLS_PAUSE_WORDS, refusals: CALLS_PAUSE_REFUSALS, language: ENGLISH };

/** "You are taking calls again.", with the members where some were told. */
export const takingAgainSaid = (words: Pick<CallsPauseWords, "takingAgain" | "takingAgainMembers">, membersTold: boolean): string => (membersTold ? words.takingAgainMembers : words.takingAgain);

/** "4 requests ran out while you were away."; one request, or a count that was lost, is "A request ran out while you were away.". */
export const awayRanOutSaid = (words: Pick<CallsPauseWords, "awayRanOut">, ranOut: number, language: Language): string => say(words.awayRanOut, { count: Math.max(1, ranOut) }, language);

/** "Only Creator Blvd can start your hosting again. Write to …". */
export const onlyAppSaid = (refusals: Pick<CallsPauseRefusals, "onlyApp">, supportEmail: string, language: Language): string => say(refusals.onlyApp, { app: APP_NAME, supportEmail }, language);

/** The box of a host who is paused, as the founder worded it (7 December 2026): why, what follows a next miss, and the way back. */
export function pauseBox(
  input: { lift: PauseLift; missed: MissedCall[]; supportEmail: string; membersNamed?: boolean; /** She was away (plans/155): how many requests ran out. */ away?: { ranOut: number } | null },
  said: PauseSaid = PAUSE_ENGLISH,
): PauseBox {
  const { words, refusals, language } = said;
  const { lift, missed, supportEmail } = input;
  // A host who was away reads one sentence and the button: her calls stand, and she can always start again.
  if (input.away) return { title: words.title, paragraphs: [[awayRanOutSaid(words, input.away.ranOut, language)]], button: words.button };
  const means = input.membersNamed === false ? words.meansNoMembers : words.means;
  // The first time two calls are named, the second time the one she missed next: never more than the reason counts.
  const named = missed.slice(0, lift === "host" ? 2 : 1);
  const [one, two] = named;
  const why = (sentence: string): Part[] =>
    sentenceParts(sentence, { means, first: one?.name ?? "", second: two?.name ?? "" }, { ...(one ? { one: one.startsAt.toISOString() } : {}), ...(two ? { two: two.startsAt.toISOString() } : {}) }, language);
  if (lift === "host") {
    return {
      title: words.title,
      paragraphs: [why(named.length > 1 ? words.missedTwo : named.length === 1 ? words.missedTwoOne : words.missedTwoNone), [say(words.startAgain, { app: APP_NAME }, language)]],
      button: words.button,
    };
  }
  return { title: words.title, paragraphs: [why(named.length > 0 ? words.missedNext : words.missedNextNone), [onlyAppSaid(refusals, supportEmail, language)]], button: null };
}
