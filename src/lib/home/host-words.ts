/**
 * What a host's public page says to someone who looks at it, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2e): the page that is not there, "Follow",
 * the box of a time she keeps for the reader, "Available now", the heading over her calendar and the notes in
 * its place when nothing can be asked, her call lengths, and the links at the foot of the page.
 *
 * The month calendar of her open times has its own sentences (./open-times-words.ts), because other screens
 * draw it too. What the page shows of other parts of the plan is not here: the request under a chosen time,
 * "Call now" and its price, her posts, a membership.
 *
 * Sentences only. The functions that pick and fill one stand below the list.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { say } from "./say";

export const HOST_WORDS = {
  // A page that does not exist, or is not open to this person: the same words for both, so nothing is given away.
  notFound: "Not found",
  /** Under it, in the phone apps. */
  notHere: "There is no page here, or it is not open at the moment.",
  /** At the top of her page in the phone apps, to a person whose own account is paused: they may look, and no more. */
  pausedHere: "Your account is paused. You can look at this page, but you cannot follow a host or ask for a call.",

  // Following her. The screens about following are another area's.
  follow: "Follow",
  following: "Following",
  unfollow: "Unfollow",
  /** What the website's two buttons say when the mouse rests on them. */
  followHint: "See on my home page when {name} is available now",
  unfollowHint: "Stop following {name}",
  /** The phone apps: hands her page's address to the phone's own way of sharing. */
  share: "Share this page",

  // A time she keeps for the person looking (plans/56): a box at the top of her page.
  keptTitle: "{host} has kept a time for you",
  keptWords: "Nobody else can ask for it. When you book it, the call is fixed at once: {host} has already said yes.",
  keptBook: "Book this time",
  /** Under a time she proposed in place of a request, which expires. The reader's own device writes the moment where the mark stands. */
  keptUntil: "Kept for me until <until></until>.",

  // She can take a call right away.
  availableNow: "Available now",
  /** Over the lengths to choose from, for a call right away with a host who does not charge. */
  nowLength: "Length",
  /** The phone apps' button for one such length: "Call now: 30 minutes, $40.00". */
  callNowLength: "Call now: {choice}",

  // Asking for a call at a time: the heading over her calendar. The founder, 18 December 2026: "Book a one-on-one call with Maya".
  askTitle: "Book a one-on-one call with {name}",
  /** The same heading under "Available now": this is the second way. */
  askLater: "Or ask for a call later",
  /** And under a member's own calendar. */
  askOrdinary: "Or ask the ordinary way, at the regular price",
  /** In the calendar's place: she takes no calls now (paused, away, switched off). */
  notTakingNow: "{name} is not taking calls at the moment.",
  /** She cannot be paid yet. */
  notTakingYet: "{name} is not taking calls yet.",
  /** She has hours, and none of them is open for the chosen length. */
  noTimes: "There are no open times for this length right now. Please look again later.",
  /**
   * A host who only takes calls from people with a confirmed ID: the first sentence of the box where someone who
   * has not confirmed theirs asks for a call (plans/200-confirm-id-where-you-book.md, decision 2). Until that plan
   * it stood above her calendar for everyone, with a link "Confirm mine".
   */
  verifiedOnly: "{name} only takes calls from people who have confirmed their ID.",
  /** Over her call lengths. */
  callLength: "Call length",
  /** One length with its price, where the two are said in one line: "30 minutes, $40.00". */
  lengthChoice: "{length}, {price}",

  // The links under her calendar and at the foot of the page. Where each leads is another area's.
  notify: "Notify me when a time opens",
  report: "Report this page",
  block: "Block {name}",
} as const;

/**
 * The heading over the calendar of her open times: "Book a one-on-one call with Maya". Under a member's own
 * calendar, or under "Available now", it says what this second way is.
 */
export function askTitleSaid(words: typeof HOST_WORDS, member: boolean, availableNow: boolean, name: string, language: string): string {
  return member ? words.askOrdinary : availableNow ? words.askLater : say(words.askTitle, { name }, language);
}

/**
 * Why nothing can be asked for, when nothing can: she takes no calls now, or charges while payments are switched
 * off. Null when she can be asked, which she can be before Stripe has approved her payout account (plans/176, part 2).
 */
export function notTakingSaid(words: typeof HOST_WORDS, name: string, offer: { takesRequests: boolean } | null, chosen: number | null, language: string): string | null {
  if (!offer || !chosen) return say(words.notTakingNow, { name }, language);
  return offer.takesRequests ? null : say(words.notTakingYet, { name }, language);
}

/** One length in a list to choose from, with its price: "30 minutes, $40.00". Both are handed in as they are written for this reader. */
export function lengthChoiceSaid(words: typeof HOST_WORDS, length: string, price: string, language: string): string {
  return say(words.lengthChoice, { length, price }, language);
}
