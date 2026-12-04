/**
 * Hosts collect their earnings with a button. There is no payday: nothing is
 * sent to a host unless the host pressed (or the founder did, for a host who
 * can no longer log in). Two exceptions, where the helper starts the same
 * collection by itself (uncollected.ts): a host who deleted her account, and a
 * host with an open account who has given no sign of life for 90 days
 * (plans/79-silent-host-is-sent-her-earnings.md). While a host uses her
 * account, her earnings wait (plans/59-earnings-wait-for-the-host.md). The
 * collections for a closed account, the helper's and the founder's, take
 * the usual collection charge, and so does the helper's for a silent host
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
import { isFrozen } from "@/lib/membership/rules";
import { countPair, freshNow, syncPayment } from "@/lib/contributions/charge";
import { lockContribution, lockContributionPayment, lockPair } from "@/lib/contributions/locks";
import { applyTransferSent, currentSplit, transferSteps, type TransferParams } from "./actions";
import { requestHolds } from "@/lib/refunds/requests";
import { COLLECT_REFUSALS } from "./earnings-words";
import { noteHostActiveQuietly } from "@/lib/profiles/last-active";
import { refreshPayoutsReady } from "./hosts";
import { lookAtOwnAccount, sendFromOwnAccount } from "./own-account-collect";
import { waitedLongEnough } from "./pay-way";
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
import { collectionAmounts } from "./pricing";
import { canCollectAgainAt, heldBack, type HeldBack } from "./rules";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Said for a collection's number that is not one, or that is another host's. */
export const NOT_VALID = "This request is not valid. Reload the page and try again.";
export const CLOSED_ACCOUNT = "This account is closed. The founder's final collection is for it.";
export const CHARGE_APPLIES = "This collection takes the usual charge.";
export const HOST_COLLECTS = "This host's account is open, so they collect their earnings themselves.";
export const DELETED_ACCOUNT = "This account was deleted by its owner. What is left is sent by Connect by itself.";
export const DISPUTE_MESSAGE_WAITING =
  "Stripe has told us about a disputed charge and we are still checking which one. Please try again in a few minutes.";

/** A share that was charged and has not been sent to the host. */
const UNSENT = and(eq(schema.payments.status, "charged"), inArray(schema.payments.transferStatus, ["not_due", "due"]));

/** How long one press keeps sending before it leaves the rest to the helper. */
const SEND_FOR_MS = 20_000;

type Reader = Pick<Tx, "select">;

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
        refundOnItsWay: refunding.has(p.id) || of(p, cpRefunding) || (p.sellerCountry !== null && p.refundedCents > (p.hostSideRefundedCents ?? 0)) || monthBusy.has(ownMonth(p)),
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

