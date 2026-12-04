/**
 * A host who has customers and money moves to another country (plans/83-a-host-changes-her-country.md, part 2).
 * Tom is a host in London with calls booked, members and earnings. In March he moves to Berlin.
 *
 * Stripe never changes the country of a payout account, so Tom needs a second one, for Germany. The whole move is:
 * from one moment on his earnings go to the new account, and the old one stays open for what was sent to it.
 *
 * 1. He starts the move (`startMove`). A row is written, an account for Germany is opened at Stripe, and he fills
 *    in Stripe's form. Stripe's check of his address, ID and bank there is the proof that he lives there.
 * 2. Until Stripe says the new account is ready, nothing about him changes: his page says United Kingdom, he can
 *    be booked, and "Collect earnings" pays the account he has. He can cancel; the new account, never used, is
 *    then closed.
 * 3. When Stripe says it is ready, the app switches in ONE step (`finishMove`): the country on his profile, the
 *    payout account his earnings go to, and a row in `host_country_changes` that keeps the old account's ID. So
 *    the rule "the profile's country is the account's country" (payments/hosts.ts) holds at every moment, and he
 *    is never "not ready to be paid" in between.
 *
 * The old account is never closed by the app: a transfer can only be taken back out of the account it went to
 * (disputes/takeback.ts), and its bank still receives what was on its way.
 *
 * Only between countries whose hosts are paid Connect's way (pay-way.ts). A move into or out of one of the six
 * countries where the customer's card is charged in the host's name is part 3 of the plan; it is refused here.
 *
 * A host for whom nothing has happened with money does not come here: she changes her country at once
 * (country-change.ts). `changeCountryFor` chooses between the two.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import { outcomeOf } from "@/lib/disputes/status";
import { RESERVED } from "@/lib/disputes/takeback-rules";
import { tell } from "@/lib/messages/messages";
import { accountReadyIn, openAccountIn, payoutSetupLink } from "@/lib/payments/hosts";
import type { HostUser } from "@/lib/payments/host-account";
import { payWayOf } from "@/lib/payments/pay-way";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { stripe, stripeConfigured } from "@/lib/payments/stripe";
import { HOST_COUNTRIES, hostCountryName, isHostCountry } from "./countries";
import { changeOwnCountry, nothingWithMoney } from "./country-change";
import { ACCOUNT_WORDS, COUNTRY_WORDS, MOVE_WORDS, moveAlready, moveSwitched } from "./hosting-words";
import { openPersonIn, ProfileError } from "./profiles";

type Reader = Pick<typeof db, "select">;
type Move = typeof schema.hostMoves.$inferSelect;

const moves = schema.hostMoves;
const shortError = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "unknown error");

/** The host's move that is under way, if there is one. */
export async function openMoveOf(userId: string, reader: Reader = db): Promise<Move | null> {
  const [move] = await reader.select().from(moves).where(and(eq(moves.userId, userId), isNull(moves.endedAt)));
  return move ?? null;
}

/**
 * Whether this host owes money back or has a customer's bank dispute that is not decided. Such a host cannot start
 * a move: what she owes is taken out of the account she has, and that is easier while her earnings still go there.
 */
export async function owesOrDisputed(hostId: string, reader: Reader = db): Promise<boolean> {
  const [debt] = await reader
    .select({ id: schema.hostDebts.id })
    .from(schema.hostDebts)
    .where(and(eq(schema.hostDebts.hostId, hostId), inArray(schema.hostDebts.status, [...RESERVED, "taking"])))
    .limit(1);
  if (debt) return true;
  const disputes = await reader.select({ status: schema.disputes.status }).from(schema.disputes).where(eq(schema.disputes.hostId, hostId));
  return disputes.some((dispute) => outcomeOf(dispute.status) === null);
}

/** The countries a host based in `country` can move to: every other country whose hosts are paid Connect's way. */
export const moveCountries = (country: string) => HOST_COUNTRIES.filter((one) => one.code !== country && payWayOf(one.code) === "connect");

/**
 * What the Hosting page shows a host about changing her country, beside "Based in": one of
 * - `at_once`: nothing has happened with money, or she has no payout account to leave: she changes it at once;
 * - `move`: she can start a move;
 * - `moving`: a move is under way (to which country);
 * - `refused`: she cannot start one now, with the sentence that says why;
 * - `none`: nothing is offered (a paused account).
 */
export type CountryWay =
  | { is: "at_once"; anyWay: boolean }
  | { is: "move" }
  | { is: "moving"; toCountry: string }
  | { is: "refused"; words: string }
  | { is: "none" };

