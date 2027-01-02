/**
 * Hosts collect their earnings with a button. There is no payday: nothing is
 * sent to a host unless the host pressed (or the founder did, for a host who
 * can no longer log in). Two exceptions, where the helper starts the same
 * collection by itself (uncollected.ts): a host who deleted her account, and a
 * host with an open account who has given no sign of life for 90 days
 * (plans/79-silent-host-is-sent-her-earnings.md). While a host uses her
 * account, her earnings wait (plans/59-earnings-wait-for-the-host.md). The
 * collections for a closed account, the helper's and the founder's, take
 * the usual payout fee, and so does the helper's for a silent host
 * (the founder's decisions of 4 December 2026). Only the last 25 cents or
 * less of a closed account are sent whole.
 *
 * A press is accepted in one locked step, which writes down the collection and
 * every transfer it will make before Stripe is asked anything. Sending comes
 * after that, one share at a time. Whatever is not confirmed by then is
 * finished by the always-on helper (reconcileOperations in jobs.ts), without
 * the host pressing again. The one exception: a transfer the helper only
 * reaches more than 23 hours later is not repeated. If Stripe never made it,
 * that share is ready again for the host's next collection.
 */
import { and, asc, desc, eq, exists, gt, inArray, isNotNull, isNull, like, lte, min, ne, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import type { Call, Collection, MembershipMonth, Payment } from "@/db/schema";
import { memberPartPaymentIds } from "@/lib/membership/part-call";
import { isFrozen } from "@/lib/membership/rules";
import { countPair, freshNow, syncPayment } from "@/lib/contributions/charge";
import { lockContribution, lockContributionPayment, lockPair } from "@/lib/contributions/locks";
import { applyTransferSent, currentSplit, transferSteps, type TransferParams } from "./actions";
import { requestHolds } from "@/lib/refunds/requests";
import { accountOfPlaceKey, AT_CONNECT, choosePlace, placeKeyOf, placeMarkOf, placesInOrder, readSeen, seenOf, stillThePlace, type PlaceOf } from "./collect-place";
import { COLLECT_REFUSALS, EARNINGS_REFUSALS } from "./collect-refusals";
import { noteHostActiveQuietly } from "@/lib/profiles/last-active";
import { placeAccountReady, refreshPayoutsReady } from "./hosts";
import { lookAtOwnAccount, sendFromOwnAccount } from "./own-account-collect";
import { waitedLongEnough } from "./pay-way";
import { accountOfPlace, connectWayAccountOf, placeOf, type HostPlace } from "./place";
import {
  completeMoneyOperation,
  failOperation,
  finishOperation,
  lockPayment,
  MoneyError,
  OutcomeUnknownError,
  startMoneyOperation,
  type StartedOperation,
  type Tx,
} from "./operations";
import { inOwnMoney, ownMoneySum, ownMoneyText, type OwnMoney } from "./own-money";
import { asPriceCurrency, carriedBy, collectionAmounts, weeklyAmounts, type PriceCurrency } from "./pricing";
import { openSetAsides, setAsideAnswerUnknown, setAsideIn, takesOf, type OpenSetAside } from "./set-aside";
import { RESERVED } from "@/lib/disputes/takeback-rules";
import { heldBack, stillFirstPayment, type HeldBack } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Said for a collection's number that is not one, or that is another host's. Its sentence is the area
 * "earnings-refusals"'s (plans/171, piece 3i): whoever catches it asks which refusal it is, never what it says.
 */
export const NOT_VALID = EARNINGS_REFUSALS.notValid;
// A closed account and a deleted one: a press of hers that arrives late, after the account was closed or deleted, is answered
// with these two, so a host reads them: their sentences are the area "earnings-refusals"'s too (plans/171, piece 4h).
// The second has a blank for the app's name, which whoever throws it fills.
export const CLOSED_ACCOUNT = EARNINGS_REFUSALS.closedAccount;
export const DELETED_ACCOUNT = EARNINGS_REFUSALS.deletedAccount;
// What only the helper or the founder is answered with stays English.
export const NO_WAITED_SHARE = "None of the earnings that are ready has waited 75 days.";
/** Only the helper and the founder read this (plans/209): what is ready is too little for a weekly payment by itself. */
export const WEEKLY_TOO_LITTLE = "What is ready is too little for a weekly payment by itself. It joins the next payment.";
export const HOST_COLLECTS = "This host's account is open, so they collect their earnings themselves.";
/** A host reads this one: the area "earnings-refusals" has its sentence. */
export const DISPUTE_MESSAGE_WAITING = EARNINGS_REFUSALS.disputeWaiting;

/** A share that was charged and has not been sent to the host. */
const UNSENT = and(eq(schema.payments.status, "charged"), inArray(schema.payments.transferStatus, ["not_due", "due"]));

/** How long one press keeps sending before it leaves the rest to the helper. */
const SEND_FOR_MS = 20_000;

type Reader = Pick<Tx, "select">;

/**
 * Of these calls: the ones with a report "Someone else took my call" whose money is not settled yet. Either the app
 * has not decided it, or the app could not finish it and staff have not said that they did ("by hand"): in that case
 * the rule had mostly said "give it back", so the host's share must not leave before a person has looked.
 */
async function undecidedStandIns(reader: Reader, callIds: string[]): Promise<Set<string>> {
  if (callIds.length === 0) return new Set();
  const rows = await reader
    .select({ callId: schema.reports.contextId })
    .from(schema.reports)
    .where(and(eq(schema.reports.reason, "stand_in"), eq(schema.reports.context, "call"), inArray(schema.reports.contextId, callIds), or(isNull(schema.reports.moneyDecidedAt), eq(schema.reports.moneyOutcome, "by_hand"))));
  return new Set(rows.map((row) => row.callId));
}

/** For each of these payments: why its share cannot be collected right now, or null if it can. */
async function heldBackNow(reader: Reader, payments: Payment[], now: Date, waitingPairs?: Set<string>): Promise<Map<string, HeldBack | null>> {
  const ids = payments.map((p) => p.id);
  if (ids.length === 0) return new Map();
  const refunds = await reader
    .select({ paymentId: schema.refunds.paymentId })
    .from(schema.refunds)
    .where(and(inArray(schema.refunds.paymentId, ids), eq(schema.refunds.status, "in_progress")));
  const unfinished = await reader
    .select({ paymentId: schema.moneyOperations.paymentId })
    .from(schema.moneyOperations)
    .where(and(inArray(schema.moneyOperations.paymentId, ids), eq(schema.moneyOperations.status, "started")));
  const refunding = new Set(refunds.map((r) => r.paymentId));
  const busy = new Set(unfinished.map((o) => o.paymentId));
  // A call reported with "Someone else took my call" whose money is not settled yet (plans/179, part 1):
  // every charge of it waits, like one whose refund is on its way. It may be given back in full minutes later.
  const reported = await undecidedStandIns(reader, [...new Set(payments.flatMap((p) => (p.callId ? [p.callId] : [])))]);
  // A refund request that is not answered holds every charge of its call. (Expired member time has no call, and no request.)
  const requests = await requestHolds(reader, [...new Set(payments.flatMap((p) => (p.callId ? [p.callId] : [])))]);
  // Money of a membership's month whose bank dispute is open or lost is held back like a disputed charge.
  const monthIds = [...new Set(payments.flatMap((p) => (p.monthId ? [p.monthId] : [])))];
  const months = monthIds.length > 0 ? await reader.select({ id: schema.membershipMonths.id, dispute: schema.membershipMonths.dispute, status: schema.membershipMonths.status }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)) : [];
  const frozen = new Set(months.filter(isFrozen).map((m) => m.id));
  // A month charged in the host's own name is ONE earning, the month's own payment (plans/78, piece 5c). It can be
  // collected only while its month is finished: over, nothing set aside, nothing owed back. It waits while a try to
  // pay back from the month has no answer from Stripe, and while a refund request on one of the month's calls is
  // not answered (the answer may send money back to the member's card, out of the host's account).
  const ownMonthIds = payments.filter((p) => p.kind === "member_month" && p.monthId).map((p) => p.monthId!);
  const unfinishedMonths = new Set(months.filter((m) => m.status !== "finished").map((m) => m.id));
  const monthBusy = new Set(
    ownMonthIds.length > 0 ? (await reader.select({ id: schema.moneyOperations.monthId }).from(schema.moneyOperations).where(and(inArray(schema.moneyOperations.monthId, ownMonthIds), eq(schema.moneyOperations.status, "started")))).map((row) => row.id) : [],
  );
  const monthCalls = ownMonthIds.length > 0 ? await reader.select({ monthId: schema.payments.monthId, callId: schema.payments.callId }).from(schema.payments).where(and(inArray(schema.payments.monthId, ownMonthIds), eq(schema.payments.kind, "member_call"), isNotNull(schema.payments.callId))) : [];
  const monthCallHolds = await requestHolds(reader, [...new Set(monthCalls.map((row) => row.callId!))]);
  const monthRequest = new Map<string, "request" | "answer_applying">();
  for (const row of monthCalls) {
    const hold = monthCallHolds.get(row.callId!);
    if (hold && row.monthId && monthRequest.get(row.monthId) !== "request") monthRequest.set(row.monthId, hold);
  }
  const ownMonth = (p: Payment) => (p.kind === "member_month" ? p.monthId : null);
  // (A month charged in the host's own name is one earning: it waits while one of its calls is reported and undecided.)
  const monthCallsReported = await undecidedStandIns(reader, [...new Set(monthCalls.map((row) => row.callId!))]);
  const monthReported = new Set(monthCalls.filter((row) => row.monthId && monthCallsReported.has(row.callId!)).map((row) => row.monthId!));
  // A contribution's share: its own payment (which owns everything at Stripe) is looked at. It is held back while
  // that payment's dispute is open or lost, the founder holds it, an action of that payment is under way, or a
  // refund of it is owed and not done. So a refund and a collection of the same share never meet.
  const cpIds = [...new Set(payments.flatMap((p) => (p.contributionPaymentId ? [p.contributionPaymentId] : [])))];
  const cps = cpIds.length > 0 ? await reader.select({ id: schema.contributionPayments.id, dispute: schema.contributionPayments.dispute, founderHold: schema.contributionPayments.founderHold }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.id, cpIds)) : [];
  const cpBusy = cpIds.length > 0 ? await reader.select({ id: schema.moneyOperations.contributionPaymentId }).from(schema.moneyOperations).where(and(inArray(schema.moneyOperations.contributionPaymentId, cpIds), eq(schema.moneyOperations.status, "started"))) : [];
  const cpOwing = cpIds.length > 0 ? await reader.select({ id: schema.contributionRefunds.contributionPaymentId }).from(schema.contributionRefunds).where(and(inArray(schema.contributionRefunds.contributionPaymentId, cpIds), notInArray(schema.contributionRefunds.status, ["done", "failed"]))) : [];
  const cpDisputed = new Set(cps.filter(isFrozen).map((cp) => cp.id));
  const cpHeld = new Set(cps.filter((cp) => cp.founderHold === "held").map((cp) => cp.id));
  const cpUnderWay = new Set(cpBusy.map((row) => row.id));
  const cpRefunding = new Set(cpOwing.map((row) => row.id));
  const of = (p: Payment, set: Set<string | null>) => p.contributionPaymentId !== null && set.has(p.contributionPaymentId);
  // A payment made in the host's name whose dispute was lost before the host collected (plans/78, part 3b): the
  // host's part was taken out of the host's own Stripe account at once. The share stays held back for good, also
  // if the bank decides the other way later (the money then goes back to the host by hand): nothing of it is left
  // in the account to pay to a bank.
  const ownIds = payments.filter((p) => p.sellerCountry !== null).map((p) => p.id);
  const takenAtOnce = new Set(
    ownIds.length > 0 ? (await reader.select({ id: schema.hostDebts.paymentId }).from(schema.hostDebts).where(and(inArray(schema.hostDebts.paymentId, ownIds), eq(schema.hostDebts.status, "taken"), isNotNull(schema.hostDebts.disputeId)))).map((row) => row.id) : [],
  );
  return new Map(
    payments.map((p) => [
      p.id,
      heldBack({
        now,
        // (A month's own payment has no day while its month is open, also one that was finished before and opened again.)
        readyAt: unfinishedMonths.has(ownMonth(p) ?? "") ? null : p.transferDueAt,
        disputeOpen: p.disputeOpen || (p.monthId !== null && frozen.has(p.monthId)) || of(p, cpDisputed) || takenAtOnce.has(p.id),
        // (A payment made in the host's name: also while the host's own Stripe account is not yet set right after a refund.)
        refundOnItsWay: refunding.has(p.id) || (p.callId !== null && reported.has(p.callId)) || (ownMonth(p) !== null && monthReported.has(ownMonth(p)!)) || of(p, cpRefunding) || (p.sellerCountry !== null && p.refundedCents > (p.hostSideRefundedCents ?? 0)) || monthBusy.has(ownMonth(p)),
        founderHolds: of(p, cpHeld),
        actionUnfinished: busy.has(p.id) || of(p, cpUnderWay) || (waitingPairs?.has(p.id) ?? false),
        request: p.callId ? (requests.get(p.callId) ?? null) : (monthRequest.get(ownMonth(p) ?? "") ?? null),
        ...(p.sellerCountry !== null ? { availableAtStripe: p.hostAvailableAt } : {}),
      }),
    ]),
  );
}

