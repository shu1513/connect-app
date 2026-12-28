/**
 * The page on which a customer asks a host for a call at a time: the functions that pick and fill its sentences,
 * kept in one place so that the website's box and the phone app say the same
 * (plans/45-phone-apps/06-asking-for-a-call.md).
 *
 * The sentences themselves are written in two words objects (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2g): `BOOKING_WORDS` (src/lib/home/booking-words.ts, the area "booking") and `CARD_TERMS_WORDS`
 * (src/lib/home/card-terms-words.ts, the area "card-terms": what a person agrees to about the card). A function
 * here is handed both in the reader's language (`BookSaid`; `bookSaid` in ./book-said.ts reads them for a
 * language), and says English when it is handed none.
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 */
import { formatMoney } from "@/lib/payments/access";
import { AFTER_CALL_MINUTES, KEPT_LEAD_MINUTES, LIMITS, PAY, noticeWords } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { aboutSaid, LENGTH_WORDS, lengthSaid, noticeSaid } from "@/lib/home/length-words";
import { WAY_WORDS } from "@/lib/home/on-the-way";
import { say, type Values } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { MAX_SAVED_CARDS } from "./saved-card-rules";

/** A piece of a sentence: plain words, words to stress, or an exact moment (as an ISO time). */
export type Part = SentencePart;

/**
 * The words these functions say, in one reader's language: the request box's own, the card terms, and the lengths
 * ("30 minutes", "1 day") that stand in some of their blanks.
 */
export type BookSaid = { book: typeof BOOKING_WORDS; terms: typeof CARD_TERMS_WORDS; lengths: typeof LENGTH_WORDS; language: string };

/** The same in English: for the screens that are not moved yet, for what booking refuses with, and for logs and checks. */
export const ENGLISH_BOOK: BookSaid = { book: BOOKING_WORDS, terms: CARD_TERMS_WORDS, lengths: LENGTH_WORDS, language: "en" };

/**
 * A notice INSIDE one of the box's sentences ("10 minutes", "1 day"), written in that sentence's language: English
 * while the sentence still waits for its translation, so that nobody reads "Maya takes requests until 30 Minuten
 * before a time." `sentence`: as the reader gets it; `english`: the same entry as written in the code.
 */
function noticeIn(said: BookSaid, sentence: string, english: string, minutes: number): string {
  const written = sentenceLanguage(sentence, english, said.language as Language);
  return written === ENGLISH ? noticeSaid(LENGTH_WORDS, minutes, ENGLISH) : noticeSaid(said.lengths, minutes, written);
}

/** Why a time that is only too close cannot be asked for: the whole sentence (the phone apps' one line), and the reason alone (under the title). */
export function tooSoonSaid(said: BookSaid, hostName: string, noticeMinutes: number): string {
  return say(said.book.tooSoon, { host: hostName, notice: noticeIn(said, said.book.tooSoon, BOOKING_WORDS.tooSoon, noticeMinutes) }, said.language);
}
export function tooSoonWhySaid(said: BookSaid, hostName: string, noticeMinutes: number): string {
  return say(said.book.tooSoonWhy, { host: hostName, notice: noticeIn(said, said.book.tooSoonWhy, BOOKING_WORDS.tooSoonWhy, noticeMinutes) }, said.language);
}
/** The same for a time the host keeps for this person: her own notice does not count there, only the shortest anyone has. */
export function tooSoonKeptSaid(said: BookSaid): string {
  return say(said.book.tooSoonKept, { notice: noticeIn(said, said.book.tooSoonKept, BOOKING_WORDS.tooSoonKept, KEPT_LEAD_MINUTES) }, said.language);
}
export function tooSoonKeptWhySaid(said: BookSaid): string {
  return say(said.book.tooSoonKeptWhy, { notice: noticeIn(said, said.book.tooSoonKeptWhy, BOOKING_WORDS.tooSoonKeptWhy, KEPT_LEAD_MINUTES) }, said.language);
}

