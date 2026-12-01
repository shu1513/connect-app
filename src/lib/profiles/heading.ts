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
export type HostHeading = { main: string; below: string | null };
export function hostHeading(displayName: string, first: { label: string; name: string } | null | undefined): HostHeading {
  return first ? { main: `${first.label} @${first.name}`, below: displayName } : { main: displayName, below: null };
}

/** The heading in one line, for a page's title and for a screen reader: "YouTube @miacooks (Mia)". */
export function headingInOneLine(heading: HostHeading): string {
  return heading.below ? `${heading.main} (${heading.below})` : heading.main;
}

/** Where a host is told her own Connect handle: as an address, never as "@handle", which would read like a social media account. */
export const connectAddress = (handle: string) => `Your Connect address: /h/${handle}`;