/**
 * Whether a message from Stripe about a bank dispute is still waiting to be handled. It may be
 * about any charge, so until it is handled (the helper does that within minutes) nobody collects.
 */
export async function disputeMessageWaiting(reader: Reader = db): Promise<boolean> {
  const [unhandled] = await reader
    .select({ id: schema.stripeEvents.id })
    .from(schema.stripeEvents)
    .where(and(isNull(schema.stripeEvents.processedAt), like(schema.stripeEvents.type, "charge.dispute.%")))
    .limit(1);
  return Boolean(unhandled);
}

// ---------------------------------------------------------------------------
// Accepting a press
// ---------------------------------------------------------------------------

type StartedTransfer = StartedOperation<TransferParams> & { paymentId: string };

// (What a press carries back of the page it was made on, `seenOf`, is in collect-place.ts: it needs no database.)
export { seenOf };

/** What starts a collection. */
export type CollectionInput = {
  /** Made when the button was shown (for the helper: when its try was written down). */
  collectionId: string;
  hostId: string;
  /** Who pressed: the host, or the founder for a host who can no longer log in. Nobody (null) when the helper starts it. */
  startedBy: string | null;
  /**
   * What her page showed beside its button (`seenOf`), for payments in another money than US dollars. There the
   * charge grows with the amount and she confirms exact figures (plans/182, decision 9): if the figures are others
   * once her shares are locked (a second call became ready meanwhile), nothing is accepted and she reads the new
   * ones first. In US dollars the charge is the same 25 cents whatever is ready, and a press takes what is ready,
   * as it always did; but never US dollars for a press that showed another money, nor the other way round. A
   * phone app from before sends none: its press is taken as before.
   *
   * It also names the place it showed (plans/209, part B). Since the app sends money by itself on Tuesdays, a host
   * with money in two places who leaves the question open over 4:00 AM could confirm one place and be paid from
   * the other, also in US dollars. If the place this collection would take is another one, nothing is accepted
   * and she reads the new figures first. A page or an app from before names no place: taken as before.
   */
  seen?: string | null;
  /**
   * Asked last, with every lock held and every share judged, before anything is accepted: the shares that would
   * be sent, as they stand now. Words of refusal, or null to go on. What it writes is saved with the collection
   * or not at all. Not asked again when this same collection was already made.
   */
  onlyIf?: (tx: Tx, now: Date) => Promise<string | null>;
  /**
   * The helper's send to a host who is paid in her own name, once a share has waited 75 days in her own Stripe
   * account (plans/78, piece 2e): it goes ahead only when such a share is among those sent now. It takes the usual
   * charge, like every collection (the founder's decision of 4 December 2026; until then this one send was free).
   */
  onlyWithWaited?: boolean;
  /**
   * The helper's send to a host who has been silent for 90 days: only the shares Connect holds for her. What is in
   * an own Stripe account of hers waits for her press, or for its own 75 days.
   */
  onlyConnectHeld?: boolean;
  /**
   * The weekly payment (plans/209-paid-automatically-every-week.md). Three things are its own: no payout fee is
   * taken (decision 2); an amount under the lowest price a call can have waits for the next payment, 28 days at
   * most (`weeklyAmounts`); and what Connect holds for her is not sent while she owes Connect money that is not yet
   * taken, called off or settled (we do not send money by ourselves to someone who owes us). What is in an own
   * Stripe account of hers is still paid from there.
   */
  weekly?: boolean;
  /** Only `collectEarnings` passes this: the place its look before the press chose (below). */
  place?: ChosenPlace | null;
  /** Only the check scripts pass this, to pretend it is another day. */
  now?: Date;
};

/**
 * What the look before a press hands to the press (plan 83, part 3, piece 3b; collect-place.ts): the place it
 * chose, the account that place's money goes to (null: she has none for it), whether Stripe said just now that an
 * account she is no longer linked to can be paid (for the linked one the press reads what was written down), and the
 * places it passed over.
 */
export type ChosenPlace = { key: string; destination: string | null; ready: boolean; passedOver: string[] };

/**
 * Whether this host owes Connect money that is not yet taken, called off or settled (plans/47 and 50). While she
 * does, the helper sends her nothing of what Connect holds for her by itself (plans/79, and the weekly payment of
 * plans/209). Her own press is not asked this.
 */
export async function owesConnect(reader: Reader, hostId: string): Promise<boolean> {
  const [owed] = await reader.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(and(eq(schema.hostDebts.hostId, hostId), inArray(schema.hostDebts.status, [...RESERVED, "taking"]))).limit(1);
  return Boolean(owed);
}

/**
 * What a collection sends for each of these shares of one place, or null when it would send nothing: the usual
 * payout fee for a press and for the helper's other sends, none for the weekly payment (plans/209, decision 2).
 * `closed`: the account is closed, and 25 cents or less is sent whole.
 */
/**
 * For the weekly payment only: a place that holds too little for one (less than the lowest call price, not yet 28
 * days old) is left out when another place of hers holds enough. Otherwise a few cents in the account a host left
 * would stand in front of the $100.00 Connect holds for her: chosen first, refused as too little, and the week
 * over. When no place holds enough they all stay, and the refusal says so. A press is not touched.
 */
function enoughForWeekly<P extends { key: string; shares: readonly { payment: Payment; shareCents: number }[] }>(input: WhoCollects, places: P[], closed: boolean, now: Date, open: readonly OpenSetAside[]): P[] {
  if (!input.weekly) return places;
  const enough = places.filter((place) => amountsFor(input, place.shares, closed, now, setAsideOf(open, place)) !== null);
  return enough.length > 0 ? enough : places;
}

type WhoCollects = Pick<CollectionInput, "weekly" | "startedBy" | "hostId">;

/** What is still set aside, for a refund she gave after she was paid, in this place and the money of its shares. */
const setAsideOf = (open: readonly OpenSetAside[], place: { key: string; shares: readonly { payment: Payment }[] }): number => (place.shares.length === 0 ? 0 : setAsideIn(open, place.key, moneyOfShares(place.shares)));

