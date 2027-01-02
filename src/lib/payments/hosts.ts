/**
 * A host's payout account at Stripe. Stripe collects and checks the host's
 * identity and bank details on its own pages. We keep only the account's ID
 * and whether Stripe says it can receive money.
 *
 * One rule always holds (plans/27-hosts-abroad.md): the country on a host's profile and the
 * country of their Stripe account are the same. Stripe fixes an account's country when it is
 * opened, and an account in the wrong country cannot be paid. A host who changes her country
 * (plans/83-a-host-changes-her-country.md) therefore leaves her account behind and opens a new one.
 */
import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { payoutAccountRequest } from "./host-account";
import { PAYOUT_REFUSALS } from "./payout-refusals";
import { accountOf, madeForHerPlaceNow, payWayOf, type MadeFor } from "./pay-way";
import { connectWayAccountOf, placeOf, type PlaceAccount } from "./place";
import { stripe } from "./stripe";

import type { HostUser } from "./host-account";
import { signupNameById } from "@/lib/account/display-name";

type AccountView = {
  id: string;
  identity?: { country?: string | null } | null;
  configuration?: {
    recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string }; payouts?: { status?: string } } } } | null;
    merchant?: { capabilities?: { card_payments?: { status?: string } } } | null;
  } | null;
};

/**
 * Payout setup cannot go on, for a reason the host can read. No account was linked to them, and none that was is changed.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). One made from a finished text is shown as it is, in English:
 * its message is that text, to the letter.
 */
export class PayoutSetupError<T extends string = string> extends Refusal<T> {}

// The sentences stand in the area "payout-refusals" (./payout-refusals.ts; plans/171, piece 3h).
const NO_PROFILE = PAYOUT_REFUSALS.noProfile;
const COUNTRY_JUST_CHANGED = PAYOUT_REFUSALS.countryJustChanged;
const WRONG_COUNTRY = PAYOUT_REFUSALS.wrongCountry;

async function settingsFor(userId: string) {
  await db.insert(schema.hostSettings).values({ userId }).onConflictDoNothing();
  const [settings] = await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId));
  return settings;
}

/** The host's settings, created on first use. */
export const getHostSettings = settingsFor;

/** The country on this person's host profile, or null when they have not applied to host. */
export async function profileCountry(userId: string): Promise<string | null> {
  const [profile] = await db.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return profile?.country ?? null;
}

/** The country Stripe has an account in, as two capital letters. Always asked of Stripe, never remembered. */
async function accountCountry(accountId: string): Promise<string | null> {
  const account = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["identity"] } as never)) as unknown as AccountView;
  return account.identity?.country?.toUpperCase() ?? null;
}

/**
 * Connect's own public address, for Stripe's records of a host abroad. A host's own page is not
 * public until it is approved, and payout setup comes before that, so it is the front page. Null
 * on a developer's computer: Stripe then asks the host.
 */