/** The price of the booked length, and nothing else (the founder, 13 December 2026): "$50.00 for 30 minutes". That less is charged when the host is late or leaves early is said in the points. */
// (`figure`: the rough figure in the reader's own money, plans/182, part 13: "A$80.00 for 30 minutes (about US$52)".)
export function priceSaid(said: BookSaid, totalCents: number, minutes: number, currency?: string, figure?: string | null): string {
  return totalCents > 0 ? aboutSaid(said.lengths, say(said.book.price, { price: formatMoney(totalCents, currency), length: lengthSaid(said.lengths, minutes, said.language) }, said.language), figure, said.language) : said.book.priceNone;
}

/** In place of the promise and the button, when the person is already taken at the kept time by something of their own. */
export function keptOwnTakenSaid(said: BookSaid): string {
  return say(said.book.keptOwnTaken, { minutes: AFTER_CALL_MINUTES }, said.language);
}

/** Why the identity check comes first: before a call that costs nothing, or because this host asks it of everyone. */
export function confirmIdWordsSaid(said: BookSaid, reason: "free" | "host", hostName: string): string {
  return reason === "free" ? said.book.confirmId.wordsFree : say(said.book.confirmId.wordsHost, { host: hostName }, said.language);
}

/**
 * The words of the card in the box, as the form is handed them (src/components/request-form.tsx): the heading and
 * the ways to another card, and the one line under a card typed now, which is part of the card terms. With
 * `MAX_SAVED_CARDS` in the list no new card is typed: one is removed first. (So what the page says of a typed card
 * is always true: it is saved.)
 */
export function cardWords(said: BookSaid) {
  const { card } = said.book;
  return { title: card.title, savedLine: said.terms.savedLine, change: card.change, useNew: card.useNew, expired: card.expired, full: say(card.full, { count: MAX_SAVED_CARDS }, said.language), yourCards: card.yourCards };
}

/** What the form says while it sends, and when a press did not go through (src/components/request-form.tsx). */
export function formWords(said: BookSaid) {
  const { sending, unsure, wentWrong, checkCard, cardNotSaved, cardNotConfirmed, bankNotConfirmed } = said.book;
  return { sending, unsure, wentWrong, checkCard, cardNotSaved, cardNotConfirmed, bankNotConfirmed };
}

/**
 * What is being asked for, said on the phone app's summary in the words the app stores' rules
 * turn on (plans/45-phone-apps/06-asking-for-a-call.md, "Keeping the 4.9%"): a live call between
 * two people that nobody records (the terms forbid recording, and Connect records none). The
 * cancelling rule beside it is the one that holds for this call: a free call can always be
 * cancelled for free, whatever rule the host has set for her paid ones. A paid call that starts sooner than her
 * time for free cancelling (`cancelPassed`, plans/101-booking-on-short-notice.md, rule 4) gets no rule here: "free
 * until 24 hours before" would be untrue for a call in half an hour, and the point below says what holds.
 *
 * Since 14 December 2026 the rule stands here only when cancelling is free until the call starts. A rule that costs
 * something is in view among the points instead (`pointsInView`; the founder: it is shown, not tucked away), and is
 * not said twice on one screen.
 */
export function whatIsAskedFor(paid: boolean, freeCancelMinutes: number, cancelPassed = false, said: BookSaid = ENGLISH_BOOK): string {
  // The promise about cancelling is one of the sentences a person agrees to: it is said once, among the card terms
  // (plans/171, piece 2g), and joined on here, so that a round of translating that leaves those out leaves it out too.
  return paid && (cancelPassed || freeCancelMinutes > 0) ? said.book.what : say(said.terms.row, { before: said.book.what, next: said.terms.cancelAnyTime }, said.language);
}

/**
 * The same sentences in English, in the form the code had before plans/171, piece 2g: a text, or a function that
 * fills one. For the screens that are not moved yet ("Call now": piece 2j; a member's booking: part 4), for what
 * booking refuses with (piece 2h) and for the check scripts. A moved screen reads `words(language, "booking")`.
 * Never listed as an area: it holds functions.
 */
