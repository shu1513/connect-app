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
 * Between any two countries of the list, also into or out of the six where the customer's card is charged in the
 * host's own name (pay-way.ts; part 3 of the plan, piece 3c). Nothing else happens at the switch: every payment
 * keeps the way and the account that were written on it (piece 3a), so a hold in place, a running call, a booked
 * call and a paid month finish the way they were written down, and what she earned before the switch is collected
 * from where it is (piece 3b). The switch takes her calendar's lock first, as a change of country at once does, so
 * a booking or a contribution that is being written in that instant comes wholly before it or wholly after.
 *
 * A host for whom nothing has happened with money does not come here: she changes her country at once
 * (country-change.ts). `changeCountryFor` chooses between the two.
 *
 * One thing does change with the country: the money of her price, when the new country cannot be paid in it
 * (plans/182-a-hosts-own-currency.md, part 11). Tom's price is in Australian dollars and he moves from Sydney to
 * London. He types a price in US dollars when he starts the move; it is kept on the move's row, and the switch
 * writes it, its money and the end of his membership in the same step as the country, also when the helper
 * switches him with nobody there. A move that is cancelled drops the price with its row. A host whose price is in
 * US dollars is asked nothing and moves as she always did.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import { outcomeOf } from "@/lib/disputes/status";
import { RESERVED } from "@/lib/disputes/takeback-rules";
import { tell } from "@/lib/messages/messages";
import { receiverLanguages } from "@/lib/receiver-language";
import { lockSwitchForSaving } from "@/lib/contributions/locks";
import { letGo } from "@/lib/contributions/charge";
import { startAgainFor, stopFor } from "@/lib/contributions/switch";
import { lockCalendar } from "@/lib/membership/locks";
import { hasShareAtConnect } from "@/lib/payments/collect";
import { fillOwnAccount } from "@/lib/payments/place";
import { accountReadyFor, openAccountIn, payoutSetupLink } from "@/lib/payments/hosts";
import type { HostUser } from "@/lib/payments/host-account";
import { payWayOf, takesConnectWayShares } from "@/lib/payments/pay-way";
import { projectsOnFor, sixCountriesOpen } from "@/lib/safety/switches";
import { stripe, stripeConfigured } from "@/lib/payments/stripe";
import { APP_NAME } from "@/lib/home/app-name";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { hostCountries, hostCountryName, inSentence, isHostCountry, SIX_NAMES_OR } from "./countries";
import { changeOwnCountry, checkedPriceAfterMove, nothingWithMoney, stopForNewMoney } from "./country-change";
import { countryLines, type Across } from "./country-lines";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { priceAfterMove } from "./price-currency";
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

/** The countries a host based in `country` can move to: every other country of the list (the six of plans/78 only while the founder's switch has them open). */
export const moveCountries = (country: string, sixOpen: boolean) => hostCountries(sixOpen).filter((one) => one.code !== country);

/**
 * Whether Connect holds money for this host that she has not collected, or a tip or contribution is on its way to
 * her, or a monthly contribution to her runs (its next month would be held for her at Connect). Asked of a host
 * who has no payout account: such money is sent to a payout account in one of the 33 countries, so she cannot
 * change into one of the six before she has one (plans/83, part 3, "A tip with nowhere to go"). With a payout
 * account she moves, and that account is kept for it.
 *
 * (Nothing else can be on its way to a host without a payout account: a paid booking and a membership ask for one
 * that is ready.) The payment that is on its way is asked about BEFORE the share: one that is taken between the
 * two looks is no longer open for the first, and is then seen by the second, as a share.
 */
