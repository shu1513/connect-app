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
 * account pay the usual payout fee, as for a host's own press (the founder's decisions of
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
 *
 * And a fourth kind of send, for every host with an open account: the weekly payment
 * (plans/209-paid-automatically-every-week.md). It is at the end of this file, with its own rules. It is built
 * and not switched on: while no start day is set (weekly-moment.ts), nothing is sent.
 */
import { and, asc, desc, eq, exists, gt, gte, inArray, isNotNull, isNull, lte, ne, notExists, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UncollectedTry } from "@/db/schema";
import { errorSummary, queueEmail } from "@/lib/email";
import { tell } from "@/lib/messages/messages";
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { formatMoney } from "./access";
import {
  accountOfCollection,
  amountsFor,
  collectEarnings,
  disputeMessageWaiting,
  hasShareAtConnect,
  hostsWithDatedShares,
  hostsWithOwnAccountSharesFrom,
  lastCollectionThrough,
  oldestDatedShare,
  oldestOwnAccountShare,
  owesConnect,
  unansweredCollectionsOf,
  unsentEarnings,
  viewOfCollection,
  wouldCollect,
} from "./collect";
import { SEND_AFTER_DAYS, silentLongEnough } from "./earnings-reminder-rules";
import { COLLECT_REFUSALS } from "./earnings-words";
import { EARNINGS_REFUSALS } from "./collect-refusals";
import { isRefusal, isRefusalOf } from "@/lib/home/refusal";
import { mayWriteAboutCollection, queueConnectWrote } from "@/lib/notifications/phone-notices";
import { getHostSettings } from "./hosts";
import { MoneyError, type Tx } from "./operations";
import { OWN_ACCOUNT_SEND_AFTER_DAYS, payWayOf, waitedLongEnough } from "./pay-way";
import { connectWayAccountOf, countryOfAccount } from "./place";
import { emailOnlyText } from "./payout-email-in";
import { payoutEmailSaid } from "./payout-email-said";
import { couldNotSendWords, uncollectedWords, weeklyCouldNotSendWords } from "./uncollected-words";
import { AT_CONNECT, placesInOrder } from "./collect-place";
import { ownMoneyText } from "./own-money";
import { asPriceCurrency } from "./pricing";
import { openSetAsides, setAsideAnswerUnknown, setAsideIn } from "./set-aside";
import { latestWeeklyMoment, weekIsOver, WEEKLY_START_DAY } from "./weekly-moment";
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
 * only carries the payout fee of a collection made before she deleted.
 */
const unansweredStops = async (reader: Reader, hostId: string): Promise<boolean> => (await unansweredCollectionsOf(reader, hostId)).length > 0;

/**
 * Why the helper sends a host her earnings: she deleted her account, she has been silent for 90 days, or (a host
 * paid in her own name) a share has waited 75 days in her own Stripe account.
 */
export type Why = "deleted" | "silent" | "waited";
/** The same, with the weekly payment (plans/209): it is every open account's, and is not one of the three kinds `whySend` finds. */
type WhyOrWeekly = Why | "weekly";

/** When the next try of a host may be written down, given her latest one: a day later, or 30 days later for a silent host. */
export function nextTryAt(lastClaimedAt: Date | null, why: Why = "deleted"): Date | null {
  return lastClaimedAt ? new Date(lastClaimedAt.getTime() + (why === "silent" ? SILENT_TRY_AGAIN_AFTER_MS : TRY_AGAIN_AFTER_MS)) : null;
}

/**
 * Her latest try, for the time between two tries. A week of the weekly payment that was written down as empty
 * (plans/209) is a note, not a try: it must not make Tuesday's payment, or any other send, wait a day.
 */