/**
 * What a collection of these shares sends, share by share, or null when it sends nothing.
 *
 * What is set aside for a refund she gave after she was paid is taken first (plans/210, rule 5): each share
 * carries its part (`refundCarriedCents`), and the payout fee and what is sent are counted on what is left. With
 * $40.00 set aside and $95.00 ready, her press sends $54.75 and the weekly payment $55.00. When everything ready
 * goes to the refund ($25.00 ready), nothing is sent and no payout fee is taken: the weekly payment, and every
 * other send the app starts by itself, still takes it, so that it is paid down; her own press is not a payment
 * then, and takes nothing.
 */
export function amountsFor(
  input: WhoCollects,
  shares: readonly { payment: Payment; shareCents: number }[],
  closed: boolean,
  now: Date,
  setAsideCents = 0,
): Array<{ id: string; amountCents: number; payoutFeeCents: number; refundCarriedCents: number }> | null {
  const currency = moneyOfShares(shares);
  const carried = carriedBy(shares.map((share) => ({ id: share.payment.id, shareCents: share.shareCents })), setAsideCents);
  const left = shares.map((share, at) => ({ id: share.payment.id, shareCents: share.shareCents - carried[at], readyAt: share.payment.transferDueAt }));
  if (carried.some((cents) => cents > 0) && left.every((share) => share.shareCents === 0)) {
    if (input.startedBy === input.hostId) return null;
    return left.map((share, at) => ({ id: share.id, amountCents: 0, payoutFeeCents: 0, refundCarriedCents: carried[at] }));
  }
  const amounts = input.weekly ? weeklyAmounts(left, { currency, now }) : collectionAmounts(left, { wholeIfSmall: closed, currency });
  return amounts && amounts.map((one, at) => ({ ...one, refundCarriedCents: carried[at] }));
}

/** The press found another place than the look before it had chosen: the look is taken again. Never shown to anyone. */
class LookAgain extends Error {}

/**
 * Whose money a payment is: the host of its call; for expired member time, the host of its month's
 * membership; for a contribution's share, the host of the contribution. Used with the joins of
 * `withOwners` below, always together.
 */
const hostOfPayment = sql<string>`coalesce(${schema.calls.hostId}, ${schema.memberships.hostId}, ${schema.contributions.hostId})`;

/**
 * Whether any payment of this contributor to this host has an outcome that is not known yet: an
 * action that was written down and not answered, or a try with the saved card that Stripe accepted
 * and whose result (a hold, or a refusal) is not recorded on the payment yet. Until it is, the
 * pair cannot be counted, so the pair's shares wait.
 */
async function pairOutcomeUnknown(reader: Reader, contributorId: string, hostId: string): Promise<boolean> {
  const pair = and(eq(schema.contributions.contributorId, contributorId), eq(schema.contributions.hostId, hostId));
  const [unknown] = await reader
    .select({ id: schema.moneyOperations.id })
    .from(schema.moneyOperations)
    .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.moneyOperations.contributionPaymentId))
    .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(
      and(
        pair,
        or(
          eq(schema.moneyOperations.status, "started"),
          // The try of the payment's current number went through at Stripe, and the payment still says "to be paid".
          and(
            eq(schema.moneyOperations.status, "succeeded"),
            eq(schema.moneyOperations.kind, "hold"),
            eq(schema.contributionPayments.status, "to_pay"),
            sql`${schema.moneyOperations.label} like 'contributionhold:' || ${schema.contributionPayments.id} || ':' || ${schema.contributionPayments.try} || ':%'`,
          ),
        ),
      ),
    )
    .limit(1);
  return Boolean(unknown);
}

/**
 * Counts the $1,000 rule again for every contributor who has a share with this host that is not
 * sent, each in a step of its own under the pair's lock, and writes any 30 days that are due. A
 * pair with an outcome that is not known is left for now: its shares wait anyway. Returns the
 * contributors with a payment Stripe could not be asked about: their shares wait too.
 */
export async function countPairsOf(hostId: string, now: Date): Promise<Set<string>> {
  const givers = await db
    .selectDistinct({ contributorId: schema.contributions.contributorId })
    .from(schema.payments)
    .innerJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(eq(schema.contributions.hostId, hostId), UNSENT));
  const contributorIds = givers.map((row) => row.contributorId).sort();
  const notAsked = new Set<string>();
  if (contributorIds.length === 0) return notAsked;
  // A payment of one of these people that may just have been paid with a new card: Stripe can hold it already
  // while the payment here still says "to be paid", because Stripe's message has not come yet. Stripe is asked
  // now, so the count below sees that hold. If Stripe cannot be asked, that person's total is not known, so
  // their shares wait for this collection.
  const maybePaid = await db
    .select({ id: schema.contributionPayments.id, contributorId: schema.contributions.contributorId })
    .from(schema.contributionPayments)
    .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(eq(schema.contributions.hostId, hostId), inArray(schema.contributions.contributorId, contributorIds), eq(schema.contributionPayments.status, "to_pay"), isNull(schema.contributionPayments.endedHow), isNull(schema.contributionPayments.problem), isNotNull(schema.contributionPayments.stripePaymentIntentId)));
  for (const { id, contributorId } of maybePaid) {
    await syncPayment(id, now).catch((error) => {
      notAsked.add(contributorId);
      console.error(`[payments] could not ask Stripe about contribution payment ${id} before a collection; that person's shares wait`, error);
    });
  }
  for (const contributorId of contributorIds) {
    if (notAsked.has(contributorId)) continue;
    await db.transaction(async (tx) => {
      await lockPair(tx, contributorId, hostId);
      // Counted at this moment, not at the one the press arrived: asking Stripe above took time.
      if (!(await pairOutcomeUnknown(tx, contributorId, hostId))) await countPair(tx, contributorId, hostId, freshNow(now));
    });
  }
  return notAsked;
}

/**
 * Every share of hers that might be taken, locked in the one order of locks, and judged as it stands at this moment:
 * the shares that are ready, with what each comes to. The step of a collection, and the step of a refund she gives
 * after she was paid (plans/210), which counts the same earnings: both hold her collection row when they call this.
 * `notAsked`: the contributors Stripe could not be asked about just before (`countPairsOf`).
 */
export async function lockReadyShares(tx: Tx, hostId: string, now: Date, notAsked: ReadonlySet<string>): Promise<Array<{ payment: Payment; shareCents: number }>> {
  // Lock every share that might be taken, always in the same order, then judge each as it stands now.
  const candidates = await tx
    .select({ id: schema.payments.id, callId: schema.payments.callId, monthId: schema.payments.monthId, contributionPaymentId: schema.payments.contributionPaymentId, contributionId: schema.contributions.id, contributorId: schema.contributions.contributorId })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(sql`${hostOfPayment} = ${hostId}`, UNSENT, lte(schema.payments.transferDueAt, now)))
    .orderBy(schema.payments.id);
  // The order of locks is the same everywhere: this host's collection, then membership months, then the
  // calls, then their payments, then request and refund records. So whether a month is under a bank dispute,
  // and whether a call has an unanswered refund request, is read with that month and that call locked, in
  // the same step that starts the transfer.
  const monthIds = [...new Set(candidates.flatMap((c) => (c.monthId ? [c.monthId] : [])))];
  if (monthIds.length > 0) await tx.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)).orderBy(asc(schema.membershipMonths.id)).for("update");
  // Then, for her contribution shares: the pairs (contributor and host), the contributions and their payments,
  // each kind sorted (src/lib/contributions/locks.ts).
  const contributorIds = [...new Set(candidates.flatMap((c) => (c.contributorId ? [c.contributorId] : [])))].sort();
  for (const contributorId of contributorIds) await lockPair(tx, contributorId, hostId);
  for (const id of [...new Set(candidates.flatMap((c) => (c.contributionId ? [c.contributionId] : [])))].sort()) await lockContribution(tx, id);
  for (const id of [...new Set(candidates.flatMap((c) => (c.contributionPaymentId ? [c.contributionPaymentId] : [])))].sort()) await lockContributionPayment(tx, id);
  const callIds = [...new Set(candidates.flatMap((c) => (c.callId ? [c.callId] : [])))];
  if (callIds.length > 0) await tx.select({ id: schema.calls.id }).from(schema.calls).where(inArray(schema.calls.id, callIds)).orderBy(asc(schema.calls.id)).for("update");
  let locked: Payment[] = [];
  for (const { id } of candidates) locked.push(await lockPayment(tx, id));
  // Looked at again now that the locks are held: a dispute message may have come in while we waited for them.
  if (await disputeMessageWaiting(tx)) throw new MoneyError(DISPUTE_MESSAGE_WAITING);
  // The third of the $1,000 rule's three moments: the host collects. For each pair whose shares are here: if any
  // payment of the pair has an outcome that is not known yet, that pair's shares wait; otherwise the pair is
  // counted again and any 30 days that are due are written. Only then is anything judged.
  const waitingPairs = new Set<string>();
  for (const contributorId of contributorIds) {
    // (Also a pair with a payment Stripe could not be asked about just now: its total is not known.)
    if (notAsked.has(contributorId) || (await pairOutcomeUnknown(tx, contributorId, hostId))) {
      for (const c of candidates) if (c.contributorId === contributorId) waitingPairs.add(c.id);
    } else {
      // Counted at this moment, with every lock held, not at the one this step began: a taking that left the 30
      // days while this step waited no longer counts.
      await countPair(tx, contributorId, hostId, freshNow(now));
    }
  }
  // Read again: the count may have moved a share's date later.
  if (contributorIds.length > 0) locked = await tx.select().from(schema.payments).where(inArray(schema.payments.id, locked.map((p) => p.id))).orderBy(schema.payments.id);
  const judged = await heldBackNow(tx, locked, now, waitingPairs);
  return locked
    .filter((p) => p.status === "charged" && (p.transferStatus === "not_due" || p.transferStatus === "due") && p.stripeChargeId)
    .filter((p) => judged.get(p.id) === null)
    .map((payment) => ({ payment, shareCents: currentSplit(payment).hostShareCents }))
    .filter((share) => share.shareCents > 0);
}

