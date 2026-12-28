/**
 * How a tip starts (plans/44, "Starting a tip"). The page that shows the summary makes only a
 * request's id. Everything is written when the summary is sent: the tip (a contribution of kind
 * "tip"), what was agreed to, and its one payment at the card step. From there on it is paid,
 * held, taken, cancelled and refunded by the contribution's own code (start.ts `payNow`,
 * charge.ts, monthly.ts `letPaymentGo`, refund.ts).
 *
 * The moment the summary is sent is the moment that counts (decision 1): everything the box asks
 * is asked again here, by the server, from the call and the login alone.
 */
import { eq } from "drizzle-orm";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { stoppedSentence } from "@/lib/disputes/stopped-words";
import { db, schema } from "@/db";
import { lockPeople } from "@/lib/membership/join";
import { CARD_STEP_MS } from "@/lib/membership/rules";
import { asPriceCurrency } from "@/lib/payments/pricing";
import { isId } from "@/lib/projects/projects";
import { writeDownPayment } from "./charge";
import { CONTRIBUTION_REFUSALS as NO } from "./contribution-refusals";
import { lockPair, lockSwitchForWriting } from "./locks";
import { ContributionError } from "./rules";
import { canBePaidIn } from "@/lib/payments/pay-way";
import { placeOf } from "@/lib/payments/place";
import { NO_TIP, reachesHost, readTip, refusal, tipWordingVersion, whyNoTip } from "./tip-rules";
import { termsFollowCard, tipFacts, tipTermsOfHost } from "./tips";

// What the start of a tip is refused with, beside what the tip's rules refuse with (./tip-refusals.ts), is written
// in ./contribution-refusals.ts (plans/171, part 4, piece 4k): each refusal knows its sentence, so the page that
// catches it says it in the reader's language.
const OPEN_AGAIN = NO.openAgain;
/** What the person agrees to is the wording the page showed them, never one that changed while it was open. */
const STALE_SHARE = NO.tipShareChanged;
const STALE_WORDING = NO.tipWordingChanged;

