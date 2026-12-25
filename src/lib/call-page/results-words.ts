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
 */
import type { Payment } from "@/db/schema";
import type { Interval } from "@/lib/attendance/calc";
import type { Part } from "@/lib/booking/book-words";
import { EMAILS } from "@/lib/follows/rules";
import { formatDuration } from "@/lib/format";
import { formatMoney } from "@/lib/payments/access";
import { feeParts, percentText } from "@/lib/payments/fee-parts";
import { feeTermsOnCard, homeCardCountryName } from "@/lib/payments/pay-way";
import { RATING } from "@/lib/ratings/rules";
import { STAND_IN_WORDS, standInReferenceOf } from "@/lib/safety/stand-in-words";
import { END_WORDS } from "./end-words";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { RECEIPT_WORDS, type ReceiptSentences } from "@/lib/home/receipt-words";
import { saidAgain } from "@/lib/home/said-again";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

const fromSeconds = (seconds: number) => new Date(seconds * 1000).toISOString();
/**
 * The length of a call in its "Booked" line, without seconds where it has none (the founder, 16 December 2026):
 * "30 minutes". A call now that is paid for afterwards ends on any second, and keeps "21:13".
 */
const lengthWords = (seconds: number) => (seconds % 60 === 0 ? `${seconds / 60} ${seconds === 60 ? "minute" : "minutes"}` : formatDuration(seconds));

/** In place of the end and the length of a call now that is still running. */
const NO_LENGTH = "No fixed length";

/**
 * A call now that is paid for afterwards and still runs: its end is only where its present part ends (15 or 75
 * minutes in, then hour by hour: plans/152, part 3), so no end and no length is said of it yet.
 */
export function callNowRuns(call: { endsAt: Date; payAfter?: boolean; cancelledAt?: Date | null; safetyEndedAt?: Date | null }, now: Date): boolean {
  return Boolean(call.payAfter) && !call.cancelledAt && !call.safetyEndedAt && call.endsAt.getTime() > now.getTime();
}

