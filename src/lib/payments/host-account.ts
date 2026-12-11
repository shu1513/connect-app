/**
 * What Stripe is asked for when a host's payout account is opened (plans/27-hosts-abroad.md).
 * No database and no network, so the request can be tested field for field.
 */
import { HOME_COUNTRY } from "@/lib/profiles/countries";
import { payWayOf } from "./pay-way";
import { APP_NAME } from "@/lib/home/app-name";

export type HostUser = { id: string; name: string; email: string };

/**
 * The name on a customer's card statement for a payment made in a host's name (plans/78, piece
 * 2b): Connect's, not the host's own. `prefix` is what a card payment starts with (the payment
 * adds the host's short name after it, in piece 2c); `descriptor` is the whole text where nothing
 * is added.
 */
export const HOST_WAY_STATEMENT_NAME = { descriptor: "CONNECT CALL", prefix: "CONNECT" } as const;

/**
 * The host's short name on the customer's card statement, after Connect's own ("CONNECT* TOM T"):
 * the first word of the name on the host's page and the first letter of the second, in capital
 * letters. Stripe takes Latin letters and digits only, and 22 characters for the whole text, so a
 * name whose short form has no letter (one written in Japanese, say) becomes "CALL".
 */
export function statementSuffix(displayName: string): string {
  // Word by word, so that the second word stays the second: "Tom 田中 Smith" is "TOM", not "TOM S".
  const words = displayName
    .normalize("NFKD")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, "").toUpperCase());
  const first = (words[0] ?? "").slice(0, 11);
  if (!first) return "CALL";
  const short = words[1] ? `${first} ${words[1][0]}` : first;
  // Stripe wants at least one letter in it ("24 7 Fitness" would give "24 7").
  return /[A-Z]/.test(short) ? short : "CALL";
}

/**
 * What Stripe is asked for when a host's payout account is opened, and the label that makes a
 * second press open no second account. Only builds the request; asks nothing. `countryChanges` is how often the
 * host has changed the country on her profile: none for nearly everyone.
 *
 * For a host in the United States it is exactly what it always was: an account that only
 * receives transfers. Stripe refuses that kind for every other country, so a host abroad also
 * asks for "card payments" (their account never takes one: Connect charges the customer). For
 * them we fill in what Stripe would otherwise ask the host about a business: what they do, its
 * category (8999, professional services) and, when we have a public one, Connect's address.
 *
 * In the six countries where the customer's card is charged in the host's name (pay-way.ts) the
 * account does take card payments. There the request also sets the name for card statements to
 * Connect's: left alone, Stripe would print a name of the host's own on the customer's statement.
 */
export function payoutAccountRequest(user: HostUser, country: string, siteAddress: string | null, countryChanges = 0): { params: Record<string, unknown>; idempotencyKey: string } {
  // We pay Stripe's fees and carry any losses; the host only receives money.
  const responsibilities = { fees_collector: "application", losses_collector: "application" };
  const recipient = { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } };
  // The label for a US host is what it always was. Abroad it also names the country, so a second press still
  // carries the same label, and a US account that was once opened under the plain label and never saved (possible
  // before a profile was needed) cannot stand in the way of the right one.
  // A host who has changed her country (plans/83-a-host-changes-her-country.md) gets a label that also says how
  // often: the account she had before was closed, and under the old label Stripe would refuse or hand that one
  // back when she returns to a country she had before (tried in test mode, 4 December 2026).
  const first = country === HOME_COUNTRY ? `host-account:${user.id}` : `host-account:${user.id}:${country}`;
  const idempotencyKey = countryChanges > 0 ? `host-account:${user.id}:${country}:${countryChanges}` : first;
  if (country === HOME_COUNTRY) {
    return {
      params: {
        contact_email: user.email,
        display_name: user.name,
        defaults: { responsibilities },
        dashboard: "express",
        identity: { country: "us" },
        configuration: { recipient },
      },
      idempotencyKey,
    };
  }
  return {
    params: {
      contact_email: user.email,
      display_name: user.name,
      defaults: { responsibilities, profile: { ...(siteAddress ? { business_url: siteAddress } : {}), product_description: `Private one-to-one video calls with fans, booked and paid for on ${APP_NAME}.` } },
      dashboard: "express",
      identity: { country: country.toLowerCase() },
      configuration: {
        recipient,
        merchant: { mcc: "8999", capabilities: { card_payments: { requested: true } }, ...(payWayOf(country) === "host" ? { statement_descriptor: HOST_WAY_STATEMENT_NAME } : {}) },
      },
    },
    idempotencyKey,
  };
}
