/**
 * What a host who deleted her own account left behind is sent to her without being asked
 * (plans/45-phone-apps/19b-settling-money.md): she can no longer sign in, and nobody at Connect
 * should have to press for her.
 *
 * Nobody else is sent anything by this file. A host with an OPEN account collects with her own
 * button, and her earnings wait until she does, however long
 * (plans/59-earnings-wait-for-the-host.md). Until 30 November 2026 the helper also collected for an
 * open account that had not collected for 12 months (plans/46-part-3-money-owed.md, decision 12);
 * the founder switched that off. An account the founder closed is never touched here either: the
 * founder's final collection exists for it.
 *
 * The helper does it, in a loop of its own. For each such host it first writes its try down, under
 * the host's lock. Then it runs the whole of what a host's own button runs (collectEarnings: ask
 * Stripe whether the payout account is ready, accept under her lock, send), under the try's own id.
 * So everything that holds a share back holds it back here too, two helpers at once make one try,
 * and a try that is run again is the same collection. No collection charge is taken, so every
 * ready cent is sent (the Host Agreement, section 7.7).
 *
 * What decides is asked last, inside the step that accepts the collection, with her row, her
 * account and every share locked: the try is still open, and no collection of hers is without its
 * answer. The try gets its outcome "collected" in that same step, so a collection and its try can
 * never say different things.
 *
 * A try that makes no collection (the account is not ready, nothing can be collected) is written
 * down with the reason, and the next try is a day later.
 *
 * She is told once every transfer has its answer, or, from 26 hours after the collection was
 * accepted, with what is known by then. By email only.
 *
 * What is left of the 12-month collection: a collection it started before it was switched off is
 * still told to its host (by message, email and phone, as it always was), and a try it had written
 * down and not run ends with "nothing".
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UncollectedTry } from "@/db/schema";
import { errorSummary, queueEmail } from "@/lib/email";
import { tell } from "@/lib/messages/messages";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { formatMoney } from "./access";
import { collectEarnings, hostsWithDatedShares, lastAcceptedAt, lastCollectionThrough, oldestDatedShare, unansweredCollectionsOf, viewOfCollection } from "./collect";
import { mayWriteAboutCollection, queueConnectWrote } from "@/lib/notifications/phone-notices";
import { getHostSettings } from "./hosts";
import { MoneyError, type Tx } from "./operations";
import { canCollectAgainAt } from "./rules";
import { uncollectedWords } from "./uncollected-words";

const DAY_MS = 24 * 3_600_000;
/** After a try, the next try of the same host is no sooner than this. */
export const TRY_AGAIN_AFTER_MS = DAY_MS;
/** A try with no outcome written is run again once it is this old: by then the helper that wrote it has usually stopped. */
export const RUN_AGAIN_AFTER_MS = 2 * 60_000;
/** A try that still cannot be run after this long is written down as "nothing", so that the next one comes a day later. */
export const GIVE_UP_AFTER_MS = DAY_MS;
/**
 * From this long after the collection was accepted she is told with what is known by then, also when a transfer
 * has no clear answer yet. Counted from the acceptance, not from the try (a try can be run long after it was
 * written down), and a little more than a day: a transfer Stripe will not make is given up 24 hours after the
 * acceptance (jobs.ts), so by then she can usually be told how it ended and not that it is "still being checked".
 */
export const TELL_ANYWAY_AFTER_MS = 26 * 3_600_000;

const TRY_OVER = "This try has already ended.";
const NOT_ANSWERED = "A collection of hers has no answer from Stripe yet. Nothing new is sent until it has.";
const NO_LONGER = "Connect no longer starts a collection for an open account: her earnings wait until she collects them.";

type Reader = Pick<Tx, "select">;
/** Only the check scripts pass this: only these hosts are looked at. */
export type OnlyHosts = { hostIds: string[] };

/**
 * Whether a collection of hers without its answer stops a new one. Every such collection does, however old: a
 * deletion's collection must never send on top of a transfer nobody has the answer for. That includes a share that
 * only carries the collection charge of a collection made before she deleted.
 */
