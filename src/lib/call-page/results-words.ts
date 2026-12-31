/**
 * The sentences of the page after a call, its results (plans/45-phone-apps/10-after-a-call.md):
 * the rating, the follow box, how the call ended, the receipts and the record of who was
 * connected when. One set for the website's page and for the phone app, which is sent them.
 * Plain words and plain logic: nothing here reads anything.
 *
 * A sentence that names an exact moment is given in parts: the website writes a moment in the
 * browser's time zone, the phone in its own.
 *
 * Not here, because the phone app does not get them: the project's box, the tip, "Write to", and
 * the founder's own view. (A refund request and a refund's message have their own words, which
 * the app is sent from an address of their own: refund-words.ts.)
 *
 * What the call's two people read of the stars, "Next call with …", the follow box, how the call ended and where
 * its record stands is written in words objects (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2n): `AFTER_CALL_WORDS` (src/lib/home/after-call-words.ts, the area "after-call") and, for the stars and the
 * rest. (The link that opens the thank-you box stands in the area "tip", piece 2p.) The functions that fill them are in
 * ./after-call.ts. `RESULTS_WORDS` below is the same in English, in the form the code had before.
 *
 * What only a host reads of her money (what she earned, the fee rows of a receipt, her share, her payout) is a words
 * object too: `HOST_RECEIPT_WORDS` (./host-receipt-words.ts, the area "host-receipt";
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3k).
 */
import type { Payment } from "@/db/schema";
import type { Interval } from "@/lib/attendance/calc";
import type { Part } from "@/lib/booking/book-words";
import { formatDuration } from "@/lib/format";
import { AFTER_CALL_WORDS } from "@/lib/home/after-call-words";
import { ENDED_WORDS, type EndedWords } from "@/lib/home/ended-words";
import { APP_NAME } from "@/lib/home/app-name";
import { formatMoney } from "@/lib/payments/access";
import { feeParts } from "@/lib/payments/fee-parts";
import { ENGLISH_MEMBER_TIME, twoSaid, wentWhere, type MemberTimeSaid } from "@/lib/membership/time-words";
import { feeTermsOnCard, homeCardCountryName, homeIsTheArea } from "@/lib/payments/pay-way";
import { splitCharge } from "@/lib/payments/pricing";
import { REPORT_TERMS } from "@/lib/safety/report-sentences";
import { STAND_IN_SAVED_BLANKS, STAND_IN_WORDS, standInReferenceOf, standInSavedPairs, standInWaitingSaid, type StandInSaid } from "@/lib/safety/stand-in-words";
import {
  bookedParts,
  byHandSaid,
  cancelledParts,
  emailWhenOnlineSaid,
  emailWhenOnlineSmallSaid,
  endedNowParts,
  endedOldParts,
  ENGLISH_AFTER_CALL,
  followingSaid,
  nextBookedCut,
  nextSentSaid,
  nextTitleSaid,
  ratedSaid,
  rateHintSaid,
  rateNotYetSaid,
  rateSureSaid,
  rateTitleSaid,
  recordForTwoSaid,
  recordSaid,
  starsSaid,
} from "./after-call";
import { whyWholeSaid } from "./end-words";
import { HOST_RECEIPT_WORDS, type HostReceiptWords } from "./host-receipt-words";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { countryNameSaid } from "@/lib/home/country-names";
import { sentenceLanguage } from "@/lib/home/day-names";
import { cardPrice, HOST_CARD_WORDS, type CardPriceSaid } from "@/lib/home/host-card-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { perMinuteCents } from "@/lib/booking/now-rules";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { RECEIPT_WORDS, type ReceiptSentences } from "@/lib/home/receipt-words";
import { saidAgain } from "@/lib/home/said-again";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

export { callNowRuns } from "./after-call";

const fromSeconds = (seconds: number) => new Date(seconds * 1000).toISOString();

/**
 * In English, in the form the code had before plans/171, piece 2n: a text, or a function that fills one. What
 * the call's two people read is taken from the words objects, for the screens that are not moved yet and for the
 * check scripts; a moved screen reads `words(language, "after-call")`. The founder's own view of the record is
 * written here itself.
 * Never listed as an area: it holds functions.
 */
