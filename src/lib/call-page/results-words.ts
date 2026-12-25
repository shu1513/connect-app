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
 * 2n): `AFTER_CALL_WORDS` (src/lib/home/after-call-words.ts, the area "after-call") and, for the one link the
 * phone apps must not get, `AFTER_CALL_WEB_WORDS` (./after-call-web-words.ts). The functions that fill them are in
 * ./after-call.ts. `RESULTS_WORDS` below is the same in English, in the form the code had before.
 */
import type { Payment } from "@/db/schema";
import type { Interval } from "@/lib/attendance/calc";
import type { Part } from "@/lib/booking/book-words";
import { formatDuration } from "@/lib/format";
import { AFTER_CALL_WORDS } from "@/lib/home/after-call-words";
import { APP_NAME } from "@/lib/home/app-name";
import { formatMoney } from "@/lib/payments/access";
import { feeParts, percentText } from "@/lib/payments/fee-parts";
import { feeTermsOnCard, homeCardCountryName } from "@/lib/payments/pay-way";
import { STAND_IN_WORDS, standInReferenceOf } from "@/lib/safety/stand-in-words";
import { AFTER_CALL_WEB_WORDS } from "./after-call-web-words";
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
import { END_WORDS } from "./end-words";

export { callNowRuns } from "./after-call";

const fromSeconds = (seconds: number) => new Date(seconds * 1000).toISOString();

/**
 * In English, in the form the code had before plans/171, piece 2n: a text, or a function that fills one. What
 * the call's two people read is taken from the words objects, for the screens that are not moved yet and for the
 * check scripts; a moved screen reads `words(language, "after-call")`. What only a host reads of her pay, and the
 * founder's own view of the record, are written here itself.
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
  // plans/171, part 3: a host's screen, moved later.
  /** For the host, on a member call of a month that was charged in the host's own name (plans/78, part 5). */
  partOfOwnMonth: "Part of the member's month. That month is one earning, with one fee: see \"A member's month\" under \"My earnings\".",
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
  tipLink: AFTER_CALL_WEB_WORDS.tipLink,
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
  nextBooked: (name: string) => nextBookedCut(ENGLISH_AFTER_CALL, name).before,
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
  timeTogether: AFTER_CALL_WORDS.timeTogether,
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

/** What was paid in the end for one payment: what was charged, less what was given back. */
export const paidCents = (payment: Pick<Payment, "chargedCents" | "refundedCents">) => (payment.chargedCents ?? 0) - payment.refundedCents;

/** A member call of a month that was charged in the host's name (plans/78, part 5): it has no fee and no share of its own. */
const isPartOfOwnMonth = (payment: Pick<Payment, "kind" | "chargedCents" | "originalFeeCents" | "originalHostShareCents">) =>
  payment.kind === "member_call" && (payment.chargedCents ?? 0) > 0 && payment.originalFeeCents === 0 && payment.originalHostShareCents === 0;

type MoneyPayment = Pick<
  Payment,
  "kind" | "status" | "needsReview" | "disputeOpen" | "flaggedAfterCharge" | "unpaidAt" | "bookedCents" | "chargedCents" | "refundedCents" | "originalFeeCents" | "originalHostShareCents"
>;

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
 */
