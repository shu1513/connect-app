/**
 * Taking a share back from a host after a lost bank dispute (plans/47-bank-disputes.md, decision
 * 10 and part 3). The rules are in takeback-rules.ts, the words in takeback-words.ts.
 *
 * A host can collect their share of a payment before the customer's bank disputes it. If the
 * dispute is lost, the bank has taken the money from Connect and the host still has their share.
 * The helper then, every pass:
 *   1. finds what is owed: for every lost dispute, every share under it that was really sent and
 *      has no row yet gets one, with the amount worked out from what Stripe shows at that moment,
 *      and the host is told in writing (and the founder by email);
 *   2. brings rows up to date when the bank decided the other way after all;
 *   3. gives each take-back its due day once its notice has really gone out by email: 14 days after
 *      the sending service accepted it (plans/46-part-3-money-owed.md, decision 6). A notice that
 *      did not arrive leaves it without a day, and the founder is told;
 *   4. takes what is due: a money action of its own kind ("take_back") on the share's payment asks
 *      Stripe to reverse that amount of that transfer;
 *   5. tells the founder when Stripe has refused for 30 days.
 *
 * The host can say "I think this is wrong" while the take-back has its notice. It is then
 * "objected" and nothing is taken until the founder has decided: call it off, or answer in
 * writing and have it taken after all ("answered"), no earlier than the first due day and 3 days
 * after that answer went out.
 *
 * An objection can also come by email, above all from a host who deleted her account and can no longer sign in
 * (plans/45-phone-apps/19b-settling-money.md). The founder enters it with the time the email ARRIVED (holdDebt). From
 * the moment an objection is on record and not answered, nothing is sent to Stripe again for that take-back. And
 * where money has to be paid by hand, the step that tells the founder so also writes a line on the list "Owed by
 * hand" (owed-by-hand.ts).
 *
 * The order of locks: the share's payment first (the money action locks it, and so does every step
 * here), then the take-back's row. A dispute is read here and never locked.
 *
 * A reversal cannot be undone by the app, so it goes through the steps every money action takes
 * (operations.ts): written down under a label, asked of Stripe with that label, recorded. A row is
 * "taking" exactly while its action is unanswered; every way that action can end as "not done"
 * puts the row back to where it stood ("told", or "answered") in the same step.
 */
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, ne, notExists, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dispute, HostDebt, Refund } from "@/db/schema";
import { currentVersion, dayOf as dayOfVersion } from "@/legal/versions";
import { whenFor } from "@/lib/booking/emails";
import { errorSummary, queueEmail } from "@/lib/email";
import { appUrl, tell } from "@/lib/messages/messages";
import { formatMoney } from "@/lib/payments/access";
import { currentSplit } from "@/lib/payments/actions";
import { ownMoneyText } from "@/lib/payments/own-money";
import { inTime } from "@/lib/payments/disputes";
import { addLedgerEntry, failOwnedOperation, finishOperation, lockPayment, MoneyError, NotSentError, OutcomeUnknownError, runMoneyOperation, type OperationPlan, type Tx } from "@/lib/payments/operations";
import { AT_CONNECT } from "@/lib/payments/collect-place";
import { benefitCents, shortInOwnAccountCents, splitAfterRefunds } from "@/lib/payments/pricing";
import { FAILED_BY_DISPUTE } from "@/lib/payments/refund-tries";
import { cameBackCents, letSetAsideGo } from "@/lib/payments/set-aside";
import { stripe } from "@/lib/payments/stripe";
import { receiverLanguages } from "@/lib/receiver-language";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { lockForPayment, lockShare } from "@/lib/contributions/locks";
import { debtMayNotify, queueConnectWrote } from "@/lib/notifications/phone-notices";
import { writeOwedByHand } from "./owed-by-hand";
import { aboutOwner, disputePath, ownerOf, peopleFor, type Only, type Owner } from "./record";
import { OWED_REFUSALS } from "./refusal-words";
import type { Thing } from "./said-parts";
import { outcomeOf } from "./status";
import { againstBank, bankInOtherMoney, inHostsMoney, ownAmountToTake, ownBeside, canAnswer, canCancel, canHold, canObject, canSettle, CONFIRM_WITHIN_MS, dueDay, dueToTake, leftAfterRefunds, objectedInTime, OBJECTION, objectionOpen, OPEN, owedCents, paidBackCents, refundOwes, repaidOutsideStanding, RESERVED, roomOn, stateBeforeTaking, TAKEABLE, takebackLabel, takenWhileObjected, tellFounderOfRefusals, toGiveBackCents } from "./takeback-rules";
import { takebackSaidIn } from "./takeback-said";
import {
  amountsWritten,
  contributionRefundFailedWordsForFounder,
  handHeldWordsForFounder,
  handTwiceWordsForFounder,
  leftoverWordsForFounder,
  noRoomWordsForFounder,
  notDeliveredWords,
  objectedWordsForFounder,
  objectionInTimeWordsForFounder,
  owedWordsForFounder,
  earningsRefundCameBackWordsForFounder,
  refundFellAwayWordsForFounder,
  refundNeverArrivedWordsForFounder,
  refundStoppedWordsForFounder,
  refundOwedWordsForFounder,
  refundRefusedWords,
  disputeOtherMoneyWordsForFounder,
  refundTotalsWordsForFounder,
  refundWaitingWordsForFounder,
  refusedWords,
  takenAtOnceWordsForFounder,
  type DebtFacts,
  type HostDebtFacts,
  type HostTakebackWords,
} from "./takeback-words";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";

const debts = schema.hostDebts;
const counts = schema.handReversalCounts;
/** An id as the database makes them. */
const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** How long one search through a list at Stripe may take before it is given up as unfinished. */
const SEARCH_WITHIN_MS = 20_000;

/** What the amount was worked out from, kept with the row. */
export type Basis = {
  /** What the sum starts from: what was sent, less what her share had already lost to refunds given after the sending. */
  sentCents: number;
  disputedCents: number;
  chargeLeftCents: number;
  transferLeftCents: number;
  othersOpenCents: number;
  sameDisputeCents: number;
  /** What was really sent, and what refunds after the sending had taken off her share. Rows from before these were kept have neither: for them `sentCents` is what was sent. */
  transferCents?: number;
  refundsTookCents?: number;
  /** Of `transferCents`: what no transfer carried, because it went to a refund she gave out of her earnings (plans/210, part D). */
  carriedCents?: number;
  /** The bank's figure when it is in another money than the charge (plans/182, part 10): then nothing was worked out, and the row says "nothing". */
  bankInOtherMoney?: { amountCents: number; currency: string };
};
/** The same for a take-back that comes from a refund: what was sent, what the share lost to this refund and to the ones before it, and the room. */
export type RefundBasis = { sentCents: number; reductionCents: number; reductionsBeforeCents: number; transferLeftCents: number; othersOpenCents: number; repaidOutsideCents: number; carriedCents?: number };

/** What the money action carries: enough to send the very same request again. */
export type TakeParams = {
  debtId: string;
  transferId: string;
  amountCents: number;
  /** The request carries its attempt's label (every taking written down since labels exist). */
  labelled?: boolean;
  /**
   * Only for a payment made in the host's name (plans/78, part 3a): the amount asked of Stripe, in the host's own
   * money. Stripe counts that payment's transfer in the host's money; the books keep `amountCents`, in US cents.
   */
  ownAmount?: number;
};

/** The amount a taking asks of Stripe: in the host's own money for a payment made in the host's name, otherwise the cents. */
const askedOf = (params: Pick<TakeParams, "amountCents" | "ownAmount">): number => params.ownAmount ?? params.amountCents;

const log = (what: string, error: unknown) => console.error(`[disputes] ${what} (${errorSummary(error)}); will retry`);

type Reader = Pick<typeof db, "select">;

/**
 * What a take-back comes from: a lost bank dispute (plan 47), or a refund Connect gave after the host had collected
 * (plans/46-part-3-money-owed.md). The row names exactly one of the two.
 */
export type Cause = Dispute | Refund;
const isRefund = (cause: Cause): cause is Refund => "afterCollection" in cause;

/** The cause of one take-back, read afresh. Null when it is gone. */
async function causeOf(reader: Reader, debt: Pick<HostDebt, "disputeId" | "refundId">): Promise<Cause | null> {
  if (debt.refundId) return (await reader.select().from(schema.refunds).where(eq(schema.refunds.id, debt.refundId)))[0] ?? null;
  if (debt.disputeId) return (await reader.select().from(schema.disputes).where(eq(schema.disputes.id, debt.disputeId)))[0] ?? null;
  return null;
}

/**
 * What a share belongs to. A call's share is the call's own payment. The share of a contribution or a tip is a row of
 * its own, and its charge, its refunds and its people are the contribution payment's
 * (plans/50-part-1-gifts-owed-back.md).
 */
export async function ownerOfShare(reader: Reader, paymentId: string): Promise<Owner> {
  const [share] = await reader.select({ parentId: schema.payments.contributionPaymentId, kind: schema.payments.kind, monthId: schema.payments.monthId }).from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (share?.parentId) return { kind: "contribution", id: share.parentId };
  // The one payment of a month charged in the host's name (plans/78, part 5) has no call: it is the month's.
  if (share?.kind === "member_month" && share.monthId) return { kind: "month", id: share.monthId };
  return { kind: "payment", id: paymentId };
}

/**
 * The refunds that count on a share: the lines on its own payment. For a month charged in the host's name (plans/78,
 * piece 5d) the share is the month's own payment, and the lines are on the month's calls: time of a call that was
 * given back after the host had collected the month (membership/give-back.ts).
 */
const refundsOnShare = (paymentId: string): SQL =>
  sql`(${schema.refunds.paymentId} = ${paymentId} or ${schema.refunds.paymentId} in (select c.id from ${schema.payments} c join ${schema.payments} o on o.month_id = c.month_id where o.id = ${paymentId} and o.kind = 'member_month' and c.kind = 'member_call'))`;

/**
 * The share a refund's take-back is about: the refund's own payment. For time of a member's call given back after
 * the host collected a month charged in her name, it is that month's own payment: the call's carries no money.
 */
async function shareOfRefund(reader: Reader, paymentId: string): Promise<string> {
  const [seen] = await reader.select({ kind: schema.payments.kind, monthId: schema.payments.monthId }).from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (seen?.kind !== "member_call" || !seen.monthId) return paymentId;
  const [own] = await reader.select({ id: schema.payments.id }).from(schema.payments).where(and(eq(schema.payments.monthId, seen.monthId), eq(schema.payments.kind, "member_month")));
  return own?.id ?? paymentId;
}

/** The page of a take-back that has no dispute's page to be shown on: for its host and for the founder. */
export const debtPath = (debtId: string) => `/debts/${debtId}`;
const pathOf = (debt: Pick<HostDebt, "id">, cause: Cause) => (isRefund(cause) ? debtPath(debt.id) : disputePath(cause.id));

/** For check scripts: only the take-backs of these disputes and refunds. */
const within = (only?: Only): SQL | undefined => (only ? or(inArray(debts.disputeId, only.disputeIds), inArray(debts.refundId, only.refundIds ?? []))! : undefined);

// ---------------------------------------------------------------------------
// Telling people
// ---------------------------------------------------------------------------

/**
 * The people of a take-back and the words' facts for each reader. Null when the money or the people are gone.
 *
 * The founder's facts are written out in English, for that founder's time zone. The host's are not written out: what
 * the payment is called and the day go to her words as the code knows them, and are written in the language of the
 * sentence each stands in (plans/171, piece 5g; ./takeback-words.ts).
 */
async function tellingFor(tx: Tx, debt: Pick<HostDebt, "amountCents" | "currency" | "dueAt" | "basis"> & { byHandCents?: number; paymentId?: string }, cause: Cause) {
  const about = await aboutOwner(tx, isRefund(cause) ? await ownerOfShare(tx, cause.paymentId) : ownerOf(cause));
  if (!about) return null;
  const people = await peopleFor(tx, about);
  if (!people) return null;
  const basis = JSON.parse(debt.basis) as Partial<Basis>;
  const names = { host: people.hostName, customer: people.customer.name };
  // For a payment made in the host's name (plans/78, part 3a) the amount is taken in the host's own money. Where
  // that is another money than the payment's, it is said in the payment's money, as the books count it, and "about"
  // in the host's money, at the rate of that payment. Where the payment's money IS the host's (a call in
  // Australian dollars with a host in Sydney), there is no second amount: it is said once (takeback-rules.ts, ownBeside).
  const [paid] = debt.paymentId
    ? await tx
        .select({ sellerCountry: schema.payments.sellerCountry, chargedCents: schema.payments.chargedCents, arrivedAmount: schema.payments.hostArrivedAmount, currency: schema.payments.currency, hostCurrency: schema.payments.hostCurrency })
        .from(schema.payments)
        .where(eq(schema.payments.id, debt.paymentId))
    : [];
  const beside = ownBeside(debt.amountCents, paid);
  const own = beside ? ownMoneyText(beside) : null;
  // Every amount written out, each in the take-back's own money, which is its payment's (./takeback-words.ts, amountsWritten).
  const amounts = {
    ...amountsWritten({ debt, basis, refund: isRefund(cause) ? cause : null }),
    hostName: people.hostName,
    customerName: people.customer.name,
    supportEmail: SUPPORT_EMAIL,
  } satisfies Omit<DebtFacts, "what" | "dueOn">;
  // Her words write the amount in her own money beside the payment's, in her language (`withOwn`), where there is one.
  const hostFacts: HostDebtFacts = { ...amounts, own, what: about.thing, dueOn: debt.dueAt };
  const founderFacts = (founder: { timeZone: string | null }): DebtFacts => ({ ...amounts, amount: own ? `${amounts.amount} (about ${own})` : amounts.amount, what: about.what("founder", founder, names), dueOn: debt.dueAt ? whenFor(founder, debt.dueAt) : null });
  return { people, hostFacts, founderFacts };
}

/** The messages of a take-back that also reach her phones: the notice (first, and sent again) and the answer to her objection. */
const ON_PHONES = /^(owed|waiting|answered)(:|$)/;

/**
 * One message to the host (in the app and by email, as a pair) under a key of this take-back. Gives back the email's
 * own number, for the two messages whose sending starts a count of days (the notice, the answer to an objection).
 *
 * It is written in HER language, whoever caused it (the always-on helper, or a press of the founder), and for the
 * time zone saved on her account (plans/171, piece 5g). `words` picks the message from her words (`said`).
 */
async function tellHost(tx: Tx, debt: HostDebt, cause: Cause, what: string, words: (said: HostTakebackWords, facts: HostDebtFacts) => { subject: string; text: string }): Promise<string | null> {
  const telling = await tellingFor(tx, debt, cause);
  if (!telling) return null;
  // Her language was read beside her time zone (./record.ts); the founder's list is asked through this step.
  const language = await receiverLanguages(tx).of(telling.people.host);
  const said = takebackSaidIn(language, telling.people.host);
  const told = words(said, said.withOwn(telling.hostFacts));
  const key = `takeback:${debt.id}:${what}:host:${telling.people.host.id}`;
  const written = await tell(tx, { to: telling.people.host, key, subject: told.subject, text: told.text, path: pathOf(debt, cause), language });
  // Her phones too, for the notice itself and for our answer to her objection: only for a take-back the apps show, and
  // for a membership month's money only while memberships are fully on for the apps (plan 45, part 12, decision 2a).
  if (written && ON_PHONES.test(what) && (await debtMayNotify(tx, debt))) await queueConnectWrote(tx, { to: telling.people.host.id, key, cause: "debt", aboutId: debt.id });
  // The email that pairs with the message is written under the same key (messages.ts).
  const [email] = await tx.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key));
  return email?.id ?? null;
}

/** One email to each admin, in English. What the founder is told names both people, so it is not on the Messages page. */
async function tellFounders(tx: Tx, debt: HostDebt, cause: Cause, what: string, words: (facts: DebtFacts) => { subject: string; text: string }, ownPage = false): Promise<number> {
  const telling = await tellingFor(tx, debt, cause);
  if (!telling) return 0;
  for (const founder of telling.people.founders) {
    const told = words(telling.founderFacts(founder));
    await queueEmail(tx, { to: founder.email, key: `takeback:${debt.id}:${what}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\n${isRefund(cause) || ownPage ? "The take-back's page" : "The dispute's page"} (admin login):\n${appUrl()}${isRefund(cause) || ownPage ? `${debtPath(debt.id)}?as=founder` : pathOf(debt, cause)}\n` });
  }
  return telling.people.founders.length;
}

/** What her share of a payment lost to refunds given after it was sent to her: read from the refunds, never from the take-backs (decision 4). */
/**
 * The order of a payment's refunds given after the sending: by the place each got when Stripe's confirmation was
 * written down, with the payment held, so it never rests on a clock. (A line without a place stands after every line
 * that has one; among such lines the time and the number decide.)
 */
function earlier(a: Refund, b: Refund): boolean {
  const place = (one: Refund): [number, number, string] => [one.afterCollectionNo ?? Number.MAX_SAFE_INTEGER, one.finishedAt?.getTime() ?? 0, one.id];
  const [x, y] = [place(a), place(b)];
  return x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
}

async function reductionsOn(reader: Reader, paymentId: string, before?: Refund): Promise<number> {
  const done = await reader.select().from(schema.refunds).where(and(refundsOnShare(paymentId), eq(schema.refunds.afterCollection, true), eq(schema.refunds.status, "done")));
  // A member's time given back is no refund at Stripe: its money is a pay-back of the month to the member's card,
  // and it has taken something off her share only once that pay-back has really been made (refundStands). One that
  // is still owed counts for nothing here. Above all one that never will be made, because a lost bank dispute over
  // the month stops it for good: the bank took that money back in full, and the dispute's take-back must not come
  // out smaller for a give-back that paid the member nothing.
  const timeBack = done.filter((one) => one.stripeRefundId === null).map((one) => `giveback:${one.id}`);
  const lines = timeBack.length > 0 ? await reader.select({ key: schema.membershipRefunds.sourceKey, status: schema.membershipRefunds.status }).from(schema.membershipRefunds).where(inArray(schema.membershipRefunds.sourceKey, timeBack)) : [];
  const unpaid = new Set(lines.filter((line) => line.status !== "done").map((line) => line.key));
  return done
    .filter((one) => !unpaid.has(`giveback:${one.id}`))
    .filter((one) => !before || (one.id !== before.id && earlier(one, before)))
    .reduce((sum, one) => sum + one.hostOwesCents, 0);
}

/**
 * Stripe's total of refunds on a charge is not the app's: a refund was made at Stripe outside the app, or Stripe has
 * taken one back that the app has not undone yet. Until the two agree nothing is worked out for that payment (the
 * sums would rest on a history that is not whole). So that this does not wait unseen, the founder is told, once for
 * that pair of totals.
 */
async function tellOfRefundTotals(tx: Tx, paymentId: string, currency: string, atStripeCents: number, inAppCents: number): Promise<void> {
  const owner = await ownerOfShare(tx, paymentId);
  const about = await aboutOwner(tx, owner);
  const people = about ? await peopleFor(tx, about) : null;
  if (!about || !people) return;
  const names = { host: people.hostName, customer: people.customer.name };
  // (A call's refunds are on the founder's refund page; a contribution's and a tip's are on the projects page.)
  const where = owner.kind === "contribution" ? `The projects page (admin login):\n${appUrl()}/admin/projects` : `The refund page (admin login):\n${appUrl()}/admin/refund`;
  for (const founder of people.founders) {
    const told = refundTotalsWordsForFounder({ what: about.what("founder", founder, names), hostName: people.hostName, atStripe: formatMoney(atStripeCents, currency), inApp: formatMoney(inAppCents, currency) });
    await queueEmail(tx, { to: founder.email, key: `refund-totals:${paymentId}:${atStripeCents}:${inAppCents}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\n${where}\n` });
  }
}

/**
 * The bank's figure of a lost dispute is in another money than the charge (takeback-rules.ts, bankInOtherMoney):
 * nothing is worked out for it, and a person settles it by hand. Written down as "nothing is owed", with the bank's
 * figure kept on the row: so this dispute is not looked at again on every pass, and the host's collections do not
 * wait for it for ever (own-account-collect.ts waits for a lost dispute that has no row). The founders are told in
 * the same step, so once.
 */
async function leaveOtherMoneyToAPerson(
  tx: Tx,
  input: { dispute: Dispute; paymentId: string; share: { currency: string; transferCents: number | null; refundCarriedCents: number }; transferId: string | null; atStripe: { id: string; amount: number; currency: string }; charge: { amount_captured: number; amount_refunded: number; currency: string }; now: Date },
): Promise<void> {
  // (With what the share carried for a refund she gave out of her earnings: plans/210, part D.)
  const sent = (input.share.transferCents ?? 0) + input.share.refundCarriedCents;
  const basis: Basis = { sentCents: sent, transferCents: sent, refundsTookCents: 0, disputedCents: 0, chargeLeftCents: input.charge.amount_captured - input.charge.amount_refunded, transferLeftCents: 0, othersOpenCents: 0, sameDisputeCents: 0, bankInOtherMoney: { amountCents: input.atStripe.amount, currency: input.atStripe.currency } };
  const at = input.now.getTime() > Date.now() ? input.now : new Date();
  const [row] = await tx
    .insert(debts)
    .values({ disputeId: input.dispute.id, paymentId: input.paymentId, hostId: input.dispute.hostId, stripeTransferId: input.transferId, amountCents: 0, currency: input.share.currency, basis: JSON.stringify(basis), status: "nothing", toldAt: at, dueAt: null })
    .onConflictDoNothing()
    .returning({ id: debts.id });
  if (row) await tellOfOtherMoney(tx, input.paymentId, input.atStripe, input.charge);
}

/** The founders' email for the step above. */
async function tellOfOtherMoney(tx: Tx, paymentId: string, atStripe: { id: string; amount: number; currency: string }, charge: { amount_captured: number; currency: string }): Promise<void> {
  const about = await aboutOwner(tx, await ownerOfShare(tx, paymentId));
  const people = about ? await peopleFor(tx, about) : null;
  if (!about || !people) return;
  const names = { host: people.hostName, customer: people.customer.name };
  for (const founder of people.founders) {
    const told = disputeOtherMoneyWordsForFounder({ what: about.what("founder", founder, names), hostName: people.hostName, bank: formatMoney(atStripe.amount, atStripe.currency), charged: formatMoney(charge.amount_captured, charge.currency) });
    await queueEmail(tx, { to: founder.email, key: `dispute-other-money:${atStripe.id}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\nThe payments page (admin login):\n${appUrl()}/admin/payments\n` });
  }
}

/**
 * Stripe's total of refunds on the charge behind a share, beside the total the app has confirmed for it (for the share
 * of a contribution or a tip: its contribution payment's). Null when the two agree, or when there is nothing to
 * compare (no charge of its own, as for a member's call, or a charge that is gone or does not fit the payment). While
 * they differ nothing is worked out for that payment, and nothing is taken for a refund of it either: the history the
 * amounts rest on is not whole. Asks Stripe, with nothing held; throws when Stripe cannot be asked.
 */
