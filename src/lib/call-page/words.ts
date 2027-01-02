/**
 * One call's page before the call (who and when, the customer's confirm-and-pay step, cancelling): the functions
 * that pick and fill its sentences, kept in one place so that the website's page and the phone app say the same
 * (plans/45-phone-apps/08-the-calls-page.md).
 *
 * The sentences themselves are written in a words object, `CALL_WORDS` (src/lib/home/call-words.ts, the area
 * "call"; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k). A function here is handed them in
 * the reader's language (`CallSaid`; `callSaid` in ./call-said.ts reads them for a language). `ENGLISH_CALL` is
 * the same in English: for a screen that is not moved yet, for emails, logs and checks.
 *
 * What a call paid with member time says is written in the areas "member-time" and "member-time-terms"
 * (src/lib/membership/time-sentences.ts; part 4, piece 4c), handed here as `CallSaid.member`. What
 * a host is told before she cancels a member's call is the area "host-cancel-terms" (./host-cancel-terms.ts; part 3,
 * piece 3k); the heading of her notes about a customer is `notesWithSaid` (src/lib/home/person-words.ts).
 *
 * A sentence that stresses some words, or names an exact moment, is given in parts: the website
 * writes a moment in the browser's time zone, the phone in its own.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_WORDS, type CallWords } from "@/lib/home/call-words";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { cardSaid, SMALL_WORDS } from "@/lib/home/small-words";
import { ENGLISH_MEMBER_TIME, type MemberTimeSaid } from "@/lib/membership/time-words";
import { HOST_CANCEL_TERMS, type HostCancelTerms } from "./host-cancel-terms";

export { CALL_WORDS };

/** A piece of a sentence: plain words, words to stress, or an exact moment (as an ISO time). */
type Part = SentencePart;

/**
 * The words these functions say, in one reader's language: the call page's own, the small words (a card's name),
 * and what "End call now" costs, which is a sentence of the card terms a person agreed to (the area "card-terms").
 * `member`: what a call with member time says (plans/171, part 4, piece 4c); English where none is handed.
 */
export type CallSaid = { call: CallWords; small: typeof SMALL_WORDS; endNow: string; member?: MemberTimeSaid; /** A call's length in words ("30 minutes"); English where none is handed. */ lengths?: typeof LENGTH_WORDS; language: Language };

/** A length in words for a place inside `sentence`: in that sentence's own language (English until it is translated). */
function lengthIn(said: CallSaid, sentence: string, english: string, minutes: number): string {
  const written = sentenceLanguage(sentence, english, said.language);
  return lengthSaid(written === ENGLISH ? LENGTH_WORDS : (said.lengths ?? LENGTH_WORDS), minutes, written);
}

/**
 * What a customer reads more than 2 days before a paid call (the state "too_early"). With a card on file from the
 * booking, which the app holds by itself at that moment: the founder's sentence (30 December 2026; plans/194,
 * part 6), and nothing under it. Without one (a paid call the admin made): from when he can confirm his card.
 */
export function tooEarlyWords(said: CallSaid, input: { opensAt: Date; bookedPrice: string | null; cardOnFile: boolean }): { words: SentencePart[]; small: string | null } {
  const { call, language } = said;
  if (input.cardOnFile && input.bookedPrice) return { words: [say(call.willBeHeld, { price: input.bookedPrice }, language)], small: null };
  return { words: sentenceParts(call.tooEarly, {}, { when: input.opensAt.toISOString() }, language), small: call.tooEarlySmall };
}

/** What is said of member time: as handed (`CallSaid.member`), or in English. */
const memberOf = (said: CallSaid): MemberTimeSaid => said.member ?? ENGLISH_MEMBER_TIME;

/** The same in English. */
export const ENGLISH_CALL: CallSaid = { call: CALL_WORDS, small: SMALL_WORDS, endNow: CARD_TERMS_WORDS.endNow, member: ENGLISH_MEMBER_TIME, language: ENGLISH };