export const BOOK_WORDS = {
  gone: BOOKING_WORDS.gone,
  /**
   * A time that can no longer be asked for only because it is too close (plans/101-booking-on-short-notice.md, rule
   * 9), in place of "no longer open": the customer is told the reason. `tooSoon` is the whole sentence, for a
   * refusal; the title and the reason apart are for the page that stands in place of the summary.
   */
  tooSoonTitle: BOOKING_WORDS.tooSoonTitle,
  tooSoonWhy: (hostName: string, noticeMinutes: number) => tooSoonWhySaid(ENGLISH_BOOK, hostName, noticeMinutes),
  tooSoon: (hostName: string, noticeMinutes: number) => tooSoonSaid(ENGLISH_BOOK, hostName, noticeMinutes),
  /** The same for a time the host keeps for this person: her own notice does not count there, only the shortest anyone has. */
  tooSoonKeptWhy: tooSoonKeptWhySaid(ENGLISH_BOOK),
  tooSoonKept: tooSoonKeptSaid(ENGLISH_BOOK),
  /** With a host's open times, always: how close to its start a time can still be asked for. (No screen says it today, so it is in no area.) */
  askUntil: (hostName: string, noticeMinutes: number) => `You can ask ${hostName} for a time until ${noticeWords(noticeMinutes)} before it starts.`,
  chooseAnother: BOOKING_WORDS.chooseAnother,
  ownTitle: BOOKING_WORDS.ownTitle,
  own: BOOKING_WORDS.own,
  /** The founder, 14 December 2026: "Call with Maya", in place of "Ask Maya for a call". */
  title: (hostName: string) => say(BOOKING_WORDS.title, { host: hostName }, "en"),
  hostTime: (hostName: string, when: string) => say(BOOKING_WORDS.hostTime, { host: hostName, when }, "en"),
  /** The price of the booked length, and nothing else (the founder, 13 December 2026). That less is charged when the host is late or leaves early is said in the points. */
  price: (totalCents: number, minutes: number) => priceSaid(ENGLISH_BOOK, totalCents, minutes),
  // ("Request" already says that she has to accept: the founder, 14 December 2026. First "Request a call with Maya at this time"; the same day without "at this time".)
  pointsTitle: (hostName: string) => say(BOOKING_WORDS.pointsTitle, { host: hostName }, "en"),
  /** The label of the note that goes with the request (the founder, 14 December 2026: "Message to Maya" and no more). The field itself stops at `LIMITS.noteMax` letters; who may read a note is in the Privacy Policy. */
  note: (hostName: string) => say(BOOKING_WORDS.note, { host: hostName }, "en"),
  idLine: (hostName: string) => say(BOOKING_WORDS.idLine, { host: hostName }, "en"),
  /** The one button of the box on the host's calendar (plans/122-book-on-the-calendar.md): it sends the request, with the card for a paid call. */
  send: BOOKING_WORDS.send,
  /** For someone who is not signed in yet: straight to sign-up, and back to the same time (plans/147-sign-up-to-book.md). Someone who has an account gets the small line under it. The words are the phone apps' too. */
  signUp: WAY_WORDS.toBook,
  signIn: WAY_WORDS.signInLink,
  /** For someone who is signed in and has new terms to accept first (plans/91): the way to that one screen, and back to the same time. */
  termsFirst: BOOKING_WORDS.termsFirst,
  /** The phone app's booking screen, until its own part of plan 122: for a paid call its button leads on to the card. (No screen says it today, so it is in no area.) */
  button: (paid: boolean) => (paid ? "Continue to card details" : BOOKING_WORDS.send),
  /** The line that opens the rest of what the tick box about the card stands for (`cardTermsMore`). */
  cardTermsTitle: BOOKING_WORDS.cardTermsTitle,
  /** The line that opens the points that are not in view at first (`pointsInView`). */
  fullDetails: BOOKING_WORDS.fullDetails,
  /** For a time the host kept for this person (plans/56-a-time-for-one-person.md): nothing is asked, the call is booked. */
  keptTitle: (hostName: string) => say(BOOKING_WORDS.keptTitle, { host: hostName }, "en"),
  keptPointsTitle: BOOKING_WORDS.keptPointsTitle,
  /** The website's one button for a kept time; and the phone app's, which leads on to the card for a paid call until its own part of plan 122. */
  keptSend: BOOKING_WORDS.keptSend,
  keptButton: (paid: boolean) => (paid ? "Continue to card details" : BOOKING_WORDS.keptSend),
  /** In place of the promise and the button, when the person is already taken at the kept time by something of their own. */
  keptOwnTaken: keptOwnTakenSaid(ENGLISH_BOOK),
  keptOwnTakenLink: BOOKING_WORDS.keptOwnTakenLink,
} as const;