async function refundTotalsApart(paymentId: string): Promise<{ atStripeCents: number; inAppCents: number } | null> {
  const [share] = await db
    .select({ kind: schema.payments.kind, chargeId: schema.payments.stripeChargeId, intentId: schema.payments.stripePaymentIntentId, refundedCents: schema.payments.refundedCents, callId: schema.payments.callId, parentId: schema.payments.contributionPaymentId })
    .from(schema.payments)
    .where(eq(schema.payments.id, paymentId));
  // A member's call: the charge it carries is its month's, and the month's refunds at Stripe are the month's own
  // pay-backs. The call's "refunded" is time given back, which is no refund at Stripe: there is nothing to compare.
  if (!share?.chargeId || share.kind === "member_call") return null;
  const [parent] = !share.callId && share.parentId ? await db.select({ intentId: schema.contributionPayments.stripePaymentIntentId, refundedCents: schema.contributionPayments.refundedCents }).from(schema.contributionPayments).where(eq(schema.contributionPayments.id, share.parentId)) : [];
  const own = parent ?? share;
  const charge = await stripe()
    .charges.retrieve(share.chargeId, {}, { maxNetworkRetries: 0 })
    .catch((error: { code?: string }) => {
      if (error?.code === "resource_missing") return null;
      throw error;
    });
  const intentOf = charge ? (typeof charge.payment_intent === "string" ? charge.payment_intent : (charge.payment_intent?.id ?? null)) : null;
  if (!charge || intentOf === null || intentOf !== own.intentId) return null;
  // (A refund she gave out of her earnings that came back stands in the app and not at Stripe: plans/210.)
  const inAppCents = own.refundedCents - (parent ? 0 : await cameBackCents(db, paymentId));
  return charge.amount_refunded === inAppCents ? null : { atStripeCents: charge.amount_refunded, inAppCents };
}

/**
 * What is left on a share's transfer, as the app knows it: what was sent, less what the app itself took back for this
 * share's take-backs, less every part of a reversal made by hand that the founder has accounted for. A reversal made
 * by hand that nobody has accounted for yet is NOT taken off here. Until the founder has said what it was for the app
 * takes nothing from that transfer (takeOne), and it may turn out to be the payment of the very take-back that is
 * being written: taken off here and counted there, it would be taken off twice.
 */
async function leftOnTransfer(tx: Tx, paymentId: string, transferAmountCents: number, rows: HostDebt[]): Promise<number> {
  const [{ counted }] = await tx.select({ counted: sql<number>`coalesce(sum(${counts.cents}), 0)::int` }).from(counts).where(eq(counts.paymentId, paymentId));
  const taken = rows.filter((row) => row.status === "taken").reduce((sum, row) => sum + row.amountCents, 0);
  return Math.max(0, transferAmountCents - taken - counted);
}

/**
 * Of what a share carried for a refund she gave out of her earnings (plans/210, part D): what no take-back on that
 * share has yet been given to get back out of her next payments. Together with what is left on the share's own
 * transfer it is the room a take-back is written within.
 */
const carriedLeft = (share: { refundCarriedCents: number }, rows: ReadonlyArray<Pick<HostDebt, "toEarnCents" | "leftoverToldAt">>): number =>
  // (A take-back whose cause fell away uses none of it: what her payments had paid for it goes back to her.)
  Math.max(0, share.refundCarriedCents - rows.filter((row) => row.leftoverToldAt === null).reduce((sum, row) => sum + row.toEarnCents, 0));

/**
 * What her payments have really paid of a take-back's part that comes out of her next payments: the takes of its
 * set-aside whose transfer went through. Written onto the take-back and into the books, each cent once. With the
 * share's payment held and the take-back's row locked. Gives back what is paid in all.
 */
async function creditEarned(tx: Tx, debt: Pick<HostDebt, "id" | "paymentId" | "hostId" | "currency" | "earnedCents" | "toEarnCents" | "refundId" | "disputeId" | "leftoverToldAt">, now: Date): Promise<number> {
  const [paid] = await tx
    .select({ cents: sql<number>`coalesce(sum(${schema.setAsideTakes.cents}), 0)::int` })
    .from(schema.setAsideTakes)
    .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.setAsideTakes.operationId))
    .where(and(eq(schema.setAsideTakes.setAsideId, debt.id), eq(schema.moneyOperations.status, "succeeded")));
  const earned = paid?.cents ?? 0;
  if (earned <= debt.earnedCents) return debt.earnedCents;
  const more = earned - debt.earnedCents;
  // Above what was still to come: a payment of hers that was on its way when less (or nothing) came to be owed,
  // and went through afterwards. She paid it all the same. It is the founder's to give back by hand, and it is
  // counted as told, so that it is never told a second time (toGiveBackCents).
  const notOwed = Math.min(more, Math.max(0, earned - debt.toEarnCents));
  await tx
    .update(debts)
    .set({ earnedCents: earned, toEarnCents: Math.max(debt.toEarnCents, earned), ...(notOwed > 0 ? { excessToldCents: sql`${debts.excessToldCents} + ${notOwed}` } : {}), updatedAt: now })
    .where(eq(debts.id, debt.id));
  const why = debt.refundId ? `a refund given after the host had collected (${debt.refundId})` : `a lost bank dispute (${debt.disputeId})`;
  await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "host_takeback", amountCents: more, stripeRef: null, note: `Taken back from the host out of her next payments, after ${why}.` });
  if (notOwed > 0) {
    await writeOwedByHand(tx, { personId: debt.hostId, reason: debt.leftoverToldAt !== null ? "fell_away" : "taken_too_much", amountCents: notOwed, currency: debt.currency, event: `debt:${debt.id}:earned:${earned}`, paymentId: debt.paymentId, debtId: debt.id, ...(debt.refundId ? { refundId: debt.refundId } : {}) });
  }
  return earned;
}

/**
 * The cause of a take-back fell away after its day: nothing more is kept back from her next payments for it. What
 * they have paid so far stays counted (a payment still on its way is counted when it goes through, creditEarned).
 * Gives back what is let go. With the share's payment held and the take-back's row locked; `debt` is changed to
 * what the row says afterwards.
 */
async function letEarningsGo(tx: Tx, debt: HostDebt, now: Date): Promise<number> {
  if (debt.toEarnCents === 0) return 0;
  await creditEarned(tx, debt, now);
  const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id));
  const rest = Math.max(0, fresh.toEarnCents - fresh.earnedCents);
  await tx.update(schema.earningsSetAsides).set({ status: "let_go", letGoAt: now }).where(and(eq(schema.earningsSetAsides.id, debt.id), eq(schema.earningsSetAsides.status, "set_aside")));
  await tx.update(debts).set({ toEarnCents: fresh.earnedCents, updatedAt: now }).where(eq(debts.id, debt.id));
  Object.assign(debt, { earnedCents: fresh.earnedCents, toEarnCents: fresh.earnedCents, excessToldCents: fresh.excessToldCents });
  return rest;
}

/**
 * A take-back that is done at Stripe and has a part that comes out of her next payments: from now on that part is
 * kept back from her earnings, under the take-back's own id, and her collections take it first (payments/set-aside.ts).
 * Under her own row and her collection row, as everything that sets money of hers aside: a collection or a refund of
 * hers that is being judged at this moment is either finished before it, or sees it.
 */
async function keepBackFromEarnings(now: Date, only?: Only): Promise<void> {
  const due = await db
    .select({ id: debts.id, hostId: debts.hostId })
    .from(debts)
    .leftJoin(schema.earningsSetAsides, eq(schema.earningsSetAsides.id, debts.id))
    .where(and(eq(debts.status, "taken"), gt(debts.toEarnCents, debts.earnedCents), isNull(debts.leftoverToldAt), isNull(schema.earningsSetAsides.id), within(only)));
  for (const one of due) {
    await db
      .transaction(async (tx) => {
        await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, one.hostId)).for("share");
        await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, one.hostId)).for("update");
        const [fresh] = await tx.select().from(debts).where(eq(debts.id, one.id)).for("update");
        if (!fresh || fresh.status !== "taken" || fresh.toEarnCents <= fresh.earnedCents || fresh.leftoverToldAt !== null) return;
        await tx.insert(schema.earningsSetAsides).values({ id: fresh.id, debtId: fresh.id, hostId: fresh.hostId, place: AT_CONNECT, currency: fresh.currency, amountCents: fresh.toEarnCents }).onConflictDoNothing();
      })
      .catch((error) => log(`could not keep the rest of take-back ${one.id} back from the host's next payments`, error));
  }
}

/** Take-backs with a part that comes out of her next payments: what those payments have paid since the last look is written down. */
async function creditEarnings(now: Date, only?: Only): Promise<void> {
  // Found by what went through and is not written down yet, whatever state the take-back is in: a payment that was
  // on its way when its set-aside was let go counts too, however late it is confirmed.
  const paid = sql`coalesce((
    select sum("set_aside_takes"."cents")
    from "set_aside_takes"
    inner join "money_operations" on "money_operations"."id" = "set_aside_takes"."operation_id"
    where "set_aside_takes"."set_aside_id" = "host_debts"."id" and "money_operations"."status" = 'succeeded'
  ), 0)`;
  const kept = db.select({ id: debts.id, paymentId: debts.paymentId }).from(debts).innerJoin(schema.earningsSetAsides, eq(schema.earningsSetAsides.debtId, debts.id));
  for (const one of await kept.where(and(sql`${paid} > "host_debts"."earned_cents"`, within(only)))) {
    await db
      .transaction(async (tx) => {
        await lockPayment(tx, one.paymentId);
        const [fresh] = await tx.select().from(debts).where(eq(debts.id, one.id)).for("update");
        if (fresh) await creditEarned(tx, fresh, now);
      })
      .catch((error) => log(`could not write down what her payments paid of take-back ${one.id}`, error));
  }
}

/** Whether a refund of this payment is with Stripe and unanswered: nothing is worked out on a share while money is moving on it. */
async function refundUnderWay(reader: Reader, paymentId: string): Promise<boolean> {
  const [moving] = await reader.select({ id: schema.refunds.id }).from(schema.refunds).where(and(eq(schema.refunds.paymentId, paymentId), eq(schema.refunds.status, "in_progress"))).limit(1);
  if (moving) return true;
  // The share of a contribution or a tip: its refunds are tries of the contribution's payment. Money is moving while
  // one of them is with Stripe, or is written down and unanswered. (A try is written down with the share held, and
  // whoever asks here holds the share: so the answer cannot be out of date. A line that is only owed and waits for
  // its next try does not count: it cannot be tried while a dispute is lost, and would hold everything up for ever.)
  const owner = await ownerOfShare(reader, paymentId);
  // The one payment of a month charged in the host's name: its refunds are the month's pay-backs to the member's
  // card. Money is moving while a try of one is written down and unanswered (it may be taking from her account),
  // or Stripe has accepted one and has not finished it (as for a contribution's refund below).
  if (owner.kind === "month") {
    const [trying] = await reader.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.monthId, owner.id), eq(schema.moneyOperations.kind, "refund"), eq(schema.moneyOperations.status, "started"))).limit(1);
    if (trying) return true;
    const [onItsWay] = await reader.select({ id: schema.membershipRefunds.id }).from(schema.membershipRefunds).where(and(eq(schema.membershipRefunds.monthId, owner.id), eq(schema.membershipRefunds.status, "at_stripe"))).limit(1);
    return Boolean(onItsWay);
  }
  if (owner.kind !== "contribution") return false;
  const [withStripe] = await reader.select({ id: schema.contributionRefunds.id }).from(schema.contributionRefunds).where(and(eq(schema.contributionRefunds.contributionPaymentId, owner.id), eq(schema.contributionRefunds.status, "at_stripe"))).limit(1);
  if (withStripe) return true;
  const [unanswered] = await reader.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.contributionPaymentId, owner.id), eq(schema.moneyOperations.kind, "refund"), eq(schema.moneyOperations.status, "started"))).limit(1);
  return Boolean(unanswered);
}

// ---------------------------------------------------------------------------
// 1. Finding what is owed
// ---------------------------------------------------------------------------

/**
 * Every lost dispute and every share under it that was sent with a real transfer and has no row
 * yet. A look the helper repeats: a transfer that was under way when the loss arrived, and went
 * through later, is found on a later pass.
 */
async function sharesWithoutRow(only?: Only): Promise<Array<{ dispute: Dispute; paymentId: string }>> {
  // (`ownName`: a payment made in the host's name counts too: a call's own, a tip's (plans/78, piece 4c), or the
  // one payment of a membership's month (piece 5d). It has no transfer of Connect's; its money went to the host's
  // bank from the host's own Stripe account, and is taken back out of the payment's own transfer.)
  const missing = (under: SQL, ownName = false) =>
    db
      .select({ dispute: schema.disputes, paymentId: schema.payments.id })
      .from(schema.disputes)
      .innerJoin(schema.payments, under)
      .where(
        and(
          eq(schema.disputes.outcome, "lost"),
          eq(schema.payments.transferStatus, "sent"),
          // (Or a share that carried a refund she gave out of her earnings: that part counts as sent to her, also
          // when nothing was transferred for the share at all. plans/210, part D.)
          or(
            and(gt(schema.payments.transferCents, 0), ownName ? or(isNotNull(schema.payments.stripeTransferId), isNotNull(schema.payments.sellerCountry)) : isNotNull(schema.payments.stripeTransferId)),
            gt(schema.payments.refundCarriedCents, 0),
          ),
          notExists(db.select({ one: sql`1` }).from(debts).where(and(eq(debts.disputeId, schema.disputes.id), eq(debts.paymentId, schema.payments.id)))),
          only ? inArray(schema.disputes.id, only.disputeIds) : undefined,
        ),
      );
  // A call's card payment is its own share; a membership's month and a contribution's payment reach the host
  // through the payments under them.
  return [
    ...(await missing(eq(schema.payments.id, schema.disputes.paymentId), true)),
    ...(await missing(eq(schema.payments.monthId, schema.disputes.monthId), true)),
    ...(await missing(eq(schema.payments.contributionPaymentId, schema.disputes.contributionPaymentId), true)),
  ];
}

/**
 * Writes the row for one dispute and one share, with the share's payment held, and tells the host
 * and the founder. The amount is worked out in this step from what Stripe shows now. While another
 * take-back on the same share is being taken, this one waits for the next pass: the amount is only
 * worked out when nothing on that transfer is under way, so one reversal is never counted twice.
 * A share that owes nothing gets a row that says so, so that Stripe is not asked again every pass.
 */
async function writeDebt(dispute: Dispute, paymentId: string, now: Date): Promise<void> {
  const notLostAtStripe = await db.transaction(async (tx) => {
    const share = await lockPayment(tx, paymentId);
    // One dispute can reach several shares (a member's month pays for several calls). Their amounts are worked out
    // one after the other, never at the same moment: each must see what the others already owe. Taken after the
    // share's payment, and never the other way round, so two helpers on two shares cannot wait for each other.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`takeback-dispute:${dispute.id}`}))`);
    // What she had for this share: what was transferred, and what went to a refund she gave out of her earnings.
    const had = benefitCents(share);
    if (had <= 0 || ((share.transferCents ?? 0) > 0 && !share.sellerCountry && !share.stripeTransferId)) return false;
    // A payment made in the host's name (plans/78, part 3b and piece 4c): a call's own payment or the share of a
    // tip's own payment, and only once what went to the host's bank for it is written down.
    // (Piece 5d: or the one payment of a membership's month that was charged in the host's name.)
    const ownOfDispute =
      dispute.paymentId === paymentId || (dispute.contributionPaymentId !== null && share.contributionPaymentId === dispute.contributionPaymentId) || (dispute.monthId !== null && share.kind === "member_month" && share.monthId === dispute.monthId);
    if (share.sellerCountry && (!ownOfDispute || share.hostNetAmount === null)) return false;
    const [current] = await tx.select({ outcome: schema.disputes.outcome }).from(schema.disputes).where(eq(schema.disputes.id, dispute.id));
    if (current?.outcome !== "lost") return false;
    const others = await tx.select().from(debts).where(eq(debts.paymentId, paymentId));
    if (others.some((other) => other.disputeId === dispute.id) || others.some((other) => other.status === "taking")) return false;
    // Nor while a refund of this payment is with Stripe and unanswered: both sides of the sum have to come from the
    // same confirmed refunds (plans/46-part-3-money-owed.md, decision 4).
    if (await refundUnderWay(tx, paymentId)) return false;
    // What other shares under the same dispute already owe or have paid back (a membership's month has several):
    // all of them together never owe more than the bank took back in this dispute.
    const sameDispute = await tx.select().from(debts).where(eq(debts.disputeId, dispute.id));

    // Both reads at once, one try each, under one limit of time: the share's payment is held meanwhile.
    const [atStripe, transfer] = await inTime(
      Promise.all([
        stripe().disputes.retrieve(dispute.id, { expand: ["charge"] }, { maxNetworkRetries: 0 }),
        // (A payment made in the host's name has no transfer of Connect's: its transfer is the payment's own, named on the charge.)
        // (Nor has a share that went whole to a refund she gave: nothing was transferred for it.)
        share.sellerCountry || !share.stripeTransferId ? Promise.resolve(null) : stripe().transfers.retrieve(share.stripeTransferId, {}, { maxNetworkRetries: 0 }),
      ]),
    );
    // Not lost at Stripe (an appeal, or decided the other way): nothing is written, and the record is read again.
    if (outcomeOf(atStripe.status) !== "lost") return true;
    // Without the charge, what was left of it is not known: nothing is worked out on a guess. The next pass asks again.
    const charge = typeof atStripe.charge === "string" ? null : atStripe.charge;
    if (!charge) return false;
    // For a payment made in the host's name: the transfer the amount is taken out of. Not shown yet: the next pass asks again.
    const ownTransfer = share.sellerCountry && charge.transfer ? (typeof charge.transfer === "string" ? charge.transfer : charge.transfer.id) : null;
    if (share.sellerCountry && !ownTransfer) return false;
    // The bank's figure in another money than the charge: nothing is worked out, and a person settles it (plans/182, part 10).
    if (bankInOtherMoney(atStripe, share)) {
      await leaveOtherMoneyToAPerson(tx, { dispute, paymentId, share, transferId: ownTransfer ?? share.stripeTransferId, atStripe, charge, now });
      return false;
    }
    // For a call's own payment: Stripe's total of refunds on the charge has to be the app's. If Stripe knows of a
    // refund the app has not confirmed yet, the look waits for the app's record to catch up.
    // (Less a refund she gave out of her earnings that came back: it stands in the app and not at Stripe, plans/210.)
    const inAppCents = share.refundedCents - (await cameBackCents(tx, paymentId));
    if (dispute.paymentId === paymentId && charge.amount_refunded !== inAppCents) {
      await tellOfRefundTotals(tx, paymentId, share.currency, charge.amount_refunded, inAppCents);
      return false;
    }
    // The same for the share of a contribution or a tip: the charge is the contribution payment's, and so is the
    // total of its refunds (the share's own total leaves out refunds Connect once paid from its own money).
    if (dispute.contributionPaymentId && share.contributionPaymentId === dispute.contributionPaymentId) {
      const [parent] = await tx.select({ refundedCents: schema.contributionPayments.refundedCents }).from(schema.contributionPayments).where(eq(schema.contributionPayments.id, dispute.contributionPaymentId));
      if (!parent) return false;
      if (charge.amount_refunded !== parent.refundedCents) {
        await tellOfRefundTotals(tx, paymentId, share.currency, charge.amount_refunded, parent.refundedCents);
        return false;
      }
    }
    const settledOutside = repaidOutsideStanding(others);
    const reductions = await reductionsOn(tx, paymentId);
    const basis: Basis = {
      // What was sent, less what her share already lost to refunds given after the sending: a refund's take-back and
      // a dispute's never ask twice for the same money. With no such refund it is what was sent.
      sentCents: leftAfterRefunds(had, reductions),
      transferCents: had,
      refundsTookCents: Math.min(had, reductions),
      ...(share.refundCarriedCents > 0 ? { carriedCents: share.refundCarriedCents } : {}),
      disputedCents: atStripe.amount,
      // What was left of the charge: what was taken, less what had been refunded.
      chargeLeftCents: charge.amount_captured - charge.amount_refunded,
      // (Counted in US cents from the books for a payment made in the host's name: Stripe's own number for that
      // transfer is in the host's money.)
      // (And what the share carried for a refund of hers, as far as no other take-back gets it back already: that
      // part comes out of her next payments. plans/210, part D.)
      transferLeftCents: (await leftOnTransfer(tx, paymentId, transfer ? transfer.amount : (share.transferCents ?? 0), others)) + carriedLeft(share, others),
      // Everything still set aside on this share (open or waiting for the founder), and what she paid back outside Stripe.
      othersOpenCents: others.filter((other) => RESERVED.includes(other.status)).reduce((sum, other) => sum + other.amountCents, 0) + settledOutside,
      sameDisputeCents: sameDispute.reduce((sum, other) => sum + againstBank(other), 0),
    };
    const amountCents = owedCents(basis);
    // When the notice is written, not when this pass began. The 14 days do not count from here: they count from the
    // notice email really going out, so the row has no due day yet (dateNotices gives it one).
    const toldAt = now.getTime() > Date.now() ? now : new Date();
    const [debt] = await tx
      .insert(debts)
      .values({ disputeId: dispute.id, paymentId, hostId: dispute.hostId, stripeTransferId: ownTransfer ?? share.stripeTransferId, amountCents, currency: share.currency, basis: JSON.stringify(basis), status: amountCents > 0 ? "told" : "nothing", toldAt, dueAt: null })
      .onConflictDoNothing()
      .returning();
    if (!debt || amountCents === 0) return false;
    const noticeEmailId = await tellHost(tx, debt, dispute, "owed", (said, facts) => said.owedWords(facts));
    await tx.update(debts).set({ noticeEmailId }).where(eq(debts.id, debt.id));
    await tellFounders(tx, debt, dispute, "owed", owedWordsForFounder);
    return false;
  });
  // Written after the share's payment is let go: a dispute's row is never asked for while a payment is held.
  if (notLostAtStripe) await db.update(schema.disputes).set({ lookAgain: true }).where(eq(schema.disputes.id, dispute.id));
}

/**
 * A payment made in the host's name (plans/78, part 3b: a call's; piece 4c: a tip's share; piece 5d: the one payment
 * of a membership's month), whose dispute is lost
 * while the host has NOT collected it: the host's part is still in the host's own Stripe account. (For every other
 * host it would still be at Connect, and simply stays there.) Each such payment that has no row yet.
 */
async function lostBeforeCollecting(only?: Only): Promise<Array<{ dispute: Dispute; paymentId: string }>> {
  return db
    .select({ dispute: schema.disputes, paymentId: schema.payments.id })
    .from(schema.disputes)
    .innerJoin(
      schema.payments,
      or(eq(schema.payments.id, schema.disputes.paymentId), eq(schema.payments.contributionPaymentId, schema.disputes.contributionPaymentId), and(eq(schema.payments.monthId, schema.disputes.monthId), eq(schema.payments.kind, "member_month")))!,
    )
    .where(
      and(
        eq(schema.disputes.outcome, "lost"),
        isNotNull(schema.payments.sellerCountry),
        eq(schema.payments.status, "charged"),
        ne(schema.payments.transferStatus, "sent"),
        gt(schema.payments.hostNetAmount, 0),
        notExists(db.select({ one: sql`1` }).from(debts).where(and(eq(debts.disputeId, schema.disputes.id), eq(debts.paymentId, schema.payments.id)))),
        only ? inArray(schema.disputes.id, only.disputeIds) : undefined,
      ),
    );
}

/**
 * Takes the host's part of such a payment back out of the host's own Stripe account, at once: there is no notice and
 * no 14 days, because those are for money that already went to the host's bank. Stripe is asked once more whether
 * the dispute is lost. The reversal carries the dispute's number, so a run whose answer was lost finds it again and
 * never asks twice. What was taken is written down as a take-back that is already taken: the host sees it on the
 * earnings page, and if the bank decides the other way after all it goes onto "Owed by hand" like any other
 * (settleChanged). With the share's payment held.
 */
