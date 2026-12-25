/**
 * The heading of a host wherever a customer chooses or books: the name she typed as the big line ("Mia"), and
 * below it the network and the name of her first account ("YouTube @miacooks"): the one she picked as her heading
 * on the Hosting page, otherwise the one she proved first (`FIRST_PROVEN` in profiles.ts). (The founder, 15
 * December 2026: "name first for host cards and shared-link preview". Until then the account was the big line:
 * plans/62-stand-in-hosts.md, decision 28.) Nobody compares the typed name with anything, so the account always
 * stands with it, and always with its network: two hosts who typed the same name are told apart by that line.
 *
 * `first`: that first account, or nothing when no account may be shown: a page that is hidden from the
 * public, opened by a member or an invited person, shows none of her accounts (host-page.ts). The typed name
 * then stands alone.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { say } from "@/lib/home/say";
import { leadingAccount } from "./search-rules";

export type HostHeading = { main: string; below: string | null };
type Account = { label: string; name: string };

/** An account as it is always written: with its network, never "@miacooks" alone, so that a copied name cannot pass for the account. */
export const accountWords = (account: Account) => `${account.label} @${account.name}`;

export function hostHeading(displayName: string, first: Account | null | undefined): HostHeading {
  return { main: displayName, below: first ? accountWords(first) : null };
}

/**
 * The account as the big line and the typed name below it: the heading as it was until 15 December 2026. Only
 * for the one answer in which an app installed before then makes the big line a link to that account (a host's
 * page, app-door/host-page.ts): there her name must not become the link.
 */
export function accountFirstHeading(displayName: string, first: Account | null | undefined): HostHeading {
  return first ? { main: accountWords(first), below: displayName } : { main: displayName, below: null };
}

/**
 * A host's two lines in the list under the search box, while someone types (the founder, 15 December 2026: "if
 * someone types in the handle, then maybe lead with handle"). What the typed words found leads: one of her
 * accounts ("YouTube @miacooks", also when it is not the one she proved first) with her name below it, or her name
 * with her first account below it. Which of the two is decided by `leadingAccount` (search-rules.ts).
 * `socials`: her confirmed accounts, the first one at the front.
 */
export function typedHeading(displayName: string, socials: Account[], typed: string): HostHeading {
  const at = leadingAccount({ displayName, socials: socials.map((social) => social.name) }, typed);
  return at === null ? hostHeading(displayName, socials[0]) : { main: accountWords(socials[at]), below: displayName };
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

/** The heading in one line, for a page's title and for a screen reader: "Mia (YouTube @miacooks)". */
export function headingInOneLine(heading: HostHeading): string {
  return heading.below ? `${heading.main} (${heading.below})` : heading.main;
}

/** Where a host is told her own Connect handle: as an address, never as "@handle", which would read like a social media account. */
// (The sentence itself stands with the words of "My host profile", which says it in the reader's language: plans/171, piece 3d. This is its English.)
export const connectAddress = (handle: string) => say(HOST_PROFILE_WORDS.address, { app: APP_NAME, handle }, "en");
