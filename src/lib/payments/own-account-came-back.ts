/**
 * A payment to a host's bank that the bank sends back (plans/78-six-more-host-countries/03-after-collecting.md,
 * piece 3c).
 *
 * A host who is paid in the host's own name collects by one payment from the host's own Stripe account to the
 * host's bank (own-account-collect.ts). Stripe accepts that payment at once; if the bank details are wrong, the
 * bank returns it some days later, and Stripe may first have shown it as paid. The money is then back in the host's
 * Stripe account, while the app's books say it was sent. Nobody else notices: for these hosts Stripe pays a bank
 * only when the app asks.
 *
 * So the helper asks Stripe once a day what became of each such payment, until Stripe has shown it as paid for ten
 * days. One that came back is written down and the host is told. From the next look on (a day later, so the host
 * has had time to put the bank details right) it is paid again, once a day, until a payment goes through. Nothing
 * in the books of the shares changes: they were sent, and they are sent again.
 *
 * What is paid again is what is still there of the returned money. If something was taken back out of the account
 * meanwhile (a refund, a lost dispute), that much is not there any more: it is written down as "covered money that
 * had been taken back" (`ownKeptAmount`), exactly as a collection does it, and the rest goes to the bank.
 *
 * A payment that a person cancelled at Stripe is not one that came back: it is left alone, with a line in the log,
 * and not asked about again.
 */
import { and, eq, gt, isNull, like, lte, ne, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary, queueEmail } from "@/lib/email";
import { tell } from "@/lib/messages/messages";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { accountOfCollection, unansweredCollectionsOf } from "./collect";
import { cameBackWords } from "./earnings-words";
import { goneOfReturned, HELD, withTurn } from "./own-account-collect";
import { ownMoneyText } from "./own-money";
import { emailOnlyText } from "./payout-email-in";
import { payoutEmailSaid } from "./payout-email-said";
import { stripe } from "./stripe";
import { receiverLanguages } from "@/lib/receiver-language";
import { smallestPayoutIn } from "./pay-way";

const collections = schema.collections;

/** How often Stripe is asked about one payment to a bank, and how often one that came back is tried again. */
export const LOOK_EVERY_MS = 24 * 3_600_000;
/** A payment Stripe shows as paid can still come back for some days. It is watched this long from the first "paid". */
export const WATCH_PAID_FOR_MS = 10 * 24 * 3_600_000;

/** Stripe's clear "no" to a new payment (bank details still wrong, too little in the account): tried again a day later. */
const clearNo = (error: unknown): boolean => ["StripeInvalidRequestError", "StripeCardError", "StripePermissionError"].includes((error as { type?: string } | null)?.type ?? "");

/** Written in place of Stripe's reason on a payment that a person cancelled at Stripe: it is not asked about again. */
const CANCELLED_BY_HAND = "cancelled at Stripe by a person";

const dueAt = (now: Date): SQL =>
  and(
    like(collections.stripePayoutId, "po_%"),
    // (One day more than the ten: looks are a day apart, so the last one falls on the tenth day or after it.)
    or(isNull(collections.ownArrivedAt), gt(collections.ownArrivedAt, new Date(now.getTime() - WATCH_PAID_FOR_MS - LOOK_EVERY_MS))),
    or(isNull(collections.ownLookedAt), lte(collections.ownLookedAt, new Date(now.getTime() - LOOK_EVERY_MS))),
    or(isNull(collections.ownCameBackWhy), ne(collections.ownCameBackWhy, CANCELLED_BY_HAND)),
  )!;

/** The helper's look at every payment to a host's bank that is still watched and was not looked at today. */
export async function lookAtOwnPayouts(now: Date, only?: { collectionIds: string[] }): Promise<void> {
  const due = await db.select({ id: collections.id }).from(collections).where(dueAt(now));
  for (const { id } of due) {
    if (only && !only.collectionIds.includes(id)) continue;
    await withTurn(id, (inTime, stillMine) => lookAtOne(id, now, inTime, stillMine)).catch((error) => console.error(`[payments] collection ${id}: could not look at its payment to the host's bank (${errorSummary(error)}); looked at again later`));
  }
}