async function takeLostBeforeCollecting(dispute: Dispute, paymentId: string, now: Date): Promise<void> {
  const notLostAtStripe = await db.transaction(async (tx) => {
    const share = await lockPayment(tx, paymentId);
    if (!share.sellerCountry || share.status !== "charged" || share.transferStatus === "sent" || (share.hostNetAmount ?? 0) <= 0) return false;
    // A collection that has already paid the host's bank, and has only not marked this share as collected yet (that
    // takes a moment, or until the helper's next round if the runner stopped in between): the money has gone to the
    // bank, so this is not the case for taking at once. Later; once the share is marked, the notice and the 14 days
    // apply (writeDebt). A collection that has paid nothing yet does not count: it will leave this share out.
    const [paidAlready] = await tx
      .select({ id: schema.collections.id })
      .from(schema.collectionItems)
      .innerJoin(schema.collections, eq(schema.collections.id, schema.collectionItems.collectionId))
      .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
      .where(and(eq(schema.collectionItems.paymentId, paymentId), eq(schema.moneyOperations.status, "started"), isNotNull(schema.collections.stripePayoutId)))
      .limit(1);
    if (paidAlready) return false;
    // While a refund of this payment is under way, or its part in the host's account is not written down: later.
    if (share.refundedCents > (share.hostSideRefundedCents ?? 0) || (await refundUnderWay(tx, paymentId))) return false;
    const [current] = await tx.select({ outcome: schema.disputes.outcome }).from(schema.disputes).where(eq(schema.disputes.id, dispute.id));
    if (current?.outcome !== "lost") return false;
    const others = await tx.select().from(debts).where(eq(debts.paymentId, paymentId));
    if (others.some((other) => other.disputeId === dispute.id)) return false;
    // (What an earlier dispute over a part of the same payment has already taken.)
    const takenBefore = others.filter((other) => other.status === "taken").reduce((sum, other) => sum + other.amountCents, 0);
    const atStripe = await inTime(stripe().disputes.retrieve(dispute.id, { expand: ["charge"] }, { maxNetworkRetries: 0 }));
    if (outcomeOf(atStripe.status) !== "lost") return true;
    const charge = typeof atStripe.charge === "string" ? null : atStripe.charge;
    const transferId = charge?.transfer ? (typeof charge.transfer === "string" ? charge.transfer : charge.transfer.id) : null;
    if (!charge || !transferId) return false;
    // The bank's figure in another money than the charge: nothing is taken, and a person settles it (plans/182, part 10).
    if (bankInOtherMoney(atStripe, share)) {
      await leaveOtherMoneyToAPerson(tx, { dispute, paymentId, share, transferId, atStripe, charge, now });
      return false;
    }
    // Stripe's total of refunds on the charge has to be the app's. (For a tip's share the charge is the tip's own
    // payment's, and so is the total.)
    const [parent] = share.contributionPaymentId
      ? await tx.select({ refundedCents: schema.contributionPayments.refundedCents }).from(schema.contributionPayments).where(eq(schema.contributionPayments.id, share.contributionPaymentId))
      : [];
    const refundedInBooks = parent ? parent.refundedCents : share.refundedCents;
    if (charge.amount_refunded !== refundedInBooks) {
      await tellOfRefundTotals(tx, paymentId, share.currency, charge.amount_refunded, refundedInBooks);
      return false;
    }
    // The host's share of the payment as it stands, in US cents; the part of it the bank took back (all of it, as a
    // rule); and the same part of what is in the host's account for it, in the host's own money.
    const shareCents = currentSplit(share).hostShareCents;
    const chargeLeftCents = charge.amount_captured - charge.amount_refunded;
    const leftCents = Math.max(0, shareCents - takenBefore);
    const basis: Basis = { sentCents: shareCents, transferCents: shareCents, refundsTookCents: 0, disputedCents: atStripe.amount, chargeLeftCents, transferLeftCents: leftCents, othersOpenCents: 0, sameDisputeCents: 0 };
    const owed = owedCents(basis);
    // (Counted in the host's own money: exactly the cents owed. takeback-rules.ts.)
    const ownAmount = ownAmountToTake({ owedCents: owed, leftCents, ownLeft: share.hostNetAmount ?? 0, sameMoney: inHostsMoney(share) });
    // In the host's own money the books and the account count the same cents: what is written down as taken is what
    // is really taken, also when less is left in the account than the books' share (a refund that failed after it
    // had gone through restores the books, and its money is on "Owed by hand", not in the account).
    const amountCents = inHostsMoney(share) && ownAmount !== null ? Math.min(owed, ownAmount) : owed;
    if (amountCents <= 0 || ownAmount === null) {
      // Nothing can be taken (an earlier dispute over the same payment took it all, say). Written down as "nothing
      // is owed", as for every other host, so this dispute is not looked at again and the host's collections do
      // not wait for it (own-account-collect.ts).
      const at = now.getTime() > Date.now() ? now : new Date();
      await tx
        .insert(debts)
        .values({ disputeId: dispute.id, paymentId, hostId: dispute.hostId, stripeTransferId: transferId, amountCents: 0, currency: share.currency, basis: JSON.stringify(basis), status: "nothing", toldAt: at, dueAt: null })
        .onConflictDoNothing();
      return false;
    }
    // Made already, by a run whose answer was lost? Otherwise it is made now, once, under the dispute's own label.
    let reversal: { id: string; amount: number } | null = null;
    await inTime(
      (async () => {
        for await (const one of stripe().transfers.listReversals(transferId, { limit: 100 }, { maxNetworkRetries: 0 })) {
          if (one.metadata?.disputeId === dispute.id && one.metadata?.what === "lost dispute") reversal = { id: one.id, amount: one.amount };
        }
      })(),
    );
    reversal ??= await inTime(
      stripe().transfers.createReversal(transferId, { amount: ownAmount, metadata: { disputeId: dispute.id, paymentId, what: "lost dispute" } }, { idempotencyKey: `lostdispute:${dispute.id}:${paymentId}`, maxNetworkRetries: 0 }),
    );
    const at = now.getTime() > Date.now() ? now : new Date();
    const [debt] = await tx
      .insert(debts)
      .values({ disputeId: dispute.id, paymentId, hostId: dispute.hostId, stripeTransferId: transferId, amountCents, currency: share.currency, basis: JSON.stringify(basis), status: "taken", toldAt: at, dueAt: null, stripeReversalId: reversal.id, takenAt: at })
      .onConflictDoNothing()
      .returning();
    if (!debt) return false;
    await tx
      .update(schema.payments)
      .set({ hostNetAmount: sql`greatest(0, coalesce(${schema.payments.hostNetAmount}, 0) - ${reversal.amount})`, updatedAt: at })
      .where(eq(schema.payments.id, paymentId));
    await addLedgerEntry(tx, { paymentId, kind: "host_takeback", amountCents, stripeRef: reversal.id, note: `Taken back out of the host's own Stripe account after a lost bank dispute (${dispute.id}), before the host had collected it.` });
    await tellHost(tx, debt, dispute, "taken-at-once", (said, facts) => said.takenAtOnceWords(facts));
    await tellFounders(tx, debt, dispute, "taken-at-once", takenAtOnceWordsForFounder);
    return false;
  });
  if (notLostAtStripe) await db.update(schema.disputes).set({ lookAgain: true }).where(eq(schema.disputes.id, dispute.id));
}

/**
 * A take-back was called off. Another dispute over the same share may have been told "nothing is owed" only because
 * this one had the amount set aside: those rows are taken away, so the next look works them out afresh (and writes a
 * notice of its own if something is owed after all). With the share's payment held.
 */
async function freeSetAside(tx: Tx, paymentId: string, disputeId: string | null = null): Promise<void> {
  // The same lock under which a dispute's shares are worked out (writeDebt), taken after the share's payment as
  // there: a share that is being worked out at this moment finishes first, and a "nothing" it writes is cleared here.
  if (disputeId) await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`takeback-dispute:${disputeId}`}))`);
  // On this share; and, for a dispute's take-back, on the other shares of the same dispute too: they share what the bank took.
  // (Never the row of a dispute whose figure is in another money, which a person settles: cleared, the helper would
  // find that dispute again and the host's collections would wait for it. leaveOtherMoneyToAPerson.)
  await tx.delete(debts).where(and(eq(debts.status, "nothing"), sql`${debts.basis} not like '%"bankInOtherMoney"%'`, disputeId ? or(eq(debts.paymentId, paymentId), eq(debts.disputeId, disputeId)) : eq(debts.paymentId, paymentId)));
  // A refund on this share that was looked at and got nothing is looked at again too.
  await tx
    .update(schema.refunds)
    .set({ debtLookedAt: null })
    .where(and(refundsOnShare(paymentId), eq(schema.refunds.afterCollection, true), eq(schema.refunds.status, "done"), notExists(tx.select({ one: sql`1` }).from(debts).where(eq(debts.refundId, schema.refunds.id)))));
}

// ---------------------------------------------------------------------------
// 1b. What a refund makes her owe (plans/46-part-3-money-owed.md, decisions 3, 4 and 7)
// ---------------------------------------------------------------------------

/** Refunds that were given after the share had been sent, are confirmed, and have not been looked at: in the order they were confirmed. */
async function refundsWithoutRow(only?: Only): Promise<string[]> {
  const rows = await db
    .select({ id: schema.refunds.id })
    .from(schema.refunds)
    // (Not a refund the host gave herself out of her earnings, plans/210: it is paid for by what was set aside, so
    // there is no take-back to write for it, ever. Left out here, or everything that waits for this list to be
    // empty, such as the wipe of a deleted account, would wait for ever.)
    .where(and(eq(schema.refunds.afterCollection, true), eq(schema.refunds.fromEarnings, false), eq(schema.refunds.status, "done"), isNull(schema.refunds.debtLookedAt), only ? inArray(schema.refunds.id, only.refundIds ?? []) : undefined))
    // In the order they were confirmed (their places), as the sums count them: where room is short, the earlier
    // refund's take-back gets it first.
    .orderBy(sql`${schema.refunds.afterCollectionNo} asc nulls last`, asc(schema.refunds.finishedAt), asc(schema.refunds.id));
  return rows.map((row) => row.id);
}

/**
 * The version of the Host Agreement that was in force for a payment, or null (decision 7): published (not a draft),
 * in effect at the moment Stripe gives for the charge, and accepted by this host before that second. An acceptance
 * in the very same second does not count: which came first cannot be shown.
 */
async function agreementInForce(reader: Reader, hostId: string, chargeAt: Date): Promise<string | null> {
  const version = currentVersion("host-agreement", chargeAt);
  if (version.draft || dayOfVersion(version.effectiveFrom).getTime() > chargeAt.getTime()) return null;
  const [line] = await reader
    .select({ acceptedAt: schema.agreementAcceptances.acceptedAt })
    .from(schema.agreementAcceptances)
    .where(and(eq(schema.agreementAcceptances.userId, hostId), eq(schema.agreementAcceptances.document, "host-agreement"), eq(schema.agreementAcceptances.version, version.version)));
  return line && line.acceptedAt.getTime() < Math.floor(chargeAt.getTime() / 1000) * 1000 ? version.version : null;
}

/**
 * Writes the take-back for one refund, with the share's payment held, and tells the host and the founder.
 *   - The amount: what this refund adds to what her share lost, never counted beyond what was sent, cut down to the
 *     room on the transfer (takeback-rules.ts, refundOwes).
 *   - Whether the app takes it by itself: only where the Host Agreement was in force for that payment. Otherwise the
 *     row says "waiting", has no due day, and the founder settles it.
 *   - Nothing is written while money is moving on the share (a reversal being taken, another refund with Stripe), or
 *     when Stripe cannot be asked: the next pass comes back. A passing fault never turns a take-back into one that
 *     waits for ever.
 */
async function writeRefundDebt(refundId: string, now: Date): Promise<void> {
  const [seen] = await db.select({ paymentId: schema.refunds.paymentId }).from(schema.refunds).where(eq(schema.refunds.id, refundId));
  if (!seen) return;
  // (For time of a member's call in a month charged in the host's name: the month's own payment, piece 5d.)
  const shareId = await shareOfRefund(db, seen.paymentId);
  await db.transaction(async (tx) => {
    const share = await lockPayment(tx, shareId);
    const [refund] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, refundId)).for("update");
    // (Never for a refund the host gave out of her earnings: she asked for it herself, and it is paid for by what
    // was set aside. No row in `host_debts`, no notice, no 14 days, no reversal at Stripe. plans/210, part B.)
    if (!refund || refund.status !== "done" || !refund.afterCollection || refund.fromEarnings || refund.debtLookedAt !== null) return;
    const looked = () => tx.update(schema.refunds).set({ debtLookedAt: now }).where(eq(schema.refunds.id, refund.id));
    const others = await tx.select().from(debts).where(eq(debts.paymentId, share.id));
    // Nothing to take back: her share lost nothing, or nothing was really sent for it (the payout fee ate it).
    if (others.some((other) => other.refundId === refund.id) || refund.hostOwesCents <= 0 || benefitCents(share) <= 0 || ((share.transferCents ?? 0) > 0 && !share.sellerCountry && !share.stripeTransferId) || (!share.callId && !share.contributionPaymentId && share.kind !== "member_month")) {
      await looked();
      return;
    }
    if (others.some((other) => other.status === "taking") || (await refundUnderWay(tx, share.id))) return;
    // Whose share it is, and where its charge lives: a call's own payment, or the payment of a contribution or a tip
    // (the PaymentIntent and the total of refunds are there; the share only carries the charge's number).
    const parentId = share.callId ? null : share.contributionPaymentId;
    const [parent] = parentId
      ? await tx
          .select({ hostId: schema.contributions.hostId, intentId: schema.contributionPayments.stripePaymentIntentId, refundedCents: schema.contributionPayments.refundedCents })
          .from(schema.contributionPayments)
          .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
          .where(eq(schema.contributionPayments.id, parentId))
      : [];
    const [ofCall] = share.callId ? await tx.select({ hostId: schema.calls.hostId }).from(schema.calls).where(eq(schema.calls.id, share.callId)) : [];
    // (The one payment of a month charged in the host's name: the host is the membership's.)
    const [ofMonth] =
      share.kind === "member_month" && share.monthId
        ? await tx.select({ hostId: schema.memberships.hostId }).from(schema.membershipMonths).innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId)).where(eq(schema.membershipMonths.id, share.monthId))
        : [];
    const call = ofCall ?? ofMonth ?? (parent ? { hostId: parent.hostId } : null);
    if (!call) return;
    // A member's call (plans/50-part-2-member-time-owed-back.md): the charge it carries is its month's, so the
    // PaymentIntent the charge must belong to is the month's. (Read, not locked: the month's locks come before the
    // payment's, never after.)
    // (The same for the one payment of a month charged in the host's name: the month keeps its PaymentIntent.)
    const [month] = (share.kind === "member_call" || share.kind === "member_month") && share.monthId ? await tx.select({ intentId: schema.membershipMonths.stripePaymentIntentId }).from(schema.membershipMonths).where(eq(schema.membershipMonths.id, share.monthId)) : [];
    const ownIntentId = parent ? parent.intentId : month ? month.intentId : share.stripePaymentIntentId;
    // (Less a refund she gave out of her earnings that came back: it stands in the app and not at Stripe, plans/210.)
    const ownRefundedCents = parent ? parent.refundedCents : share.refundedCents - (await cameBackCents(tx, share.id));
    // Both reads at once, one try each, under one limit of time: the share's payment is held meanwhile. A failure
    // here throws, and nothing is written.
    const [transfer, charge] = await inTime(
      Promise.all([
        // (A payment made in the host's name has no transfer of Connect's: its transfer is the payment's own, read
        // with the charge below.)
        share.sellerCountry || !share.stripeTransferId ? Promise.resolve(null) : stripe().transfers.retrieve(share.stripeTransferId, {}, { maxNetworkRetries: 0 }),
        share.stripeChargeId
          ? stripe()
              .charges.retrieve(share.stripeChargeId, share.sellerCountry ? { expand: ["transfer"] } : {}, { maxNetworkRetries: 0 })
              // Stripe says for good that it has no such charge: then there is no proof of the bank's time, and the
              // take-back waits for the founder (decision 7). Any other failure throws, and the next pass asks again.
              .catch((error: { code?: string }) => {
                if (error?.code === "resource_missing") return null;
                throw error;
              })
          : Promise.resolve(null),
      ]),
    );
    const intentOf = charge ? (typeof charge.payment_intent === "string" ? charge.payment_intent : (charge.payment_intent?.id ?? null)) : null;
    const fits = charge !== null && intentOf !== null && intentOf === ownIntentId;
    // Stripe's total of refunds on the charge has to be the app's: if Stripe knows of a refund the app has not
    // confirmed (or the other way round), nothing is worked out from a history that is not whole. Not marked as
    // looked at: the next pass asks again.
    // (Not for a member's call: giving its time back is no refund at Stripe, and what Stripe has refunded on the
    // month's charge is the month's own pay-backs, which the call's own total never held.)
    if (fits && !month && charge!.amount_refunded !== ownRefundedCents) {
      await tellOfRefundTotals(tx, share.id, share.currency, charge!.amount_refunded, ownRefundedCents);
      return;
    }
    // For a payment made in the host's name (plans/78, part 3a): the take-back will be taken out of the payment's
    // own transfer into the host's Stripe account. While Stripe does not show it, or what arrived there is not
    // written down, nothing is worked out: the next pass asks again.
    const ownTransfer = share.sellerCountry && charge?.transfer ? (typeof charge.transfer === "string" ? charge.transfer : charge.transfer.id) : null;
    if (share.sellerCountry && (!ownTransfer || share.hostNetAmount === null)) return;
    const basis: RefundBasis = {
      // (With what the share carried for a refund she gave out of her earnings: plans/210, part D.)
      sentCents: benefitCents(share),
      ...(share.refundCarriedCents > 0 ? { carriedCents: share.refundCarriedCents } : {}),
      reductionCents: refund.hostOwesCents,
      reductionsBeforeCents: await reductionsOn(tx, share.id, refund),
      // (Counted in US cents from the books for a payment made in the host's name: Stripe's own number for that
      // transfer is in the host's money.)
      transferLeftCents: (await leftOnTransfer(tx, share.id, transfer ? transfer.amount : (share.transferCents ?? 0), others)) + carriedLeft(share, others),
      othersOpenCents: others.filter((other) => RESERVED.includes(other.status)).reduce((sum, other) => sum + other.amountCents, 0),
      repaidOutsideCents: repaidOutsideStanding(others),
    };
    const amountCents = refundOwes({ ...basis, roomCents: roomOn({ transferLeftCents: basis.transferLeftCents, reservedCents: basis.othersOpenCents, repaidOutsideCents: basis.repaidOutsideCents }) });
    // The bank's hold, as near as it is recorded: Stripe's time for the charge that was held and then taken for this
    // payment, found by the number the app saved. A charge that does not fit the payment proves nothing.
    const chargeAt = fits ? new Date(charge!.created * 1000) : null;
    const agreementVersion = chargeAt ? await agreementInForce(tx, call.hostId, chargeAt) : null;
    const toldAt = now.getTime() > Date.now() ? now : new Date();
    const [debt] = await tx
      .insert(debts)
      .values({ refundId: refund.id, paymentId: share.id, hostId: call.hostId, stripeTransferId: ownTransfer ?? share.stripeTransferId, amountCents, currency: share.currency, basis: JSON.stringify(basis), status: amountCents <= 0 ? "nothing" : agreementVersion ? "told" : "waiting", toldAt, dueAt: null, chargeAt, agreementVersion })
      .onConflictDoNothing()
      .returning();
    await looked();
    if (!debt || amountCents <= 0) return;
    if (debt.status === "told") {
      const noticeEmailId = await tellHost(tx, debt, refund, "owed", (said, facts) => said.refundOwedWords(facts));
      await tx.update(debts).set({ noticeEmailId }).where(eq(debts.id, debt.id));
      await tellFounders(tx, debt, refund, "owed", refundOwedWordsForFounder);
    } else {
      await tellHost(tx, debt, refund, "waiting", (said, facts) => said.refundWaitingWords(facts));
      await tellFounders(tx, debt, refund, "waiting", refundWaitingWordsForFounder);
    }
  });
}

// ---------------------------------------------------------------------------
// 2. The bank decided the other way after all
// ---------------------------------------------------------------------------

/** The take-backs whose lost dispute Stripe now shows as won and that are not settled for that yet: what `settleChanged` works through. */
async function changedToSettle(only?: Only): Promise<Array<{ debt: HostDebt; dispute: Dispute }>> {
  // Still open; or ended with something to put right: money she paid back (taken, by hand, or outside the app), or a
  // cost of Connect's that a waiver or a settlement had booked.
  const toPutRight = and(inArray(debts.status, ["taken", "settled", "cancelled"]), isNull(debts.leftoverToldAt), or(eq(debts.status, "taken"), gt(debts.costBookedCents, 0), gt(debts.byHandCents, 0), gt(debts.repaidCents, 0)));
  return db
    .select({ debt: debts, dispute: schema.disputes })
    .from(debts)
    .innerJoin(schema.disputes, eq(schema.disputes.id, debts.disputeId))
    .where(and(eq(schema.disputes.outcome, "won"), or(inArray(debts.status, [...OPEN]), toPutRight), only ? inArray(debts.disputeId, only.disputeIds) : undefined));
}

/** Refunds that failed at Stripe after all and could not be undone at that moment (money was moving on their payment). */
async function refundsToUndo(only?: Only): Promise<Array<{ id: string; paymentId: string; failure: string | null }>> {
  return db
    .select({ id: schema.refunds.id, paymentId: schema.refunds.paymentId, failure: schema.refunds.failure })
    .from(schema.refunds)
    .where(and(isNotNull(schema.refunds.undoPendingAt), eq(schema.refunds.status, "done"), only ? inArray(schema.refunds.id, only.refundIds ?? []) : undefined));
}

/**
 * For the removing of a deleted person's details (plans/45-phone-apps/19c-wiping-an-account.md): what the helper's
 * pass still has to write down about these disputes and refunds, said by the pass's own selections and by nothing
 * else. Each line names the share's payment. While a payment is on this list, what follows from it (a take-back, a
 * line "owed by hand") may still have to reach the two people of that payment, so their details are kept.
 *
 * One line can stay on this list for good: a member's time given back after the host collected, whose pay-back to
 * the member's card can never be sent because a lost bank dispute froze its month (`refundStands` waits for that
 * pay-back, so the pass never looks at the refund). The wipe leaves that one out by itself (profiles/wiping.ts).
 */
export async function leftForThePass(only: Only): Promise<Array<{ paymentId: string; why: string; /** For a refund the pass has not looked at yet: that refund. */ refundId?: string }>> {
  const left: Array<{ paymentId: string; why: string; refundId?: string }> = [];
  for (const { paymentId } of await sharesWithoutRow(only)) left.push({ paymentId, why: "a bank dispute was lost, and what the host owes back for it is not worked out yet" });
  const unlooked = await refundsWithoutRow(only);
  if (unlooked.length > 0) {
    for (const refund of await db.select({ id: schema.refunds.id, paymentId: schema.refunds.paymentId }).from(schema.refunds).where(inArray(schema.refunds.id, unlooked))) left.push({ paymentId: refund.paymentId, refundId: refund.id, why: "a refund was given after the host had collected, and what she owes back for it is not worked out yet" });
  }
  for (const { debt } of await changedToSettle(only)) left.push({ paymentId: debt.paymentId, why: "a bank changed its decision on a dispute, and the take-back for it is not put right yet" });
  for (const refund of await refundsToUndo(only)) left.push({ paymentId: refund.paymentId, why: "a refund failed at Stripe after all and is not undone in the books yet" });
  return left;
}

/**
 * A lost dispute that Stripe now shows as won. A take-back that only has its notice is called off
 * by itself. One that is being taken is left alone until its action is finished, and is then either
 * back at its notice (and called off here) or taken. One that was taken is not given back by the
 * app: the founder and the host are told, once.
 */
async function settleChanged(now: Date, only?: Only): Promise<void> {
  for (const { debt, dispute } of await changedToSettle(only)) {
    await db
      .transaction(async (tx) => {
        await lockPayment(tx, debt.paymentId);
        const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
        if (!fresh || fresh.leftoverToldAt !== null) return;
        const open = OPEN.includes(fresh.status);
        if (!open && !["taken", "settled", "cancelled"].includes(fresh.status)) return;
        // With its notice only, objected to, or answered: called off. Nothing was lost after all.
        if (open) {
          await tx.update(debts).set({ status: "cancelled", cancelledAt: now, updatedAt: now }).where(eq(debts.id, fresh.id));
          await freeSetAside(tx, fresh.paymentId, fresh.disputeId);
          await tellHost(tx, fresh, dispute, "cancelled", (said, facts) => said.cancelledWords(facts, "won"));
        }
        // (Nothing more is kept back from her next payments for it; what they paid is part of what goes back to her.)
        await letEarningsGo(tx, fresh, now);
        await fellAway(tx, fresh, now, `the bank decided dispute ${dispute.id} the other way after all`);
        // What she had paid outside the app for it goes back to her and uses up no room any more: a take-back on
        // this share (or on a sister share of the dispute) that had got nothing is worked out again.
        if (!open) await freeSetAside(tx, fresh.paymentId, fresh.disputeId);
        // What she had really paid back for it, whichever way: the app does not give it back by itself.
        const paid = toGiveBackCents(fresh);
        if (paid > 0) {
          await writeOwedByHand(tx, { personId: fresh.hostId, reason: "fell_away", amountCents: paid, currency: fresh.currency, event: `debt:${fresh.id}`, paymentId: fresh.paymentId, debtId: fresh.id });
          const how = (fresh.repaidCents ?? 0) > 0 ? "paid" : "taken";
          const asPaid = { ...fresh, amountCents: paid, byHandCents: 0 };
          await tellHost(tx, asPaid, dispute, "leftover", (said, facts) => said.leftoverWords(facts, how));
          await tellFounders(tx, asPaid, dispute, "leftover", (facts) => leftoverWordsForFounder(facts, how));
        }
      })
      .catch((error) => log(`could not settle take-back ${debt.id} after its dispute was won`, error));
  }
}


/**
 * The cause of a take-back fell away (the bank decided the other way; the refund failed at Stripe after all): a cost
 * of Connect's that a waiver or a settlement had booked for it is taken off the books again, once, and the row is
 * marked as put right.
 */
async function fellAway(tx: Tx, debt: HostDebt, now: Date, why: string): Promise<void> {
  if (debt.costBookedCents > 0) await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "connect_cost", amountCents: -debt.costBookedCents, stripeRef: null, note: `Not a cost of ${APP_NAME}'s after all: ${why}.` });
  await tx.update(debts).set({ costBookedCents: 0, leftoverToldAt: now, updatedAt: now }).where(eq(debts.id, debt.id));
}