/** "Call with Maya": the page's title. */
export function callTitle(words: Pick<CallWords, "title">, otherName: string, language: Language): string {
  return say(words.title, { name: otherName }, language);
}

/** "$40.00 is held on your card. You are charged after the call.": for the customer, once the hold is in place and until the booked start. */
export function heldSaid(said: CallSaid, bookedPrice: string): string {
  return say(said.call.held, { price: bookedPrice }, said.language);
}

/** "In your Google Calendar.", in the place of "Add to calendar": which connected calendar holds the call. */
export function inCalendarSaid(words: Pick<CallWords, "inGoogleCalendar" | "inOutlookCalendar" | "inAppleCalendar">, which: "google" | "microsoft" | "apple"): string {
  return which === "google" ? words.inGoogleCalendar : which === "microsoft" ? words.inOutlookCalendar : words.inAppleCalendar;
}

// plans/171, part 2: this screen is moved by a later piece.
/** "(you are the host)", beside the title of a call's results. */
export const youAreWords = (role: "host" | "customer") => `(you are the ${role === "customer" ? "guest" : role})`;

/** The host's cancelling rule for this call, as the customer reads it before the card is held. */
export function cancelRuleSentence(said: CallSaid, freeCancelMinutes: number, bookedPrice: string): string {
  if (freeCancelMinutes === 0) return said.call.cancelFreeAlways;
  return say(said.call.cancelFreeUntil, { hours: freeCancelMinutes / 60, price: bookedPrice }, said.language);
}

/** What follows the booked times in the line under the title: how the call is paid for. */
export function paidHowWords(said: CallSaid, input: { kind: string | null; role: "host" | "customer"; pricePer15: string | null; upTo: string | null; /** A call now that is paid for after the call: its price by the minute, "$1.33". */ perMinute?: string | null; /** The same call's price per hour, "$100.00", which is what its host reads (plans/194, part 5). */ perHour?: string | null; /** A call with member time and the rest by card (plans/169): the member's minutes. */ memberMinutes?: number | null }): string {
  if (input.kind === null) return said.call.noPayment;
  const member = memberOf(said);
  if (input.memberMinutes) return say(member.words.callPartUpTo, { minutes: input.memberMinutes, upTo: input.upTo ?? "" }, member.language);
  // No "up to": such a call has no length (plans/85-call-now-pay-after.md, decisions 1 and 2).
  // (A call now with no length: by the minute for the customer, per hour for the host, plans/194, part 5.)
  if (input.perMinute) return input.role === "host" && input.perHour ? say(said.call.perHourHost, { perHour: input.perHour }, said.language) : say(said.call.perMinute, { perMinute: input.perMinute }, said.language);
  if (input.kind === "member_call") return say(input.role === "customer" ? member.words.callFromYours : member.words.callFromCustomers, { upTo: input.upTo ?? "" }, member.language);
  return say(said.call.upTo, { upTo: input.upTo ?? "" }, said.language);
}