export const RESULTS_WORDS = {
  /** In place of the end and the length of a call now that is still running: the small words' sentence. */
  noLength: ENGLISH_AFTER_CALL.small.noLength,
  /** The browser tab, and the title an app from before plans/153 shows. The page's own heading is "Call with Sam Rivera". */
  title: AFTER_CALL_WORDS.title,
  /** The button that holds "Report" and "Block" (plans/153-after-a-call-less-to-read.md): three dots, read out as this. */
  more: AFTER_CALL_WORDS.more,
  /** Under the one line about the money: opens the payments, the record and when each of them was connected. The call page's own word. */
  details: ENGLISH_AFTER_CALL.call.rowDetails,
  /** For the customer of a call that was paid for afterwards, while a part of it is owed: the way to the call's page, where it is paid (plans/85, decision 8). */
  payOwed: AFTER_CALL_WORDS.payOwed,
  /** For the host, on a member call of a month that was charged in the host's own name (plans/78, part 5): a sentence of the area "member-receipt". */
  partOfOwnMonth: ENGLISH_MEMBER_TIME.receipt.partOfOwnMonth,
  /** After the two names: the booked times and the booked length, and what of it was added during the call. */
  booked: (call: { startsAt: Date; endsAt: Date; payAfter?: boolean; cancelledAt?: Date | null; safetyEndedAt?: Date | null }, addedMinutes: number, now?: Date): Part[] => bookedParts(ENGLISH_AFTER_CALL, call, addedMinutes, now),
  bookedOver: (call: { startsAt: Date; endsAt: Date; payAfter?: boolean }, addedMinutes: number): Part[] => bookedParts(ENGLISH_AFTER_CALL, call, addedMinutes),

  /** The rating. */
  rated: (name: string, stars: number) => ratedSaid(ENGLISH_AFTER_CALL, name, stars),
  rateTitle: (name: string) => rateTitleSaid(ENGLISH_AFTER_CALL, name),
  rateHint: (name: string) => rateHintSaid(ENGLISH_AFTER_CALL, name),
  stars: (stars: number) => starsSaid(ENGLISH_AFTER_CALL, stars),
  rateSend: AFTER_CALL_WORDS.rateSend,
  /**
   * In the tip box's place, for a customer who has not rated (plans/157-next-call-first.md): it opens the box.
   * "Thank-you", not "tip", as the box itself says (the founder, 23 December 2026). Only the website says it.
   */
  /** Why the stars are not there (plans/125-stars-at-once.md): `rateNotYetSaid`. */
  rateNotYet: (why: "running" | "record") => rateNotYetSaid(ENGLISH_AFTER_CALL, why),
  /** The phone app asks once more before it sends a rating, because a rating is final. */
  rateSure: (name: string, stars: number) => rateSureSaid(ENGLISH_AFTER_CALL, name, stars),
  rateNo: AFTER_CALL_WORDS.rateNo,
  /** A call whose time to rate has passed, and one that cannot be rated: said in the app, so that the promise to rate does not just disappear (plans/61-walk-findings.md). */
  rateTooLate: AFTER_CALL_WORDS.rateTooLate,
  rateNever: AFTER_CALL_WORDS.rateNever,
  rateSaved: AFTER_CALL_WORDS.rateSaved,
  rateNotSaved: AFTER_CALL_WORDS.rateNotSaved,

  /** The follow box, for the customer of the call. */
  // (One short line, and no paragraph before the follow that comes by itself: the founder, 21 December 2026, on the
  // picture of that paragraph: "a lot of reading and unnecessary". What a host sees of her followers is in the Privacy Policy.)
  following: (name: string) => followingSaid(ENGLISH_AFTER_CALL, name),
  emailWhenOnline: (name: string) => emailWhenOnlineSaid(ENGLISH_AFTER_CALL, name),
  emailWhenOnlineSmall: emailWhenOnlineSmallSaid(ENGLISH_AFTER_CALL),
  /** The Follow button's own words, for the phone app (the website's button is one piece for every page that has it): a host's page's own. */
  followingNow: ENGLISH_AFTER_CALL.follow.following,
  unfollow: ENGLISH_AFTER_CALL.follow.unfollow,
  follow: ENGLISH_AFTER_CALL.follow.follow,

  /** A call ended with "End call now": who ended it and when, and then the rule its charge follows (`END_WORDS.money`). `endedBy`: "You", a name, "The host" or "The customer". */
  endedNow: (endedBy: string, at: Date, money: string | null): Part[] => endedNowParts(ENGLISH_AFTER_CALL, { name: endedBy }, at, money),
  /** A call ended with the earlier button: its charge was the founder's to decide. */
  endedOld: (at: Date): Part[] => endedOldParts(ENGLISH_AFTER_CALL, at),
  /** Never offered any more: "Next call with …" comes before the page after a call. Kept for the check script; it is in no area. */
  bookAgain: (hostName: string) => `Book another call with ${hostName}`,
  /**
   * "Next call with Maya Chen" (plans/157-next-call-first.md): the screen a customer sees first after a call, with
   * her calendar alone. The title is the founder's (21 December 2026), and so is a small grey "Skip".
   */
  nextTitle: (hostName: string) => nextTitleSaid(ENGLISH_AFTER_CALL, hostName),
  nextTab: AFTER_CALL_WORDS.nextTab,
  /** Over the stars, for a customer who already has a call booked with her; the day and time follow, as a link to that call. */
  nextBooked: (name: string) => nextBookedCut(ENGLISH_AFTER_CALL, name).before.trimEnd(),
  nextSkip: AFTER_CALL_WORDS.nextSkip,
  /** Said on the call's page once a request made on that screen has reached her. */
  nextSent: (hostName: string) => nextSentSaid(ENGLISH_AFTER_CALL, hostName),
  cancelled: (call: { cancelledAt: Date; cancelledBy: string | null; cancelledLate: boolean }): Part[] =>
    cancelledParts(ENGLISH_AFTER_CALL, call) ?? [`This call was cancelled by the ${call.cancelledBy} on `, { time: call.cancelledAt.toISOString() }, call.cancelledLate ? ", after the free cancelling period." : "."],
  free: AFTER_CALL_WORDS.free,

  /** Where the call's record stands (`recordSaid`). */
  record: (result: { status: "complete" | "in_progress" | "needs_review"; stillConnected: boolean }, inApp = false): { label: string; note: string } => recordSaid(ENGLISH_AFTER_CALL, result, inApp),
  /** What the two people on a call see of its record under "Details" (`recordForTwoSaid`). */
  recordForTwo: (result: { status: "complete" | "in_progress" | "needs_review"; stillConnected: boolean; totals?: { togetherSeconds: number } | null }, onReceipt: boolean, inApp = false): { label: string | null; note: string | null; together: string | null } =>
    recordForTwoSaid(ENGLISH_AFTER_CALL, result, onReceipt, inApp),
  byHand: byHandSaid(ENGLISH_AFTER_CALL),
  timeTogether: RECEIPT_WORDS.timeTogether,
  // The founder's own view of the record: English.
  hostTime: "Host time",
  customerTime: "Customer time",
  total: (seconds: number | undefined) => (seconds === undefined ? "Not known yet" : formatDuration(seconds)),
  counted: (billing: string) => `Connected time as reported by the video service, counted only inside the booked window.${billing === "together" ? " This call charges the time together." : " This call charges the host's time."}`,
  periodsTitle: "When each of you was connected, inside the booked time",
  periodsHost: "Host",
  periodsCustomer: "Customer",
  periodsTogether: "Together",
  noPeriods: "None",
  /** One stretch somebody was connected: from when to when, and how long that is. */
  period: (interval: Interval): Part[] => [{ time: fromSeconds(interval.start) }, " → ", { time: fromSeconds(interval.end) }, ` (${formatDuration(interval.end - interval.start)})`],
} as const;

