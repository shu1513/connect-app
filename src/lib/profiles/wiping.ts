/**
 * Removing a person's details after they deleted their own account
 * (plans/45-phone-apps/19c-wiping-an-account.md; its revisions of 30 November 2026 are what is built).
 *
 * Ben deleted his account. From 29 days later the helper looks at him once a day:
 *
 *   1. It asks afresh what is still open for him (`stillOpenFor`): a payment that is not finished, a
 *      bank dispute, money a host owes back, a line on the founder's list "Owed by hand", and so on.
 *   2. It removes everything that no open case needs, in one database step: his sign-ins, his host
 *      page, his follows, his notes, the messages he wrote, and the rest. A call's or a payment's own
 *      records (the booking note, the refund texts, the proof sent to a bank, the emails filed under
 *      it) stay only while a case about THAT payment is open; they go at the first round after it has
 *      closed, whatever else is open. "Open" is also what the timers call open about a call
 *      (plans/81-do-not-delete-yet.md): a report about it that staff have not closed, and a bank
 *      dispute about the membership month it was paid from. And a refund request or a report that
 *      staff keep for a case keeps its texts and its emails; a mark holds that one record, never
 *      his name or his address.
 *   3. It asks Stripe to remove the pictures of his ID checks (always) and his customer record with
 *      its saved cards (unless a payment of his as a customer is not finished). Each is ticked off by
 *      deleting our own row with Stripe's reference, and only once Stripe has confirmed.
 *   4. When nothing at all is kept for a case any more, his cards are confirmed gone and the request
 *      to remove his ID pictures has reached Stripe, one last database step replaces his name and
 *      his email address, writes "finished", and queues the last email to the address as it was,
 *      once. Staff's notes about him go in the same step. (Stripe can take days to finish removing ID pictures. His name and address do not wait
 *      for that: our row with Stripe's reference waits on its own, and a later round removes it.)
 *
 * The one rule behind the list in step 2: afterwards nothing in the database says who the person
 * was. Records of what happened stay and point to an emptied account. Rows that only hold numbers
 * and dates are not touched: calls, money, ratings (a closed account's rating does not count, so no
 * average moves a second time), blocks made against the person, acceptances of the legal documents.
 *
 * Never touched, whatever is open (the privacy page says so): a picture that was removed and
 * reported, with its bytes; reports by or about the person, with what they captured; the founder's
 * own record of actions; and "do not email this address".
 *
 * Every step can be run again: each asks for something that is still to remove.
 */
import { randomUUID } from "node:crypto";
import { and, count, eq, inArray, isNotNull, isNull, lte, ne, notExists, notInArray, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, Payment } from "@/db/schema";
import { openOwedByHandOf } from "@/lib/disputes/owed-by-hand";
import { leftForThePass } from "@/lib/disputes/takeback";
import { errorSummary, queueEmail } from "@/lib/email";
import { openFourteenDayRequests } from "@/lib/membership/fourteen-days";
import { currentSplit } from "@/lib/payments/actions";
import { stripe } from "@/lib/payments/stripe";
import { oneOf } from "@/lib/one-of";
import { needsAnAnswer, requestViewOf } from "@/lib/refunds/requests";
import { emptiedEmail, notEmptiedYet } from "@/lib/retention";
import { ofAMarkedRecord, ofANeededRecord, openAbout, stillNeeded, type StillNeeded } from "@/lib/still-needed";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { receiverLanguages } from "@/lib/receiver-language";
import { removedEmail, WIPE_FROM_DAYS } from "./delete-words";
import { deletingEmailSaid } from "./email-said";
import { DELETED_NAME, DELETED_PROJECT } from "./wiped-names";
import { APP_NAME } from "@/lib/home/app-name";
import { MESSAGE_REMOVED } from "@/lib/home/messages-words";

const DAY_MS = 24 * 3_600_000;
/**
 * What stands in place of a message "From Connect" to somebody else that was about the person. The one text of
 * src/lib/home/messages-words.ts, which the pages that show a message know it by: saved in English, as it always was.
 */
export { MESSAGE_REMOVED };
/** The start of the last email's key; the account's own number follows. The round after finds the email by it and empties it once it is sent. */
export const LAST_EMAIL_KEY = "account-wiped:";

type Reader = Pick<typeof db, "select">;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** From when the helper's round takes an account its owner deleted at this moment. */
export const wipeFrom = (deletedAt: Date): Date => new Date(deletedAt.getTime() + WIPE_FROM_DAYS * DAY_MS);

// ---------------------------------------------------------------------------
// What is still open
// ---------------------------------------------------------------------------

export type OpenCase = {
  /** Why the person's details cannot all go yet, in plain words, for the founder's list. */
  why: string;
  /**
   * The record the case is about, and never more than that one payment: "call:<id>", "month:<id>" (one month of a
   * membership), "gift:<id>" (one payment of a contribution or a tip) or "membership:<id>" (a request about the
   * membership itself). That record's own texts and emails are kept while the case is open; another month's, or
   * another payment's of the same contribution, are not. Null: about the person alone.
   */
  about: string | null;
  /** A payment of theirs as a customer is not finished: their customer record at Stripe, with its cards, is kept for it. */
  customerMoney?: boolean;
  /** A bank dispute over a payment of hers as a host: her shown name is kept, because the proof names her by it. */
  hostDispute?: boolean;
};

/** Everything of one person that a case can be about, and every number an email or a message about it can be filed under. */
type PersonFile = {
  userId: string;
  /** Who is the host and who the customer (or the member, or the giver) of each record. */
  hostOf: Map<string, string>;
  customerOf: Map<string, string>;
  calls: Array<{ id: string; startsAt: Date }>;
  callIds: string[];
  payments: Payment[];
  memberships: Membership[];
  months: Array<{ id: string; membershipId: string; status: string; dispute: string; problem: string | null }>;
  contributions: Array<{ id: string; projectId: string | null }>;
  contributionPayments: Array<{ id: string; contributionId: string; status: string; dispute: string; problem: string | null }>;
  disputes: Array<{ id: string; paymentId: string | null; monthId: string | null; contributionPaymentId: string | null; hostId: string; outcome: string | null }>;
  /** The record each payment, month and contribution's payment belongs to. */
  aboutPayment: Map<string, string>;
  aboutMonth: Map<string, string>;
  aboutContributionPayment: Map<string, string>;
  /** Each number with the record it belongs to; null for one that belongs to the person alone. */
  filed: Array<{ number: string; about: string | null }>;
};