/**
 * The locked step. With the host's row locked, so that two presses at once
 * make one collection:
 *   1. this same press, sent again, gets the collection it already made;
 *   2. every share that is ready is locked, checked once more, and its
 *      transfer written down as "started", with the exact amounts.
 * A host can collect as often as something is ready (the founder, 28 December 2026: the 24 hours between two
 * collections are gone, each collection still carries its charge). A share whose transfer has no answer yet is
 * held back by itself ("being sent"), so a later collection never takes it a second time.
 * From then on the app's standing rule applies to each of those payments: one
 * money action at a time. Nothing has been asked of Stripe yet.
 */
export async function acceptCollection(input: CollectionInput): Promise<{ existing: boolean; started: StartedTransfer[] }> {
  if (!UUID.test(input.collectionId)) throw new MoneyError(NOT_VALID);
  // The $1,000 rule's count for her contribution shares, written in steps of its own first, so that the later
  // dates it finds are kept also when this press ends up with nothing to collect. (The step below counts
  // again under its own locks before it judges anything.)
  const notAsked = await countPairsOf(input.hostId, input.now ?? new Date());

  return db.transaction(async (tx) => {
    // Whether the account is closed, and by whom, is read here for every collection, with the person's row held
    // (shared) until this step ends: closing, deleting or opening the account changes that row, so it either is
    // seen here or waits until the collection is accepted. Taken before the host's collection row: person rows
    // come first in the one order of locks (membership/locks.ts).
    const [person] = await tx.select({ closedAt: schema.user.closedAt, deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, input.hostId)).for("share");
    // An account its owner deleted is the helper's alone (uncollected.ts): it waits for every transfer without its
    // answer, and tells her by email. So her own press that arrives after she deleted
    // (Stripe was being asked meanwhile) is refused, and so is the founder's final collection.
    if (person?.deletedAt && input.startedBy !== null) throw new MoneyError(DELETED_ACCOUNT, { app: APP_NAME });
    // And her own press on an account the founder closed meanwhile is refused too: a closed account's money is
    // sent by the founder's final collection.
    if (person?.closedAt && input.startedBy === input.hostId) throw new MoneyError(CLOSED_ACCOUNT);
    // And the founder's final collection on an account that was opened again meanwhile: an open account's host
    // collects for herself.
    if (!person?.closedAt && input.startedBy !== null && input.startedBy !== input.hostId) throw new MoneyError(HOST_COLLECTS);
    const [host] = await tx.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, input.hostId)).for("update");
    // The moment of acceptance is read here, with the host's row locked, not when the press arrived.
    const now = input.now ?? new Date();

    const [same] = await tx.select().from(schema.collections).where(eq(schema.collections.id, input.collectionId));
    if (same) {
      if (same.hostId !== input.hostId) throw new MoneyError(NOT_VALID);
      return { existing: true, started: [] };
    }

    // Where she is today, read in one look with her settings row held: a change of country writes that row, so it
    // either is seen here whole or waits until this step ends.
    const here = await placeOf(tx, input.hostId);
    // The account must be ready. For every host who never moved it is the one linked to her, as always. Only the
    // look before this press (collectEarnings) can have found that this collection's money goes to an account she
    // left when she moved, and it asked Stripe about that one. (Asked once more below, of the place really taken.)
    const chosen = input.place ?? null;
    const elsewhere = chosen !== null && chosen.destination !== null && chosen.destination !== host?.stripeAccountId;
    // (Judged below, once it is known whether anything is sent at all: a collection whose every share goes whole
    // to a refund she gave after she was paid sends nothing, and needs no account. plans/210, part D.)
    const noAccount = elsewhere ? !chosen.ready : !host?.stripeAccountId || !host.payoutsReady;

    if (await disputeMessageWaiting(tx)) throw new MoneyError(DISPUTE_MESSAGE_WAITING);
    // A refund she gave out of her earnings whose answer from Stripe is not known yet (plans/210, rule 4): no
    // collection of hers is made until it is. Otherwise this collection could take the amount that is set aside,
    // Stripe could then say no to the refund, and she would have paid for a refund that never happened.
    if (await setAsideAnswerUnknown(tx, input.hostId)) throw new MoneyError(COLLECT_REFUSALS.earlierUnfinished);

    const ready = await lockReadyShares(tx, input.hostId, now, notAsked);
    // What is set aside for refunds she gave after she was paid (plans/210), less what her payments took of it and
    // what is on its way. Read here, with her row held (the refund's own step holds the same row when it sets an
    // amount aside) AND every share held: a transfer of an earlier collection that Stripe refuses in this very
    // moment either has its share held here already, and then what it carried no longer counts as on its way, or
    // it has not, and then its share is not ready yet. Never the one without the other.
    const open = await openSetAsides(tx, input.hostId);

    // (For a closed account, 25 cents or less is sent whole, with a charge of zero. Nobody can sign in to it and no
    // new call adds to it, and a deleted account's wipe waits for every cent.)
    // (The charge is the one of the money the place's shares are counted in: plans/182, decision 9.)
    // (The weekly payment takes no payout fee, and lets an amount under the lowest call price wait: plans/209.)
    // (What is set aside for a refund she gave after she was paid is taken first: plans/210, rule 5.)
    const amountsOf = (shares: typeof ready, place: string | null) => amountsFor(input, shares, Boolean(person?.closedAt), now, place === null ? 0 : setAsideOf(open, { key: place, shares }));
    // (The weekly payment sends nothing of what Connect holds for her while she owes Connect money.)
    const owes = input.weekly ? await owesConnect(tx, input.hostId) : false;

    // One collection takes the ready shares of one place (collect-place.ts): what Connect holds for her, or what is
    // in one own Stripe account of hers. A host who never moved has one place, and it is all of them.
    const places = enoughForWeekly(
      input,
      placesInOrder(ready, (share) => placeKeyOf(share.payment, here), (share) => share.payment.chargedAt).filter((place) => (!input.onlyConnectHeld || place.key === AT_CONNECT) && !(owes && place.key === AT_CONNECT)),
      Boolean(person?.closedAt),
      now,
      open,
    );
    let key: string | null;
    if (chosen) {
      // The look before this press chose the place. Judged again on the shares as they are locked now: if another
      // place would be taken, nothing is accepted and the look is taken again.
      if (places.length > 0 && !stillThePlace(places, chosen)) throw new LookAgain();
      key = chosen.key;
    } else {
      // (A collection that was accepted without that look: only the check scripts do that.)
      key = choosePlace(places, (place) => amountsOf(place.shares, place.key) !== null)?.place.key ?? null;
    }
    const mine = places.find((place) => place.key === key)?.shares ?? [];
    const amounts = amountsOf(mine, key);
    // Nothing leaves Connect: every share goes whole to what is set aside. Only a send the app starts itself does
    // that (the weekly payment, the send to a deleted or silent host); it is finished in the books at once.
    const sendsNothing = amounts !== null && amounts.every((one) => one.amountCents === 0 && one.payoutFeeCents === 0);
    if (noAccount && !sendsNothing) throw new MoneyError(COLLECT_REFUSALS.payout);
    if (!amounts) {
      // (Only the US-dollar charge is the same 25 cents every time: for another money the sentence names no amount.)
      // (Everything that is ready goes to a refund she gave after she was paid, plans/210: nothing of it is hers to
      // collect by a press.)
      const allSetAside = key !== null && mine.length > 0 && mine.reduce((sum, share) => sum + share.shareCents, 0) <= setAsideOf(open, { key, shares: mine });
      throw new MoneyError(mine.length === 0 || allSetAside ? COLLECT_REFUSALS.nothing : input.weekly ? WEEKLY_TOO_LITTLE : moneyOfShares(mine) === "usd" ? COLLECT_REFUSALS.tooLittle : COLLECT_REFUSALS.tooLittleForCharge);
    }
    // The figures she confirmed are the figures that are taken (see `seen` above). The money is part of them
    // (plans/182, part 11): after a move she can have Australian dollars ready in the account she left and US
    // dollars in the new one, and a press beside one of them never sends the other.
    if (input.seen != null) {
      const money = moneyOfShares(mine);
      const now_ = { sendCents: amounts.reduce((sum, one) => sum + one.amountCents, 0), feeCents: amounts.reduce((sum, one) => sum + one.payoutFeeCents, 0), currency: money };
      const shown = readSeen(input.seen);
      // (And in US dollars when something of it goes to a refund she gave after she was paid, plans/210: she
      // gave that refund after this page was drawn, and reads the smaller amount first.)
      const carries = amounts.some((one) => one.refundCarriedCents > 0);
      if ((money !== "usd" || !shown.figures.startsWith("usd:") || carries) && shown.figures !== seenOf(now_)) throw new MoneyError(COLLECT_REFUSALS.changed);
      // The place she confirmed is the place that is taken (plans/209, part B), in US dollars too.
      if (shown.place !== null && key !== null && shown.place !== placeMarkOf(key)) throw new MoneyError(COLLECT_REFUSALS.changed);
    }

    // Where this place's money goes. What Connect holds goes to the account linked to her while she is in one of
    // the 33 countries, otherwise to the newest account she left in one of them (place.ts); what is in an own
    // account is paid from that account. Whether it is ready is asked about the account that is used.
    const ownAccountId = key === null || key === AT_CONNECT ? null : accountOfPlaceKey(key);
    const account = ownAccountId === null ? await connectWayAccountOf(tx, input.hostId) : { accountId: ownAccountId, linked: ownAccountId === here.accountId };
    if (chosen && (account?.accountId ?? null) !== chosen.destination) throw new LookAgain();
    if (!sendsNothing && (!account || !(account.linked ? host?.payoutsReady : chosen?.ready))) throw new MoneyError(COLLECT_REFUSALS.payout);
    // (Empty only where nothing is sent: then no transfer is ever asked of Stripe.)
    const destination = account?.accountId ?? "";

    // The helper's send because money has waited 75 days in her own Stripe account: such a share must be among those
    // that are sent now. One that is stuck (held back for a refund request, say) does not start a collection of her
    // other earnings, day after day, each with its charge.
    if (input.onlyWithWaited && !mine.some((share) => share.payment.sellerCountry !== null && waitedLongEnough(share.payment.chargedAt, now))) throw new MoneyError(NO_WAITED_SHARE);
    // From the host's own Stripe account, one collection at a time: while an earlier one has a share without an
    // answer, its payment to the bank may already have left the account without the books saying so, and this one
    // would read that money as missing (own-account-collect.ts) and keep it back.
    // (Not asked for money Connect holds: there the share without its answer is held back by itself, and her other
    // earnings must not wait for it. That was so before the 24 hours between two collections went, on 28 December
    // 2026, and is so now.)
    if (mine.some((share) => share.payment.sellerCountry !== null) && (await unansweredCollectionsOf(tx, input.hostId)).length > 0) throw new MoneyError(COLLECT_REFUSALS.earlierUnfinished);

    // What only this starter asks for, now that it is known that something would be sent: the helper asks here
    // that its try is still open and that she is still a host it sends to (silent for 90 days, or deleted).
    const refusal = await input.onlyIf?.(tx, now);
    if (refusal) throw new MoneyError(refusal);

    // (Who started it is worked out by the database from who pressed: nobody is the helper.)
    await tx.insert(schema.collections).values({ id: input.collectionId, hostId: input.hostId, startedBy: input.startedBy, acceptedAt: now });
    const started: StartedTransfer[] = [];
    // Which set-aside each carried cent goes to: the oldest first.
    const takes = key === null ? [] : takesOf(open, key, moneyOfShares(mine), amounts.map((one) => one.refundCarriedCents));
    for (const [index, { payment }] of mine.entries()) {
      const { amountCents, payoutFeeCents, refundCarriedCents } = amounts[index];
      // Money of a membership's month is grouped under the month, as its charge is; a contribution's share under
      // its contribution's payment; a card payment under its call.
      // (A payment made in the host's name is already in the host's own Stripe account: its share is paid from there
      // to the host's bank, not sent from Connect. Written down with the action, so every later step knows.)
      const params: TransferParams = { amountCents, payoutFeeCents, ...(refundCarriedCents > 0 ? { refundCarriedCents } : {}), destination, group: payment.monthId ?? payment.contributionPaymentId ?? payment.callId!, ...(payment.sellerCountry !== null ? { fromOwnAccount: true as const } : {}) };
      const operation = await startMoneyOperation(tx, {
        paymentId: payment.id,
        kind: "transfer",
        labelBase: `transfer:${payment.id}`,
        prepare: async () => params,
      });
      // Cannot happen while the record is sound: a finished transfer always marks the payment as sent.
      if (operation === "already_done") throw new Error(`Payment ${payment.id} has a finished transfer but is not marked as sent.`);
      await tx
        .insert(schema.collectionItems)
        .values({ collectionId: input.collectionId, paymentId: payment.id, operationId: operation.operationId, amountCents, payoutFeeCents, refundCarriedCents });
      // What this share carries of a set-aside is written down with its transfer. It counts as taken once the
      // transfer has gone through (set-aside.ts): a transfer Stripe refuses takes nothing.
      for (const take of takes[index] ?? []) await tx.insert(schema.setAsideTakes).values({ setAsideId: take.setAsideId, operationId: operation.operationId, collectionId: input.collectionId, paymentId: payment.id, cents: take.cents });
      started.push({ ...operation, paymentId: payment.id });
    }
    return { existing: false, started };
  });
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

