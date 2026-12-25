/**
 * A host changes the country on her profile herself (plans/83-a-host-changes-her-country.md, part 1: the wrong
 * pick). Mei lives in Toronto and picked "United States" by mistake at sign-up.
 *
 * She can do it only while nothing has happened with money: nobody has ever asked her for a call, booked her,
 * become her member, tipped her or contributed, and nothing was ever collected, owed or disputed. Then no customer and no
 * amount depends on her country, and the change is: the new country on her profile, and her payout account
 * forgotten. Stripe fixes an account's country for good, so "Set up payouts" opens a new account for the new
 * country (hosts.ts). The account she leaves behind was never used; it is closed at Stripe.
 *
 * The order is: here first, Stripe second. What is written here is one step, under the same locks a request and
 * a membership take, so it is whole or not at all. Closing the account at Stripe comes after it, and when Stripe
 * cannot be reached the helper tries again every hour (`closeLeftAccounts`): an unused, empty account that stays
 * open a little longer harms nobody, and a host held up by Stripe's bad minute would be harmed.
 *
 * A host for whom something has happened with money is refused here. Her way is a move (move.ts, part 2 of the
 * plan); `changeCountryFor` there is the one step the website and the app call.
 */
import { and, asc, eq, isNotNull, isNull, or } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import { lockCalendar } from "@/lib/membership/locks";
import { stripe } from "@/lib/payments/stripe";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { hostCountryName, isHostCountry } from "./countries";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { openPersonIn, ProfileError } from "./profiles";

type Reader = Pick<typeof db, "select">;

/**
 * Whether nothing has happened with money for this host: no request or booking (whatever became of it), no call,
 * no member, no tip or contribution, no collection, nothing owed back and no bank dispute. Strict on purpose: a
 * request that was declined counts too, so the rule can be said in one sentence ("until your first request or
 * booking"). A time she keeps for someone is her own doing and no request; booking it writes a request.
 *
 * One kind of booking does not count: a paid request whose card was never entered and that was dropped for it. It
 * never reached her, so she could not know why her country is fixed. (One whose card step is still open counts:
 * it can become a request in the next minute.)
 */
export async function nothingWithMoney(hostId: string, reader: Reader = db): Promise<boolean> {
  const [request] = await reader
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.hostId, hostId), or(isNotNull(schema.bookings.requestedAt), isNull(schema.bookings.endedAt))))
    .limit(1);
  if (request) return false;
  const tables = [schema.calls, schema.memberships, schema.contributions, schema.collections, schema.hostDebts, schema.disputes] as const;
  for (const table of tables) {
    const [one] = await reader.select({ id: table.id }).from(table).where(eq(table.hostId, hostId)).limit(1);
    if (one) return false;
  }
  return true;
}

/**
 * The host's new country is written on her profile and her payout account is forgotten, if nothing has happened
 * with money. A refusal is a ProfileError whose words she can read; nothing was changed then. Gives the new
 * country's name and whether she had started payout setup, for the sentence she is shown.
 */