function publicSiteAddress(): string | null {
  try {
    const url = new URL(publicAppUrl());
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Creates the host's payout account at Stripe if they do not have one yet. Returns its ID.
 *
 * Only for someone with a host profile: the account is opened for the profile's country. Before
 * an account is used or kept, Stripe is asked which country it is in; one in another country
 * than the profile's is never returned, linked or saved.
 */
export async function ensurePayoutAccount(user: HostUser): Promise<string> {
  const country = await profileCountry(user.id);
  if (!country) throw new PayoutSetupError(NO_PROFILE);
  const settings = await settingsFor(user.id);
  if (settings.stripeAccountId) {
    if ((await accountCountry(settings.stripeAccountId)) !== country) throw new PayoutSetupError(WRONG_COUNTRY);
    // She is working on her payout setup at this moment: the helper asks Stripe about her often again (plans/175).
    await db.update(schema.hostSettings).set({ payoutSetupAt: new Date() }).where(and(eq(schema.hostSettings.userId, user.id), eq(schema.hostSettings.stripeAccountId, settings.stripeAccountId)));
    return settings.stripeAccountId;
  }

  // (How often she has changed her country: it goes into the label, so that an account closed after a change is
  // never the one Stripe answers with. plans/83-a-host-changes-her-country.md)
  const [changes] = await db.select({ made: count() }).from(schema.hostCountryChanges).where(eq(schema.hostCountryChanges.userId, user.id));
  // (Stripe is told the name she signed up with, not her display name: plans/204-one-display-name.md.)
  const request = payoutAccountRequest({ ...user, name: await signupNameById(user.id, user.name) }, country, publicSiteAddress(), changes?.made ?? 0);
  const account = (await stripe().v2.core.accounts.create(request.params as never, { idempotencyKey: request.idempotencyKey })) as unknown as AccountView;
  // (Asked again, not read from the answer above: the request for a US host is kept exactly as it always was,
  // and that request does not ask for the country to be sent back.)
  if ((await accountCountry(account.id)) !== country) {
    console.error(`[payments] Stripe account ${account.id} of ${user.id} is not in ${country}; it was not linked.`);
    throw new PayoutSetupError(WRONG_COUNTRY);
  }

  // Kept only if no account was linked meanwhile (a second press at the same moment). Then that one is used.
  // And only if her profile still names this country: she may have changed it while Stripe was being asked
  // (profiles/country-change.ts, profiles/move.ts), and an account for the country before must never be linked to
  // her. Her profile is held while the account is linked (the order of locks: profile, then settings), so a change
  // of country at this very moment is either done, and nothing is linked, or waits and then finds the account.
  const kept = await db.transaction(async (tx) => {
    const [profile] = await tx.select({ country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id)).for("update");
    if (profile?.country !== country) return [];
    return tx
      .update(schema.hostSettings)
      // (A new account has never been found ready, and her setup begins now: plans/175.)
      .set({ stripeAccountId: account.id, payoutSetupAt: new Date(), payoutsReadyFirstAt: null, updatedAt: new Date() })
      .where(and(eq(schema.hostSettings.userId, user.id), isNull(schema.hostSettings.stripeAccountId)))
      .returning({ id: schema.hostSettings.stripeAccountId });
  });
  if (kept.length > 0) return account.id;
  if ((await profileCountry(user.id)) !== country) {
    // The account just opened was never linked and never used: it is closed, and she starts again for her country.
    await stripe().accounts.del(account.id).catch(() => console.error(`[payments] the unused account ${account.id} of ${user.id}, opened for the country before, could not be closed.`));
    throw new PayoutSetupError(COUNTRY_JUST_CHANGED);
  }
  const now = await settingsFor(user.id);
  if (!now.stripeAccountId) throw new Error(`The payout account of ${user.id} could not be saved.`);
  if (now.stripeAccountId !== account.id && (await accountCountry(now.stripeAccountId)) !== country) throw new PayoutSetupError(WRONG_COUNTRY);
  return now.stripeAccountId;
}

/**
 * Opens a payout account at Stripe for this country under this label, and gives its ID once Stripe has said it is
 * in that country. Links it to nobody. For a host who moves (profiles/move.ts): she keeps the account she has
 * until this one is ready. The same label opens the same account, however often it is asked. `opened` is told the
 * ID the moment Stripe gives it, before the country is asked: an account whose ID was lost could never be closed.
 */
export async function openAccountIn(user: HostUser, country: string, label: string, opened?: (accountId: string) => Promise<unknown>): Promise<string> {
  const request = payoutAccountRequest({ ...user, name: await signupNameById(user.id, user.name) }, country, publicSiteAddress());
  const account = (await stripe().v2.core.accounts.create(request.params as never, { idempotencyKey: label })) as unknown as AccountView;
  await opened?.(account.id);
  if ((await accountCountry(account.id)) !== country) {
    console.error(`[payments] Stripe account ${account.id} of ${user.id} is not in ${country}; it was not used.`);
    throw new PayoutSetupError(WRONG_COUNTRY);
  }
  return account.id;
}

/** A one-time link to Stripe's own form where the host enters their details. */
export async function payoutSetupLink(accountId: string, urls: { returnUrl: string; refreshUrl: string }): Promise<string> {
  const link = (await stripe().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: { return_url: urls.returnUrl, refresh_url: urls.refreshUrl },
    },
  })) as unknown as { url: string };
  return link.url;
}