// ---------------------------------------------------------------------------
// 3. The due day: from the notice really sent
// ---------------------------------------------------------------------------

/**
 * What became of one email: the moment it arrived (sent, and reported as delivered), or why it has not.
 * Both are empty while it is still on its way.
 *
 * "Arrived" is judged by this very email, not by its address: the sending service accepted it, reported it as
 * delivered, and never reported it as bounced (provider-events.ts; neither mark is ever emptied, so the order of the
 * service's reports cannot matter). An email from before those reports were kept has neither mark and so has not
 * arrived as far as the app can show: the founder sends it again.
 */
async function deliveryOf(reader: Reader, emailId: string | null, now: Date): Promise<{ arrivedAt: Date | null; problem: string | null }> {
  const mail = schema.emailOutbox;
  const [email] = emailId ? await reader.select({ status: mail.status, sentAt: mail.sentAt, deliveredAt: mail.deliveredAt, bouncedAt: mail.bouncedAt, lastError: mail.lastError }).from(mail).where(eq(mail.id, emailId)) : [];
  if (!email) return { arrivedAt: null, problem: "there is no email for it" };
  if (email.bouncedAt) return { arrivedAt: null, problem: `it bounced${email.lastError ? ` (${email.lastError})` : ""}` };
  if (email.status === "failed") return { arrivedAt: null, problem: email.lastError ?? "it could not be sent" };
  if (email.status !== "sent") return { arrivedAt: null, problem: null };
  if (!email.sentAt) return { arrivedAt: null, problem: "it is marked as sent, with no time of sending" };
  // Arrived: sent, and reported as delivered. The days count from the later of the two moments, so a report that
  // comes a day after the sending gives the host that day too.
  if (email.deliveredAt) return { arrivedAt: new Date(Math.max(email.sentAt.getTime(), email.deliveredAt.getTime())), problem: null };
  // Sent, and the sending service has not said that it was delivered. For a while that is simply waiting.
  return { arrivedAt: null, problem: now.getTime() - email.sentAt.getTime() > CONFIRM_WITHIN_MS ? "the sending service has not confirmed that it was delivered" : null };
}

/**
 * The day a take-back should have as things stand, worked out from its emails (takeback-rules.ts, dueDay), and what
 * is wrong with them, if anything. `as` is the state it is judged in: for one that is being taken, the state it had
 * before.
 */
async function dayOf(reader: Reader, debt: HostDebt, now: Date, as: string = debt.status): Promise<{ day: Date | null; problems: Array<{ which: "notice" | "answer"; emailId: string | null; problem: string }> }> {
  const notice = await deliveryOf(reader, debt.noticeEmailId, now);
  const answer = as === "answered" ? await deliveryOf(reader, debt.answerEmailId, now) : null;
  const problems: Array<{ which: "notice" | "answer"; emailId: string | null; problem: string }> = [];
  if (notice.problem) problems.push({ which: "notice", emailId: debt.noticeEmailId, problem: notice.problem });
  if (answer?.problem) problems.push({ which: "answer", emailId: debt.answerEmailId, problem: answer.problem });
  return { day: dueDay({ status: as, promisedAt: debt.firstDueAt, noticeArrivedAt: notice.arrivedAt, answerArrivedAt: answer?.arrivedAt ?? null }), problems };
}

/** The emails the founder has been told about, as kept on the row. */
const toldAbout = (debt: Pick<HostDebt, "noticeProblemsTold">): string[] => debt.noticeProblemsTold.split(" ").filter(Boolean);

const sameDay = (a: Date | null, b: Date | null): boolean => (a === null ? b === null : b !== null && a.getTime() === b.getTime());

/**
 * Gives a take-back its due day, and takes it away again. The day is never kept by itself: every pass works it out
 * afresh from the emails (dueDay). So:
 *   - no day while the notice (or the answer to an objection) is still on its way, or not yet reported as delivered,
 *     as in a copy of the app with no sending service;
 *   - no day when that email failed, bounced, or was not reported as delivered within two days: the founder is told,
 *     once for each such email, and can send it again or call the take-back off;
 *   - a day that was given is taken away again when its email turns out to have bounced;
 *   - a take-back from before this rule keeps the day its notice named as the earliest, and gets a day only once a
 *     notice of it has provably arrived.
 * Everything is read and written with the share's payment held, the same lock the taking starts under and the same
 * lock a report from the sending service is written under.
 */
export async function dateNotices(now: Date, only?: Only): Promise<void> {
  const rows = await db.select().from(debts).where(and(inArray(debts.status, [...TAKEABLE]), within(only)));
  for (const debt of rows) {
    const dispute = await causeOf(db, debt);
    if (!dispute) continue;
    // A first look without the lock, only to leave alone what needs nothing. What is written is decided under it.
    const seen = await dayOf(db, debt, now);
    // (A take-back with no email at all for its notice, or for its answer, is told under a name of its own for each.)
    const nameOf = (one: (typeof seen.problems)[number]) => one.emailId ?? `no-${one.which}`;
    const untold = (problems: typeof seen.problems, row: Pick<HostDebt, "noticeProblemsTold">) => problems.filter((one) => !toldAbout(row).includes(nameOf(one)));
    if (sameDay(seen.day, debt.dueAt) && untold(seen.problems, debt).length === 0 && (seen.problems.length === 0) === (debt.noticeProblemToldAt === null)) continue;
    await db
      .transaction(async (tx) => {
        await lockPayment(tx, debt.paymentId);
        const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
        if (!fresh || !TAKEABLE.includes(fresh.status)) return;
        const { day, problems } = await dayOf(tx, fresh, now);
        // Each email that has something wrong is told to the founder once, on its own (a failed answer too, while
        // the notice is failing), and written down as told only when somebody was there to tell: with no admin in
        // the database, the next pass tries again.
        const told = toldAbout(fresh);
        for (const one of untold(problems, fresh)) {
          const key = nameOf(one);
          if ((await tellFounders(tx, fresh, dispute, `undelivered:${key}`, (facts) => notDeliveredWords(facts, one.which, one.problem))) > 0) told.push(key);
        }
        const toldAt = problems.length === 0 ? null : told.length > 0 ? (fresh.noticeProblemToldAt ?? now) : null;
        const firstDueAt = fresh.firstDueAt ?? (fresh.status === "told" ? day : null);
        const noticeProblemsTold = told.join(" ");
        if (sameDay(day, fresh.dueAt) && sameDay(firstDueAt, fresh.firstDueAt) && sameDay(toldAt, fresh.noticeProblemToldAt) && noticeProblemsTold === fresh.noticeProblemsTold) return;
        await tx.update(debts).set({ dueAt: day, firstDueAt, noticeProblemToldAt: toldAt, noticeProblemsTold, updatedAt: now }).where(eq(debts.id, fresh.id));
      })
      .catch((error) => log(`could not give take-back ${debt.id} its due day`, error));
  }
}

// ---------------------------------------------------------------------------
// 4. An objection, and the founder's answer
// ---------------------------------------------------------------------------

/**
 * Refused for a reason a person can read. Nothing was changed.
 *
 * What a host is refused with ("I think this is wrong") is made from an entry of the area "owed-refusals"
 * (./refusal-words.ts), so whoever catches it can say it in her language (`refusalSaid`; `refuseWith` at the phone
 * apps' door; plans/171, piece 4h). What only the founder is refused with is made from a finished text and is
 * shown as it is, in English.
 */
export class DebtError<T extends string = string> extends Refusal<T> {}

const tidy = (text: string): string => text.replace(/\r\n/g, "\n").trim();

/** One take-back with its cause (its dispute, or its refund), both read with the share's payment held and the row locked. */
async function lockedDebt(tx: Tx, debtId: string): Promise<{ debt: HostDebt; dispute: Cause } | null> {
  const [found] = await tx.select({ paymentId: debts.paymentId }).from(debts).where(eq(debts.id, debtId));
  if (!found) return null;
  await lockPayment(tx, found.paymentId);
  const [debt] = await tx.select().from(debts).where(eq(debts.id, debtId)).for("update");
  if (!debt) return null;
  const dispute = await causeOf(tx, debt);
  return dispute ? { debt, dispute } : null;
}

/**
 * "I think this is wrong", pressed by the host: nothing is taken until the founder has decided. Judged with the share's
 * payment held, the same lock the taking starts under, so an objection made a moment before the due day always wins.
 * Only while the take-back has its notice: one whose objection was answered cannot be objected to again here.
 */
export async function objectToDebt(input: { debtId: string; hostId: string; objection: string; disputeId?: string; now?: Date }): Promise<void> {
  const now = input.now ?? new Date();
  const objection = tidy(input.objection);
  if (objection.length < OBJECTION.min) throw new DebtError(OWED_REFUSALS.tooShort);
  if (objection.length > OBJECTION.max) throw new DebtError(OWED_REFUSALS.tooLong);
  await db.transaction(async (tx) => {
    const found = await lockedDebt(tx, input.debtId);
    // (A take-back named together with another dispute's page is not that page's to object to.)
    if (!found || found.debt.hostId !== input.hostId || (input.disputeId !== undefined && found.debt.disputeId !== input.disputeId)) throw new DebtError(OWED_REFUSALS.notYours);
    const { debt, dispute } = found;
    if (!canObject(debt)) throw new DebtError(debt.status === "objected" ? OWED_REFUSALS.alreadyObjected : debt.status === "answered" ? OWED_REFUSALS.alreadyAnswered : OWED_REFUSALS.noLonger);
    const [held] = await tx.update(debts).set({ status: "objected", objectedAt: now, objection, dueAt: null, updatedAt: now }).where(eq(debts.id, debt.id)).returning();
    await tellHost(tx, held, dispute, "objected", (said, facts) => said.objectedWords(facts));
    await tellFounders(tx, held, dispute, "objected", (facts) => objectedWordsForFounder(facts, objection));
  });
}

/**
 * Every taking of a take-back's money so far, with Stripe's own time on each: the app's own reversal, and each
 * reversal made by hand that the founder counted as having paid it (all its parts counted for this take-back
 * together). The time is Stripe's, read by the reversal's number: when Connect booked or counted it can be days
 * later. Throws when Stripe cannot be asked.
 */
async function takingsOf(debt: Pick<HostDebt, "id" | "status" | "amountCents" | "stripeTransferId" | "stripeReversalId">): Promise<Array<{ reversalId: string; cents: number; at: Date }>> {
  const taken = await db
    .select({ reversalId: counts.stripeReversalId, cents: sql<number>`sum(${counts.cents})::int` })
    .from(counts)
    .where(and(eq(counts.debtId, debt.id), eq(counts.kind, "paid")))
    .groupBy(counts.stripeReversalId);
  if (debt.status === "taken" && debt.stripeReversalId) taken.push({ reversalId: debt.stripeReversalId, cents: debt.amountCents });
  const takings: Array<{ reversalId: string; cents: number; at: Date }> = [];
  for (const one of taken) {
    // (A take-back with no transfer has no reversal either: all of it comes out of her next payments.)
    const transferId = debt.stripeTransferId;
    if (!transferId) continue;
    const reversal = await lookUp(() => stripe().transfers.retrieveReversal(transferId, one.reversalId, {}, { maxNetworkRetries: 0 }));
    takings.push({ ...one, at: new Date(reversal.created * 1000) });
  }
  return takings;
}

/**
 * One line on "Owed by hand" for one taking that Stripe made after her objection had arrived: that taking's own
 * amount, under that reversal's number, so each taking is on the list once and nothing is added up.
 */
const objectionLine = (tx: Tx, debt: Pick<HostDebt, "id" | "hostId" | "paymentId" | "currency">, reversalKey: string, cents: number) =>
  writeOwedByHand(tx, { personId: debt.hostId, reason: "objection_in_time", amountCents: cents, currency: debt.currency, event: `debt:${debt.id}:${reversalKey}`, paymentId: debt.paymentId, debtId: debt.id });

/**
 * Held while an objection is being written down, and while a request for a take-back's money is being sent to Stripe
 * (sendUnlessObjected): the two never overlap. Taken before any other lock, and let go when the step ends.
 */
const sendLock = (tx: Tx, debtId: string) => tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`takeback-send:${debtId}`}))`);

/** What entering an objection came to: held; written down while it is being taken; or, for one already taken, in time or too late. */
export type Held = "held" | "recorded" | "in_time" | "late";

/**
 * The founder enters an objection that came by email. A host who deleted her account can object no other way, and
 * an email can be read days after it came: what counts is when it ARRIVED (`arrivedAt`, typed by the founder; this
 * moment when none is given), and that moment is stored as the objection's.
 *   - It only has its notice (also after its day has come: the 14 days are the earliest day of taking, not the end
 *     of her right to object): held, the same as by the host's own button.
 *   - It is being taken: written down, and the taking is left alone until Stripe has answered. Nothing is sent to
 *     Stripe from this moment (sendUnlessObjected). If Stripe did not take it, it is then "objected" (backToTold);
 *     if Stripe did, and her email had arrived before, a line "an objection made in time" is written (applyTaken).
 *   - It was taken: written down.
 * Whatever its state: each taking that Stripe made AFTER her email arrived, by Stripe's own time on that reversal,
 * gets a line "an objection made in time" for that taking's own amount. What was taken before her email is not on it.
 * Once only: not where an objection is on record already. False when it is not possible (any more).
 */
export async function holdDebt(input: { debtId: string; adminId: string; note: string; arrivedAt?: Date; disputeId?: string; now?: Date }): Promise<Held | false> {
  const now = input.now ?? new Date();
  const arrivedAt = input.arrivedAt ?? now;
  if (Number.isNaN(arrivedAt.getTime()) || arrivedAt.getTime() > now.getTime()) throw new DebtError("Enter the day and time the host's email arrived. It cannot be in the future.");
  const note = tidy(input.note) || "The host objected by email.";
  const [seen] = await db.select().from(debts).where(eq(debts.id, input.debtId));
  if (!seen || (input.disputeId !== undefined && seen.disputeId !== input.disputeId) || !canHold(seen)) return false;
  // Stripe is asked before any lock is taken.
  const takings = await takingsOf(seen);
  return db.transaction(async (tx) => {
    // First of all: no request for this money is being sent to Stripe while this is written, and none after it.
    await sendLock(tx, input.debtId);
    const found = await lockedDebt(tx, input.debtId);
    if (!found || !canHold(found.debt)) return false;
    const { debt } = found;
    // Taken, or a part of it counted, while Stripe was asked: what was read above is no longer the whole of it.
    if (debt.status !== seen.status || debt.byHandCents !== seen.byHandCents) throw new DebtError("This take-back changed a moment ago. Nothing was written down. Please send the form again.");
    const record = { objectedAt: arrivedAt, objection: note.slice(0, 2000), updatedAt: now };
    // (Nothing else reads these two fields on a take-back that is being taken or was taken: its state stays as it is.)
    await tx.update(debts).set(debt.status === "told" ? { ...record, status: "objected", dueAt: null } : record).where(eq(debts.id, debt.id));
    const after = takings.filter((one) => objectedInTime(arrivedAt, one.at));
    for (const one of after) await objectionLine(tx, debt, one.reversalId, one.cents);
    // The part that comes out of her next payments (plans/210, part D) is kept back only from the take-back's day:
    // her email came before that day, so all of that part came after it. Nothing more is kept back, and what her
    // payments have paid of it gets a line too.
    const earnedAfter = debt.status === "taken" && debt.toEarnCents > 0 && debt.takenAt !== null && objectedInTime(arrivedAt, debt.takenAt);
    if (earnedAfter) {
      await letEarningsGo(tx, debt, now);
      if (debt.earnedCents > 0) await objectionLine(tx, debt, "earned", debt.earnedCents);
    }
    const outcome: Held = debt.status === "told" ? "held" : debt.status === "taking" ? "recorded" : after.length > 0 || earnedAfter ? "in_time" : "late";
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action: outcome === "held" ? "take-back held for an objection" : "objection to a take-back entered", targetUserId: debt.hostId, targetId: debt.id, detail: `The host's email arrived ${arrivedAt.toISOString()}.` });
    return outcome;
  });
}

/**
 * The founder has read the objection and it is taken after all. The answer goes to the host in writing; the take-back
 * gets no due day here: that comes from the answer's email really going out (3 days after it, and never before the
 * first due day).
 */
export async function answerObjection(input: { debtId: string; adminId: string; answer: string; disputeId?: string; now?: Date }): Promise<boolean> {
  const now = input.now ?? new Date();
  const answer = tidy(input.answer);
  if (answer.length < 10) throw new DebtError("Write the answer the host will read: why it is taken after all.");
  if (answer.length > 2000) throw new DebtError("Please keep the answer under 2,000 characters.");
  return db.transaction(async (tx) => {
    const found = await lockedDebt(tx, input.debtId);
    if (!found || (input.disputeId !== undefined && found.debt.disputeId !== input.disputeId) || !canAnswer(found.debt)) return false;
    const { debt, dispute } = found;
    const [answered] = await tx.update(debts).set({ status: "answered", answer, answeredAt: now, answeredBy: input.adminId, dueAt: null, noticeProblemToldAt: null, updatedAt: now }).where(eq(debts.id, debt.id)).returning();
    const answerEmailId = await tellHost(tx, answered, dispute, "answered", (said, facts) => said.answeredWords(facts, answer));
    await tx.update(debts).set({ answerEmailId }).where(eq(debts.id, debt.id));
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action: "objection to a take-back answered: taken after all", targetUserId: debt.hostId, targetId: debt.id });
    return true;
  });
}

/**
 * The founder sends the notice (or the answer to an objection) again, when the first one did not arrive: it failed,
 * it bounced, or the sending service never said that it was delivered. A new message and a new email, with the same
 * words; the days count from this one arriving, and never end before a day an earlier notice named. Only for a
 * take-back that has something wrong with its email: one that has its day needs no second notice.
 */
export async function sendNoticeAgain(input: { debtId: string; adminId: string; disputeId?: string; now?: Date }): Promise<boolean> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const found = await lockedDebt(tx, input.debtId);
    if (!found || (input.disputeId !== undefined && found.debt.disputeId !== input.disputeId) || !TAKEABLE.includes(found.debt.status)) return false;
    const { debt, dispute } = found;
    const { problems } = await dayOf(tx, debt, now);
    // The notice first; the answer only when the notice itself is fine.
    const [first] = problems;
    if (!first) return false;
    const which = first.which;
    const [waiting] = await tx.update(debts).set({ dueAt: null, noticeProblemToldAt: null, updatedAt: now }).where(eq(debts.id, debt.id)).returning();
    // A key of its own, so that it is a new message and a new email beside the first.
    const again = `again:${now.getTime()}`;
    if (which === "answer") {
      const answerEmailId = await tellHost(tx, waiting, dispute, `answered:${again}`, (said, facts) => said.answeredWords(facts, debt.answer ?? ""));
      await tx.update(debts).set({ answerEmailId }).where(eq(debts.id, debt.id));
    } else {
      // The notice again says where things stand now: one whose objection was answered is not told to press a
      // button it no longer has.
      const noticeEmailId = await tellHost(tx, waiting, dispute, `owed:${again}`, (said, facts) => said.noticeAgainWords(facts, debt.status === "answered" ? (debt.answer ?? "") : null));
      await tx.update(debts).set({ noticeEmailId }).where(eq(debts.id, debt.id));
    }
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action: `take-back: the ${which} was sent again`, targetUserId: debt.hostId, targetId: debt.id });
    return true;
  });
}

// ---------------------------------------------------------------------------
// 5. Taking it
// ---------------------------------------------------------------------------

/** Asks Stripe to take the amount back out of the transfer. The take-back's id goes with it, so it can be found again. */
export async function reverseAtStripe(params: TakeParams, label: string): Promise<{ id: string; /** Stripe's own time on the reversal, in seconds. */ created: number }> {
  // The attempt's own label goes with it, so that this very request can be told from any other reversal of the
  // transfer. A taking that was written down before labels existed is sent again exactly as it first was, without
  // one: the same label must carry the same request.
  const metadata: Record<string, string> = params.labelled ? { debtId: params.debtId, attempt: label } : { debtId: params.debtId };
  // One try, within a limit of time: a request that Stripe's library sent again by itself could reach Stripe after an
  // objection was written down. Without an answer, the helper finds out what happened (recoverTakeback).
  return stripe().transfers.createReversal(params.transferId, { amount: askedOf(params), metadata }, { idempotencyKey: label, maxNetworkRetries: 0, timeout: SEARCH_WITHIN_MS });
}

