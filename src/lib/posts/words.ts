/**
 * The words of posts (plans/103-new-videos-as-posts.md), in one place, for the website and later
 * the phone apps. Plain text only: nothing here imports anything but the app's name, the numbers of a text post
 * and the sentences of her videos and of the button that connects an account.
 */
import { ACCOUNTS_WORDS, type AccountsWords } from "@/lib/home/accounts-words";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { TEXT_POSTS } from "./text-rules";
import { VIDEO_WORDS, type VideoWords } from "./video-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";

/**
 * The half about her videos shown as posts stands in the area "videos" now (./video-words.ts;
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e), and her page, her Hosting page and the phone
 * apps' door say it from there in the reader's language. Those entries are kept here in English, word for word,
 * under the names they had: the check scripts and the feed (piece 3u of that plan) still read them.
 */
export const POST_WORDS = {
  /** The section on a host's page. */
  title: (name: string) => say(VIDEO_WORDS.title, { name }, "en"),
  /** Said once under the section's title (choice C4): the player is only loaded when a person presses play. */
  cookies: (networkName: string) => say(VIDEO_WORDS.cookies, { network: networkName }, "en"),
  play: (words: string) => say(VIDEO_WORDS.play, { words }, "en"),
  more: VIDEO_WORDS.more,
  report: VIDEO_WORDS.report,
  hide: VIDEO_WORDS.hide,
  showAgain: VIDEO_WORDS.showAgain,
  hiddenNote: VIDEO_WORDS.hiddenNote,
  /** Said in the phone apps only, where "Hide" still stands under each video. On the website it is behind the "…". */
  ownNote: VIDEO_WORDS.ownNote,
  hiddenDone: say(VIDEO_WORDS.hiddenDone, { app: APP_NAME }, "en"),
  shownDone: VIDEO_WORDS.shownDone,
  /** "Show again" on a video whose title holds a refused word by now. */
  heldDone: say(VIDEO_WORDS.heldDone, { app: APP_NAME }, "en"),

  /** The host's slide, under a confirmed account on her Hosting page. */
  slide: (networkName: string) => say(VIDEO_WORDS.slide, { network: networkName, app: APP_NAME }, "en"),
  slideOn: (networkName: string) => say(VIDEO_WORDS.slideOn, { network: networkName, app: APP_NAME }, "en"),
  /**
   * Added to "Account confirmed" (the founder's decision of 8 December 2026: on from that moment, with a line telling her).
   * A screen says the two as one sentence now (`nowConfirmedWithVideos` of the area "accounts"); only a check script
   * reads this half, and a test holds the two equal.
   */
  onFromNow: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves. You can switch that off below, under the account.`,
  /** The same in the phone app, where the slide stands under the account as well (part 3). No account is connected in the apps any more, so nobody reads it. */
  onFromNowInApp: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves. You can switch that off under the account, here or on the website.`,
  failing: (networkName: string) => say(VIDEO_WORDS.failing, { network: networkName }, "en"),

  // plans/171, part 4: said above a report of a video, on the report's own page.
  aboutVideo: "Tell us what is wrong with this video. Only our team reads this.",

  /** The feed on the home page. */
  feedTitle: "New from my hosts",
  /** The feed's heading when every card in it is a suggested host's (the person follows nobody yet, or their hosts published nothing). */
  feedTitleSuggested: "New from hosts I might like",
  /** The mark on the card of a host the person does not follow (C15). Never why she is suggested. */
  suggested: "Suggested",
  feedCookies: "Playing loads the network's own player, which sets its own cookies.",
  /** What the green dot after a host's name on a post says, read out and under the pointer. */
  feedAvailable: "Available now",
  feedCallNow: "Call now",
  feedBook: "Book a call",
  feedLoading: "Loading more…",
  feedMore: "Show more",
  feedEnd: "That is everything new from your hosts.",
} as const;

/**
 * The words of a host's short text posts (plans/144-text-posts-by-hosts.md, "The words on the screen"). The numbers
 * in them are handed in from src/lib/posts/text-rules.ts.
 */