async function fileOf(reader: Reader, userId: string): Promise<PersonFile> {
  const s = schema;
  const calls = await reader.select({ id: s.calls.id, hostId: s.calls.hostId, customerId: s.calls.customerId, startsAt: s.calls.startsAt }).from(s.calls).where(or(eq(s.calls.hostId, userId), eq(s.calls.customerId, userId)));
  const callIds = calls.map((call) => call.id);
  const memberships = await reader.select().from(s.memberships).where(or(eq(s.memberships.hostId, userId), eq(s.memberships.customerId, userId)));
  const membershipIds = memberships.map((membership) => membership.id);
  const months = await reader.select({ id: s.membershipMonths.id, membershipId: s.membershipMonths.membershipId, status: s.membershipMonths.status, dispute: s.membershipMonths.dispute, problem: s.membershipMonths.problem }).from(s.membershipMonths).where(inArray(s.membershipMonths.membershipId, membershipIds));
  const monthIds = months.map((month) => month.id);
  const contributions = await reader.select({ id: s.contributions.id, hostId: s.contributions.hostId, contributorId: s.contributions.contributorId, projectId: s.contributions.projectId }).from(s.contributions).where(or(eq(s.contributions.hostId, userId), eq(s.contributions.contributorId, userId)));
  const contributionIds = contributions.map((contribution) => contribution.id);
  const contributionPayments = await reader.select({ id: s.contributionPayments.id, contributionId: s.contributionPayments.contributionId, status: s.contributionPayments.status, dispute: s.contributionPayments.dispute, problem: s.contributionPayments.problem }).from(s.contributionPayments).where(inArray(s.contributionPayments.contributionId, contributionIds));
  const contributionPaymentIds = contributionPayments.map((payment) => payment.id);
  const payments = await reader.select().from(s.payments).where(or(inArray(s.payments.callId, callIds), inArray(s.payments.monthId, monthIds), inArray(s.payments.contributionPaymentId, contributionPaymentIds)));
  const paymentIds = payments.map((payment) => payment.id);
  const disputes = await reader
    .select({ id: s.disputes.id, paymentId: s.disputes.paymentId, monthId: s.disputes.monthId, contributionPaymentId: s.disputes.contributionPaymentId, hostId: s.disputes.hostId, outcome: s.disputes.outcome })
    .from(s.disputes)
    .where(or(inArray(s.disputes.paymentId, paymentIds), inArray(s.disputes.monthId, monthIds), inArray(s.disputes.contributionPaymentId, contributionPaymentIds)));

  const hostOf = new Map<string, string>();
  const customerOf = new Map<string, string>();
  const people = (about: string, hostId: string, customerId: string) => {
    hostOf.set(about, hostId);
    customerOf.set(about, customerId);
  };
  for (const call of calls) people(`call:${call.id}`, call.hostId, call.customerId);
  for (const membership of memberships) people(`membership:${membership.id}`, membership.hostId, membership.customerId);
  for (const contribution of contributions) people(`contribution:${contribution.id}`, contribution.hostId, contribution.contributorId);
  // One month, and one payment of a contribution or a tip, is a record of its own: a dispute over November's payment
  // keeps November's records and not October's.
  for (const month of months) people(`month:${month.id}`, hostOf.get(`membership:${month.membershipId}`)!, customerOf.get(`membership:${month.membershipId}`)!);
  for (const payment of contributionPayments) people(`gift:${payment.id}`, hostOf.get(`contribution:${payment.contributionId}`)!, customerOf.get(`contribution:${payment.contributionId}`)!);

  const aboutMonth = new Map(months.map((month) => [month.id, `month:${month.id}`]));
  const aboutContributionPayment = new Map(contributionPayments.map((payment) => [payment.id, `gift:${payment.id}`]));
  // A member's call is paid from a month: its payment belongs to the call, whose texts it is about.
  const aboutPayment = new Map(payments.map((payment) => [payment.id, payment.callId ? `call:${payment.callId}` : payment.monthId ? aboutMonth.get(payment.monthId)! : aboutContributionPayment.get(payment.contributionPaymentId!)!]));

  // Every number the email-writing files put into a key (booking/emails.ts, membership/emails.ts, refunds/emails.ts,
  // contributions, disputes/words, takeback, follows, the notices): the person's own, and those of their records.
  const filed: PersonFile["filed"] = [{ number: userId, about: null }];
  const file = <Row extends { id: string }>(rows: Row[], about: (row: Row) => string | null | undefined) => {
    for (const row of rows) filed.push({ number: row.id, about: about(row) ?? null });
  };
  file(calls, (call) => `call:${call.id}`);
  file(await reader.select({ id: s.bookings.id, callId: s.bookings.callId }).from(s.bookings).where(or(eq(s.bookings.hostId, userId), eq(s.bookings.customerId, userId))), (booking) => (booking.callId ? `call:${booking.callId}` : null));
  file(await reader.select({ id: s.callExtensions.id, callId: s.callExtensions.callId }).from(s.callExtensions).where(inArray(s.callExtensions.callId, callIds)), (extension) => `call:${extension.callId}`);
  file(await reader.select({ id: s.refundRequests.id, callId: s.refundRequests.callId }).from(s.refundRequests).where(inArray(s.refundRequests.callId, callIds)), (request) => `call:${request.callId}`);
  file(payments, (payment) => aboutPayment.get(payment.id));
  file(await reader.select({ id: s.refunds.id, paymentId: s.refunds.paymentId }).from(s.refunds).where(inArray(s.refunds.paymentId, paymentIds)), (refund) => aboutPayment.get(refund.paymentId));
  file(await reader.select({ id: s.hostDebts.id, paymentId: s.hostDebts.paymentId }).from(s.hostDebts).where(inArray(s.hostDebts.paymentId, paymentIds)), (debt) => aboutPayment.get(debt.paymentId));
  file(disputes, (dispute) => (dispute.paymentId ? aboutPayment.get(dispute.paymentId) : dispute.monthId ? aboutMonth.get(dispute.monthId) : aboutContributionPayment.get(dispute.contributionPaymentId!)));
  file(memberships, (membership) => `membership:${membership.id}`);
  file(months, (month) => `month:${month.id}`);
  file(await reader.select({ id: s.membershipInvitations.inviteId, membershipId: s.membershipInvitations.membershipId }).from(s.membershipInvitations).where(inArray(s.membershipInvitations.membershipId, membershipIds)), (invitation) => `membership:${invitation.membershipId}`);
  file(await reader.select({ id: s.membershipAgreements.id, membershipId: s.membershipAgreements.membershipId }).from(s.membershipAgreements).where(inArray(s.membershipAgreements.membershipId, membershipIds)), (agreement) => `membership:${agreement.membershipId}`);
  file(await reader.select({ id: s.membershipRefunds.id, monthId: s.membershipRefunds.monthId }).from(s.membershipRefunds).where(inArray(s.membershipRefunds.monthId, monthIds)), (refund) => aboutMonth.get(refund.monthId));
  for (const membership of memberships) for (const number of [membership.inviteId, membership.offerId, membership.moreOfferId]) if (number) filed.push({ number, about: `membership:${membership.id}` });
  file(contributions, (contribution) => `contribution:${contribution.id}`);
  file(contributionPayments, (payment) => `gift:${payment.id}`);
  file(await reader.select({ id: s.contributionRefunds.id, contributionPaymentId: s.contributionRefunds.contributionPaymentId }).from(s.contributionRefunds).where(inArray(s.contributionRefunds.contributionPaymentId, contributionPaymentIds)), (refund) => aboutContributionPayment.get(refund.contributionPaymentId));
  // Records that belong to the person alone, or that hold no case of their own.
  const projects = await reader.select({ id: s.projects.id }).from(s.projects).where(eq(s.projects.hostId, userId));
  file(projects, () => null);
  file(await reader.select({ id: s.projectPosts.id }).from(s.projectPosts).where(inArray(s.projectPosts.projectId, projects.map((project) => project.id))), () => null);
  file(await reader.select({ id: s.keptTimes.id }).from(s.keptTimes).where(or(eq(s.keptTimes.hostId, userId), eq(s.keptTimes.customerId, userId))), () => null);
  // Times proposed in place of a request (plans/131): their messages carry the proposal's number.
  file(await reader.select({ id: s.timeProposals.id }).from(s.timeProposals).where(or(eq(s.timeProposals.hostId, userId), eq(s.timeProposals.customerId, userId))), () => null);
  file(await reader.select({ id: s.conversations.id }).from(s.conversations).where(or(eq(s.conversations.hostId, userId), eq(s.conversations.customerId, userId))), () => null);
  file(await reader.select({ id: s.uncollectedTries.id }).from(s.uncollectedTries).where(eq(s.uncollectedTries.hostId, userId)), () => null);
  file(await reader.select({ id: s.payoutReturns.id }).from(s.payoutReturns).where(eq(s.payoutReturns.hostId, userId)), () => null);

  return { userId, hostOf, customerOf, calls: calls.map(({ id, startsAt }) => ({ id, startsAt })), callIds, payments, memberships, months, contributions: contributions.map(({ id, projectId }) => ({ id, projectId })), contributionPayments, disputes, aboutPayment, aboutMonth, aboutContributionPayment, filed };
}

/** Payment states in which money is still held on a card, or still to be held. */
const NOT_FINISHED = ["awaiting_payment", "held"];
const MONTH_NOT_FINISHED = ["to_pay", "held", "running", "closed"];
/** A take-back that is not over: with its notice, objected to, answered, being taken, or waiting for a person. */
const DEBT_NOT_OVER = ["told", "objected", "answered", "taking", "waiting"];