async function lookAtOne(collectionId: string, now: Date, inTime: () => Promise<void>, stillMine: SQL): Promise<void> {
  // Read again now that the turn is this runner's: another runner may have looked a moment ago.
  const [collection] = await db.select().from(collections).where(and(eq(collections.id, collectionId), dueAt(now)));
  if (!collection?.stripePayoutId || collection.ownAmount === null || !collection.ownCurrency) return;
  // The account this collection paid from, as the collection itself wrote it down: not the one linked to her today,
  // which is another one once she has moved to another country (plan 83, part 3, piece 3b).
  const paidFrom = await accountOfCollection(db, collectionId);
  const mine = and(eq(collections.id, collectionId), eq(collections.stripePayoutId, collection.stripePayoutId), stillMine);
  // (Cannot happen while the record is sound: a collection with a payment to a bank was paid from an own account.)
  if (!paidFrom?.own) {
    await db.update(collections).set({ ownLookedAt: now }).where(mine);
    return;
  }
  const account = paidFrom.accountId;
  const payout = await stripe().payouts.retrieve(collection.stripePayoutId, {}, { stripeAccount: account, ...HELD });
  await inTime();
  if (payout.status === "canceled") {
    // Said once, and not asked about again: whoever cancelled it has to see to the money.
    console.error(`[payments] collection ${collectionId}: its payment ${payout.id} to the host's bank was cancelled at Stripe by a person. The app leaves it alone; the money is in the host's Stripe account.`);
    await db.update(collections).set({ ownLookedAt: now, ownArrivedAt: null, ownCameBackAt: null, ownCameBackWhy: CANCELLED_BY_HAND }).where(mine);
    return;
  }
  if (payout.status !== "failed") {
    // The ten days count from the first look that found it paid.
    await db
      .update(collections)
      .set({ ownLookedAt: now, ownArrivedAt: payout.status === "paid" ? (collection.ownArrivedAt ?? now) : null, ownCameBackAt: null, ownCameBackWhy: null })
      .where(mine);
    return;
  }

  if (collection.ownCameBackAt === null) {
    // Seen for the first time: written down, and the host is told. Paid again from the next look on.
    await db.transaction(async (tx) => {
      const written = await tx
        .update(collections)
        .set({ ownLookedAt: now, ownArrivedAt: null, ownCameBackAt: now, ownCameBackWhy: payout.failure_code ?? payout.status })
        .where(mine)
        .returning({ id: collections.id });
      if (written.length === 0) return;
      const [host] = await tx
        .select({ id: schema.user.id, email: schema.user.email, deletedAt: schema.user.deletedByOwnerAt, removedAt: schema.user.wipeFinishedAt, language: schema.user.language })
        .from(schema.user)
        .where(eq(schema.user.id, collection.hostId));
      if (!host) return;
      const key = `collection:${collection.id}:came-back:${payout.id}`;
      // Written in HER language (plans/171, piece 5h): the helper has no reader of its own.
      const language = await receiverLanguages(tx).of(host);
      const said = payoutEmailSaid(language);
      const told = cameBackWords({ amount: ownMoneyText({ amount: collection.ownAmount!, currency: collection.ownCurrency! }), deleted: host.deletedAt !== null, supportEmail: SUPPORT_EMAIL }, said);
      if (host.deletedAt) {
        // A host who deleted the account has no messages any more: an email, while the address is still kept.
        if (!host.removedAt) await queueEmail(tx, { to: host.email, key, subject: told.subject, text: emailOnlyText(told.text, said) });
      } else {
        await tell(tx, { to: host, key, subject: told.subject, text: told.text, path: "/host", language });
      }
    });
    return;
  }

  // It came back at an earlier look. Was it paid again already, and only the answer lost? Otherwise it is paid again
  // now, under a label of its own for this try: a runner that stood still and a later one ask for the same payment.
  let again: { id: string; amount: number } | null = null;
  for await (const made of stripe().payouts.list({ created: { gte: Math.floor(Math.min(collection.ownCameBackAt.getTime(), Date.now()) / 1000) - 24 * 3600 }, limit: 100 }, { stripeAccount: account, ...HELD })) {
    if (made.metadata?.collectionId === collectionId && made.id !== collection.stripePayoutId && made.status !== "failed" && made.status !== "canceled") again = made;
  }
  if (!again) {
    // How much of the returned money is no longer in the account. Not to be judged at this moment (a refund is
    // being written down, say): the next run of the helper looks again.
    // Nor while another collection of this host is still being paid: its payment may have left the account already
    // while its shares still count as uncollected, and the returned money would look gone.
    if ((await unansweredCollectionsOf(db, collection.hostId)).length > 0) return;
    const gone = await goneOfReturned({ hostId: collection.hostId, account, currency: collection.ownCurrency, returned: collection.ownAmount });
    if (gone === null) return;
    const amount = collection.ownAmount - gone;
    await inTime();
    if (amount <= 0) {
      // Nothing of it is left: all of it covered money that had been taken back. Nothing goes to the bank.
      await db
        .update(collections)
        .set({ stripePayoutId: "nothing-to-pay", ownAmount: 0, ownKeptAmount: (collection.ownKeptAmount ?? 0) + collection.ownAmount, ownCameBackAt: null, ownCameBackWhy: null, ownLookedAt: now })
        .where(mine);
      return;
    }
    // Less than Stripe pays a bank in that money (1 euro, 5 francs, 20 kronor): Stripe would refuse it today and every
    // day after. Nothing is asked; the money stays in her Stripe account, and this is looked at again.
    if (amount < smallestPayoutIn(collection.ownCurrency)) {
      await db.update(collections).set({ ownLookedAt: now }).where(mine);
      return;
    }
    const tryNumber = collection.ownTries + 1;
    try {
      again = await stripe().payouts.create(
        { amount, currency: collection.ownCurrency, metadata: { collectionId, feeAmount: String(collection.ownFeeAmount ?? 0), keptAmount: String((collection.ownKeptAmount ?? 0) + gone), again: String(tryNumber) } },
        { stripeAccount: account, idempotencyKey: `payout:${collectionId}:again:${tryNumber}:${amount}`, ...HELD },
      );
    } catch (error) {
      if (!clearNo(error)) throw error;
      // Stripe said no to this try. It is counted, so tomorrow's try is a new one under a new label.
      console.log(`[payments] collection ${collectionId}: its payment to the host's bank came back and could not be made again today (${errorSummary(error)}); tried again tomorrow`);
      await db.update(collections).set({ ownLookedAt: now, ownTries: tryNumber }).where(mine);
      return;
    }
  }
  // The books follow what Stripe paid: what was not paid again of the returned money is what was kept.
  await db
    .update(collections)
    .set({
      stripePayoutId: again.id,
      ownAmount: again.amount,
      ownKeptAmount: collection.ownKeptAmount === null && again.amount === collection.ownAmount ? null : (collection.ownKeptAmount ?? 0) + (collection.ownAmount - again.amount),
      ownTries: collection.ownTries + 1,
      ownArrivedAt: null,
      ownCameBackAt: null,
      ownCameBackWhy: null,
      ownLookedAt: now,
    })
    .where(mine);
}