/** What cancelling a paid call costs, by the host's own rule (`FREE_CANCEL_CHOICES_MINUTES`). Part of the card terms. */
function cancelRule(terms: typeof CARD_TERMS_WORDS, freeCancelMinutes: number): string {
  const rules: Record<number, string> = { 0: terms.cancelAnyTime, 60: terms.cancel1Hour, 720: terms.cancel12Hours, 1440: terms.cancel24Hours };
  return rules[freeCancelMinutes];
}

/** Said in place of the host's cancelling rule when her time for free cancelling has already passed for the time asked for (plans/101, rule 4). */
export const cancelPassedWords = (hostName: string, kept: boolean, said: BookSaid = ENGLISH_BOOK) => say(kept ? said.terms.cancelPassedKept : said.terms.cancelPassedRequest, { host: hostName }, said.language);

/**
 * The points a customer reads before sending the request: that it is a request, by when the
 * answer comes, what it keeps free, and, for a paid call, everything about the money.
 *
 * Each point is one whole sentence of its words object, cut into parts for the page (`sentenceParts`). **The list
 * keeps its order and its number in every language:** `pointsInView` names points by their place in it.
 */
export function bookPoints(
  input: {
    hostName: string;
    totalCents: number;
    freeCancelMinutes: number;
    answerBy: Date;
    /** What can be said, before the host has answered, about until when a card that could not be held can be put right (`payByAtAsking` in rules.ts). */
    payBy: { kind: "day_before"; until: Date } | { kind: "a_day" } | { kind: "close" };
    /** The host's time for free cancelling has already passed for this start (plans/101, rule 4). Never for a free call, or a host whose rule is "until the start". */
    cancelPassed?: boolean;
    hostToo: boolean;
    kept?: boolean;
    /** With `kept`: the time is one the host proposed among others (plans/131). It is hers to give, but not kept for the person until they book. */
    proposed?: boolean;
    /** The money of her price (plans/182, part 5); US dollars when left out. */
    currency?: string;
  },
  said: BookSaid = ENGLISH_BOOK,
): Part[][] {
  const { terms, language } = said;
  const words = said.book.points;
  const host = input.hostName;
  const total = formatMoney(input.totalCents, input.currency);
  const paid = input.totalCents > 0;
  const parts = (sentence: string, values: Values = {}, moments: Record<string, string> = {}): Part[] => sentenceParts(sentence, values, moments, language);
  // `kept`: a time the host keeps for this person (plans/56, decision 7). The call is fixed as soon as the request is
  // sent (for a paid call: as soon as the card is saved), so nothing here speaks of waiting, of other people asking,
  // or of taking the request back.
  const points: Part[][] = input.kept
    ? [
        input.proposed ? parts(words.notKeptYet) : parts(words.keptForYou, { host }),
        parts(paid ? (input.proposed ? words.bookedAtCardProposed : words.bookedAtCardKept) : input.proposed ? words.bookedAtPressProposed : words.bookedAtPressKept, { host }),
      ]
    : [
        // The button that leads here says "Reserve" (the founder, 14 December 2026), so this no longer says "not a reservation": it says what has to happen first.
        // ("Other people may ask for the same time, and Maya chooses." stood after it; the founder took it out the same day. The Terms, section 5.5, say it.)
        parts(words.mustAccept, { host }),
        parts(words.answerBy, {}, { answerBy: input.answerBy.toISOString() }),
        parts(words.whileWaiting, { app: APP_NAME, minutes: AFTER_CALL_MINUTES }),
      ];
  if (input.hostToo) points.push(parts(input.kept ? words.hostTooKept : words.hostTooRequest));
  if (!input.kept) points.push(parts(words.cancelRequest));
  if (paid) {
    // The card is tried 48 hours before the start, or at the host's yes when that comes later (`PAY` in rules.ts). Her 24
    // hours to answer begin when the card is saved, and that step may take `LIMITS.cardStepMinutes`. So "48 hours" alone is
    // said only when her last moment to answer, moved by that long, is still 48 hours before the start (the start is
    // `PAY.fixMs` after `payBy.until`). A time she keeps is booked when the card is saved: there the far kind is enough.
    const sure =
      input.payBy.kind === "day_before" &&
      (Boolean(input.kept) || input.payBy.until.getTime() + PAY.fixMs - input.answerBy.getTime() >= PAY.triedBeforeStartMs + LIMITS.cardStepMinutes * 60_000);
    points.push(
      // The one line in view, in the founder's words (14 December 2026): nothing is charged now, the money is held 48 hours
      // before the call, and the charge comes after it. Holding is not charging, and the line keeps the two apart.
      parts(input.kept ? (sure ? terms.heldKept : terms.heldKeptOrAtOnce) : sure ? terms.heldRequest : terms.heldRequestOrAtOnce, { host, total }),
      // What cancelling costs. While no money is held, cancelling costs nothing (`cancellationOutcome` in src/lib/payments/rules.ts):
      // so a customer who asks after her time for free cancelling is told exactly until when it is free.
      [input.cancelPassed ? cancelPassedWords(host, Boolean(input.kept), said) : cancelRule(terms, input.freeCancelMinutes)],
      parts(terms.chargedAfter, { host, total }),
      // What "End call now" costs him (plans/51): part of the wording CARD_CONSENT_VERSION names.
      parts(terms.endNow),
      input.payBy.kind === "day_before" ? parts(terms.fixUntil, {}, { until: input.payBy.until.toISOString() }) : parts(input.payBy.kind === "close" ? terms.fixClose : terms.fixInADay, { host }),
    );
  } else points.push(parts(words.cancelFree));
  return points;
}