/** The points of the confirm-and-pay step: what it costs, that it is only held, what is paid for, and the cancelling rule. */
export function payPoints(said: CallSaid, input: {
  /** The call's booked length, in minutes. */
  minutes: number;
  bookedPrice: string;
  cancelRule: string;
  /** This booking was made under words that say what "End call now" costs (plans/51). */
  wholeBookingSaid?: boolean;
  /** The card entered at this step is kept until the call is over (plans/64-a-card-typed-in-again-is-kept.md). */
  cardKept?: boolean;
  /** Until when the card can be confirmed, for a booked call (plans/101-booking-on-short-notice.md, rule 3): said first. */
  payBy?: Date | null;
  /** A call with member time and the rest by card (plans/169): the member's minutes. */
  memberMinutes?: number | null;
}): Part[][] {
  const { bookedPrice } = input;
  const { call, language } = said;
  const member = memberOf(said);
  return [
    ...(input.payBy ? [sentenceParts(call.payBy, {}, { when: input.payBy.toISOString() }, language)] : []),
    input.memberMinutes
      ? sentenceParts(member.terms.partCosts, { price: bookedPrice, minutes: input.memberMinutes }, {}, member.language)
      : // The call that was booked, as the booking page said it (plans/194, part 6). The length stands inside the
        // sentence, so it is written in the sentence's language: English while the sentence waits for its translation.
        sentenceParts(call.costs, { price: bookedPrice, length: lengthIn(said, call.costs, CALL_WORDS.costs, input.minutes) }, {}, language),
    [say(call.heldNow, { price: bookedPrice }, language)],
    sentenceParts(call.payFor, {}, {}, language),
    [call.hostLate],
    // What "End call now" costs: the sentence of the card terms the customer agreed to when they asked for the call.
    ...(input.wholeBookingSaid ? [[said.endNow] as Part[]] : []),
    [input.cancelRule],
    ...(input.memberMinutes ? [[say(member.terms.partLateAlso, { minutes: input.memberMinutes }, member.language)] as Part[]] : []),
    ...(input.cardKept ? [[call.cardKept] as Part[]] : []),
  ];
}

/**
 * The step at which a customer pays what he owes for a call now that was paid for afterwards and whose card payment
 * did not go through (plans/85-call-now-pay-after.md, decision 8). `amount`: what he owes, "$16.00".
 */
export function owedPoints(said: CallSaid, input: { amount: string; pricePer15: string; hostName: string }): Part[][] {
  const { call, language } = said;
  return [sentenceParts(call.owedWhat, { amount: input.amount, host: input.hostName, per15: input.pricePer15 }, {}, language), [call.owedUntil], [call.owedHow]];
}

/**
 * Said at the confirm-and-pay step, where the customer types a card by hand: what the box they ticked when they
 * asked for the call says of the card saved there, said again of the card entered here.
 */
export const CARD_KEPT_RULE = CALL_WORDS.cardKept;

/** The names of the card brands as Stripe gives them, as a person knows them. Any other brand is simply a "Card". */
const CARD_BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" };

/**
 * "Visa ending 4242": all that is ever shown of a saved card (plans/65-approve-with-the-saved-card.md). In the
 * reader's language (`words` is the area "small" as said to them); the brand's own name stays as it is.
 */
export function cardName(words: typeof SMALL_WORDS, brand: string, last4: string, language: Language): string {
  return cardSaid(words, CARD_BRANDS[brand], last4, language);
}

/**
 * The step in place of the card form, when the booking's saved card only waits for the cardholder's approval at
 * the bank (plans/65-approve-with-the-saved-card.md): which card, the one button, the way to the card form, and
 * what is said when the approval does not go through. One copy for the website and the phone app.
 */
export function approveWords(said: CallSaid, card: { brand: string; last4: string }): { words: string; button: string; otherCard: string; notApproved: string; givenUp: string } {
  const { call } = said;
  return {
    words: say(call.approveWhat, { card: cardName(said.small, card.brand, card.last4, said.language) }, said.language),
    button: call.approveButton,
    otherCard: call.approveOtherCard,
    notApproved: call.approveNotApproved,
    givenUp: call.approveGivenUp,
  };
}

/** What cancelling right now would mean, said above the button. */
export function cancelWords(said: CallSaid, input: { member: boolean; outcome: "free" | "late_charge"; bookedPrice: string | null; frozen?: boolean; /** A call with member time and the rest by card (plans/169, rule 8): the member's minutes. */ memberMinutes?: number | null }): string {
  // What cancelling a call with member time means is what a member agrees to: the area "member-time-terms".
  const { terms, language } = memberOf(said);
  const price = input.bookedPrice ?? "";
  // Both parts follow the one rule: in time both come back, late both are used.
  if (!input.member && input.memberMinutes) {
    return input.outcome === "free" ? terms.partCancelFree : say(terms.partCancelLate, { price, minutes: input.memberMinutes }, language);
  }
  if (input.member) {
    // A month whose payment is disputed at the bank is frozen: nothing of it moves, whoever cancels and whenever.
    // What becomes of the time once the month is no longer frozen is said too, with the amount: that is what is agreed to.
    if (input.frozen) return input.outcome === "free" ? terms.cancelFreeFrozen : say(terms.cancelLateFrozen, { price }, language);
    return input.outcome === "free" ? terms.cancelFree : say(terms.cancelLate, { price }, language);
  }
  return input.outcome === "free" ? said.call.cancelFree : say(said.call.cancelLate, { price: input.bookedPrice ?? "" }, said.language);
}