export const RESULTS_WORDS = {
  noLength: NO_LENGTH,
  /** The browser tab, and the title an app from before plans/153 shows. The page's own heading is "Call with Sam Rivera". */
  title: "Call summary",
  /** The button that holds "Report" and "Block" (plans/153-after-a-call-less-to-read.md): three dots, read out as this. */
  more: "More",
  /** Under the one line about the money: opens the payments, the record and when each of them was connected. */
  details: "Details",
  /** For the customer of a call that was paid for afterwards, while a part of it is owed: the way to the call's page, where it is paid (plans/85, decision 8). */
  payOwed: "Pay what I owe for this call",
  /** For the host, on a member call of a month that was charged in the host's own name (plans/78, part 5). */
  partOfOwnMonth: "Part of the member's month. That month is one earning, with one fee: see \"A member's month\" under \"My earnings\".",
  /** After the two names: the booked times and the booked length, and what of it was added during the call. */
  booked: (call: { startsAt: Date; endsAt: Date; payAfter?: boolean; cancelledAt?: Date | null; safetyEndedAt?: Date | null }, addedMinutes: number, now?: Date): Part[] =>
    now && callNowRuns(call, now)
      ? ["A call now, started ", { time: call.startsAt.toISOString() }, `. ${NO_LENGTH}.`]
      : RESULTS_WORDS.bookedOver(call, addedMinutes),
  bookedOver: (call: { startsAt: Date; endsAt: Date; payAfter?: boolean }, addedMinutes: number): Part[] => [
    // A call now that is paid for afterwards was never booked for a length: its time grew by itself (plans/85).
    call.payAfter ? "A call now, from " : "Booked ",
    { time: call.startsAt.toISOString() },
    " to ",
    { time: call.endsAt.toISOString() },
    ` (${lengthWords(Math.round((call.endsAt.getTime() - call.startsAt.getTime()) / 1000))}).`,
    ...(addedMinutes > 0 && !call.payAfter ? [` That includes ${addedMinutes} minutes added during the call.`] : []),
  ],

  /** The rating. */
  rated: (name: string, stars: number) => `You gave ${name} ${stars} ${stars === 1 ? "star" : "stars"}.`,
  rateTitle: (name: string) => `How was your call with ${name}?`,
  rateHint: (name: string) => `${name} never sees what you gave, and you never see what they gave. You have ${RATING.windowDays} days from the call.`,
  stars: (stars: number) => `${stars} ${stars === 1 ? "star" : "stars"}`,
  rateSend: "Send rating",
  /**
   * In the tip box's place, for a customer who has not rated (plans/157-next-call-first.md): it opens the box.
   * "Thank-you", not "tip", as the box itself says (the founder, 23 December 2026).
   */
  tipLink: "Send a thank-you",
  /** `inApp`: the phone app has no refresh button, so it names what its screens have: pulling the page down (plans/61-walk-findings.md). */
  /**
   * Why the stars are not there (plans/125-stars-at-once.md). "running": the call is not over. "record": over, and
   * so far the two were not in it together for long enough. (For the second or two in which the stars only wait
   * for the video service to say that both have left, nothing is said: the stars simply appear. The founder,
   * 14 December 2026, on the sentence that stood there: "a stupid saying".)
   */
  rateNotYet: (why: "running" | "record") =>
    why === "running"
      ? "You can rate this call as soon as it is over."
      : "This call can be rated if the two of you were in it together for at least 2 minutes. That is known for certain a few minutes after its booked end.",
  /** The phone app asks once more before it sends a rating, because a rating is final. */
  rateSure: (name: string, stars: number) => `Give ${name} ${stars} ${stars === 1 ? "star" : "stars"}?`,
  rateNo: "Not yet",
  /** A call whose time to rate has passed, and one that cannot be rated: said in the app, so that the promise to rate does not just disappear (plans/61-walk-findings.md). */
  rateTooLate: "The time to rate this call is over.",
  rateNever: "This call cannot be rated: the two of you were not in it together for long enough, or its record is not clear.",
  rateSaved: "Thank you. Your rating was saved. The other person never sees what you gave.",
  rateNotSaved: "Something went wrong. Your rating was not saved. Please try again.",

  /** The follow box, for the customer of the call. */
  // (One short line, and no paragraph before the follow that comes by itself: the founder, 21 December 2026, on the
  // picture of that paragraph: "a lot of reading and unnecessary". What a host sees of her followers is in the Privacy Policy.)
  following: (name: string) => `You follow ${name}.`,
  emailWhenOnline: (name: string) => `Email me when ${name} is available now`,
  emailWhenOnlineSmall: `No more than one every ${EMAILS.perHostHours} hours. You can choose hours later.`,
  /** The Follow button's own words, for the phone app (the website's button is one piece for every page that has it). */
  followingNow: "Following",
  unfollow: "Unfollow",
  follow: "Follow",

  /** A call ended with "End call now": who ended it and when, and then the rule its charge follows (`END_WORDS.money`). */
  endedNow: (endedBy: string, at: Date, money: string | null): Part[] => [`${endedBy} ended this call on `, { time: at.toISOString() }, `, with "End call now".${money ? ` ${money}` : ""}`],
  /** A call ended with the earlier button: its charge was the founder's to decide. */
  endedOld: (at: Date): Part[] => ['This call was ended with "End call and report" on ', { time: at.toISOString() }, ". Time after that is not counted, and the charge is decided by a person."],
  bookAgain: (hostName: string) => `Book another call with ${hostName}`,
  /**
   * "Next call with Maya Chen" (plans/157-next-call-first.md): the screen a customer sees first after a call, with
   * her calendar alone. The title is the founder's (21 December 2026), and so is a small grey "Skip".
   */
  nextTitle: (hostName: string) => `Next call with ${hostName}`,
  nextTab: "Next call",
  /** Over the stars, for a customer who already has a call booked with her; the day and time follow, as a link to that call. */
  nextBooked: (name: string) => `My next call with ${name} is on`,
  nextSkip: "Skip",
  /** Said on the call's page once a request made on that screen has reached her. */
  nextSent: (hostName: string) => `Your request was sent to ${hostName}.`,
  cancelled: (call: { cancelledAt: Date; cancelledBy: string | null; cancelledLate: boolean }): Part[] => [
    `This call was cancelled by ${call.cancelledBy === "admin" ? APP_NAME : `the ${call.cancelledBy}`} on `,
    { time: call.cancelledAt.toISOString() },
    call.cancelledLate ? ", after the free cancelling period." : ".",
  ],
  free: "This was a free call. Nothing is charged.",

  /** Where the call's record stands. */
  record: (result: { status: "complete" | "in_progress" | "needs_review"; stillConnected: boolean }, inApp = false): { label: string; note: string } =>
    result.status === "complete"
      ? { label: "Complete", note: "The call is over and the record is consistent." }
      : result.status === "in_progress"
        ? {
            label: "Not final yet",
            note: result.stillConnected
              ? `Someone is still connected. Totals appear once they disconnect. ${inApp ? "Pull this page down to update." : "Refresh this page to update."}`
              : `The call is still running or has only just ended. ${inApp ? "Pull this page down to update." : "Refresh this page to update."}`,
          }
        : { label: "Needs review", note: "The record is incomplete or contradicts itself, so no totals are shown." },
  /**
   * What the two people on a call see of its record under "Details" (the founder, 21 December 2026: "imagine
   * yourself from the user's perspective"): nothing while it is complete, but the time together where no receipt
   * already says it. Each one's own time and when each was connected are the founder's to read, on the website.
   * A record that is not final, or needs review, still says so.
   */
  recordForTwo: (result: { status: "complete" | "in_progress" | "needs_review"; stillConnected: boolean; totals?: { togetherSeconds: number } | null }, onReceipt: boolean, inApp = false): { label: string | null; note: string | null; together: string | null } => {
    const status = RESULTS_WORDS.record(result, inApp);
    const complete = result.status === "complete";
    return { label: complete ? null : status.label, note: complete ? null : status.note, together: onReceipt || !result.totals ? null : formatDuration(result.totals.togetherSeconds) };
  },
  byHand: `A person at ${APP_NAME} looks at records like this one by hand.`,
  hostTime: "Host time",
  customerTime: "Customer time",
  timeTogether: "Time together",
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
 * area "booking") and "$20.00 per 15 minutes" (the area "host-card"). `receiptSaid` in ./receipt-said.ts reads
 * them for a language; this file reads nothing.
 */
