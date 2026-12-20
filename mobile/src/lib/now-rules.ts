/**
 * The plain logic of "available now" in the app (plans/45-phone-apps/11-available-now.md):
 * checking the server's answers before a screen reads them, counting a clock down from the
 * server's own "now", telling which requests are new, and noticing that this phone's own period
 * has ended. Plain logic with no phone in it, so it can be tested on its own.
 *
 * The app holds no rule about time or money: how long a host has to answer, how often to say
 * "still here", and whether a period still runs are the server's to say, each time.
 */
import type { AppBooking, AppNow, AppNowAgain, AppNowAnswered, AppNowRequest } from "../../../src/lib/app-door/types";
import { isId, isIdNeeded } from "./book-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isSeconds = (value: unknown): value is number => typeof value === "number" && value > 0;
const isRating = (value: unknown): boolean => value === null || (isThing(value) && typeof value.average === "number" && typeof value.count === "number");
const allText = (thing: unknown, names: readonly string[]): boolean => isThing(thing) && names.every((name) => isText(thing[name]) && thing[name] !== "");

function isNowRequest(value: unknown): value is AppNowRequest {
  if (!isThing(value) || !isId(value.id) || !isText(value.name) || !isTextOrNull(value.photoId) || !isText(value.line)) return false;
  return isRating(value.rating) && isTextOrNull(value.ratingWords) && typeof value.idConfirmed === "boolean" && isTextOrNull(value.note) && isMoment(value.respondBy) && isText(value.blockSure);
}

/** Whether an answer really is a host's "available now", with every part the screen reads. */
export function isNow(data: unknown): data is AppNow {
  if (!isThing(data) || !isMoment(data.serverNow) || !isText(data.title) || !isText(data.intro) || !isTextOrNull(data.cannot) || !isIdNeeded(data.idNeeded) || !isText(data.lapsed) || !isText(data.slide)) return false;
  if (!isSeconds(data.hereSeconds) || !isSeconds(data.refreshSeconds)) return false;
  const on = data.on;
  if (on !== null && !(isThing(on) && (on.period === null || isId(on.period)) && typeof on.mine === "boolean" && allText(on, ["heading", "line"]))) return false;
  if (!allText(data.off, ["heading", "words"])) return false;
  const requests = data.requests;
  if (!isThing(requests) || !allText(requests, ["heading", "empty"]) || !Array.isArray(requests.list) || !requests.list.every(isNowRequest)) return false;
  return allText(data.words, ["answerBefore", "answerAfter", "timeUp", "hint", "accept", "decline", "block", "blockYes", "blockNo", "blockAgain"]) && allText(data.arrived, ["title", "words", "open", "later"]);
}

/** Whether an answer really is what comes back after accepting, declining or blocking. */
export function isNowAnswered(data: unknown): data is AppNowAnswered {
  return isThing(data) && (data.callId === null || isId(data.callId)) && isTextOrNull(data.notice) && (data.blockAgain === null || isId(data.blockAgain)) && isNow(data.now);
}

/** Whether an answer really is what comes back after asking to be available again after a call. */
export function isNowAgain(data: unknown): data is AppNowAgain {
  return isThing(data) && typeof data.wait === "boolean" && isNow(data.now);
}

/**
 * How many seconds are left until a moment, counted from the server's clock: `serverNow` is what the server's
 * clock said when it answered, and `sinceRead` how many milliseconds have gone by on the phone since that answer
 * came in. The phone is only ever asked how long ago, never what time it is: a phone whose clock is wrong counts
 * the same seconds.
 */
export function secondsLeft(until: string, serverNow: string, sinceRead: number): number {
  return Math.max(0, Math.round((Date.parse(until) - Date.parse(serverNow) - Math.max(0, sinceRead)) / 1000));
}

/** The requests in an answer that this phone has not shown yet: what it vibrates for, once each. */
export function newRequests(seen: ReadonlySet<string>, now: AppNow): string[] {
  return now.requests.list.map((request) => request.id).filter((id) => !seen.has(id));
}

/** The period this phone keeps alive after an answer: the one that runs, if this phone started it. Null: none. */
export function keptAfter(now: AppNow): string | null {
  return now.on?.mine ? now.on.period : null;
}

/**
 * Whether this phone's own period has ended without the host ending it here: the phone was keeping a period,
 * and the server now says that it no longer runs (nothing is on, or what is on is another period). The screen
 * then says so and offers to switch on again; it never goes on showing "on" from memory.
 */
export function hasLapsed(kept: string | null, now: AppNow): boolean {
  return kept !== null && (now.on === null || now.on.period !== kept);
}

/**
 * The call a request's screen opens by itself: the customer was watching the wait for a call asked for "now"
 * (the countdown stood on the screen), and the newest reading of the same request has a call. Null otherwise:
 * a request that is opened later, already accepted, shows its link to the call and moves nobody.
 */
export function movesToCall(before: AppBooking | null, after: AppBooking): string | null {
  if (!before || before.id !== after.id || before.countdown === null || after.role !== "customer") return null;
  return after.call?.id ?? null;
}

/** The form of the name a phone makes up for itself: what the server takes as a place (`placeFrom` in src/lib/booking/now-rules.ts). */
export function isPlace(value: unknown): value is string {
  return isText(value) && /^[A-Za-z0-9-]{8,64}$/.test(value);
}

/**
 * A name this phone makes up for itself, once. It is no secret and names nobody: it only tells this phone from
 * the host's browser tabs and from another phone of hers, so the server knows which place started a period.
 */
export function makePlace(random: () => number = Math.random): string {
  const letters = "abcdefghijklmnopqrstuvwxyz0123456789";
  let name = "";
  for (let i = 0; i < 24; i++) name += letters[Math.floor(random() * letters.length) % letters.length];
  return name;
}

/** The length chosen for a call right now, as the summary's address carries it; null when it is no length. */
export function chosenLength(length: unknown): number | null {
  const minutes = Number(length);
  return isText(length) && Number.isInteger(minutes) && minutes > 0 ? minutes : null;
}