async function casesOf(file: PersonFile, now: Date): Promise<OpenCase[]> {
  const s = schema;
  const me = file.userId;
  const cases: OpenCase[] = [];
  const add = (why: string, about: string | null | undefined, flags: Pick<OpenCase, "customerMoney" | "hostDispute"> = {}) => {
    const record = about ?? null;
    if (!cases.some((one) => one.why === why && one.about === record)) cases.push({ why, about: record, ...flags });
  };
  /** The customer's own money: their customer record at Stripe is kept only for these. */
  const asCustomer = (about: string | undefined) => (about !== undefined && file.customerOf.get(about) === me ? { customerMoney: true } : {});
  const isHost = (about: string | undefined) => about !== undefined && file.hostOf.get(about) === me;
  const paymentIds = file.payments.map((payment) => payment.id);
  const monthIds = file.months.map((month) => month.id);
  const contributionPaymentIds = file.contributionPayments.map((payment) => payment.id);

  // What a bank took back for good: a month, a contribution's payment or a call's payment whose dispute was lost.
  const frozenForGood = new Set(file.months.filter((month) => month.dispute === "lost" && month.problem === null).map((month) => month.id));
  const lostAtBank = new Set(file.contributionPayments.filter((payment) => payment.dispute === "lost").map((payment) => payment.id));
  const lostCallPayments = new Set(file.disputes.filter((dispute) => dispute.outcome === "lost" && dispute.paymentId !== null).map((dispute) => dispute.paymentId!));
  const takenByBank = (payment: Payment) => lostCallPayments.has(payment.id) || (payment.monthId !== null && file.months.some((month) => month.id === payment.monthId && month.dispute === "lost")) || (payment.contributionPaymentId !== null && lostAtBank.has(payment.contributionPaymentId));

  // ---- A payment of theirs, on either side, that is not finished.
  for (const payment of file.payments) {
    const about = file.aboutPayment.get(payment.id);
    // (Member time set aside from a month the bank took back for good is frozen with that month, and holds nothing.)
    if (NOT_FINISHED.includes(payment.status) && !(payment.monthId !== null && frozenForGood.has(payment.monthId))) add("a payment for a call is not finished: money is held on a card, or is still to be taken or let go", about, asCustomer(about));
    // Earnings of hers that were never sent: any cent counts (the Host Agreement, section 7.7; part 19b). Hers alone:
    // the customer of that payment does not wait for a host to collect. A share of money a bank took back for good
    // is never sent (a collection holds it back for ever), so it holds nothing here.
    if (isHost(about) && payment.status === "charged" && ["not_due", "due"].includes(payment.transferStatus) && currentSplit(payment).hostShareCents > 0 && !takenByBank(payment)) add("earnings of this host have not been sent to her yet", about);
  }
  const unanswered = await db
    .select({ kind: s.moneyOperations.kind, paymentId: s.moneyOperations.paymentId, monthId: s.moneyOperations.monthId, contributionPaymentId: s.moneyOperations.contributionPaymentId })
    .from(s.moneyOperations)
    .where(and(eq(s.moneyOperations.status, "started"), or(inArray(s.moneyOperations.paymentId, paymentIds), inArray(s.moneyOperations.monthId, monthIds), inArray(s.moneyOperations.contributionPaymentId, contributionPaymentIds))));
  for (const operation of unanswered) {
    const about = operation.paymentId ? file.aboutPayment.get(operation.paymentId) : operation.monthId ? file.aboutMonth.get(operation.monthId) : file.aboutContributionPayment.get(operation.contributionPaymentId!);
    // A transfer is a collection of hers: it is the host's case alone.
    if (operation.kind === "transfer") {
      if (isHost(about)) add("a collection of this host has no answer from Stripe yet", about);
    } else add("Stripe has not answered yet about a payment", about, asCustomer(about));
  }
  for (const refund of await db.select({ paymentId: s.refunds.paymentId }).from(s.refunds).where(and(inArray(s.refunds.paymentId, paymentIds), eq(s.refunds.status, "in_progress")))) {
    const about = file.aboutPayment.get(refund.paymentId);
    add("a refund is on its way and has not arrived", about, asCustomer(about));
  }

  // ---- A bank dispute that is not closed, and money a host owes back that is not over.
  for (const dispute of file.disputes) {
    if (dispute.outcome !== null) continue;
    const about = dispute.paymentId ? file.aboutPayment.get(dispute.paymentId) : dispute.monthId ? file.aboutMonth.get(dispute.monthId) : file.aboutContributionPayment.get(dispute.contributionPaymentId!);
    add("a bank dispute is not closed", about, dispute.hostId === me ? { hostDispute: true } : {});
  }
  // What the helper's own pass still has to write down (takeback.ts): its selections are asked, and nothing else.
  // Asked BEFORE the take-backs that are written are read, below: a take-back the pass writes in between is then
  // either still missing here, or already there for the second look. The other order could miss it in both.
  const refundIds = paymentIds.length > 0 ? (await db.select({ id: s.refunds.id }).from(s.refunds).where(inArray(s.refunds.paymentId, paymentIds))).map((refund) => refund.id) : [];
  for (const left of await leftForThePass({ disputeIds: file.disputes.map((dispute) => dispute.id), refundIds })) {
    // A member's time given back after the host collected, on a month a lost bank dispute froze for good: its
    // pay-back to the member's card is owed and can never be sent, so the pass never looks at this refund, and it
    // would stay on the list for ever. It is over for this, like the frozen month itself: nothing more is paid.
    const monthId = left.refundId ? (file.payments.find((payment) => payment.id === left.paymentId)?.monthId ?? null) : null;
    if (left.refundId && monthId !== null && frozenForGood.has(monthId)) {
      const [payBack] = await db.select({ status: s.membershipRefunds.status }).from(s.membershipRefunds).where(eq(s.membershipRefunds.sourceKey, `giveback:${left.refundId}`));
      if (payBack?.status === "owed") continue;
    }
    add(left.why, file.aboutPayment.get(left.paymentId));
  }
  // (For both people of the payment: the customer's too, whose refund or dispute it came from. Her notice email
  // is filed under this payment, and her 14 days are counted from its delivery; the screen says "a payment you
  // were part of".)
  for (const debt of await db.select({ paymentId: s.hostDebts.paymentId }).from(s.hostDebts).where(and(inArray(s.hostDebts.paymentId, paymentIds), inArray(s.hostDebts.status, DEBT_NOT_OVER)))) {
    add("money the host owes back for a payment is not settled", file.aboutPayment.get(debt.paymentId));
  }

  // ---- A refund request that is not decided: judged as the founder's own list judges it. One on a call for which
  // nothing was charged in the end (a hold let go after a review) needs no answer, and holds nothing.
  for (const request of await db.select({ callId: s.refundRequests.callId }).from(s.refundRequests).where(and(inArray(s.refundRequests.callId, file.callIds), eq(s.refundRequests.status, "asked")))) {
    const call = file.calls.find((one) => one.id === request.callId);
    if (call && needsAnAnswer(await requestViewOf(call))) add("a refund request has no answer yet", `call:${request.callId}`);
  }

  // ---- Whatever else is still open about a call (plans/81-do-not-delete-yet.md, rule 1): a report about the call
  // that staff have not closed, or a bank dispute about the membership month the call was paid from. The timers'
  // own question (still-needed.ts), so the two cannot drift apart. A reason that is already on the list, in the
  // same words, is not written twice.
  for (const [callId, reasons] of await openAbout(file.callIds)) for (const why of reasons) add(why, `call:${callId}`);

  // ---- Memberships: a month that is not finished, a pay-back that has not arrived, a 14-day request on record.
  // A month that nothing but a lost bank dispute holds open is over for this: the bank took the payment back, nothing
  // more is paid, and the month stays frozen for good. One marked for the founder to settle stays open until then.
  for (const month of file.months) {
    const about = file.aboutMonth.get(month.id);
    if (MONTH_NOT_FINISHED.includes(month.status) && !frozenForGood.has(month.id)) add("a membership month is not finished", about, asCustomer(about));
  }
  for (const refund of await db.select({ monthId: s.membershipRefunds.monthId, status: s.membershipRefunds.status }).from(s.membershipRefunds).where(and(inArray(s.membershipRefunds.monthId, monthIds), inArray(s.membershipRefunds.status, ["owed", "at_stripe"])))) {
    // One that is only owed on a month the bank took back is never sent; one that is with Stripe is followed to its end.
    if (refund.status === "owed" && frozenForGood.has(refund.monthId)) continue;
    const about = file.aboutMonth.get(refund.monthId);
    add("money from a membership month is still to be paid back to the member's card", about, asCustomer(about));
  }
  for (const request of await openFourteenDayRequests(file.memberships, now)) {
    // About the membership itself, and about the month it was asked for.
    const month = file.memberships.find((membership) => membership.id === request.membershipId)?.fourteenMonthId;
    for (const about of [`membership:${request.membershipId}`, ...(month ? [`month:${month}`] : [])]) add('a request to cancel a membership within 14 days is on record and not settled (the page "Memberships")', about, asCustomer(about));
  }

  // ---- A contribution's or a tip's payment whose outcome at Stripe is not settled.
  for (const payment of file.contributionPayments) {
    const about = file.aboutContributionPayment.get(payment.id);
    if (["to_pay", "held"].includes(payment.status)) add("a contribution's or a tip's payment is not settled at Stripe yet", about, asCustomer(about));
    // Taken, and marked for a person to settle (Stripe took another amount than agreed, say): the money is not sorted
    // out, whatever the state says. It holds until the mark is taken off.
    else if (payment.status === "taken" && payment.problem !== null) add(`a contribution's or a tip's payment has a problem that ${APP_NAME} has to settle by hand (the projects page)`, about, asCustomer(about));
  }
  for (const refund of await db.select({ contributionPaymentId: s.contributionRefunds.contributionPaymentId, status: s.contributionRefunds.status }).from(s.contributionRefunds).where(and(inArray(s.contributionRefunds.contributionPaymentId, contributionPaymentIds), inArray(s.contributionRefunds.status, ["owed", "at_stripe"])))) {
    if (refund.status === "owed" && lostAtBank.has(refund.contributionPaymentId)) continue;
    const about = file.aboutContributionPayment.get(refund.contributionPaymentId);
    add("a refund of a contribution or a tip is on its way and has not arrived", about, asCustomer(about));
  }

  // ---- Earnings the helper has sent her, or is sending, and has not told her about yet (part 19b promises an email
  // each time): the email is written to her address, so the address waits for it.
  const [untold] = await db
    .select({ id: s.uncollectedTries.id })
    .from(s.uncollectedTries)
    .where(and(eq(s.uncollectedTries.hostId, me), or(isNull(s.uncollectedTries.outcome), and(eq(s.uncollectedTries.outcome, "collected"), isNull(s.uncollectedTries.toldAt)))))
    .limit(1);
  if (untold) add("earnings were sent to this host, or are being sent, and the email that tells her so is not written yet", null);

  // ---- An open line on the founder's list "Owed by hand" that names this person (part 19b). That is the whole rule.
  for (const line of await openOwedByHandOf(me)) add('a line on the list "Owed by hand" is open for this person', line.paymentId ? file.aboutPayment.get(line.paymentId) : null);

  return cases;
}