/** What starts a collection. */
export type CollectionInput = {
  /** Made when the button was shown (for the helper: when its try was written down). */
  collectionId: string;
  hostId: string;
  /** Who pressed: the host, or the founder for a host who can no longer log in. Nobody (null) when the helper starts it. */
  startedBy: string | null;
  /**
   * Asked last, with every lock held and every share judged, before anything is accepted: the shares that would
   * be sent, as they stand now. Words of refusal, or null to go on. What it writes is saved with the collection
   * or not at all. Not asked again when this same collection was already made.
   */
  onlyIf?: (tx: Tx, now: Date) => Promise<string | null>;
  /**
   * Every ready cent is sent, 25 cents or less too, and no collection charge is taken; the books show a charge
   * of zero on each transfer. Only for the helper's send to a host who is paid in her own name once a share has
   * waited 75 days (plans/78, piece 2e). Every other collection takes the usual charge: the helper's for a host who
   * has given no sign of life for 90 days or who deleted her account, and the founder's final collection for a
   * closed account (plans/79-silent-host-is-sent-her-earnings.md, decision 8).
   */
  noCharge?: boolean;
  /** Only the check scripts pass this, to pretend it is another day. */
  now?: Date;
};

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
async function countPairsOf(hostId: string, now: Date): Promise<Set<string>> {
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
 * The locked step. With the host's row locked, so that two presses at once
 * make one collection:
 *   1. this same press, sent again, gets the collection it already made;
 *   2. the 24 hours since the host's last collection are checked;
 *   3. every share that is ready is locked, checked once more, and its
 *      transfer written down as "started", with the exact amounts.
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
    // Without the charge only for the helper's send to a host with an open account who is paid in her own name,
    // silent or not, once a share has waited 75 days in her own Stripe account (plans/78, piece 2e). Only with the
    // helper's own last question (`onlyIf`). The date a customer paid never changes, and that question asks it again
    // below, with everything locked. (Whether such a share is really among those this collection sends is asked
    // further down, once they are known.) Every other collection takes the usual charge, like a host's own press:
    // the helper's for a silent host and for one who deleted her account, and the founder's for a closed account
    // (plans/79, decision 8).
    const byHelper = input.startedBy === null && input.onlyIf !== undefined;
    const waited = byHelper && Boolean(input.noCharge) && !person?.closedAt && waitedLongEnough(await oldestOwnAccountShare(tx, input.hostId), input.now ?? new Date());
    if (input.noCharge && !waited) throw new MoneyError(CHARGE_APPLIES);
    // An account its owner deleted is the helper's alone (uncollected.ts): it waits for every transfer without its
    // answer, and tells her by email. So her own press that arrives after she deleted
    // (Stripe was being asked meanwhile) is refused, and so is the founder's final collection.
    if (person?.deletedAt && input.startedBy !== null) throw new MoneyError(DELETED_ACCOUNT);
    // And her own press on an account the founder closed meanwhile is refused too: a closed account's money is
    // sent by the founder's final collection.
    if (person?.closedAt && input.startedBy === input.hostId) throw new MoneyError(CLOSED_ACCOUNT);
    // And the founder's final collection on an account that was opened again meanwhile: an open account's host
    // collects for herself.
    if (!person?.closedAt && input.startedBy !== null && input.startedBy !== input.hostId) throw new MoneyError(HOST_COLLECTS);
    const [host] = await tx.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, input.hostId)).for("update");
    // The moment of acceptance is read here, with the host's row locked, not when the press arrived:
    // the 24 hours until the next collection are counted from it.
    const now = input.now ?? new Date();

    const [same] = await tx.select().from(schema.collections).where(eq(schema.collections.id, input.collectionId));
    if (same) {
      if (same.hostId !== input.hostId) throw new MoneyError(NOT_VALID);
      return { existing: true, started: [] };
    }

    if (!host?.stripeAccountId || !host.payoutsReady) {
      throw new MoneyError(COLLECT_REFUSALS.payout);
    }
    const destination = host.stripeAccountId;

    const [last] = await tx
      .select({ acceptedAt: schema.collections.acceptedAt })
      .from(schema.collections)
      .where(eq(schema.collections.hostId, input.hostId))
      .orderBy(desc(schema.collections.acceptedAt))
      .limit(1);
    const again = canCollectAgainAt(last?.acceptedAt ?? null);
    if (again && now < again) throw new MoneyError(COLLECT_REFUSALS.tooSoon);

    if (await disputeMessageWaiting(tx)) throw new MoneyError(DISPUTE_MESSAGE_WAITING);

    // Lock every share that might be taken, always in the same order, then judge each as it stands now.
    const candidates = await tx
      .select({ id: schema.payments.id, callId: schema.payments.callId, monthId: schema.payments.monthId, contributionPaymentId: schema.payments.contributionPaymentId, contributionId: schema.contributions.id, contributorId: schema.contributions.contributorId })
      .from(schema.payments)
      .leftJoin(schema.calls, eq(schema.calls.id, schema.payments.callId))
      .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.payments.monthId))
      .leftJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
      .leftJoin(schema.contributionPayments, eq(schema.contributionPayments.id, schema.payments.contributionPaymentId))
      .leftJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
      .where(and(sql`${hostOfPayment} = ${input.hostId}`, UNSENT, lte(schema.payments.transferDueAt, now)))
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
    for (const contributorId of contributorIds) await lockPair(tx, contributorId, input.hostId);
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
      if (notAsked.has(contributorId) || (await pairOutcomeUnknown(tx, contributorId, input.hostId))) {
        for (const c of candidates) if (c.contributorId === contributorId) waitingPairs.add(c.id);
      } else {
        // Counted at this moment, with every lock held, not at the one this step began: a taking that left the 30
        // days while this step waited no longer counts.
        await countPair(tx, contributorId, input.hostId, freshNow(now));
      }
    }
    // Read again: the count may have moved a share's date later.
    if (contributorIds.length > 0) locked = await tx.select().from(schema.payments).where(inArray(schema.payments.id, locked.map((p) => p.id))).orderBy(schema.payments.id);
    const judged = await heldBackNow(tx, locked, now, waitingPairs);
    const ready = locked
      .filter((p) => p.status === "charged" && (p.transferStatus === "not_due" || p.transferStatus === "due") && p.stripeChargeId)
      .filter((p) => judged.get(p.id) === null)
      .map((payment) => ({ payment, shareCents: currentSplit(payment).hostShareCents }))
      .filter((share) => share.shareCents > 0);

    // (Without the charge, any amount above nothing is collected, so "too little" is never the answer then. The
    // same for a closed account: 25 cents or less is sent whole, with a charge of zero. Nobody can sign in to it
    // and no new call adds to it, and a deleted account's wipe waits for every cent.)
    const amounts = collectionAmounts(ready.map((share) => ({ id: share.payment.id, shareCents: share.shareCents })), { noCharge: input.noCharge, wholeIfSmall: Boolean(person?.closedAt) });
    if (!amounts) {
      throw new MoneyError(ready.length === 0 ? COLLECT_REFUSALS.nothing : COLLECT_REFUSALS.tooLittle);
    }

    // Without the charge only because money has waited 75 days in her own Stripe account: then such a share must be
    // among those that are sent now. One that is stuck (held back for a refund request, say) does not make her other
    // earnings free of the charge, day after day.
    if (waited && !ready.some((share) => share.payment.sellerCountry !== null && waitedLongEnough(share.payment.chargedAt, now))) throw new MoneyError(CHARGE_APPLIES);
    // From the host's own Stripe account, one collection at a time: while an earlier one has a share without an
    // answer, its payment to the bank may already have left the account without the books saying so, and this one
    // would read that money as missing (own-account-collect.ts) and keep it back.
    if (ready.some((share) => share.payment.sellerCountry !== null) && (await unansweredCollectionsOf(tx, input.hostId)).length > 0) throw new MoneyError(COLLECT_REFUSALS.earlierUnfinished);

    // What only this starter asks for, now that it is known that something would be sent: the helper asks here
    // that its try is still open and that she is still a host it sends to (silent for 90 days, or deleted).
    const refusal = await input.onlyIf?.(tx, now);
    if (refusal) throw new MoneyError(refusal);

    // (Who started it is worked out by the database from who pressed: nobody is the helper.)
    await tx.insert(schema.collections).values({ id: input.collectionId, hostId: input.hostId, startedBy: input.startedBy, acceptedAt: now });
    const started: StartedTransfer[] = [];
    for (const [index, { payment }] of ready.entries()) {
      const { amountCents, payoutFeeCents } = amounts[index];
      // Money of a membership's month is grouped under the month, as its charge is; a contribution's share under
      // its contribution's payment; a card payment under its call.
      // (A payment made in the host's name is already in the host's own Stripe account: its share is paid from there
      // to the host's bank, not sent from Connect. Written down with the action, so every later step knows.)
      const params: TransferParams = { amountCents, payoutFeeCents, destination, group: payment.monthId ?? payment.contributionPaymentId ?? payment.callId!, ...(payment.sellerCountry !== null ? { fromOwnAccount: true as const } : {}) };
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
        .values({ collectionId: input.collectionId, paymentId: payment.id, operationId: operation.operationId, amountCents, payoutFeeCents });
      started.push({ ...operation, paymentId: payment.id });
    }
    return { existing: false, started };
  });
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