const unansweredStops = async (reader: Reader, hostId: string): Promise<boolean> => (await unansweredCollectionsOf(reader, hostId)).length > 0;

/** When the next try of a host may be written down, given her latest one: a day later. */
export function nextTryAt(lastClaimedAt: Date | null): Date | null {
  return lastClaimedAt ? new Date(lastClaimedAt.getTime() + TRY_AGAIN_AFTER_MS) : null;
}

/** Whether this account carries the mark "deleted by its owner". The mark never comes off, so it can be read without a lock. */
async function deletedByOwner(reader: Reader, hostId: string): Promise<boolean> {
  const [person] = await reader.select({ deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, hostId));
  return Boolean(person?.deletedAt);
}

/**
 * Since when this host has not collected: her last collection that went through; if she never had one, the date
 * carried by her oldest share that is not sent and whose date has come. Null when she has no such share, and then
 * there is nothing to try for. Something may still hold that share back: that is asked when the collection is
 * accepted.
 */
export async function uncollectedSince(reader: Reader, hostId: string, now: Date): Promise<Date | null> {
  const oldest = await oldestDatedShare(reader, hostId, now);
  if (!oldest) return null;
  return (await lastCollectionThrough(reader, hostId)) ?? oldest;
}

/**
 * What decides, asked inside the step that accepts the collection: the try is still open, and no collection of
 * hers is without its answer. Then the try is marked "collected" in that same step. Gives back words of refusal,
 * or null.
 */
async function mayCollect(tx: Tx, tryId: string, hostId: string, now: Date): Promise<string | null> {
  const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
  if (!tried || tried.hostId !== hostId || tried.outcome !== null) return TRY_OVER;
  // A press of hers from before she deleted may have gone through at Stripe with its answer lost: no second
  // collection on top of one that is not answered.
  if (await unansweredStops(tx, hostId)) return NOT_ANSWERED;
  await tx.update(schema.uncollectedTries).set({ outcome: "collected", reason: null, endedAt: now }).where(eq(schema.uncollectedTries.id, tryId));
  return null;
}

/**
 * Writes a try down for this host, with her row locked, if one is due: she deleted her account, a share's date
 * has come, no collection of hers is without its answer, her 24 hours are over, her last try is a day old and
 * none is still running. Gives back the try, or null.
 */
export async function claimTry(hostId: string, at?: Date): Promise<UncollectedTry | null> {
  // Her settings row is the lock every collection of hers takes. It is made on first use.
  await getHostSettings(hostId);
  return db.transaction(async (tx) => {
    await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)).for("update");
    const now = at ?? new Date();
    // Only for an account its owner deleted. An open account's earnings wait for her own press, and an account the
    // founder closed is the founder's to collect for.
    if (!(await deletedByOwner(tx, hostId))) return null;
    const since = await uncollectedSince(tx, hostId, now);
    if (!since) return null;
    // A collection without its answer: no try is written, and the next round looks again (by then the money
    // helper has usually found the answer).
    if (await unansweredStops(tx, hostId)) return null;
    // Within her 24 hours a collection would be refused. No try is written: the next round looks again.
    const again = canCollectAgainAt(await lastAcceptedAt(tx, hostId));
    if (again && now < again) return null;
    const [last] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, hostId)).orderBy(desc(schema.uncollectedTries.claimedAt)).limit(1);
    if (last && (last.outcome === null || now < nextTryAt(last.claimedAt)!)) return null;
    const [made] = await tx.insert(schema.uncollectedTries).values({ hostId, claimedAt: now, uncollectedSince: since }).returning();
    return made;
  });
}

/**
 * Writes down what came of a try that made no collection, once. With the try's row locked, and the collection
 * looked for under that lock: if another runner of this same try got its collection accepted meanwhile, the try
 * says "collected", whatever this runner was refused.
 */