export function moneyLine(input: {
  role: "host" | "customer";
  payments: Array<{ payment: MoneyPayment; /** Her share as it stands now (`currentSplit`). Only read for the host. */ hostShareCents: number; monthFrozen: boolean; toCard?: boolean }>;
}): { words: string; open: boolean; /** Not drawn: the line would only tell a customer what the call cost them (the founder, 21 December 2026: "let's not remind them the painful thing of paying"). The amount is under "Details". */ quiet?: boolean } | null {
  const { role } = input;
  const all = input.payments.map((one) => one.payment);
  if (all.length === 0) return null;
  const waiting = (payment: MoneyPayment) => payment.status === "held" || payment.status === "awaiting_payment";
  if (all.some((payment) => payment.disputeOpen) || input.payments.some((one) => one.monthFrozen)) return { words: "Payment disputed", open: true };
  if (all.some((payment) => payment.needsReview && waiting(payment))) return { words: "Under review", open: true };
  const open = all.some((payment) => payment.flaggedAfterCharge);
  const unpaid = all.filter((payment) => payment.status === "awaiting_payment" && payment.unpaidAt !== null);
  if (unpaid.length > 0) {
    return { words: role === "customer" ? `You owe ${formatMoney(unpaid.reduce((sum, payment) => sum + payment.bookedCents, 0))}` : "Not paid yet", open };
  }
  const pending = all.some(waiting);
  const charged = all.filter((payment) => payment.status === "charged");
  const more = pending ? " · More pending" : "";
  const givenBack = charged.some((payment) => payment.refundedCents > 0);

  if (role === "customer") {
    const card = charged.filter((payment) => payment.kind !== "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    const membership = charged.filter((payment) => payment.kind === "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    if (card > 0) return { words: `You paid ${formatMoney(card)}${membership > 0 ? ` · ${formatMoney(membership)} from your membership` : ""}${more}`, open, quiet: true };
    if (membership > 0) return { words: `Used from your membership: ${formatMoney(membership)}${more}`, open, quiet: true };
    if (pending) return { words: "Payment pending", open, quiet: true };
    // (Money of a membership that is over goes back to the card: that is a refund, not time returned.)
    if (all.every((payment) => payment.kind === "member_call") && !input.payments.some((one) => one.toCard)) return { words: givenBack ? "Membership time returned" : "No membership time used", open };
    return { words: givenBack ? "Refunded" : "Nothing was charged", open };
  }

  const ownMonth = charged.some(isPartOfOwnMonth);
  const share = input.payments.filter((one) => one.payment.status === "charged" && !isPartOfOwnMonth(one.payment)).reduce((sum, one) => sum + one.hostShareCents, 0);
  if (share > 0) return { words: `You earned ${formatMoney(share)}${ownMonth ? " · Part of the member's month" : ""}${more}`, open };
  if (ownMonth) return { words: `Part of the member's month${more}`, open };
  if (pending) return { words: "Payment pending", open };
  // Something was paid and is still paid, and none of it is hers: the fee was as much as the payment.
  if (charged.some((payment) => paidCents(payment) > 0)) return { words: "No earnings after fees", open };
  return { words: givenBack ? "Refunded" : "Nothing was charged", open };
}

/** Where time given back after a member's call went: into the membership again, or (as money) to the member's card. */
function givenBackWhere(toCard: ToCard[], refundId: string, whose: string): string {
  const line = toCard.find((entry) => entry.sourceKey === `giveback:${refundId}`);
  if (!line) return "returned to the membership as time";
  return line.status === "done" ? paidBackHow(line, whose) : `being paid back to ${whose} card`;
}

/** One amount a month owes back to the member's card, as the call's page needs it. */
type ToCard = { sourceKey: string; amountCents: number; status: string; byHand?: string | null };

/**
 * How a finished pay-back ended: to the card, or, when it could not go there, closed by the founder
 * (plans/127-paid-by-hand.md): paid another way, or not owed after all. `whose` is "your" or "the member's".
 */
function paidBackHow(line: Pick<ToCard, "byHand">, whose: string): string {
  if (line.byHand === "paid") return `paid back to ${whose === "your" ? "you" : "the member"} another way, because it could not go to ${whose} card`;
  if (line.byHand === "not_owed") return "closed with nothing paid, because it is not owed any more";
  return `paid back to ${whose} card`;
}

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
  /** While the money is still to be taken: what the record gives now, and (in `after`) when it is taken. */
  toBe: { label: string; amount: string; after: Part[] } | null;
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

/**
 * What was paid and why, for one payment: the call's own, or the one for more time added during
 * the call. The customer sees the charge; the host also sees the split and her payout.
 */
/** Whether this payment's receipt already says the time together (then the record under it does not say it again). */
export const receiptSaysTogether = (payment: { status: string; frozenHostSeconds: number | null; frozenTogetherSeconds: number | null }): boolean =>
  payment.status === "charged" && payment.frozenHostSeconds !== null && payment.frozenTogetherSeconds !== null;

export function receiptWords(input: ReceiptInput): ReceiptWords {
  const { payment, role, split } = input;
  const paid = paidCents(payment);
  const frozenHost = payment.frozenHostSeconds;
  const frozenTogether = payment.frozenTogetherSeconds;
  const extra = input.addedMinutes !== null;
  // A call now that is paid for afterwards (plans/85-call-now-pay-after.md): its time comes in parts, each with a
  // payment of its own. None of them is "extra time" anyone asked for, and none waits for anyone to confirm and pay.
  const part = payment.payAfter;
  const what = part ? "this part of the call" : extra ? "this extra time" : "this call";
  // Paid from a membership: money set aside in the member's month, never a hold or a charge on a card.
  const fromMembership = payment.kind === "member_call";
  // What was set aside and not used came back: as membership time, or (once the member could no longer book from that month) to their card.
  const cameBack = payment.status === "held" ? 0 : payment.bookedCents - (payment.chargedCents ?? 0);
  const returned = input.toCard.find((line) => line.sourceKey.startsWith("callreturn:"));
  const whose = role === "customer" ? "your" : "the member's";
  // Said as what happened then: time that went back into the membership may since have been booked again, or paid back at the month's end.
  // The money waits because the customer reported that someone else took the call (plans/62-stand-in-hosts.md, part 1,
  // decision 10): each of the two is told so in their own words, and the host never who reported or why.
  const standIn = standInReferenceOf(payment.reviewReason);
  const whereBack = returned ? (returned.status === "done" ? `was ${paidBackHow(returned, whose)}` : `is being paid back to ${whose} card`) : "was returned to the membership as time";
  const headline = fromMembership
    ? payment.status === "held"
      ? payment.needsReview
        ? `${formatMoney(payment.bookedCents)} of membership time is set aside. ${standIn !== null ? STAND_IN_WORDS.waiting(role, standIn) : "This call's record needs review, so nothing is used until the review is decided."}`
        : `${formatMoney(payment.bookedCents)} of membership time is set aside for ${extra ? "this extra time" : "this call"}. What is used is worked out after the call.`
      : payment.status === "closed_uncharged"
        ? `Nothing was used from the membership for ${what}. The ${formatMoney(payment.bookedCents)} set aside ${whereBack}.`
        : payment.loweredBy && payment.recordCents !== null
          ? `Used ${formatMoney(payment.chargedCents ?? 0)} of ${formatMoney(payment.recordCents)} from the membership, lowered by ${payment.loweredBy === "admin" ? APP_NAME : "the host"}.`
          : `Used ${formatMoney(payment.chargedCents ?? 0)} of the ${formatMoney(payment.bookedCents)} set aside from the membership.`
    : payment.status === "awaiting_payment"
      ? part
        ? payment.needsReview && standIn !== null
          ? STAND_IN_WORDS.waiting(role, standIn)
          : payment.unpaidAt
          ? input.role === "customer"
            ? `You owe ${formatMoney(payment.bookedCents)} for this part of the call: the card payment did not go through. You can pay it on the call's page.`
            : `The customer's payment of ${formatMoney(payment.bookedCents)} for this part of the call did not go through. You are paid for it when they pay.`
          : input.role === "customer"
            ? "Not charged yet. Your card is charged for the time you were both in this part of the call."
            : "Not charged yet. The customer's card is charged for the time you were both in this part of the call."
        : extra
        ? input.role === "customer"
          ? "Your card is being checked."
          : "The customer's card is being checked."
        : input.role === "customer"
          ? "Waiting for you to confirm your card."
          : "Waiting for the customer to confirm their card."
      : payment.status === "held"
        ? payment.needsReview
          ? `${formatMoney(payment.bookedCents)} is held. ${standIn !== null ? STAND_IN_WORDS.waiting(role, standIn) : "This call's record needs review, so nothing is charged until the review is decided."}`
          : `${formatMoney(payment.bookedCents)} is held on ${input.role === "customer" ? "your" : "the customer's"} card. The charge is worked out after the call.`
        : payment.status === "closed_uncharged"
          ? `Nothing was charged for ${what}.`
          : payment.loweredBy && payment.recordCents !== null
            ? // Never mistaken for what the call's record gave: it says who lowered it.
              `Charged ${formatMoney(payment.chargedCents ?? 0)} of ${formatMoney(payment.recordCents)}, lowered by ${payment.loweredBy === "admin" ? APP_NAME : "the host"}.`
            : `Charged ${formatMoney(payment.chargedCents ?? 0)} of the ${formatMoney(payment.bookedCents)} ${extra || part ? "held" : "booked"}.`;
  const waiting = payment.status === "held" && !payment.needsReview && !input.monthFrozen ? input.waiting : null;

  const rows: ReceiptWords["rows"] = [];
  const row = (label: string, ...value: Part[]) => rows.push({ label, value });
  if (payment.status === "charged") {
    row("Price", `${formatMoney(payment.pricePer15Cents)} per 15 minutes`);
    // "Why this amount" is said to the two people only when the charge is not the ordinary one by the time in the
    // call: a late cancelling, a review, a call the customer ended. For an ordinary call the line told them nothing
    // (the founder, 21 December 2026: "I don't think that we need" it). The founder's own view always has it.
    const byTime = payment.chargeReason !== "late_cancel" && payment.chargeReason !== "admin" && payment.chargeReason !== "customer_ended";
    if (!byTime || role === "admin")
      row(
        "Why this amount",
        payment.chargeReason === "late_cancel"
          ? fromMembership
            ? "Cancelled after the free period: all the time booked"
            : "Cancelled after the free period: the booked price"
          : payment.chargeReason === "admin"
            ? "Decided after a review"
            : payment.chargeReason === "customer_ended"
              ? `${END_WORDS.whyWhole(role)}${extra ? ", for these extra minutes" : ""}`
              : `${input.billing === "together" ? "The time both people were in the call" : "The time the host was in the call"}${part ? ", during this part of the call" : extra ? ", during these extra minutes" : ""}`,
      );
    if (frozenHost !== null && frozenTogether !== null) {
      row("Time together", formatDuration(frozenTogether));
      // (Only when she did wait: "0:00" tells nobody anything. The founder, 21 December 2026.)
      if (frozenHost > frozenTogether || role === "admin") row("Time the host waited", formatDuration(Math.max(0, frozenHost - frozenTogether)));
    }
    if (fromMembership && cameBack > 0) row("Not used", `${formatMoney(cameBack)}: it ${whereBack}`);
    if (payment.refundedCents > 0) row(fromMembership ? "Given back afterwards" : "Refunded", formatMoney(payment.refundedCents));
    // ("Paid by the customer" read like a ledger to the two people: the founder, 21 December 2026. And not "You paid": the founder, the same day.)
    row(fromMembership ? "Paid from the membership" : role === "admin" ? "Paid by the customer" : "Total", formatMoney(paid));
    // The fee in its two parts (plans/78, part 1), the host's share and whether it has been paid out: the host's (and the founder's) to see, never the customer's.
    // A member call of a month that was charged in the host's name (plans/78, part 5): the month is ONE earning, and
    // its fee was taken once, on the month. This call has no fee, no share and no payout of its own, so none is shown.
    // (Asked of what was used, not of what is left of it: a call whose time was all given back afterwards still says so.)
    const partOfOwnMonth = isPartOfOwnMonth(payment);
    if (role !== "customer" && partOfOwnMonth) {
      row(role === "host" ? "My share" : "Host's share", RESULTS_WORDS.partOfOwnMonth);
    } else if (role !== "customer") {
      const parts = feeParts({ paidCents: paid, feeCents: split.feeCents, percentBps: payment.feePercentBps });
      // Each figure with what part of the payment it is. Nothing was paid after a full refund, and then there is no percentage to say.
      const withPercent = (cents: number, after = "") => `${formatMoney(cents)}${paid > 0 ? ` (${percentText(cents, paid)}${after})` : ""}`;
      // A card that is not from home costs more: said in the label, with the payment's own rate and its own home (plans/78, piece 2a).
      const onCard = feeTermsOnCard(payment);
      const dearer = paid > 0 && onCard.foreignCard && onCard.terms.foreignCardBps > 0;
      row(
        // The founder, 21 December 2026: each row says what the fee is for, as the "Become a host" page does.
        `Stripe's payment processing fee${dearer ?` (includes ${onCard.terms.foreignCardBps / 100}% for a card from ${onCard.nearCard ? "the European Economic Area" : `outside ${payment.sellerCountry === null ? "the US" : homeCardCountryName(payment)}`})` : ""}`,
        withPercent(parts.stripeCents, " of the payment"),
      );
      row(`${APP_NAME}'s fee for hosting`, withPercent(parts.connectCents));
      row("The fee in total", withPercent(split.feeCents));
      row(role === "host" ? "My share" : "Host's share", withPercent(split.hostShareCents));
      row(
        "Payout",
        ...(input.monthFrozen && payment.transferStatus !== "sent"
          ? ["Held back while the month's payment is disputed"]
          : payment.transferStatus === "sent"
            ? [`Sent ${formatMoney(payment.transferCents ?? 0)}${payment.payoutFeeCents ? ` after a ${formatMoney(payment.payoutFeeCents)} collection charge` : ""}`]
            : payment.transferStatus === "not_owed"
              ? ["Nothing to pay out"]
              : input.awaitsAnswer
                ? // (A date alone said she could collect then, which is not so while a request waits: Astra, 24 December 2026.)
                  // (And not "you can collect once you have answered": the wait of a call with a request may still run then.)
                  [`Not collected yet. It waits for ${role === "host" ? "your" : "the host's"} answer to the refund request.`]
                : payment.transferDueAt
                ? ["Not collected yet. Ready to collect from ", { time: payment.transferDueAt.toISOString() }]
                : ["Not scheduled yet"]),
      );
    }
  }

  return {
    title: part
      ? // The parts of the call, in order. Without their minutes (plans/152, part 3): a first part is 15 or 75 of them,
        // and a call that ended inside a part was not that long. What was charged, and for how long, stands below.
        `Payment for the ${extra ? "next" : "first"} part of the call`
      : extra ? `Payment for ${input.addedMinutes} more minutes${input.memberCall ? (fromMembership ? ", from the membership" : ", by card") : ""}` : fromMembership ? "Paid from the membership" : "Payment",
    headline,
    toBe:
      waiting && waiting.cents !== null
        ? {
            label: fromMembership ? "To be used from the membership" : "To be charged",
            amount: waiting.cents === 0 ? "nothing" : formatMoney(waiting.cents),
            after: waiting.decided
              ? [". The answer to the refund request is being applied."]
              : waiting.takeAt
                ? [
                    waiting.askedFor ? ", at the latest on " : ", on ",
                    { time: waiting.takeAt.toISOString() },
                    waiting.askedFor
                      ? ", or sooner when the host answers the refund request (the amount can then be lower)."
                      : fromMembership
                        ? ". Nothing is used before then, and what is not used comes back."
                        : ". Nothing is taken from the card before then.",
                  ]
                : ["."],
          }
        : null,
    amountLater: waiting && waiting.cents === null ? "The amount is shown here a few minutes after the call, once its record is final." : null,
    closedNote: payment.status === "closed_uncharged" && payment.reviewReason ? payment.reviewReason : null,
    rows,
    warnings: [
      ...(payment.flaggedAfterCharge ? ["The call's record changed after it was charged. The charge was not changed; it has been flagged for a check."] : []),
      ...(payment.disputeOpen ? ["The customer's bank is disputing this charge."] : []),
      ...(input.monthFrozen
        ? ["The membership payment of this month is frozen because of a dispute at the member's bank. While it is frozen, nothing of that month moves: nothing is used, given back, paid back or collected."]
        : []),
    ],
    refunds: input.refunds.map((refund) => ({
      id: refund.id,
      words: fromMembership
        ? `${formatMoney(refund.amountCents)} given back by ${refund.decidedAs === "admin" ? APP_NAME : "the host"}: ${givenBackWhere(input.toCard, refund.id, whose)}`
        : `Refund of ${formatMoney(refund.amountCents)} by ${refund.decidedAs === "admin" ? APP_NAME : "the host"}: ${refund.status === "done" ? "sent" : refund.status === "failed" ? "did not go through" : "in progress"}`,
    })),
  };
}