/**
 * Why this person's details cannot all be removed yet: each open case, with the record it is about. None means
 * nothing is kept for a case. Read afresh each time: a case that has closed is gone from the list.
 */
export async function stillOpenFor(userId: string, now: Date): Promise<OpenCase[]> {
  return casesOf(await fileOf(db, userId), now);
}

// ---------------------------------------------------------------------------
// The one database step: everything that no open case needs
// ---------------------------------------------------------------------------

/** Whether a key holds one of these numbers as one of its parts. (The parts of a key are set apart by colons.) */
function filedUnder(key: AnyColumn, numbers: string[]): SQL {
  if (numbers.length === 0) return sql`false`;
  // One value however many numbers there are; an id never holds a comma.
  return sql`exists (select 1 from regexp_split_to_table(${key}, ':') as part where part = any(string_to_array(${numbers.join(",")}, ',')))`;
}

/** The handle a host's page gets in place of her own. Her own is kept only while an email that holds the link to her page still waits to be sent. */
const MADE_UP_HANDLE = /^deleted_[0-9a-f]{32}$/;
/** A host's own handle, while her page still has it. (A handle is small letters, numbers and underscores, so it can stand in a pattern as it is.) */
const ownHandle = (profile: { handle: string } | undefined): string | null => (profile && !MADE_UP_HANDLE.test(profile.handle) ? profile.handle : null);
const linkTo = (handle: string): SQL => sql`${schema.emailOutbox.body} ~ ${`/(@|h/)${handle}([^a-z0-9_]|$)`}`;

/** The emails to this person or about them: to their address, filed under one of their numbers, or holding their address or the link to their page. */
function emailsOf(numbers: string[], address: string, handle: string | null): SQL | undefined {
  const mail = schema.emailOutbox;
  return or(
    eq(mail.to, address),
    filedUnder(mail.dedupeKey, numbers),
    // The whole address, never a part of a longer one ("al@example.com" inside "paul@example.com").
    sql`lower(${mail.body}) ~ ${`(^|[^a-z0-9._%+-])${address.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9.-]|\\.($|[^a-z0-9]))`}`,
    handle ? linkTo(handle) : undefined,
  );
}
const WAITING = ["queued", "sending"];

/**
 * Removes what no open case needs. Gives back how many emails to the person or about them are still waiting to be
 * sent: none is ever sent with its text removed, so those are emptied by a later round.
 */