export async function changeOwnCountry(userId: string, toCountry: string): Promise<{ country: string; hadAccount: boolean }> {
  if (!isHostCountry(toCountry, await sixCountriesOpen())) throw new ProfileError(HOSTING_REFUSALS.country);
  const left = await db.transaction(async (tx) => {
    // The order of locks everywhere: the host's calendar (the lock a request and a membership take, so neither
    // can be made beside this step), then the person, then her profile, then her settings.
    await lockCalendar(tx, userId);
    await openPersonIn(tx, userId);
    const [profile] = await tx.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    if (!profile) throw new ProfileError(HOSTING_REFUSALS.noProfile);
    if (profile.country === toCountry) throw new ProfileError(COUNTRY_REFUSALS.same);
    const [settings] = await tx.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)).for("update");
    if (!(await nothingWithMoney(userId, tx))) throw new ProfileError(COUNTRY_REFUSALS.tooLate);
    const now = new Date();
    // (`usConfirmedAt` is the moment she said where she is based: that moment is now.)
    await tx.update(schema.hostProfiles).set({ country: toCountry, usConfirmedAt: now, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    if (settings) await tx.update(schema.hostSettings).set({ stripeAccountId: null, payoutsReady: false, payoutsCheckedAt: null, payoutSetupAt: null, payoutsReadyFirstAt: null, updatedAt: now }).where(eq(schema.hostSettings.userId, userId));
    const accountId = settings?.accountId ?? null;
    const [change] = await tx.insert(schema.hostCountryChanges).values({ userId, fromCountry: profile.country, toCountry, fromAccountId: accountId }).returning({ id: schema.hostCountryChanges.id });
    return { changeId: change.id, accountId };
  });
  // Stripe second. A failure here is not hers: the helper tries again.
  if (left.accountId) await closeLeftAccount(left.changeId, left.accountId).catch((error) => console.error(`[profiles] the payout account ${userId} left behind could not be closed now; the helper tries again`, shortError(error)));
  return { country: hostCountryName(toCountry), hadAccount: left.accountId !== null };
}

const shortError = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "unknown error");

/** Stripe's answer for an account this key no longer reaches: it was closed or removed already. */
const goneAtStripe = (error: unknown): boolean => error instanceof Stripe.errors.StripeError && (error.code === "account_invalid" || error.code === "resource_missing");

/**
 * Closes at Stripe one payout account that a change of country left behind, and writes down that it is closed.
 * Never an account that is somebody's payout account today. Stripe closes an account only while it is empty; this
 * one never received anything. An account Stripe no longer knows under our key counts as closed.
 */
async function closeLeftAccount(changeId: string, accountId: string): Promise<boolean> {
  const [inUse] = await db.select({ userId: schema.hostSettings.userId }).from(schema.hostSettings).where(eq(schema.hostSettings.stripeAccountId, accountId));
  const [kept] = await db.select({ id: schema.hostCountryChanges.id }).from(schema.hostCountryChanges).where(and(eq(schema.hostCountryChanges.fromAccountId, accountId), eq(schema.hostCountryChanges.fromAccountKept, true)));
  if (inUse || kept) {
    console.error(`[profiles] the account of country change ${changeId} is a payout account in use, or one kept after a move; it was not closed.`);
    return false;
  }
  try {
    await stripe().accounts.del(accountId);
  } catch (error) {
    if (!goneAtStripe(error)) throw error;
  }
  await db.update(schema.hostCountryChanges).set({ fromAccountClosedAt: new Date() }).where(and(eq(schema.hostCountryChanges.id, changeId), isNull(schema.hostCountryChanges.fromAccountClosedAt)));
  return true;
}

/**
 * The helper's hourly look: accounts a change of country left behind that Stripe has not closed yet. The oldest
 * first, a few at a time. The first one Stripe does not answer for ends the look: the helper's other work waits
 * behind this, and an unused account can wait another hour. Gives how many were closed.
 */
export async function closeLeftAccounts(limit = 20): Promise<number> {
  const open = await db
    .select({ id: schema.hostCountryChanges.id, accountId: schema.hostCountryChanges.fromAccountId })
    .from(schema.hostCountryChanges)
    // (Never the earlier account of a host who moved: that one was used, and stays open for good. profiles/move.ts)
    .where(and(isNotNull(schema.hostCountryChanges.fromAccountId), isNull(schema.hostCountryChanges.fromAccountClosedAt), eq(schema.hostCountryChanges.fromAccountKept, false)))
    .orderBy(asc(schema.hostCountryChanges.createdAt))
    .limit(limit);
  let closed = 0;
  for (const change of open) {
    try {
      if (await closeLeftAccount(change.id, change.accountId!)) closed++;
    } catch (error) {
      console.error(`[profiles] closing the account of country change ${change.id} failed; will retry next hour`, shortError(error));
      break;
    }
  }
  return closed;
}