async function waitsAtConnect(hostId: string, reader: Reader): Promise<boolean> {
  const [open] = await reader
    .select({ id: schema.contributionPayments.id })
    .from(schema.contributionPayments)
    .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(and(eq(schema.contributions.hostId, hostId), inArray(schema.contributionPayments.status, ["to_pay", "held"]), isNull(schema.contributionPayments.endedHow)))
    .limit(1);
  if (open) return true;
  const [monthly] = await reader
    .select({ id: schema.contributions.id })
    .from(schema.contributions)
    .where(and(eq(schema.contributions.hostId, hostId), eq(schema.contributions.kind, "monthly"), ne(schema.contributions.status, "ended")))
    .limit(1);
  if (monthly) return true;
  return hasShareAtConnect(reader, hostId);
}

/**
 * The message and the email a host gets after the switch from one country to another, in HER language (plans/171,
 * part 5): the subject from the area "profile-email", and the sentence her Hosting page says right after the
 * switch (`switched`, ./country-lines.ts), so it stands once. The areas are read here and not through
 * ./country-said.ts, which belongs to the website's pages: the always-on helper finishes a move too.
 */
export function switchedSaid(fromCountry: string, toCountry: string, language: Language): { subject: string; text: string } {
  const lines = countryLines(words(language, "country"), words(language, "country-terms"), words(language, "country-refusals"), words(language, "payouts"), words(language, "lists"), language);
  return {
    subject: say(words(language, "profile-email").movedSubject, { app: APP_NAME }, language),
    text: lines.switched(toCountry, { from: fromCountry, fromWay: payWayOf(fromCountry), toWay: payWayOf(toCountry) }),
  };
}

/**
 * For a page shown right after the switch, which says that sentence in its reader's language (`switched` in
 * ./country-lines.ts): the country she is in now and the move seen from both ends, read from her latest change of
 * country. Countries by their two letters.
 */
export async function lastSwitchOf(userId: string, reader: Reader = db): Promise<{ to: string; across: Across } | null> {
  const [last] = await reader
    .select({ from: schema.hostCountryChanges.fromCountry, to: schema.hostCountryChanges.toCountry })
    .from(schema.hostCountryChanges)
    .where(eq(schema.hostCountryChanges.userId, userId))
    .orderBy(desc(schema.hostCountryChanges.createdAt))
    .limit(1);
  return last ? { to: last.to, across: { from: last.from, fromWay: payWayOf(last.from), toWay: payWayOf(last.to) } } : null;
}

/**
 * Whether the website tells this host, before she changes her country or starts a move, what being based in one of
 * the six does to her project: she is based in one of the 33 and has a project that is shown now. (Never in the phone apps, which say
 * nothing about projects. The sentence itself is one of her project's: `moveNote` in src/lib/projects/terms.ts.)
 */
export async function projectNoteFor(hostId: string, country: string, reader: Reader = db): Promise<boolean> {
  if (payWayOf(country) !== "connect") return false;
  const [project] = await reader.select({ id: schema.projects.id }).from(schema.projects).where(and(eq(schema.projects.hostId, hostId), eq(schema.projects.status, "running"))).limit(1);
  return Boolean(project) && (await projectsOnFor(hostId, reader));
}

/**
 * What the Hosting page shows a host about changing her country, beside "Based in": one of
 * - `at_once`: nothing has happened with money, or she has no payout account to leave: she changes it at once
 *   (`anyWay`: also between the 33 countries and the six; false for a host without a payout account for whom
 *   Connect holds money, who is offered the 33 only);
 * - `move`: she can start a move;
 * - `moving`: a move is under way (to which country);
 * - `refused`: she cannot start one now, with the sentence that says why, in English (`owes` of the area
 *   "country-refusals", the one reason there is: a screen says that entry in its reader's language);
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
  // Something has happened with money. Someone has asked her for a call, but she never opened a payout account:
  // there is none to leave (`startMove`). Into one of the six only if Connect holds nothing for her.
  const [settings] = await reader.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, host.id));
  if (!settings?.accountId) return { is: "at_once", anyWay: !(await waitsAtConnect(host.id, reader)) };
  if (await owesOrDisputed(host.id, reader)) return { is: "refused", words: COUNTRY_REFUSALS.owes };
  return { is: "move" };
}

/** What became of a press of "change my country": changed at once, or a move was started (or was under way already). */
export type CountryChange = { is: "changed"; country: string; hadAccount: boolean } | { is: "moving"; country: string };