/**
 * A share so small that the payout fee takes all of it: nothing goes to
 * Stripe for it. It counts as sent only once another share of its collection
 * has gone through, because a collection in which nothing went through carries
 * no charge. Returns false while that cannot be known yet.
 */
export async function settleEmptyShare(operation: { id: string; paymentId: string }, params: TransferParams): Promise<boolean> {
  // A share that went whole to a refund she gave (plans/210, rule 5): it has no transfer to wait for and carries
  // no payout fee, so it is finished in the books at once, whatever becomes of the collection's other shares.
  if ((params.refundCarriedCents ?? 0) > 0 && params.payoutFeeCents === 0) {
    await finishOperation(operation.id, operation.paymentId, "nothing-to-send", (payment, tx) => applyTransferSent(payment, params, null, tx));
    return true;
  }
  const [item] = await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.operationId, operation.id));
  // A transfer written down under the old weekly payday has no collection. There, an empty share was simply recorded.
  let others = ["succeeded"];
  if (item) {
    const rows = await db
      .select({ status: schema.moneyOperations.status })
      .from(schema.collectionItems)
      .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
      // (Only a share that really sends something. A share that went whole to a refund she gave, plans/210, is
      // finished at once with nothing sent: it must not make the payout fee due when every transfer was refused.)
      .where(and(eq(schema.collectionItems.collectionId, item.collectionId), ne(schema.collectionItems.operationId, operation.id), gt(schema.collectionItems.amountCents, 0)));
    others = rows.map((row) => row.status);
  }
  if (others.includes("succeeded")) {
    await finishOperation(operation.id, operation.paymentId, "nothing-to-send", (payment, tx) => applyTransferSent(payment, params, null, tx));
    return true;
  }
  if (others.includes("started")) return false;
  await failOperation(operation.id, operation.paymentId, "Nothing else in this collection went through, so its payout fee was not taken.");
  return true;
}

/**
 * Sends what an accepted collection wrote down, one share after another. A
 * share Stripe refuses stays ready for a later collection. A share with no
 * clear answer stays "started" and is finished by the helper.
 */
export async function sendCollection(started: StartedTransfer[], collectionId?: string): Promise<void> {
  // The shares that are in the host's own Stripe account already (plans/78, piece 2d) are paid from there to the
  // host's bank, all together. What does not go through at once is finished by the helper.
  const fromOwnAccount = started.filter((s) => s.params.fromOwnAccount);
  if (fromOwnAccount.length > 0 && collectionId) {
    await sendFromOwnAccount(collectionId).catch((error) => console.error(`[payments] could not pay collection ${collectionId} from the host's own Stripe account yet; the helper will go on with it`, error));
  }
  started = started.filter((s) => !s.params.fromOwnAccount);
  const stopAt = Date.now() + SEND_FOR_MS;
  // The share that only carries the charge goes last: it depends on the others.
  const inOrder = [...started.filter((s) => s.params.amountCents >= 1), ...started.filter((s) => s.params.amountCents < 1)];
  for (const transfer of inOrder) {
    if (Date.now() > stopAt) return; // a very large collection: the helper finishes the rest
    try {
      if (transfer.params.amountCents < 1) await settleEmptyShare({ id: transfer.operationId, paymentId: transfer.paymentId }, transfer.params);
      else await completeMoneyOperation(transfer, transferSteps(transfer.paymentId));
    } catch (error) {
      // A refusal or a lost answer is already recorded on the transfer itself.
      if (!(error instanceof MoneyError || error instanceof OutcomeUnknownError)) {
        console.error(`[payments] could not send the share of payment ${transfer.paymentId}; the helper will check it`, error);
      }
    }
  }
}

/**
 * The look before a press (plan 83, part 3, piece 3b): which of her places this collection takes. Her places are
 * looked at with the oldest money first, and the first one that can be paid now is chosen (collect-place.ts).
 * "Can be paid now": there is more in it than the payout fee, the account its money goes to is ready, and,
 * for money in an own Stripe account of hers, Stripe has made it available there and what would be paid is not less
 * than the smallest amount Stripe pays to a bank in that country. When no place can be paid, the first one is
 * chosen, and the host is told why that one cannot.
 *
 * `refusal` is said at once, before anything is accepted, so that it costs her nothing: only what
 * Stripe's balance says about an own account. Every other reason is the press's own to give, as it always was.
 * Nothing is chosen when nothing is ready.
 */
async function lookForPlace(input: CollectionInput, now: Date): Promise<{ place: ChosenPlace | null; refusal: string | null }> {
  const ready = (await unsentEarnings(now, input.hostId)).filter((share) => share.heldBack === null);
  // (As the press itself: the weekly payment takes nothing of what Connect holds for her while she owes Connect money.)
  const owes = input.weekly ? await owesConnect(db, input.hostId) : false;
  const [person] = await db.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.hostId));
  // (As the press itself: what is set aside for a refund she gave after she was paid is taken first.)
  const open = await openSetAsides(db, input.hostId);
  const places = enoughForWeekly(
    input,
    placesInOrder(ready, (share) => share.place, (share) => share.payment.chargedAt).filter((place) => (!input.onlyConnectHeld || place.key === AT_CONNECT) && !(owes && place.key === AT_CONNECT)),
    Boolean(person?.closedAt),
    now,
    open,
  );
  if (places.length === 0) return { place: null, refusal: null };
  const here = await placeOf(db, input.hostId);
  // Each place is looked at only until one can be paid: the places after it are not asked about.
  const seen = new Map<string, Awaited<ReturnType<typeof lookAtPlace>>>();
  for (const place of places) {
    const look = await lookAtPlace(input, place, here, Boolean(person?.closedAt), now, setAsideOf(open, place));
    seen.set(place.key, look);
    if (look.payable) break;
  }
  const { place, passedOver } = choosePlace(places, (one) => seen.get(one.key)?.payable === true)!;
  const look = seen.get(place.key)!;
  return { place: { key: place.key, destination: look.destination, ready: look.ready, passedOver }, refusal: look.payable ? null : look.refusal };
}