/**
 * Stripe's payout form for a host who is on the website: her payout account is opened if she has none, and Stripe
 * sends her back to the page that asks Stripe how the account stands. Throws `PayoutSetupError` for a reason she
 * can read. One place for it: the button "Set up payouts" and the step that leads her on from the ID check
 * (plans/176-two-steps-to-start.md, part 3).
 */
export async function websitePayoutForm(user: HostUser): Promise<string> {
  const accountId = await ensurePayoutAccount(user);
  const base = publicAppUrl();
  return payoutSetupLink(accountId, { returnUrl: `${base}/host/payouts-return`, refreshUrl: `${base}/host/payouts-return?again=1` });
}

/**
 * Asks Stripe whether the host's account can receive money, and records the
 * answer. Coming back from Stripe's form proves nothing; this does.
 *
 * Stripe must say two things: that the account can receive our transfers, and that it can pay its
 * balance out to the host's bank. The first alone is not enough: in Stripe's test mode an account
 * with a checked person and no bank account had the first and not the second, and money sent to
 * it would have stayed at Stripe.
 *
 * An account in another country than the host's profile is never ready, whatever Stripe says
 * about it: money sent there would go to the wrong place or be refused. (A payout account with
 * no host profile beside it has no country to compare with, and is judged by Stripe's answer.)
 *
 * A host in one of the six countries where the customer's card is charged in the host's name
 * (pay-way.ts; plans/78, piece 2b) needs two things more. Stripe must say the account can take
 * card payments. And the account must pay the host's bank only when asked: the money of a call
 * lands in the host's own Stripe account, and left alone Stripe would send it on to the bank
 * every day, before "Collect earnings" and before a refund could take it back. This function
 * makes that setting when it is not made yet; such a host is never ready without it.
 */
export async function refreshPayoutsReady(userId: string, options: { firstReady?: (tx: ReadyStep, accountId: string) => Promise<void> } = {}): Promise<boolean> {
  const settings = await settingsFor(userId);
  if (!settings.stripeAccountId) return false;
  const accountId = settings.stripeAccountId;
  const ready = await payoutsReadyNow(userId, accountId, { set: true });
  // Written only while that account is still hers: Stripe's answer about an account she has left meanwhile
  // (a change of country, profiles/country-change.ts) says nothing about her, and she is not ready then.
  const stillHers = and(eq(schema.hostSettings.userId, userId), eq(schema.hostSettings.stripeAccountId, accountId));
  const now = new Date();
  const written = await db.transaction(async (tx) => {
    // The first time this account is found ready is marked, once (plans/175). Whoever finds it first marks it: a
    // screen of hers (she reads it there, and nothing more is done) or the helper, whose `firstReady` writes her one
    // email in this same step. Two looks at the same moment: the second waits here and finds the mark made.
    const first = ready ? await tx.update(schema.hostSettings).set({ payoutsReadyFirstAt: now }).where(and(stillHers, isNull(schema.hostSettings.payoutsReadyFirstAt))).returning({ userId: schema.hostSettings.userId }) : [];
    const rows = await tx.update(schema.hostSettings).set({ payoutsReady: ready, payoutsCheckedAt: now, updatedAt: now }).where(stillHers).returning({ userId: schema.hostSettings.userId });
    if (first.length > 0) await options.firstReady?.(tx, accountId);
    return rows;
  });
  return written.length > 0 && ready;
}