async function lastTryOf(reader: Reader, hostId: string): Promise<UncollectedTry | undefined> {
  const [last] = await reader
    .select()
    .from(schema.uncollectedTries)
    .where(and(eq(schema.uncollectedTries.hostId, hostId), or(isNull(schema.uncollectedTries.weekEnded), ne(schema.uncollectedTries.weekEnded, "empty"))))
    .orderBy(desc(schema.uncollectedTries.claimedAt))
    .limit(1);
  return last;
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
  return (await owesConnect(reader, hostId)) ? null : "silent";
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
export async function mayCollect(tx: Tx, tryId: string, hostId: string, why: WhyOrWeekly, now: Date): Promise<string | null> {
  const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
  if (!tried || tried.hostId !== hostId || tried.outcome !== null) return TRY_OVER;
  if (why === "weekly") {
    // The weekly payment: her account is still open, the try's week is not over, and no weekly payment was made
    // for that Tuesday (or a later one) meanwhile.
    const host = await weeklyHost(tx, hostId);
    if (!host) return NOT_WEEKLY;
    if (!tried.weekOf || weekIsOver(tried.weekOf, host.timeZone, now)) return WEEK_OVER;
    if (await paidForWeek(tx, hostId, tried.weekOf)) return WEEK_PAID;
  } else if ((await whySend(tx, hostId, now)) !== why) {
    // Still the same kind as when the try was run: the kind decides whether the payout fee is taken, and the
    // next try sends by her new kind's rules.
    return NOT_SILENT;
  }
  // A press of hers from before she deleted may have gone through at Stripe with its answer lost: no second
  // collection on top of one that is not answered.
  if (await unansweredStops(tx, hostId)) return NOT_ANSWERED;
  // (A weekly payment writes nothing to her, plans/209, decision 4: its try is marked as told at once. It must be
  // marked: an account's deletion waits for every try that is not yet told, src/lib/profiles/wiping.ts.)
  await tx.update(schema.uncollectedTries).set({ outcome: "collected", reason: null, endedAt: now, ...(why === "weekly" ? { toldAt: now } : {}) }).where(eq(schema.uncollectedTries.id, tryId));
  return null;
}

/**
 * Writes a try down for this host, with her row locked, if one is due: she deleted her account or has been silent
 * for 90 days, a share's date has come, no collection of hers is without its answer, her last
 * try is old enough (a day; 30 days for a silent host) and none is still running. Gives back the try, or null.
 */
export async function claimTry(hostId: string, at?: Date): Promise<UncollectedTry | null> {
  // Her settings row is the lock every collection of hers takes. It is made on first use.
  await getHostSettings(hostId);
  const now = at ?? new Date();
  // A first look at what is ready, before her lock is taken. (Only a first look: the collection judges every
  // share again when it is accepted.)
  // (Asked only for a silent host, and her send takes only what Connect holds for her.)
  // (What is set aside for a refund she gave after she was paid is taken first, plans/210: a send that only pays
  // that down is worth a try too, so that a deleted account can be emptied.)
  const atConnect = (await unsentEarnings(now, hostId)).filter((earning) => earning.heldBack === null && earning.payment.sellerCountry === null);
  const setAside = atConnect.length === 0 ? 0 : setAsideIn(await openSetAsides(db, hostId), AT_CONNECT, atConnect[0].payment.currency);
  const worthATry = wouldCollect(atConnect, setAside) !== null || (atConnect.length > 0 && setAside >= atConnect.reduce((sum, earning) => sum + earning.shareCents, 0));
  return db.transaction(async (tx) => {
    await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)).for("update");
    // Only for an account its owner deleted, and for a host who has been silent for 90 days. Any other open
    // account's earnings wait for her own press, and an account the founder closed is the founder's to collect for.
    const why = await whySend(tx, hostId, now);
    if (!why) return null;
    // While a bank's message about a dispute waits to be handled, every collection is refused. For a silent host
    // that refusal would cost her 30 days, so no try is written and the next round looks again.
    if (why === "silent" && (await disputeMessageWaiting(tx))) return null;
    // The same when what is ready now is not more than the payout fee: a try would end with nothing and
    // cost her 30 days, although a share whose date comes tomorrow could go with it then.
    if (why === "silent" && !worthATry) return null;
    const since = await uncollectedSince(tx, hostId, now);
    if (!since) return null;
    // A collection without its answer: no try is written, and the next round looks again (by then the money
    // helper has usually found the answer).
    if (await unansweredStops(tx, hostId)) return null;
    const last = await lastTryOf(tx, hostId);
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
async function endWithNothing(tryId: string, reason: string, /** A weekly try (plans/209): with this refusal her week is over, and nothing more is tried for it. */ weekEmpty = false): Promise<void> {
  await db.transaction(async (tx) => {
    const [tried] = await tx.select().from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
    if (!tried || tried.outcome !== null) return;
    const [made] = await tx.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, tryId));
    const ended = new Date();
    await tx
      .update(schema.uncollectedTries)
      // (A weekly try that made its collection is told at once: it writes nothing to her.)
      .set(made ? { outcome: "collected", reason: null, endedAt: ended, ...(tried.weekOf ? { toldAt: ended } : {}) } : { outcome: "nothing", reason, endedAt: ended, ...(tried.weekOf && weekEmpty ? { weekEnded: "empty" as const } : {}) })
      .where(eq(schema.uncollectedTries.id, tryId));
  });
}

