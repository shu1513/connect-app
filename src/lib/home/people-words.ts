/**
 * A host's people in a person's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3t): the
 * area "people". "People I have talked to" with its rows and the page about one person
 * (plans/45-phone-apps/17-contacts-and-following.md, plans/164-we-talked.md), "My followers" with the line of her
 * followers over the last days (plans/98-your-followers.md, plans/161-post-results.md), and a customer's newest
 * videos for his host (plans/166-a-customers-videos-for-his-host.md).
 *
 * Sentences only: the functions that fill one stand below. A person's name is never translated: it goes into its
 * blank as it is.
 *
 * Not here, because each stands once: "My notes with Sam" (the area "person"), "← Home" (the area "call"), her
 * notes' own words (the area "notes"). What she reads about managing a membership on this list (an invitation,
 * "Manage membership", "Invite Sam to my membership") is part 4 and stays in src/lib/people/people-words.ts.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { moneysText, moneyText, type MoneySum } from "./money";
import { say } from "./say";

export const PEOPLE_WORDS = {
  // (The page's title, "People I have talked to", is the area "app"'s `contacts`: the button that opens the page
  // says the same words, and one sentence is translated once.)
  none: "Nobody yet. People appear here after a call you were both in.",
  /** Beside someone who was her host: the link to their host page. */
  theirPage: "View their page",
  /** The fold-out of a person's calls, with their count: "Past calls (3)" (plans/139, rule 4). */
  pastCalls: "Past calls ({calls})",
  /** On the page about one person: the way back to the list. */
  backToList: "← People I have talked to",
  /** A person's row on the list (plans/164, rule 18). "once" and "twice" are said as a person would. */
  talked: "{times, plural, one {Talked once} =2 {Talked twice} other {Talked # times}}",
  /** The same row for someone who stands somewhere with her membership: "Talked 7 times · Member". */
  talkedStanding: "{talked} · {standing}",
  /** Where a person stands with her membership, in a word or two (the founder, 16 December 2026: 'instead of "A member of yours", do just "Member"'). */
  invited: "Invited",
  joining: "Joining",
  member: "Member",
  pausedMember: "Paused member",
  /** An older phone app's line about a person: the moment of the last call stands where the mark is. */
  callsLastOn: "{calls, plural, one {# call} other {# calls}}, the last on <when></when>",
  /** What the customer has paid the host in all (plans/164, rule 23), on the page about him only. `amount`: "$420.00". */
  paid: "{name} supported me with {amount} in total",
  /** The link to the page about one person, beside a call: "Sam's page". */
  page: "{name}'s page",
  /** What a screen reader hears for a person's row in the phone apps: the name, and the row's words. "Sam Lee, Talked 7 times". */
  rowHeard: "{name}, {row}",
  /** And for the link to their host page there: "View their page: Ben Talks". */
  theirPageHeard: "{label}: {name}",

  // "My followers".
  followersTitle: "My followers",
  /** The link in the line "Hosting", the page's own count, and the line under the graph. The number is written plainly, as it always was ("1280 followers"). */
  followers: "{followers, plural, one {{followers} follower} other {{followers} followers}}",
  noFollowers: "Nobody follows you yet. People follow you from your page, and a customer follows you after a call.",
  /** A follower whose name may not be shown: none, or one that holds an email address. */
  aFollower: "A follower",
  /** The same follower inside a title: "My notes with this follower". */
  thisFollower: "this follower",
  /** `day`: "Dec 2, 2026", in her own time zone. */
  since: "Follows me since {day}",
  callsWithYou: "{calls, plural, one {# call with you, the last on {day}} other {# calls with you, the last on {day}}}",
  /** Someone who asked her for a call that has not taken place (yet). */
  askedOnly: "Has asked me for a call",
  /** A follower whose own host page is open to everyone: the marked name is the link to that page. */
  alsoHost: "Also a host: <page>{name}</page>",
  older: "Older followers",
  newer: "Newer followers",
  /** In the phone apps: the link that opens and closes her own note about a follower. */
  myNotes: "My notes",
  closeNotes: "Close my notes",

  // The line of her followers over the last days, on "Insights".
  /** The heading over it, beside "Requests · last 30 days" over the chart under it. */
  graphTitle: "{days, plural, one {Followers · last # day} other {Followers · last # days}}",
  /** In place of the graph for a host whose number was zero on every day. */
  graphNone: "Nobody follows you yet.",
  /** What a day says under the pointer: "Dec 12: 120 followers". */
  graphDay: "{day}: {followers, plural, one {{followers} follower} other {{followers} followers}}",
  /** For someone who cannot see the graph: where the line starts and ends, and its lowest and highest number. */
  graphSaid: "{days, plural, one {Followers, last # day: from {first} on {firstDay} to {last} on {lastDay}. Lowest {lowest}, highest {highest}.} other {Followers, last # days: from {first} on {firstDay} to {last} on {lastDay}. Lowest {lowest}, highest {highest}.}}",
  /** After it, one for each day on which the number changed: "Nov 27: 117." */
  graphChange: "{day}: {followers}.",

  // A customer's newest videos, for the host he books.
  /** The person's own slide beside a linked account (plans/166, rule 1). No sentence explains it (rule 3). */
  videosSlide: "Show my newest videos to hosts I book",
  /** The row's title for the host: "Sam's newest videos". */
  videosTitle: "{name}'s newest videos",
} as const;
export type PeopleWords = typeof PEOPLE_WORDS;

