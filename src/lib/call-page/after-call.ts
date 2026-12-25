/**
 * The one page after a call (plans/153-after-a-call-less-to-read.md, plans/157-next-call-first.md): the functions
 * that pick and fill the sentences of the stars, "Next call with …", the follow box, how the call ended and where
 * its record stands, kept in one place so that the website's page and the phone app, which is sent them, say the
 * same.
 *
 * The sentences themselves are written in a words object, `AFTER_CALL_WORDS` (src/lib/home/after-call-words.ts,
 * the area "after-call"; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2n). A function here is
 * handed them in the reader's language (`AfterCallSaid`; `afterCallSaid` in ./ended-said.ts reads them for a
 * language). `ENGLISH_AFTER_CALL` is the same in English: for the screens that are not moved yet, for logs and
 * for the check scripts (`RESULTS_WORDS` in ./results-words.ts is English in the form the code had before).
 *
 * A sentence that names an exact moment is given in parts: the website writes a moment in the browser's time
 * zone, the phone in its own.
 *
 * Plain words and plain logic: nothing here reads anything.
 */
import { EMAILS } from "@/lib/follows/rules";
import { formatDuration } from "@/lib/format";
import { AFTER_CALL_WORDS, type AfterCallWords } from "@/lib/home/after-call-words";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { CALL_WORDS, type CallWords } from "@/lib/home/call-words";
import { HOME_WORDS, minutesSaid, type HomeWords } from "@/lib/home/home-words";
import { HOST_WORDS } from "@/lib/home/host-words";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { RATING } from "@/lib/ratings/rules";

/** A piece of a sentence: plain words, words to stress, or an exact moment (as an ISO time). */
type Part = SentencePart;

/**
 * The words these functions say, in one reader's language: the page's own, and what other screens say already and
 * this page says too: "5 stars" and "Details" (the area "call"), "Follow", "Following" and "Unfollow" (the area
 * "host-page"), a call's minutes (the area "home"), "No fixed length" (the small words), and how two sentences
 * follow one another in one line (the area "call-now").
 */
export type AfterCallSaid = {
  after: AfterCallWords;
  call: Pick<CallWords, "stars" | "rowDetails">;
  follow: Pick<typeof HOST_WORDS, "follow" | "following" | "unfollow">;
  minutes: Pick<HomeWords, "minutes">;
  small: Pick<typeof SMALL_WORDS, "noLength">;
  row: string;
  language: string;
};

/** The same in English. */
export const ENGLISH_AFTER_CALL: AfterCallSaid = { after: AFTER_CALL_WORDS, call: CALL_WORDS, follow: HOST_WORDS, minutes: HOME_WORDS, small: SMALL_WORDS, row: CALL_NOW_WORDS.row, language: "en" };

/** What stands between two sentences that follow one another in one line, as the reader's language writes it (`row`: "{before} {next}"). */
function gapIn(row: string): string {
  const from = row.indexOf("{before}");
  const to = row.indexOf("{next}");
  return from >= 0 && to > from ? row.slice(from + "{before}".length, to) : " ";
}

/**
 * A call now that is paid for afterwards and still runs: its end is only where its present part ends (15 or 75
 * minutes in, then hour by hour: plans/152, part 3), so no end and no length is said of it yet.
 */
export function callNowRuns(call: { endsAt: Date; payAfter?: boolean; cancelledAt?: Date | null; safetyEndedAt?: Date | null }, now: Date): boolean {
  return Boolean(call.payAfter) && !call.cancelledAt && !call.safetyEndedAt && call.endsAt.getTime() > now.getTime();
}

// --- The stars ---

/** "5 stars": what a star is called, for someone who cannot see it. */
export function starsSaid(said: AfterCallSaid, stars: number): string {
  return say(said.call.stars, { stars }, said.language);
}

/** "How was your call with Sam?" */
export function rateTitleSaid(said: AfterCallSaid, name: string): string {
  return say(said.after.rateTitle, { name }, said.language);
}

/** "You gave Maya 4 stars." */
export function ratedSaid(said: AfterCallSaid, name: string, stars: number): string {
  return say(said.after.rated, { name, stars }, said.language);
}

export function rateHintSaid(said: AfterCallSaid, name: string): string {
  return say(said.after.rateHint, { name, days: RATING.windowDays }, said.language);
}