/**
 * Runs a try: the same collection a host's own button makes, under the try's id, and only if `mayCollect` says so
 * at the last moment. With the usual payout fee, also for money that waited 75 days in a host's own Stripe
 * account (the founder's decision of 4 December 2026).
 */
export async function runTry(tried: Pick<UncollectedTry, "id" | "hostId" | "claimedAt"> & { weekOf?: string | null }, at?: Date): Promise<void> {
  // (A try of the weekly payment has its own run, at the end of this file.)
  if (tried.weekOf) return runWeeklyTry({ ...tried, weekOf: tried.weekOf }, at);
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
  // (Less what is set aside for a refund she gave after she was paid, plans/210: that part is not waiting for her.)
  const setAside = ready.length === 0 ? 0 : setAsideIn(await openSetAsides(db, hostId), AT_CONNECT, ready[0].payment.currency);
  if (!wouldCollect(ready, setAside)) return;
  const allCents = ready.reduce((sum, earning) => sum + earning.shareCents, 0);
  const readyCents = allCents - Math.min(setAside, allCents);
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

// ---------------------------------------------------------------------------
// The weekly payment (plans/209-paid-automatically-every-week.md)
// ---------------------------------------------------------------------------
//
// Every host with an open account, paused or not, is paid what is ready every Tuesday at 4:00 AM on her own
// clock (weekly-moment.ts), with no payout fee. Hana in Los Angeles has $120.00 ready on Tuesday at 4:00 AM:
// $120.00 goes to her Stripe payout account, and she pressed nothing.
//
// The helper looks every ten minutes. For a host it starts a weekly payment only when something she can collect
// was ready by her latest Tuesday 4:00 AM and no weekly payment was made for that Tuesday yet:
//
//   - The FIRST look of a week decides whether the week has a payment at all. With nothing that could be
//     collected for that Tuesday (nothing ready, everything held, a small amount, she owes money), the week is
//     written down as empty and is over: a hold that ends on Wednesday starts no Wednesday payment.
//   - Otherwise a try is written, with the Tuesday's date as its week, and run: the collection her own press
//     would make at that moment (so it takes what is ready when it starts, also a share that became ready after
//     4:00 AM), with no payout fee.
//   - A payment that could not go (her payout account is not ready, a bank's dispute message waits, an earlier
//     collection has no answer, Stripe does not answer) is tried again once a day until it goes or her next
//     Tuesday comes. Any other refusal ends the week.
//   - A collection that was accepted and then refused whole by Stripe is not that week's payment: its try is
//     marked "refused" before the next look, and the week's payment can still be made.
//
// One weekly payment for one Tuesday: her lock, the one open try, the unique week in the database, and the last
// question inside the step that accepts the collection. Nothing is written to her when it goes (decision 4). When
// it cannot go because her payout account is not ready she gets one message, and no second one until a payment
// has gone through (decision 5).

const NOT_WEEKLY = "Her account is not open (any more): the weekly payment is for open accounts only.";
const WEEK_OVER = "Her next Tuesday has come: this week's try is ended without sending, and the new week has its own.";
const WEEK_PAID = "A weekly payment was already made for this Tuesday.";
/** Written on the try of a week that is over at its first look. */
export const WEEK_EMPTY = "Nothing of hers could be collected for this Tuesday. The week is over.";

/** The refusals after which the weekly payment is tried again the next day. Every other refusal ends the week. */
const AGAIN_TOMORROW: readonly string[] = [COLLECT_REFUSALS.payout, EARNINGS_REFUSALS.disputeWaiting, COLLECT_REFUSALS.earlierUnfinished, COLLECT_REFUSALS.notSettled, COLLECT_REFUSALS.notAvailable, EARNINGS_REFUSALS.notNow, NOT_ANSWERED];

/** A host the weekly payment is for: her account is open (not deleted by her, not closed by the founder). With her saved time zone. */
async function weeklyHost(reader: Reader, hostId: string): Promise<{ timeZone: string | null } | null> {
  const [person] = await reader.select({ deletedAt: schema.user.deletedByOwnerAt, closedAt: schema.user.closedAt, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, hostId));
  return person && !person.deletedAt && !person.closedAt ? { timeZone: person.timeZone } : null;
}

/** Whether a weekly payment was made for this Tuesday, or for a later one (she changed her time zone westwards after a send). One that Stripe refused whole is none. */
async function paidForWeek(reader: Reader, hostId: string, weekOf: string): Promise<boolean> {
  const [paid] = await reader
    .select({ id: schema.uncollectedTries.id })
    .from(schema.uncollectedTries)
    .where(and(eq(schema.uncollectedTries.hostId, hostId), gte(schema.uncollectedTries.weekOf, weekOf), eq(schema.uncollectedTries.outcome, "collected"), isNull(schema.uncollectedTries.weekEnded)))
    .limit(1);
  return Boolean(paid);
}

/**
 * A weekly collection that Stripe refused whole is not that week's payment: its try is marked "refused", which
 * frees the week. "Refused whole": every share of it has its answer, and none went through. A collection with a
 * share that has no answer yet, and one of which something went through, keep their week. A share that went
 * whole to a refund she gave (plans/210) sends nothing and is finished at once: it does not count as "went
 * through" beside a transfer Stripe refused, but a collection that was to send nothing at all keeps its week.
 */
/** How long a weekly try that could not be run (Stripe did not answer) is run again before it is ended until the next day. */
const WEEKLY_GIVE_UP_AFTER_MS = 60 * 60_000;

async function freeRefusedWeeks(tx: Tx, hostId: string): Promise<void> {
  const answered = (status: "started" | "succeeded" | "failed") =>
    tx
      .select({ one: schema.collectionItems.paymentId })
      .from(schema.collectionItems)
      .innerJoin(schema.moneyOperations, eq(schema.moneyOperations.id, schema.collectionItems.operationId))
      .where(and(eq(schema.collectionItems.collectionId, schema.uncollectedTries.id), eq(schema.moneyOperations.status, status), status === "started" ? undefined : gt(schema.collectionItems.amountCents, 0)));
  await tx
    .update(schema.uncollectedTries)
    .set({ weekEnded: "refused" })
    .where(and(eq(schema.uncollectedTries.hostId, hostId), isNotNull(schema.uncollectedTries.weekOf), eq(schema.uncollectedTries.outcome, "collected"), isNull(schema.uncollectedTries.weekEnded), notExists(answered("started")), notExists(answered("succeeded")), exists(answered("failed"))));
}

/**
 * Whether something of hers could be collected for her Tuesday, as it stands at this look: a place with shares
 * that were ready by that moment, are held back by nothing, and come to enough for a weekly payment
 * (`weeklyAmounts`). What Connect holds for her does not count while she owes Connect money.
 */
async function couldCollectFor(reader: Reader, hostId: string, momentAt: Date, now: Date): Promise<boolean> {
  // (Read with the step's own connection: it holds her row, and must not wait for a second connection.)
  const ready = (await unsentEarnings(now, hostId, { reader })).filter((earning) => earning.heldBack === null && earning.payment.transferDueAt !== null && earning.payment.transferDueAt.getTime() <= momentAt.getTime());
  const owes = await owesConnect(reader, hostId);
  // (What is set aside for a refund she gave after she was paid is taken first, and a week in which everything
  // ready goes to it has a payment too, one that sends nothing: plans/210, rule 5.)
  const open = await openSetAsides(reader, hostId);
  return placesInOrder(ready, (share) => share.place, (share) => share.payment.chargedAt)
    .filter((place) => !(owes && place.key === AT_CONNECT))
    .some((place) => amountsFor({ weekly: true, startedBy: null, hostId }, place.shares, false, now, setAsideIn(open, place.key, asPriceCurrency(place.shares[0].payment.currency))) !== null);
}

/**
 * Writes a weekly try down for this host, with her row locked, if one is due (see above). Gives back the try, or
 * null: no weekly payment is started at this look. `startDay`: only the check scripts pass it; while none is set,
 * nothing is ever written.
 */
export async function claimWeeklyTry(hostId: string, at?: Date, startDay: string | null = WEEKLY_START_DAY): Promise<UncollectedTry | null> {
  if (startDay === null) return null;
  // Her settings row is the lock every collection of hers takes. It is made on first use.
  await getHostSettings(hostId);
  const now = at ?? new Date();
  return db.transaction(async (tx) => {
    await tx.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)).for("update");
    const host = await weeklyHost(tx, hostId);
    if (!host) return null;
    const moment = latestWeeklyMoment(host.timeZone, now, startDay);
    if (!moment) return null;
    // A collection without its answer: nothing is started, and the next look comes in ten minutes. The same while
    // a refund she gave out of her earnings has no answer from Stripe (plans/210, rule 4).
    if ((await unansweredStops(tx, hostId)) || (await setAsideAnswerUnknown(tx, hostId))) return null;
    await freeRefusedWeeks(tx, hostId);
    if (await paidForWeek(tx, hostId, moment.weekOf)) return null;
    const ofWeek = await tx.select({ weekEnded: schema.uncollectedTries.weekEnded }).from(schema.uncollectedTries).where(and(eq(schema.uncollectedTries.hostId, hostId), eq(schema.uncollectedTries.weekOf, moment.weekOf)));
    if (ofWeek.some((one) => one.weekEnded === "empty")) return null;
    // One try of hers at a time, of any kind. And a day between two weekly tries. (Only weekly ones: a host whose
    // old share in an own account is stuck gets a try of the 75-day send every day, each ending with nothing, and
    // those must not keep her weekly payment away.)
    const last = await lastTryOf(tx, hostId);
    if (last && last.outcome === null) return null;
    const [lastWeekly] = await tx
      .select({ claimedAt: schema.uncollectedTries.claimedAt })
      .from(schema.uncollectedTries)
      .where(and(eq(schema.uncollectedTries.hostId, hostId), isNotNull(schema.uncollectedTries.weekOf), or(isNull(schema.uncollectedTries.weekEnded), ne(schema.uncollectedTries.weekEnded, "empty"))))
      .orderBy(desc(schema.uncollectedTries.claimedAt))
      .limit(1);
    if (lastWeekly && now < nextTryAt(lastWeekly.claimedAt)!) return null;
    // Nothing of hers had its date by her Tuesday (her first call became ready on Wednesday): there is nothing to
    // decide for this week, now or later in it, and nothing is written.
    if (!(await oldestDatedShare(tx, hostId, moment.at))) return null;
    const since = await uncollectedSince(tx, hostId, now);
    if (!since) return null;
    // The first look of her week decides whether it has a payment at all. (A week whose only try was refused whole
    // by Stripe is looked at afresh: the shares it took are ready again.)
    const first = !ofWeek.some((one) => one.weekEnded === null);
    if (first && !(await couldCollectFor(tx, hostId, moment.at, now))) {
      await tx.insert(schema.uncollectedTries).values({ hostId, claimedAt: now, uncollectedSince: since, weekOf: moment.weekOf, outcome: "nothing", reason: WEEK_EMPTY, endedAt: now, weekEnded: "empty" });
      return null;
    }
    const [made] = await tx.insert(schema.uncollectedTries).values({ hostId, claimedAt: now, uncollectedSince: since, weekOf: moment.weekOf }).returning();
    return made;
  });
}