/** The database step in which an account is marked as first found ready: what `firstReady` writes into. */
export type ReadyStep = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The asking half of `refreshPayoutsReady`: what Stripe says at this moment about this payout
 * account, judged by the same two rules (the country, and what the account can do). It only
 * asks: nothing is written down and no settings are made. For a reading that must stay a reading
 * (the phone app's earnings screen); whoever is about to move money uses `refreshPayoutsReady`.
 * (`set` is that function's alone: with it, "pay the bank only when asked" is made when missing.)
 */
export async function payoutsReadyNow(userId: string, accountId: string, options: { set?: boolean } = {}): Promise<boolean> {
  return readyFor(accountId, await profileCountry(userId), options.set === true, `the payout account of ${userId}`, "the country of their host profile");
}

/**
 * The same question about any account of a host, for the country it was opened for: an account she left when she
 * moved to another country stays open (profiles/move.ts) and is still paid what was made for it (place.ts).
 */
export async function accountReadyFor(accountId: string, country: string, options: { set?: boolean } = {}): Promise<boolean> {
  return readyFor(accountId, country, options.set === true, `the account ${accountId}`, "the country it is kept for");
}

/**
 * Whether the host can be paid this payment at this moment: Stripe is asked about the account the payment is
 * made for (plan 83, part 3, piece 3a). That is the account linked to her, and then the answer is written down as
 * always (`refreshPayoutsReady`). For a host who has moved to another country since the payment was written it is
 * another one: the account written on a payment in her name, or, for a payment made Connect's way by a host who
 * is now in one of the six countries, the account Connect sends her share to. Nothing is written down then.
 */
export async function canBePaidNow(hostId: string, payment: MadeFor, again = true): Promise<boolean> {
  const place = await placeOf(db, hostId);
  if (madeForHerPlaceNow(payment, place)) {
    const ready = await refreshPayoutsReady(hostId);
    // That function reads her linked account itself. If she was switched to another country between the two looks,
    // its answer is about the new account, not this payment's: asked once more, for where she is now.
    const after = await placeOf(db, hostId);
    if (after.accountId === place.accountId && after.country === place.country) return ready;
    return again && canBePaidNow(hostId, payment, false);
  }
  if (payment.sellerCountry) {
    const account = accountOf(payment, place);
    return account !== null && (await accountReadyFor(account, payment.sellerCountry, { set: true }));
  }
  const earlier = await connectWayAccountOf(db, hostId);
  return earlier !== null && (await accountReadyFor(earlier.accountId, earlier.country));
}

/**
 * Whether the account behind one of a host's places can be paid (plan 83, part 3, piece 3b). For the account linked
 * to her it is what the caller knows about that one (`linkedReady`: just asked of Stripe, or as last written down).
 * For an account she left when she moved, Stripe is asked now: nothing is written down about such an account.
 */
export async function placeAccountReady(account: PlaceAccount | null, linkedReady: boolean, options: { set?: boolean } = {}): Promise<boolean> {
  if (!account) return false;
  return account.linked ? linkedReady : accountReadyFor(account.accountId, account.country, options);
}

async function readyFor(accountId: string, country: string | null, set: boolean, whose: string, whichCountry: string): Promise<boolean> {
  const hostWay = country !== null && payWayOf(country) === "host";
  const account = (await stripe().v2.core.accounts.retrieve(accountId, {
    include: ["configuration.recipient", "identity", ...(hostWay ? ["configuration.merchant"] : [])],
  } as never)) as unknown as AccountView;
  const rightCountry = country === null || account.identity?.country?.toUpperCase() === country;
  if (!rightCountry) console.error(`[payments] ${whose} is not in ${country}, ${whichCountry}. They are not ready to be paid.`);
  const balance = account.configuration?.recipient?.capabilities?.stripe_balance;
  const canReceive = rightCountry && balance?.stripe_transfers?.status === "active" && balance?.payouts?.status === "active";
  if (!hostWay || !canReceive) return canReceive;
  // (The order matters: the setting is only made on an account that is in the right country.)
  const onlyWhenAsked = await paysBankOnlyWhenAsked(accountId, set);
  return onlyWhenAsked && account.configuration?.merchant?.capabilities?.card_payments?.status === "active";
}

/**
 * Whether this account pays the host's bank only when asked (Stripe calls the schedule "manual").
 * With `set`, an account that does not is first told to. Stripe keeps this setting in its older
 * account format, which also answers for an account opened in the newer one (tried in test mode).
 */
async function paysBankOnlyWhenAsked(accountId: string, set: boolean): Promise<boolean> {
  const account = await stripe().accounts.retrieve(accountId);
  if (account.settings?.payouts?.schedule?.interval === "manual") return true;
  if (!set) return false;
  const changed = await stripe().accounts.update(accountId, { settings: { payouts: { schedule: { interval: "manual" } } } });
  return changed.settings?.payouts?.schedule?.interval === "manual";
}

/** The public https address of the app. Stripe only accepts https addresses to send people back to. */
export function publicAppUrl(): string {
  const url = process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL;
  if (!url) throw new Error("PUBLIC_APP_URL is not set. Check .env.local.");
  return url.replace(/\/$/, "");
}