/**
 * A share so small that the collection charge takes all of it: nothing goes to
 * Stripe for it. It counts as sent only once another share of its collection
 * has gone through, because a collection in which nothing went through carries
 * no charge. Returns false while that cannot be known yet.
 */
export async function settleEmptyShare(operation: { id: string; paymentId: string }, params: TransferParams): Promise<boolean> {
  const [item] = await db.select().from(schema.collectionItems).where(eq(schema.collectionItems.operationId, operation.id));
  // A transfer written down under the old weekly payday has no collection. There, an empty share was simply recorded.
  let others = ["succeeded"];
  if (item) {
    const rows = await db
      .select({ status: schema.moneyOperations.status })
      .from(schema.collectionItems)
      .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
      .where(and(eq(schema.collectionItems.collectionId, item.collectionId), ne(schema.collectionItems.operationId, operation.id)));
    others = rows.map((row) => row.status);
  }
  if (others.includes("succeeded")) {
    await finishOperation(operation.id, operation.paymentId, "nothing-to-send", (payment, tx) => applyTransferSent(payment, params, null, tx));
    return true;
  }
  if (others.includes("started")) return false;
  await failOperation(operation.id, operation.paymentId, "Nothing else in this collection went through, so its charge was not taken.");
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
 * For a host who is paid in the host's own name: why Stripe could not pay what is ready to her bank right now.
 * Either Stripe has not yet made all of that money available in her own Stripe account, or what would be paid
 * after the charge is less than the smallest amount Stripe pays to a bank in her country. Null for every other
 * host, and when nothing of that kind is ready (the collection itself then says what is the matter).
 */
async function refusedAtStripe(hostId: string, now: Date, noCharge: boolean): Promise<string | null> {
  const ready = (await unsentEarnings(now, hostId)).filter((share) => share.heldBack === null && share.payment.sellerCountry !== null && share.own !== null);
  if (ready.length === 0) return null;
  const [host] = await db.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  if (!host?.accountId) return null;
  const total = ready.reduce((sum, share) => sum + share.own!.amount, 0);
  const paid = noCharge ? total : (wouldCollect(ready)?.own?.paid.amount ?? total);
  // The same look the sending takes as its last (own-account-collect.ts), so both judge alike: also what is missing
  // in the account after a take-back, which these earnings fill first.
  const look = await lookAtOwnAccount({ hostId, account: host.accountId, currency: ready[0].own!.currency, country: ready[0].payment.sellerCountry, own: total, charge: total - paid });
  return look.no === "not_available" ? COLLECT_REFUSALS.notAvailable : look.no === "below_minimum" ? COLLECT_REFUSALS.belowBankMinimum : look.no === "not_settled" ? COLLECT_REFUSALS.notSettled : null;
}

/**
 * One press of "Collect earnings". Throws MoneyError, with words for the
 * person, when there is no collection: then nothing was charged and the 24
 * hours were not used up.
 */
export async function collectEarnings(input: CollectionInput): Promise<void> {
  if (!UUID.test(input.collectionId)) throw new MoneyError(NOT_VALID);
  // Her own press is a sign of life, whether or not anything can be collected (plans/79-silent-host-is-sent-her-earnings.md).
  // A collection the founder or the helper starts is not.
  if (input.startedBy === input.hostId) await noteHostActiveQuietly(input.hostId, input.now);
  const [known] = await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, input.collectionId));
  // Never trust the saved "ready" flag when money is about to move: ask Stripe now.
  if (!known) await refreshPayoutsReady(input.hostId);
  // A host who is paid in the host's own name (plans/78, piece 2d): Stripe must have made the money available in
  // her own Stripe account. Asked before anything is accepted, so a "not yet" costs her nothing and no 24 hours.
  if (!known) {
    const refusal = await refusedAtStripe(input.hostId, input.now ?? new Date(), input.noCharge ?? false);
    // (Unless this same press arrived twice and its other copy has made the collection meanwhile: then that one
    // may already have paid, which is what this look at Stripe's balance saw. The collection stands.)
    if (refusal && (await db.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, input.collectionId))).length === 0) throw new MoneyError(refusal);
  }
  const accepted = await acceptCollection(input);
  await sendCollection(accepted.started, input.collectionId);
}