export async function countryWayOf(host: { id: string; paused: boolean }, country: string, reader: Reader = db): Promise<CountryWay> {
  const open = await openMoveOf(host.id, reader);
  if (open) return { is: "moving", toCountry: open.toCountry };
  if (host.paused) return { is: "none" };
  // Nothing has happened with money: any country of the list, also one that is paid the other way (`anyWay`).
  if (await nothingWithMoney(host.id, reader)) return { is: "at_once", anyWay: true };
  // Something has happened with money. Between the 33 countries and the six of plans/78 the way of paying is
  // different, and what was written one way cannot be paid the other (`startMove`): a host in the six cannot
  // change for now, and a host in the 33 is offered the 33 only.
  if (payWayOf(country) !== "connect") return { is: "refused", words: MOVE_WORDS.notYet };
  // Someone has asked her for a call, but she never opened a payout account: there is none to leave (`startMove`).
  const [settings] = await reader.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, host.id));
  if (!settings?.accountId) return { is: "at_once", anyWay: false };
  if (await owesOrDisputed(host.id, reader)) return { is: "refused", words: MOVE_WORDS.owes };
  return { is: "move" };
}

/** What became of a press of "change my country": changed at once, or a move was started (or was under way already). */
export type CountryChange = { is: "changed"; country: string; hadAccount: boolean } | { is: "moving"; country: string };

/**
 * The one step behind the website's and the app's "change my country". A host for whom nothing has happened with
 * money is changed at once; every other host starts a move. A refusal is a ProfileError she can read.
 */
export async function changeCountryFor(userId: string, toCountry: string): Promise<CountryChange> {
  if (!isHostCountry(toCountry, await sixCountriesOpen())) throw new ProfileError(COUNTRY_WORDS.notInList);
  if (!(await openMoveOf(userId)) && (await nothingWithMoney(userId))) {
    const changed = await changeOwnCountry(userId, toCountry);
    return { is: "changed", ...changed };
  }
  return startMove(userId, toCountry);
}

/**
 * Starts a move, or changes the country at once for a host who has no payout account (she was never paid, so
 * there is no account to leave and nothing for Stripe to check yet; Stripe checks her when she sets payouts up).
 * Pressing again for the same country gives the move that is under way.
 */
export async function startMove(userId: string, toCountry: string): Promise<CountryChange> {
  if (!isHostCountry(toCountry, await sixCountriesOpen())) throw new ProfileError(COUNTRY_WORDS.notInList);
  return db.transaction(async (tx) => {
    // The order of locks everywhere: the person, then her profile, then her settings.
    await openPersonIn(tx, userId);
    const [profile] = await tx.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    if (!profile) throw new ProfileError(ACCOUNT_WORDS.needsProfile);
    const [settings] = await tx.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)).for("update");
    const open = await openMoveOf(userId, tx);
    if (open) {
      if (open.toCountry === toCountry) return { is: "moving", country: hostCountryName(toCountry) };
      throw new ProfileError(moveAlready(hostCountryName(open.toCountry)));
    }
    if (profile.country === toCountry) throw new ProfileError(COUNTRY_WORDS.same);
    // A host who comes here has had something with money (changeCountryFor). Between the 33 countries and the six
    // of plans/78 the way of paying is different, and what was written one way cannot be paid the other (a tip
    // taken Connect's way cannot be sent to an account in Australia). So this is asked first, also of a host who
    // has no payout account yet. (Part 3 of plans/83.)
    if (payWayOf(profile.country) !== "connect" || payWayOf(toCountry) !== "connect") throw new ProfileError(MOVE_WORDS.notYet);
    if (!settings?.accountId) {
      const now = new Date();
      await tx.update(schema.hostProfiles).set({ country: toCountry, usConfirmedAt: now, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
      await tx.insert(schema.hostCountryChanges).values({ userId, fromCountry: profile.country, toCountry, fromAccountId: null });
      return { is: "changed", country: hostCountryName(toCountry), hadAccount: false };
    }
    if (await owesOrDisputed(userId, tx)) throw new ProfileError(MOVE_WORDS.owes);
    await tx.insert(moves).values({ userId, fromCountry: profile.country, toCountry });
    return { is: "moving", country: hostCountryName(toCountry) };
  });
}

/**
 * The payout account of the move that is under way, opened at Stripe if it is not yet. The label is the move's
 * own, so however often this is asked, Stripe opens one account for one move. Throws a ProfileError when no move
 * is under way, and what `openAccountIn` throws.
 */
