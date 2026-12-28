/**
 * The earnings the helper sends to a host without being asked. Three kinds of host, and nobody else:
 *
 *   - A host who deleted her own account (plans/45-phone-apps/19b-settling-money.md): she can no
 *     longer sign in, and nobody at Connect should have to press for her.
 *   - A host with an open account who has given no sign of life for 90 days
 *     (plans/79-silent-host-is-sent-her-earnings.md; the number is the founder's). Her silence is
 *     counted from the one date src/lib/profiles/last-active.ts keeps. While she uses her account,
 *     her earnings wait until she collects them (plans/59-earnings-wait-for-the-host.md). Left out:
 *     a host who owes Connect money. Only the shares Connect holds for her are sent this way: what
 *     is in an own Stripe account of hers (plans/78) is not at Connect.
 *   - A host with money in an own Stripe account (her customers are, or were, charged in her own
 *     name: plans/78, piece 2e), silent or not, once a share of hers has waited 75 days there:
 *     Stripe does not let money wait there for more than 90 days. What is ready in that account is
 *     paid from it to her bank.
 *
 * A host who moved between the 33 countries and the six has money in two places for a while
 * (plan 83, part 3, piece 3b). Each send takes one place, like every collection: the 75-day send
 * takes an account that holds such a share, the send to a silent host takes what Connect holds.
 *
 * An account the founder closed is never touched here: the founder's final collection exists for it.
 *
 * The helper does it, in a loop of its own. For each such host it first writes its try down, under
 * the host's lock. Then it runs the whole of what a host's own button runs (collectEarnings: ask
 * Stripe whether the payout account is ready, accept under her lock, send), under the try's own id.
 * So everything that holds a share back holds it back here too, two helpers at once make one try,
 * and a try that is run again is the same collection. A silent host and a host who deleted her
 * account pay the usual collection charge, as for a host's own press (the founder's decisions of
 * 4 December 2026: the charge covers what Stripe takes for the payout, and Connect does not carry
 * it). For a silent host 25 cents or less is not sent, and no try is written for it. For a deleted
 * account 25 cents or less is sent whole: nothing would ever join it, and the account's wipe waits
 * for every cent. Money that waited 75 days in a host's own Stripe account is sent with the usual
 * charge too (plans/78, piece 2e; the founder's decision of 4 December 2026, until then it was free).
 *
 * What decides is asked last, inside the step that accepts the collection, with her row, her
 * account and every share locked: the try is still open, she is still the same one of the three kinds (a host
 * who signed in that morning is no longer silent), and no collection of hers is without its
 * answer. The try gets its outcome "collected" in that same step, so a collection and its try can
 * never say different things.
 *
 * A try that makes no collection (the account is not ready, nothing can be collected) is written
 * down with the reason. The next try is a day later for a host who deleted her account, and 30
 * days later for a silent host.
 *
 * She is told once every transfer has its answer, or, from 26 hours after the collection was
 * accepted, with what is known by then. A host who deleted her account by email only; a silent
 * host by a message, an email and her phone, as for any message from Connect.
 *
 * A silent host whose payout account is not ready is told so once for each silence, by message and
 * email (decision 11). After that the helper tries again every 30 days without writing again.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UncollectedTry } from "@/db/schema";
import { errorSummary, queueEmail } from "@/lib/email";
import { RESERVED } from "@/lib/disputes/takeback-rules";
import { tell } from "@/lib/messages/messages";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { formatMoney } from "./access";
import {
  accountOfCollection,
  collectEarnings,
  disputeMessageWaiting,
  hasShareAtConnect,
  hostsWithDatedShares,
  hostsWithOwnAccountSharesFrom,
  lastAcceptedAt,
  lastCollectionThrough,
  oldestDatedShare,
  oldestOwnAccountShare,
  unansweredCollectionsOf,
  unsentEarnings,
  viewOfCollection,
  wouldCollect,
} from "./collect";
import { SEND_AFTER_DAYS, silentLongEnough } from "./earnings-reminder-rules";
import { COLLECT_REFUSALS } from "./earnings-words";
import { isRefusal } from "@/lib/home/refusal";
import { mayWriteAboutCollection, queueConnectWrote } from "@/lib/notifications/phone-notices";
import { getHostSettings } from "./hosts";
import { MoneyError, type Tx } from "./operations";
import { OWN_ACCOUNT_SEND_AFTER_DAYS, payWayOf, waitedLongEnough } from "./pay-way";
import { connectWayAccountOf, countryOfAccount } from "./place";
import { canCollectAgainAt } from "./rules";
import { emailOnlyText } from "./payout-email-in";
import { payoutEmailSaid } from "./payout-email-said";
import { couldNotSendWords, uncollectedWords } from "./uncollected-words";
import { receiverLanguages } from "@/lib/receiver-language";
import { APP_NAME } from "@/lib/home/app-name";

const DAY_MS = 24 * 3_600_000;
/** After a try, the next try of the same host is no sooner than this. */
export const TRY_AGAIN_AFTER_MS = DAY_MS;
/** For a host with an open account who is silent: a try once a month (plans/79, decision 11). */
export const SILENT_TRY_AGAIN_AFTER_MS = 30 * DAY_MS;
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
const NOT_SILENT = `She is not one of the hosts ${APP_NAME} sends earnings to by itself (any more): her earnings wait until she collects them.`;