/**
 * The founder's final collection for a host whose account is closed and who can therefore not log
 * in to collect. Refused for an open account: that host collects for themselves. Refused for an account
 * its owner deleted: the helper sends what she left, by its own rules. Otherwise it is an
 * ordinary collection, to the host's own payout account, and the record says who pressed. It takes
 * the usual collection charge; 25 cents or less is sent whole (the Host Agreement, section 7.7).
 */
export async function collectForClosedHost(input: { collectionId: string; hostId: string; adminId: string; now?: Date }): Promise<void> {
  const [host] = await db.select({ closedAt: schema.user.closedAt, deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, input.hostId));
  if (!host) throw new MoneyError("Host not found.");
  if (!host.closedAt) throw new MoneyError(HOST_COLLECTS);
  // (Asked again, with her row held, when the collection is accepted.)
  if (host.deletedAt) throw new MoneyError(DELETED_ACCOUNT);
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
export type Earning = { payment: Payment; call: Call | null; month: MembershipMonth | null; project: string | null; tip: { callId: string; callStartsAt: Date | null } | null; hostId: string; shareCents: number; heldBack: HeldBack | null; /** For a payment made in the host's name: the same share in the host's own money, as it stands in the host's Stripe account. */ own: OwnMoney | null };

/** The call a tip was given for: a second look at `calls`, beside the call a payment itself is for. */
const tipCalls = alias(schema.calls, "tip_calls");

/** Every share that was charged and not yet sent: one host's, or everybody's for the founder. */
export async function unsentEarnings(now: Date, hostId?: string): Promise<Earning[]> {
  const rows = await db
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
    if (!unknownFor.has(pair)) unknownFor.set(pair, await pairOutcomeUnknown(db, row.contributorId, row.hostId));
    if (unknownFor.get(pair)) waitingPairs.add(row.payment.id);
  }
  const judged = await heldBackNow(db, rows.map((row) => row.payment), now, waitingPairs);
  // A payment made in the host's name whose whole part was taken back out of the host's own Stripe account after a
  // lost dispute (plans/78, parts 3b and 4c): nothing of it is left to wait for, so it is not listed as waiting.
  const stillThere = rows.filter(({ payment }) => !(payment.sellerCountry !== null && payment.hostNetAmount === 0));
  return stillThere.map(({ payment, call, month, project, hostId: owner, kind, tipCallId, tipCallStartsAt }) => ({
    payment,
    call,
    month,
    project,
    tip: kind === "tip" && tipCallId ? { callId: tipCallId, callStartsAt: tipCallStartsAt } : null,
    hostId: owner,
    shareCents: currentSplit(payment).hostShareCents,
    heldBack: judged.get(payment.id) ?? null,
    // (Not while the host's side is still to be set right after a refund: the amount written down is then the one from before it.)
    own: payment.hostNetAmount !== null && payment.hostCurrency !== null && payment.refundedCents <= (payment.hostSideRefundedCents ?? 0) ? { amount: payment.hostNetAmount, currency: payment.hostCurrency } : null,
  }));
}