/** The phone app from before plans/157 asks once more before it sends a rating, because a rating is final. */
export function rateSureSaid(said: AfterCallSaid, name: string, stars: number): string {
  return say(said.after.rateSure, { name, stars }, said.language);
}

/**
 * Why the stars are not there (plans/125-stars-at-once.md). "running": the call is not over. "record": over, and
 * so far the two were not in it together for long enough. (For the second or two in which the stars only wait
 * for the video service to say that both have left, nothing is said: the stars simply appear. The founder,
 * 14 December 2026, on the sentence that stood there: "a stupid saying".)
 */
export function rateNotYetSaid(said: AfterCallSaid, why: "running" | "record"): string {
  return why === "running" ? said.after.rateNotYetRunning : said.after.rateNotYetRecord;
}

// --- The follow box, for the customer of the call ---

/** "You follow Maya." */
export function followingSaid(said: AfterCallSaid, name: string): string {
  return say(said.after.following, { name }, said.language);
}

export function emailWhenOnlineSaid(said: AfterCallSaid, name: string): string {
  return say(said.after.emailWhenOnline, { name }, said.language);
}

export function emailWhenOnlineSmallSaid(said: AfterCallSaid): string {
  return say(said.after.emailWhenOnlineSmall, { hours: EMAILS.perHostHours }, said.language);
}

// --- "Next call with Maya Chen" ---

/** The title of the screen a customer sees first after a call, with her calendar alone (the founder's, 21 December 2026). */
export function nextTitleSaid(said: AfterCallSaid, hostName: string): string {
  return say(said.after.nextTitle, { host: hostName }, said.language);
}

/** Said on the call's page once a request made on that screen has reached her. */
export function nextSentSaid(said: AfterCallSaid, hostName: string): string {
  return say(said.after.nextSent, { host: hostName }, said.language);
}

/**
 * "My next call with Maya is on [the day and time]", over the stars, for a customer who already has a call booked
 * with her. In parts: the moment is where the reader's language puts it, and the page makes it a link to that call.
 */
export function nextBookedParts(said: AfterCallSaid, name: string, at: Date): Part[] {
  return sentenceParts(said.after.nextBooked, { name }, { when: at.toISOString() }, said.language);
}

/**
 * The same sentence cut for the phone apps, which write the moment themselves, as a link: what stands before it
 * and what stands after it (English has nothing after it), each with the spaces the sentence itself has there, so
 * that a language that writes no space beside the moment gets none.
 */
export function nextBookedCut(said: AfterCallSaid, name: string): { before: string; after: string } {
  const sentence: string = said.after.nextBooked;
  const mark = "<when></when>";
  const at = sentence.indexOf(mark);
  const filled = (text: string) => say(text, { name }, said.language);
  if (at < 0) return { before: `${filled(sentence).trimEnd()} `, after: "" };
  return { before: filled(sentence.slice(0, at)), after: filled(sentence.slice(at + mark.length)) };
}

// --- How the call ended ---

/** Who ended a call with "End call now": the reader, the other person by name, or (the name not known) the host or the customer. */
export type EndedNowBy = "you" | "host" | "customer" | { name: string };

/** The same, from what is written on the call, for one of its two people (`readerId`). `nameOf`: the names the page shows, by person. */
export function endedNowByOf(call: { safetyEndedBy: string | null; endedNowBy: string | null }, readerId: string, nameOf: ReadonlyMap<string, string>): EndedNowBy {
  if (call.safetyEndedBy === readerId) return "you";
  const name = nameOf.get(call.safetyEndedBy ?? "");
  return name ? { name } : call.endedNowBy === "host" ? "host" : "customer";
}

/**
 * A call ended with "End call now": who ended it and when, and then the rule its charge follows (`money`: one of
 * the sentences of `endMoneySaid`, ./end-words.ts), which follows as the next sentence in the same line.
 */
export function endedNowParts(said: AfterCallSaid, by: EndedNowBy, at: Date, money: string | null): Part[] {
  const { after, language } = said;
  const sentence = by === "you" ? after.endedByYou : by === "host" ? after.endedByHost : by === "customer" ? after.endedByCustomer : after.endedByOther;
  const parts = sentenceParts(sentence, typeof by === "string" ? {} : { name: by.name }, { at: at.toISOString() }, language);
  if (!money) return parts;
  const next = `${gapIn(said.row)}${money}`;
  const last = parts.at(-1);
  return typeof last === "string" ? [...parts.slice(0, -1), `${last}${next}`] : [...parts, next];
}