async function removeInStep(tx: Tx, file: PersonFile, cases: OpenCase[], needed: StillNeeded, now: Date): Promise<{ done: boolean; waitingEmails: number }> {
  const s = schema;
  const me = file.userId;
  const [person] = await tx.select().from(s.user).where(eq(s.user.id, me)).for("update");
  if (!person || !person.deletedByOwnerAt || person.wipeFinishedAt) return { done: false, waitingEmails: 0 };
  const [profile] = await tx.select({ handle: s.hostProfiles.handle }).from(s.hostProfiles).where(eq(s.hostProfiles.userId, me));

  const held = new Set(cases.map((one) => one.about).filter((about): about is string => about !== null));
  const free = (about: string | undefined) => about === undefined || !held.has(about);
  const freeCallIds = file.callIds.filter((id) => free(`call:${id}`));
  const freePaymentIds = file.payments.filter((payment) => free(file.aboutPayment.get(payment.id))).map((payment) => payment.id);
  const freeContributionPaymentIds = file.contributionPayments.filter((payment) => free(`gift:${payment.id}`)).map((payment) => payment.id);
  const freeDisputeIds = file.disputes.filter((dispute) => free(dispute.paymentId ? file.aboutPayment.get(dispute.paymentId) : dispute.monthId ? file.aboutMonth.get(dispute.monthId) : file.aboutContributionPayment.get(dispute.contributionPaymentId!))).map((dispute) => dispute.id);

  // ---- Emails, first: found by the address and the handle as they still are. Every email to their address, every
  // email filed under their own number or the number of a record of theirs, and every email whose text holds their
  // address or the link to their page: emptied the way the clean-up by age empties one, once it is sent or given up,
  // unless its record belongs to a case that is still open. No email is ever searched for a first name.
  const mail = s.emailOutbox;
  const address = person.email.trim().toLowerCase();
  const numbers = file.filed.map((one) => one.number);
  const ofAnOpenCase = file.filed.filter((one) => one.about !== null && held.has(one.about)).map((one) => one.number);
  const handle = ownHandle(profile);
  const theirs = emailsOf(numbers, address, handle);
  // Nor an email of a refund request, a report or a bank dispute that the timers must leave alone right now
  // (plans/81-do-not-delete-yet.md): an email follows its record. One that staff keep for a case is asked for in
  // the statement itself, since a mark can be switched on at any moment. Such an email keeps the address it was
  // sent to; once its record is no longer needed, the clean-up by age empties it.
  await tx
    .update(mail)
    .set(emptiedEmail())
    .where(and(inArray(mail.status, ["sent", "failed"]), notEmptiedYet(), theirs, sql`not ${filedUnder(mail.dedupeKey, ofAnOpenCase)}`, sql`not ${ofANeededRecord(mail.dedupeKey, needed)}`, sql`not ${ofAMarkedRecord(mail.dedupeKey)}`));
  const [{ waitingEmails }] = await tx.select({ waitingEmails: count() }).from(mail).where(and(inArray(mail.status, WAITING), theirs));
  // An email that holds the link to her page and still waits to be sent can only be found by her handle. So the
  // handle is replaced in the first round in which no such email waits (normally the very first), and not before.
  const [{ linkWaiting }] = handle ? await tx.select({ linkWaiting: count() }).from(mail).where(and(inArray(mail.status, WAITING), linkTo(handle))) : [{ linkWaiting: 0 }];

  // ---- Messages "From Connect". One to somebody else that is filed under a record of this person (a host's
  // take-back notice names the customer) is found by its own key, also when its email was emptied by age long ago,
  // and its heading and text are replaced. While its email is still waiting to be sent, it is left as it is.
  const notes = s.messages;
  await tx
    .update(notes)
    .set({ subject: MESSAGE_REMOVED, body: MESSAGE_REMOVED, path: null })
    .where(
      and(
        ne(notes.userId, me),
        ne(notes.body, MESSAGE_REMOVED),
        filedUnder(notes.key, numbers),
        sql`not ${filedUnder(notes.key, ofAnOpenCase)}`,
        notExists(tx.select({ one: sql`1` }).from(mail).where(and(eq(mail.dedupeKey, notes.key), inArray(mail.status, WAITING)))),
      ),
    );
  // A message to somebody else that a time of hers had opened (plans/149-tell-me-when-a-time-opens.md) names her and
  // leads to her page. Its key holds only the number of the wait, which is gone, so it is found by that link, before
  // her handle is replaced.
  if (handle) {
    await tx
      .update(notes)
      .set({ subject: MESSAGE_REMOVED, body: MESSAGE_REMOVED, path: null })
      .where(and(ne(notes.userId, me), ne(notes.body, MESSAGE_REMOVED), sql`${notes.key} like 'time-wait:%'`, inArray(notes.path, [`/@${handle}`, `/h/${handle}`]), notExists(tx.select({ one: sql`1` }).from(mail).where(and(eq(mail.dedupeKey, notes.key), inArray(mail.status, WAITING))))));
  }
  // The person's own are deleted, each together with its email: a message and its email are a pair under one key
  // (messages.ts), so a message goes once its email no longer carries that key.
  await tx.delete(notes).where(and(eq(notes.userId, me), notExists(tx.select({ one: sql`1` }).from(mail).where(eq(mail.dedupeKey, notes.key)))));

  // ---- Rows that are deleted: sign-ins, the password and a Google sign-in, the two-step secret, one-time links.
  await tx.delete(s.session).where(eq(s.session.userId, me));
  await tx.delete(s.account).where(eq(s.account.userId, me));
  await tx.delete(s.twoFactor).where(eq(s.twoFactor.userId, me));
  await tx.delete(s.verification).where(or(eq(sql`lower(${s.verification.identifier})`, address), sql`position(${me} in ${s.verification.identifier}) > 0`, sql`position(${me} in ${s.verification.value}) > 0`));
  await tx.delete(s.rateLimit).where(sql`position(${me} in ${s.rateLimit.key}) > 0`);
  // The phones and what waits for them; tries at proving an account by signing in.
  await tx.delete(s.phoneNotices).where(eq(s.phoneNotices.userId, me));
  await tx.delete(s.appPhones).where(eq(s.appPhones.userId, me));
  await tx.delete(s.appSignInAttempts).where(eq(s.appSignInAttempts.userId, me));
  // A connected calendar (plans/145, part 3): our copy of the key, the entries we wrote down, and the tries at
  // connecting from the phone app. Nothing is asked of Google here: the account's coming calls were cancelled when
  // it was closed, and the helper's round took their entries out of the calendar then.
  await tx.delete(s.calendarEntries).where(eq(s.calendarEntries.userId, me));
  await tx.delete(s.calendarConnections).where(eq(s.calendarConnections.userId, me));
  await tx.delete(s.calendarConnectTries).where(eq(s.calendarConnectTries.userId, me));
  // Social accounts and the tries at proving them; the photo's tries, and a photo that is not locked (the closing
  // deleted it already). A photo the founder locked for a report is never touched.
  await tx.delete(s.socialAccounts).where(eq(s.socialAccounts.userId, me));
  await tx.delete(s.bioChecks).where(eq(s.bioChecks.userId, me));
  await tx.delete(s.hostPhotoTries).where(eq(s.hostPhotoTries.userId, me));
  await tx.delete(s.hostPhotos).where(and(eq(s.hostPhotos.userId, me), isNull(s.hostPhotos.lockedAt)));
  // The calendar, and a host's offer of a membership.
  await tx.delete(s.weeklyHours).where(eq(s.weeklyHours.hostId, me));
  await tx.delete(s.dayHours).where(eq(s.dayHours.hostId, me));
  await tx.delete(s.hostCalendars).where(eq(s.hostCalendars.userId, me));
  await tx.delete(s.membershipOffers).where(eq(s.membershipOffers.hostId, me));
  // The totals of visits to her page (plans/72-page-visits.md, choice T): nobody is left who may read them.
  await tx.delete(s.pageVisitDays).where(eq(s.pageVisitDays.hostId, me));
  // Notes about customers (the notepad and the dated notes), follows and suggestions, in both directions; blocks the
  // person made (one made against them is another person's wish, and stays); request keys.
  await tx.delete(s.hostNotes).where(or(eq(s.hostNotes.hostId, me), eq(s.hostNotes.customerId, me)));
  await tx.delete(s.hostDatedNotes).where(or(eq(s.hostDatedNotes.hostId, me), eq(s.hostDatedNotes.customerId, me)));
  // A note for each call (plans/164, rule 14a): the ones she wrote, and every one a host wrote about a call with her.
  await tx.delete(s.hostCallNotes).where(or(eq(s.hostCallNotes.hostId, me), inArray(s.hostCallNotes.callId, tx.select({ id: s.calls.id }).from(s.calls).where(eq(s.calls.customerId, me)))));
  // Reminders (plans/158, plans/159): the ones she set, and every one another host set that she is on, whole, also
  // when other people are on it too (its words may name her). The people on a deleted reminder go with it. The old
  // column is asked too, for a row written by code of before plan 159 part 1 while that part went out.
  await tx.delete(s.checkIns).where(
    or(
      eq(s.checkIns.hostId, me),
      eq(s.checkIns.customerId, me),
      inArray(s.checkIns.id, tx.select({ id: s.checkInPeople.checkInId }).from(s.checkInPeople).where(eq(s.checkInPeople.customerId, me))),
    ),
  );
  // Whom she took off the row "Haven't called lately" (plans/158), and who took her off theirs.
  await tx.delete(s.notLatelyHidden).where(or(eq(s.notLatelyHidden.hostId, me), eq(s.notLatelyHidden.customerId, me)));
  // And the same for the row "Follow up" (plans/168).
  await tx.delete(s.followUpHidden).where(or(eq(s.followUpHidden.hostId, me), eq(s.followUpHidden.customerId, me)));
  await tx.delete(s.follows).where(or(eq(s.follows.followerId, me), eq(s.follows.hostId, me)));
  // The hours they wait for a time in, and everyone's who waits for them (plans/149): closing already removed them; this is the second look.
  await tx.delete(s.timeWaits).where(or(eq(s.timeWaits.customerId, me), eq(s.timeWaits.hostId, me)));
  await tx.delete(s.suggestionHides).where(or(eq(s.suggestionHides.viewerId, me), eq(s.suggestionHides.hostId, me)));
  await tx.delete(s.suggestionShows).where(or(eq(s.suggestionShows.viewerId, me), eq(s.suggestionShows.hostId, me)));
  await tx.delete(s.suggestionDays).where(eq(s.suggestionDays.viewerId, me));
  // The note of the last post whose name they pressed, and the notes of presses on her posts (plans/161-post-results.md).
  await tx.delete(s.postPresses).where(or(eq(s.postPresses.customerId, me), eq(s.postPresses.hostId, me)));
  // Her graph's numbers per day and her price changes (part 5 of the same plan): closing already removed them; this is the second look.
  await tx.delete(s.postRequestDays).where(eq(s.postRequestDays.hostId, me));
  await tx.delete(s.hostPriceChanges).where(eq(s.hostPriceChanges.hostId, me));
  await tx.delete(s.blocks).where(eq(s.blocks.blockerId, me));
  await tx.delete(s.spentRequestKeys).where(eq(s.spentRequestKeys.customerId, me));
  // The messages this person wrote to a host or a customer. What the other person wrote is theirs, until its twelve
  // months; what is kept with a report is a copy of its own.
  await tx.delete(s.conversationMessages).where(eq(s.conversationMessages.senderId, me));
  // Requests that never became a call, with their card references. (One that is still at its card step or waiting
  // is ended by the booking helper first, and goes at a later round.)
  const neverCalls = (await tx.select({ id: s.bookings.id }).from(s.bookings).where(and(or(eq(s.bookings.hostId, me), eq(s.bookings.customerId, me)), isNull(s.bookings.callId), notInArray(s.bookings.stage, ["card", "paying", "waiting"])))).map((booking) => booking.id);
  await tx.delete(s.busyEntries).where(inArray(s.busyEntries.bookingId, neverCalls));
  await tx.delete(s.bookings).where(inArray(s.bookings.id, neverCalls));
  // Kept times, but for one a call was booked from: that call's request still points to it, and it holds a time and no word.
  await tx.delete(s.keptTimes).where(and(or(eq(s.keptTimes.hostId, me), eq(s.keptTimes.customerId, me)), notExists(tx.select({ one: sql`1` }).from(s.bookings).where(eq(s.bookings.keptTimeId, s.keptTimes.id)))));
  // Invitations never accepted: a membership that ended without a month, an agreement or a card.
  const neverJoined = (
    await tx
      .select({ id: s.memberships.id })
      .from(s.memberships)
      .where(
        and(
          or(eq(s.memberships.hostId, me), eq(s.memberships.customerId, me)),
          eq(s.memberships.status, "ended"),
          notExists(tx.select({ one: sql`1` }).from(s.membershipMonths).where(eq(s.membershipMonths.membershipId, s.memberships.id))),
          notExists(tx.select({ one: sql`1` }).from(s.membershipAgreements).where(eq(s.membershipAgreements.membershipId, s.memberships.id))),
          notExists(tx.select({ one: sql`1` }).from(s.membershipCards).where(eq(s.membershipCards.membershipId, s.memberships.id))),
        ),
      )
  ).map((membership) => membership.id);
  await tx.delete(s.membershipInvitations).where(inArray(s.membershipInvitations.membershipId, neverJoined));
  // The few words a host sent with an invitation (plans/195-invite-with-a-message.md) are hers and about him: on the
  // lines that stay (a membership that was joined), they go when either of the two leaves.
  await tx
    .update(s.membershipInvitations)
    .set({ message: null })
    .where(and(or(eq(s.membershipInvitations.hostId, me), eq(s.membershipInvitations.customerId, me)), isNotNull(s.membershipInvitations.message)));
  // The few words a host sent with her own "End membership" (plans/196-a-message-when-she-ends-a-membership.md): the same.
  await tx
    .update(s.memberships)
    .set({ endedNote: null })
    .where(and(or(eq(s.memberships.hostId, me), eq(s.memberships.customerId, me)), isNotNull(s.memberships.endedNote)));
  await tx.delete(s.memberships).where(inArray(s.memberships.id, neverJoined));

  // ---- Fields that are emptied; the row stays. A record of a call or a payment only once no case about it is open.
  await tx.update(s.bookings).set({ note: "" }).where(and(inArray(s.bookings.callId, freeCallIds), ne(s.bookings.note, "")));
  // A refund request that staff keep for a case ("There is a case, keep this") keeps its texts, whatever else goes:
  // the mark holds that one record. Its texts go by the yearly clean-up once staff say the case is over.
  await tx
    .update(s.refundRequests)
    .set({ note: "", summary: null, message: null })
    .where(
      and(
        inArray(s.refundRequests.callId, freeCallIds),
        sql`not ${oneOf(s.refundRequests.id, needed.requestIds)}`,
        sql`${s.refundRequests.keptSince} is null`,
        or(ne(s.refundRequests.note, ""), isNotNull(s.refundRequests.summary), isNotNull(s.refundRequests.message)),
      ),
    );
  await tx.update(s.refunds).set({ reason: null }).where(and(inArray(s.refunds.paymentId, freePaymentIds), isNotNull(s.refunds.reason)));
  // What a host typed when she gave a contribution or a tip back. (The founder's own words are the founder's record.)
  // The books carry the same words as the note of that refund's line (contributions/refund.ts): the note goes, the
  // line and its amount stay.
  const typedByHost = and(inArray(s.contributionRefunds.contributionPaymentId, freeContributionPaymentIds), eq(s.contributionRefunds.decidedBy, "host"));
  await tx
    .update(s.ledgerEntries)
    .set({ note: null })
    .where(and(inArray(s.ledgerEntries.contributionPaymentId, freeContributionPaymentIds), eq(s.ledgerEntries.kind, "customer_refund"), isNotNull(s.ledgerEntries.note), inArray(s.ledgerEntries.stripeRef, tx.select({ ref: s.contributionRefunds.stripeRefundId }).from(s.contributionRefunds).where(and(typedByHost, isNotNull(s.contributionRefunds.stripeRefundId))))));
  await tx.update(s.contributionRefunds).set({ reason: "" }).where(and(typedByHost, ne(s.contributionRefunds.reason, "")));
  // The raw copies of what the video service sent about this person in their calls can hold the name they were shown
  // under. The fields the time in the call is counted from are columns of their own, and stay.
  await tx.update(s.attendanceEvents).set({ payload: "" }).where(and(inArray(s.attendanceEvents.callId, freeCallIds), eq(s.attendanceEvents.participantIdentity, me), ne(s.attendanceEvents.payload, "")));
  // The stored words of proof sent to a bank, and a host's own words of an objection.
  await tx.update(s.disputes).set({ proof: null }).where(and(inArray(s.disputes.id, freeDisputeIds), isNotNull(s.disputes.outcome), isNotNull(s.disputes.proof)));
  await tx.update(s.hostDebts).set({ objection: null }).where(and(eq(s.hostDebts.hostId, me), inArray(s.hostDebts.paymentId, freePaymentIds), isNotNull(s.hostDebts.objection)));
  // The name on the ID. (The check's row goes once Stripe has confirmed that its pictures are removed: `askStripe`.)
  await tx.update(s.identityChecks).set({ verifiedName: null }).where(and(eq(s.identityChecks.userId, me), isNotNull(s.identityChecks.verifiedName)));
  // A host who was offered her ID choice about this person (plans/203-after-a-bad-call.md, part B) keeps when, and
  // no longer about whom: the Privacy Policy, section 2.2, says the number goes when that person's account is deleted.
  await tx.update(s.hostSettings).set({ idOfferAbout: null }).where(eq(s.hostSettings.idOfferAbout, me));

  // ---- The host page. Her country stays: her payout account at Stripe is tied to it, and money may still be sent
  // to her. Her shown name stays while a bank dispute over a payment of hers is open, because the proof names her
  // by it; everything else on the row goes at the first round (the handle: see above).
  if (person.wipedAt === null) {
    // (Her settings row stays, emptied: it holds the reference to her payout account at Stripe, which stays open.)
    // (With it, when her ID choice was offered to her and about whom: the Privacy Policy, section 2.2.)
    await tx.update(s.hostSettings).set({ freeCancelMinutes: 0, verifiedOnly: false, idOfferAbout: null, idOfferAt: null, updatedAt: now }).where(eq(s.hostSettings.userId, me));
    await tx
      .update(s.hostProfiles)
      .set({ about: "", pricePer15Cents: 0, topPricePer15Cents: null, hidden: true, unlisted: false, languages: [], sellerKind: null, decidedReason: null, updatedAt: now })
      .where(eq(s.hostProfiles.userId, me));
  }
  if (handle && linkWaiting === 0) {
    const madeUp = randomUUID().replace(/-/g, "");
    await tx.update(s.hostProfiles).set({ handle: `deleted_${madeUp}`, handleKey: `deleted${madeUp}`, updatedAt: now }).where(eq(s.hostProfiles.userId, me));
  }
  if (!cases.some((one) => one.hostDispute)) await tx.update(s.hostProfiles).set({ displayName: DELETED_NAME, updatedAt: now }).where(and(eq(s.hostProfiles.userId, me), ne(s.hostProfiles.displayName, DELETED_NAME)));

  // ---- Her projects. A picture that was removed and reported is never touched: its bytes, the post as it was when
  // it was locked (kept on the picture's own row) and its report all stay. Every other picture is deleted, and so is
  // every post but one a locked picture still hangs on; of that one the words go. A project nobody ever gave to, and
  // with no such post, is deleted whole; any other stays as an empty shell, because a payment still points to it.
  const projects = await tx.select({ id: s.projects.id }).from(s.projects).where(eq(s.projects.hostId, me));
  const projectIds = projects.map((project) => project.id);
  const postIds = (await tx.select({ id: s.projectPosts.id }).from(s.projectPosts).where(inArray(s.projectPosts.projectId, projectIds))).map((post) => post.id);
  const notLocked = (await tx.select({ id: s.projectPictures.id }).from(s.projectPictures).where(and(inArray(s.projectPictures.postId, postIds), ne(s.projectPictures.state, "locked")))).map((picture) => picture.id);
  await tx.delete(s.projectPictureFiles).where(inArray(s.projectPictureFiles.pictureId, notLocked));
  await tx.delete(s.projectPictures).where(inArray(s.projectPictures.id, notLocked));
  const stillHasPicture = tx.select({ one: sql`1` }).from(s.projectPictures).where(eq(s.projectPictures.postId, s.projectPosts.id));
  await tx.delete(s.projectPosts).where(and(inArray(s.projectPosts.id, postIds), notExists(stillHasPicture)));
  await tx.update(s.projectPosts).set({ text: "", links: "", hiddenNote: null, updatedAt: now }).where(and(inArray(s.projectPosts.id, postIds), or(ne(s.projectPosts.text, ""), ne(s.projectPosts.links, ""), isNotNull(s.projectPosts.hiddenNote))));
  await tx
    .delete(s.projects)
    .where(and(inArray(s.projects.id, projectIds), notExists(tx.select({ one: sql`1` }).from(s.contributions).where(eq(s.contributions.projectId, s.projects.id))), notExists(tx.select({ one: sql`1` }).from(s.projectPosts).where(eq(s.projectPosts.projectId, s.projects.id)))));
  // The name of a project stays while a case about a payment into it is open (the proof for a bank names it).
  const heldContributions = new Set(file.contributionPayments.filter((payment) => held.has(`gift:${payment.id}`)).map((payment) => payment.contributionId));
  const namedByACase = file.contributions.filter((contribution) => contribution.projectId !== null && heldContributions.has(contribution.id)).map((contribution) => contribution.projectId!);
  await tx.update(s.projects).set({ description: "", suggestedOnce: "", suggestedMonthly: "", updatedAt: now }).where(and(inArray(s.projects.id, projectIds), or(ne(s.projects.description, ""), ne(s.projects.suggestedOnce, ""), ne(s.projects.suggestedMonthly, ""))));
  await tx.update(s.projects).set({ name: DELETED_PROJECT, updatedAt: now }).where(and(inArray(s.projects.id, projectIds), notInArray(s.projects.id, namedByACase), ne(s.projects.name, DELETED_PROJECT)));

  // ---- The account's own row. Closed, deleted by its owner, paused or not, and when the terms were accepted all
  // stay. The name and the email address stay too, until nothing is open: every case needs a way to reach the person.
  await tx
    .update(s.user)
    .set({ image: null, timeZone: null, language: null, languageChosen: false, pausedReason: null, unsubscribeToken: null, twoFactorEnabled: false, wipedAt: person.wipedAt ?? now, updatedAt: now })
    .where(eq(s.user.id, me));
  return { done: true, waitingEmails };
}

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------

