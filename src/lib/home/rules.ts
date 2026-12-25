/**
 * The rules of the home page that are plain logic (plans/36-customer-home-page.md): which calls
 * are "not over", which one is "the next call", what the countdown says, and which day a moment
 * falls on. (How calls are laid out in days is in calendar.ts, plans/43.) No database, and
 * nothing that only a browser or only a server has.
 */
import type { HomeWords } from "./home-words";
import { HOST_REQUESTS_WORDS } from "./host-requests-words";
import type { Language } from "./languages";
import { say } from "./say";
import type { SMALL_WORDS } from "./small-words";
import type { LatestNote } from "./we-talked";

export const HOME = {
  /** How many of the hosts a person follows are shown on the home page; the rest are behind "See all". */
  hostsShown: 8,
  /** "Past calls" shows this many to a page. */
  pastPerPage: 50,
  /** A diary post's first lines in the news, in characters. */
  newsLetters: 280,
  /** How many of the times people asked a host for are shown on the home page; the rest are on the requests page. */
  requestTimesShown: 5,
  /**
   * A call is urgent from this many minutes before its booked start (plans/69-home-page-in-order.md, decision 1). The one
   * number for the card on top of the home page and for the email about new requests, which waits while a call is urgent.
   */
  urgentMinutes: 15,
  /**
   * While the card of the next call says that its price is not held on the customer's card yet, the home page asks
   * the server again this often, in place of every minute: the card must not go on saying "waiting" after the card
   * was confirmed. The phone app never asks
   * more often than every 15 seconds.
   */
  notHeldRefreshSeconds: 15,
} as const;

export type CallMoments = { startsAt: Date; endsAt: Date; cancelledAt: Date | null; safetyEndedAt: Date | null };

/**
 * A call is "not over" while it is not cancelled, was not ended with a report, and its booked end
 * has not passed. Whose call it is, is the query's business. Everything else is a past call.
 */
export function notOver(call: CallMoments, now: Date): boolean {
  return !call.cancelledAt && !call.safetyEndedAt && call.endsAt.getTime() > now.getTime();
}

/**
 * A call is urgent from 15 minutes before its booked start until its booked end, so a call that is under way is urgent
 * too (plans/69, choice A). Only then is the card of the next call on the home page.
 */
export function urgent(call: CallMoments, now: Date): boolean {
  return notOver(call, now) && call.startsAt.getTime() - now.getTime() <= HOME.urgentMinutes * 60_000;
}

/**
 * What the card of the next call says while the price of the call is not yet held on the customer's card. Nobody can
 * enter such a call, so these words stand in place of the countdown and of "The room is open". Nothing is paid before
 * a call (the card is charged after it), so they speak of the card and of a hold, never of paying.
 *
 * `hosting`: the one reading is the call's host, and `otherName` is then the customer. Only the customer can do
 * something about it: `button` is the way to the call's page in words of its own, and null for the host.
 * `words`: the area "home" as said to the reader (./home-words.ts).
 */
export function notHeldWords(words: Pick<HomeWords, "waitingForCard" | "nobodyCanEnter" | "cardNotConfirmed" | "heldBeforeEntering" | "confirmCard">, hosting: boolean, otherName: string, language: Language): { title: string; small: string; button: string | null } {
  return hosting
    ? { title: say(words.waitingForCard, { name: otherName }, language), small: words.nobodyCanEnter, button: null }
    : { title: words.cardNotConfirmed, small: words.heldBeforeEntering, button: words.confirmCard };
}

/** The call the countdown is about: the soonest that is not over. With the same start, the one that ends first. */
export function nextCall<T extends CallMoments>(calls: T[], now: Date): T | null {
  const open = calls.filter((call) => notOver(call, now));
  if (open.length === 0) return null;
  return open.reduce((first, call) =>
    call.startsAt.getTime() < first.startsAt.getTime() || (call.startsAt.getTime() === first.startsAt.getTime() && call.endsAt.getTime() < first.endsAt.getTime()) ? call : first,
  );
}

