/**
 * The sentences of "People I have talked to" and of a host's "My followers", kept in one place so
 * that the website's pages and the phone app say the same
 * (plans/45-phone-apps/17-contacts-and-following.md).
 *
 * Plain words and plain logic, with no database. The website's pages and their actions read
 * from here; the app's door (src/lib/app-door/people.ts) does too.
 *
 * The list "Hosts I follow" stood here too until plans/171, piece 2f: it is said in the reader's language now,
 * from src/lib/home/following-words.ts (the area "following").
 */

export const CONTACTS_WORDS = {
  title: "People I have talked to",
  none: "Nobody yet. People appear here after a call you were both in.",
  /** "2 calls, the last on": the moment of the last call follows. Only the phone apps still say it; the website has "Past calls" (plans/139). */
  calls: (calls: number) => `${calls} ${calls === 1 ? "call" : "calls"}, the last on`,
  theirPage: "View their page",
  /** The fold-out of a person's calls, with their count: "Past calls (3)" (plans/139, rule 4). Each line: the day, " · ", the length. */
  pastCalls: (calls: number) => `Past calls (${calls})`,
  /** An open invitation: the moment it runs out stands between the two. ("Open until", as the invited person reads it too.) */
  invitedBefore: "Invited to your membership. The invitation is open until",
  invitedAfter: ".",
  takeBack: "Take the invitation back",
  /** Where a person stands with her membership, in a word or two (the founder, 16 December 2026: 'instead of "A member of yours", do just "Member"'; the other two are shortened the same way, plans/139). */
  joining: "Joining",
  member: "Member",
  pausedMember: "Paused member",
  /** On the page about one person, in the open: "Member since", and the day follows (plans/164-we-talked.md, rule 17). */
  memberSince: "Member since",
  /** In a person's row on the list, for an invitation that is still open (plans/164, rule 18). */
  invitedShort: "Invited",
  /** On the page about one person: the way back to the list. */
  backToList: "← People I have talked to",
  /** Under the line about a member: opens that member's row, as on Hosting, inside the person's box (plans/138; the founder's words). */
  manage: "Manage membership",
  /** The app's words for folding it shut again. */
  manageClose: "Close",
  invite: (name: string) => `Invite ${name} to my membership`,
  /** What the two buttons answer. */
  invited: "Invited. They have 24 hours to join, and a place is kept for them until then. They got an email, and see the invitation on your page.",
  takenBack: "The invitation was taken back. Its place is free again, and they were told.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
  /** For the app, when the invitation a "Take the invitation back" button was shown for is no longer the open one: the sentence the taking back itself refuses with (src/lib/membership/join.ts). */
  invitationNotOpen: "This invitation was already accepted, or is no longer open.",
  /** On a host's membership part of Hosting, beside the count of her open invitations: the way to this list. */
  seeInvitations: "See them, or take one back",
} as const;

/** A person's standing in a word or two, for their row on the list (plans/164, rule 18); null when she could only invite them, or nothing is between the two. */
export function standingWord(standing: MembershipStanding | null): string | null {
  if (!standing || standing.kind === "invite") return null;
  return standing.kind === "invited" ? CONTACTS_WORDS.invitedShort : standing.kind === "joining" ? CONTACTS_WORDS.joining : standing.kind === "member" ? CONTACTS_WORDS.member : CONTACTS_WORDS.pausedMember;
}

/** What a membership row must hold for the line about it to be chosen. */
type Link = { id: string; status: string; inviteId: string | null; inviteExpiresAt: Date | null };

/** Where one person stands with a host's membership, as her list of people says it. */
export type MembershipStanding = { kind: "invited"; membershipId: string; inviteId: string | null; expiresAt: Date } | { kind: "joining" | "member" | "paused" | "invite" };

/**
 * For a host, about one person she was the host for: an open invitation with the moment it runs
 * out; that the person is joining, is a member, or is a paused member; or that she can invite
 * them. Null when she cannot invite (her membership is off, or memberships are not open for her)
 * and there is nothing between the two. Written once, so the website's page and the app can
 * never choose differently.
 */
export function membershipStanding(link: Link | null, canInvite: boolean, now: Date): MembershipStanding | null {
  if (link?.status === "invited" && link.inviteExpiresAt && link.inviteExpiresAt > now) return { kind: "invited", membershipId: link.id, inviteId: link.inviteId, expiresAt: link.inviteExpiresAt };
  if (link?.status === "joining") return { kind: "joining" };
  if (link?.status === "active" || link?.status === "unpaid") return { kind: "member" };
  if (link?.status === "paused") return { kind: "paused" };
  return canInvite ? { kind: "invite" } : null;
}

/**
 * A host's own page "My followers", and the link to it on her home page
 * (plans/98-your-followers.md). The website's page and the app's screen say the same.
 */
export const FOLLOWERS_WORDS = {
  title: "My followers",
  /** The link in the line "Hosting", and the page's own count: "1 follower", "128 followers". */
  count: (followers: number) => `${followers} ${followers === 1 ? "follower" : "followers"}`,
  none: "Nobody follows you yet. People follow you from your page, and a customer follows you after a call.",
  /** A follower whose name may not be shown: none, or one that holds an email address. */
  nameless: "A follower",
  /** The same follower inside a title: "My notes with this follower". */
  namelessInWords: "this follower",
  /** "Follows me since": the day follows. */
  since: "Follows me since",
  /** "2 calls with you, the last on": the day follows. */
  calls: (calls: number) => `${calls} ${calls === 1 ? "call" : "calls"} with you, the last on`,
  /** Someone who asked her for a call that has not taken place (yet). */
  askedOnly: "Has asked me for a call",
  member: "My member",
  /** A follower whose own host page is open to everyone (part 3): these words, then the name of that page, which is the link. */
  alsoHost: "Also a host:",
  older: "Older followers",
  newer: "Newer followers",
  /** In the phone apps: the link that opens and closes her own note about a follower. */
  note: "My notes",
  closeNote: "Close my notes",
  toHome: "← Home",
} as const;

/** Anything that reads as an email address, wherever it stands in a name. */
const LIKE_AN_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;

/**
 * A person's name as another person may be shown it, or null where a list says "A member" or "A
 * follower" instead: for an account that gives no name, and for a name with an email address in
 * it. A person can save their address as their name, and nobody is handed another person's
 * address that way.
 */
export function shownName(name: string | null): string | null {
  return name && name.trim() !== "" && !LIKE_AN_EMAIL.test(name) ? name : null;
}

/**
 * What a person is called where their name may not be shown, because it holds an email address
 * (`shownName` above): as a heading, and inside a button or a title.
 */
export const NAMELESS = {
  customer: { name: "A customer", inWords: "this customer" },
  host: { name: "A host", inWords: "this host" },
} as const;