/** What is asked of Stripe. Each can be asked again safely. (The check script passes its own, to play Stripe not answering.) */
export type Outside = {
  /**
   * Asks Stripe to remove everything an ID check collected. "removed" only once Stripe says the removal is complete;
   * "asked" while Stripe has the request and is still at it (it can take days). It throws when Stripe could not be asked.
   */
  idCheckRemoved(stripeSessionId: string): Promise<"removed" | "asked">;
  /** Deletes the customer record, with its saved cards. True once it is gone at Stripe. */
  customerRemoved(stripeCustomerId: string): Promise<boolean>;
};

const notThere = (error: unknown): boolean => (error as { code?: unknown } | null)?.code === "resource_missing";

const atStripe: Outside = {
  async idCheckRemoved(sessionId) {
    const sessions = stripe().identity.verificationSessions;
    try {
      const session = await sessions.retrieve(sessionId);
      if (session.redaction?.status === "redacted") return "removed";
      // Asked before, and Stripe is still at it: a later round asks how it stands.
      if (session.redaction) return "asked";
      return (await sessions.redact(sessionId)).redaction?.status === "redacted" ? "removed" : "asked";
    } catch (error) {
      if (notThere(error)) return "removed";
      throw error;
    }
  },
  async customerRemoved(customerId) {
    try {
      return (await stripe().customers.del(customerId)).deleted === true;
    } catch (error) {
      // Asked before, and the answer was lost: "already deleted".
      if (notThere(error)) return true;
      throw error;
    }
  },
};