/**
 * Runs a weekly try: the collection her own press would make at this moment, under the try's id, with no payout
 * fee, and only if `mayCollect` says so at the last moment.
 */
async function runWeeklyTry(tried: Pick<UncollectedTry, "id" | "hostId" | "claimedAt"> & { weekOf: string }, at?: Date): Promise<void> {
  const now = at ?? new Date();
  const host = await weeklyHost(db, tried.hostId);
  // Her account was deleted or closed meanwhile: those have their own sends. And a try that was written down and
  // not run before her next Tuesday is ended without sending. (If this try's collection was accepted before
  // that, the try says "collected".)
  if (!host) return endWithNothing(tried.id, NOT_WEEKLY, true);
  if (weekIsOver(tried.weekOf, host.timeZone, now)) return endWithNothing(tried.id, WEEK_OVER, true);
  try {
    await collectEarnings({ collectionId: tried.id, hostId: tried.hostId, startedBy: null, now: at, weekly: true, onlyIf: (tx, when) => mayCollect(tx, tried.id, tried.hostId, "weekly", when) });
  } catch (error) {
    if (error instanceof MoneyError) {
      // Her payout account is not ready: she is told once, and not again until a payment has gone through
      // (decision 5). Before the try is ended: if the helper stops in between, the try is run again and she is still told.
      if (isRefusal(error, COLLECT_REFUSALS.payout)) {
        await tellWeeklyCouldNotSend(tried.id, tried.hostId, now).catch((failed) => console.error(`[weekly payment] telling host ${tried.hostId} that her weekly payment could not be sent failed: ${errorSummary(failed)}`));
      }
      // Tried again tomorrow, or the week is over (a refusal that no day of waiting changes: nothing is ready, or too
      // little). Not over while a collection of hers has no answer yet, or when another collection of hers was
      // accepted around this try (from an hour before it was written): her own press may have taken every share a
      // moment ago, and if Stripe refuses it, now or a moment before this line, they are ready again.
      const [beside] = await db
        .select({ id: schema.collections.id })
        .from(schema.collections)
        .where(and(eq(schema.collections.hostId, tried.hostId), ne(schema.collections.id, tried.id), gte(schema.collections.acceptedAt, new Date(tried.claimedAt.getTime() - WEEKLY_GIVE_UP_AFTER_MS))))
        .limit(1);
      const again = isRefusalOf(error, AGAIN_TOMORROW) || beside !== undefined || (await unansweredStops(db, tried.hostId));
      await endWithNothing(tried.id, error.message, !again);
      return;
    }
    // Anything else (Stripe did not answer, say): the try stays as it is and is run again, about once a minute, for
    // an hour. Then it is ended, and the next day's look writes a new one ("tried again once a day").
    console.error(`[weekly payment] the try ${tried.id} for host ${tried.hostId} could not be run; it will be run again`, error);
    if (now.getTime() - tried.claimedAt.getTime() > WEEKLY_GIVE_UP_AFTER_MS) await endWithNothing(tried.id, `It could not be run for an hour: ${errorSummary(error)}`);
    return;
  }
  // The collection is there. Its try was marked in the step that accepted it; a collection that was accepted
  // without that step's question (only the check scripts do that) is marked here.
  await endWithNothing(tried.id, "");
}