/**
 * "Wednesday, January 14": a day in one person's own time zone, for a sentence that is sent as plain words. English
 * is the American way, as before; another language writes the day its own way (plans/171, part 2, rule 7).
 */
export function dayWords(moment: Date, timeZone: string, language: Language): string {
  return new Intl.DateTimeFormat(language === ENGLISH ? "en-US" : language, { timeZone, weekday: "long", month: "long", day: "numeric" }).format(moment);
}

/**
 * For the HOST of a member's call, before she cancels it: what that means for her pay
 * (plans/130-host-warned-before-cancelling-a-members-call.md). The time is the member's again, and whatever of it he
 * has left at the month's end can go back to his card instead of to her. "Up to" and "has time left", because his
 * other time is used first (the rulebook's step 1): he can book again and still have this amount left over. "Can",
 * because time he booked with this money and then cancelled himself in time is his again as plain time.
 * `monthEnds` is null when he can no longer book from that month: the money then goes to his card at once.
 * Otherwise it is the moment that month ends, and the time zone her day is told in: "Wednesday, January 14".
 *
 * `terms`: the area "host-cancel-terms" as said to her (plans/171, part 3, piece 3k). A member whose name is not
 * known has sentences of his own: no stand-in is put into a name's place.
 */
export function hostCancelMemberWords(terms: HostCancelTerms, input: { name: string | null; amount: string; monthEnds: { at: Date; timeZone: string } | null }, language: Language): string {
  const { name, amount, monthEnds } = input;
  if (monthEnds === null) return name === null ? say(terms.toCardMember, { amount }, language) : say(terms.toCard, { amount, name }, language);
  // The day stands inside the sentence: it is written in English while the sentence still waits for its translation.
  const sentence = name === null ? "timeBackMember" : "timeBack";
  const day = dayWords(monthEnds.at, monthEnds.timeZone, sentenceLanguage(terms[sentence], HOST_CANCEL_TERMS[sentence], language));
  return name === null ? say(terms.timeBackMember, { day, amount }, language) : say(terms.timeBack, { name, day, amount }, language);
}

/** What is said after a call was cancelled. */
export function cancelledWords(said: CallSaid, input: { member: boolean; outcome: "free" | "late_charge"; memberMoney?: "free" | "card" | "used" | "kept" | null; holdLetGo?: boolean }): string {
  if (input.member) {
    // In time, or after the free period: each a list of whole sentences (the area "member-time-terms").
    const cancelled = input.outcome === "late_charge" ? memberOf(said).terms.cancelledLate : memberOf(said).terms.cancelled;
    // What really became of the membership time, as the step that cancelled the call settled it.
    if (input.memberMoney === "kept") return cancelled.kept;
    if (input.memberMoney === "used") return cancelled.used;
    if (input.memberMoney === "free") return cancelled.back;
    if (input.memberMoney === "card") return cancelled.toCard;
    return cancelled.plain;
  }
  if (input.outcome === "late_charge") return said.call.wasCancelledLate;
  // A hold on the card is let go right away, but the bank decides when that shows: it is not said to be gone already.
  return input.holdLetGo ? said.call.wasCancelledHold : said.call.wasCancelled;
}

/** "$16.00"'s owed sentence for the host of a call now whose customer's payment did not go through. */
export function owedForHostSaid(said: CallSaid, amount: string, customerName: string): string {
  return say(said.call.owedForHost, { name: customerName, amount, app: APP_NAME }, said.language);
}