/** Where a person stands with a host's membership, as her list says it in a word. */
export type StandingKind = "invited" | "joining" | "member" | "paused";

/** "Invited", "Joining", "Member", "Paused member". */
export function standingSaid(words: Pick<PeopleWords, "invited" | "joining" | "member" | "pausedMember">, kind: StandingKind): string {
  return kind === "invited" ? words.invited : kind === "joining" ? words.joining : kind === "member" ? words.member : words.pausedMember;
}

/** A person's row: "Talked 7 times", and with where they stand: "Talked 7 times · Member". */
export function rowSaid(words: Pick<PeopleWords, "talked" | "talkedStanding">, times: number, standing: string | null, language: string): string {
  const talked = say(words.talked, { times }, language);
  return standing ? say(words.talkedStanding, { talked, standing }, language) : talked;
}

/**
 * "Sam supported me with $420.00 in total". Someone who paid her in two moneys reads each by itself, in the same
 * sentence: "Sam supported me with $300.00 + A$120.00 in total" (plans/182, rule 4; part 12). A plain number is
 * US cents, as it always was.
 */
export function paidSaid(words: Pick<PeopleWords, "paid">, name: string, paid: number | readonly MoneySum[], language: string): string {
  return say(words.paid, { name, amount: typeof paid === "number" ? moneyText(paid) : moneysText(paid) }, language);
}

/** "Sam's page". */
export function pageSaid(words: Pick<PeopleWords, "page">, name: string, language: string): string {
  return say(words.page, { name }, language);
}

/** "Past calls (3)". */
export function pastCallsSaid(words: Pick<PeopleWords, "pastCalls">, calls: number, language: string): string {
  return say(words.pastCalls, { calls }, language);
}

/** "1 follower", "128 followers". */
export function followersSaid(words: Pick<PeopleWords, "followers">, followers: number, language: string): string {
  return say(words.followers, { followers }, language);
}

/** "Follows me since Dec 2, 2026". `day`: written by whoever knows her time zone, in the language of this sentence. */
export function sinceSaid(words: Pick<PeopleWords, "since">, day: string, language: string): string {
  return say(words.since, { day }, language);
}

/** "2 calls with you, the last on Dec 2, 2026". */
export function callsWithYouSaid(words: Pick<PeopleWords, "callsWithYou">, calls: number, day: string, language: string): string {
  return say(words.callsWithYou, { calls, day }, language);
}

/** "Sam's newest videos". */
export function videosTitleSaid(words: Pick<PeopleWords, "videosTitle">, name: string, language: string): string {
  return say(words.videosTitle, { name }, language);
}