type Reader = Pick<Tx, "select">;
/** Only the check scripts pass this: only these hosts are looked at. */
export type OnlyHosts = { hostIds: string[] };

/**
 * Whether a collection of hers without its answer stops a new one. Every such collection does, however old: a
 * deletion's collection must never send on top of a transfer nobody has the answer for. That includes a share that
 * only carries the collection charge of a collection made before she deleted.
 */
const unansweredStops = async (reader: Reader, hostId: string): Promise<boolean> => (await unansweredCollectionsOf(reader, hostId)).length > 0;

/**
 * Why the helper sends a host her earnings: she deleted her account, she has been silent for 90 days, or (a host
 * paid in her own name) a share has waited 75 days in her own Stripe account.
 */
export type Why = "deleted" | "silent" | "waited";

/** When the next try of a host may be written down, given her latest one: a day later, or 30 days later for a silent host. */
export function nextTryAt(lastClaimedAt: Date | null, why: Why = "deleted"): Date | null {
  return lastClaimedAt ? new Date(lastClaimedAt.getTime() + (why === "silent" ? SILENT_TRY_AGAIN_AFTER_MS : TRY_AGAIN_AFTER_MS)) : null;
}

/**
 * Whether the helper may send this host her earnings at this moment, and why. Null: it may not, and her earnings
 * wait for her own press (or, for an account the founder closed, for the founder's).
 */