/** What pressing the button now would send, after the collection charge. Null when there would be no collection. */
export function wouldCollect(ready: Earning[]): { sendCents: number; feeCents: number; /** For a host who is paid in the host's own name: about what the charge comes to in her own money, and about what her bank is paid. */ own: { fee: OwnMoney; paid: OwnMoney } | null } | null {
  const amounts = collectionAmounts(ready.map((e) => ({ id: e.payment.id, shareCents: e.shareCents })));
  if (!amounts) return null;
  const feeCents = amounts.reduce((sum, a) => sum + a.payoutFeeCents, 0);
  // The charge in the host's own money, at the rate of the share that carries it (own-account-collect.ts takes it so).
  const total = ownMoneySum(ready);
  const carrier = ready.find((e) => e.payment.id === amounts.find((a) => a.payoutFeeCents > 0)?.id)?.payment;
  const fee = total && carrier?.chargedCents && carrier.hostArrivedAmount ? inOwnMoney(feeCents, { chargedCents: carrier.chargedCents, arrivedAmount: carrier.hostArrivedAmount }) : null;
  return {
    sendCents: amounts.reduce((sum, a) => sum + a.amountCents, 0),
    feeCents,
    own: total && fee !== null ? { fee: { amount: fee, currency: total.currency }, paid: { amount: total.amount - fee, currency: total.currency } } : null,
  };
}