export async function moveAccount(user: HostUser): Promise<string> {
  const move = await openMoveOf(user.id);
  if (!move) throw new ProfileError(MOVE_WORDS.noMove);
  if (move.accountId) return move.accountId;
  // The ID is written on the move the moment Stripe gives it, also on a move that was cancelled meanwhile: so the
  // account can always be closed, whatever fails next. (An account Stripe then says is in another country stays on
  // the move and is never switched to: `accountReadyIn` asks for the country again.)
  const accountId = await openAccountIn(user, move.toCountry, `host-move:${move.id}`, (id) => db.update(moves).set({ accountId: id }).where(and(eq(moves.id, move.id), isNull(moves.accountId))));
  const [now] = await db.select({ endedAt: moves.endedAt }).from(moves).where(eq(moves.id, move.id));
  if (now && !now.endedAt) return accountId;
  // She cancelled while Stripe was being asked: the account, never used, is closed at once (or by the helper).
  await closeMoveAccount(move.id, accountId).catch((error) => console.error(`[profiles] the account of cancelled move ${move.id} could not be closed now; the helper tries again`, shortError(error)));
  throw new ProfileError(MOVE_WORDS.noMove);
}

/** Stripe's own form for the new account of the move that is under way. A link works once. */
export async function moveLink(user: HostUser, urls: { returnUrl: string; refreshUrl: string }): Promise<string> {
  return payoutSetupLink(await moveAccount(user), urls);
}

/**
 * For a page that is about to show where a host stands: a move whose account Stripe has finished checking is
 * switched first. Stripe is asked only while a move with an opened account is under way. A fault (Stripe cannot
 * be asked) is not hers: the page then shows the move as still under way.
 */
export async function settleMove(userId: string): Promise<MoveOutcome> {
  const open = await openMoveOf(userId);
  if (!open) return "none";
  if (!open.accountId || !stripeConfigured()) return "waiting";
  return finishMove(userId).catch((error) => {
    console.error(`[profiles] the move of ${userId} could not be looked at just now`, shortError(error));
    return "waiting" as const;
  });
}

/** What `finishMove` found. */
export type MoveOutcome = "switched" | "waiting" | "none";

/**
 * Asks Stripe whether the new account of the host's move is ready, and if it is, switches her in one step: the
 * country on her profile, the account her earnings go to, the end of the move, and the row that keeps her earlier
 * account. She is told in writing, once. "waiting" while Stripe is not done (or her account is paused: nothing is
 * switched for an account that cannot act); "none" when no move is under way. The move of a closed account is
 * ended: it is going nowhere, and the helper closes its unused account.
 */
export async function finishMove(userId: string): Promise<MoveOutcome> {
  const move = await openMoveOf(userId);
  if (!move) return "none";
  const [owner] = await db.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (!owner || owner.closedAt) {
    await db.update(moves).set({ outcome: "cancelled", endedAt: new Date() }).where(and(eq(moves.id, move.id), isNull(moves.endedAt)));
    return "none";
  }
  if (!move.accountId || !(await accountReadyIn(move.accountId, move.toCountry))) return "waiting";
  const accountId = move.accountId;
  return db.transaction(async (tx) => {
    const [person] = await tx.select({ id: schema.user.id, email: schema.user.email, closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    if (!person || person.closedAt || person.pausedAt) return "waiting";
    const [profile] = await tx.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    // (Her settings are held too: "Collect earnings" holds them while it decides where the money goes.)
    const [settings] = await tx.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)).for("update");
    const [still] = await tx.select().from(moves).where(and(eq(moves.id, move.id), isNull(moves.endedAt))).for("update");
    if (!still) return "none";
    const now = new Date();
    // A move away from a country she is no longer in cannot be finished: it is ended, and its account is closed.
    if (!profile || !settings || profile.country !== move.fromCountry) {
      await tx.update(moves).set({ outcome: "cancelled", endedAt: now }).where(eq(moves.id, move.id));
      return "none";
    }
    await tx.update(schema.hostProfiles).set({ country: move.toCountry, usConfirmedAt: now, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    await tx.update(schema.hostSettings).set({ stripeAccountId: accountId, payoutsReady: true, payoutsCheckedAt: now, updatedAt: now }).where(eq(schema.hostSettings.userId, userId));
    await tx.update(moves).set({ outcome: "switched", endedAt: now }).where(eq(moves.id, move.id));
    await tx.insert(schema.hostCountryChanges).values({ userId, fromCountry: move.fromCountry, toCountry: move.toCountry, fromAccountId: settings.accountId, fromAccountKept: settings.accountId !== null });
    const said = moveSwitched(hostCountryName(move.toCountry));
    await tell(tx, { to: person, key: `host-moved:${move.id}`, subject: MOVE_WORDS.switchedSubject, text: said, path: "/host" });
    return "switched";
  });
}

/**
 * The host gives her move up. Nothing about her changes; the new account, which was never her payout account, is
 * closed at Stripe (the helper tries again if Stripe cannot be reached). Also for a paused account: it only undoes.
 * Gives whether a move was cancelled.
 */
export async function cancelMove(userId: string): Promise<boolean> {
  const cancelled = await db.transaction(async (tx) => {
    await openPersonIn(tx, userId, { alsoPaused: true });
    const [move] = await tx.select().from(moves).where(and(eq(moves.userId, userId), isNull(moves.endedAt))).for("update");
    if (!move) return null;
    await tx.update(moves).set({ outcome: "cancelled", endedAt: new Date() }).where(eq(moves.id, move.id));
    return move;
  });
  if (!cancelled) return false;
  if (cancelled.accountId) await closeMoveAccount(cancelled.id, cancelled.accountId).catch((error) => console.error(`[profiles] the account of cancelled move ${cancelled.id} could not be closed now; the helper tries again`, shortError(error)));
  return true;
}

/** Stripe's answer for an account this key no longer reaches: it was closed or removed already. */
const goneAtStripe = (error: unknown): boolean => error instanceof Stripe.errors.StripeError && (error.code === "account_invalid" || error.code === "resource_missing");

/**
 * Closes at Stripe the account of a cancelled move, and writes down that it is closed. Never an account that is
 * somebody's payout account, and never one of a move that was not cancelled.
 */
async function closeMoveAccount(moveId: string, accountId: string): Promise<boolean> {
  const [move] = await db.select({ outcome: moves.outcome }).from(moves).where(eq(moves.id, moveId));
  const [inUse] = await db.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.stripeAccountId, accountId));
  if (move?.outcome !== "cancelled" || inUse) {
    console.error(`[profiles] the account of move ${moveId} is in use or its move was not cancelled; it was not closed.`);
    return false;
  }
  try {
    await stripe().accounts.del(accountId);
  } catch (error) {
    if (!goneAtStripe(error)) throw error;
  }
  await db.update(moves).set({ accountClosedAt: new Date() }).where(and(eq(moves.id, moveId), isNull(moves.accountClosedAt)));
  return true;
}