/**
 * The words of a receipt and of the one line about a call's money, in one reader's language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2o): the receipt's own sentences (the area
 * "receipt"), and three that stand elsewhere and are read from there: "Payment" (the area "call"), "Price" (the
 * area "booking") and "$20.00 per 15 minutes" (the area "host-card"). `host`: what only a host reads of her money
 * (the area "host-receipt"; part 3, piece 3k). `standIn`: what a receipt says while a report "Someone else took my
 * call" is looked into, and after it (the area "report-terms"; part 4, piece 4g). `receiptSaid` in
 * ./receipt-said.ts reads them for a language; this file reads nothing.
 */
export type ReceiptSaid = { receipt: ReceiptSentences; host: HostReceiptWords; title: string; price: string; per15: string; /** "$50.00 for 30 minutes": the booking page's sentence, with a length in words (plans/194, part 6). */ priceFor: CardPriceSaid; /** Why a call the customer ended costs its whole booked time: the area "ended". */ ended: Pick<EndedWords, "whyWholeYou" | "whyWholeCustomer">; /** The receipt of member time (the area "member-receipt"; plans/171, part 4, piece 4c). Without it such a receipt is English, whole. */ member?: MemberTimeSaid; standIn: StandInSaid["standIn"]; language: Language };

/** The same in English: for the founder's own view, the refund box, logs and checks. */
export const ENGLISH_RECEIPT: ReceiptSaid = { receipt: RECEIPT_WORDS, host: HOST_RECEIPT_WORDS, title: CALL_WORDS.headPayment, price: BOOKING_WORDS.priceLabel, per15: HOST_CARD_WORDS.pricePer15, priceFor: { card: HOST_CARD_WORDS, book: BOOKING_WORDS, lengths: LENGTH_WORDS }, ended: ENDED_WORDS, member: ENGLISH_MEMBER_TIME, standIn: REPORT_TERMS.standIn, language: ENGLISH };

/** What was paid in the end for one payment: what was charged, less what was given back. */
export const paidCents = (payment: Pick<Payment, "chargedCents" | "refundedCents">) => (payment.chargedCents ?? 0) - payment.refundedCents;

/** A member call of a month that was charged in the host's name (plans/78, part 5): it has no fee and no share of its own. */
const isPartOfOwnMonth = (payment: Pick<Payment, "kind" | "chargedCents" | "originalFeeCents" | "originalHostShareCents">) =>
  payment.kind === "member_call" && (payment.chargedCents ?? 0) > 0 && payment.originalFeeCents === 0 && payment.originalHostShareCents === 0;

type MoneyPayment = Pick<
  Payment,
  "kind" | "status" | "needsReview" | "disputeOpen" | "flaggedAfterCharge" | "unpaidAt" | "bookedCents" | "chargedCents" | "refundedCents" | "originalFeeCents" | "originalHostShareCents"
> & { /** The money of the payment (plans/182); US dollars when it is not said. */ currency?: string };

/**
 * The one line about a call's money, for one of its two people (plans/153-after-a-call-less-to-read.md; the
 * founder, 20 December 2026: the payment boxes are "too much text"). Everything else about the money is under
 * "Details", unchanged. It adds up every payment of the call (its own, and each stretch of time added), so it
 * holds however many payments a call has.
 *
 * Trouble is said before any figure: a bank dispute, a review, a payment that did not go through. `open`: then,
 * and when a record changed after the charge, "Details" stands open.
 *
 * `payments`: the call's real charges only (its own payment, and each stretch of time the host accepted), never a
 * request for more time that was not accepted. `toCard`: money of a membership payment that goes back to the
 * member's card, because the membership is over.
 *
 * Null for a call with no payment at all. Never "$0.00".
 *
 * `given`: the line's sentences in the reader's language (plans/171, piece 2o; a host's earnings: part 3, piece
 * 3k); English when none is handed. A line that names member time is a sentence of the area "member-receipt"
 * (part 4, piece 4c), handed as `given.member`; where none is handed, every line of a call with member time in it
 * is English, whole, so that no line mixes two languages.
 */
