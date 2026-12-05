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
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { paymentTermsFor, payWayOf, type MadeFor, type PaymentTerms } from "./pay-way";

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
export async function paymentTermsOfHost(reader: Reader, hostId: string): Promise<PaymentTerms & MadeFor> {
  const place = await placeOf(reader, hostId);
  const terms = paymentTermsFor(place.country ?? "US");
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
  if (place.country === null || payWayOf(place.country) === "connect") return place.accountId ? { accountId: place.accountId, country: place.country ?? "US", linked: true } : null;
  const earlier = (await earlierAccountsOf(hostId, reader)).find((one) => payWayOf(one.country) === "connect");
  return earlier ? { accountId: earlier.accountId, country: earlier.country, linked: false } : null;
}