/** A call ended with the earlier button: its charge was the founder's to decide. */
export function endedOldParts(said: AfterCallSaid, at: Date): Part[] {
  return sentenceParts(said.after.endedOld, {}, { at: at.toISOString() }, said.language);
}

/**
 * A cancelled call: by whom and when. Who cancelled is written on the call in English ("host", "customer",
 * "admin"); the sentence is looked up here. Null for a call that names anyone else: the page then says it as it
 * always did.
 */
export function cancelledParts(said: AfterCallSaid, call: { cancelledAt: Date; cancelledBy: string | null; cancelledLate: boolean }): Part[] | null {
  const { after, language } = said;
  const late = call.cancelledLate;
  const sentence =
    call.cancelledBy === "host"
      ? late ? after.cancelledByHostLate : after.cancelledByHost
      : call.cancelledBy === "customer"
        ? late ? after.cancelledByCustomerLate : after.cancelledByCustomer
        : call.cancelledBy === "admin"
          ? late ? after.cancelledByAppLate : after.cancelledByApp
          : null;
  return sentence === null ? null : sentenceParts(sentence, { app: APP_NAME }, { at: call.cancelledAt.toISOString() }, language);
}

// --- The booked times ---

/**
 * The length of a call in its "Booked" line, without seconds where it has none (the founder, 16 December 2026):
 * "30 minutes". A call now that is paid for afterwards ends on any second, and keeps "21:13".
 */
function lengthSaid(said: AfterCallSaid, seconds: number): string {
  return seconds % 60 === 0 ? minutesSaid(said.minutes, seconds / 60, said.language) : formatDuration(seconds);
}

/** After the two names: the booked times and the booked length, and what of it was added during the call. */
export function bookedParts(said: AfterCallSaid, call: { startsAt: Date; endsAt: Date; payAfter?: boolean; cancelledAt?: Date | null; safetyEndedAt?: Date | null }, addedMinutes: number, now?: Date): Part[] {
  const { after, language } = said;
  const moments = { start: call.startsAt.toISOString(), end: call.endsAt.toISOString() };
  if (now && callNowRuns(call, now)) return sentenceParts(after.callNowRuns, {}, moments, language);
  const length = lengthSaid(said, Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 1000));
  // A call now that is paid for afterwards was never booked for a length: its time grew by itself (plans/85).
  if (call.payAfter) return sentenceParts(after.callNow, { length }, moments, language);
  const booked = sentenceParts(after.booked, { length }, moments, language);
  // What was added is the next sentence in the same line.
  return addedMinutes > 0 ? [...booked, `${gapIn(said.row)}${say(after.bookedAdded, { added: addedMinutes }, language)}`] : booked;
}

// --- Where the call's record stands ---

type CallRecord = { status: "complete" | "in_progress" | "needs_review"; stillConnected: boolean };

/** `inApp`: the phone app has no refresh button, so it names what its screens have: pulling the page down (plans/61-walk-findings.md). */
export function recordSaid(said: AfterCallSaid, result: CallRecord, inApp = false): { label: string; note: string } {
  const { after } = said;
  if (result.status === "complete") return { label: after.recordComplete, note: after.recordCompleteNote };
  if (result.status === "needs_review") return { label: after.recordReview, note: after.recordReviewNote };
  return { label: after.recordNotFinal, note: result.stillConnected ? (inApp ? after.recordConnectedApp : after.recordConnectedWeb) : inApp ? after.recordRunningApp : after.recordRunningWeb };
}

/**
 * What the two people on a call see of its record under "Details" (the founder, 21 December 2026: "imagine
 * yourself from the user's perspective"): nothing while it is complete, but the time together where no receipt
 * already says it. Each one's own time and when each was connected are the founder's to read, on the website.
 * A record that is not final, or needs review, still says so.
 */
export function recordForTwoSaid(said: AfterCallSaid, result: CallRecord & { totals?: { togetherSeconds: number } | null }, onReceipt: boolean, inApp = false): { label: string | null; note: string | null; together: string | null } {
  const status = recordSaid(said, result, inApp);
  const complete = result.status === "complete";
  return { label: complete ? null : status.label, note: complete ? null : status.note, together: onReceipt || !result.totals ? null : formatDuration(result.totals.togetherSeconds) };
}

/** "A person at Creator Blvd looks at records like this one by hand." */
export function byHandSaid(said: AfterCallSaid): string {
  return say(said.after.byHand, { app: APP_NAME }, said.language);
}