/**
 * Which of `bookPoints` are in view from the start; the others are folded under "Full details", one press away. They
 * are given as places in that list, in the list's own order. Since 14 December 2026 (the founder: nobody should have to
 * read more than needed) one line is in view: for a paid call "Nothing is charged now." with when the money is held and
 * that the charge comes after the call, for a free call that cancelling is free. A time kept for the person keeps one more in view, the point that
 * the call is booked at once: there no host has to accept, so pressing the button is final. No point is left out.
 *
 * A cancelling rule that costs something is in view too, right after the line about the money (the founder, 14 December
 * 2026: "if Maya has a cancelling rule that is not free right before the call, we should show it, not tucked away"):
 * her rule of 1, 12 or 24 hours, and the words for a call that starts sooner than that time (`cancelPassed`). Only
 * "free any time before the call starts" stays folded.
 */
export function pointsInView(input: {
  totalCents: number;
  hostToo: boolean;
  kept?: boolean;
  /** With `kept`: a time out of a host's proposal (plans/131). */
  proposed?: boolean;
  freeCancelMinutes: number;
  cancelPassed?: boolean;
  /**
   * The person has asked for a call before, with this box: the money line ("Nothing is charged now. If … accepts
   * the call, $50.00 is held …") is then under "Full details" with the rest (the founder, 21 December 2026, on the
   * picture of that paragraph: "doesn't have to show up every single time. first time sure. but after the first
   * time I think it can be tucked away with the rest"). The cancelling rule stays in view: it is each host's own.
   */
  askedBefore?: boolean;
}): number[] {
  // Where the points about the money begin (for a free call: where the cancelling rule stands): after the opening
  // points (two for a kept time, three and "You can take the request back" otherwise) and the one for a host.
  const money = (input.kept ? 2 : 4) + (input.hostToo ? 1 : 0);
  // A time chosen out of a proposal shows the money line only (the founder, 15 December 2026, on the picture of the box
  // inside the message: "we can remove those parts too"): its message already says that she proposes the time, and
  // the button says "Book this call". "Your call is booked as soon as…" is under "Full details" there.
  const view = [...(input.kept && !input.proposed ? [1] : []), ...(input.askedBefore && input.totalCents > 0 ? [] : [money])];
  // The cancelling point stands right after the money line (see `bookPoints`).
  const costs = input.totalCents > 0 && (Boolean(input.cancelPassed) || input.freeCancelMinutes > 0);
  return costs ? [...view, money + 1] : view;
}