/** One place, for that look: where its money goes, whether that account is ready, what Stripe's balance says, and whether it can be paid now. */
async function lookAtPlace(input: CollectionInput, place: PlaceOf<Earning>, here: HostPlace, closed: boolean, now: Date, setAsideCents: number): Promise<{ destination: string | null; ready: boolean; refusal: string | null; payable: boolean }> {
  const country = place.shares[0].payment.sellerCountry;
  const account = await accountOfPlace(db, input.hostId, place.key, country);
  const amounts = amountsFor(input, place.shares, closed, now, setAsideCents);
  const more = amounts !== null;
  // (Every share goes whole to what is set aside: nothing is sent, so no account has to be ready. plans/210, part D.)
  const sendsNothing = amounts !== null && amounts.every((one) => one.amountCents === 0 && one.payoutFeeCents === 0);
  const waited = !input.onlyWithWaited || place.shares.some((share) => share.payment.sellerCountry !== null && waitedLongEnough(share.payment.chargedAt, now));
  // An account she left when she moved (never the case for a host who has not moved): one that Stripe cannot be
  // asked about (closed since, say) is not ready. Then the place is passed over, and it does not stand in the way
  // of her other place.
  const left = account !== null && !account.linked;
  // (The linked account was asked about a moment ago, and the answer written down. An account she left is asked about now.)
  const ready = await placeAccountReady(account, here.payoutsReady, { set: place.key !== AT_CONNECT }).catch((error) => {
    if (!left) throw error;
    console.error(`[payments] could not ask Stripe about an earlier payout account of host ${input.hostId}; that place is passed over`, error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
    return false;
  });
  if (left && !ready && !sendsNothing) return { destination: account.accountId, ready: false, refusal: null, payable: false };
  let refusal: string | null = null;
  const inOwnAccount = place.key === AT_CONNECT ? [] : place.shares.filter((share) => share.own !== null);
  if (inOwnAccount.length > 0) {
    // Money in an own Stripe account of hers (plans/78, piece 2d): Stripe must have made it available there.
    const total = inOwnAccount.reduce((sum, share) => sum + share.own!.amount, 0);
    // (The weekly payment takes no payout fee out of her account: all of it goes to her bank.)
    const paid = input.weekly ? total : (wouldCollect(inOwnAccount)?.own?.paid.amount ?? total);
    // The same look the sending takes as its last (own-account-collect.ts), so both judge alike: also what is missing
    // in the account after a take-back, which these earnings fill first.
    const balance = await lookAtOwnAccount({ hostId: input.hostId, account: accountOfPlaceKey(place.key), currency: inOwnAccount[0].own!.currency, country, own: total, charge: total - paid }).catch((error) => {
      if (!left) throw error;
      console.error(`[payments] could not read the balance of an earlier payout account of host ${input.hostId}; that place is passed over`, error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "something that is not an error");
      return null;
    });
    // (As above for an account she left: passed over, and not taken as the first place either.)
    if (balance === null) return { destination: accountOfPlaceKey(place.key), ready: false, refusal: null, payable: false };
    refusal = balance.no === "not_available" ? COLLECT_REFUSALS.notAvailable : balance.no === "below_minimum" ? COLLECT_REFUSALS.belowBankMinimum : balance.no === "not_settled" ? COLLECT_REFUSALS.notSettled : null;
  }
  return { destination: account?.accountId ?? null, ready, refusal, payable: more && (ready || sendsNothing) && refusal === null && waited };
}

/**
 * One press of "Collect earnings". Throws MoneyError, with words for the
 * person, when there is no collection: then nothing was charged.
 */
export async function collectEarnings(given: CollectionInput): Promise<void> {
  if (!UUID.test(given.collectionId)) throw new MoneyError(NOT_VALID);
  // (The database keeps a collection's number in small letters, and Stripe is asked by exactly its spelling, for the
  // charge that was taken and for the payment to the bank: a number sent in capitals is the same collection.)
  const input = { ...given, collectionId: given.collectionId.toLowerCase() };
  // Her own press is a sign of life, whether or not anything can be collected (plans/79-silent-host-is-sent-her-earnings.md).
  // A collection the founder or the helper starts is not.
  if (input.startedBy === input.hostId) await noteHostActiveQuietly(input.hostId, input.now);
  const [known] = await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, input.collectionId));
  // Never trust the saved "ready" flag when money is about to move: ask Stripe now.
  if (!known) await refreshPayoutsReady(input.hostId);
  // Which of her places this collection takes (a host who never moved has one), and, for money in an own Stripe
  // account (plans/78, piece 2d), whether Stripe has made it available there. Asked before anything is accepted,
  // so a "not yet" costs her nothing. The place is handed to the press, which takes only that
  // place's shares; if it finds another place first once the shares are locked, the look is taken again.
  for (let look = 1; ; look++) {
    let place: ChosenPlace | null = null;
    if (!known) {
      const seen = await lookForPlace(input, input.now ?? new Date());
      // (Unless this same press arrived twice and its other copy has made the collection meanwhile: then that one
      // may already have paid, which is what this look at Stripe's balance saw. The collection stands.)
      if (seen.refusal && (await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, input.collectionId))).length === 0) throw new MoneyError(seen.refusal);
      place = seen.place;
    }
    try {
      const accepted = await acceptCollection({ ...input, place });
      await sendCollection(accepted.started, input.collectionId);
      return;
    } catch (error) {
      if (!(error instanceof LookAgain)) throw error;
      // (Her earnings kept changing under three looks in a row: nothing was accepted, and she can press again.)
      if (look >= 3) throw new MoneyError(EARNINGS_REFUSALS.notNow);
    }
  }
}

/**
 * The founder's final collection for a host whose account is closed and who can therefore not log
 * in to collect. Refused for an open account: that host collects for themselves. Refused for an account
 * its owner deleted: the helper sends what she left, by its own rules. Otherwise it is an
 * ordinary collection, to the host's own payout account, and the record says who pressed. It takes
 * the usual payout fee; 25 cents or less is sent whole (the Host Agreement, section 7.7).
 */
export async function collectForClosedHost(input: { collectionId: string; hostId: string; adminId: string; now?: Date }): Promise<void> {
  const [host] = await db.select({ closedAt: schema.user.closedAt, deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, input.hostId));
  if (!host) throw new MoneyError("Host not found.");
  if (!host.closedAt) throw new MoneyError(HOST_COLLECTS);
  // (Asked again, with her row held, when the collection is accepted.)
  if (host.deletedAt) throw new MoneyError(DELETED_ACCOUNT, { app: APP_NAME });
  await collectEarnings({ collectionId: input.collectionId, hostId: input.hostId, startedBy: input.adminId, now: input.now });
}

// ---------------------------------------------------------------------------
// What a host, and the founder, are shown
// ---------------------------------------------------------------------------

/**
 * A share that was earned and not yet sent. `call` is the call it is for; expired member time has
 * none, and `month` is then the membership month it expired from; a contribution's share has
 * neither, and `project` is then the name of the project it was given to. A tip's share (plans/44)
 * is kept like a contribution's, with no call on its own line: `tip` then names the call the tip was
 * given for. `hostId` is whose money it is.
 */
export type Earning = { payment: Payment; call: Call | null; month: MembershipMonth | null; project: string | null; tip: { callId: string; callStartsAt: Date | null } | null; hostId: string; shareCents: number; heldBack: HeldBack | null; /** The payment is for time added during the call (never the member's part of a call with member time, plans/169: that was booked). */ addedTime: boolean; /** For a payment made in the host's name: the same share in the host's own money, as it stands in the host's Stripe account. */ own: OwnMoney | null; /** Where the share is (collect-place.ts): with Connect, or in one own Stripe account of hers, named by its ID. Null when that account is not known. */ place: string | null };

/** The call a tip was given for: a second look at `calls`, beside the call a payment itself is for. */
const tipCalls = alias(schema.calls, "tip_calls");

/** Every share that was charged and not yet sent: one host's, or everybody's for the founder. */
/**
 * Whether a host was ever paid in another money than US dollars (plans/182, part 12). Asked before her account is
 * deleted: a payment that is held and not charged yet is no share today and becomes one afterwards, so the
 * words about what she leaves go by every payment, not by the shares of this moment.
 */
export async function everPaidInOtherMoney(hostId: string): Promise<boolean> {
  const [one] = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(sql`${hostOfPayment} = ${hostId}`, ne(schema.payments.currency, "usd")))
    .limit(1);
  return Boolean(one);
}