export const TEXT_WORDS = {
  /**
   * The line on her own page and on her home page, beside her photo. Only she sees it. The grey words in the empty line are all it says
   * (the founder, 17 December 2026: nobody should have to read text to use a screen); a rule is said when she breaks it.
   */
  boxEmpty: (firstName: string) => `What's new, ${firstName}?`,
  /** The count beside "Post", once she has typed (`countWords`). */
  left: (left: number) => `${left} left`,
  over: (over: number) => `${over} over`,
  post: "Post",
  posted: "Posted. Your followers see it on their home page.",
  /** After that sentence on her home page, where her own post does not stand: the way to it on her page. */
  seePost: "See my post",

  /** When it is not posted. */
  nothing: "Write something first.",
  tooLong: (max: number, has: number) => `A post can be up to ${max} characters. This one has ${has}.`,
  webAddress: "Your post was not posted. Posts cannot hold web addresses. If yours has none, check that a space follows every full stop.",
  /** The sentence a message gets (src/lib/conversations/words.ts), with "post". */
  notAllowed: `Your post was not posted. It has words that ${APP_NAME} does not allow. Please take them out and post again.`,
  tooMany: (most: number, hours: number) => `You have posted ${most} times in the last ${hours} hours. Please try again later.`,
  /** The support address follows it. */
  stopped: "You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake.",
  /** The plan has no sentence for these: a press from a page that was open while something changed. */
  notNow: "You cannot post at the moment.",
  signedOut: "You are not signed in any more. Copy what you wrote, sign in again, and then post it.",
  wrong: "We could not post that right now. Please try again in a few minutes.",

  /** When a post was written, under her name (`friendlyTime`). From the day before yesterday on, the day itself. */
  justNow: "Just now",
  minutesAgo: (minutes: number) => (minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`),
  hoursAgo: (hours: number) => (hours === 1 ? "1 hour ago" : `${hours} hours ago`),
  yesterday: "Yesterday",

  /** What a screen reader says for the "…" at the top right of a post. It opens "Delete" for her, "Report" for a signed-in reader. */
  menu: "More",
  /** In that menu on one of her own posts, and the box that asks first. */
  remove: "Delete",
  removeTitle: "Delete this post?",
  removeWords: "It is removed for everyone and cannot be brought back.",
  removeYes: "Delete",
  removeNo: "Keep it",
  removed: "Your post was deleted.",
  /** After "Delete" on a post that has an open report: it is gone for everyone and kept for the founder (M9). */
  removedKept: "Your post is no longer shown. Our team still has to look at it.",
  /** A press on "Delete" that changed nothing: the post is gone already, or it was hidden or taken down in the meantime. */
  notRemoved: "This made no change. Look at your posts below to see where they stand.",

  /** On her own page, on a post that three reports have hidden until the founder has looked (greyed, only she sees it). */
  waiting: "Not shown. Our team is looking at this post.",
  /** On her own page, on a post the founder took down (greyed, only she sees it). The founder's few words follow the first. */
  takenDown: `Removed by ${APP_NAME}: `,
  onlyYou: "Only I see this.",
} as const;

/**
 * The words of a host's page "Insights" (plans/161-post-results.md; the founder's name for it, 22 December 2026:
 * it was "Post results" until the followers graph came onto it). Only she ever reads them.
 */
export const RESULT_WORDS = {
  /** The page's title, and the link to it in the line "Hosting" on her home page. */
  title: "Insights",
  /** The button under her followers in the phone apps (the website's own button carries the same words). */
  share: "Share my link",
  chartTitle: (days: number) => `Requests · last ${days} days`,
  /** Over the one graph of part 5: her followers as a line, her requests as bars under it. */
  graphTitle: (days: number) => `Last ${days} days`,
  /**
   * The line right under the heading, over the graph (part 6; the founder, 23 December 2026): "9 hours 30 minutes
   * talked · $412.50 earned". Each amount stands out and its word follows it. A part with nothing to say is not
   * there: never "0 minutes talked", never "$0.00 earned".
   */
  talked: "talked",
  earned: "earned",
  /**
   * After those two (the founder's wording, 23 December 2026): "12 members · $300.00 a month". The members she has
   * right now, and what they pay for a month added up: three members at $100.00 each are "$300.00 a month". Neither
   * part is there for a host without a member.
   */
  members: (count: number) => (count === 1 ? "member" : "members"),
  aMonth: "a month",
  /** The small "i" at the end of that line: what a screen reader calls it. */
  about: "About these numbers",
  /**
   * Part 7 (the founder, 23 December 2026): the people she earned from or talked with in the graph's days, in one
   * list that can be put in two orders. Under each name "$312.40 earned · 4 hours 15 minutes talked · 9 calls"; a
   * part with nothing to say is left out.
   */
  customers: {
    // (The founder, 23 December 2026: "customers" feels too transactional; "People I talked with".)
    title: "People I talked with",
    byEarned: "Most earned",
    byTime: "Most time talked",
    member: "Member",
    calls: (count: number) => (count === 1 ? "1 call" : `${count.toLocaleString("en-US")} calls`),
    showAll: (count: number) => `Show all ${count.toLocaleString("en-US")}`,
  },
  /** Beside the total, with a small square in the bars' second colour: the requests that came from a post (F14). Not shown for none. */
  fromPosts: (count: number) => (count === 1 ? "1 from a post" : `${count} from posts`),
  /** And the requests made while she was "Available now" (F23, the founder's words). Not shown for none. */
  fromNow: (count: number) => `${count} from Available now`,
  /** A change of her price, under the graph (F20): "Dec 5 · $50.00 → $60.00 for 30 minutes". The amounts and the length are said as on her page. */
  priceLine: (day: string, was: string, now: string, length: string) => `${day} · ${was} → ${now} for ${length}`,
  /** The same for someone who cannot see the arrow. */
  priceSaid: (day: string, was: string, now: string, length: string) => `${day}: your price changed from ${was} to ${now} for ${length}`,
  /** The two orders of the list of her posts (part 5): the first is the one she sees first. */
  orderMost: "Most requests",
  orderNewest: "Newest",
  /**
   * One day of the one graph, under the pointer: "Dec 12: 120 followers, 3 requests, 2 from posts". Only the parts
   * that are drawn (`followers` is null without the line), and never "0 requests": a day without a request says
   * only its followers, and nothing at all (null) when there is no line either.
   */
  graphDay: (day: string, followers: number | null, requests: number, fromPosts: number) => {
    const parts = [followers === null ? null : `${followers.toLocaleString("en-US")} ${followers === 1 ? "follower" : "followers"}`, requests > 0 ? `${requests} ${requests === 1 ? "request" : "requests"}` : null, requests > 0 && fromPosts > 0 ? (fromPosts === 1 ? "1 from a post" : `${fromPosts} from posts`) : null].filter(Boolean);
    return parts.length > 0 ? `${day}: ${parts.join(", ")}` : null;
  },
  /**
   * The requests of the one graph in words, for someone who cannot see it: "Requests, last 30 days: 25, 14 from
   * posts, 6 from Available now.", then each day that has one: " Dec 12: 3 requests, 2 from posts."
   */
  requestsSaid: (total: number, fromPosts: number, fromNow: number, days: ReadonlyArray<{ label: string; requests: number; fromPosts: number }>) =>
    `Requests, last ${days.length} days: ${[String(total), fromPosts > 0 ? (fromPosts === 1 ? "1 from a post" : `${fromPosts} from posts`) : null, fromNow > 0 ? `${fromNow} from Available now` : null].filter(Boolean).join(", ")}.${days
      .filter((day) => day.requests > 0)
      .map((day) => ` ${day.label}: ${day.requests} ${day.requests === 1 ? "request" : "requests"}${day.fromPosts > 0 ? `, ${day.fromPosts === 1 ? "1 from a post" : `${day.fromPosts} from posts`}` : ""}.`)
      .join("")}`,
  /** Under the chart: every request sent to her in those days. */
  requests: (count: number) => `${count} ${count === 1 ? "request" : "requests"}`,
  /** Beside a dot under the chart: a day she posted. */
  dot: "Post",
  none: "No posts yet.",
  /** One day of the chart, under the pointer. */
  daySaid: (day: string, requests: number, posts: number) => `${day}: ${requests} ${requests === 1 ? "request" : "requests"}${posts > 0 ? `, ${posts} ${posts === 1 ? "post" : "posts"}` : ""}`,
  /** The whole chart in words, for someone who cannot see it: the total, then each day that has a request or a post (`daySaid`). */
  chartSaid: (days: number, requests: number, daysSaid: readonly string[]) => `Last ${days} days: ${requests} ${requests === 1 ? "request" : "requests"}.${daysSaid.map((day) => ` ${day}.`).join("")}`,
} as const;

/**
 * The count beside "Post": nothing while nothing is written, then how many characters are left ("482 left"), red
 * from 20 left down, and past the end how many are too many ("3 over"). `has` is the length by the server's reading.
 */
export function countWords(has: number, max: number = TEXT_POSTS.wordsMax): { words: string; red: boolean } | null {
  if (has <= 0) return null;
  const left = max - has;
  return left < 0 ? { words: TEXT_WORDS.over(-left), red: true } : { words: TEXT_WORDS.left(left), red: left <= TEXT_POSTS.countRedFrom };
}

/**
 * When a post was written, in friendly words: "Just now" in its first minute, then whole minutes, then whole hours
 * up to a day. A post older than 24 hours reads "Yesterday" when it was written on the day before today, by the
 * reader's own calendar (the two dates are read in the zone the code runs in, which in a browser is the reader's).
 * Null from the day before yesterday on: the page then writes the day, as it writes days everywhere. A post from a
 * moment that has not come yet (two clocks that differ) reads "Just now".
 */
export function friendlyTime(then: Date, now: Date): string | null {
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return TEXT_WORDS.justNow;
  if (minutes < 60) return TEXT_WORDS.minutesAgo(minutes);
  if (minutes < 24 * 60) return TEXT_WORDS.hoursAgo(Math.floor(minutes / 60));
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const sameDay = then.getFullYear() === yesterday.getFullYear() && then.getMonth() === yesterday.getMonth() && then.getDate() === yesterday.getDate();
  return sameDay ? TEXT_WORDS.yesterday : null;
}

/**
 * After the slide was moved: what became of it, in the reader's language. `nameKey` is her channel's @name without
 * the @. `canSignIn`: whether the sign-in is set up (while it is not there is no such button to send her to).
 * `words` and `accounts` are the areas "videos" and "accounts" in that language (English when left out).
 */
export function slideSaid(outcome: string, networkName: string, nameKey: string, canSignIn = true, words: VideoWords = VIDEO_WORDS, accounts: Pick<AccountsWords, "connect"> = ACCOUNTS_WORDS, language: string = "en"): string {
  const sentencesOf = (of: VideoWords): Record<string, string> => ({
    on: of.slideNowOn,
    off: of.slideNowOff,
    sign_in: canSignIn ? of.slideSignIn : of.slideSignInClosed,
    gone: of.slideGone,
    taken: of.slideTaken,
  });
  const known = Object.hasOwn(sentencesOf(words), outcome);
  const sentence = known ? sentencesOf(words)[outcome] : words.slideFailed;
  // The button's name stands INSIDE the sentence, so it follows it: English while the sentence still waits.
  const whole = sentenceLanguage(sentence, known ? sentencesOf(VIDEO_WORDS)[outcome] : VIDEO_WORDS.slideFailed, language as Language) === language;
  const values = { network: networkName, app: APP_NAME, name: nameKey, button: whole ? say(accounts.connect, { network: networkName }, language) : say(ACCOUNTS_WORDS.connect, { network: networkName }, ENGLISH) };
  return say(sentence, values, language);
}

/** The same in English, under the name it had: the check scripts read it. */
export function slideWords(outcome: string, networkName: string, nameKey: string, canSignIn = true): string {
  return slideSaid(outcome, networkName, nameKey, canSignIn);
}

/**
 * What the "i" at the end of the line over the graph opens (the founder, 23 December 2026): one short line for each
 * part that is on the line, in the line's own order, with her own numbers in it and no general definition (the
 * founder, the same day). "Earned" is her share after the fees; "a month" is what her members pay, before them:
 * the two are not to be added. "tips included" is said only while tips are switched on (in the phone apps: on for
 * the apps; a tip is never named there otherwise). Empty with no part to explain: then there is no "i".
 */
export function totalsAbout(parts: ReadonlyArray<{ amount: string; word: string }>, days: number, tips: boolean): string[] {
  const amountOf = (...words: string[]) => parts.find((one) => words.includes(one.word))?.amount ?? null;
  const [talked, earned, aMonth, members] = [amountOf(RESULT_WORDS.talked), amountOf(RESULT_WORDS.earned), amountOf(RESULT_WORDS.aMonth), amountOf(RESULT_WORDS.members(1), RESULT_WORDS.members(2))];
  return [
    talked ? `Talked: ${talked} in your calls${members ? ", members' calls included" : ""}.` : null,
    earned ? `Earned: ${earned} received in these ${days} days${tips ? ", tips included" : ""}, after fees.` : null,
    aMonth && members ? `A month: your ${members === "1" ? "member pays" : `${members} members pay`} ${aMonth} each month, before fees.` : null,
  ].flatMap((one) => one ?? []);
}