/**
 * Sends a take-back's request to Stripe, the first one or a repeat, unless an objection is on record and not
 * answered. The look and the sending are one step under the lock an objection is written under (holdDebt): an
 * objection is either seen here, or it waits until this request has gone out. Null when nothing was sent.
 */
async function sendUnlessObjected(params: TakeParams, label: string): Promise<{ id: string; created: number } | null> {
  return db.transaction(async (tx) => {
    await sendLock(tx, params.debtId);
    const [row] = await tx.select({ objectedAt: debts.objectedAt, answeredAt: debts.answeredAt }).from(debts).where(eq(debts.id, params.debtId));
    if (!row || objectionOpen(row)) return null;
    return reverseAtStripe(params, label);
  });
}

/**
 * Stripe did it: the row is "taken", the money record gets its line, and the host is told. With the share's payment held.
 *
 * `reversedAt` is Stripe's own time on the reversal. If an objection was entered while the answer was out and is not
 * answered, and her email had arrived before that time, the amount goes onto the list "Owed by hand" in this same
 * step, and the founder is told.
 */
export async function applyTaken(tx: Tx, params: TakeParams, reversalId: string, reversedAt: Date): Promise<void> {
  const now = new Date();
  const [debt] = await tx
    .update(debts)
    .set({ status: "taken", stripeReversalId: reversalId, takenAt: now, updatedAt: now })
    .where(and(eq(debts.id, params.debtId), eq(debts.status, "taking")))
    .returning();
  if (!debt) return;
  // For a payment made in the host's name: what is left of it in the host's own money is less by what was taken.
  if (params.ownAmount) {
    await tx
      .update(schema.payments)
      .set({ hostNetAmount: sql`greatest(0, coalesce(${schema.payments.hostNetAmount}, 0) - ${params.ownAmount})`, updatedAt: now })
      .where(eq(schema.payments.id, debt.paymentId));
  }
  const cause = await causeOf(tx, debt);
  const why = debt.refundId ? `a refund given after the host had collected (${debt.refundId})` : `a lost bank dispute (${debt.disputeId})`;
  await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "host_takeback", amountCents: debt.amountCents, stripeRef: reversalId, note: `Taken back from the host after ${why}.` });
  if (cause) await tellHost(tx, debt, cause, "taken", (said, facts) => (isRefund(cause) ? said.refundTakenWords(facts) : said.takenWords(facts)));
  if (objectionOpen(debt) && objectedInTime(debt.objectedAt!, reversedAt)) {
    // This taking's own amount, under its reversal's number. (What a reversal by hand had taken before is judged by
    // its own time, where the objection is entered or the reversal is counted.)
    await objectionLine(tx, debt, reversalId, debt.amountCents);
    if (cause) await tellFounders(tx, debt, cause, "objection-in-time", objectionInTimeWordsForFounder, true);
  }
}

/**
 * It did not happen: the row is back where it stood (at its notice, or "answered" if an objection had been answered,
 * so that it cannot be objected to a second time), with what Stripe said. Tried again a day later. With the share's
 * payment held.
 *
 * With an objection that was entered while it was being taken and is not answered, it goes to "objected" and loses
 * its day: there is no second try before the founder has decided.
 */
export async function backToTold(tx: Tx, debtId: string, message: string): Promise<void> {
  const now = new Date();
  const open = sql`${debts.objectedAt} is not null and ${debts.answeredAt} is null`;
  await tx
    .update(debts)
    .set({
      status: sql`case when ${open} then 'objected' when ${debts.answer} is not null then 'answered' else 'told' end`,
      dueAt: sql`case when ${open} then null else ${debts.dueAt} end`,
      refusal: message,
      refusedAt: now,
      firstRefusedAt: sql`coalesce(${debts.firstRefusedAt}, ${now.toISOString()}::timestamptz)`,
      // (A part that was to come out of her next payments is owed whole again: nothing is kept back from her
      // earnings for a take-back that is open. It is split again on the day it is next tried. plans/210, part D.)
      amountCents: sql`${debts.amountCents} + ${debts.toEarnCents} - ${debts.earnedCents}`,
      toEarnCents: sql`${debts.earnedCents}`,
      updatedAt: now,
    })
    .where(and(eq(debts.id, debtId), eq(debts.status, "taking")));
}

/** The money action of one take-back, on its share's payment. `now` is the moment it is judged at (the helper's pass). */
export function takePlan(debt: Pick<HostDebt, "id" | "paymentId">, now: Date = new Date()): OperationPlan<TakeParams, { /** Stripe's own time on the reversal, in seconds. */ reversedAt: number }> {
  return {
    paymentId: debt.paymentId,
    kind: "take_back",
    labelBase: takebackLabel(debt.id),
    // With the share's payment held, everything is judged again on the row as it is now: only a take-back that has
    // its notice, whose 14 days are over and that was not refused within the last day is started, and only while
    // its dispute is still recorded as lost. One that was cancelled, is being taken or was taken is refused here,
    // and nothing is written down.
    prepare: async (payment, tx) => {
      const [row] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
      if (!row || !dueToTake(row, now)) throw new MoneyError("This take-back is not waiting to be taken.");
      // The day on the row was worked out a moment ago. Here, with the share's payment held, the emails are read once
      // more: a notice that bounced since, or that turns out not to have gone out, stops it at the last moment.
      const { day } = await dayOf(tx, row, now);
      if (day === null || now < day) throw new MoneyError("The notice of this take-back is not confirmed as delivered, or its day has not come.");
      // What it comes from, as it stands now: a dispute still recorded as lost, or a refund still confirmed.
      const cause = await causeOf(tx, row);
      if (!cause) throw new MoneyError("What this take-back comes from is gone.");
      if (isRefund(cause) ? cause.status !== "done" : cause.outcome !== "lost") throw new MoneyError(isRefund(cause) ? "The refund of this take-back is not confirmed." : "The dispute of this take-back is not lost any more.");
      // A refund Stripe has said failed after all, whose undoing waits for money to stop moving: nothing is taken for it.
      if (isRefund(cause) && cause.undoPendingAt !== null) throw new MoneyError("The refund of this take-back failed at Stripe and is being undone.");
      // The share of a contribution or a tip: its refunds are actions of the contribution's payment, which this
      // action's own place on the share does not keep out. Nothing is taken while one of them is unanswered.
      if (isRefund(cause) && cause.contributionRefundId !== null && (await refundUnderWay(tx, row.paymentId))) throw new MoneyError("A refund of this contribution is with Stripe and unanswered, so nothing is taken from its share now.");
      // And never for more than is left to take out of the transfer, as the app knows it at this moment. Where the
      // share carried a refund she gave out of her earnings (plans/210, part D), what the transfer has no room for
      // comes out of her next payments instead, as far as the share carried: that part is moved off the amount in
      // this very step, with "taking". If Stripe refuses, it is put back (backToTold).
      const room = await roomToTake(tx, row);
      const move = row.amountCents > room ? Math.min(row.amountCents - room, carriedLeft(payment, await tx.select({ toEarnCents: debts.toEarnCents, leftoverToldAt: debts.leftoverToldAt }).from(debts).where(eq(debts.paymentId, payment.id)))) : 0;
      const amountCents = row.amountCents - move;
      if (amountCents > room) throw new MoneyError("More is owed than can still be taken out of this transfer.");
      // (All of it comes out of her next payments: that is written down without Stripe, in takeOne.)
      if (amountCents <= 0) throw new MoneyError("Nothing of this take-back is taken out of a transfer.");
      // A payment made in the host's name: what is asked of Stripe is in the host's own money (takeback-rules.ts).
      let ownAmount: number | null = null;
      if (payment.sellerCountry) {
        const before = await tx.select({ status: debts.status, amountCents: debts.amountCents }).from(debts).where(eq(debts.paymentId, payment.id));
        const leftCents = (payment.transferCents ?? 0) - before.filter((one) => one.status === "taken").reduce((sum, one) => sum + one.amountCents, 0);
        ownAmount = ownAmountToTake({ owedCents: amountCents, leftCents, ownLeft: payment.hostNetAmount ?? 0, sameMoney: inHostsMoney(payment) });
        if (ownAmount === null) throw new MoneyError("Nothing is left of this payment in the host's own money to take this from.");
        // In the host's own money the cents are the same on both sides: a take-back is never written down as taken
        // in full when less than that can be asked of Stripe (plans/182, part 10). A person looks.
        if (inHostsMoney(payment) && ownAmount < amountCents) throw new MoneyError("Less is left of this payment in the host's own Stripe account than is owed, so it is not taken by itself.");
      }
      // (A share that went whole to a refund of hers has no transfer: its take-back never comes this far, takeOne.)
      if (!row.stripeTransferId) throw new MoneyError("Nothing was transferred for this share, so nothing can be taken out of a transfer.");
      await tx.update(debts).set({ status: "taking", amountCents, toEarnCents: row.toEarnCents + move, updatedAt: new Date() }).where(eq(debts.id, row.id));
      return { debtId: row.id, transferId: row.stripeTransferId, amountCents, labelled: true, ...(ownAmount !== null ? { ownAmount } : {}) };
    },
    execute: async (params, label) => {
      const reversal = await sendUnlessObjected(params, label);
      // An objection was written down between the step that started this taking and the request: nothing was sent,
      // and the take-back goes to "objected" (backToTold).
      if (!reversal) throw new NotSentError("An objection was entered before the request went out, so nothing was asked of Stripe.");
      return { stripeId: reversal.id, result: { reversedAt: reversal.created } };
    },
    apply: (_payment, params, outcome, tx) => applyTaken(tx, params, outcome.stripeId, new Date(outcome.result.reversedAt * 1000)),
    onRefused: (_payment, params, message, tx) => backToTold(tx, params.debtId, message),
  };
}

/** One take-back whose notice is over. For one that comes from a dispute, Stripe is first asked whether the dispute is still lost. */
async function takeOne(debt: HostDebt, now: Date): Promise<void> {
  if (debt.disputeId) {
    const disputeId = debt.disputeId;
    const [dispute] = await db.select({ outcome: schema.disputes.outcome }).from(schema.disputes).where(eq(schema.disputes.id, disputeId));
    // Not lost in the record any more (an appeal is open, or it was won): nothing is taken while that is so.
    if (dispute?.outcome !== "lost") return;
    const atStripe = await stripe().disputes.retrieve(disputeId);
    if (outcomeOf(atStripe.status) !== "lost") {
      await db.update(schema.disputes).set({ lookAgain: true }).where(eq(schema.disputes.id, disputeId));
      return;
    }
  }
  // A take-back that comes from a refund: Stripe is asked once more whether that refund still stands. A refund Stripe
  // first confirmed can fail afterwards; then the customer got nothing, and nothing is owed.
  if (debt.refundId && !(await refundStands(debt.refundId, now))) return;
  // Nor while Stripe's total of refunds on the charge is not the app's: then no new take-back is worked out for the
  // payment (writeRefundDebt), and one that was written before is not taken either. The founder is told, once for
  // that pair of totals.
  if (debt.refundId) {
    const apart = await refundTotalsApart(debt.paymentId);
    if (apart) {
      await db.transaction((tx) => tellOfRefundTotals(tx, debt.paymentId, debt.currency, apart.atStripeCents, apart.inAppCents));
      return;
    }
  }
  // A reversal somebody made by hand on this transfer, that nobody has accounted for: it may already have paid
  // this very take-back. Nothing more is taken from the transfer until the founder has said what it was for.
  const byHand = await handReversalsOpen(debt);
  if (byHand.length > 0) {
    await tellOfHand(debt, byHand, now);
    return;
  }
  if (debt.handToldAt) await db.update(debts).set({ handToldAt: null, updatedAt: now }).where(eq(debts.id, debt.id));
  // Never more than the app's own record says is left to take out of the transfer. What the founder has recorded
  // since the take-back was written (a payment outside the app, a part of a reversal made by hand) may have used the
  // room up. Then nothing is taken, the founder is told once, and it is theirs to settle.
  const fits = await db.transaction(async (tx) => {
    await lockPayment(tx, debt.paymentId);
    const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
    if (!fresh || !TAKEABLE.includes(fresh.status)) return false;
    const share = await tx.select({ currency: schema.payments.currency, hostCurrency: schema.payments.hostCurrency, sellerCountry: schema.payments.sellerCountry, hostNetAmount: schema.payments.hostNetAmount, refundCarriedCents: schema.payments.refundCarriedCents }).from(schema.payments).where(eq(schema.payments.id, fresh.paymentId));
    // For a payment in the host's own money the room is also never more than is left of it in the host's own Stripe
    // account (plans/182, part 10): the same cents on both sides, so a take-back is not written down as taken in
    // full when less can be asked of Stripe. (A refund that failed after it had gone through restores the books
    // and not the account.) Told and left to the founder like every other "no room".
    const inAccount = share[0]?.sellerCountry && inHostsMoney(share[0]) ? (share[0].hostNetAmount ?? 0) : Infinity;
    const room = Math.min(await roomToTake(tx, fresh), inAccount);
    // The share carried a refund she gave out of her earnings, so less was transferred for it than she had of it
    // (plans/210, part D). What its own transfer has no room for comes out of her next payments instead, as far as
    // the share carried. It is kept back from her earnings only once the take-back is done at Stripe
    // (keepBackFromEarnings).
    if (fresh.amountCents > room && share[0]) {
      const move = Math.min(fresh.amountCents - room, carriedLeft(share[0], await tx.select({ toEarnCents: debts.toEarnCents, leftoverToldAt: debts.leftoverToldAt }).from(debts).where(eq(debts.paymentId, fresh.paymentId))));
      if (move > 0 && move === fresh.amountCents) {
        // Nothing is left to take at Stripe: the take-back is done there, and her next payments pay all of it.
        // Judged once more on the row as it is now, as the taking at Stripe is (takePlan): its day has come, its
        // notice is still confirmed, and what it comes from still stands.
        const cause = await causeOf(tx, fresh);
        const stands = cause !== null && (isRefund(cause) ? cause.status === "done" && cause.undoPendingAt === null : cause.outcome === "lost");
        const { day } = await dayOf(tx, fresh, now);
        if (!stands || !dueToTake(fresh, now) || day === null || now < day) return false;
        await tx.update(debts).set({ status: "taken", takenAt: now, amountCents: 0, toEarnCents: fresh.toEarnCents + move, updatedAt: now }).where(eq(debts.id, fresh.id));
        return false;
      }
      // (A part of it: written down in the step that starts the taking at Stripe, together with it. takePlan.)
      if (fresh.amountCents - move <= room) return true;
    }
    if (fresh.amountCents <= room) return true;
    const cause = await causeOf(tx, fresh);
    if (cause) await tellFounders(tx, fresh, cause, "noroom", (facts) => noRoomWordsForFounder(facts, formatMoney(room, fresh.currency)), true);
    return false;
  });
  if (!fits) return;
  try {
    await runMoneyOperation(takePlan(debt, now));
  } catch (error) {
    // A clear "no" put the row back to its notice (tried again tomorrow). No clear answer leaves the action
    // written down: the helper's check of unfinished actions finds out what happened.
    if (error instanceof MoneyError || error instanceof OutcomeUnknownError) console.log(`[disputes] take-back ${debt.id} was not taken now: ${error.message}`);
    else throw error;
  }
}

/** Only after this long is "Stripe's list does not show it" taken as "it did not happen": an hour after the last moment the request may still have been sent. */
const SETTLED_AFTER_MS = 24 * 3_600_000;
/** A repeat under the same label is sent up to this age of the action (Stripe keeps a label for 24 hours). */
const RESEND_UNTIL_MS = 23 * 3_600_000;

/**
 * Asking Stripe what it has is not the action itself. If the asking fails, even with a clear "no" (no permission,
 * say), that proves nothing about the take-back: it stays unanswered and is looked at again.
 */
async function lookUp<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    throw new Error(`Could not look this up at Stripe: ${errorSummary(error)}`);
  }
}

/**
 * For the helper's check of unfinished money actions (payments/jobs.ts): what became of a take-back that got no answer.
 *   - While a repeat is safe AND the dispute is still lost (here and at Stripe): the same request under the same
 *     label, which gives the first reply back, or does it now. A repeat can be the first time Stripe really does
 *     it, so it is never sent for a dispute that is no longer lost. A repeat that brings no reversal, whatever
 *     Stripe said to it, settles nothing by itself.
 *   - Then, and otherwise, every page of the transfer's own reversals is searched for this take-back's id.
 *   - "It did not happen" is concluded only from a search that was read to the end, and only once the request can no
 *     longer be on its way (24 hours; a repeat is sent up to 23). Before that, nothing is concluded.
 *   - With an objection on record that is not answered (the founder entered her email while the answer was out): no
 *     repeat at all, from that moment. A repeat could take her money for the first time after her objection. Only
 *     Stripe's list is searched; the row stays "being taken" until the search after the 24 hours finds nothing (then it
 *     is "objected"), or a reversal turns up (then it is booked, and "Owed by hand" gets its line if she was in time).
 */
export async function recoverTakeback(operation: { id: string; paymentId: string | null; label: string; createdAt: Date }, params: TakeParams, canRepeat: boolean): Promise<void> {
  if (!operation.paymentId) return;
  const [row] = await db.select({ disputeId: debts.disputeId, refundId: debts.refundId, objectedAt: debts.objectedAt, answeredAt: debts.answeredAt }).from(debts).where(eq(debts.id, params.debtId));
  const disputeId = row?.disputeId ?? null;
  const [dispute] = disputeId ? await db.select({ outcome: schema.disputes.outcome }).from(schema.disputes).where(eq(schema.disputes.id, disputeId)) : [];
  const age = () => Date.now() - operation.createdAt.getTime();
  // A repeat can be the first time Stripe really does it. So it is sent only while everything that allowed the
  // first request still holds: the dispute is still lost (here and at Stripe), and the notice (and an answer) has
  // arrived and its day has come. A reversal Stripe already made is found and booked below either way.
  // (A take-back that comes from a refund has no dispute to ask about: its refund is checked under the lock below.)
  let resend = canRepeat && Boolean(row) && !objectionOpen(row) && (disputeId ? dispute?.outcome === "lost" : true);
  // (If Stripe cannot be asked about the dispute, nothing is sent again; the search below still runs, so a reversal
  // Stripe already made is found and booked whatever becomes of that question.)
  if (resend && disputeId) resend = await stripe().disputes.retrieve(disputeId).then((atStripe) => outcomeOf(atStripe.status) === "lost", () => false);
  // The same two looks the first request had: the refund still stands at Stripe, and no reversal made by hand on the
  // transfer is unaccounted for. If either cannot be asked, nothing is sent again (the search below still runs).
  if (resend && row?.refundId) resend = await refundStands(row.refundId).catch(() => false);
  // And Stripe's total of refunds on the charge is still the app's (takeOne). A reversal Stripe already made is found
  // and booked below whatever this says.
  if (resend && row?.refundId) resend = await refundTotalsApart(operation.paymentId).then((apart) => apart === null, () => false);
  if (resend) resend = await handReversalsOpen({ paymentId: operation.paymentId, stripeTransferId: params.transferId }).then((open) => open.length === 0, () => false);
  // The last look, after everything that takes time and with the share's payment held: the same lock a report from the
  // sending service is written under, and the one the first request was authorised under. A bounce that was recorded
  // before this moment stops the repeat.
  if (resend) {
    resend = await db.transaction(async (tx) => {
      await lockPayment(tx, operation.paymentId!);
      const [whole] = await tx.select().from(debts).where(eq(debts.id, params.debtId)).for("update");
      // Only this very action, still unanswered, and only while its row is still "being taken": an action that was
      // answered meanwhile (a clear "no" put the row back to its notice) is never sent again from an old look.
      const [action] = await tx.select({ status: schema.moneyOperations.status }).from(schema.moneyOperations).where(eq(schema.moneyOperations.id, operation.id));
      if (!whole || whole.status !== "taking" || action?.status !== "started") return false;
      // An objection entered before this moment stops the repeat: read here, under the lock it is written under.
      if (objectionOpen(whole)) return false;
      // What it comes from once more, as the app has it now: a dispute may have been recorded as won while this
      // waited for the lock.
      const cause = await causeOf(tx, whole);
      if (!cause || (isRefund(cause) ? cause.status !== "done" || cause.undoPendingAt !== null : cause.outcome !== "lost")) return false;
      // The share of a contribution or a tip: not while a refund of that contribution is with Stripe and unanswered,
      // exactly as for the first request. (A reversal Stripe already made is still found and booked below.)
      if (isRefund(cause) && cause.contributionRefundId !== null && (await refundUnderWay(tx, whole.paymentId))) return false;
      // Nor for more than is left to take out of the transfer, as the app knows it NOW: the founder may have recorded
      // a payment outside the app, or a part of a reversal made by hand, since the taking was written down. (A
      // reversal Stripe already made for this attempt is still found and booked below.)
      if (params.amountCents > (await roomToTake(tx, whole))) return false;
      const at = new Date();
      const { day } = await dayOf(tx, whole, at, stateBeforeTaking(whole));
      return day !== null && day.getTime() <= at.getTime();
    });
  }
  // The reversal of this attempt, with Stripe's own time on it.
  let reversal: { id: string; created: number } | undefined;
  // The clock is read right before the request goes out: the reads above can take time, and a repeat is only safe
  // while Stripe still knows the label.
  if (resend && age() < RESEND_UNTIL_MS) {
    try {
      // (Looked at once more in the same step as the sending: an objection written down since the look above stops it.)
      reversal = (await sendUnlessObjected(params, operation.label)) ?? undefined;
    } catch (error) {
      // Whatever a repeat is answered with, a "no" included, proves nothing about the first request (it may have gone
      // through before, say, a permission was taken away): the transfer's own list is what settles it.
      console.error(`[disputes] the repeat of take-back ${params.debtId} got no reversal (${errorSummary(error)}); Stripe's list is searched instead`);
    }
  }
  // Only a search that BEGAN after the request could no longer be on its way can say "it did not happen".
  const conclusive = age() >= SETTLED_AFTER_MS;
  if (reversal === undefined) {
    const until = Date.now() + SEARCH_WITHIN_MS;
    await lookUp(async () => {
      for await (const one of stripe().transfers.listReversals(params.transferId, { limit: 100 }, { timeout: SEARCH_WITHIN_MS })) {
        // This very attempt's request, by its label and its amount: a reversal that only carries the take-back's id is not booked as this one.
        if (isAttempt(one, { label: operation.label, debtId: params.debtId, amountCents: askedOf(params), labelled: params.labelled === true })) {
          reversal = { id: one.id, created: one.created };
          break;
        }
        if (Date.now() > until) throw new Error("the search through this transfer's reversals took too long");
      }
      // (Also when the last page came late and held nothing: a search that ran past its time proves nothing.)
      if (reversal === undefined && Date.now() > until) throw new Error("the search through this transfer's reversals took too long");
    });
  }
  if (reversal !== undefined) {
    const found = reversal;
    await finishOperation(operation.id, operation.paymentId, found.id, (_payment, tx) => applyTaken(tx, params, found.id, new Date(found.created * 1000)));
    return;
  }
  // Not found, but the request may still be on its way (or another helper may just be sending it): looked at again.
  if (!conclusive) return;
  await refuseTakeback(operation, params, "Stripe shows this take-back did not happen.");
}

/** An unanswered take-back that definitely did not happen: the action is marked failed and the row put back, in one step. */
export async function refuseTakeback(operation: { id: string; paymentId: string | null }, params: TakeParams, message: string): Promise<void> {
  if (!operation.paymentId) return;
  const paymentId = operation.paymentId;
  await failOwnedOperation(operation.id, { column: "paymentId", id: paymentId, lock: (tx) => lockPayment(tx, paymentId) }, message, (_payment, tx) => backToTold(tx, params.debtId, message));
}