export type ReceiptSaid = { receipt: ReceiptSentences; title: string; price: string; per15: string; language: Language };

/** The same in English: for the founder's own view, a receipt of member time, the refund box, logs and checks. */
export const ENGLISH_RECEIPT: ReceiptSaid = { receipt: RECEIPT_WORDS, title: CALL_WORDS.headPayment, price: BOOKING_WORDS.priceLabel, per15: HOST_CARD_WORDS.pricePer15, language: ENGLISH };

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
 *
 * `given`: the line's sentences in the reader's language (plans/171, piece 2o); English when none is handed. A
 * line that names member time, or a host's earnings, is still built here in English, whole (parts 4 and 3 of that
 * plan), and so is every line of a call with member time in it, so that no line mixes two languages.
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
  // plans/171, part 4: member time, moved later.
  const said = all.some((payment) => payment.kind === "member_call") ? ENGLISH_RECEIPT : given;
  const W = said.receipt.line;
  const waiting = (payment: MoneyPayment) => payment.status === "held" || payment.status === "awaiting_payment";
  if (all.some((payment) => payment.disputeOpen) || input.payments.some((one) => one.monthFrozen)) return { words: W.disputed, open: true };
  if (all.some((payment) => payment.needsReview && waiting(payment))) return { words: W.underReview, open: true };
  const open = all.some((payment) => payment.flaggedAfterCharge);
  const unpaid = all.filter((payment) => payment.status === "awaiting_payment" && payment.unpaidAt !== null);
  if (unpaid.length > 0) {
    return { words: role === "customer" ? say(W.youOwe, { amount: formatMoney(unpaid.reduce((sum, payment) => sum + payment.bookedCents, 0)) }, said.language) : W.notPaidYet, open };
  }
  const pending = all.some(waiting);
  const charged = all.filter((payment) => payment.status === "charged");
  const more = pending ? " · More pending" : "";
  const givenBack = charged.some((payment) => payment.refundedCents > 0);

  if (role === "customer") {
    const card = charged.filter((payment) => payment.kind !== "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    const membership = charged.filter((payment) => payment.kind === "member_call").reduce((sum, payment) => sum + paidCents(payment), 0);
    // (What a customer paid is worked out and never drawn, `quiet`: nobody reads these two, so they are no sentences of the area.)
    if (card > 0) return { words: `You paid ${formatMoney(card)}${membership > 0 ? ` · ${formatMoney(membership)} from your membership` : ""}${more}`, open, quiet: true };
    if (membership > 0) return { words: `Used from your membership: ${formatMoney(membership)}${more}`, open, quiet: true };
    if (pending) return { words: W.pending, open, quiet: true };
    // (Money of a membership that is over goes back to the card: that is a refund, not time returned.)
    // plans/171, part 4: member time, moved later.
    if (all.every((payment) => payment.kind === "member_call") && !input.payments.some((one) => one.toCard)) return { words: givenBack ? "Membership time returned" : "No membership time used", open };
    return { words: givenBack ? W.refunded : W.nothingCharged, open };
  }

  const ownMonth = charged.some(isPartOfOwnMonth);
  const share = input.payments.filter((one) => one.payment.status === "charged" && !isPartOfOwnMonth(one.payment)).reduce((sum, one) => sum + one.hostShareCents, 0);
  // plans/171, part 3: a host's screen, moved later. (What she earned, with what follows it in the same line.)
  if (share > 0) return { words: `You earned ${formatMoney(share)}${ownMonth ? " · Part of the member's month" : ""}${more}`, open };
  // plans/171, part 4: member time, moved later.
  if (ownMonth) return { words: `Part of the member's month${more}`, open };
  if (pending) return { words: W.pending, open };
  // Something was paid and is still paid, and none of it is hers: the fee was as much as the payment.
  // plans/171, part 3: a host's screen, moved later.
  if (charged.some((payment) => paidCents(payment) > 0)) return { words: "No earnings after fees", open };
  return { words: givenBack ? W.refunded : W.nothingCharged, open };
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

/**
 * What was paid and why, for one payment: the call's own, or the one for more time added during
 * the call. The customer sees the charge; the host also sees the split and her payout.
 */
/** Whether this payment's receipt already says the time together (then the record under it does not say it again). */
export const receiptSaysTogether = (payment: { status: string; frozenHostSeconds: number | null; frozenTogetherSeconds: number | null }): boolean =>
  payment.status === "charged" && payment.frozenHostSeconds !== null && payment.frozenTogetherSeconds !== null;

/**
 * `given`: the receipt's sentences in the reader's language (plans/171, piece 2o); English when none is handed.
 * Still English whatever is handed, each said whole so that no receipt mixes two languages: every receipt of a
 * call booked with a membership and every payment from one (part 4 of that plan), and the founder's own view.
 * Inside a card payment's receipt, what only a host reads (the fee, her share, her payout) is English until part 3.
 */
export function receiptWords(input: ReceiptInput, given: ReceiptSaid = ENGLISH_RECEIPT): ReceiptWords {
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
  // plans/171, part 4: member time, moved later. (And the founder's pages stay English.)
  const said = fromMembership || input.memberCall || role === "admin" ? ENGLISH_RECEIPT : given;
  const W = said.receipt;
  const { language } = said;
  /** The reader is the customer: "your card". Everyone else reads "the customer's card". */
  const you = role === "customer";
  const booked = formatMoney(payment.bookedCents);
  const chargedSoFar = formatMoney(payment.chargedCents ?? 0);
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
    ? // plans/171, part 4: member time, moved later.
      payment.status === "held"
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
          ? // plans/171, part 4: what is said of a report, moved later.
            STAND_IN_WORDS.waiting(role, standIn)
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
            ? // plans/171, part 4: what is said of a report, moved later.
              `${booked} is held. ${STAND_IN_WORDS.waiting(role, standIn)}`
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
              ? say(W.loweredByApp, { charged: chargedSoFar, record: formatMoney(payment.recordCents), app: APP_NAME }, language)
              : say(W.loweredByHost, { charged: chargedSoFar, record: formatMoney(payment.recordCents) }, language)
            : say(extra || part ? W.chargedOfHeld : W.chargedOfBooked, { charged: chargedSoFar, booked }, language);
  const waiting = payment.status === "held" && !payment.needsReview && !input.monthFrozen ? input.waiting : null;

  const rows: ReceiptWords["rows"] = [];
  const row = (label: string, ...value: Part[]) => rows.push({ label, value });
  if (payment.status === "charged") {
    // ("Price" and "$20.00 per 15 minutes" stand in the areas "booking" and "host-card": read from there.)
    row(said.price, say(said.per15, { price: formatMoney(payment.pricePer15Cents) }, language));
    // "Why this amount" is said to the two people only when the charge is not the ordinary one by the time in the
    // call: a late cancelling, a review, a call the customer ended. For an ordinary call the line told them nothing
    // (the founder, 21 December 2026: "I don't think that we need" it). The founder's own view always has it.
    const byTime = payment.chargeReason !== "late_cancel" && payment.chargeReason !== "admin" && payment.chargeReason !== "customer_ended";
    if (!byTime || role === "admin")
      row(
        W.why,
        payment.chargeReason === "late_cancel"
          ? fromMembership
            ? // plans/171, part 4: member time, moved later.
              "Cancelled after the free period: all the time booked"
            : W.whyLateCancel
          : payment.chargeReason === "admin"
            ? W.whyReview
            : payment.chargeReason === "customer_ended"
              ? // plans/171, part 2: `END_WORDS` is moved by piece 2n ("End call now"); read as it is until then.
                `${END_WORDS.whyWhole(role)}${extra ? ", for these extra minutes" : ""}`
              : // (Only the founder's own view reaches this one: English.)
                `${input.billing === "together" ? "The time both people were in the call" : "The time the host was in the call"}${part ? ", during this part of the call" : extra ? ", during these extra minutes" : ""}`,
      );
    if (frozenHost !== null && frozenTogether !== null) {
      row(W.timeTogether, formatDuration(frozenTogether));
      // (Only when she did wait: "0:00" tells nobody anything. The founder, 21 December 2026.)
      if (frozenHost > frozenTogether || role === "admin") row(W.hostWaited, formatDuration(Math.max(0, frozenHost - frozenTogether)));
    }
    // plans/171, part 4: member time, moved later (this row, and the member's labels of the next two).
    if (fromMembership && cameBack > 0) row("Not used", `${formatMoney(cameBack)}: it ${whereBack}`);
    if (payment.refundedCents > 0) row(fromMembership ? "Given back afterwards" : W.refundedLabel, formatMoney(payment.refundedCents));
    // ("Paid by the customer" read like a ledger to the two people: the founder, 21 December 2026. And not "You paid": the founder, the same day.)
    // ("Paid by the customer" is the founder's own view: English.)
    row(fromMembership ? "Paid from the membership" : role === "admin" ? "Paid by the customer" : W.total, formatMoney(paid));
    // The fee in its two parts (plans/78, part 1), the host's share and whether it has been paid out: the host's (and the founder's) to see, never the customer's.
    // A member call of a month that was charged in the host's name (plans/78, part 5): the month is ONE earning, and
    // its fee was taken once, on the month. This call has no fee, no share and no payout of its own, so none is shown.
    // (Asked of what was used, not of what is left of it: a call whose time was all given back afterwards still says so.)
    // plans/171, part 3: a host's screen, moved later. (Every row from here on: the fee, her share, her payout.)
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

  // What will be taken, as one sentence. With member time it is still built in English, as it was (part 4).
  const toBe = (taking: NonNullable<typeof waiting> & { cents: number }): Part[] => {
    const nothing = taking.cents === 0;
    const amount = formatMoney(taking.cents);
    if (fromMembership) {
      // plans/171, part 4: member time, moved later.
      const after: Part[] = taking.decided
        ? [". The answer to the refund request is being applied."]
        : taking.takeAt
          ? [taking.askedFor ? ", at the latest on " : ", on ", { time: taking.takeAt.toISOString() }, taking.askedFor ? ", or sooner when the host answers the refund request (the amount can then be lower)." : ". Nothing is used before then, and what is not used comes back."]
          : ["."];
      return ["To be used from the membership: ", { bold: nothing ? "nothing" : amount }, ...after];
    }
    if (taking.decided) return nothing ? sentenceParts(W.toBeNothingDecided, {}, {}, language) : sentenceParts(W.toBeDecided, { amount }, {}, language);
    if (!taking.takeAt) return nothing ? sentenceParts(W.toBeNothingNoDay, {}, {}, language) : sentenceParts(W.toBeNoDay, { amount }, {}, language);
    const when = { when: taking.takeAt.toISOString() };
    if (taking.askedFor) return nothing ? sentenceParts(W.toBeNothingAsked, {}, when, language) : sentenceParts(W.toBeAsked, { amount }, when, language);
    return nothing ? sentenceParts(W.toBeNothing, {}, when, language) : sentenceParts(W.toBe, { amount }, when, language);
  };
  // The reason a closed payment keeps is English in the database: the sentences the receipt knows are said in the
  // reader's language, any other is shown as it was stored (a member's, a refund's, a report's: parts 4 of the plan).
  const closedSaid = saidAgain([[RECEIPT_WORDS.closed, W.closed]], {}, language);

  return {
    title: part
      ? // The parts of the call, in order. Without their minutes (plans/152, part 3): a first part is 15 or 75 of them,
        // and a call that ended inside a part was not that long. What was charged, and for how long, stands below.
        extra
        ? W.titleNextPart
        : W.titleFirstPart
      : extra
        ? input.memberCall
          ? // plans/171, part 4: member time, moved later.
            `Payment for ${input.addedMinutes} more minutes${fromMembership ? ", from the membership" : ", by card"}`
          : say(W.titleMore, { minutes: input.addedMinutes ?? 0 }, language)
        : fromMembership
          ? // plans/171, part 4: member time, moved later.
            "Paid from the membership"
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
      // plans/171, part 4: member time, moved later.
      ...(input.monthFrozen
        ? ["The membership payment of this month is frozen because of a dispute at the member's bank. While it is frozen, nothing of that month moves: nothing is used, given back, paid back or collected."]
        : []),
    ],
    refunds: input.refunds.map((refund) => {
      const amount = formatMoney(refund.amountCents);
      const stands = refund.status === "done" ? "sent" : refund.status === "failed" ? "failed" : "progress";
      return {
        id: refund.id,
        words: fromMembership
          ? // plans/171, part 4: member time, moved later.
            `${amount} given back by ${refund.decidedAs === "admin" ? APP_NAME : "the host"}: ${givenBackWhere(input.toCard, refund.id, whose)}`
          : refund.decidedAs === "admin"
            ? say(stands === "sent" ? W.refundByAppSent : stands === "failed" ? W.refundByAppFailed : W.refundByAppProgress, { amount, app: APP_NAME }, language)
            : say(stands === "sent" ? W.refundByHostSent : stands === "failed" ? W.refundByHostFailed : W.refundByHostProgress, { amount }, language),
      };
    }),
  };
}
