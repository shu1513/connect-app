/**
 * The heading of a host wherever a customer chooses or books (plans/62-stand-in-hosts.md, decision 28): the
 * network and the name of the account she proved first as the big line ("YouTube @miacooks"), and the name she
 * typed below it ("Mia"). Nobody compares the typed name with anything, so it is never the line a customer
 * goes by. Two hosts who typed the same name are told apart by this line.
 *
 * `first`: the account proven first, or nothing when no account may be shown: a page that is hidden from the
 * public, opened by a member or an invited person, shows none of her accounts (host-page.ts). The typed name
 * then stands alone.
 */
import { APP_NAME } from "@/lib/home/app-name";

export type HostHeading = { main: string; below: string | null };
export function hostHeading(displayName: string, first: { label: string; name: string } | null | undefined): HostHeading {
  return first ? { main: `${first.label} @${first.name}`, below: displayName } : { main: displayName, below: null };
}

/**
 * For the host's own list of accounts ("Heading choice" in the plan): which account is her heading now, and which
 * others she can pick with "Use as my heading". Null while fewer than two of her accounts count: there is nothing
 * to choose then, and no button. An account counts when it was confirmed automatically, by nobody at Connect
 * (`countsForLive` in profiles.ts); an X account never does. The order is the one every reader uses
 * (`FIRST_PROVEN` in profiles.ts): the one she picked, then the one proven first.
 */
export function headingChoice(accounts: Array<{ id: string; confirmedAt: Date | null; confirmedBy: string | null; isHeading: boolean }>): { current: string; others: string[] } | null {
  const counting = accounts
    .filter((one) => one.confirmedAt !== null && one.confirmedBy === null)
    .sort((a, b) => Number(b.isHeading) - Number(a.isHeading) || a.confirmedAt!.getTime() - b.confirmedAt!.getTime() || (a.id < b.id ? -1 : 1));
  if (counting.length < 2) return null;
  return { current: counting[0].id, others: counting.slice(1).map((one) => one.id) };
}

/** The heading in one line, for a page's title and for a screen reader: "YouTube @miacooks (Mia)". */
export function headingInOneLine(heading: HostHeading): string {
  return heading.below ? `${heading.main} (${heading.below})` : heading.main;
}

/** Where a host is told her own Connect handle: as an address, never as "@handle", which would read like a social media account. */
export const connectAddress = (handle: string) => `Your ${APP_NAME} address: /h/${handle}`;