// ---------------------------------------------------------------------------
// The founder
// ---------------------------------------------------------------------------

/** Whether a take-back is about the share of a tip or a contribution. Connect never carries those (the founder's rule; plans/50-giving-back-after-collecting.md). */
export const isGiftDebt = async (debt: Pick<HostDebt, "paymentId">): Promise<boolean> => (await ownerOfShare(db, debt.paymentId)).kind === "contribution";
export const GIFT_NOT_SETTLED_SHORT = `A take-back for a tip or a contribution cannot be settled for less than is owed: ${APP_NAME} does not carry those. Nothing was changed.`;
export const GIFT_NOT_CARRIED = `A take-back for a tip or a contribution cannot be called off: ${APP_NAME} does not carry those. Nothing was changed.`;

/**
 * The founder calls a take-back off, which is how a host's objection is honoured. Possible until the app starts
 * taking it. Written down as an admin action in the same step, and the host is told. For one that comes from a
 * refund, Connect carries the amount, and the books say so (a cost of Connect's own), once.
 *
 * Not for a tip or a contribution: calling it off would book the host's share as Connect's cost, and Connect never
 * pays for those. That holds after her details are removed too (plans/45-phone-apps/19b-settling-money.md).
 */
export async function cancelDebt(input: { debtId: string; adminId: string; disputeId?: string; now?: Date }): Promise<boolean> {
  const now = input.now ?? new Date();
  const [found] = await db.select({ paymentId: debts.paymentId, disputeId: debts.disputeId }).from(debts).where(eq(debts.id, input.debtId));
  // (A take-back named together with another dispute's page is not this page's to cancel.)
  if (!found || (input.disputeId !== undefined && found.disputeId !== input.disputeId)) return false;
  if (await isGiftDebt(found)) throw new DebtError(GIFT_NOT_CARRIED);
  return db.transaction(async (tx) => {
    await lockPayment(tx, found.paymentId);
    const [debt] = await tx.select().from(debts).where(eq(debts.id, input.debtId)).for("update");
    if (!debt || !canCancel(debt)) return false;
    const cause = await causeOf(tx, debt);
    // (All of it: nothing is kept back from her next payments for a take-back that can still be called off.)
    const carries = debt.amountCents;
    // Connect carries it, and the books say so, once (decision 8), whatever the take-back came from. The amount is
    // kept on the row, so that it can be taken off again if the cause falls away (the bank decides the other way).
    await tx.update(debts).set({ status: "cancelled", cancelledAt: now, cancelledBy: input.adminId, dueAt: null, costBookedCents: debt.costBookedCents + carries, updatedAt: now }).where(eq(debts.id, debt.id));
    await freeSetAside(tx, debt.paymentId, debt.disputeId);
    await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "connect_cost", amountCents: carries, stripeRef: null, note: debt.refundId ? `${APP_NAME} carries the host's part of a refund given after collection (${debt.refundId}): the take-back was called off.` : `${APP_NAME} carries the host's share after a lost bank dispute (${debt.disputeId}): the take-back was called off.` });
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action: debt.refundId ? "take-back after a refund called off" : "take-back after a lost dispute cancelled", targetUserId: debt.hostId, targetId: debt.id });
    if (cause) await tellHost(tx, debt, cause, "cancelled", (said, facts) => (isRefund(cause) ? said.refundCancelledWords(facts) : said.cancelledWords(facts, "founder")));
    return true;
  });
}

/**
 * The founder records that a take-back was settled with the host outside the app: what she paid back (to Connect's
 * bank account, say) and how. The books get that payment as paid back by the host, and only the rest, if any, as a
 * cost Connect carries. A reversal the founder made by hand at Stripe is NOT entered here: it is accounted for on
 * its own (countHandReversal), because Stripe already shows it. Possible while the take-back is open or waiting.
 *
 * For a tip or a contribution only a payment of all of it is recorded: there is no rest for Connect to carry.
 */
export async function settleOutside(input: { debtId: string; adminId: string; repaidCents: number; note: string; disputeId?: string; now?: Date }): Promise<boolean> {
  const now = input.now ?? new Date();
  const note = tidy(input.note);
  if (note.length < 5) throw new DebtError("Note how it was settled: when, and how the host paid.");
  if (note.length > 2000) throw new DebtError("Please keep the note under 2,000 characters.");
  return db.transaction(async (tx) => {
    const found = await lockedDebt(tx, input.debtId);
    if (!found || (input.disputeId !== undefined && found.debt.disputeId !== input.disputeId) || !canSettle(found.debt)) return false;
    const { debt, dispute: cause } = found;
    const owed = debt.amountCents;
    if (!Number.isInteger(input.repaidCents) || input.repaidCents < 0 || input.repaidCents > owed) throw new DebtError(`What the host paid back has to be between ${formatMoney(0, debt.currency)} and ${formatMoney(owed, debt.currency)}.`);
    // A tip or a contribution: what she did not pay back would be booked as Connect's cost, and Connect never carries
    // those. Only a payment of all of it is recorded. (With the share's payment held, as everything in this step.)
    if (input.repaidCents < owed && (await ownerOfShare(tx, debt.paymentId)).kind === "contribution") throw new DebtError(`${GIFT_NOT_SETTLED_SHORT} It can be recorded once the host has paid back all ${formatMoney(owed, debt.currency)}.`);
    const letGo = owed - input.repaidCents;
    const why = debt.refundId ? `a refund given after collection (${debt.refundId})` : `a lost bank dispute (${debt.disputeId})`;
    const [settled] = await tx.update(debts).set({ status: "settled", repaidCents: input.repaidCents, settledNote: note, settledAt: now, dueAt: null, costBookedCents: debt.costBookedCents + letGo, updatedAt: now }).where(eq(debts.id, debt.id)).returning();
    if (input.repaidCents > 0) await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "host_repaid", amountCents: input.repaidCents, stripeRef: null, note: `Paid back by the host outside the app, for ${why}.` });
    if (letGo > 0) await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "connect_cost", amountCents: letGo, stripeRef: null, note: `${APP_NAME} carries the rest of the host's part of ${why}.` });
    // What was let go is room again for another take-back on this share that had got nothing.
    await freeSetAside(tx, debt.paymentId, debt.disputeId);
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action: debt.refundId ? "take-back after a refund settled outside the app" : "take-back after a lost dispute settled outside the app", targetUserId: debt.hostId, targetId: debt.id });
    await tellHost(tx, settled, cause, "settled", (said, facts) => said.settledWords(facts, formatMoney(input.repaidCents, debt.currency), letGo > 0 ? formatMoney(letGo, debt.currency) : null));
    return true;
  });
}

/** After 30 days of refusals the founder is told, once. It keeps being tried. */
async function tellOfRefusals(now: Date, only?: Only): Promise<void> {
  const refused = await db.select().from(debts).where(and(inArray(debts.status, [...TAKEABLE]), isNotNull(debts.firstRefusedAt), isNull(debts.founderToldAt), within(only)));
  for (const debt of refused) {
    if (!tellFounderOfRefusals(debt, now)) continue;
    await db
      .transaction(async (tx) => {
        // Judged again on the row as it is now: one that was cancelled or taken meanwhile is nothing to write about.
        await lockPayment(tx, debt.paymentId);
        const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
        if (!fresh || !tellFounderOfRefusals(fresh, now)) return;
        // "It keeps trying" is only true while it can be tried: the emails are read as they are now, not as the day
        // on the row was worked out a moment ago (a bounce may have been recorded since).
        const { day } = await dayOf(tx, fresh, now);
        if (day === null || day.getTime() > now.getTime()) return;
        const cause = await causeOf(tx, fresh);
        if (!cause) return;
        await tx.update(debts).set({ founderToldAt: now, updatedAt: now }).where(eq(debts.id, fresh.id));
        await tellFounders(tx, fresh, cause, "refused", (facts) => (isRefund(cause) ? refundRefusedWords(facts, fresh.refusal) : refusedWords(facts, fresh.refusal)));
      })
      .catch((error) => log(`could not tell the founder about take-back ${debt.id}`, error));
  }
}

// ---------------------------------------------------------------------------
// A refund that Stripe first confirmed and that then failed after all
// ---------------------------------------------------------------------------

/**
 * Whether a confirmed refund still stands at Stripe. Stripe can confirm a refund and say later that it failed (the
 * customer's bank sent it back): then the customer got nothing, Connect has its money again, and the host owes
 * nothing for it. In that case the app's record of the refund is undone here, and the answer is no. Asks Stripe;
 * throws when Stripe cannot be asked, and the caller then does nothing for now.
 */
export async function refundStands(refundId: string, now: Date = new Date()): Promise<boolean> {
  const [refund] = await db.select().from(schema.refunds).where(eq(schema.refunds.id, refundId));
  if (!refund || refund.status !== "done") return false;
  if (!refund.stripeRefundId) {
    // For every payment but a member's call, only a refund with Stripe's own number can be shown to stand.
    const [payment] = await db.select({ kind: schema.payments.kind }).from(schema.payments).where(eq(schema.payments.id, refund.paymentId));
    if (payment?.kind !== "member_call") return false;
    // A member's time given back after the host collected is no refund of the call at Stripe. Its money is what the
    // month owes back to the member's card under this give-back's name, and it stands once that has REALLY been
    // paid: her take-back is neither written nor taken before the member has the money, nor while a pay-back that
    // failed after all is owed again, nor for one a bank dispute on the month keeps from ever being sent.
    const [paidBack] = await db.select({ status: schema.membershipRefunds.status }).from(schema.membershipRefunds).where(eq(schema.membershipRefunds.sourceKey, `giveback:${refund.id}`));
    return paidBack?.status === "done";
  }
  const atStripe = await stripe().refunds.retrieve(refund.stripeRefundId);
  if (atStripe.status === "succeeded") return true;
  if (atStripe.status === "failed" || atStripe.status === "canceled") await undoFailedRefund(refund.id, atStripe.failure_reason ?? `Stripe says: ${atStripe.status}`, now);
  return false;
}

/**
 * Stripe's message that a refund changed (its failure, above all): what Stripe says now is read from Stripe, never
 * from the message. Only a failure is acted on here; a refund that went through is finished by the helper's own look.
 */
export async function refundChangedAtStripe(stripeRefundId: string, now: Date = new Date()): Promise<void> {
  const atStripe = await stripe()
    .refunds.retrieve(stripeRefundId)
    .catch((error: { code?: string }) => {
      if (error?.code === "resource_missing") return null; // Stripe does not know it: not ours
      throw error;
    });
  if (!atStripe || (atStripe.status !== "failed" && atStripe.status !== "canceled")) return;
  // Which line it is: the one that carries Stripe's number for it. Only when no line does (the app has not recorded
  // Stripe's answer to its request yet) is it found by the app's own number, which the refund carries AT STRIPE (read
  // from Stripe, not from the message), and then only a line that is still on its way, has no Stripe number of its
  // own, and is for the same charge and the same amount. A number somebody typed onto another refund by hand can
  // therefore never reach a refund that Stripe has already answered about.
  let rows = await db.select({ id: schema.refunds.id }).from(schema.refunds).where(eq(schema.refunds.stripeRefundId, atStripe.id));
  const ours = atStripe.metadata?.refundId;
  if (rows.length === 0 && ours && IS_ID.test(ours)) {
    const intentId = typeof atStripe.payment_intent === "string" ? atStripe.payment_intent : (atStripe.payment_intent?.id ?? null);
    rows = intentId
      ? await db
          .select({ id: schema.refunds.id })
          .from(schema.refunds)
          .innerJoin(schema.payments, eq(schema.payments.id, schema.refunds.paymentId))
          .where(and(eq(schema.refunds.id, ours), eq(schema.refunds.status, "in_progress"), isNull(schema.refunds.stripeRefundId), eq(schema.refunds.amountCents, atStripe.amount), eq(schema.payments.stripePaymentIntentId, intentId)))
      : [];
  }
  for (const refund of rows) await refundFailedAtStripe(refund.id, atStripe.failure_reason ?? `Stripe says: ${atStripe.status}`, now, atStripe.id);
  // Neither a call's refund nor a share's own line: a refund of a contribution or a tip that was confirmed and has no
  // line on its share (it was given before the host collected, or in the old way from Connect's own money).
  if (rows.length === 0) {
    const [line] = await db.select({ id: schema.contributionRefunds.id }).from(schema.contributionRefunds).where(and(eq(schema.contributionRefunds.stripeRefundId, atStripe.id), eq(schema.contributionRefunds.status, "done")));
    if (line) await undoFailedContributionRefund(line.id, atStripe.id, atStripe.failure_reason ?? `Stripe says: ${atStripe.status}`, now);
    // Or a membership month's pay-back to the member's card: it is owed again, and sent again by the month's own job.
    const [payBack] = line ? [] : await db.select({ id: schema.membershipRefunds.id }).from(schema.membershipRefunds).where(and(eq(schema.membershipRefunds.stripeRefundId, atStripe.id), eq(schema.membershipRefunds.status, "done")));
    if (payBack) {
      const { payBackFailedLate } = await import("@/lib/membership/payback");
      await payBackFailedLate(payBack.id, atStripe.id, atStripe.failure_reason ?? `Stripe says: ${atStripe.status}`, now);
    }
  }
}

/**
 * A refund of a contribution or a tip that Stripe confirmed and then says failed, where the share has no refund line
 * of its own (it was given before the host collected, or in the old way from Connect's own money). The customer got
 * nothing, so the app's record of it is undone, with the contribution's locks and the share held, and only once: the
 * contribution's payment counts as refunded by that much less, what went back is written back, the share is made
 * whole again (or Connect's cost is taken off its books), and the line is over ("failed"). It is not sent again by
 * itself, and no new refund of that payment is written (contributions/refund.ts, NO_MORE_REFUNDS): the customer is on
 * the list "Owed by hand", and the founder is told. While money is moving on the payment or its share
 * it throws, so that Stripe delivers its message again later.
 */
export async function undoFailedContributionRefund(lineId: string, stripeRefundId: string, reason: string, now: Date = new Date()): Promise<boolean> {
  const [seen] = await db.select({ parentId: schema.contributionRefunds.contributionPaymentId }).from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, lineId));
  if (!seen) return false;
  // Its share has a line of its own: it is undone from there, with her take-back.
  const [own] = await db.select({ id: schema.refunds.id }).from(schema.refunds).where(eq(schema.refunds.contributionRefundId, lineId));
  if (own) return undoFailedRefund(own.id, reason, now);
  return db.transaction(async (tx) => {
    // (The money of every amount below is the contribution payment's, which is its share's: plans/182, part 10.)
    const { currency } = (await lockForPayment(tx, seen.parentId)).payment;
    const share = await lockShare(tx, seen.parentId);
    const [line] = await tx.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, lineId)).for("update");
    // Only the very line, still done, that carries this very refund of Stripe's.
    if (!line || line.status !== "done" || line.stripeRefundId !== stripeRefundId) return false;
    const [moving] = await tx
      .select({ id: schema.moneyOperations.id })
      .from(schema.moneyOperations)
      .where(and(or(eq(schema.moneyOperations.contributionPaymentId, seen.parentId), share ? eq(schema.moneyOperations.paymentId, share.id) : undefined), eq(schema.moneyOperations.status, "started")))
      .limit(1);
    if (moving) throw new Error(`Refund ${line.id} of a contribution failed at Stripe after it was confirmed, and money is moving on its payment: it is undone when Stripe's message comes again.`);
    const note = `The refund ${line.id} failed at Stripe after it had been confirmed.`;
    await tx.update(schema.contributionRefunds).set({ status: "failed", failedAt: now }).where(eq(schema.contributionRefunds.id, line.id));
    await tx.update(schema.contributionPayments).set({ refundedCents: sql`greatest(0, ${schema.contributionPayments.refundedCents} - ${line.amountCents})`, updatedAt: now }).where(eq(schema.contributionPayments.id, seen.parentId));
    await addLedgerEntry(tx, { contributionPaymentId: seen.parentId, kind: "customer_refund", amountCents: line.amountCents, stripeRef: stripeRefundId, note });
    // What the host was sent while her share was smaller than it now is again. The app does not send it by itself.
    let underpaid = 0;
    // And, for a host paid in her own name who has not collected: what the refund took out of her own Stripe account
    // and Stripe did not put back (pricing.ts, shortInOwnAccountCents).
    let short = 0;
    if (line.connectsOwn) {
      // The old way: her share was never touched, and the whole refund stood in the books as Connect's cost.
      await addLedgerEntry(tx, { contributionPaymentId: seen.parentId, kind: "connect_cost", amountCents: -line.amountCents, stripeRef: stripeRefundId, note });
    } else if (share && share.chargedCents !== null && share.originalHostShareCents !== null) {
      const before = currentSplit(share);
      const refundedCents = Math.max(0, share.refundedCents - line.amountCents);
      const after = splitAfterRefunds({ chargeCents: share.chargedCents, refundedCents, originalHostShareCents: share.originalHostShareCents });
      // A share that this refund had left with nothing is owed again, and waits for its day like any other.
      // (As for a call's refund, in undoFailedRefund: the mark that says how far her own Stripe account was set right comes down too.)
      await tx.update(schema.payments).set({ refundedCents, hostSideRefundedCents: share.hostSideRefundedCents === null ? null : Math.min(share.hostSideRefundedCents, refundedCents), transferStatus: share.transferStatus === "not_owed" && after.hostShareCents > 0 ? "not_due" : share.transferStatus, updatedAt: now }).where(eq(schema.payments.id, share.id));
      await addLedgerEntry(tx, { paymentId: share.id, kind: "platform_fee", amountCents: after.feeCents - before.feeCents, stripeRef: stripeRefundId, note });
      await addLedgerEntry(tx, { paymentId: share.id, kind: "host_share", amountCents: after.hostShareCents - before.hostShareCents, stripeRef: stripeRefundId, note });
      if (share.transferStatus === "sent") underpaid = Math.max(0, after.hostShareCents - before.hostShareCents);
      short = shortInOwnAccountCents({ madeInHostsName: share.sellerCountry !== null, shareSent: share.transferStatus === "sent", refundAfterCollection: line.afterCollection, refundCents: share.refundedCents - refundedCents, chargeCents: share.chargedCents, originalHostShareCents: share.originalHostShareCents, refundedCents, hostSideRefundedCents: share.hostSideRefundedCents ?? 0 });
    }
    const about = await aboutOwner(tx, { kind: "contribution", id: seen.parentId });
    // The two amounts the founder is told to pay by hand below, each once on the list "Owed by hand". (Not the
    // customer's when Stripe says the refund failed because of a bank dispute: the dispute decides who gets that.)
    const byDispute = reason === FAILED_BY_DISPUTE;
    if (about) {
      await writeOwedByHand(tx, { personId: about.customerId, reason: "refund_failed", amountCents: byDispute ? 0 : line.amountCents, currency, event: `contribution-refund:${line.id}`, paymentId: share?.id });
      await writeOwedByHand(tx, { personId: about.hostId, reason: "share_not_sent", amountCents: underpaid, currency, event: `contribution-refund:${line.id}`, paymentId: share?.id });
      await writeOwedByHand(tx, { personId: about.hostId, reason: "taken_from_own_account", amountCents: short, currency, event: `contribution-refund:${line.id}`, paymentId: share?.id });
    }
    const people = about ? await peopleFor(tx, about) : null;
    if (about && people) {
      const names = { host: people.hostName, customer: people.customer.name };
      for (const founder of people.founders) {
        const told = contributionRefundFailedWordsForFounder({ what: about.what("founder", founder, names), customerName: people.customer.name, hostName: people.hostName, refunded: formatMoney(line.amountCents, currency), reason, connectsOwn: line.connectsOwn, underpaid: underpaid > 0 ? formatMoney(underpaid, currency) : null, fromOwnAccount: short > 0 ? formatMoney(short, currency) : null, byDispute });
        await queueEmail(tx, { to: founder.email, key: `contribution-refund-failed-late:${line.id}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\nThe projects page (admin login):\n${appUrl()}/admin/projects\n` });
      }
    }
    return true;
  });
}

/**
 * Stripe says, for good, that a refund failed. Applied with the payment held, by what the refund's line says at that
 * very moment, so that an answer somebody read a moment earlier can never be written over it afterwards:
 *   - on its way: marked failed, for good, and the founders are emailed; with Stripe's number (also when the app had not recorded that number yet:
 *     the action that is still finding out what Stripe answered then ends as it will, and a "paid" it read earlier is
 *     ignored, because only a refund that is on its way is ever confirmed);
 *   - confirmed: undone (undoFailedRefund), now or, while money is moving on the payment, on the helper's next pass.
 */
/**
 * The founders are told, once for a refund (the email's key), that a refund Stripe had accepted failed before it was
 * confirmed: whoever asked for it was told "on its way" (staff, and often the customer by email), and nothing else
 * says that it never arrived. Called in the step that marks the refund's line failed, by whoever learns it first:
 * Stripe's message (below) or the helper that looks at an unfinished refund (payments/jobs.ts).
 */
export async function tellFoundersRefundNeverArrived(tx: Tx, refund: { id: string; paymentId: string; amountCents: number; afterCollection: boolean }, reason: string): Promise<void> {
  const about = await aboutOwner(tx, await ownerOfShare(tx, refund.paymentId));
  // A host paid in her own name: Stripe took her part out of her own account when it accepted the refund, and did
  // not put it back (pricing.ts, shortInOwnAccountCents). The books never counted this refund, so no fee came back to her for it.
  const [payment] = await tx.select().from(schema.payments).where(eq(schema.payments.id, refund.paymentId));
  const short =
    payment && payment.chargedCents !== null && payment.originalHostShareCents !== null
      ? shortInOwnAccountCents({ madeInHostsName: payment.sellerCountry !== null, shareSent: payment.transferStatus === "sent", refundAfterCollection: refund.afterCollection, refundCents: refund.amountCents, chargeCents: payment.chargedCents, originalHostShareCents: payment.originalHostShareCents, refundedCents: payment.refundedCents, hostSideRefundedCents: payment.hostSideRefundedCents ?? 0 })
      : 0;
  // The refund's money is its payment's (plans/182, part 10). (With no payment there is nobody to tell, and nothing is written below.)
  const currency = payment?.currency ?? "usd";
  if (about) await writeOwedByHand(tx, { personId: about.hostId, reason: "taken_from_own_account", amountCents: short, currency, event: `refund:${refund.id}`, paymentId: refund.paymentId, refundId: refund.id });
  const people = about ? await peopleFor(tx, about) : null;
  if (!about || !people) return;
  const names = { host: people.hostName, customer: people.customer.name };
  for (const founder of people.founders) {
    const told = refundNeverArrivedWordsForFounder({ what: about.what("founder", founder, names), customerName: people.customer.name, refunded: formatMoney(refund.amountCents, currency), reason, hostName: people.hostName, fromOwnAccount: short > 0 ? formatMoney(short, currency) : null, byDispute: reason === FAILED_BY_DISPUTE });
    await queueEmail(tx, { to: founder.email, key: `refund-never-arrived:${refund.id}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\nThe refund page (admin login):\n${appUrl()}/admin/refund\n` });
  }
}

/**
 * A refund of a tip, a contribution or a member's time that is over and never reached the card: Stripe had taken it
 * and then said it failed, or refuses it because an earlier refund of the same payment failed
 * (payments/refund-tries.ts, failedForGood). Called in the step that stops the line, so it happens once: the
 * customer goes onto the list "Owed by hand", and the founders are told. Nothing else is changed here: the books
 * never counted this refund.
 *
 * `share`, for a tip or a contribution: its share, held by the caller. For a host paid in her own name, a refund
 * that Stripe had TAKEN took her part out of her own Stripe account, and Stripe did not put it back (pricing.ts,
 * shortInOwnAccountCents); one that Stripe refused took nothing. A member's pay-back passes none: what it takes
 * out of the host's account is written down where it happens (membership/months.ts, noteTakenFromHost).
 */
