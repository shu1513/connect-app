/**
 * The sentences of "People you have talked to" and of "Hosts you follow", kept in one place so
 * that the website's two pages and the phone app say the same
 * (plans/45-phone-apps/17-contacts-and-following.md).
 *
 * Plain words and plain logic, with no database. The website's pages and their actions read
 * from here; the app's door (src/lib/app-door/people.ts) does too. The one tick the apps do not
 * have stays written in the website's own page, where the app's door cannot read it.
 */
import { EMAILS } from "@/lib/follows/rules";
import { hourSaid } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";

export const CONTACTS_WORDS = {
  title: "People you have talked to",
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
  backToList: "← People you have talked to",
  /** Under the line about a member: opens that member's row, as on Hosting, inside the person's box (plans/138; the founder's words). */
  manage: "Manage membership",
  /** The app's words for folding it shut again. */
  manageClose: "Close",
  invite: (name: string) => `Invite ${name} to your membership`,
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

export const FOLLOWING_WORDS = {
  title: "Hosts you follow",
  none: "You do not follow anyone yet.",
  findHost: "Find a host",
  available: "Available now",
  callNow: "Call now",
  notTaking: "Not taking calls at the moment.",
  /** "Your next call: [the moment]. Go to the call" */
  nextCall: "Your next call:",
  goToCall: "Go to the call",
  emailsAbout: (name: string) => `Emails about ${name}`,
  whenAvailable: "When they are available now",
  onlyBetween: "only between",
  and: "and",
  anyTime: "any time",
  save: "Save",
  unfollow: "Unfollow",
  /** Said to someone who has switched these emails off for their own account, while they are on for everyone. */
  accountOff: "Emails about hosts are switched off for your account",
  accountOffAfter: ", so none are sent whatever is ticked.",
  switchOn: "Switch them on",
  /** The way from this list to the other one. */
  toContacts: CONTACTS_WORDS.title,
  // "Follow" and "Unfollow" answer with no sentence (the founder, 21 December 2026): the button that changes says it.
  choicesSaved: "Your choice of emails was saved.",
  hoursWrong: 'Choose both hours, and two different ones, or leave both on "any time". Nothing was changed.',
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
} as const;

/**
 * A host's own page "Your followers", and the link to it on her home page
 * (plans/98-your-followers.md). The website's page and the app's screen say the same.
 */
export const FOLLOWERS_WORDS = {
  title: "Your followers",
  /** The link in the line "Hosting", and the page's own count: "1 follower", "128 followers". */
  count: (followers: number) => `${followers} ${followers === 1 ? "follower" : "followers"}`,
  none: "Nobody follows you yet. People follow you from your page, and a customer follows you after a call.",
  /** A follower whose name may not be shown: none, or one that holds an email address. */
  nameless: "A follower",
  /** The same follower inside a title: "My notes with this follower". */
  namelessInWords: "this follower",
  /** "Follows you since": the day follows. */
  since: "Follows you since",
  /** "2 calls with you, the last on": the day follows. */
  calls: (calls: number) => `${calls} ${calls === 1 ? "call" : "calls"} with you, the last on`,
  /** Someone who asked her for a call that has not taken place (yet). */
  askedOnly: "Has asked you for a call",
  member: "Your member",
  /** A follower whose own host page is open to everyone (part 3): these words, then the name of that page, which is the link. */
  alsoHost: "Also a host:",
  older: "Older followers",
  newer: "Newer followers",
  /** In the phone apps: the link that opens and closes her own note about a follower. */
  note: "Your notes",
  closeNote: "Close your notes",
  toHome: "← Home",
} as const;

/**
 * The 24 hours a follower can choose between, by name: "12 am", "1 am", up to "11 pm"; in another language as that
 * language writes an hour (src/lib/home/day-names.ts).
 */
export const hourNames = (language: Language) => Array.from({ length: 24 }, (_, hour) => ({ hour, label: hourSaid(hour, language, true) }));
/** The same in English, for the pages that are not said in a person's language yet. */
export const HOUR_NAMES = hourNames(ENGLISH);

/** "The hours are in your own time zone (America/New York)." The zone is left out for someone who never chose one. */
export const ownZoneWords = (timeZone: string | null) => `The hours are in your own time zone${timeZone ? ` (${timeZone.replace(/_/g, " ")})` : ""}.`;

/**
 * The app's own sentence about how many of these emails a person can get. The website's sentence
 * speaks of "each kind" of email, and the apps have one kind only. Both numbers are the website's.
 */
export const appEmailNote = (timeZone: string | null) =>
  `You can get an availability email from a host no more than once every ${EMAILS.perHostHours} hours, and no more than ${EMAILS.perDay} emails about hosts you follow in any 24 hours. ${ownZoneWords(timeZone)}`;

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