async function endWithNothing(tryId: string, reason: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
    if (!tried || tried.outcome !== null) return;
    const [made] = await tx.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, tryId));
    await tx
      .update(schema.uncollectedTries)
      .set(made ? { outcome: "collected", reason: null, endedAt: new Date() } : { outcome: "nothing", reason, endedAt: new Date() })
      .where(eq(schema.uncollectedTries.id, tryId));
  });
}

/**
 * Runs a try: the same collection a host's own button makes, under the try's id, without the collection charge,
 * and only if `mayCollect` says so at the last moment.
 */
export async function runTry(tried: Pick<UncollectedTry, "id" | "hostId" | "claimedAt">, at?: Date): Promise<void> {
  // A try that was written down for an open account, before the 12-month collection was switched off: nothing is
  // started for it. (If its collection was accepted back then, the try says "collected", and she is told.)
  if (!(await deletedByOwner(db, tried.hostId))) return endWithNothing(tried.id, NO_LONGER);
  try {
    await collectEarnings({
      collectionId: tried.id,
      hostId: tried.hostId,
      startedBy: null,
      now: at,
      noCharge: true,
      onlyIf: (tx, now) => mayCollect(tx, tried.id, tried.hostId, now),
    });
  } catch (error) {
    // A refusal before anything was accepted: nothing was sent. (If this try's collection is there all the same,
    // another runner made it, and the try says so.)
    if (error instanceof MoneyError) return endWithNothing(tried.id, error.message);
    // Anything else (Stripe did not answer, say): the try stays as it is and is run again. Not for ever.
    console.error(`[uncollected] the try ${tried.id} for host ${tried.hostId} could not be run; it will be run again`, error);
    if ((at ?? new Date()).getTime() - tried.claimedAt.getTime() > GIVE_UP_AFTER_MS) await endWithNothing(tried.id, `It could not be run for a day: ${errorSummary(error)}`);
    return;
  }
  // The collection is there. Its try was marked in the step that accepted it; a collection that was accepted
  // without that step's question (only the check scripts do that) is marked here.
  await endWithNothing(tried.id, "");
}

/**
 * The daily round: every host who deleted her account and has a share whose date has come gets a try, and it is
 * run. Nobody else: a host with an open account is never looked at here. One host's failure never stops the others.
 */
export async function collectUncollected(at?: Date, only?: OnlyHosts): Promise<void> {
  const withShares = (await hostsWithDatedShares(at ?? new Date())).filter((id) => !only || only.hostIds.includes(id));
  if (withShares.length === 0) return;
  const deleted = await db.select({ id: schema.user.id }).from(schema.user).where(and(inArray(schema.user.id, withShares), isNotNull(schema.user.deletedByOwnerAt)));
  for (const { id: hostId } of deleted) {
    try {
      const tried = await claimTry(hostId, at);
      if (tried) await runTry(tried, at);
    } catch (error) {
      console.error(`[uncollected] could not look at host ${hostId}; the next round looks again`, error);
    }
  }
}

/**
 * About once a minute: a try that was written down and never got its outcome is run again (the helper stopped in
 * the middle, or Stripe did not answer). This asks Stripe, and can take long when Stripe is slow.
 */
export async function rerunUnfinishedTries(at?: Date, only?: OnlyHosts): Promise<void> {
  const now = at ?? new Date();
  if (only && only.hostIds.length === 0) return;
  const unfinished = await db
    .select()
    .from(schema.uncollectedTries)
    .where(and(isNull(schema.uncollectedTries.outcome), lte(schema.uncollectedTries.claimedAt, new Date(now.getTime() - RUN_AGAIN_AFTER_MS)), only ? inArray(schema.uncollectedTries.hostId, only.hostIds) : undefined))
    .orderBy(asc(schema.uncollectedTries.claimedAt));
  for (const tried of unfinished) await runTry(tried, at).catch((error) => console.error(`[uncollected] running the try ${tried.id} again failed; will retry`, error));
}

/**
 * About once a minute, in a round of its own: a host whose collection's transfers are all answered is told what
 * was sent. This asks only the database, so it never waits behind the tries that are run again.
 */