export async function unsentEarnings(now: Date, hostId?: string, within: { reader?: Reader; notAsked?: ReadonlySet<string> } = {}): Promise<Earning[]> {
  // (`within.reader`: a step that already holds locks reads with its own connection, and never waits for a second
  // one. `within.notAsked`: contributors Stripe could not be asked about just now, whose shares wait, as for a
  // collection.)
  const reader: Reader = within.reader ?? db;
  const rows = await reader
    .select({ payment: schema.payments, call: schema.calls, month: schema.membershipMonths, project: schema.projects.name, contributorId: schema.contributions.contributorId, hostId: hostOfPayment, kind: schema.contributions.kind, tipCallId: schema.contributions.callId, tipCallStartsAt: tipCalls.startsAt })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .leftJoin(schema.projects, eq(schema.projects.id, schema.contributions.projectId))
    .leftJoin(tipCalls, eq(tipCalls.id, schema.contributions.callId))
    .where(hostId ? and(sql`${hostOfPayment} = ${hostId}`, UNSENT) : UNSENT)
    .orderBy(schema.payments.transferDueAt);
  // The same barrier a collection uses: while a payment of the pair has an outcome that is not known, the pair's shares wait.
  const waitingPairs = new Set<string>();
  const unknownFor = new Map<string, boolean>();
  for (const row of rows) {
    if (!row.contributorId) continue;
    const pair = `${row.contributorId}:${row.hostId}`;
    if (!unknownFor.has(pair)) unknownFor.set(pair, await pairOutcomeUnknown(reader, row.contributorId, row.hostId));
    if (unknownFor.get(pair) || within.notAsked?.has(row.contributorId)) waitingPairs.add(row.payment.id);
  }
  const judged = await heldBackNow(reader, rows.map((row) => row.payment), now, waitingPairs);
  // A payment made in the host's name whose whole part was taken back out of the host's own Stripe account after a
  // lost dispute (plans/78, parts 3b and 4c): nothing of it is left to wait for, so it is not listed as waiting.
  const stillThere = rows.filter(({ payment }) => !(payment.sellerCountry !== null && payment.hostNetAmount === 0));
  // Where each share is. Only a payment in a host's name from before its account was written down (piece 3a) needs
  // to know where that host is today.
  const linked = new Map<string, HostPlace>();
  for (const { payment, hostId: owner } of stillThere) {
    if (payment.sellerCountry !== null && payment.sellerAccountId === null && owner && !linked.has(owner)) linked.set(owner, await placeOf(reader, owner));
  }
  const memberParts = await memberPartPaymentIds(reader, stillThere.map((row) => row.payment));
  return stillThere.map(({ payment, call, month, project, hostId: owner, kind, tipCallId, tipCallStartsAt }) => ({
    payment,
    call,
    month,
    project,
    tip: kind === "tip" && tipCallId ? { callId: tipCallId, callStartsAt: tipCallStartsAt } : null,
    hostId: owner,
    shareCents: currentSplit(payment).hostShareCents,
    heldBack: judged.get(payment.id) ?? null,
    addedTime: payment.extensionId !== null && !memberParts.has(payment.id),
    // (Not while the host's side is still to be set right after a refund: the amount written down is then the one from before it.)
    own: payment.hostNetAmount !== null && payment.hostCurrency !== null && payment.refundedCents <= (payment.hostSideRefundedCents ?? 0) ? { amount: payment.hostNetAmount, currency: payment.hostCurrency } : null,
    place: placeKeyOf(payment, linked.get(owner) ?? { country: null, accountId: null }),
  }));
}

/**
 * The money a place's shares are counted in. One place holds one money (collect-place.ts): this is the first
 * share's, and US dollars for no shares at all.
 */
function moneyOfShares(shares: readonly { payment: { currency: string } }[]): PriceCurrency {
  return asPriceCurrency(shares[0]?.payment.currency ?? "usd");
}

/**
 * What pressing the button now would send, after the payout fee. Null when there would be no collection.
 * `ready`: the shares of one place, so all in one money (`currency`), in which `sendCents` and `feeCents` are counted.
 * `setAsideCents`: what is set aside in that place and money for a refund she gave after she was paid: it is taken
 * first, and the payout fee and what is sent are counted on what is left. (With nothing left there is no
 * collection by her press.)
 */
export function wouldCollect(ready: Earning[], setAsideCents = 0): { sendCents: number; feeCents: number; /** What of these shares goes to a refund she gave after she was paid, before anything is sent (plans/210, rule 5). */ refundCents: number; /** The money these shares, and so both amounts, are counted in. */ currency: PriceCurrency; /** For a host who is paid in the host's own name: what the charge comes to in her own money, and what her bank is paid ("about" both, while her price is in US dollars: `exact` says which). */ own: { fee: OwnMoney; paid: OwnMoney; /** Her payments are in her own money (plans/182): the charge is counted in it, so nothing here is "about". */ exact: boolean; /** Only the Earnings page fills this in (collect-preview.ts): what of these earnings stays in her Stripe account for money that was taken back from it. `paid` is then less by it. */ kept?: OwnMoney } | null } | null {
  const currency = moneyOfShares(ready);
  // (Shares in two moneys are never one collection. Nobody hands such a list: each caller hands one place's shares.)
  if (ready.some((e) => e.payment.currency !== currency)) return null;
  const carried = carriedBy(ready.map((e) => ({ id: e.payment.id, shareCents: e.shareCents })), setAsideCents);
  const amounts = collectionAmounts(ready.map((e, at) => ({ id: e.payment.id, shareCents: e.shareCents - carried[at] })), { currency });
  if (!amounts) return null;
  const feeCents = amounts.reduce((sum, a) => sum + a.payoutFeeCents, 0);
  const total = ownMoneySum(ready);
  // The charge in the host's own money. For payments in her own money it is the charge itself. For US-dollar
  // payments it is the 25 cents at the rate of the share that carries it (own-account-collect.ts takes it so).
  const exact = total !== null && total.currency === currency;
  const carrier = ready.find((e) => e.payment.id === amounts.find((a) => a.payoutFeeCents > 0)?.id)?.payment;
  const fee = !total ? null : exact ? Math.min(feeCents, total.amount) : carrier?.chargedCents && carrier.hostArrivedAmount ? inOwnMoney(feeCents, { chargedCents: carrier.chargedCents, arrivedAmount: carrier.hostArrivedAmount }) : null;
  return {
    sendCents: amounts.reduce((sum, a) => sum + a.amountCents, 0),
    feeCents,
    refundCents: carried.reduce((sum, cents) => sum + cents, 0),
    currency,
    own: total && fee !== null ? { fee: { amount: fee, currency: total.currency }, paid: { amount: total.amount - fee, currency: total.currency }, exact } : null,
  };
}

/**
 * For the Earnings page: the place a press would take (collect-place.ts), chosen from the books alone, with its
 * ready shares, and in how many places she has something ready. A place with no more in it than the collection
 * charge, or with less than the smallest amount Stripe pays to a bank in its country, is passed over, as a press
 * passes it over. (A press also asks Stripe; the page only reads.) Null with nothing ready.
 */
export function placeToCollect(ready: Earning[], notReady: readonly string[] = [], open: readonly OpenSetAside[] = []): { key: string; shares: Earning[]; places: number; /** False when no place can be paid: this is then only the first one. */ canBePaid: boolean } | null {
  const places = placesInOrder(ready, (share) => share.place, (share) => share.payment.chargedAt);
  const canBePaid = (place: (typeof places)[number]) => {
    // (A place whose account the page has found not ready: a press passes it over too.)
    if (notReady.includes(place.key)) return false;
    // (Whether the bank's smallest payment is reached is not judged here: that needs the balance of her own
    // Stripe account, since money missing there after a take-back is filled first and then nothing may go to the
    // bank at all. The page asks Stripe as a press does, `previewOfCollection`, and passes the place over then.
    // Judged here by the plain amount, the page showed another place than a press took, and a press that names
    // its place, plans/209 part B, was refused every time. CodeRabbit.)
    return wouldCollect(place.shares, setAsideOf(open, place)) !== null;
  };
  const chosen = choosePlace(places, canBePaid);
  return chosen ? { key: chosen.place.key, shares: chosen.place.shares, places: places.length, canBePaid: canBePaid(chosen.place) } : null;
}

export type CollectionView = {
  id: string;
  acceptedAt: Date;
  /** Sent to the host's Stripe account, after the payout fee. */
  sentCents: number;
  /** The payout fee that was really taken. */
  feeCents: number;
  /** Written down, with no clear answer from Stripe yet. */
  checkingCents: number;
  /** The payout fee carried by shares with no clear answer yet: not known to be taken or not. */
  checkingFeeCents: number;
  /** How many of its shares have no clear answer yet (one that only carries the charge is one of them, with nothing in `checkingCents`). */
  unanswered: number;
  /** Stripe refused these; they stay ready for a later collection. */
  refusedCents: number;
  /** Who started it: the host, the founder for a closed account, or the helper (for a host who deleted her account, or one silent for 90 days; before 30 November 2026 also after 12 months without a collection). */
  startedAs: Collection["startedAs"];
  /** For a collection paid from the host's own Stripe account (plans/78, piece 2d), once Stripe accepted the payment to her bank: its amount in her own money, written out. */
  paidOwn: string | null;
  /** For such a collection: what did not go to her bank because it filled what was missing in her own Stripe account after a take-back (plans/78, part 3a), written out. Null when nothing did. */
  keptOwn: string | null;
  /** For such a collection: nothing went to the bank (all of it filled what was missing in the account). */
  nothingToBank: boolean;
  /** For such a collection: the payment came back from the host's bank and is still to be paid again (piece 3c). */
  cameBack: boolean;
  /** Whether its shares were paid from an own Stripe account of hers, as the collection itself wrote down. (`paidOwn` is only there once Stripe accepted the payment.) */
  ownAccount: boolean;
  /** The money its shares, and so every amount in cents above, are counted in (plans/182, part 9): one collection, one money. */
  currency: string;
  /** That money is the one her bank was paid in: nothing is then said twice, once in each money. */
  oneMoney: boolean;
};

