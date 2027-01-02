/**
 * The stages a payment moves through, and the timing rules around holds,
 * cancelling and reviews. Plain functions: no Stripe, no database.
 */
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";

// ---------------------------------------------------------------------------
// Stages. Three small, separate tracks, because one payment can be charged,
// partly refunded and paid out at the same time.
// ---------------------------------------------------------------------------

/** The customer's side: is the money held, charged, or let go? */
export type PaymentStatus = "awaiting_payment" | "held" | "charged" | "closed_uncharged";
/** The host's side: is their share owed, and has it been sent? */
export type TransferStatus = "not_due" | "due" | "sent" | "not_owed";
export type RefundStatus = "in_progress" | "done" | "failed";

const PAYMENT_MOVES: Record<PaymentStatus, PaymentStatus[]> = {
  awaiting_payment: ["held", "closed_uncharged"],
  held: ["charged", "closed_uncharged"],
  charged: [], // a charge is never undone; money goes back only through a refund
  closed_uncharged: [],
};

const TRANSFER_MOVES: Record<TransferStatus, TransferStatus[]> = {
  not_due: ["due", "not_owed"],
  due: ["sent", "not_owed"],
  sent: [],
  not_owed: [],
};

export function canMovePayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return PAYMENT_MOVES[from].includes(to);
}

export function canMoveTransfer(from: TransferStatus, to: TransferStatus): boolean {
  return TRANSFER_MOVES[from].includes(to);
}

// ---------------------------------------------------------------------------
// Cancelling. The host picks how long before the start cancelling is free.
// ---------------------------------------------------------------------------

/** The choices a host has, in minutes before the start. 0 = any time before the start. */
export const FREE_CANCEL_CHOICES_MINUTES = [0, 60, 12 * 60, 24 * 60] as const;
/** Our default: free until the start. */
export const DEFAULT_FREE_CANCEL_MINUTES = 0;

export type CancellationOutcome =
  /** Nothing is charged; any hold is released. */
  | "free"
  /** Past the free period: the full booked price is charged, and the host may refund. */
  | "late_charge"
  /** The call has started; it can no longer be cancelled. */
  | "not_allowed";

export function cancellationOutcome(input: {
  /** "admin" is the founder closing an account: always free, like a host cancelling. */
  by: "host" | "customer" | "admin";
  now: Date;
  startsAt: Date;
  /** The rule this call was created with. */
  freeCancelMinutes: number;
  /** Whether money is currently held for this call. Without a hold there is nothing to charge. */
  held: boolean;
  /**
   * The call's two people may no longer act (an account paused or closed, or a block between them that the customer
   * did not make himself: plans/143), or its host's page was suspended. Such a call
   * is cancelled at no charge by the step that follows a pause, a closure or a block; a person who does that
   * cancelling by hand, because that step failed or has not run yet, gets the same: free, whatever the clock
   * says. Only before the start: a call that has started keeps its own rules. Left out: they may act.
   */
  cannotGoAhead?: boolean;
}): CancellationOutcome {
  if (input.now >= input.startsAt) return "not_allowed";
  if (input.by !== "customer" || !input.held || input.cannotGoAhead) return "free";
  const freeUntil = input.startsAt.getTime() - input.freeCancelMinutes * 60_000;
  return input.now.getTime() < freeUntil ? "free" : "late_charge";
}

// ---------------------------------------------------------------------------
// Holds. A card hold only lasts a few days, so the timing is kept tight.
// ---------------------------------------------------------------------------

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** A hold may be placed at most this long before the call starts. */
export const MAX_HOLD_BEFORE_START_MS = 2 * DAY_MS;
/** The hold must outlast the end of the call by at least this much, to leave time to charge it. */
export const HOLD_MARGIN_AFTER_CALL_MS = DAY_MS;
/** If Stripe does not say when a hold runs out, assume the shortest window any card network uses. */
export const ASSUMED_HOLD_LIFETIME_MS = 4 * DAY_MS;
/** How long the founder has to decide a call that needs review. */
export const REVIEW_WINDOW_MS = 3 * DAY_MS;
/** A held payment is always decided or released at least this long before the hold runs out. */
export const RELEASE_BEFORE_EXPIRY_MS = DAY_MS;