export async function tellFoundersRefundStopped(
  tx: Tx,
  input: { owner: Owner; lineId: string; amountCents: number; /** The money the amount is in: the month's, or the contribution payment's. */ currency: string; how: "failed" | "refused"; reason: string; share?: typeof schema.payments.$inferSelect | null; afterCollection?: boolean },
): Promise<void> {
  const about = await aboutOwner(tx, input.owner);
  if (!about) return;
  const of = input.owner.kind === "month" ? ("membership" as const) : ("contribution" as const);
  const event = `${of === "membership" ? "pay-back" : "contribution-refund"}:${input.lineId}`;
  const share = input.share ?? null;
  const short =
    input.how === "failed" && share && share.chargedCents !== null && share.originalHostShareCents !== null
      ? shortInOwnAccountCents({ madeInHostsName: share.sellerCountry !== null, shareSent: share.transferStatus === "sent", refundAfterCollection: input.afterCollection === true, refundCents: input.amountCents, chargeCents: share.chargedCents, originalHostShareCents: share.originalHostShareCents, refundedCents: share.refundedCents, hostSideRefundedCents: share.hostSideRefundedCents ?? 0 })
      : 0;
  await writeOwedByHand(tx, { personId: about.customerId, reason: "refund_failed", amountCents: input.amountCents, currency: input.currency, event, paymentId: share?.id });
  await writeOwedByHand(tx, { personId: about.hostId, reason: "taken_from_own_account", amountCents: short, currency: input.currency, event, paymentId: share?.id });
  const people = await peopleFor(tx, about);
  if (!people) return;
  const names = { host: people.hostName, customer: people.customer.name };
  for (const founder of people.founders) {
    const told = refundStoppedWordsForFounder({ what: about.what("founder", founder, names), customerName: people.customer.name, hostName: people.hostName, refunded: formatMoney(input.amountCents, input.currency), reason: input.reason, how: input.how, of, fromOwnAccount: short > 0 ? formatMoney(short, input.currency) : null });
    await queueEmail(tx, { to: founder.email, key: `refund-stopped:${event}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\nThe list "Owed by hand" (admin login):\n${appUrl()}/admin/debts\n` });
  }
}

export async function refundFailedAtStripe(refundId: string, reason: string, now: Date = new Date(), stripeRefundId: string | null = null): Promise<void> {
  const [seen] = await db.select({ paymentId: schema.refunds.paymentId }).from(schema.refunds).where(eq(schema.refunds.id, refundId));
  if (!seen) return;
  const state = await db.transaction(async (tx) => {
    await lockPayment(tx, seen.paymentId);
    const [refund] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, refundId)).for("update");
    if (!refund) return null;
    // Looked at again with the payment held: a line that has meanwhile got Stripe's number for ANOTHER refund is not this one.
    if (stripeRefundId !== null && refund.stripeRefundId !== null && refund.stripeRefundId !== stripeRefundId) return null;
    if (refund.status !== "in_progress") return refund.status;
    await tx.update(schema.refunds).set({ status: "failed", finishedAt: now, failure: reason.slice(0, 500), stripeRefundId: refund.stripeRefundId ?? stripeRefundId }).where(eq(schema.refunds.id, refund.id));
    // A refund the host gave out of her earnings (plans/210, rule 4) that never was confirmed: Stripe has now
    // clearly said no, so what was set aside for it is let go, in this same step. No collection of hers was made
    // while its answer was not known, so nothing was taken for it.
    if (refund.fromEarnings) await letSetAsideGo(tx, refund.id);
    await tellFoundersRefundNeverArrived(tx, refund, reason);
    return "in_progress";
  });
  if (state === "done") await undoFailedRefund(refundId, reason, now);
}

/**
 * Undoes the app's record of a refund that failed at Stripe after it had been confirmed. With the payment held and
 * only once: the payment counts as refunded by that much less, the three lines in the books are written back, and
 * the take-back that came from it is called off with no cost to anyone. What the host had already paid back for it
 * (taken, by hand, or outside the app) is not sent back by the app: she and the founder are told. The founder is
 * always told, because the customer did not get the money.
 */
export async function undoFailedRefund(refundId: string, reason: string, now: Date = new Date()): Promise<boolean> {
  const [seen] = await db.select({ paymentId: schema.refunds.paymentId, sourceId: schema.refunds.contributionRefundId }).from(schema.refunds).where(eq(schema.refunds.id, refundId));
  if (!seen) return false;
  // A share's line that stands for the refund of a contribution or a tip (plans/50-part-1-gifts-owed-back.md): the
  // contribution's payment it belongs to. Its locks are taken first, in that machine's own order, and the share after.
  const owner = seen.sourceId ? await ownerOfShare(db, seen.paymentId) : null;
  const parentId = owner?.kind === "contribution" ? owner.id : null;
  return db.transaction(async (tx) => {
    if (parentId) await lockForPayment(tx, parentId);
    const payment = await lockPayment(tx, seen.paymentId);
    // The contribution's own line comes before the share's line (the one order of locks).
    const [source] = seen.sourceId ? await tx.select().from(schema.contributionRefunds).where(eq(schema.contributionRefunds.id, seen.sourceId)).for("update") : [];
    const [refund] = await tx.select().from(schema.refunds).where(eq(schema.refunds.id, refundId)).for("update");
    if (!refund || refund.status !== "done" || payment.chargedCents === null || payment.originalHostShareCents === null) return false;
    // A member's time given back never was a refund at Stripe: nothing of it can have failed there. (Undoing it here
    // would make the share whole and write money back that never moved, and leave the month as it is.)
    if (payment.kind === "member_call") return false;
    // Both sides are undone, or neither: only for the very line of the contribution, still done, that carries the very
    // same refund of Stripe's. Anything else is left exactly as it is, for a person to look at.
    if (refund.contributionRefundId !== null && (!parentId || !source || source.id !== refund.contributionRefundId || source.contributionPaymentId !== parentId || source.status !== "done" || source.stripeRefundId === null || source.stripeRefundId !== refund.stripeRefundId)) {
      console.error(`[disputes] refund ${refund.id} of a contribution's share failed at Stripe after all, and its contribution's line ${refund.contributionRefundId} is not the one that was confirmed: nothing was changed. Look at it.`);
      return false;
    }
    // A refund the host gave out of her earnings after she was paid for the call (plans/210): it is NOT undone.
    // The money is back at Creator Blvd and the guest is still owed it (Host Agreement 8.5), so the refund stands in
    // the books, her earnings stay used for it, and the guest goes on the list "Owed by hand". Nothing of the
    // payment, its share or the set-aside is touched; no second refund of that money can be started, because the
    // payment still counts as refunded by it. Once only: the mark on the refund's line is the proof.
    if (refund.fromEarnings) {
      if (refund.failedLateAt !== null) return false;
      await tx.update(schema.refunds).set({ failure: reason.slice(0, 500), failedLateAt: now, undoPendingAt: null }).where(eq(schema.refunds.id, refund.id));
      // (Not the guest's when Stripe says it failed because of a bank dispute: the dispute decides who gets that.)
      const byDispute = reason === FAILED_BY_DISPUTE;
      const about = await aboutOwner(tx, await ownerOfShare(tx, payment.id));
      if (about) await writeOwedByHand(tx, { event: `refund:${refund.id}`, paymentId: payment.id, refundId: refund.id, currency: payment.currency, personId: about.customerId, reason: "refund_failed", amountCents: byDispute ? 0 : refund.amountCents });
      const people = about ? await peopleFor(tx, about) : null;
      if (about && people) {
        const [aside] = await tx.select({ amountCents: schema.earningsSetAsides.amountCents }).from(schema.earningsSetAsides).where(eq(schema.earningsSetAsides.id, refund.id));
        const names = { host: people.hostName, customer: people.customer.name };
        for (const founder of people.founders) {
          const told = earningsRefundCameBackWordsForFounder({ what: about.what("founder", founder, names), customerName: people.customer.name, hostName: people.hostName, refunded: formatMoney(refund.amountCents, payment.currency), fromEarnings: aside ? formatMoney(aside.amountCents, payment.currency) : null, reason, byDispute });
          await queueEmail(tx, { to: founder.email, key: `refund-failed-late:${refund.id}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\nThe list "Owed by hand" (admin login):\n${appUrl()}/admin/debts\n` });
        }
      }
      return true;
    }
    // (Held: the step that starts keeping a take-back's rest back from her next payments holds its row too.)
    const rows = await tx.select().from(debts).where(eq(debts.paymentId, payment.id)).for("update");
    // Not while money is moving on this payment (a taking, a sending of the share, another refund): what comes of
    // that is found out first. The failure is kept on the refund's line, and the helper comes back to it on every
    // pass until it is undone: it is never lost because the moment was wrong.
    const [moving] = await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, payment.id), eq(schema.moneyOperations.status, "started"))).limit(1);
    // (For a contribution's share also an action of the contribution's payment: another refund of it, above all.)
    const [movingOnParent] = parentId ? await tx.select({ id: schema.moneyOperations.id }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.contributionPaymentId, parentId), eq(schema.moneyOperations.status, "started"))).limit(1) : [];
    // (And another refund of it that Stripe has accepted and not finished: its action is over, its outcome is not.)
    const [withStripe] = parentId ? await tx.select({ id: schema.contributionRefunds.id }).from(schema.contributionRefunds).where(and(eq(schema.contributionRefunds.contributionPaymentId, parentId), eq(schema.contributionRefunds.status, "at_stripe"))).limit(1) : [];
    if (moving || movingOnParent || withStripe || rows.some((row) => row.status === "taking")) {
      if (refund.undoPendingAt === null) await tx.update(schema.refunds).set({ undoPendingAt: now, failure: reason.slice(0, 500) }).where(eq(schema.refunds.id, refund.id));
      return false;
    }

    const split = (refunded: number) => splitAfterRefunds({ chargeCents: payment.chargedCents!, refundedCents: refunded, originalHostShareCents: payment.originalHostShareCents! });
    const before = currentSplit(payment);
    const refundedCents = Math.max(0, payment.refundedCents - refund.amountCents);
    const after = split(refundedCents);
    // A host paid in her own name, who has not collected: this refund took her part out of her own Stripe account,
    // and Stripe did not put it back when it failed. What is missing there (pricing.ts, shortInOwnAccountCents).
    const short = shortInOwnAccountCents({ madeInHostsName: payment.sellerCountry !== null, shareSent: payment.transferStatus === "sent", refundAfterCollection: refund.afterCollection, refundCents: payment.refundedCents - refundedCents, chargeCents: payment.chargedCents, originalHostShareCents: payment.originalHostShareCents, refundedCents, hostSideRefundedCents: payment.hostSideRefundedCents ?? 0 });

    // A refund given BEFORE she collected had made her share smaller, and that smaller share is what was sent. What
    // was therefore never sent to her is worked out where it happened, at the collection: her share after the OTHER
    // refunds given before the sending, less what was really sent with its payout fee, and less what
    // she was already told is owed to her for an earlier refund of this kind. (Refunds given after the sending do
    // not come into it: they are take-backs of their own.) The app does not send it by itself.
    let underpaid = 0;
    if (!refund.afterCollection && payment.transferStatus === "sent") {
      const others = await tx.select({ id: schema.refunds.id, status: schema.refunds.status, amountCents: schema.refunds.amountCents, underpaidCents: schema.refunds.underpaidCents }).from(schema.refunds).where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.afterCollection, false), ne(schema.refunds.id, refund.id)));
      const stillStanding = others.filter((one) => one.status === "done").reduce((sum, one) => sum + one.amountCents, 0);
      const alreadyTold = others.reduce((sum, one) => sum + one.underpaidCents, 0);
      // (What the share carried for a refund she gave out of her earnings was hers too: plans/210, part D.)
      underpaid = Math.max(0, split(stillStanding).hostShareCents - ((payment.transferCents ?? 0) + (payment.payoutFeeCents ?? 0) + payment.refundCarriedCents) - alreadyTold);
    }

    await tx.update(schema.refunds).set({ status: "failed", failure: reason.slice(0, 500), failedLateAt: now, undoPendingAt: null, underpaidCents: underpaid }).where(eq(schema.refunds.id, refund.id));
    // A share that this refund had left with nothing is owed again, and waits for its day like any other.
    await tx
      .update(schema.payments)
      // (Her own Stripe account was set right for refunded money that is no longer refunded: that mark comes down with
      // it. The fee that came back to her for it stays with her, and is counted in what she is short of, above.)
      .set({ refundedCents, hostSideRefundedCents: payment.hostSideRefundedCents === null ? null : Math.min(payment.hostSideRefundedCents, refundedCents), transferStatus: payment.transferStatus === "not_owed" && after.hostShareCents > 0 ? "not_due" : payment.transferStatus, updatedAt: now })
      .where(eq(schema.payments.id, payment.id));
    const note = `The refund ${refund.id} failed at Stripe after it had been confirmed.`;
    if (parentId && source) {
      // What went back to the card stands once, under the contribution's payment: it is written back there, that
      // payment counts as refunded by that much less, and the contribution's own line is over ("failed"). It is not
      // tried again by itself, and no new refund of that payment is written (NO_MORE_REFUNDS). (That it is the very line was judged
      // above, before anything was changed.)
      await tx.update(schema.contributionRefunds).set({ status: "failed", failedAt: now }).where(eq(schema.contributionRefunds.id, source.id));
      await tx.update(schema.contributionPayments).set({ refundedCents: sql`greatest(0, ${schema.contributionPayments.refundedCents} - ${source.amountCents})`, updatedAt: now }).where(eq(schema.contributionPayments.id, parentId));
      await addLedgerEntry(tx, { contributionPaymentId: parentId, kind: "customer_refund", amountCents: source.amountCents, stripeRef: refund.stripeRefundId, note });
    } else {
      await addLedgerEntry(tx, { paymentId: payment.id, kind: "customer_refund", amountCents: refund.amountCents, stripeRef: refund.stripeRefundId, note });
    }
    await addLedgerEntry(tx, { paymentId: payment.id, kind: "platform_fee", amountCents: after.feeCents - before.feeCents, stripeRef: refund.stripeRefundId, note });
    await addLedgerEntry(tx, { paymentId: payment.id, kind: "host_share", amountCents: after.hostShareCents - before.hostShareCents, stripeRef: refund.stripeRefundId, note });

    // Its take-back, if one was written and shown to anyone.
    const debt = rows.find((row) => row.refundId === refund.id && row.status !== "nothing") ?? null;
    let forFounder: { amount: string; paidBack: string | null } | null = null;
    if (debt && debt.leftoverToldAt === null) {
      const wasOpen = RESERVED.includes(debt.status);
      // (Nothing more is kept back from her next payments for it; what they paid is part of what goes back to her.)
      await letEarningsGo(tx, debt, now);
      // What she really paid for it, less what the founder was already told to give back of it.
      const paid = toGiveBackCents(debt);
      // What was first written as owed, whatever a reversal by hand has since paid of it.
      const first = { ...debt, amountCents: debt.amountCents + debt.byHandCents, byHandCents: 0 };
      if (wasOpen) await tx.update(debts).set({ status: "cancelled", cancelledAt: now, dueAt: null, updatedAt: now }).where(eq(debts.id, debt.id));
      await fellAway(tx, debt, now, `refund ${refund.id} failed at Stripe after all`);
      // What she had paid back for it is the founder's to give back by hand.
      await writeOwedByHand(tx, { personId: debt.hostId, reason: "fell_away", amountCents: paid, currency: debt.currency, event: `debt:${debt.id}`, paymentId: payment.id, debtId: debt.id, refundId: refund.id });
      // She is told when she still had it before her as owed, or had paid something for it.
      if (wasOpen || paid > 0) await tellHost(tx, first, refund, "fell-away", (said, facts) => said.refundFellAwayWords(facts, paid > 0 ? formatMoney(paid, debt.currency) : null));
      forFounder = { amount: formatMoney(first.amountCents, debt.currency), paidBack: paid > 0 ? formatMoney(paid, debt.currency) : null };
    }
    // The refunds that are left: what each takes off her share is worked out again, in their order, now that this
    // one is gone (the cents can fall differently).
    const excess = await reworkRefundsLeft(tx, payment, refundedCents, now);
    await freeSetAside(tx, payment.id);

    const about = await aboutOwner(tx, await ownerOfShare(tx, payment.id));
    // The amounts the founder is told to pay by hand below, each once on the list "Owed by hand": the customer's
    // refund, which did not arrive; her share that was never sent; and what was taken too much for a later refund.
    // (Not the customer's when Stripe says the refund failed because of a bank dispute: the dispute decides who gets that.)
    const byDispute = reason === FAILED_BY_DISPUTE;
    if (about) {
      // (Each in the payment's own money: plans/182, part 10.)
      const line = { event: `refund:${refund.id}`, paymentId: payment.id, refundId: refund.id, currency: payment.currency };
      await writeOwedByHand(tx, { ...line, personId: about.customerId, reason: "refund_failed", amountCents: byDispute ? 0 : refund.amountCents });
      await writeOwedByHand(tx, { ...line, personId: about.hostId, reason: "share_not_sent", amountCents: underpaid });
      await writeOwedByHand(tx, { ...line, personId: about.hostId, reason: "taken_too_much", amountCents: excess });
      await writeOwedByHand(tx, { ...line, personId: about.hostId, reason: "taken_from_own_account", amountCents: short });
    }
    const people = about ? await peopleFor(tx, about) : null;
    if (about && people) {
      const names = { host: people.hostName, customer: people.customer.name };
      if (underpaid > 0) {
        // In her language, and for her time zone (plans/171, piece 5g): read with her row, asked through this step.
        const language = await receiverLanguages(tx).of(people.host);
        const told = takebackSaidIn(language, people.host).shareRestoredWords({ what: about.thing, customerName: people.customer.name, underpaid: formatMoney(underpaid, payment.currency), supportEmail: SUPPORT_EMAIL });
        await tell(tx, { to: people.host, key: `refund-failed-late:${refund.id}:host:${people.host.id}`, subject: told.subject, text: told.text, path: "/host", language });
      }
      for (const founder of people.founders) {
        const told = refundFellAwayWordsForFounder({
          what: about.what("founder", founder, names),
          customerName: people.customer.name,
          hostName: people.hostName,
          refunded: formatMoney(refund.amountCents, payment.currency),
          reason,
          debt: forFounder,
          underpaid: underpaid > 0 ? formatMoney(underpaid, payment.currency) : null,
          excess: excess > 0 ? formatMoney(excess, payment.currency) : null,
          fromOwnAccount: short > 0 ? formatMoney(short, payment.currency) : null,
          byDispute,
        });
        await queueEmail(tx, { to: founder.email, key: `refund-failed-late:${refund.id}:founder:${founder.id}`, subject: told.subject, text: `${told.text}\n\n${debt ? `The take-back's page (admin login):\n${appUrl()}${debtPath(debt.id)}?as=founder` : parentId ? `The projects page (admin login):\n${appUrl()}/admin/projects` : `The refund page (admin login):\n${appUrl()}/admin/refund`}\n` });
      }
    }
    return true;
  });
}

/**
 * After a refund was undone: the refunds of the payment that are left, given after the sending, in their order. What
 * each takes off her share is worked out again from the payment as it now stands and written on the refund. That is
 * the most its take-back may ask (and never more than was sent). Then, for its take-back:
 *   - still open: if more is on it than that, it is lowered to it (never raised), and she is told the new amount; one
 *     that comes down to nothing is called off, and she is told that too;
 *   - already ended: what she really paid is compared with it. Only what she paid ABOVE it is too much, and that is
 *     added up for the founder to give back. A part that Connect had waived is not money she paid: where the waiver
 *     is now larger than what was left to waive, the cost in the books is lowered instead.
 */
async function reworkRefundsLeft(tx: Tx, payment: { id: string; chargedCents: number | null; originalHostShareCents: number | null; transferCents: number | null; refundCarriedCents: number }, refundedCents: number, now: Date): Promise<number> {
  if (payment.chargedCents === null || payment.originalHostShareCents === null) return 0;
  const left = (await tx.select().from(schema.refunds).where(and(eq(schema.refunds.paymentId, payment.id), eq(schema.refunds.afterCollection, true), eq(schema.refunds.status, "done")))).sort((a, b) => (earlier(a, b) ? -1 : 1));
  const split = (refunded: number) => splitAfterRefunds({ chargeCents: payment.chargedCents!, refundedCents: refunded, originalHostShareCents: payment.originalHostShareCents! });
  // Everything refunded that is not one of these (before the sending) comes first.
  let running = Math.max(0, refundedCents - left.reduce((sum, one) => sum + one.amountCents, 0));
  // (Her share as it was sent: what every refund after the sending took from it is measured from here.)
  const sentShare = split(running).hostShareCents;
  let reductions = 0;
  let excess = 0;
  for (const one of left) {
    // A refund she gave out of her earnings (plans/210): what her share lost by it was set aside at that moment, to
    // the cent, and stays what it was. It has no take-back to work out again.
    if (one.fromEarnings) {
      running += one.amountCents;
      reductions += one.hostOwesCents;
      continue;
    }
    const [before, after] = [split(running), split(running + one.amountCents)];
    running += one.amountCents;
    // What this refund takes from her share: all that was taken from it up to here, less what the refunds before
    // this one took. (The same as the share before less the share after, except after a refund out of her earnings,
    // whose amount stays as it was set aside: a cent of rounding must not be asked of her a second time.)
    const owes = Math.max(0, sentShare - after.hostShareCents - reductions);
    // The most this refund's take-back may ask now: what it adds to the reductions, never counted beyond what was sent.
    const most = refundOwes({ sentCents: (payment.transferCents ?? 0) + payment.refundCarriedCents, reductionsBeforeCents: reductions, reductionCents: owes, roomCents: Number.MAX_SAFE_INTEGER });
    reductions += owes;
    if (owes !== one.hostOwesCents || one.shareBeforeCents !== before.hostShareCents || one.shareAfterCents !== after.hostShareCents) {
      await tx.update(schema.refunds).set({ shareBeforeCents: before.hostShareCents, shareAfterCents: after.hostShareCents, feeBeforeCents: before.feeCents, feeAfterCents: after.feeCents, hostOwesCents: owes }).where(eq(schema.refunds.id, one.id));
    }
    let [debt] = await tx.select().from(debts).where(and(eq(debts.refundId, one.id), ne(debts.status, "nothing"))).for("update");
    if (!debt) continue;
    // (What her next payments paid of it since the last look is written down first: plans/210, part D.)
    if (debt.toEarnCents > 0) {
      await creditEarned(tx, debt, now);
      [debt] = await tx.select().from(debts).where(eq(debts.id, debt.id));
    }
    const fresh = { ...one, shareBeforeCents: before.hostShareCents, shareAfterCents: after.hostShareCents, hostOwesCents: owes };
    // What she has paid above that most, and was not yet told to get back: money she paid too much, whatever state
    // the take-back is in (also what a reversal by hand took of one that is still open, or was called off).
    const over = Math.max(0, paidBackCents(debt) - most - debt.excessToldCents);
    if (over > 0) {
      excess += over;
      await tx.update(debts).set({ excessToldCents: debt.excessToldCents + over, updatedAt: now }).where(eq(debts.id, debt.id));
    }
    // A part that is still to come out of her next payments (plans/210, part D) is never more than is left of that most.
    if (debt.status === "taken" && debt.toEarnCents > debt.earnedCents) {
      const mayCome = Math.max(0, most - paidBackCents(debt) + over);
      if (debt.toEarnCents - debt.earnedCents > mayCome) {
        const kept = debt.earnedCents + mayCome;
        await tx.update(debts).set({ toEarnCents: kept, updatedAt: now }).where(eq(debts.id, debt.id));
        await tx.update(schema.earningsSetAsides).set(mayCome > 0 ? { amountCents: kept } : { status: "let_go", letGoAt: now }).where(eq(schema.earningsSetAsides.id, debt.id));
      }
    }
    if (RESERVED.includes(debt.status)) {
      // What may still be asked: that most, less what a reversal by hand has already paid of it.
      const stillOwed = Math.max(0, most - debt.byHandCents);
      if (debt.amountCents <= stillOwed) continue;
      const was = formatMoney(debt.amountCents + debt.byHandCents, debt.currency);
      const covered = stillOwed === 0 && debt.byHandCents > 0;
      const [lowered] = await tx
        .update(debts)
        .set({ amountCents: stillOwed, ...(stillOwed === 0 ? (covered ? { status: "taken", takenAt: now, dueAt: null } : { status: "cancelled", cancelledAt: now, dueAt: null }) : {}), updatedAt: now })
        .where(eq(debts.id, debt.id))
        .returning();
      await tellHost(tx, lowered, fresh, `lowered:${stillOwed}`, (said, facts) => said.loweredWords(facts, was, covered ? "covered" : stillOwed === 0 ? "nothing" : "lower"));
    } else if (debt.costBookedCents > 0) {
      // Ended with a cost of Connect's in the books (called off by the founder, or settled for less): a waiver can
      // cover no more than what was left to pay. The rest of it was never a cost.
      const fairCost = Math.max(0, most - paidBackCents(debt));
      if (debt.costBookedCents > fairCost) {
        await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "connect_cost", amountCents: fairCost - debt.costBookedCents, stripeRef: null, note: `Less was owed for refund ${one.id} than was worked out: an earlier refund of the payment failed at Stripe after all.` });
        await tx.update(debts).set({ costBookedCents: fairCost, updatedAt: now }).where(eq(debts.id, debt.id));
      }
    }
  }
  return excess;
}