/** One collection as it stands now: what was sent, what is being checked, what Stripe refused. */
export async function viewOfCollection(collection: Pick<Collection, "id" | "acceptedAt" | "startedAs"> & Partial<Pick<Collection, "ownAmount" | "ownCurrency" | "ownKeptAmount" | "ownCameBackAt" | "ownFeeAmount">>, reader: Reader = db): Promise<CollectionView> {
  const items = await reader
    .select({ amountCents: schema.collectionItems.amountCents, payoutFeeCents: schema.collectionItems.payoutFeeCents, status: schema.moneyOperations.status, params: schema.moneyOperations.params, currency: schema.payments.currency })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .innerJoin(schema.payments, eq(schema.payments.id, schema.collectionItems.paymentId))
    .where(eq(schema.collectionItems.collectionId, collection.id));
  // (One collection takes the shares of one place, which are in one money.)
  const currency = items[0]?.currency ?? "usd";
  const ownAccount = items.some((item) => (JSON.parse(item.params) as TransferParams).fromOwnAccount === true);
  const paidOwn = collection.ownAmount != null && collection.ownCurrency != null ? ownMoneyText({ amount: collection.ownAmount, currency: collection.ownCurrency }) : null;
  const keptOwn = collection.ownKeptAmount && collection.ownCurrency != null ? ownMoneyText({ amount: collection.ownKeptAmount, currency: collection.ownCurrency }) : null;
  const view: CollectionView = { id: collection.id, acceptedAt: collection.acceptedAt, sentCents: 0, feeCents: 0, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: collection.startedAs, paidOwn, keptOwn, nothingToBank: collection.ownAmount === 0, cameBack: Boolean(collection.ownCameBackAt), ownAccount, currency, oneMoney: ownAccount && currency !== "usd" && (collection.ownCurrency ?? currency) === currency };
  for (const item of items) {
    if (item.status === "succeeded") {
      view.sentCents += item.amountCents;
      view.feeCents += item.payoutFeeCents;
    } else if (item.status === "started") {
      view.checkingCents += item.amountCents;
      view.checkingFeeCents += item.payoutFeeCents;
      view.unanswered += 1;
    } else view.refusedCents += item.amountCents + item.payoutFeeCents;
  }
  // In one money the charge that was really taken is written on the collection, in that money: said as it is, also
  // while a share of it still waits to be marked.
  if (view.oneMoney && collection.ownFeeAmount != null) {
    view.feeCents = collection.ownFeeAmount;
    view.checkingFeeCents = 0;
  }
  return view;
}

/** The host's latest collection, as it stands now. */
export async function lastCollectionOf(hostId: string): Promise<{ last: CollectionView } | null> {
  const [last] = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.hostId, hostId))
    .orderBy(desc(schema.collections.acceptedAt))
    .limit(1);
  if (!last) return null;
  return { last: await viewOfCollection(last) };
}

// ---------------------------------------------------------------------------
// What the helper asks about a host who deleted her account and left earnings (uncollected.ts)
// ---------------------------------------------------------------------------

/** A share of this host that is not sent and whose date has come. (Something else may still hold it back.) */
const datedReady = (hostId: string, now: Date) => and(sql`${hostOfPayment} = ${hostId}`, UNSENT, lte(schema.payments.transferDueAt, now));

/** Every host who has a share that is not sent and whose date has come. */
export async function hostsWithDatedShares(now: Date): Promise<string[]> {
  const rows = await db
    .selectDistinct({ hostId: hostOfPayment })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(UNSENT, lte(schema.payments.transferDueAt, now)));
  return rows.map((row) => row.hostId).filter(Boolean);
}

/** The date carried by this host's oldest share that is not sent and whose date has come, or null when she has none. */

/**
 * A share that is in an own Stripe account of the host. Not a payment whose whole part was taken back out of that
 * account after a lost dispute: nothing of it is left to wait there (as in `unsentEarnings`), so it must not make
 * the 75-day send look due for ever. (For a host who moved it would also keep the send to a silent host from ever
 * getting its turn: plan 83, part 3, piece 3b.)
 */
const IN_AN_OWN_ACCOUNT = and(isNotNull(schema.payments.sellerCountry), sql`${schema.payments.hostNetAmount} is distinct from 0`);

/**
 * For a host whose customers are charged in her own name (plans/78): when the customer paid the oldest share that
 * is in her own Stripe account and not collected yet. Null when there is none.
 */
export async function oldestOwnAccountShare(reader: Reader, hostId: string): Promise<Date | null> {
  const [row] = await reader
    .select({ oldest: min(schema.payments.chargedAt) })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(sql`${hostOfPayment} = ${hostId}`, UNSENT, IN_AN_OWN_ACCOUNT));
  return row?.oldest ?? null;
}

/**
 * The account a collection's money went to, or was paid from: no column holds it, the collection wrote it down
 * with each of its shares (plan 83, part 3, piece 3b). A collection has one place, so every share names the same.
 * Null for a collection without shares, which there is none of.
 */
export async function accountOfCollection(reader: Reader, collectionId: string): Promise<{ accountId: string; own: boolean } | null> {
  const [row] = await reader
    .select({ params: schema.moneyOperations.params })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(eq(schema.collectionItems.collectionId, collectionId))
    .limit(1);
  if (!row) return null;
  const params = JSON.parse(row.params) as TransferParams;
  return { accountId: params.destination, own: params.fromOwnAccount === true };
}

/** Whether Connect holds a share for this host that is not sent: one of a payment made Connect's way. */
export async function hasShareAtConnect(reader: Reader, hostId: string): Promise<boolean> {
  const [row] = await reader
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(sql`${hostOfPayment} = ${hostId}`, UNSENT, isNull(schema.payments.sellerCountry)))
    .limit(1);
  return Boolean(row);
}

/** The hosts who have such a share that its customer paid at this moment or before. */
export async function hostsWithOwnAccountSharesFrom(paidBy: Date): Promise<string[]> {
  const rows = await db
    .selectDistinct({ hostId: hostOfPayment })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(UNSENT, IN_AN_OWN_ACCOUNT, lte(schema.payments.chargedAt, paidBy)));
  return rows.map((row) => row.hostId).filter(Boolean);
}

export async function oldestDatedShare(reader: Reader, hostId: string, now: Date): Promise<Date | null> {
  const [row] = await reader
    .select({ oldest: min(schema.payments.transferDueAt) })
    .from(schema.payments)
    .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
    .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
    .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(datedReady(hostId, now));
  return row?.oldest ?? null;
}

/**
 * When this host's last collection **that went through** was accepted, or null when she never had one. "Went
 * through": one of the collection's own shares, for more than nothing, has a transfer that succeeded. A collection
 * that was accepted and of which Stripe refused everything is not one.
 */
export async function lastCollectionThrough(reader: Reader, hostId: string): Promise<Date | null> {
  const through = reader
    .select({ one: sql`1` })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(and(eq(schema.collectionItems.collectionId, schema.collections.id), gt(schema.collectionItems.amountCents, 0), eq(schema.moneyOperations.status, "succeeded")));
  const [row] = await reader
    .select({ acceptedAt: schema.collections.acceptedAt })
    .from(schema.collections)
    .where(and(eq(schema.collections.hostId, hostId), exists(through)))
    .orderBy(desc(schema.collections.acceptedAt))
    .limit(1);
  return row?.acceptedAt ?? null;
}

/**
 * When this host's first collection **to this payout account** that went through was accepted, or null when there
 * was none (plans/209-paid-automatically-every-week.md, part A). "Went through" as above. The account is the one
 * written down with each share's transfer, so a host who moved starts again with her new account, as Stripe does.
 * (One line for each collection of hers that went through: a host who is paid every week has some dozens a year.)
 */
export async function firstCollectionThroughTo(reader: Reader, hostId: string, accountId: string): Promise<Date | null> {
  const rows = await reader
    .select({ acceptedAt: schema.collections.acceptedAt, params: min(schema.moneyOperations.params) })
    .from(schema.collections)
    .innerJoin(schema.collectionItems, eq(schema.collectionItems.collectionId, schema.collections.id))
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(and(eq(schema.collections.hostId, hostId), gt(schema.collectionItems.amountCents, 0), eq(schema.moneyOperations.status, "succeeded")))
    .groupBy(schema.collections.id, schema.collections.acceptedAt)
    .orderBy(asc(schema.collections.acceptedAt));
  // (A collection has one place, so every share of it names the same account: `accountOfCollection`.)
  for (const row of rows) if (row.params && (JSON.parse(row.params) as TransferParams).destination === accountId) return row.acceptedAt;
  return null;
}

/**
 * Whether the sentence about her bank is still the one for a very first payment (plans/209, part A): no
 * collection of hers to this payout account went through more than 14 days ago. Without an account: still the first.
 */
export async function firstPaymentStill(hostId: string, accountId: string | null, now: Date, reader: Reader = db): Promise<boolean> {
  return stillFirstPayment(accountId === null ? null : await firstCollectionThroughTo(reader, hostId, accountId), now);
}

/**
 * When each collection of this host was accepted that has a share whose transfer has no answer yet. Such a
 * collection may turn out to have gone through, so the next collection for a host who deleted her account waits
 * for every one of them. (There are never many: an unanswered transfer is settled within about a day.) A share
 * that only carries the payout fee (nothing is sent for it) counts too.
 */
export async function unansweredCollectionsOf(reader: Reader, hostId: string): Promise<Date[]> {
  const rows = await reader
    .select({ id: schema.collections.id, acceptedAt: schema.collections.acceptedAt })
    .from(schema.collections)
    .innerJoin(schema.collectionItems, eq(schema.collectionItems.collectionId, schema.collections.id))
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(and(eq(schema.collections.hostId, hostId), eq(schema.moneyOperations.status, "started")));
  // (One line for each such share; the same collection's moment more than once changes nothing for who asks.)
  return rows.map((row) => row.acceptedAt);
}

/** When this host's latest collection of any kind was accepted. */
export async function lastAcceptedAt(reader: Reader, hostId: string): Promise<Date | null> {
  const [row] = await reader.select({ acceptedAt: schema.collections.acceptedAt }).from(schema.collections).where(eq(schema.collections.hostId, hostId)).orderBy(desc(schema.collections.acceptedAt)).limit(1);
  return row?.acceptedAt ?? null;
}