const CARDS_NOT_CONFIRMED = "Stripe has not confirmed yet that the customer record with its saved cards is deleted";
const ID_NOT_ASKED = "Stripe could not be asked yet to remove the pictures of an ID check";

/**
 * Asks Stripe, and ticks each reference off by deleting our own row once Stripe has confirmed. The pictures of an ID
 * check: always, no case needs them. The customer record with its cards: unless a payment of theirs as a customer is
 * not finished. Gives back, in words, what still holds the end: a customer record that is not confirmed as deleted,
 * and an ID check Stripe could not even be asked about. An ID check whose removal Stripe has taken and not completed
 * holds nothing: our row with its reference stays, and a later round asks how it stands.
 */
async function askStripe(userId: string, keepCustomer: boolean, outside: Outside): Promise<string[]> {
  const left: string[] = [];
  for (const check of await db.select({ id: schema.identityChecks.id, stripeSessionId: schema.identityChecks.stripeSessionId }).from(schema.identityChecks).where(eq(schema.identityChecks.userId, userId))) {
    const answer = await outside.idCheckRemoved(check.stripeSessionId).catch((error) => {
      console.error(`[wiping] Stripe could not be asked to remove an ID check of ${userId} (${errorSummary(error)}); will retry`);
      return "not_asked" as const;
    });
    if (answer === "removed") await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, check.id));
    else if (answer === "not_asked") left.push(ID_NOT_ASKED);
  }
  // The cards the person kept in their account (plans/121-saved-cards.md) leave their list: none is used again,
  // and each is deleted at Stripe once nothing names it (or right here, with the customer record).
  await db.update(schema.savedCards).set({ removedAt: new Date() }).where(and(eq(schema.savedCards.userId, userId), isNull(schema.savedCards.removedAt)));
  const [customer] = await db.select().from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, userId));
  if (customer && !keepCustomer) {
    const removed = await outside.customerRemoved(customer.stripeCustomerId).catch((error) => {
      console.error(`[wiping] Stripe could not be asked to delete the customer record of ${userId} (${errorSummary(error)}); will retry`);
      return false;
    });
    if (removed) {
      await db.delete(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, userId));
      // Deleting the customer record at Stripe deleted every card with it.
      await db.update(schema.savedCards).set({ deletedAt: new Date() }).where(and(eq(schema.savedCards.userId, userId), isNull(schema.savedCards.deletedAt)));
    } else left.push(CARDS_NOT_CONFIRMED);
  }
  return left;
}

// ---------------------------------------------------------------------------
// One person, and the daily round
// ---------------------------------------------------------------------------

/** For check scripts only: these accounts and no others, and (where given) a Stripe of the script's own. */
export type OnlyThese = { userIds: string[]; outside?: Outside };

/**
 * One round for one person: an account marked "deleted by its owner", not finished, from 29 days after the mark.
 * "not_due": nothing was done. "kept": what no open case needs is removed, and something is still kept. "finished":
 * the name and the address are gone too, and the last email is written.
 */