function alreadyExists(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/**
 * "Continue to the card step" on a tip's summary. `requestKey` was made when the summary was
 * shown, so a second press gets the tip the first one made. `amount` is the tip as the person
 * picked or typed it, which is what they pay; what reaches the host is worked out here
 * (plans/117-tip-fee-out-of-the-tip.md). `reaches` is what the summary said the host receives, in cents: when
 * that is no longer so (she moved to another country while the page was open, plan 83), nothing starts and the
 * page is shown again. Returns the tip and its payment, which waits for the card step (30 minutes).
 *
 * The order of locks is the app's one order (locks.ts): the switch (shared, as for a
 * contribution), the two people's lines, the host page's line, the pair, and the call's line last.
 */
export async function startTip(input: { customerId: string; callId: string; amount: string; requestKey: string; wordingVersion: string; reaches?: string; now: Date }): Promise<{ contributionId: string; paymentId: string }> {
  const { customerId, now } = input;
  if (!isId(input.callId) || !isId(input.requestKey)) throw new ContributionError(OPEN_AGAIN);
  // Ids are compared as the database stores them.
  const callId = input.callId.toLowerCase();
  const requestKey = input.requestKey.toLowerCase();
  // Looked up first, without a lock. The two people come from the call and the login, never from the form;
  // someone else's call and one that does not exist look the same.
  // (A call's money never changes, so it is read here: a tip is in the money of its call, plans/182, part 8.)
  const [seen] = await db.select({ hostId: schema.calls.hostId, customerId: schema.calls.customerId, currency: schema.calls.currency }).from(schema.calls).where(eq(schema.calls.id, callId));
  if (!seen || seen.customerId !== customerId) throw new ContributionError(NO_TIP);
  try {
    return await db.transaction(async (tx) => {
      // Before any other lock: writing a payment and saving the founder's switch wait for each other.
      await lockSwitchForWriting(tx);
      // The two people's lines, read again below: closing or pausing an account cannot miss a tip that starts at the same moment.
      await lockPeople(tx, [seen.hostId, customerId]);
      // And her host page's line, so that a suspension of her page cannot miss it either.
      await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, seen.hostId)).for("share");
      // The card cost of the host's country, whether the card is charged in the host's own name (plans/78, part 4),
      // and the account it is charged for. Read here, with her page's line held: a host can move to another country
      // (plan 83), and the move waits for this line, so the tip is written for the place she is in at this moment.
      // (A host who has moved to a country where the call's money cannot be charged in her name: no tip, said as
      // every tip that cannot be given. Asked before her fee is looked up, which refuses such a pair.)
      if (!canBePaidIn((await placeOf(tx, seen.hostId)).country, seen.currency)) throw new ContributionError(NO_TIP);
      const { terms, nearCardBps, sellerCountry, sellerAccountId, currency } = await tipTermsOfHost(tx, seen.hostId, asPriceCurrency(seen.currency));
      // What the customer pays is the tip as typed; what reaches the host is that less the payment fee. (Where the
      // fee follows the card, this is what reaches her with a card from her own country, until the card is known.)
      const amountCents = readTip(input.amount, currency);
      const tipCents = reachesHost(amountCents, terms);

      // The same press, sent twice: the first tip, but only if it is this customer's tip for this very call.
      const [before] = await tx.select().from(schema.contributions).where(eq(schema.contributions.requestKey, requestKey));
      if (before) {
        if (before.contributorId !== customerId || before.kind !== "tip" || before.callId !== callId) throw new ContributionError(OPEN_AGAIN);
        const [first] = await tx.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(eq(schema.contributionPayments.originKey, `first:${before.id}`));
        if (!first) throw new ContributionError(OPEN_AGAIN);
        return { contributionId: before.id, paymentId: first.id };
      }

      // Where the fee follows the card (plans/182, decision 12) the page said no amount for the host: that is said
      // at the card step. Its wording has a version of its own, so a page drawn before a change is still refused.
      const byCard = termsFollowCard({ terms, nearCardBps });
      const wording = tipWordingVersion(byCard);
      if (input.wordingVersion !== wording) throw new ContributionError(STALE_WORDING);
      // The website's form always sends what its page said (a form without it is refused: Astra's check of the code);
      // only a check script that starts a tip without a page leaves it out.
      if (!byCard && input.reaches !== undefined && input.reaches !== String(tipCents)) throw new ContributionError(STALE_SHARE);
      // The pair: a block that is being saved at this very moment holds this lock while it ends what is between
      // the two, so it is either seen below or it sees this tip. Two tips for one call started at the same moment
      // also come through here one after the other.
      await lockPair(tx, customerId, seen.hostId);
      // The call's line last. A refund request for this call takes the same line first, so it is seen below or it waits for us.
      const [call] = await tx.select().from(schema.calls).where(eq(schema.calls.id, callId)).for("share");
      // Everything the box asks, asked again with every lock held and read through this step.
      const why = whyNoTip(await tipFacts(tx, customerId, call, now));
      if (why) throw new ContributionError(refusal(why));
      // A tip is a new payment: a customer with a chargeback cannot start one (plans/47, decision 9).
      // (Its sentences stand in the area "booking-refusals": the refusal is told which one it is, so that it is said in the reader's language.)
      const stopped = await whyNoNewPayment(tx, customerId);
      if (stopped) {
        const known = stoppedSentence(stopped);
        throw known ? new ContributionError(known.sentence, known.values) : new ContributionError(stopped);
      }

      const [tip] = await tx.insert(schema.contributions).values({ callId, hostId: call.hostId, contributorId: customerId, kind: "tip", amountCents, currency, tipCents, requestKey }).returning();
      await tx.insert(schema.contributionAgreements).values({ contributionId: tip.id, version: wording, kind: "tip", amountCents, currency, agreedAt: now });
      const payment = await writeDownPayment(tx, tip, { number: 1, originKey: `first:${tip.id}`, cardStepExpiresAt: new Date(now.getTime() + CARD_STEP_MS), terms, nearCardBps, sellerCountry, sellerAccountId }, now);
      return { contributionId: tip.id, paymentId: payment.id };
    });
  } catch (error) {
    // Two presses at the very same moment that got past each other: the database let one through (its last net).
    if (alreadyExists(error)) throw new ContributionError(OPEN_AGAIN);
    throw error;
  }
}