/**
 * Her weekly payment could not be sent because her payout account is not ready: she is told once, by a message
 * (with its email), with the amount. The key carries her last collection that went through, so the tries that
 * follow once a day write nothing more, and after a payment has gone through a new failure is told again. Also for
 * a host who is paid from her own Stripe account: the amount is the one of the place that was to be paid, in its
 * own money. Nothing is written when the try has ended or made a collection after all (another runner's), or when
 * nothing would have been sent with a working payout account either.
 */
async function tellWeeklyCouldNotSend(tryId: string, hostId: string, now: Date): Promise<void> {
  const ready = (await unsentEarnings(now, hostId)).filter((earning) => earning.heldBack === null);
  const owes = await owesConnect(db, hostId);
  const open = await openSetAsides(db, hostId);
  // The place the payment would have taken: the first, oldest money first, that holds enough for a weekly payment.
  const place = placesInOrder(ready, (share) => share.place, (share) => share.payment.chargedAt)
    .filter((one) => !(owes && one.key === AT_CONNECT))
    .map((one) => ({ one, amounts: amountsFor({ weekly: true, startedBy: null, hostId }, one.shares, false, now, setAsideIn(open, one.key, asPriceCurrency(one.shares[0].payment.currency))) }))
    .find(({ amounts }) => amounts !== null);
  if (!place) return;
  // What would have gone to her bank. Money Creator Blvd holds: what is ready, less what goes to a refund she gave
  // after she was paid (plans/210), in the money of the books. A week in which everything goes to such a refund
  // sends nothing, so there is nothing to tell.
  const sendCents = place.amounts!.reduce((sum, amount) => sum + amount.amountCents, 0);
  if (sendCents === 0) return;
  // Money in an own Stripe account of hers: what is there, in that account's money, whole (the weekly payment takes
  // no fee out of it, and nothing is ever set aside there). A call priced in US dollars with a host in Australia is
  // A$15.00 there, not $10.00.
  const inOwnAccount = place.one.key === AT_CONNECT ? [] : place.one.shares.filter((share) => share.own !== null);
  const amount =
    inOwnAccount.length > 0
      ? ownMoneyText({ amount: inOwnAccount.reduce((sum, share) => sum + share.own!.amount, 0), currency: inOwnAccount[0].own!.currency })
      : formatMoney(sendCents, asPriceCurrency(place.one.shares[0].payment.currency));
  await db.transaction(async (tx) => {
    const [tried] = await tx.select({ outcome: schema.uncollectedTries.outcome }).from(schema.uncollectedTries).where(eq(schema.uncollectedTries.id, tryId)).for("update");
    if (!tried || tried.outcome !== null) return;
    const [made] = await tx.select({ id: schema.collections.id }).from(schema.collections).where(eq(schema.collections.id, tryId));
    if (made) return;
    const [host] = await tx.select({ id: schema.user.id, email: schema.user.email, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, hostId));
    if (!host || !(await weeklyHost(tx, hostId))) return;
    const through = await lastCollectionThrough(tx, hostId);
    // Written in HER language (plans/171, piece 5h): the helper has no reader of its own.
    const language = await receiverLanguages(tx).of(host);
    const told = weeklyCouldNotSendWords({ amount }, payoutEmailSaid(language));
    // (Written once for this key: a second writing is left out by `tell` itself.)
    await tell(tx, { to: host, key: `weekly-could-not-send:${hostId}:${through?.getTime() ?? "none"}`, subject: told.subject, text: told.text, path: "/host", language });
  });
}

/**
 * The look every ten minutes: every host with an open account who has a share whose date has come gets a weekly
 * try if one is due, and it is run. One host's failure never stops the others. While no start day is set,
 * nothing is looked at.
 */
export async function collectWeekly(at?: Date, only?: OnlyHosts, startDay: string | null = WEEKLY_START_DAY): Promise<void> {
  if (startDay === null) return;
  const now = at ?? new Date();
  const withShares = (await hostsWithDatedShares(now)).filter((id) => !only || only.hostIds.includes(id));
  if (withShares.length === 0) return;
  // (Whether her account really is open, and everything else, is asked again under her lock, in claimWeeklyTry.)
  const open = await db.select({ id: schema.user.id }).from(schema.user).where(and(inArray(schema.user.id, withShares), isNull(schema.user.deletedByOwnerAt), isNull(schema.user.closedAt)));
  for (const { id: hostId } of open) {
    try {
      const tried = await claimWeeklyTry(hostId, at, startDay);
      if (tried) await runTry(tried, at);
    } catch (error) {
      console.error(`[weekly payment] could not look at host ${hostId}; the next look comes in ten minutes`, error);
    }
  }
}