/**
 * What the countdown says for the seconds that are left until the room opens, in the reader's language
 * (`words` is the area "small" as said to them).
 *
 * - a day or more: "in 3 days", and for the one day before that "in 1 day 4 hours";
 * - an hour or more: "in 5 hours 12 minutes";
 * - under an hour: minutes and seconds, "12:34", which the browser moves every second (digits in every language);
 * - nothing left: null. The page then asks the server; it never decides by itself that a room is open.
 */
export function countdownWords(words: typeof SMALL_WORDS, secondsLeft: number, language: Language): { text: string; everySecond: boolean } | null {
  const s = Math.floor(secondsLeft);
  if (s <= 0) return null;
  if (s < 3600) return { text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, everySecond: true };
  const days = Math.floor(s / 86_400);
  const hours = Math.floor((s % 86_400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  if (days >= 2) return { text: say(words.inDays, { days }, language), everySecond: false };
  if (days === 1) return { text: hours > 0 ? say(words.inDaysHours, { days, hours }, language) : say(words.inDays, { days }, language), everySecond: false };
  return { text: minutes > 0 ? say(words.inHoursMinutes, { hours, minutes }, language) : say(words.inHours, { hours }, language), everySecond: false };
}

/** How long ago the booked start of a running call was: "just now", "12 minutes ago", "5 hours 59 minutes ago". */
export function agoWords(words: typeof SMALL_WORDS, secondsAgo: number, language: Language): string {
  const minutes = Math.floor(secondsAgo / 60);
  if (minutes < 1) return words.justNow;
  if (minutes < 60) return say(words.minutesAgo, { minutes }, language);
  const hours = Math.floor(minutes / 60);
  return minutes % 60 > 0 ? say(words.hoursMinutesAgo, { hours, minutes: minutes % 60 }, language) : say(words.hoursAgo, { hours }, language);
}

/** The calendar day of a moment in a time zone, as "2026-11-27". */
export function dayOf(moment: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** The calendar day after a day. Days are counted on the calendar, so the day the clocks change is a day like any other. */
export function dayAfter(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

/**
 * What a host is shown about the customer of a call she hosts (plans/38-host-home-page.md). Made
 * on the server for the host of that call only, and attached to that call before anything is sent
 * to the browser: a call the person is the customer of never has one.
 */
export type CustomerDetails = {
  /** What the customer wrote when asking for the call; empty when they wrote nothing. */
  words: string;
  /** Only a yes or no: never the ID or the name on it. */
  idConfirmed: boolean;
  /** The customer has an active membership with this host: a month is held or running. */
  member: boolean;
  /** How often the two have talked before, by the rule of "People I have talked to". */
  callsBefore: number;
  /** When the last of those calls started; null when there was none. */
  lastCallAt: string | null;
  /** When the first of those calls started, for "Since March" (plans/164-we-talked.md); null when there was none. */
  firstCallAt: string | null;
  /**
   * The customer's id, when there is a page about them for this host to open (plans/164, rules 16 and 19): she has
   * hosted a call with them that counts. Null before that.
   */
  personId: string | null;
  /** The host's own photo, to stand beside the customer's (plans/164, rule 3); null when she has none. */
  ownPhotoId: string | null;
  /** The host's own private note about this customer, or null. */
  note: string | null;
  /** What she reads of her notes beside this call (plans/164, rule 8): her note of their newest call that has one, else the note above. */
  latestNote: LatestNote | null;
};

/**
 * The words for the calls before, in English. With one or more, a date follows: "1 call before, on …", "3 calls
 * before, the last on …". A moved screen says the whole sentence, with the day in it, in the reader's language
 * (`callsBeforeParts`, ./host-requests-words.ts; plans/171, part 3, piece 3o); these are the same sentences, cut
 * before the day, so the two can never differ.
 */
// plans/171, part 3: the call rows of the apps' home screen still read this, moved later (piece 3s).
export function callsBeforeWords(calls: number): string {
  if (calls <= 0) return HOST_REQUESTS_WORDS.firstCall;
  return say(HOST_REQUESTS_WORDS.callsBefore.replace("<when></when>", ""), { calls }, "en").trimEnd();
}