export async function wipe(userId: string, now: Date, outside: Outside = atStripe): Promise<"not_due" | "kept" | "finished"> {
  const [person] = await db.select({ deletedAt: schema.user.deletedByOwnerAt, finishedAt: schema.user.wipeFinishedAt, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, userId));
  if (!person?.deletedAt || person.finishedAt || now < wipeFrom(person.deletedAt)) return "not_due";
  // The last email is written in the person's language (plans/171, part 5), and the step below empties that
  // language with the rest of their row. So it is asked for HERE, before anything is removed, and carried to where
  // the email is written. (In a later round, after a case kept the account open, the row has no language any
  // more, and the email is English.)
  const language = await receiverLanguages().of(person);
  // What is open is read with the person's row held, as the last step below reads it: a report by or about the
  // person, or a bank dispute, names them, and waits for this row before it can be written. So it is either seen
  // here, and its call is left whole, or it is written after this step. (Read before the row was held, a report made
  // in that moment would have found its call's note and refund texts already removed.)
  const step = await db.transaction(async (tx) => {
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    const file = await fileOf(tx, userId);
    const open = await casesOf(file, now);
    return { ...(await removeInStep(tx, file, open, await stillNeeded(), now)), cases: open };
  });
  if (!step.done) return "not_due";
  const { cases } = step;
  // Stripe is asked before anything says "done".
  const notConfirmed = await askStripe(userId, cases.some((one) => one.customerMoney), outside);
  if (cases.length > 0 || step.waitingEmails > 0 || notConfirmed.length > 0) return "kept";

  // Nothing at all is kept for a case any more, the cards are confirmed gone, and Stripe has the request for every ID
  // check: the name and the address go, "finished" is written, and the last email is queued to the address as it
  // was. One step, so it happens once.
  const finished = await db.transaction(async (tx) => {
    const [fresh] = await tx.select().from(schema.user).where(eq(schema.user.id, userId)).for("update");
    if (!fresh?.deletedByOwnerAt || fresh.wipeFinishedAt) return false;
    // A customer record that is back (it should never be) holds everything: the next round deals with it.
    const [customer] = await tx.select({ userId: schema.stripeCustomers.userId }).from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, userId)).limit(1);
    if (customer) return false;
    // What is open is read again here, with the person's row held: a bank dispute, a line "Owed by hand" or anything
    // else that was recorded for them since the first look (Stripe was being asked in between) keeps their name and
    // address, and the next round deals with it. A record that names the person waits for this row before it can
    // be written, so it is either seen here or written after this step, as one that arrives after the removal.
    if ((await casesOf(await fileOf(tx, userId), now)).length > 0) return false;
    // The same for the one email that can be written to them this late: "a payment to your bank came back"
    // (plans/79, part 4), which holds their row while it is written. One that still carries their address waits
    // for the next round, which empties it once it is sent.
    const [late] = await tx
      .select({ id: schema.emailOutbox.id })
      .from(schema.emailOutbox)
      .where(and(eq(schema.emailOutbox.to, fresh.email), sql`${schema.emailOutbox.dedupeKey} like 'payout-came-back:%'`))
      .limit(1);
    if (late) return false;
    // What staff wrote down about them (plans/178-admin-for-a-support-team.md, part 4) goes with the name: a note
    // is free text about the person. Until here staff still have it, for the case that kept the name.
    await tx.delete(schema.adminNotes).where(eq(schema.adminNotes.userId, userId));
    // A made-up address that no email can reach, different each time: the real one can sign up again one day.
    await tx.update(schema.user).set({ name: DELETED_NAME, signupName: null, email: `deleted-${randomUUID()}@deleted.invalid`, wipeFinishedAt: now, updatedAt: now }).where(eq(schema.user.id, userId));
    await queueEmail(tx, { to: fresh.email, ...removedEmail({ reference: userId, supportEmail: SUPPORT_EMAIL }, deletingEmailSaid(language)), key: `${LAST_EMAIL_KEY}${userId}` });
    return true;
  });
  return finished ? "finished" : "kept";
}

/**
 * The helper's daily round: every account its owner deleted at least 29 days ago, and that is not finished, gets a
 * round. One person's failure never stops the others. Then the last emails of finished accounts are emptied, each
 * once it is sent or given up.
 */
export async function wipeDeletedAccounts(now: Date, only?: OnlyThese): Promise<void> {
  const due = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(and(isNotNull(schema.user.deletedByOwnerAt), lte(schema.user.deletedByOwnerAt, new Date(now.getTime() - WIPE_FROM_DAYS * DAY_MS)), isNull(schema.user.wipeFinishedAt), only ? inArray(schema.user.id, only.userIds) : undefined));
  for (const { id } of due) {
    // Never the error itself: a database error can carry the statement's values.
    await wipe(id, now, only?.outside).catch((error) => console.error(`[wiping] the round for account ${id} failed (${errorSummary(error)}); will retry`));
  }
  // An ID check whose removal Stripe had taken and not completed when its owner's name went: asked how it stands, and
  // our row is deleted once Stripe says it is complete.
  const stillAtStripe = await db
    .selectDistinct({ id: schema.user.id })
    .from(schema.identityChecks)
    .innerJoin(schema.user, eq(schema.user.id, schema.identityChecks.userId))
    .where(and(isNotNull(schema.user.wipeFinishedAt), only ? inArray(schema.user.id, only.userIds) : undefined));
  for (const { id } of stillAtStripe) await askStripe(id, true, only?.outside ?? atStripe).catch((error) => console.error(`[wiping] the ID checks of account ${id} could not be looked at (${errorSummary(error)}); will retry`));
  const mail = schema.emailOutbox;
  await db
    .update(mail)
    .set(emptiedEmail())
    .where(and(inArray(mail.status, ["sent", "failed"]), only ? inArray(mail.dedupeKey, only.userIds.map((id) => `${LAST_EMAIL_KEY}${id}`)) : sql`${mail.dedupeKey} like ${`${LAST_EMAIL_KEY}%`}`));
}

// ---------------------------------------------------------------------------
// For the founder's list of closed accounts
// ---------------------------------------------------------------------------

export type RemovalState = { finishedAt: Date | null; /** When the first round ran. */ startedAt: Date | null; /** From when the round takes this account. */ from: Date; /** Why something is still kept, each reason once. */ reasons: string[] };

/**
 * Where the removing of one deleted account's details stands, with the reasons from `stillOpenFor` and whatever
 * else holds the end: an email still waiting to be sent, or something Stripe has not confirmed.
 */
export async function removalState(person: { id: string; deletedByOwnerAt: Date; wipedAt: Date | null; wipeFinishedAt: Date | null }, now: Date): Promise<RemovalState> {
  const from = wipeFrom(person.deletedByOwnerAt);
  if (person.wipeFinishedAt) return { finishedAt: person.wipeFinishedAt, startedAt: person.wipedAt, from, reasons: [] };
  const file = await fileOf(db, person.id);
  const cases = await casesOf(file, now);
  const reasons = [...new Set(cases.map((one) => one.why))];
  const [row] = await db.select({ email: schema.user.email }).from(schema.user).where(eq(schema.user.id, person.id));
  if (row) {
    const [profile] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id));
    const [{ waiting }] = await db.select({ waiting: count() }).from(schema.emailOutbox).where(and(inArray(schema.emailOutbox.status, WAITING), emailsOf(file.filed.map((one) => one.number), row.email.trim().toLowerCase(), ownHandle(profile))));
    if (waiting > 0) reasons.push("an email to this person or about them is still waiting to be sent");
  }
  // Once the first round has run, a reference to Stripe that is still there without a case that keeps it holds the end.
  if (person.wipedAt) {
    const [customer] = await db.select({ userId: schema.stripeCustomers.userId }).from(schema.stripeCustomers).where(eq(schema.stripeCustomers.userId, person.id)).limit(1);
    if (customer && !cases.some((one) => one.customerMoney)) reasons.push(CARDS_NOT_CONFIRMED);
    const [check] = await db.select({ id: schema.identityChecks.id }).from(schema.identityChecks).where(eq(schema.identityChecks.userId, person.id)).limit(1);
    // (An ID check holds the end only while Stripe could not be asked; that is the cause when nothing else is.)
    if (check && reasons.length === 0) reasons.push(ID_NOT_ASKED);
  }
  return { finishedAt: null, startedAt: person.wipedAt, from, reasons };
}