// ---------------------------------------------------------------------------
// A reversal somebody made by hand at Stripe
// ---------------------------------------------------------------------------

export type HandReversalSeen = { id: string; amountCents: number; /** The part of it nobody has accounted for yet. */ openCents: number; at: Date; /** What the reversal carries at Stripe, for looking at it again. */ metadata: Record<string, string> };

/** A taking that was written down: its label, its take-back, its amount, and whether its request carries the label (every one written since labels exist does). */
type Attempt = { label: string; debtId: string; amountCents: number; labelled: boolean };

/**
 * Whether a reversal Stripe shows is the one a written-down taking asked for. Its amount has to be the attempt's. And
 * it has to carry that very attempt's label; only for an attempt written down before labels existed (its request
 * could not carry one) does the take-back's id stand in, on a reversal that carries no label at all. So a reversal
 * somebody made by hand and marked with a take-back's id is never taken for a new attempt's own request.
 */
function isAttempt(reversal: { amount: number; metadata?: Record<string, string> | null }, attempt: Attempt): boolean {
  const meta = reversal.metadata ?? {};
  if (reversal.amount !== attempt.amountCents) return false;
  return meta.attempt ? meta.attempt === attempt.label : !attempt.labelled && meta.debtId === attempt.debtId;
}

/**
 * Of some reversals of a transfer, as Stripe showed them: the ones the app did not make for a take-back of this share,
 * with the part of each that the founder has not accounted for yet. Everything is read from the database through ONE
 * reader, so in one picture: the app's own reversals are known by their numbers, which the take-backs keep, and one
 * whose answer is not recorded yet by the attempt that asked for it (a taking that is written down and unanswered).
 * Read at two moments, the same reversal could be in neither list for an instant.
 */
async function unaccounted(reader: Reader, debt: Pick<HostDebt, "paymentId" | "stripeTransferId">, seen: Array<{ id: string; amount: number; created: number; metadata?: Record<string, string> | null }>): Promise<HandReversalSeen[]> {
  const rows = await reader.select({ stripeReversalId: debts.stripeReversalId }).from(debts).where(eq(debts.paymentId, debt.paymentId));
  const recorded = new Set(rows.map((row) => row.stripeReversalId).filter((id): id is string => id !== null));
  const attempts: Attempt[] = (await reader.select({ label: schema.moneyOperations.label, params: schema.moneyOperations.params }).from(schema.moneyOperations).where(and(eq(schema.moneyOperations.paymentId, debt.paymentId), eq(schema.moneyOperations.kind, "take_back"), eq(schema.moneyOperations.status, "started")))).map((one) => {
    const params = JSON.parse(one.params) as TakeParams;
    return { label: one.label, debtId: params.debtId, amountCents: askedOf(params), labelled: params.labelled === true };
  });
  const counted = new Map<string, number>();
  if (!debt.stripeTransferId) return [];
  for (const line of await reader.select({ id: counts.stripeReversalId, cents: counts.cents }).from(counts).where(eq(counts.stripeTransferId, debt.stripeTransferId))) counted.set(line.id, (counted.get(line.id) ?? 0) + line.cents);
  const open: HandReversalSeen[] = [];
  for (const reversal of seen) {
    if (recorded.has(reversal.id) || attempts.some((attempt) => isAttempt(reversal, attempt))) continue;
    const openCents = reversal.amount - (counted.get(reversal.id) ?? 0);
    if (openCents > 0) open.push({ id: reversal.id, amountCents: reversal.amount, openCents, at: new Date(reversal.created * 1000), metadata: reversal.metadata ?? {} });
  }
  return open;
}

/**
 * The reversals of a transfer that the app did not make for a take-back of this share, with the part of each that the
 * founder has not accounted for yet. While there is such a part, the app takes nothing more from that transfer by
 * itself: it may already have paid the very take-back the app is about to take. Asks Stripe first (every page, within
 * a limit of time), then reads the app's own record in one picture; throws when Stripe cannot be asked, and the
 * caller then does nothing for now.
 */
export async function handReversalsOpen(debt: Pick<HostDebt, "paymentId" | "stripeTransferId">): Promise<HandReversalSeen[]> {
  // A payment made in the host's name (plans/78): its transfer is the payment's own, counted in the host's money, and
  // the app itself takes parts of it back for a refund before collecting and for the payout fee. A reversal
  // made by hand is not looked for on such a transfer (plans/78-six-more-host-countries/03-after-collecting.md).
  const [share] = await db.select({ sellerCountry: schema.payments.sellerCountry }).from(schema.payments).where(eq(schema.payments.id, debt.paymentId));
  // (Nor where nothing was transferred: a share that went whole to a refund she gave out of her earnings.)
  if (share?.sellerCountry || !debt.stripeTransferId) return [];
  const seen: Array<{ id: string; amount: number; created: number; metadata?: Record<string, string> | null }> = [];
  const until = Date.now() + SEARCH_WITHIN_MS;
  for await (const reversal of stripe().transfers.listReversals(debt.stripeTransferId, { limit: 100 }, { timeout: SEARCH_WITHIN_MS })) {
    if (Date.now() > until) throw new Error("the search through this transfer's reversals took too long");
    seen.push({ id: reversal.id, amount: reversal.amount, created: reversal.created, metadata: reversal.metadata });
  }
  // (Also when the last page came late: a list that was read past its time is not relied on.)
  if (Date.now() > until) throw new Error("the search through this transfer's reversals took too long");
  if (seen.length === 0) return [];
  // After Stripe's list, and in one picture: a reversal of the app's own that Stripe already shows is then either
  // still an unanswered attempt or already recorded, never neither.
  return db.transaction((tx) => unaccounted(tx, debt, seen), { isolationLevel: "repeatable read", accessMode: "read only" });
}

/**
 * Tells the founder, once for that reversal, that a reversal made by hand is unaccounted for on a take-back's
 * transfer. A take-back that would be taken now is marked as held for it. Looked at once more with the share's
 * payment held: a reversal that turns out to be the app's own (its answer was recorded meanwhile) is not told.
 */
async function tellOfHand(debt: HostDebt, open: HandReversalSeen[], now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    await lockPayment(tx, debt.paymentId);
    const [fresh] = await tx.select().from(debts).where(eq(debts.id, debt.id)).for("update");
    if (!fresh || fresh.status === "nothing") return;
    const still = await unaccounted(tx, fresh, open.map((one) => ({ id: one.id, amount: one.amountCents, created: Math.floor(one.at.getTime() / 1000), metadata: one.metadata })));
    if (still.length === 0) return;
    const cause = await causeOf(tx, fresh);
    if (!cause) return;
    if (TAKEABLE.includes(fresh.status) && fresh.handToldAt === null) await tx.update(debts).set({ handToldAt: now, updatedAt: now }).where(eq(debts.id, fresh.id));
    const total = still.reduce((sum, one) => sum + one.openCents, 0);
    // Under a key of the whole set: the same set is told once, and a set that has grown is told again with its new total.
    await tellFounders(tx, fresh, cause, `hand:${still.map((one) => one.id).sort().join("+")}`, (facts) => handHeldWordsForFounder(facts, formatMoney(total, fresh.currency), ["taken", "settled", "cancelled"].includes(fresh.status)), true);
  });
}

/**
 * Stripe's message that a transfer was reversed. The app's own reversals are known; one made by hand is not, and the
 * founder is told at once, also when every take-back of that share has already ended: if it was meant for one of
 * them, the host has paid twice.
 */
export async function reversalSeenOnTransfer(stripeTransferId: string, now: Date = new Date()): Promise<void> {
  const rows = await db.select().from(debts).where(and(eq(debts.stripeTransferId, stripeTransferId), ne(debts.status, "nothing"))).orderBy(sql`${debts.createdAt} desc`);
  if (rows.length === 0) return;
  const open = await handReversalsOpen(rows[0]);
  if (open.length === 0) return;
  await tellOfHand(rows.find((row) => TAKEABLE.includes(row.status)) ?? rows.find((row) => RESERVED.includes(row.status)) ?? rows[0], open, now);
}

/**
 * What can still be taken out of a share's transfer for a take-back, as the app knows it: what is left on the
 * transfer (leftOnTransfer), less what she paid back outside Stripe for this share. A take-back is never taken for
 * more than this, whatever it was written for: what the founder has recorded since (a payment outside the app, a
 * part of a reversal made by hand) may have used up room that was there when it was written.
 */
async function roomToTake(tx: Tx, debt: Pick<HostDebt, "paymentId">): Promise<number> {
  const rows = await tx.select().from(debts).where(eq(debts.paymentId, debt.paymentId));
  const [share] = await tx.select({ transferCents: schema.payments.transferCents }).from(schema.payments).where(eq(schema.payments.id, debt.paymentId));
  return Math.max(0, (await leftOnTransfer(tx, debt.paymentId, share?.transferCents ?? 0, rows)) - repaidOutsideStanding(rows));
}

/**
 * The founder says what a reversal made by hand was for, or a part of it (`cents`; all that fits, when none is given):
 *   - "paid": that part paid this take-back, which is still open. It is counted for it (in the books as taken back),
 *     never for more than the take-back still owes; only the rest of the take-back stays owed.
 *   - "twice": that part was taken for this take-back although it had already ended (taken, settled, or called off).
 *     It is booked as taken back and marked as owed back to her, and she and the founder are told. The app does not
 *     send it back by itself.
 *   - "other": that part had nothing to do with a take-back.
 * A part of the reversal that is left over stays unaccounted for, and the hold stays, until the founder has said what
 * it was for. So one reversal can pay an open take-back in part and be a second payment of an ended one in part.
 * Each cent of a reversal is counted once, ever: what is still open is read again with the share's payment held. And
 * a form is counted once: it names what was open when it was shown (`openWasCents`), and if that is no longer so
 * (the same form sent twice, or another person was quicker), nothing is counted.
 */
export async function countHandReversal(input: { debtId: string; adminId: string; reversalId: string; as: "paid" | "twice" | "other"; cents?: number; openWasCents?: number; now?: Date }): Promise<boolean> {
  const now = input.now ?? new Date();
  const [seen] = await db.select().from(debts).where(eq(debts.id, input.debtId));
  if (!seen) return false;
  // Asked of Stripe first, outside any lock: it has to be a reversal of this very transfer with a part still open.
  const reversal = (await handReversalsOpen(seen)).find((one) => one.id === input.reversalId);
  if (!reversal) throw new DebtError("That reversal is not one that is waiting to be accounted for on this transfer.");
  return db.transaction(async (tx) => {
    const found = await lockedDebt(tx, input.debtId);
    if (!found) return false;
    const { debt, dispute: cause } = found;
    const [{ already }] = await tx.select({ already: sql<number>`coalesce(sum(${counts.cents}), 0)::int` }).from(counts).where(eq(counts.stripeReversalId, reversal.id));
    const open = reversal.amountCents - already;
    if (open <= 0) return false;
    if (input.openWasCents !== undefined && input.openWasCents !== open) throw new DebtError("Part of this reversal was accounted for since this page was shown (or this form was sent twice). Nothing was counted now. Look at the page again.");
    if (input.as === "paid" && !RESERVED.includes(debt.status)) throw new DebtError("This take-back is no longer open, so a reversal cannot be counted as having paid it. If it was taken for it all the same, the host is owed it back: say so instead.");
    if (input.as === "twice" && !["taken", "settled", "cancelled"].includes(debt.status)) throw new DebtError("This take-back has not ended. If the reversal was for it, count it as having paid it.");
    // The most that fits: what is open of the reversal, and for a take-back that is still open, no more than it still owes.
    const most = input.as === "paid" ? Math.min(open, debt.amountCents) : open;
    const cents = input.cents ?? most;
    if (!Number.isInteger(cents) || cents < 1 || cents > most) throw new DebtError(most < 1 ? "Nothing of this reversal can be counted here." : `The part has to be between ${formatMoney(1, debt.currency)} and ${formatMoney(most, debt.currency)}.`);
    if (!debt.stripeTransferId) return false;
    await tx.insert(counts).values({ stripeReversalId: reversal.id, stripeTransferId: debt.stripeTransferId, paymentId: debt.paymentId, kind: input.as, debtId: input.as === "other" ? null : debt.id, cents, decidedBy: input.adminId });
    const action = input.as === "paid" ? "reversal made by hand counted for a take-back" : input.as === "twice" ? "reversal made by hand recorded as taken on top of an ended take-back" : "reversal made by hand marked as not for a take-back";
    await tx.insert(schema.adminActions).values({ adminId: input.adminId, action, targetUserId: debt.hostId, targetId: debt.id });
    if (input.as === "paid") {
      const left = debt.amountCents - cents;
      await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "host_takeback", amountCents: cents, stripeRef: reversal.id, note: `Taken back from the host by a reversal made by hand at Stripe, counted for take-back ${debt.id}.` });
      const [after] = await tx
        .update(debts)
        // (A take-back that a reversal by hand paid in full is "taken" with nothing left on it and no reversal of the app's own.)
        .set({ amountCents: left, byHandCents: debt.byHandCents + cents, ...(left === 0 ? { status: "taken", takenAt: now, dueAt: null } : {}), updatedAt: now })
        .where(eq(debts.id, debt.id))
        .returning();
      await freeSetAside(tx, debt.paymentId, debt.disputeId);
      // A reversal by hand that Stripe made after her objection had arrived, and before it was answered: to look at.
      // Judged by Stripe's time of the reversal, so also when it is only counted after the answer.
      if (takenWhileObjected(debt, reversal.at)) await objectionLine(tx, debt, `${reversal.id}:${already}`, cents);
      await tellHost(tx, after, cause, `hand:${reversal.id}:${already}`, (said, facts) => said.handCountedWords(facts, formatMoney(cents, debt.currency), left > 0 ? formatMoney(left, debt.currency) : null));
    } else if (input.as === "twice") {
      await addLedgerEntry(tx, { paymentId: debt.paymentId, kind: "host_takeback", amountCents: cents, stripeRef: reversal.id, note: `Taken from the host by a reversal made by hand at Stripe on top of take-back ${debt.id}, which had ended: owed back to the host.` });
      const [after] = await tx.update(debts).set({ overpaidCents: debt.overpaidCents + cents, updatedAt: now }).where(eq(debts.id, debt.id)).returning();
      await writeOwedByHand(tx, { personId: debt.hostId, reason: "taken_on_top", amountCents: cents, currency: debt.currency, event: `reversal:${reversal.id}:${already}`, paymentId: debt.paymentId, debtId: debt.id });
      const ended = debt.status === "cancelled" ? "called_off" : "paid";
      await tellHost(tx, after, cause, `twice:${reversal.id}:${already}`, (said, facts) => said.handTwiceWords(facts, formatMoney(cents, debt.currency), ended));
      await tellFounders(tx, after, cause, `twice:${reversal.id}:${already}`, (facts) => handTwiceWordsForFounder(facts, formatMoney(cents, debt.currency), ended), true);
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// The helper's pass, and what the pages show
// ---------------------------------------------------------------------------

/** The helper's work on take-backs, each pass. Each step and each row on its own: one that fails does not stop the others. */
export async function takeBackPass(now: Date, only?: Only): Promise<void> {
  for (const { dispute, paymentId } of await sharesWithoutRow(only)) {
    await writeDebt(dispute, paymentId, now).catch((error) => log(`could not work out what is owed for dispute ${dispute.id}`, error));
  }
  for (const { dispute, paymentId } of await lostBeforeCollecting(only)) {
    await takeLostBeforeCollecting(dispute, paymentId, now).catch((error) => log(`could not take back the host's part of a payment whose dispute ${dispute.id} was lost before it was collected`, error));
  }
  for (const refundId of await refundsWithoutRow(only)) {
    // First whether the refund still stands at Stripe (one that failed after all is undone there, and owes nothing).
    await refundStands(refundId, now)
      .then((stands) => (stands ? writeRefundDebt(refundId, now) : undefined))
      .catch((error) => log(`could not work out what is owed for refund ${refundId}`, error));
  }
  // A refund that failed after all and could not be undone at that moment (money was moving on its payment).
  for (const waiting of await refundsToUndo(only)) {
    await undoFailedRefund(waiting.id, waiting.failure ?? "Stripe says it failed.", now).catch((error) => log(`could not undo refund ${waiting.id}, which failed at Stripe after all`, error));
  }
  await creditEarnings(now, only);
  await settleChanged(now, only);
  await dateNotices(now, only);
  const told = await db
    .select()
    .from(debts)
    .where(and(inArray(debts.status, [...TAKEABLE]), lte(debts.dueAt, now), within(only)))
    .orderBy(asc(debts.dueAt));
  for (const debt of told) {
    if (!dueToTake(debt, now)) continue;
    await takeOne(debt, now).catch((error) => log(`could not take back for take-back ${debt.id}`, error));
  }
  await keepBackFromEarnings(now, only);
  await tellOfRefusals(now, only);
}

/** The take-backs of one dispute, for its page. A share that owes nothing is not shown. */
export async function debtsOfDispute(disputeId: string): Promise<HostDebt[]> {
  return db.select().from(debts).where(and(eq(debts.disputeId, disputeId), sql`${debts.status} <> 'nothing'`)).orderBy(asc(debts.toldAt));
}

/** Where a take-back is shown: on its dispute's page, or on a page of its own when it comes from a refund. */
export const pageOfDebt = (debt: Pick<HostDebt, "id" | "disputeId">): string => (debt.disputeId ? disputePath(debt.disputeId) : debtPath(debt.id));

/**
 * What a host owes or has paid back, for their earnings: everything still open or waiting, and the latest that were
 * taken or settled, each with its page.
 *
 * `kinds`, for the phone app (plans/45-phone-apps/16b-money-owed-back.md): only take-backs about a share of one of
 * these kinds of payment. They are left out by the database itself, before the latest are picked, so that newer
 * take-backs about other shares never push one of these out of the list. The website names no kinds and gets all.
 */
export async function debtsOfHost(hostId: string, takenShown = 10, kinds?: readonly string[]): Promise<Array<HostDebt & { path: string }>> {
  const ofKinds = kinds ? inArray(debts.paymentId, db.select({ id: schema.payments.id }).from(schema.payments).where(inArray(schema.payments.kind, [...kinds]))) : undefined;
  const open = await db.select().from(debts).where(and(eq(debts.hostId, hostId), inArray(debts.status, [...RESERVED, "taking"]), ofKinds)).orderBy(sql`${debts.dueAt} asc nulls last`, asc(debts.toldAt));
  const taken = await db.select().from(debts).where(and(eq(debts.hostId, hostId), inArray(debts.status, ["taken", "settled"]), ofKinds)).orderBy(sql`coalesce(${debts.takenAt}, ${debts.settledAt}) desc`).limit(takenShown);
  // (One that was taken between the two reads is shown once, as taken.)
  const settled = new Set(taken.map((row) => row.id));
  return [...open.filter((row) => !settled.has(row.id)), ...taken].map((row) => ({ ...row, path: pageOfDebt(row) }));
}

/** The money a take-back is in, for the form that asks the founder to type an amount of it. US dollars for a number that is no take-back's. */
export async function debtCurrency(debtId: string): Promise<string> {
  const [debt] = await db.select({ currency: debts.currency }).from(debts).where(eq(debts.id, debtId));
  return debt?.currency ?? "usd";
}

/**
 * One take-back for its own page: the row, what it comes from, and the words for the payment as this reader calls it. Null when it is not there.
 *
 * `shownCustomer`, for the phone app: the customer's name goes through it before it is written anywhere, into the name
 * that is handed back and into the words for the payment alike. The website names none and writes the name as it is saved.
 */
export async function debtForPage(
  debtId: string,
  role: "host" | "founder",
  reader: { timeZone: string | null },
  shownCustomer: (name: string | null) => string | null = (name) => name,
): Promise<{ debt: HostDebt; cause: Cause; what: string; hostName: string; customerName: string; /** The payment as the code knows it, and the customer's name or null where it cannot be said: for the sentences said in the host's language (plans/171, piece 4h). */ thing: Thing; customer: string | null } | null> {
  const [debt] = await db.select().from(debts).where(eq(debts.id, debtId));
  if (!debt || debt.status === "nothing") return null;
  const cause = await causeOf(db, debt);
  if (!cause) return null;
  const about = await aboutOwner(db, isRefund(cause) ? await ownerOfShare(db, cause.paymentId) : ownerOf(cause));
  if (!about) return null;
  const [host] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, about.hostId));
  const [customer] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, about.customerId));
  const [profile] = await db.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, about.hostId));
  const shown = shownCustomer(customer?.name ?? null);
  const names = { host: profile?.displayName ?? host?.name ?? "the host", customer: shown ?? "the guest" };
  return { debt, cause, what: about.what(role, reader, names), hostName: names.host, customerName: names.customer, thing: about.thing, customer: shown };
}

/** For the founder's list: every take-back that is open, waiting or being taken, and the latest that ended, each with its page. */
export async function debtsForFounder(endedShown = 30): Promise<{ open: Array<HostDebt & { path: string }>; ended: Array<HostDebt & { path: string }> }> {
  const open = await db.select().from(debts).where(inArray(debts.status, [...RESERVED, "taking"])).orderBy(sql`${debts.dueAt} asc nulls last`, asc(debts.toldAt));
  const ended = await db.select().from(debts).where(inArray(debts.status, ["taken", "settled", "cancelled"])).orderBy(sql`coalesce(${debts.takenAt}, ${debts.settledAt}, ${debts.cancelledAt}, ${debts.updatedAt}) desc`).limit(endedShown);
  const withPath = (row: HostDebt) => ({ ...row, path: pageOfDebt(row) });
  return { open: open.map(withPath), ended: ended.map(withPath) };
}