export type PayWindow = "too_early" | "open" | "call_over";

/** Whether the customer can place the hold right now. */
export function payWindow(input: { now: Date; startsAt: Date; endsAt: Date }): PayWindow {
  if (input.now >= input.endsAt) return "call_over";
  if (input.startsAt.getTime() - input.now.getTime() > MAX_HOLD_BEFORE_START_MS) return "too_early";
  return "open";
}

/** The earliest moment the customer can pay for a call. */
export function payOpensAt(startsAt: Date): Date {
  return new Date(startsAt.getTime() - MAX_HOLD_BEFORE_START_MS);
}

/**
 * A booked call moves to another time (plans/131-propose-all-free-times.md, part 2): whether the hold it has can
 * stay. It can when it lasts at least 2 days past the new start, which is what a hold placed in the usual 2 days
 * before a call has. Otherwise it is let go, and placed again 2 days before the new start. A hold is never stretched.
 */
export function holdServesMove(input: { holdExpiresAt: Date | null; newStartsAt: Date }): boolean {
  return input.holdExpiresAt !== null && input.holdExpiresAt.getTime() >= input.newStartsAt.getTime() + MAX_HOLD_BEFORE_START_MS;
}

/** When a hold runs out: Stripe's own answer if it gave one, otherwise a cautious assumption. */
export function holdExpiry(input: { heldAt: Date; captureBefore: Date | null }): Date {
  return input.captureBefore ?? new Date(input.heldAt.getTime() + ASSUMED_HOLD_LIFETIME_MS);
}

/**
 * Whether a hold is good enough to let the call go ahead: it has not run out,
 * and it will still be there a day after the call ends.
 */
export function holdCoversCall(input: { now: Date; holdExpiresAt: Date; callEndsAt: Date }): boolean {
  return (
    input.now < input.holdExpiresAt &&
    input.holdExpiresAt.getTime() >= input.callEndsAt.getTime() + HOLD_MARGIN_AFTER_CALL_MS
  );
}

/**
 * The last moment a held payment can wait for a decision. After this the hold
 * is released and nothing is charged. Whichever comes first: 3 days after the
 * call, or 1 day before the hold runs out.
 */
export function decisionDeadline(input: { callEndsAt: Date; holdExpiresAt: Date }): Date {
  return new Date(
    Math.min(
      input.callEndsAt.getTime() + REVIEW_WINDOW_MS,
      input.holdExpiresAt.getTime() - RELEASE_BEFORE_EXPIRY_MS,
    ),
  );
}