export function moneyLine(
  input: {
    role: "host" | "customer";
    payments: Array<{ payment: MoneyPayment; /** Her share as it stands now (`currentSplit`). Only read for the host. */ hostShareCents: number; monthFrozen: boolean; toCard?: boolean }>;
  },
  given: ReceiptSaid = ENGLISH_RECEIPT,
): { words: string; open: boolean; /** Not drawn: the line would only tell a customer what the call cost them (the founder, 21 December 2026: "let's not remind them the painful thing of paying"). The amount is under "Details". */ quiet?: boolean } | null {
  const { role } = input;
  const all = input.payments.map((one) => one.payment);
  if (all.length === 0) return null;
  // Every payment of a call is in the call's own money (plans/182, part 6).
  const money = (cents: number) => formatMoney(cents, all[0].currency);
  const said = all.some((payment) => payment.kind === "member_call") && !given.member ? ENGLISH_RECEIPT : given;
  const W = said.receipt.line;
  /** The lines that name member time. */
  const member = said.member ?? ENGLISH_MEMBER_TIME;
  const M = member.receipt.line;
  const waiting = (payment: MoneyPayment) => payment.status === "held" || payment.status === "awaiting_payment";
  if (all.some((payment) => payment.disputeOpen) || input.payments.some((one) => one.monthFrozen)) return { words: W.disputed, open: true };
  if (all.some((payment) => payment.needsReview && waiting(payment))) return { words: W.underReview, open: true };
  const open = all.some((payment) => payment.flaggedAfterCharge);
  const unpaid = all.filter((payment) => payment.status === "awaiting_payment" && payment.unpaidAt !== null);
  if (unpaid.length > 0) {
    return { words: role === "customer" ? say(W.youOwe, { amount: money(unpaid.reduce((sum, payment) => sum + payment.bookedCents, 0)) }, said.language) : W.notPaidYet, open };
  }
  const pending = all.some(waiting);
  const charged = all.filter((payment) => payment.status === "charged");
  // (After a line that nobody is shown. What a host earned has a sentence for each reading.)
  const more = pending ? " · More pending" : "";
  const givenBack = charged.some((payment) => payment.refundedCents > 0);

  if (role === "customer") {
    const card = charged.filter((payment) => payment.kind !== "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    const membership = charged.filter((payment) => payment.kind === "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    // (What a customer paid is worked out and never drawn, `quiet`: nobody reads these two, so they are no sentences of the area.)
    if (card > 0) return { words: `You paid ${money(card)}${membership > 0 ? ` · ${money(membership)} from your membership` : ""}${more}`, open, quiet: true };
    if (membership > 0) return { words: `Used from your membership: ${money(membership)}${more}`, open, quiet: true };
    if (pending) return { words: W.pending, open, quiet: true };
    // (Money of a membership that is over goes back to the card: that is a refund, not time returned.)
    if (all.every((payment) => payment.kind === "member_call") && !input.payments.some((one) => one.toCard)) return { words: givenBack ? M.timeReturned : M.noTimeUsed, open };
    return { words: givenBack ? W.refunded : W.nothingCharged, open };
  }

  const ownMonth = charged.some(isPartOfOwnMonth);
  const share = input.payments.filter((one) => one.payment.status === "charged" && !isPartOfOwnMonth(one.payment)).reduce((sum, one) => sum + one.hostShareCents, 0);
  // A member call of a month that was charged in her own name: each reading a sentence of its own (the area "member-receipt").
  if (share > 0 && ownMonth) return { words: say(pending ? M.earnedOwnMonthMore : M.earnedOwnMonth, { amount: money(share) }, member.language), open };
  // What she earned, alone or with what is still to come: each a sentence of its own (the area "host-receipt").
  if (share > 0) return { words: say(pending ? said.host.earnedMore : said.host.earned, { amount: money(share) }, said.language), open };
  if (ownMonth) return { words: pending ? M.ownMonthMore : M.ownMonth, open };
  if (pending) return { words: W.pending, open };
  // Something was paid and is still paid, and none of it is hers: the fee was as much as the payment.
  if (charged.some((payment) => paidCents(payment) > 0)) return { words: said.host.noEarnings, open };
  return { words: givenBack ? W.refunded : W.nothingCharged, open };
}

/**
 * One amount a month owes back to the member's card, as the call's page needs it. Where such an amount went (into
 * the membership again as time, to the card, or, when it could not go there, closed by the founder,
 * plans/127-paid-by-hand.md) is said by `wentWhere` (src/lib/membership/time-words.ts): one whole sentence for each.
 */
type ToCard = { sourceKey: string; amountCents: number; status: string; byHand?: string | null };

export type ReceiptInput = {
  payment: Payment;
  role: "host" | "customer" | "admin";
  /** What is given back of this payment, each with who decided it and where it stands. */
  refunds: Array<{ id: string; amountCents: number; status: string; decidedAs: string }>;
  /** For a payment from a membership: what of it is owed back to the member's card. */
  toCard: ToCard[];
  /** The payment's month is frozen by a bank dispute: nothing of it moves, so nothing is promised here. */
  monthFrozen: boolean;
  /** The call was booked with a membership. Time added to it is then paid from the membership or by card, and the heading says which. */
  memberCall: boolean;
  billing: string;
  /** Null for the call's own payment. Otherwise the minutes this payment was asked for. */
  addedMinutes: number | null;
  /**
   * For an ordinary charge that is still on hold after the call: what the record gives now (null until the
   * record is final), when the money is taken, and whether a refund request was made and decided.
   */
  waiting: { cents: number | null; takeAt: Date | null; decided: boolean; askedFor: boolean } | null;
  /** A refund request on this call still waits for the host's answer: nothing of the call can be collected until then. */
  awaitsAnswer?: boolean;
  /** Connect's fee and the host's share of what was charged, as they stand now (`currentSplit`). Shown to the host and the founder, never to the customer. */
  split: { feeCents: number; hostShareCents: number };
};

export type ReceiptWords = {
  title: string;
  /** What was held, charged or used, in one sentence. */
  headline: string;
  /**
   * While the money is still to be taken: what the record gives now and when it is taken, as one sentence in parts
   * ("To be charged: ", the amount stressed, ", on ", the moment, …), so that a language can put them in its own order.
   */
  toBe: Part[] | null;
  /** In its place while the record is not final. */
  amountLater: string | null;
  /** Why nothing was charged, as the step that closed the payment wrote it down. */
  closedNote: string | null;
  /** The figures of a payment that was charged. For the host (and the founder) also Connect's fee, the host's share and its payout: never for the customer. */
  rows: Array<{ label: string; value: Part[] }>;
  /** A changed record, a bank dispute, a frozen month. */
  warnings: string[];
  /** What was given back, one line for each time: the figure, by whom, and where it stands. */
  refunds: Array<{ id: string; words: string }>;
};

/** A percentage's number as the reader's language writes it: "2.9", and "2,9" in German. English is written as it always was. */
function numberSaid(value: number, language: string): string {
  if (language === ENGLISH) return String(value);
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value);
  } catch {
    return String(value);
  }
}