/**
 * The helper's hourly look at moves (worker/closer.ts). First: moves under way whose account is opened are asked
 * about at Stripe, so that a host is switched when Stripe is done even if she does not look at her Hosting page.
 * Then: accounts of cancelled moves that Stripe has not closed yet. A few at a time: of the moves under way the
 * newest first (an old one is likely a form its host never finished), of the accounts to close the oldest first.
 * One that fails is tried again the next hour and does not hold up the others. Gives how many were switched and
 * closed.
 */
export async function lookAtMoves(limit = 20): Promise<{ switched: number; closed: number }> {
  let switched = 0;
  const under = await db.select({ userId: moves.userId }).from(moves).where(and(isNull(moves.endedAt), isNotNull(moves.accountId))).orderBy(desc(moves.createdAt)).limit(limit);
  for (const move of under) {
    try {
      if ((await finishMove(move.userId)) === "switched") switched++;
    } catch (error) {
      console.error(`[profiles] the move of ${move.userId} could not be looked at; will retry next hour`, shortError(error));
    }
  }
  let closed = 0;
  const left = await db
    .select({ id: moves.id, accountId: moves.accountId })
    .from(moves)
    .where(and(eq(moves.outcome, "cancelled"), isNotNull(moves.accountId), isNull(moves.accountClosedAt)))
    .orderBy(asc(moves.endedAt))
    .limit(limit);
  for (const move of left) {
    try {
      if (await closeMoveAccount(move.id, move.accountId!)) closed++;
    } catch (error) {
      console.error(`[profiles] closing the account of cancelled move ${move.id} failed; will retry next hour`, shortError(error));
    }
  }
  return { switched, closed };
}

/** A host's earlier payout accounts that are kept open: which country each was for, the newest first. */
export async function earlierAccountsOf(userId: string, reader: Reader = db): Promise<{ id: string; country: string; accountId: string; until: Date }[]> {
  const rows = await reader
    .select({ id: schema.hostCountryChanges.id, country: schema.hostCountryChanges.fromCountry, accountId: schema.hostCountryChanges.fromAccountId, until: schema.hostCountryChanges.createdAt })
    .from(schema.hostCountryChanges)
    .where(and(eq(schema.hostCountryChanges.userId, userId), eq(schema.hostCountryChanges.fromAccountKept, true), isNotNull(schema.hostCountryChanges.fromAccountId)));
  return rows
    .map((row) => ({ id: row.id, country: row.country, accountId: row.accountId!, until: row.until }))
    .sort((a, b) => b.until.getTime() - a.until.getTime());
}
