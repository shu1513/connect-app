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
 *
 * The list of her people, the page about one person and "My followers" are said in the reader's language too
 * (plans/171, part 3, piece 3t): their sentences are the area "people" (src/lib/home/people-words.ts). So is what
 * she reads about a membership on this list (part 4, piece 4d: the area "host-membership"). What is left here: the
 * two old objects, each entry built on its area's English, for whoever still reads them (the check scripts); and
 * the plain logic that chooses where a person stands.
 */
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { HOST_REQUESTS_WORDS } from "@/lib/home/host-requests-words";
import { ENGLISH } from "@/lib/home/languages";
import { APP_WORDS } from "@/lib/home/app-words";
import { followersSaid, pastCallsSaid, PEOPLE_WORDS, standingSaid } from "@/lib/home/people-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { HOST_MEMBERSHIP_WORDS } from "@/lib/membership/host-sentences";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";

/** The words before a mark of a sentence of the area, in English, as the old objects handed them out: "Also a host:", "2 calls, the last on". */
const before = (sentence: string, values: Record<string, string | number>, mark: string): string => String(sentenceParts(sentence.replace(new RegExp(`<${mark}>.*</${mark}>`), `<${mark}></${mark}>`), values, { [mark]: "" }, ENGLISH)[0]).trimEnd();

export const CONTACTS_WORDS = {
  title: APP_WORDS.contacts,
  none: PEOPLE_WORDS.none,
  /** "2 calls, the last on": the moment of the last call follows. Only the phone apps still say it; the website has "Past calls" (plans/139). */
  calls: (calls: number) => before(PEOPLE_WORDS.callsLastOn, { calls }, "when"),
  theirPage: PEOPLE_WORDS.theirPage,
  /** The fold-out of a person's calls, with their count: "Past calls (3)" (plans/139, rule 4). Each line: the day, " · ", the length. */
  pastCalls: (calls: number) => pastCallsSaid(PEOPLE_WORDS, calls, ENGLISH),
  // An invitation to her membership, and what the steps about it answer, are said in the reader's language from
  // the area "host-membership" (src/lib/membership/host-sentences.ts; plans/171, part 4, piece 4d). These are its
  // English under the old names, for the check scripts.
  /** An open invitation: the moment it runs out stands between the two. ("Open until", as the invited person reads it too.) */
  invitedBefore: before(HOST_MEMBERSHIP_WORDS.invitedOpen, {}, "when"),
  invitedAfter: String(sentenceParts(HOST_MEMBERSHIP_WORDS.invitedOpen, {}, { when: "" }, ENGLISH).at(-1)),
  takeBack: HOST_MEMBERSHIP_WORDS.takeBackInvitation,
  /** Where a person stands with her membership, in a word or two (the founder, 16 December 2026: 'instead of "A member of yours", do just "Member"'; the other two are shortened the same way, plans/139). */
  joining: PEOPLE_WORDS.joining,
  member: PEOPLE_WORDS.member,
  pausedMember: PEOPLE_WORDS.pausedMember,
  /** On the page about one person, in the open: "Member since", and the day follows (plans/164-we-talked.md, rule 17). */
  memberSince: before(HOST_MEMBERSHIP_WORDS.memberSinceDay, {}, "when"),
  /** In a person's row on the list, for an invitation that is still open (plans/164, rule 18). */
  invitedShort: PEOPLE_WORDS.invited,
  /** On the page about one person: the way back to the list. */
  backToList: PEOPLE_WORDS.backToList,
  /** Under the line about a member: opens that member's row, as on Hosting, inside the person's box (plans/138; the founder's words). */
  manage: HOST_MEMBERSHIP_WORDS.manage,
  /** The app's words for folding it shut again: "Close", as her home calendar says it (the area "home-calendar"). */
  manageClose: HOME_CALENDAR_WORDS.close,
  invite: (name: string) => say(HOST_MEMBERSHIP_WORDS.invite, { name }, ENGLISH),
  /** What the two buttons answer. */
  invited: HOST_MEMBERSHIP_WORDS.invited,
  takenBack: HOST_MEMBERSHIP_WORDS.invitationTakenBack,
  // The sentence of a call's page (the area "call"): a sentence stands once.
  wentWrong: CALL_WORDS.wentWrong,
  /** For the app, when the invitation a "Take the invitation back" button was shown for is no longer the open one: the sentence the taking back itself refuses with (src/lib/membership/join.ts; the area "membership-refusals"). */
  invitationNotOpen: MEMBERSHIP_REFUSALS.invitationAnswered,
  /** On a host's membership part of Hosting, beside the count of her open invitations: the way to this list. */
  seeInvitations: HOST_MEMBERSHIP_WORDS.seeInvitations,
} as const;

/**
 * A person's standing in a word or two, for their row on the list (plans/164, rule 18); null when she could only
 * invite them, or nothing is between the two. `words`: the area "people" as said to the reader; English without.
 */
export function standingWord(standing: MembershipStanding | null, words: Parameters<typeof standingSaid>[0] = PEOPLE_WORDS): string | null {
  if (!standing || standing.kind === "invite") return null;
  return standingSaid(words, standing.kind);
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
  title: PEOPLE_WORDS.followersTitle,
  /** The link in the line "Hosting", and the page's own count: "1 follower", "128 followers". */
  count: (followers: number) => followersSaid(PEOPLE_WORDS, followers, ENGLISH),
  none: PEOPLE_WORDS.noFollowers,
  /** A follower whose name may not be shown: none, or one that holds an email address. */
  nameless: PEOPLE_WORDS.aFollower,
  /** The same follower inside a title: "My notes with this follower". */
  namelessInWords: PEOPLE_WORDS.thisFollower,
  /** "Follows me since": the day follows. */
  since: say(PEOPLE_WORDS.since, { day: "" }, ENGLISH).trimEnd(),
  /** "2 calls with you, the last on": the day follows. */
  calls: (calls: number) => say(PEOPLE_WORDS.callsWithYou, { calls, day: "" }, ENGLISH).trimEnd(),
  /** Someone who asked her for a call that has not taken place (yet). */
  askedOnly: PEOPLE_WORDS.askedOnly,
  // "My member" is the word of "Requests for calls" (the area "host-requests"): a sentence stands once.
  member: HOST_REQUESTS_WORDS.myMember,
  /** A follower whose own host page is open to everyone (part 3): these words, then the name of that page, which is the link. */
  alsoHost: before(PEOPLE_WORDS.alsoHost, {}, "page"),
  older: PEOPLE_WORDS.older,
  newer: PEOPLE_WORDS.newer,
  /** In the phone apps: the link that opens and closes her own note about a follower. */
  note: PEOPLE_WORDS.myNotes,
  closeNote: PEOPLE_WORDS.closeNotes,
  // "← Home" is the word of a call's page (the area "call"): a sentence stands once.
  toHome: CALL_WORDS.toHome,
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