/**
 * The one step behind the website's and the app's "change my country". A host for whom nothing has happened with
 * money is changed at once; every other host starts a move. A refusal is a ProfileError she can read.
 *
 * `pricePer15Cents`: her price in US dollars, in cents, as the form's one field or the app sent it (plans/182,
 * part 11). It is needed only when the new country cannot be paid in the money of her price; a change that needs
 * it and comes without a valid one is refused before anything is written. Not looked at otherwise.
 */
export async function changeCountryFor(userId: string, toCountry: string, pricePer15Cents?: number): Promise<CountryChange> {
  if (!isHostCountry(toCountry, await sixCountriesOpen())) throw new ProfileError(HOSTING_REFUSALS.country);
  if (!(await openMoveOf(userId)) && (await nothingWithMoney(userId))) {
    const changed = await changeOwnCountry(userId, toCountry, pricePer15Cents);
    return { is: "changed", ...changed };
  }
  return startMove(userId, toCountry, pricePer15Cents);
}

/**
 * Starts a move, or changes the country at once for a host who has no payout account (she was never paid, so
 * there is no account to leave and nothing for Stripe to check yet; Stripe checks her when she sets payouts up).
 * Pressing again for the same country gives the move that is under way.
 *
 * `pricePer15Cents`: as for `changeCountryFor`. A change at once writes it with the country; a move keeps it on its
 * row for the switch.
 */