/**
 * The wording about the card, since "2026-12-h" (plans/121-saved-cards.md): there is no tick box. Under a card
 * that is typed stands one grey line, and the rest is under "Card terms" right above the button; pressing the
 * button is the agreement. **This is the wording CARD_CONSENT_VERSION (rules.ts) names:** change the version
 * whenever any of it changes. Whether a press under a short line covers what is folded is asked in
 * docs/for-the-lawyer.md (section 76).
 *
 * In English, in the form the code had before plans/171, piece 2g (see `BOOK_WORDS`): the heading and the ways to
 * another card are the area "booking"; the one line under a card typed now (`savedLine`) is the card terms'.
 */
export const CARD_WORDS = cardWords(ENGLISH_BOOK);

/** The sentences of the card terms one after the other, as one paragraph. */
function inARow(said: BookSaid, sentences: readonly string[]): string {
  return sentences.reduce((before, next) => say(said.terms.row, { before, next }, said.language));
}

/**
 * What stands under "Card terms". `how`: the button whose press is the agreement, and the card it is given for:
 * one typed now (`"new"`), or a saved card by its name ("Visa ending 4242"). Without `how` it is the part for the
 * phone app's tick box (`cardTermsWords`), which says the first and the last sentence itself.
 */
export function cardTermsMore(totalCents: number, kept = false, how: { button: string; card: "new" | { label: string } } | null = null, said: BookSaid = ENGLISH_BOOK, currency?: string): string {
  const { terms, language } = said;
  const total = formatMoney(totalCents, currency);
  const rest = [say(kept ? terms.heldAwayKept : terms.heldAwayRequest, { total }, language), terms.moreTime, terms.removeCard];
  if (!how) return inARow(said, rest);
  const allow =
    how.card === "new"
      ? say(kept ? terms.allowNewKept : terms.allowNewRequest, { button: how.button, app: APP_NAME, total }, language)
      : say(kept ? terms.allowSavedKept : terms.allowSavedRequest, { button: how.button, app: APP_NAME, card: how.card.label, total }, language);
  return inARow(said, [allow, ...rest, terms.fourteenDays]);
}

/**
 * The words beside the tick box of the phone app's booking screen, until the app has its own part of
 * plans/121-saved-cards.md: what that screen shows must be true, and a card typed there is saved too.
 * Part of the wording CARD_CONSENT_VERSION names.
 */
export function cardTermsWords(totalCents: number, kept = false, said: BookSaid = ENGLISH_BOOK, currency?: string): string {
  // A time the host keeps for the person is booked when the card is saved: nothing waits to be accepted, and the words do not say so.
  return inARow(said, [say(kept ? said.terms.tickAllowKept : said.terms.tickAllowRequest, { app: APP_NAME, total: formatMoney(totalCents, currency) }, said.language), said.terms.tickFourteenDays]);
}

/**
 * Shown in place of the summary when the customer must pass the identity check first. In English, in the form the
 * code had before plans/171, piece 2g (see `BOOK_WORDS`).
 */
export const CONFIRM_ID_FIRST = {
  title: BOOKING_WORDS.confirmId.title,
  words: (reason: "free" | "host", hostName: string) => confirmIdWordsSaid(ENGLISH_BOOK, reason, hostName),
  small: (hostName: string) => say(BOOKING_WORDS.confirmId.small, { host: hostName }, "en"),
  button: BOOKING_WORDS.confirmId.button,
} as const;
