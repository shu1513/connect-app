/**
 * What a member reads before booking a call from their membership's time, picked and filled in
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): for the website's summary page
 * (src/app/h/[handle]/book/page.tsx) and for the phone app, which is sent it (src/lib/app-door/membership.ts).
 *
 * The sentences themselves are in ./book-sentences.ts, each written whole, as the areas "member-book",
 * "member-book-terms" and "member-book-refusals". `memberBookSaid` picks the sentence for a case and fills its
 * blanks, in the reader's language: a page asks `memberBookSaidIn(language)` (./book-said.ts). The points say what
 * the booking's own words version stands for (`CARD_CONSENT_VERSION`, src/lib/booking/rules.ts): the booking
 * records it.
 *
 * `MEMBER_BOOK_WORDS`, below, is the same in English in its old form, for whoever still reads it: the check
 * scripts and the unit tests that hold the English word for word.
 *
 * Plain words and plain logic: nothing here reads anything.
 */
import type { Part } from "@/lib/booking/book-words";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import type { Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import type { Refusal } from "@/lib/home/refusal";
import { saidAgain } from "@/lib/home/said-again";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { MEMBER_BOOK_PAGE, MEMBER_BOOK_REFUSALS, MEMBER_BOOK_TERMS, type MemberBookPage, type MemberBookRefusals, type MemberBookTerms } from "./book-sentences";

/**
 * The sentences `memberBookSaid` picks from, in one reader's language: the three areas of a member's booking,
 * what every booking refuses with (the area "booking-refusals": a booking that ended keeps such a refusal as its
 * reason), and the one point the request box says too ("You are a host too: …", the area "booking").
 */
export type MemberBookSet = { page: MemberBookPage; terms: MemberBookTerms; refusals: MemberBookRefusals; booking: typeof BOOKING_REFUSALS; hostToo: string };

/** The same in English: for logs, for the check scripts, and for the old form below. */
export const ENGLISH_MEMBER_BOOK: MemberBookSet = { page: MEMBER_BOOK_PAGE, terms: MEMBER_BOOK_TERMS, refusals: MEMBER_BOOK_REFUSALS, booking: BOOKING_REFUSALS, hostToo: BOOKING_WORDS.points.hostTooKept };

/** The host's rule for cancelling, by the minutes before the start until which it costs nothing: the four rules a host can choose. */
const CANCEL_RULE: Readonly<Record<number, "cancelAnyTime" | "cancel1Hour" | "cancel12Hours" | "cancel24Hours">> = { 0: "cancelAnyTime", 60: "cancel1Hour", 720: "cancel12Hours", 1440: "cancel24Hours" };

/**
 * "This time starts too soon. …", with or without "Your month's payment went through." before it, as a booking
 * keeps it: the host's name, and her notice in days, or in hours and minutes.
 */
const TOO_SOON = /^(Your month's payment went through\. )?This time starts too soon\. (.+) takes requests until (?:(\d+) days?|(?:(\d+) hours?)?(?: ?(\d+) minutes?)?) before a time\. Please choose a later one\.$/;
/** "You already have a request or a call at that time, or within 5 minutes of it." */
const TAKEN_THEN = /^You already have a request or a call at that time, or within (\d+) minutes? of it\.$/;

/** The four ways a notice is counted, as the two lists name them. */
const NOTICE_FORMS = [
  ["tooSoonMinutes", "paidTooSoonMinutes"],
  ["tooSoonHours", "paidTooSoonHours"],
  ["tooSoonHoursMinutes", "paidTooSoonHoursMinutes"],
  ["tooSoonDays", "paidTooSoonDays"],
] as const;

/**
 * What is written on a booking that lost its time to the host's notice after its month was paid: "Your month's
 * payment went through. This time starts too soon. …", in English, as every reason on a booking is kept. Null
 * for a refusal that is not "too soon": told by WHICH refusal it is, never by how its English begins.
 */
export function paidButTooSoon(error: Refusal): string | null {
  const form = NOTICE_FORMS.find(([plain]) => error.sentence === BOOKING_REFUSALS[plain]);
  return form ? say(MEMBER_BOOK_PAGE.ended[form[1]] as string, error.values, "en") : null;
}

/** One reading of the sentences without a number for each language's set: the look-up is asked for every row of a page. */
const kept = new WeakMap<MemberBookSet, (text: string) => string>();

/**
 * What became of a member's booking, as a person reads it in their language: THE look-up for the English text a
 * booking keeps as its reason (`bookings.endedReason`) and for what a press answers with (./book.ts,
 * `MemberBookingResult.message`).
 *
 * What is SAVED stays exactly as it is: the steps go on writing the same English. A text is found by being, to the
 * letter, one of the English sentences of a member's booking or of what every booking refuses with; the two with a
 * number in them (a time that is too close, a time the member is taken at) are read back and said again with their
 * own values. Any other text is shown as it was kept.
 */
export function bookReasonSaid(set: MemberBookSet, text: string, language: string): string {
  let again = kept.get(set);
  if (!again) {
    again = saidAgain(
      [
        [MEMBER_BOOK_PAGE, set.page],
        [MEMBER_BOOK_REFUSALS, set.refusals],
        [BOOKING_REFUSALS, set.booking],
      ],
      { app: APP_NAME },
      language,
    );
    kept.set(set, again);
  }
  const said = again(text);
  if (said !== text) return said;
  // A sentence read back is said again only when its English, filled with what was read, is the text to the letter.
  const sure = (english: string, theirs: string, values: Values): string | null => (say(english, values, "en") === text ? say(theirs, values, language) : null);
  const soon = TOO_SOON.exec(text);
  if (soon) {
    const [, paid, host, days, hours, minutes] = soon;
    const form = days ? 3 : hours && minutes ? 2 : hours ? 1 : 0;
    const values: Values = { host, ...(days ? { days: Number(days) } : {}), ...(hours ? { hours: Number(hours) } : {}), ...(minutes ? { minutes: Number(minutes) } : {}) };
    const [plain, afterPaying] = NOTICE_FORMS[form];
    return (paid ? sure(MEMBER_BOOK_PAGE.ended[afterPaying], set.page.ended[afterPaying], values) : sure(BOOKING_REFUSALS[plain], set.booking[plain], values)) ?? text;
  }
  const taken = TAKEN_THEN.exec(text);
  if (taken) return sure(BOOKING_REFUSALS.takenThen, set.booking.takenThen, { minutes: Number(taken[1]) }) ?? text;
  return text;
}

type PointsInput = {
  /** Her name, or, for a host with no name to show, a function that gives her stand-in ("your host") in the language it is asked for (`NameIn`). */
  hostName: NameIn;
  minutes: number;
  /** The month's whole amount, when it is only held so far: this booking takes it. */
  heldCents: number | null;
  /** The month's money (plans/182-a-hosts-own-currency.md, part 7); US dollars when it is not said. */
  currency?: string;
  freeCancelMinutes: number;
  monthEndsAt: Date;
  hostToo: boolean;
  /** The time for free cancelling has passed already for this start (plans/101, rule 4). */
  cancelPassed?: boolean;
};

/** Every sentence of a member's booking for one reader: `set` in their language, `language` for the plural forms. */
export function memberBookSaid(set: MemberBookSet, language: string) {
  const W = set.page;
  const T = set.terms;
  const parts = (sentence: string, values: Values = {}, moments: Record<string, string> = {}): Part[] => sentenceParts(sentence, values, moments, language);
  // The host INSIDE one sentence: a stand-in for a name that cannot be shown is said in that sentence's language,
  // English while the sentence still waits, so nobody reads "Deine Gastgeberin does not need to accept it."
  const host = (name: NameIn, sentence: string, english: string): string => nameIn(name, sentence, english, language as Language);
  return {
    title: (hostName: NameIn) => say(W.title, { host: host(hostName, W.title, MEMBER_BOOK_PAGE.title) }, language),
    membersOnly: W.membersOnly,
    paidLabel: W.paidLabel,
    /** `of`: the month's money; US dollars when it is not said. */
    paid: (minutes: number, cents: number, freeCents: number, of?: string) => say(T.paid, { minutes, amount: moneyText(cents, of), left: moneyText(freeCents, of) }, language),
    pointsTitle: W.pointsTitle,
    /** Each point is one whole sentence of the terms, cut into parts for the page. */
    points: (input: PointsInput): Part[][] => {
      const rule = Object.hasOwn(CANCEL_RULE, input.freeCancelMinutes) ? T[CANCEL_RULE[input.freeCancelMinutes]] : "";
      return [
        parts(T.bookedAtOnce, { host: host(input.hostName, T.bookedAtOnce, MEMBER_BOOK_TERMS.bookedAtOnce) }),
        ...(input.heldCents !== null ? [parts(T.firstBooking, { amount: moneyText(input.heldCents, input.currency) })] : []),
        parts(T.used, { host: host(input.hostName, T.used, MEMBER_BOOK_TERMS.used), minutes: input.minutes }),
        parts(T.endNow),
        // A member's booking is a call at once, with no answer to wait for: so there is no "until she accepts" here.
        input.cancelPassed ? parts(T.cancelPassed, { host: host(input.hostName, T.cancelPassed, MEMBER_BOOK_TERMS.cancelPassed) }) : rule === "" ? [""] : parts(rule),
        parts(T.monthEnds, {}, { when: input.monthEndsAt.toISOString() }),
        ...(input.hostToo ? [parts(set.hostToo)] : []),
      ];
    },
    button: W.button,
    booked: W.booked,
    wrong: W.wrong,
    /** A booking that waits for its month's payment (the first booking of a month takes the month's money first). */
    paying: T.paying,
    finish: W.finish,
    notMade: W.notMade,
    finishWrong: W.finishWrong,
    /** What a press answered with, or the reason a booking keeps, in the reader's language (`bookReasonSaid`). */
    reason: (text: string) => bookReasonSaid(set, text, language),
  };
}
export type MemberBookSaid = ReturnType<typeof memberBookSaid>;

/**
 * The same sentences in English, in the form the code had before plans/171, piece 4c: a text, or a function that
 * fills one. For the check scripts and the unit tests. A page reads `memberBookSaidIn(language)` instead.
 * Never listed as an area: it holds functions.
 */
export const MEMBER_BOOK_WORDS = memberBookSaid(ENGLISH_MEMBER_BOOK, "en");