export async function startMove(userId: string, toCountry: string, pricePer15Cents?: number): Promise<CountryChange> {
  if (!isHostCountry(toCountry, await sixCountriesOpen())) throw new ProfileError(HOSTING_REFUSALS.country);
  return db.transaction(async (tx) => {
    // Her calendar first: this step may change her country at once (a host with no payout account), and every
    // change of country takes that lock before anything else (country-change.ts). Then the order of locks
    // everywhere: the person, then her profile, then her settings.
    await lockCalendar(tx, userId);
    await openPersonIn(tx, userId);
    const [profile] = await tx.select({ country: schema.hostProfiles.country, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    if (!profile) throw new ProfileError(HOSTING_REFUSALS.noProfile);
    const [settings] = await tx.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)).for("update");
    const open = await openMoveOf(userId, tx);
    if (open) {
      if (open.toCountry === toCountry) return { is: "moving", country: hostCountryName(toCountry) };
      // (`to`: the country by its two letters, for whoever says this in another language: ./country-lines.ts.)
      throw new ProfileError(COUNTRY_REFUSALS.moveAlready, { country: inSentence(hostCountryName(open.toCountry)), to: open.toCountry });
    }
    if (profile.country === toCountry) throw new ProfileError(COUNTRY_REFUSALS.same);
    if (!settings?.accountId) {
      // A host who comes here has had something with money (changeCountryFor). What Connect holds for her, and a
      // tip on its way to her, is sent to a payout account in one of the 33 countries: without one she cannot
      // change into one of the six, where her account would be of the other kind. She sets up payouts where she
      // is first, and then moves. (Read with her page's line held, which a tip that is being written waits for.)
      // (Only the six: an account in any other country takes what Connect holds, plans/188, `takesConnectWayShares`.)
      if (!takesConnectWayShares(toCountry) && (await waitsAtConnect(userId, tx))) throw new ProfileError(COUNTRY_REFUSALS.payoutsFirst, { app: APP_NAME, countries: SIX_NAMES_OR });
      // The money of her price is one her new country can be paid in (plans/182, part 11): where it is not, the
      // price she typed in US dollars is written with the country, and her own top price, an amount in the old
      // money, goes. No line for her price graph, as when she changes the money herself.
      const price = checkedPriceAfterMove(toCountry, profile.priceCurrency, pricePer15Cents);
      const now = new Date();
      await tx.update(schema.hostProfiles).set({ country: toCountry, usConfirmedAt: now, updatedAt: now, ...(price ?? {}) }).where(eq(schema.hostProfiles.userId, userId));
      await tx.insert(schema.hostCountryChanges).values({ userId, fromCountry: profile.country, toCountry, fromAccountId: null });
      // She has no payout account to finish anything through: her membership is switched off, and the requests
      // that wait for her answer in the old money end. Their customers can ask again at the new price.
      if (price) await stopForNewMoney(tx, userId, profile.priceCurrency, false, now);
      return { is: "changed", country: hostCountryName(toCountry), hadAccount: false };
    }
    if (await owesOrDisputed(userId, tx)) throw new ProfileError(COUNTRY_REFUSALS.owes);
    // Her price in US dollars, where the new country needs one (plans/182, part 11), is kept on the move: the switch
    // can come with nobody there. Until then nothing about her price changes.
    const price = checkedPriceAfterMove(toCountry, profile.priceCurrency, pricePer15Cents);
    await tx.insert(moves).values({ userId, fromCountry: profile.country, toCountry, pricePer15Cents: price?.pricePer15Cents ?? null });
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
  if (!move) throw new ProfileError(COUNTRY_REFUSALS.noMove);
  if (move.accountId) return move.accountId;
  // The ID is written on the move the moment Stripe gives it, also on a move that was cancelled meanwhile: so the
  // account can always be closed, whatever fails next. (An account Stripe then says is in another country stays on
  // the move and is never switched to: `finishMove` asks for the country again.)
  const accountId = await openAccountIn(user, move.toCountry, `host-move:${move.id}`, (id) => db.update(moves).set({ accountId: id }).where(and(eq(moves.id, move.id), isNull(moves.accountId))));
  const [now] = await db.select({ endedAt: moves.endedAt }).from(moves).where(eq(moves.id, move.id));
  if (now && !now.endedAt) return accountId;
  // She cancelled while Stripe was being asked: the account, never used, is closed at once (or by the helper).
  await closeMoveAccount(move.id, accountId).catch((error) => console.error(`[profiles] the account of cancelled move ${move.id} could not be closed now; the helper tries again`, shortError(error)));
  throw new ProfileError(COUNTRY_REFUSALS.noMove);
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
 * account. "Ready" is what it is for payout setup in the new country: for one of the six, also that the account can
 * take card payments and pays its bank only when asked, which is set here. A host who comes back into one of the 33
 * has her monthly contributions started again in the same step. Where the new country cannot be paid in the money of
 * her price, the price she typed at the start, its money and the end of her membership are part of that step too
 * (plans/182, part 11). She is told in writing, once. "waiting" while Stripe is not done (or her account is paused: nothing is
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
  // While the founder has the six countries closed, nobody is switched into one: the move waits (she can cancel it).
  if (!move.accountId || !isHostCountry(move.toCountry, await sixCountriesOpen())) return "waiting";
  if (!(await accountReadyFor(move.accountId, move.toCountry, { set: true }))) return "waiting";
  const accountId = move.accountId;
  // Projects are not offered in the six. A host who comes back from one of them has her monthly contributions
  // started again, as when the founder's switch covers a host again (contributions/switch.ts).
  const projectsBack = payWayOf(move.fromCountry) === "host" && payWayOf(move.toCountry) === "connect";
  // And one who goes into the six has them stopped in the same step, as when the switch stops covering a host:
  // what is not taken is given up, and each monthly contribution is marked with the moment of the switch.
  const projectsStop = payWayOf(move.fromCountry) === "connect" && payWayOf(move.toCountry) === "host";
  let toLetGo: string[] = [];
  let at = new Date();
  const outcome: MoveOutcome = await db.transaction(async (tx) => {
    // The order of locks: the projects switch before any other (only when contributions are stopped or started
    // again), then her calendar, which every change of country takes first, then the person, her profile and her settings.
    if (projectsBack || projectsStop) await lockSwitchForSaving(tx);
    await lockCalendar(tx, userId);
    const [person] = await tx.select({ id: schema.user.id, email: schema.user.email, language: schema.user.language, closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    if (!person || person.closedAt || person.pausedAt) return "waiting";
    const [profile] = await tx.select({ country: schema.hostProfiles.country, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    // (Her settings are held too: "Collect earnings" holds them while it decides where the money goes.)
    const [settings] = await tx.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)).for("update");
    const [still] = await tx.select().from(moves).where(and(eq(moves.id, move.id), isNull(moves.endedAt))).for("update");
    if (!still) return "none";
    // (Asked once more inside the step: the founder may have closed the six while Stripe was being asked.)
    if (!isHostCountry(move.toCountry, await sixCountriesOpen(tx))) return "waiting";
    const now = new Date();
    // A move away from a country she is no longer in cannot be finished: it is ended, and its account is closed.
    if (!profile || !settings || profile.country !== move.fromCountry) {
      await tx.update(moves).set({ outcome: "cancelled", endedAt: now }).where(eq(moves.id, move.id));
      return "none";
    }
    // The money of her price is one her new country can be paid in (plans/182, part 11): where it is not, the price
    // she typed when she started the move is written with the country, and her own top price, an amount in the old
    // money, goes. No line for her price graph, as when she changes the money herself. (A move that needs a price
    // and has none on its row should not exist, since starting it asks for one. It is not switched: she can cancel
    // it and start it again.)
    const price = priceAfterMove(move.toCountry, profile.priceCurrency, still.pricePer15Cents);
    if ("problem" in price) {
      console.error(`[profiles] the move of ${userId} needs a price in US dollars and has no valid one; it was not switched.`);
      return "waiting";
    }
    // A payment in her name that carries no account (there should be none: payments/place.ts) gets the one she leaves.
    if (payWayOf(move.fromCountry) === "host" && settings.accountId) await fillOwnAccount(tx, userId, move.fromCountry, settings.accountId);
    await tx.update(schema.hostProfiles).set({ country: move.toCountry, usConfirmedAt: now, updatedAt: now, ...(price.set ?? {}) }).where(eq(schema.hostProfiles.userId, userId));
    await tx.update(schema.hostSettings).set({ stripeAccountId: accountId, payoutsReady: true, payoutsCheckedAt: now, payoutSetupAt: now, payoutsReadyFirstAt: now, updatedAt: now }).where(eq(schema.hostSettings.userId, userId));
    await tx.update(moves).set({ outcome: "switched", endedAt: now }).where(eq(moves.id, move.id));
    await tx.insert(schema.hostCountryChanges).values({ userId, fromCountry: move.fromCountry, toCountry: move.toCountry, fromAccountId: settings.accountId, fromAccountKept: settings.accountId !== null });
    // With the money of her price, her membership is switched off in this step. The account she leaves is kept, so
    // a request that waits for her answer stays: her yes finishes it through that account (payments/hold.ts).
    if (price.set) await stopForNewMoney(tx, userId, profile.priceCurrency, settings.accountId !== null, now);
    if (projectsBack) await startAgainFor(tx, userId, now);
    if (projectsStop) {
      toLetGo = await stopFor(tx, userId, now);
      at = now;
    }
    // Written once, in her language, asked through this step; the email's own lines follow it.
    const language = await receiverLanguages(tx).of(person);
    await tell(tx, { to: person, key: `host-moved:${move.id}`, ...switchedSaid(move.fromCountry, move.toCountry, language), path: "/host", language });
    return "switched";
  });
  // The holds of what was given up are let go once the step is saved, as after saving the switch.
  for (const id of toLetGo) {
    await letGo(id, at).catch((error) => console.error(`[move] could not let go of contribution payment ${id} after the move of ${userId}; the helper will retry`, error));
  }
  return outcome;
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

// A host's earlier payout accounts that are kept open are listed in payments/place.ts.
export { earlierAccountsOf } from "@/lib/payments/place";