export async function tellOfCollections(at?: Date, only?: OnlyHosts): Promise<void> {
  const now = at ?? new Date();
  if (only && only.hostIds.length === 0) return;
  const untold = await db
    .select()
    .from(schema.uncollectedTries)
    .where(and(eq(schema.uncollectedTries.outcome, "collected"), isNull(schema.uncollectedTries.toldAt), only ? inArray(schema.uncollectedTries.hostId, only.hostIds) : undefined))
    .orderBy(asc(schema.uncollectedTries.claimedAt));
  for (const tried of untold) await tellOfTry(tried.id, now).catch((error) => console.error(`[uncollected] telling the host of the try ${tried.id} failed; will retry`, error));
}

/** Both of the above, one after the other: for the check scripts, and for a single pass of the helper. */
export async function followUpUncollected(at?: Date, only?: OnlyHosts): Promise<void> {
  await rerunUnfinishedTries(at, only);
  await tellOfCollections(at, only);
}

/**
 * Tells the host what her collection really did, once: when every share of it has its answer, or, from 26 hours
 * after the collection was accepted, with what is known by then (what has no answer is named as such, a charge
 * too). Gives back whether she was told now.
 *
 * A host who deleted her account is told by email only, straight to her address (the usual wrapper writes a message
 * for a page she can no longer open): no entry under "Messages", no link into the app, nothing to a phone. A host
 * with an open account can only be told here of a collection the helper started before 30 November 2026.
 */
export async function tellOfTry(tryId: string, now: Date = new Date()): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
    if (!tried || tried.outcome !== "collected" || tried.toldAt) return false;
    const [collection] = await tx.select().from(schema.collections).where(eq(schema.collections.id, tried.id));
    // Cannot happen while the record is sound: "collected" is only written once the collection is there.
    if (!collection) throw new Error(`The try ${tried.id} says "collected" and has no collection.`);
    const view = await viewOfCollection(collection, tx);
    // A share that only carries the charge has no cents "being checked", and is unanswered all the same.
    if (view.unanswered > 0 && now.getTime() - collection.acceptedAt.getTime() < TELL_ANYWAY_AFTER_MS) return false;
    const [host] = await tx.select({ id: schema.user.id, email: schema.user.email, deletedAt: schema.user.deletedByOwnerAt, removedAt: schema.user.wipeFinishedAt }).from(schema.user).where(eq(schema.user.id, tried.hostId));
    const [profile] = await tx.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, tried.hostId));
    const money = (cents: number) => (cents > 0 ? formatMoney(cents) : null);
    const told = uncollectedWords({
      sent: money(view.sentCents),
      charge: money(view.feeCents),
      notSent: money(view.refusedCents),
      checking: money(view.checkingCents),
      checkingCharge: money(view.checkingFeeCents),
      abroad: Boolean(profile) && profile.country !== HOME_COUNTRY,
      deleted: host.deletedAt !== null,
    });
    const key = `uncollected:${tried.id}:host:${host.id}`;
    if (host.deletedAt) {
      // Once her details are removed (part 19c, src/lib/profiles/wiping.ts) the address on her row is a made-up one
      // that no email can reach: from then on nothing is written here, and the try is still marked as told.
      if (!host.removedAt) await queueEmail(tx, { to: host.email, key, subject: told.subject, text: `${told.text}\n\n—\nConnect · questions: ${SUPPORT_EMAIL}` });
    } else {
      const written = await tell(tx, { to: host, key, subject: told.subject, text: told.text, path: "/host" });
      // Her phones too, unless the collection held nothing the apps may point to (plan 45, part 12, decision 2a).
      if (written && (await mayWriteAboutCollection(tx, collection.id))) await queueConnectWrote(tx, { to: host.id, key, cause: "collection", aboutId: collection.id });
    }
    await tx.update(schema.uncollectedTries).set({ toldAt: now }).where(eq(schema.uncollectedTries.id, tried.id));
    return true;
  });
}