export type CollectionView = {
  id: string;
  acceptedAt: Date;
  /** Sent to the host's Stripe account, after the collection charge. */
  sentCents: number;
  /** The collection charge that was really taken. */
  feeCents: number;
  /** Written down, with no clear answer from Stripe yet. */
  checkingCents: number;
  /** The collection charge carried by shares with no clear answer yet: not known to be taken or not. */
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
};

/** One collection as it stands now: what was sent, what is being checked, what Stripe refused. */
export async function viewOfCollection(collection: Pick<Collection, "id" | "acceptedAt" | "startedAs"> & Partial<Pick<Collection, "ownAmount" | "ownCurrency" | "ownKeptAmount" | "ownCameBackAt">>, reader: Reader = db): Promise<CollectionView> {
  const items = await reader
    .select({ amountCents: schema.collectionItems.amountCents, payoutFeeCents: schema.collectionItems.payoutFeeCents, status: schema.moneyOperations.status })
    .from(schema.collectionItems)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
    .where(eq(schema.collectionItems.collectionId, collection.id));
  const paidOwn = collection.ownAmount != null && collection.ownCurrency != null ? ownMoneyText({ amount: collection.ownAmount, currency: collection.ownCurrency }) : null;
  const keptOwn = collection.ownKeptAmount && collection.ownCurrency != null ? ownMoneyText({ amount: collection.ownKeptAmount, currency: collection.ownCurrency }) : null;
  const view: CollectionView = { id: collection.id, acceptedAt: collection.acceptedAt, sentCents: 0, feeCents: 0, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: collection.startedAs, paidOwn, keptOwn, nothingToBank: collection.ownAmount === 0, cameBack: Boolean(collection.ownCameBackAt) };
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
  return view;
}

/** The host's latest collection, as it stands now, and when they can collect again. */
export async function lastCollectionOf(hostId: string): Promise<{ last: CollectionView; againAt: Date } | null> {
  const [last] = await db
    .select()
    .from(schema.collections)
    .where(eq(schema.collections.hostId, hostId))
    .orderBy(desc(schema.collections.acceptedAt))
    .limit(1);
  if (!last) return null;
  return { last: await viewOfCollection(last), againAt: canCollectAgainAt(last.acceptedAt)! };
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
    .where(and(sql`${hostOfPayment} = ${hostId}`, UNSENT, isNotNull(schema.payments.sellerCountry)));
  return row?.oldest ?? null;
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
    .where(and(UNSENT, isNotNull(schema.payments.sellerCountry), lte(schema.payments.chargedAt, paidBy)));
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
 * When each collection of this host was accepted that has a share whose transfer has no answer yet. Such a
 * collection may turn out to have gone through, so the next collection for a host who deleted her account waits
 * for every one of them. (There are never many: an unanswered transfer is settled within about a day.) A share
 * that only carries the collection charge (nothing is sent for it) counts too.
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

/** When this host's latest collection of any kind was accepted: her 24 hours count from it. */
export async function lastAcceptedAt(reader: Reader, hostId: string): Promise<Date | null> {
  const [row] = await reader.select({ acceptedAt: schema.collections.acceptedAt }).from(schema.collections).where(eq(schema.collections.hostId, hostId)).orderBy(desc(schema.collections.acceptedAt)).limit(1);
  return row?.acceptedAt ?? null;
}