/**
 * What was paid and why, for one payment: the call's own, or the one for more time added during
 * the call. The customer sees the charge; the host also sees the split and her payout.
 */
/** Whether this payment's receipt already says the time together (then the record under it does not say it again). */
export const receiptSaysTogether = (payment: { status: string; frozenHostSeconds: number | null; frozenTogetherSeconds: number | null }): boolean =>
  payment.status === "charged" && payment.frozenHostSeconds !== null && payment.frozenTogetherSeconds !== null;

/**
 * `given`: the receipt's sentences in the reader's language (plans/171, piece 2o); English when none is handed.
 * A receipt of a call booked with a membership, and of a payment from one, is said from the area "member-receipt"
 * (part 4, piece 4c; `given.member`); where that is not handed, such a receipt is English, whole, so that no receipt
 * mixes two languages. The founder's own view is English whatever is handed.
 * Inside a card payment's receipt, what only a host reads (the fee, her share, her payout) is said in her language
 * too (the area "host-receipt"; part 3, piece 3k).
 */
export function receiptWords(input: ReceiptInput, given: ReceiptSaid = ENGLISH_RECEIPT): ReceiptWords {
  const { payment, role, split } = input;
  // Every amount of a payment is in the payment's own money (plans/182, part 6).
  const money = (cents: number) => formatMoney(cents, payment.currency);
  const paid = paidCents(payment);
  const frozenHost = payment.frozenHostSeconds;
  const frozenTogether = payment.frozenTogetherSeconds;
  const extra = input.addedMinutes !== null;
  // A call now that is paid for afterwards (plans/85-call-now-pay-after.md): its time comes in parts, each with a
  // payment of its own. None of them is "extra time" anyone asked for, and none waits for anyone to confirm and pay.
  const part = payment.payAfter;
  // Paid from a membership: money set aside in the member's month, never a hold or a charge on a card.
  const fromMembership = payment.kind === "member_call";
  // (The founder's pages stay English. So does a receipt of member time for which no member sentences were handed.)
  const said = role === "admin" || ((fromMembership || input.memberCall) && !given.member) ? ENGLISH_RECEIPT : given;
  /** The sentences of a payment from a membership. */
  const member = said.member ?? ENGLISH_MEMBER_TIME;
  const M = member.receipt;
  const W = said.receipt;
  /** What only a host reads: the fee rows, her share, her payout. */
  const H = said.host;
  const { language } = said;
  /** The reader is the customer: "your card". Everyone else reads "the customer's card". */
  const you = role === "customer";
  const booked = money(payment.bookedCents);
  const chargedSoFar = money(payment.chargedCents ?? 0);
  // What was set aside and not used came back: as membership time, or (once the member could no longer book from that month) to their card.
  const cameBack = payment.status === "held" ? 0 : payment.bookedCents - (payment.chargedCents ?? 0);
  const returned = input.toCard.find((line) => line.sourceKey.startsWith("callreturn:"));
  // Where an amount went has a sentence for each place, "your card" for the member and "the member's card" for everyone else.
  // Said as what happened then: time that went back into the membership may since have been booked again, or paid back at the month's end.
  // The money waits because the customer reported that someone else took the call (plans/62-stand-in-hosts.md, part 1,
  // decision 10): each of the two is told so in their own words, and the host never who reported or why.
  const standIn = standInReferenceOf(payment.reviewReason);
  const whereBack = wentWhere(returned, you);
  const headline = fromMembership
    ? payment.status === "held"
      ? payment.needsReview
        ? standIn !== null
          ? // What is said of a report follows a whole sentence of its own: the founder reads hers, with the report's number.
            twoSaid(member, say(M.setAside, { amount: booked }, member.language), role === "admin" ? STAND_IN_WORDS.waiting("admin", standIn) : standInWaitingSaid(said, role))
          : say(M.setAsideReview, { amount: booked }, member.language)
        : say(extra ? M.setAsideExtra : M.setAsideCall, { amount: booked }, member.language)
      : payment.status === "closed_uncharged"
        ? // Two whole sentences: that nothing was used, and where what was set aside went.
          twoSaid(member, part ? M.nothingUsedPart : extra ? M.nothingUsedExtra : M.nothingUsedCall, say(M.setAsideWent[whereBack], { amount: booked }, member.language))
        : payment.loweredBy && payment.recordCents !== null
          ? payment.loweredBy === "admin"
            ? say(M.usedLoweredByApp, { charged: chargedSoFar, record: money(payment.recordCents), app: APP_NAME }, member.language)
            : say(M.usedLoweredByHost, { charged: chargedSoFar, record: money(payment.recordCents) }, member.language)
          : say(M.usedOfSetAside, { charged: chargedSoFar, booked }, member.language)
    : payment.status === "awaiting_payment"
      ? part
        ? payment.needsReview && standIn !== null
          ? // Each of the two in their own words and language; the founder reads hers, with the report's number.
            role === "admin"
            ? STAND_IN_WORDS.waiting("admin", standIn)
            : standInWaitingSaid(said, role)
          : payment.unpaidAt
            ? say(you ? W.owedYou : W.owedHost, { amount: booked }, language)
            : you
              ? W.partNotChargedYou
              : W.partNotChargedHost
        : extra
          ? you
            ? W.cardCheckedYou
            : W.cardCheckedHost
          : you
            ? W.confirmYou
            : W.confirmHost
      : payment.status === "held"
        ? payment.needsReview
          ? standIn !== null
            ? // One whole sentence for the two of them, so that a language can put what is held where it needs it.
              role === "admin"
              ? `${booked} is held. ${STAND_IN_WORDS.waiting("admin", standIn)}`
              : standInWaitingSaid(said, role, booked)
            : say(W.heldReview, { amount: booked }, language)
          : say(you ? W.heldYou : W.heldHost, { amount: booked }, language)
        : payment.status === "closed_uncharged"
          ? part
            ? W.nothingPart
            : extra
              ? W.nothingExtra
              : W.nothingCall
          : payment.loweredBy && payment.recordCents !== null
            ? // Never mistaken for what the call's record gave: it says who lowered it.
              payment.loweredBy === "admin"
              ? say(W.loweredByApp, { charged: chargedSoFar, record: money(payment.recordCents), app: APP_NAME }, language)
              : say(W.loweredByHost, { charged: chargedSoFar, record: money(payment.recordCents) }, language)
            : say(extra || part ? W.chargedOfHeld : W.chargedOfBooked, { charged: chargedSoFar, booked }, language);
  const waiting = payment.status === "held" && !payment.needsReview && !input.monthFrozen ? input.waiting : null;

  const rows: ReceiptWords["rows"] = [];
  const row = (label: string, ...value: Part[]) => rows.push({ label, value });
  if (payment.status === "charged") {
    // What this payment was booked for, and the time it covers (plans/194, part 6; the founder, 30 December 2026: no
    // fixed 15 minutes): "$50.00 for 30 minutes" for the call, "$25.00 for 15 minutes" for time added to it, the
    // card's minutes alone for a call partly from member time. A call that started right now has no length: its
    // price by the minute. ("Price" and "{price} for {length}" stand in the area "booking": read from there.)
    const coveredMinutes = Math.round((payment.coversUntil.getTime() - payment.coversFrom.getTime()) / 60_000);
    row(
      said.price,
      part
        ? say(W.priceByMinute, { perMinute: money(perMinuteCents(payment.pricePer15Cents)) }, language)
        : coveredMinutes > 0 && payment.bookedCents > 0
          ? cardPrice(said.priceFor, { minutes: coveredMinutes, cents: payment.bookedCents }, language, payment.currency)
          : // (A payment that covers no time: the price as it is stored.)
            say(said.per15, { price: money(payment.pricePer15Cents) }, language),
    );
    // "Why this amount" is said to the two people only when the charge is not the ordinary one by the time in the
    // call: a late cancelling, a review, a call the customer ended. For an ordinary call the line told them nothing
    // (the founder, 21 December 2026: "I don't think that we need" it). The founder's own view always has it.
    const byTime = payment.chargeReason !== "late_cancel" && payment.chargeReason !== "admin" && payment.chargeReason !== "customer_ended";
    if (!byTime || role === "admin")
      row(
        W.why,
        payment.chargeReason === "late_cancel"
          ? fromMembership
            ? M.whyLateCancel
            : W.whyLateCancel
          : payment.chargeReason === "admin"
            ? W.whyReview
            : payment.chargeReason === "customer_ended"
              ? // ("You ended the call: …" stands in the area "ended", piece 2n: read from there.)
                extra
                ? // The reason stands INSIDE "{why}, for these extra minutes" and follows that sentence: English while it
                  // still waits, so nobody reads "Sie haben aufgelegt, for these extra minutes". (A card's receipt and a
                  // membership's alike: both come by here.)
                  say(W.whyForExtra, { why: whyWholeSaid(sentenceLanguage(W.whyForExtra, RECEIPT_WORDS.whyForExtra, language) === language ? said.ended : ENDED_WORDS, role) }, language)
                : whyWholeSaid(said.ended, role)
              : // (Only the founder's own view reaches this one: English.)
                `${input.billing === "together" ? "The time both people were in the call" : "The time the host was in the call"}${part ? ", during this part of the call" : extra ? ", during these extra minutes" : ""}`,
      );
    if (frozenHost !== null && frozenTogether !== null) {
      row(W.timeTogether, formatDuration(frozenTogether));
      // (Only when she did wait: "0:00" tells nobody anything. The founder, 21 December 2026.)
      if (frozenHost > frozenTogether || role === "admin") row(W.hostWaited, formatDuration(Math.max(0, frozenHost - frozenTogether)));
    }
    // (This row, and the member's labels of the next two: the area "member-receipt".)
    if (fromMembership && cameBack > 0) row(M.notUsedLabel, say(M.notUsed[whereBack], { amount: money(cameBack) }, member.language));
    if (payment.refundedCents > 0) row(fromMembership ? M.givenBackLabel : W.refundedLabel, money(payment.refundedCents));
    // ("Paid by the customer" read like a ledger to the two people: the founder, 21 December 2026. And not "You paid": the founder, the same day.)
    // ("Paid by the customer" is the founder's own view: English.)
    row(fromMembership ? M.paidLabel : role === "admin" ? "Paid by the customer" : W.total, money(paid));
    // The fee in its two parts (plans/78, part 1), the host's share and whether it has been paid out: the host's (and the founder's) to see, never the customer's.
    // A member call of a month that was charged in the host's name (plans/78, part 5): the month is ONE earning, and
    // its fee was taken once, on the month. This call has no fee, no share and no payout of its own, so none is shown.
    // (Asked of what was used, not of what is left of it: a call whose time was all given back afterwards still says so.)
    // (Every row from here on is hers: the area "host-receipt". The founder reads the same rows in English.)
    const partOfOwnMonth = isPartOfOwnMonth(payment);
    // ("Host's share" is the founder's own view of her row: English.)
    const shareLabel = role === "host" ? H.myShare : "Host's share";
    if (role !== "customer" && partOfOwnMonth) {
      row(shareLabel, M.partOfOwnMonth);
    } else if (role !== "customer") {
      const parts = feeParts({ paidCents: paid, feeCents: split.feeCents, percentBps: payment.feePercentBps });
      // Each figure with what part of the payment it is. Nothing was paid after a full refund, and then there is no percentage to say.
      // (The number as `percentText` rounds it, src/lib/payments/fee-parts.ts: "2.9", "95.1", "2".)
      const percentOf = (cents: number) => Math.round((cents * 1000) / paid) / 10;
      // A number inside a sentence is written as the sentence's own language writes it: English while the sentence waits for its translation.
      const numberIn = (sentence: keyof HostReceiptWords, value: number) => numberSaid(value, sentenceLanguage(H[sentence], HOST_RECEIPT_WORDS[sentence], language));
      const withPercent = (cents: number) => (paid > 0 ? say(H.part, { amount: money(cents), percent: numberIn("part", percentOf(cents)) }, language) : money(cents));
      // A card that is not from home costs more: said in the label, with the payment's own rate and its own home (plans/78, piece 2a).
      const onCard = feeTermsOnCard(payment);
      // (A card whose country Stripe did not tell can be counted at the dearer rate, plans/182, part 6: the label then
      // says nothing about where the card is from, because nobody knows.)
      const dearer = paid > 0 && onCard.foreignCard && payment.cardCountry !== null && onCard.terms.foreignCardBps > 0;
      const extra = onCard.terms.foreignCardBps / 100;
      // The two fee rows say the rate itself, as she was told it before the call: "$3.20 (2.9% plus 30 cents)", and for a
      // host in Germany "(1.5% plus €0.25)" (the founder, 30 December 2026: "3.2% of the payment" reads as if the rate had
      // gone up). Only while the fee IS that rate of what is paid: after a part refund the fee shrank with the payment, its
      // fixed amount too, and the rows then say what part of the payment each is, as they did.
      const rateBps = onCard.terms.percentBps + (onCard.foreignCard ? onCard.terms.foreignCardBps : 0);
      const hostingBps = Math.min(200, Math.max(0, payment.feePercentBps));
      // (Nor where the fee was cut down to the payment itself, on a very small one: that is not the rate either. Astra's point.)
      // (And never after any refund: $1.00 given back of $100.00 leaves a fee that a fresh charge of $99.00 would have too, by chance. CodeRabbit's point.)
      const atRate = paid > 0 && payment.refundedCents === 0 && split.hostShareCents > 0 && splitCharge(paid, onCard.terms, onCard.foreignCard).feeCents === split.feeCents;
      const fixedCents = onCard.terms.fixedCents;
      // (The fixed amount is counted in cents in US and Australian dollars and written out in every other money, as her fee lines do: payments/fee-parts.ts.)
      const fixedWritten = (payment.currency ?? "usd") !== "usd" && payment.currency !== "aud";
      const atItsRate = (cents: number, bps: number, otherwise: string) =>
        !atRate
          ? otherwise
          : fixedCents === 0
            ? say(H.part, { amount: money(cents), percent: numberIn("part", bps / 100) }, language)
            : fixedWritten
              ? say(H.rateAmount, { amount: money(cents), percent: numberIn("rateAmount", bps / 100), fixed: money(fixedCents) }, language)
              : say(H.rateCents, { amount: money(cents), percent: numberIn("rateCents", bps / 100), cents: fixedCents }, language);
      // For a host in the European Economic Area every card of the Area is a card from home (plans/189): the label
      // names the Area, and a UK card, which has a rate of its own there, by its country.
      const areaHome = payment.sellerCountry !== null && homeIsTheArea(payment.sellerCountry);
      row(
        // The founder, 21 December 2026: each row says what the fee is for, as the "Become a host" page does.
        !dearer
          ? H.feeStripe
          : onCard.nearCard
            ? areaHome
              ? say(H.feeStripeUk, { percent: numberIn("feeStripeUk", extra) }, language)
              : say(H.feeStripeEea, { percent: numberIn("feeStripeEea", extra) }, language)
            : areaHome
              ? say(H.feeStripeOutsideEea, { percent: numberIn("feeStripeOutsideEea", extra) }, language)
              : payment.sellerCountry === null
              ? say(H.feeStripeOutsideUs, { percent: numberIn("feeStripeOutsideUs", extra) }, language)
              : // Her home by its name, as her language writes it once the sentence around it is translated.
                say(H.feeStripeOutside, { percent: numberIn("feeStripeOutside", extra), country: countryNameSaid(payment.sellerCountry, homeCardCountryName(payment), sentenceLanguage(H.feeStripeOutside, HOST_RECEIPT_WORDS.feeStripeOutside, language)) }, language),
        atItsRate(parts.stripeCents, rateBps - hostingBps, paid > 0 ? say(H.partOfPayment, { amount: money(parts.stripeCents), percent: numberIn("partOfPayment", percentOf(parts.stripeCents)) }, language) : money(parts.stripeCents)),
      );
      row(say(H.feeHosting, { app: APP_NAME }, language), withPercent(parts.connectCents));
      row(H.feeTotal, atItsRate(split.feeCents, rateBps, withPercent(split.feeCents)));
      row(shareLabel, withPercent(split.hostShareCents));
      row(
        H.payout,
        ...(input.monthFrozen && payment.transferStatus !== "sent"
          ? [M.payoutHeldBack]
          : payment.transferStatus === "sent"
            ? [payment.payoutFeeCents ? say(H.payoutSentAfterCharge, { amount: money(payment.transferCents ?? 0), charge: money(payment.payoutFeeCents) }, language) : say(H.payoutSent, { amount: money(payment.transferCents ?? 0) }, language)]
            : payment.transferStatus === "not_owed"
              ? [H.payoutNothing]
              : input.awaitsAnswer
                ? // (A date alone said she could collect then, which is not so while a request waits: Astra, 24 December 2026.)
                  // (And not "you can collect once you have answered": the wait of a call with a request may still run then.)
                  // ("… the host's answer …" is the founder's own view: English.)
                  [role === "host" ? H.payoutWaitsAnswer : "Not collected yet. It waits for the host's answer to the refund request."]
                : payment.transferDueAt
                  ? sentenceParts(H.payoutReadyFrom, {}, { when: payment.transferDueAt.toISOString() }, language)
                  : [H.payoutNotScheduled]),
      );
    }
  }

  // What will be taken, as one sentence. With member time: what will be used, each reading a sentence of the area "member-receipt".
  const toBe = (taking: NonNullable<typeof waiting> & { cents: number }): Part[] => {
    const nothing = taking.cents === 0;
    const amount = money(taking.cents);
    if (fromMembership) {
      const used = (sentence: string, moments: Record<string, string> = {}): Part[] => sentenceParts(sentence, nothing ? {} : { amount }, moments, member.language);
      if (taking.decided) return used(nothing ? M.toBeNothingDecided : M.toBeDecided);
      if (!taking.takeAt) return used(nothing ? M.toBeNothingNoDay : M.toBeNoDay);
      const at = { when: taking.takeAt.toISOString() };
      if (taking.askedFor) return used(nothing ? M.toBeNothingAsked : M.toBeAsked, at);
      return used(nothing ? M.toBeNothing : M.toBe, at);
    }
    if (taking.decided) return nothing ? sentenceParts(W.toBeNothingDecided, {}, {}, language) : sentenceParts(W.toBeDecided, { amount }, {}, language);
    if (!taking.takeAt) return nothing ? sentenceParts(W.toBeNothingNoDay, {}, {}, language) : sentenceParts(W.toBeNoDay, { amount }, {}, language);
    const when = { when: taking.takeAt.toISOString() };
    if (taking.askedFor) return nothing ? sentenceParts(W.toBeNothingAsked, {}, when, language) : sentenceParts(W.toBeAsked, { amount }, when, language);
    return nothing ? sentenceParts(W.toBeNothing, {}, when, language) : sentenceParts(W.toBe, { amount }, when, language);
  };
  // The reason a closed payment keeps is English in the database: the sentences the receipt knows are said in the
  // reader's language, and so is the note of a hold let go after a report "Someone else took my call" (the area
  // "report-terms", piece 4g); any other is shown as it was stored (a member's, a refund's: part 4 of the plan).
  const closedSaid = saidAgain([[RECEIPT_WORDS.closed, W.closed], ...standInSavedPairs(said)], STAND_IN_SAVED_BLANKS, language);

  return {
    title: part
      ? // The parts of the call, in order. Without their minutes (plans/152, part 3): a first part is 15 or 75 of them,
        // and a call that ended inside a part was not that long. What was charged, and for how long, stands below.
        extra
        ? W.titleNextPart
        : W.titleFirstPart
      : extra
        ? input.memberCall
          ? say(fromMembership ? M.titleMoreFromMembership : M.titleMoreByCard, { minutes: input.addedMinutes ?? 0 }, member.language)
          : say(W.titleMore, { minutes: input.addedMinutes ?? 0 }, language)
        : fromMembership
          ? M.title
          : // ("Payment" stands in the area "call", as the heading of the call's page: read from there.)
            said.title,
    headline,
    toBe: waiting && waiting.cents !== null ? toBe({ ...waiting, cents: waiting.cents }) : null,
    amountLater: waiting && waiting.cents === null ? W.amountLater : null,
    closedNote: payment.status === "closed_uncharged" && payment.reviewReason ? closedSaid(payment.reviewReason) : null,
    rows,
    warnings: [
      ...(payment.flaggedAfterCharge ? [W.recordChanged] : []),
      ...(payment.disputeOpen ? [W.bankDispute] : []),
      ...(input.monthFrozen ? [M.monthFrozen] : []),
    ],
    refunds: input.refunds.map((refund) => {
      const amount = money(refund.amountCents);
      const stands = refund.status === "done" ? "sent" : refund.status === "failed" ? "failed" : "progress";
      return {
        id: refund.id,
        words: fromMembership
          ? // By whom, and where it went: into the membership again, or (as money) to the member's card.
            refund.decidedAs === "admin"
            ? say(M.refundByApp[wentWhere(input.toCard.find((entry) => entry.sourceKey === `giveback:${refund.id}`), you)], { amount, app: APP_NAME }, member.language)
            : say(M.refundByHost[wentWhere(input.toCard.find((entry) => entry.sourceKey === `giveback:${refund.id}`), you)], { amount }, member.language)
          : refund.decidedAs === "admin"
            ? say(stands === "sent" ? W.refundByAppSent : stands === "failed" ? W.refundByAppFailed : W.refundByAppProgress, { amount, app: APP_NAME }, language)
            : say(stands === "sent" ? W.refundByHostSent : stands === "failed" ? W.refundByHostFailed : W.refundByHostProgress, { amount }, language),
      };
    }),
  };
}
