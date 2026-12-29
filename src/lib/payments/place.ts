/**
 * The place a payment is made for (plans/83-a-host-changes-her-country/03-the-six-new-countries.md, piece 3a).
 *
 * The founder's rule: a payment keeps the account it was made for. Mia is a host in Sydney; Ana books a call with
 * her and the payment is written down for Mia's Australian Stripe account. A week later Mia has moved to London
 * and another account is linked to her. Ana's card is still charged in the name of the Australian account, and
 * the money lands there.
 *
 * So a payment made in a host's name writes down the account beside the country (`sellerAccountId` beside
 * `sellerCountry`), both read in ONE look, so that they always belong together. A payment made Connect's way
 * writes down neither: Connect charges the card itself, and the host's share is sent to an account of hers in one
 * of the 33 countries later.
 *
 * Only the database, no network.
 */
import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { accountOfPlaceKey, AT_CONNECT } from "./collect-place";
import { paymentTermsFor, payWayOf, takesConnectWayShares, type MadeFor, type PaymentTerms } from "./pay-way";
import type { PriceCurrency } from "./pricing";

type Reader = Pick<typeof db, "select">;

/** Where a host is today: the country on her profile, the Stripe account linked to her, and what was last known about that account. */
export type HostPlace = { country: string | null; accountId: string | null; payoutsReady: boolean };

/** Where this host is today, in one look. */
export async function placeOf(reader: Reader, hostId: string): Promise<HostPlace> {
  const [row] = await reader
    .select({ country: schema.hostProfiles.country, accountId: schema.hostSettings.stripeAccountId, payoutsReady: schema.hostSettings.payoutsReady })
    .from(schema.user)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.user.id))
    .where(eq(schema.user.id, hostId));
  return { country: row?.country ?? null, accountId: row?.accountId ?? null, payoutsReady: Boolean(row?.payoutsReady) };
}

/**
 * What a new card payment for this host is written with: the way and the fee terms of the country on her profile
 * and, for a payment in her own name, the account linked to her at this moment. A host without a profile (a call
 * written by a check script) has the terms every payment has always had.
 */
/**
 * For the step that switches a host away from one of the six countries (profiles/move.ts; plan 83, part 3, piece
 * 3c): a payment in her name that carries no account gets the account she is leaving, in that same step. Every
 * payment has written its account down since piece 3a, and the ones from before were filled in by that piece's
 * database change; this is the net behind both (a payment written by an old copy of the app in the minutes of a
 * deploy), so that no payment of a host who has moved is ever in no place. Nearly always it changes nothing.
 */
export async function fillOwnAccount(tx: Pick<typeof db, "select" | "update">, hostId: string, country: string, accountId: string): Promise<void> {
  const months = tx.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId)).where(eq(schema.memberships.hostId, hostId));
  const contributionPays = tx.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId)).where(eq(schema.contributions.hostId, hostId));
  const calls = tx.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.hostId, hostId));
  await tx.update(schema.membershipMonths).set({ sellerAccountId: accountId }).where(and(eq(schema.membershipMonths.sellerCountry, country), isNull(schema.membershipMonths.sellerAccountId), inArray(schema.membershipMonths.id, months)));
  await tx.update(schema.contributionPayments).set({ sellerAccountId: accountId }).where(and(eq(schema.contributionPayments.sellerCountry, country), isNull(schema.contributionPayments.sellerAccountId), inArray(schema.contributionPayments.id, contributionPays)));
  await tx
    .update(schema.payments)
    .set({ sellerAccountId: accountId })
    .where(and(eq(schema.payments.sellerCountry, country), isNull(schema.payments.sellerAccountId), or(inArray(schema.payments.callId, calls), inArray(schema.payments.monthId, months), inArray(schema.payments.contributionPaymentId, contributionPays))));
}

export async function paymentTermsOfHost(reader: Reader, hostId: string, currency: PriceCurrency = "usd"): Promise<PaymentTerms & MadeFor> {
  return paymentTermsAt(await placeOf(reader, hostId), currency);
}

/** The same, from a place that was read already: whoever judges her place and then writes for it does both from one look. */
export function paymentTermsAt(place: HostPlace, currency: PriceCurrency = "usd"): PaymentTerms & MadeFor {
  // The fee list of her country AND the money of what is paid (plans/182, rule 6); US dollars when it is not said.
  const terms = paymentTermsFor(place.country ?? "US", currency);
  return { ...terms, sellerAccountId: terms.sellerCountry ? place.accountId : null };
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

/**
 * The account Connect sends a host's share of a payment made Connect's way to: the account linked to her while she
 * is in one of the 33 countries; once she has moved into one of the six, the newest of her earlier accounts in the
 * 33. Null when she has none.
 */
export async function connectWayAccountOf(reader: Reader, hostId: string): Promise<{ accountId: string; country: string; linked: boolean } | null> {
  const place = await placeOf(reader, hostId);
  const linked = place.accountId ? { accountId: place.accountId, country: place.country ?? "US", linked: true } : null;
  if (place.country === null || payWayOf(place.country) === "connect") return linked;
  // She is paid in her own name now: the share goes to the account she left, the newest that takes such a share.
  // (By `takesConnectWayShares`, not by the way a country is paid today: plans/188.)
  const earlier = (await earlierAccountsOf(hostId, reader)).find((one) => takesConnectWayShares(one.country));
  if (earlier) return { accountId: earlier.accountId, country: earlier.country, linked: false };
  // No account left behind: a share from before 28 December 2026, when her country was still paid Connect's way.
  // The account linked to her took such shares then, and takes this one.
  return takesConnectWayShares(place.country) ? linked : null;
}

/** An account of a host's that money is paid to or from: the country it was opened for, and whether it is the one linked to her today. */
export type PlaceAccount = { accountId: string; country: string; linked: boolean };

/**
 * The account behind one of a host's places (collect-place.ts; piece 3b). For the shares Connect holds: the account
 * Connect sends them to (above). For shares in an own account: that account, in the country written on its payments
 * (`sellerCountry`). Null when there is none.
 */
export async function accountOfPlace(reader: Reader, hostId: string, key: string, sellerCountry: string | null): Promise<PlaceAccount | null> {
  if (key === AT_CONNECT) return connectWayAccountOf(reader, hostId);
  if (!sellerCountry) return null;
  const accountId = accountOfPlaceKey(key);
  return { accountId, country: sellerCountry, linked: accountId === (await placeOf(reader, hostId)).accountId };
}

/** The country one of her accounts was opened for: the linked one's is her profile's, an earlier one's is written with her move. Null for an account that is not hers. */
export async function countryOfAccount(reader: Reader, hostId: string, accountId: string): Promise<string | null> {
  const here = await placeOf(reader, hostId);
  if (here.accountId === accountId) return here.country;
  return (await earlierAccountsOf(hostId, reader)).find((one) => one.accountId === accountId)?.country ?? null;
}