export async function whySend(reader: Reader, hostId: string, now: Date): Promise<Why | null> {
  const [person] = await reader.select({ deletedAt: schema.user.deletedByOwnerAt, closedAt: schema.user.closedAt, lastActiveAt: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, hostId));
  if (!person) return null;
  // (The mark "deleted by its owner" never comes off.)
  if (person.deletedAt) return "deleted";
  if (person.closedAt) return null;
  const [profile] = await reader.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  if (!profile) return null;
  // Money in an own Stripe account of hers (her customers' cards are, or were before she moved, charged in her own
  // name: plans/78) is not here, and Stripe lets it wait there no more than 90 days. Silent or not, and wherever
  // she is today: once a share has waited 75 days, it is sent.
  if (waitedLongEnough(await oldestOwnAccountShare(reader, hostId), now)) return "waited";
  // Her silence is about the money Connect holds for her. A host in one of the six countries has none, unless she
  // moved there from one of the 33 and has not collected everything from before (plan 83, part 3, piece 3b).
  if (payWayOf(profile.country) === "host" && !(await hasShareAtConnect(reader, hostId))) return null;
  if (!silentLongEnough(person.lastActiveAt, now)) return null;
  // The send waits while she owes Connect money that is not yet taken, called off or settled (plans/79, the cases).
  const [owed] = await reader.select({ id: schema.hostDebts.id }).from(schema.hostDebts).where(and(eq(schema.hostDebts.hostId, hostId), inArray(schema.hostDebts.status, [...RESERVED, "taking"]))).limit(1);
  return owed ? null : "silent";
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
 * What decides, asked inside the step that accepts the collection: the try is still open, she is still a host the
 * helper sends to (a silent host who has signed in since is not: her row is held by this step, so her date cannot
 * move under it), and no collection of hers is without its answer. Then the try is marked "collected" in that same
 * step. Gives back words of refusal, or null.
 */
async function mayCollect(tx: Tx, tryId: string, hostId: string, why: Why, now: Date): Promise<string | null> {
  const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
  if (!tried || tried.hostId !== hostId || tried.outcome !== null) return TRY_OVER;
  // Still the same kind as when the try was run: the kind decides whether the collection charge is taken, and the
  // next try sends by her new kind's rules.
  if ((await whySend(tx, hostId, now)) !== why) return NOT_SILENT;
  // A press of hers from before she deleted may have gone through at Stripe with its answer lost: no second
  // collection on top of one that is not answered.
  if (await unansweredStops(tx, hostId)) return NOT_ANSWERED;
  await tx.update(schema.uncollectedTries).set({ outcome: "collected", reason: null, endedAt: now }).where(eq(schema.uncollectedTries.id, tryId));
  return null;
}

/**
 * Writes a try down for this host, with her row locked, if one is due: she deleted her account or has been silent
 * for 90 days, a share's date has come, no collection of hers is without its answer, her 24 hours are over, her last
 * try is old enough (a day; 30 days for a silent host) and none is still running. Gives back the try, or null.
 */
export async function claimTry(hostId: string, at?: Date): Promise<UncollectedTry | null> {
  // Her settings row is the lock every collection of hers takes. It is made on first use.
  await getHostSettings(hostId);
  const now = at ?? new Date();
  // A first look at what is ready, before her lock is taken. (Only a first look: the collection judges every
  // share again when it is accepted.)
  // (Asked only for a silent host, and her send takes only what Connect holds for her.)
  const worthATry = wouldCollect((await unsentEarnings(now, hostId)).filter((earning) => earning.heldBack === null && earning.payment.sellerCountry === null)) !== null;
  return db.transaction(async (tx) => {
    await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)).for("update");
    // Only for an account its owner deleted, and for a host who has been silent for 90 days. Any other open
    // account's earnings wait for her own press, and an account the founder closed is the founder's to collect for.
    const why = await whySend(tx, hostId, now);
    if (!why) return null;
    // While a bank's message about a dispute waits to be handled, every collection is refused. For a silent host
    // that refusal would cost her 30 days, so no try is written and the next round looks again.
    if (why === "silent" && (await disputeMessageWaiting(tx))) return null;
    // The same when what is ready now is not more than the collection charge: a try would end with nothing and
    // cost her 30 days, although a share whose date comes tomorrow could go with it then.
    if (why === "silent" && !worthATry) return null;
    const since = await uncollectedSince(tx, hostId, now);
    if (!since) return null;
    // A collection without its answer: no try is written, and the next round looks again (by then the money
    // helper has usually found the answer).
    if (await unansweredStops(tx, hostId)) return null;
    // Within her 24 hours a collection would be refused. No try is written: the next round looks again.
    const again = canCollectAgainAt(await lastAcceptedAt(tx, hostId));
    if (again && now < again) return null;
    const [last] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.hostId, hostId)).orderBy(desc(schema.uncollectedTries.claimedAt)).limit(1);
    if (last && (last.outcome === null || now < nextTryAt(last.claimedAt, why)!)) return null;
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
 * Runs a try: the same collection a host's own button makes, under the try's id, and only if `mayCollect` says so
 * at the last moment. With the usual collection charge, also for money that waited 75 days in a host's own Stripe
 * account (the founder's decision of 4 December 2026).
 */
export async function runTry(tried: Pick<UncollectedTry, "id" | "hostId" | "claimedAt">, at?: Date): Promise<void> {
  // She is no longer a host the helper sends to (a silent host signed in between the try and its run, say):
  // nothing is started. (If this try's collection was accepted before that, the try says "collected", and she is told.)
  const why = await whySend(db, tried.hostId, at ?? new Date());
  if (!why) return endWithNothing(tried.id, NOT_SILENT);
  try {
    await collectEarnings({
      collectionId: tried.id,
      hostId: tried.hostId,
      startedBy: null,
      now: at,
      onlyWithWaited: why === "waited",
      onlyConnectHeld: why === "silent",
      onlyIf: (tx, now) => mayCollect(tx, tried.id, tried.hostId, why, now),
    });
  } catch (error) {
    // A refusal before anything was accepted: nothing was sent. (If this try's collection is there all the same,
    // another runner made it, and the try says so.)
    if (error instanceof MoneyError) {
      // A silent host whose payout account is not ready is told so, once for each silence (plans/79, decision 11).
      // Before the try is ended: if the helper stops in between, the try is run again and she is still told.
      if (why === "silent" && isRefusal(error, COLLECT_REFUSALS.payout)) {
        await tellCouldNotSend(tried.id, tried.hostId, at ?? new Date()).catch((failed) => console.error(`[uncollected] telling host ${tried.hostId} that her earnings could not be sent failed: ${errorSummary(failed)}`));
      }
      await endWithNothing(tried.id, error.message);
      return;
    }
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
 * A silent host's payout account was not ready: she is told once for each silence, with the amount and what the
 * app knows of the reason. The key carries the date her silence is counted from, so the tries that follow every
 * 30 days write nothing more, and a new silence after she came back is told again. Nothing is written when the try
 * has ended or made a collection after all (another runner's), when what is ready is not more than the collection
 * charge (a working payout account would not have helped), or when she has given a sign of life meanwhile.
 */
async function tellCouldNotSend(tryId: string, hostId: string, now: Date): Promise<void> {
  // (What Connect holds for her: only that was to be sent.)
  const ready = (await unsentEarnings(now, hostId)).filter((earning) => earning.heldBack === null && earning.payment.sellerCountry === null);
  if (!wouldCollect(ready)) return;
  const readyCents = ready.reduce((sum, earning) => sum + earning.shareCents, 0);
  await db.transaction(async (tx) => {
    const [tried] = await tx.select({ outcome: schema.uncollectedTries.outcome }).from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
    if (!tried || tried.outcome !== null) return;
    const [made] = await tx.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, tryId));
    if (made) return;
    const [host] = await tx.select({ id: schema.user.id, email: schema.user.email, lastActiveAt: schema.user.hostLastActiveAt, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, hostId));
    // (The key below must carry the date of THIS silence: a host who signed in a moment ago is not told.)
    if (!host?.lastActiveAt || !silentLongEnough(host.lastActiveAt, now)) return;
    // (The account that money would have gone to: the one linked to her, or, for a host who has moved to one of the six countries, the one she left.)
    const account = await connectWayAccountOf(tx, hostId);
    // Written in HER language (plans/171, piece 5h): the helper has no reader of its own.
    const language = await receiverLanguages(tx).of(host);
    const told = couldNotSendWords({ amount: formatMoney(readyCents), reason: account ? "not_ready" : "no_account" }, payoutEmailSaid(language));
    // (Written once for this key: a second writing is left out by `tell` itself.)
    await tell(tx, { to: host, key: `could-not-send:${hostId}:${host.lastActiveAt.getTime()}`, subject: told.subject, text: told.text, path: "/host", language });
  });
}

/**
 * The daily round: every host who deleted her account, every host with an open account who has been silent for
 * 90 days, and every host paid in her own name with a share that has waited 75 days in her own Stripe account,
 * gets a try if she has a share whose date has come, and it is run. Nobody else: any other host who uses her
 * account is never looked at here. One host's failure never stops the others.
 */
export async function collectUncollected(at?: Date, only?: OnlyHosts): Promise<void> {
  const now = at ?? new Date();
  const withShares = (await hostsWithDatedShares(now)).filter((id) => !only || only.hostIds.includes(id));
  if (withShares.length === 0) return;
  // (Whether she really is one of the three kinds is asked again under her lock, in claimTry.)
  const silentSince = new Date(now.getTime() - SEND_AFTER_DAYS * DAY_MS);
  const waited = (await hostsWithOwnAccountSharesFrom(new Date(now.getTime() - OWN_ACCOUNT_SEND_AFTER_DAYS * DAY_MS))).filter((id) => withShares.includes(id));
  const due = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(
      and(
        inArray(schema.user.id, withShares),
        or(isNotNull(schema.user.deletedByOwnerAt), and(isNull(schema.user.closedAt), or(lte(schema.user.hostLastActiveAt, silentSince), waited.length > 0 ? inArray(schema.user.id, waited) : undefined))),
      ),
    );
  for (const { id: hostId } of due) {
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
 * with an open account (one who was silent for 90 days, or whose money had waited 75 days in her own Stripe
 * account) is told by a message, an email and her phone.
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
    const [host] = await tx
      .select({ id: schema.user.id, email: schema.user.email, deletedAt: schema.user.deletedByOwnerAt, removedAt: schema.user.wipeFinishedAt, language: schema.user.language })
      .from(schema.user)
      .where(eq(schema.user.id, tried.hostId));
    // Written in HER language (plans/171, piece 5h): the helper has no reader of its own. A host who deleted her
    // account keeps her language until the removal of her details begins: its first step clears the language
    // (src/lib/profiles/wiping.ts), and from then on she is written to in English, like anyone with none kept.
    const language = await receiverLanguages(tx).of(host);
    const said = payoutEmailSaid(language);
    // Paid from her own Stripe account to her bank (plans/78): what was paid is said in her own money, and every
    // amount the books hold in US dollars is named as such ("US$18.72"), since her own money may be dollars too.
    // By the place this collection took, not by where she is today (plan 83, part 3, piece 3b).
    const ownAccount = view.ownAccount;
    const sentTo = await accountOfCollection(tx, collection.id);
    const country = sentTo ? await countryOfAccount(tx, tried.hostId, sentTo.accountId) : null;
    // (A collection of payments in her own money, plans/182, part 9: every amount is in that money, written as it is, "A$76.33".)
    const money = (cents: number) => (cents > 0 ? (view.currency === "usd" ? `${ownAccount ? "US" : ""}${formatMoney(cents)}` : formatMoney(cents, view.currency)) : null);
    const told = uncollectedWords(
      {
        sent: view.paidOwn ?? money(view.sentCents),
        charge: money(view.feeCents),
        notSent: money(view.refusedCents),
        checking: money(view.checkingCents),
        checkingCharge: money(view.checkingFeeCents),
        abroad: country !== null && country !== HOME_COUNTRY,
        deleted: host.deletedAt !== null,
        ownAccount,
      },
      said,
    );
    const key = `uncollected:${tried.id}:host:${host.id}`;
    if (host.deletedAt) {
      // Once her details are removed (part 19c, src/lib/profiles/wiping.ts) the address on her row is a made-up one
      // that no email can reach: from then on nothing is written here, and the try is still marked as told.
      if (!host.removedAt) await queueEmail(tx, { to: host.email, key, subject: told.subject, text: emailOnlyText(told.text, said) });
    } else {
      const written = await tell(tx, { to: host, key, subject: told.subject, text: told.text, path: "/host", language });
      // Her phones too, unless the collection held nothing the apps may point to (plan 45, part 12, decision 2a).
      if (written && (await mayWriteAboutCollection(tx, collection.id))) await queueConnectWrote(tx, { to: host.id, key, cause: "collection", aboutId: collection.id });
    }
    await tx.update(schema.uncollectedTries).set({ toldAt: now }).where(eq(schema.uncollectedTries.id, tried.id));
    return true;
  });
}