/** Why a paid call cannot be joined right now, or null if payment is in order. */
export function paymentBlocksJoin(input: {
  /** Null for a free call. */
  payment: { status: string; holdExpiresAt: Date | null; kind?: string; payAfter?: boolean } | null;
  callEndsAt: Date;
  now: Date;
}): "not_paid" | "hold_ended" | null {
  if (!input.payment) return null;
  // A call that is paid for after the call (plans/85-call-now-pay-after.md, decision 4): nothing is held before it, so nothing can be missing.
  if (input.payment.payAfter) return null;
  if (input.payment.status !== "held") return "not_paid";
  // A call paid from a membership: its money is set aside in the month, which counts as paid. There is no hold that could end.
  if (input.payment.kind === "member_call") return null;
  if (
    !input.payment.holdExpiresAt ||
    !holdCoversCall({ now: input.now, holdExpiresAt: input.payment.holdExpiresAt, callEndsAt: input.callEndsAt })
  ) {
    return "hold_ended";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Taking the money. An ordinary charge is not taken minutes after the call any
// more, but about a day later, so that a customer can first ask for a refund
// and a lower charge costs no card fee. (A charge under review, and a charge
// for cancelling late, keep their own rules.)
// ---------------------------------------------------------------------------

/** How long a customer can ask for a refund, counted from the call's start (they can ask once it has ended). */
export const ASK_WINDOW_MS = DAY_MS;
/** How long the host has to answer a request before the money is taken anyway. */
export const ANSWER_WINDOW_MS = DAY_MS;
/**
 * The app acts by itself this long after a deadline it shows a person, so a
 * request or an answer sent in the last seconds still arrives first.
 *
 * It must stay shorter than the shortest call a host can offer: a host can
 * collect 24 hours after a call's end, and the customer's last moment to ask
 * (24 hours after its start, plus this) has to come before that. A test keeps
 * watch over it.
 */
export const DEADLINE_CUSHION_MS = 3 * 60_000;
/** An ordinary charge is never left on hold later than this long before the hold ends. */
export const TAKE_BEFORE_EXPIRY_MS = 12 * HOUR_MS;

/**
 * The moments around taking the money for a call's ordinary charges.
 * `holdExpiresAt` is the earliest end among the holds of those charges: they
 * share one moment, and each is then taken as its own payment.
 */
export function moneyTiming(input: {
  /** The call's start: the customer's time to ask is counted from it, so added time does not move it. */
  callStartsAt: Date;
  /** When the customer asked for a refund, or null if they have not. */
  requestedAt: Date | null;
  /** Null for a call paid from a membership: there is no card hold whose end could cut these moments short. */
  holdExpiresAt: Date | null;
}): {
  /** The customer can ask until here. */
  askBy: Date;
  /** With a request: the host's answer costs nothing until here. Null without one. */
  answerBy: Date | null;
  /** The app takes the money by itself at this moment, if nothing was decided before. */
  takeAt: Date;
} {
  const limit = input.holdExpiresAt ? input.holdExpiresAt.getTime() - TAKE_BEFORE_EXPIRY_MS : Number.POSITIVE_INFINITY;
  const withoutRequest = Math.min(input.callStartsAt.getTime() + ASK_WINDOW_MS + DEADLINE_CUSHION_MS, limit);
  const askBy = new Date(withoutRequest - DEADLINE_CUSHION_MS);
  if (!input.requestedAt) return { askBy, answerBy: null, takeAt: new Date(withoutRequest) };
  const takeAt = Math.min(input.requestedAt.getTime() + ANSWER_WINDOW_MS + DEADLINE_CUSHION_MS, limit);
  return { askBy, answerBy: new Date(takeAt - DEADLINE_CUSHION_MS), takeAt: new Date(takeAt) };
}

/**
 * What to do right now with a call's ordinary charges that are still on hold.
 * "take" also covers every later try: the app keeps trying for as long as the hold lasts.
 */
export function takeDecision(input: {
  now: Date;
  callStartsAt: Date;
  requestedAt: Date | null;
  /** The request was answered (or closed by the founder): nothing is waited for any more. */
  decided: boolean;
  /** Null when no card hold is involved (a call paid from a membership). */
  holdExpiresAt: Date | null;
}): "wait" | "take" | "hold_ended" {
  if (input.holdExpiresAt && input.now >= input.holdExpiresAt) return "hold_ended";
  if (input.decided) return "take";
  return input.now >= moneyTiming(input).takeAt ? "take" : "wait";
}

// ---------------------------------------------------------------------------
// Collecting. There is no payday: a host takes their earnings with a button.
// ---------------------------------------------------------------------------

/**
 * A charge's share can be collected this long after the call ends when the customer did not ask for a
 * refund. The customer's time to ask is counted from the call's start (24 hours, plus the 3 minutes in
 * which a request sent in the last seconds is still accepted), and a call lasts at least 5 minutes. So by
 * this moment a first request can no longer arrive, and the money has been taken a little before.
 */
export const COLLECT_AFTER_MS = DAY_MS;

/**
 * When the host's share of a charge can be collected: 24 hours after the call
 * ends (the customer's time to ask for a refund is over a little before that),
 * and never before the charge is recorded. Worked out when the charge is
 * recorded, and not moved after that.
 *
 * The same with a refund request on the call (plans/209-paid-automatically-every-week.md,
 * part A2; the founder, 1 January 2027: "since the host already answered, shouldn't that end
 * the case"). Until 1 January 2027 such a call waited 2 days after its end, also when the host
 * had answered after an hour. What keeps the money back while a request is open is not this
 * date: an open request holds every charge of the call, and so does an answer that is still
 * being carried out (`heldBack`, "request" and "answer_applying"). So the share is ready 24
 * hours after the call ended or when she has answered, whichever is later.
 */
export function readyToCollectAt(input: { callEndsAt: Date; chargedAt: Date }): Date {
  return new Date(Math.max(input.callEndsAt.getTime() + COLLECT_AFTER_MS, input.chargedAt.getTime()));
}

/**
 * How long a host reads the sentence about a very first payment (plans/209-paid-automatically-every-week.md,
 * part A): Stripe says a first payout "typically" takes 7 to 14 days, so until the first payment to her payout
 * account is 14 days old. Not "only the first time": with a payment every week her second one comes 7 days
 * after the first, while Stripe's first wait may still be running.
 */
export const FIRST_PAYMENT_MS = 14 * DAY_MS;

/** `firstThroughAt`: when her first collection to this payout account that went through was accepted; null with none. */
export const stillFirstPayment = (firstThroughAt: Date | null, now: Date): boolean => firstThroughAt === null || now.getTime() - firstThroughAt.getTime() < FIRST_PAYMENT_MS;

export type HeldBack = "dispute" | "refund" | "founder" | "request" | "answer_applying" | "being_sent" | "not_yet" | "at_stripe";

/**
 * Why a share that was charged and not yet sent cannot be collected right now,
 * or null if it can. The same answer is shown to the host and used by a collection.
 */
export function heldBack(input: {
  now: Date;
  /** When the share becomes ready (fixed when the charge was recorded). */
  readyAt: Date | null;
  disputeOpen: boolean;
  refundOnItsWay: boolean;
  /** A money action on this payment was written down and its outcome is not known yet. */
  actionUnfinished: boolean;
  /**
   * The call has a refund request that is not answered ("request"), or an answer that is still being
   * applied to one of the call's charges ("answer_applying"). Either holds every charge of that call.
   */
  request?: "request" | "answer_applying" | null;
  /** A contribution's share the founder is holding back. */
  founderHolds?: boolean;
  /**
   * Only for a payment made in the host's name (plans/78, piece 2d), whose money waits in the host's own Stripe
   * account: from when Stripe counts it as available there, or null while that is not known yet. Left out for
   * Connect's own way.
   */
  availableAtStripe?: Date | null;
}): HeldBack | null {
  if (input.disputeOpen) return "dispute";
  if (input.refundOnItsWay) return "refund";
  if (input.founderHolds) return "founder";
  if (input.request) return input.request;
  if (input.actionUnfinished) return "being_sent";
  // Two waits can run side by side: Connect's own rule ("ready on") and, for a payment made in the host's name,
  // Stripe making the money available. The share is held back by whichever ends later, so the host reads one date
  // and it is the right one. While Stripe's date is not known yet, Connect's own date is said if it is still ahead.
  const notYet = !input.readyAt || input.readyAt > input.now;
  const atStripe = input.availableAtStripe !== undefined && (input.availableAtStripe === null || input.availableAtStripe > input.now);
  if (atStripe && (!notYet || (input.availableAtStripe != null && input.readyAt != null && input.availableAtStripe > input.readyAt))) return "at_stripe";
  if (notYet) return "not_yet";
  return null;
}

// ---------------------------------------------------------------------------
// After the host has collected
// ---------------------------------------------------------------------------

/**
 * What a host is told who tries to give money back after her share of the call was sent to her: only Connect can
 * then (plans/46-part-3-money-owed.md). One sentence for a call paid by card and one for a member's call. Said by
 * the step that refuses, and by the phone app in the place where the form to give back would otherwise be.
 */
export const COLLECTED_WORDS = {
  // The two sentences stand among what a refund is refused with (the area "refund-refusals", plans/171, part 4,
  // piece 4f), so that whoever catches the refusal can say it in the reader's language.
  card: REFUND_REFUSALS.collectedCard,
  member: REFUND_REFUSALS.collectedMember,
} as const;

// ---------------------------------------------------------------------------
// A saved card that only waits for the bank's approval
// ---------------------------------------------------------------------------

/** What Stripe says of a hold that waits for a card, as far as this rule reads it. */
export type WaitingHold = {
  status: string;
  /** The card on the hold. Read only while an approval is under way ("requires_action"). */
  payment_method?: string | { id: string } | null;
  /** The answer to the last try, with the card that was tried. */
  last_payment_error?: { code?: string | null; decline_code?: string | null; payment_method?: { id?: string } | null } | null;
  metadata?: Record<string, string> | null;
};

/**
 * The note the pay step writes on a hold: "this saved card only waits for its owner's approval". Stripe forgets
 * its answer to the last try whenever a hold is changed, and the pay step changes it (the mark "keep this card").
 * So the answer is noted on the hold in that same change, and is still known when the page is loaded again.
 */
export const APPROVE_NOTE = "approveCard";

/** Stripe's answers that mean "this card was not refused, only the cardholder's approval is missing": asked for, or begun and not finished well. */
const ONLY_APPROVAL_MISSING = ["authentication_required", "payment_intent_authentication_failure"];

/**
 * Whether Stripe's answer to a try says "the cardholder must approve": as the answer's code, or as the bank's
 * reason beside "declined" (`card_declined` with the decline code `authentication_required`). The one reading of
 * the bank's reply: the offer to approve goes by it (`onlyApprovalMissing`), and so does what a member is told
 * about a month that did not go through (`recordIntent` in src/lib/membership/charge.ts).
 */
export function saysApprovalMissing(answer: WaitingHold["last_payment_error"]): boolean {
  return Boolean(answer) && (ONLY_APPROVAL_MISSING.includes(answer?.code ?? "") || answer?.decline_code === "authentication_required");
}

/**
 * Whether a hold only waits for the cardholder's own approval of the booking's saved card
 * (plans/65-approve-with-the-saved-card.md). The customer then approves on this same hold with that same card,
 * and does not type a card again.
 *
 * - An approval with the saved card is under way and not finished.
 * - Or the newest answer Stripe has is about the saved card and says that only the approval is missing: the try
 *   in the background was answered "the cardholder must approve" (Stripe says so as the answer's code, or as the
 *   bank's reason beside "declined"), or an approval was closed or failed. The newest answer always decides: a
 *   card the bank refused, or an answer about any other card, ends the offer.
 * - Or Stripe has no answer any more, and the pay step noted on the hold that this card was waiting for approval.
 */
export function onlyApprovalMissing(hold: WaitingHold, savedCardId: string): boolean {
  if (hold.status === "requires_action") return (typeof hold.payment_method === "string" ? hold.payment_method : hold.payment_method?.id) === savedCardId;
  if (hold.status !== "requires_payment_method") return false;
  const answer = hold.last_payment_error;
  if (answer) return saysApprovalMissing(answer) && answer.payment_method?.id === savedCardId;
  return hold.metadata?.[APPROVE_NOTE] === savedCardId;
}

/**
 * All that is ever handed out of a saved card: its brand and last 4 digits, as Stripe gives them. Null for a card
 * Stripe no longer keeps for a customer, and for anything that is not exactly four digits.
 */
export function cardShown(card: { customer?: unknown; card?: { brand?: unknown; last4?: unknown } | null }): { brand: string; last4: string } | null {
  if (!card.customer || typeof card.card?.brand !== "string" || typeof card.card.last4 !== "string" || !/^[0-9]{4}$/.test(card.card.last4)) return null;
  return { brand: card.card.brand, last4: card.card.last4 };
}
