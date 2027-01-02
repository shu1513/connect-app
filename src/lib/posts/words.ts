/**
 * The words of posts (plans/103-new-videos-as-posts.md), in one place, for the website and later
 * the phone apps. Plain text only.
 *
 * Nearly everything here stands in an area of its own by now (plans/171-the-app-in-your-language/03-a-hosts-way.md):
 * her videos as posts in "videos" (./video-words.ts, piece 3e); the feed, a text post's words and "Insights" in
 * "feed", "posts", "posts-refusals" and "insights" (src/lib/home/feed-words.ts, src/lib/home/text-post-words.ts,
 * ./post-refusals.ts, src/lib/home/insights-words.ts; piece 3u). The pages and the phone apps' door say them from
 * there in the reader's language. What is kept here is the English under the names it had, word for word and built
 * on those areas (not a second copy), because the check scripts read it. What "Insights" says about her members
 * and about tips are two small areas of their own ("insights-members", ./member-words.ts; "insights-web",
 * ./insights-web-words.ts; part 4, piece 4d).
 */
import { ACCOUNTS_WORDS, type AccountsWords } from "@/lib/home/accounts-words";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { FEED_WORDS, friendlyTime } from "@/lib/home/feed-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { aboutEarnedSaid, aboutTalkedSaid, earnedAmount, earnedParts, INSIGHTS_ENGLISH, INSIGHTS_WORDS, numberSaid, talkedParts, talkSaid, type InsightsSaid } from "@/lib/home/insights-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import type { MoneySum } from "@/lib/home/money";
import { say } from "@/lib/home/say";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { countSaidOf, POSTS_ENGLISH, TEXT_POST_WORDS, type PostsSaid } from "@/lib/home/text-post-words";
import { INSIGHTS_WEB_WORDS, type InsightsWebWords } from "./insights-web-words";
import { INSIGHTS_MEMBERS_WORDS, type InsightsMembersWords } from "./member-words";
import { REPORT_TERMS } from "@/lib/safety/report-sentences";
import { POST_REFUSALS } from "./post-refusals";
import { TEXT_POSTS } from "./text-rules";
import { VIDEO_WORDS, type VideoWords } from "./video-words";

export { friendlyTime };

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
  slide: (networkName: string) => say(VIDEO_WORDS.slide, { network: networkName }, "en"),
  slideOnBooked: (networkName: string) => say(VIDEO_WORDS.slideOnBooked, { network: networkName }, "en"),
  slideOn: (networkName: string) => say(VIDEO_WORDS.slideOn, { network: networkName, app: APP_NAME }, "en"),
  /**
   * Added to "Account confirmed" (the founder's decision of 8 December 2026: on from that moment, with a line telling her).
   * A screen says the two as one sentence now (`nowConfirmedWithVideos` of the area "accounts"); only a check script
   * reads this half, and a test holds the two equal.
   */
  onFromNow: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves, and hosts you book see your newest videos. You can switch that off in Hosting, under the account.`,
  /** The same in the phone app, where the slide stands under the account as well (part 3). No account is connected in the apps any more, so nobody reads it. */
  onFromNowInApp: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves, and hosts you book see your newest videos. You can switch that off under the account, here or on the website.`,
  failing: (networkName: string) => say(VIDEO_WORDS.failing, { network: networkName }, "en"),

  /** Said above a report of a video, on the report's own page: the sentence of the area "report-terms" (plans/171, part 4, piece 4g). */
  aboutVideo: REPORT_TERMS.aboutVideo,

  /** The feed on the home page: the area "feed", and three sentences other areas already say. */
  feedTitle: FEED_WORDS.title,
  feedTitleSuggested: FEED_WORDS.titleSuggested,
  suggested: FEED_WORDS.suggested,
  feedCookies: FEED_WORDS.cookies,
  /** What the green dot after a host's name on a post says, read out and under the pointer: a host's card says it too. */
  feedAvailable: HOST_CARD_WORDS.availableNow,
  feedCallNow: CALL_NOW_WORDS.callNow,
  feedBook: FEED_WORDS.book,
  feedLoading: FEED_WORDS.loading,
  feedMore: VIDEO_WORDS.more,
  feedEnd: FEED_WORDS.end,
} as const;

/**
 * A host's short text posts (plans/144-text-posts-by-hosts.md) in English, under the names the check scripts know.
 * Each entry is its area's sentence ("posts", "posts-refusals", "feed"), filled the English way.
 */
export const TEXT_WORDS = {
  boxEmpty: (firstName: string) => say(TEXT_POST_WORDS.boxEmpty, { name: firstName }, ENGLISH),
  left: (left: number) => say(TEXT_POST_WORDS.left, { count: left }, ENGLISH),
  over: (over: number) => say(TEXT_POST_WORDS.over, { count: over }, ENGLISH),
  post: TEXT_POST_WORDS.post,
  posted: TEXT_POST_WORDS.posted,
  seePost: TEXT_POST_WORDS.seePost,

  nothing: POST_REFUSALS.nothing,
  tooLong: (max: number, has: number) => say(POST_REFUSALS.tooLong, { max, has }, ENGLISH),
  webAddress: POST_REFUSALS.webAddress,
  notAllowed: say(POST_REFUSALS.notAllowed, { app: APP_NAME }, ENGLISH),
  tooMany: (most: number, hours: number) => say(POST_REFUSALS.tooMany, { most, hours }, ENGLISH),
  notNow: POST_REFUSALS.notNow,
  signedOut: POST_REFUSALS.signedOut,
  wrong: POST_REFUSALS.wrong,

  menu: FEED_WORDS.menu,
  remove: TEXT_POST_WORDS.remove,
  removeTitle: TEXT_POST_WORDS.removeTitle,
  removeWords: TEXT_POST_WORDS.removeWords,
  removeYes: TEXT_POST_WORDS.remove,
  removeNo: TEXT_POST_WORDS.removeNo,
  removed: TEXT_POST_WORDS.removed,
  removedKept: TEXT_POST_WORDS.removedKept,
  notRemoved: TEXT_POST_WORDS.notRemoved,

  waiting: TEXT_POST_WORDS.waiting,
  /** What stands before the founder's few words on a post that was taken down. A copy of the phone app from before piece 3u writes the two one after the other. */
  takenDown: say(TEXT_POST_WORDS.takenDown, { app: APP_NAME, note: "" }, ENGLISH),
  onlyYou: TEXT_POST_WORDS.onlyYou,
} as const;

/**
 * The count beside "Post": nothing while nothing is written, then how many characters are left ("482 left"), red
 * from 20 left down, and past the end how many are too many ("3 over"). `has` is the length by the server's reading.
 * `said`: the area "posts" in the reader's language (English when left out).
 */
export function countWords(has: number, max: number = TEXT_POSTS.wordsMax, said: PostsSaid = POSTS_ENGLISH): { words: string; red: boolean } | null {
  return countSaidOf(has, max, TEXT_POSTS.countRedFrom, said);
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
 * One part of the line over the graph on "Insights": what kind of number it is, the number itself (`value`: the
 * seconds she talked, the cents she earned, how many members she has, the cents they pay for a month), and the
 * amount and its word in English, as a copy of the phone app from before piece 3u writes them one after the other
 * ("9 hours 30 minutes" + "talked"). A screen of today asks `totalSaid` for the part as a sentence.
 *
 * `sums`: for the two kinds that are money, the amount in each money by itself (plans/182-a-hosts-own-currency.md,
 * rule 4; part 12), the money of her price today first. `amount` is all of them as one text ("$80.00 + A$40.00"),
 * and `value` the cents of the first: for a host with one money, the number it always was. A part without `sums`
 * is in US dollars.
 */
export type TotalPart = { kind: "talked" | "earned" | "members" | "aMonth"; amount: string; word: string; value: number; sums?: MoneySum[] };

/** The English word after an amount ("talked", "earned"): what is left of the area's sentence without its amount. */
const wordAfter = (sentence: string, values: Record<string, string | number> = {}): string =>
  sentenceParts(sentence, { ...values, amount: "" }, {}, ENGLISH)
    .filter((part): part is string => typeof part === "string")
    .join("")
    .trim();

/** "talked" and "earned", for a copy of the phone app from before piece 3u, which writes an amount and then its word. */
export const AMOUNT_WORDS = { talked: wordAfter(INSIGHTS_WORDS.talked), earned: wordAfter(INSIGHTS_WORDS.earned) } as const;

/**
 * The words of "Insights" about her members, in English under the names they had, each what is left of its area's
 * sentence without its amount (the area "insights-members", ./member-words.ts): what a copy of the phone app from
 * before piece 3u writes after an amount. A screen of today asks `totalSaid` for the part as a sentence.
 *
 * After what she talked and earned (the founder's wording, 23 December 2026): "12 members · $300.00 a month". The
 * members she has right now, and what they pay for a month added up: three members at $100.00 each are "$300.00
 * a month". Neither part is there for a host without a member.
 */
export const RESULT_WORDS = {
  members: (count: number) => wordAfter(INSIGHTS_MEMBERS_WORDS.members, { count }),
  aMonth: wordAfter(INSIGHTS_MEMBERS_WORDS.aMonth),
} as const;

/**
 * The sentences of "Insights" that are not the area "insights": about her members (the area "insights-members"),
 * and about tips (the area "insights-web"), each as said to the reader. `tips` is handed in by the website's page
 * alone. The phone apps' door never reads that area: it says the line that names tips only while the founder's
 * switch for tips in the apps is on, and then in English, as it always was there. English when nothing is handed in.
 */
export type TotalsMore = { members: InsightsMembersWords; tips?: InsightsWebWords };
const MORE_ENGLISH: TotalsMore = { members: INSIGHTS_MEMBERS_WORDS, tips: INSIGHTS_WEB_WORDS };

/** What she talked, as a part of that line. Null with nothing to say: never "0 minutes talked". */
export function talkedTotal(seconds: number): TotalPart | null {
  const amount = talkSaid(seconds);
  return amount ? { kind: "talked", amount, word: AMOUNT_WORDS.talked, value: seconds } : null;
}

/** What she earned, as a part of that line: her sums by money, the money of her price today first. Null with nothing to say: never "$0.00 earned". */
export function earnedTotal(sums: readonly MoneySum[]): TotalPart | null {
  const shown = sums.filter((one) => one.cents > 0);
  const amount = earnedAmount(shown);
  return amount === null ? null : { kind: "earned", amount, word: AMOUNT_WORDS.earned, value: shown[0].cents, sums: shown };
}

/** One part of the line as a sentence in the reader's language, its amount to stand out: "9 hours 30 minutes talked". */
export function totalSaid(part: TotalPart, said: InsightsSaid = INSIGHTS_ENGLISH, more: TotalsMore = MORE_ENGLISH): SentencePart[] {
  if (part.kind === "talked") return talkedParts(part.value, said) ?? [];
  if (part.kind === "earned") return earnedParts(part.sums ?? part.value, said) ?? [];
  // "$300.00 a month": the money as it is written everywhere.
  if (part.kind === "aMonth") return sentenceParts(more.members.aMonth, { amount: part.amount }, {}, said.language);
  // "12 members": the number stands inside the sentence, so it is written the way of the language that sentence is said in.
  const written = sentenceLanguage(more.members.members, INSIGHTS_MEMBERS_WORDS.members, said.language);
  return sentenceParts(more.members.members, { amount: numberSaid(part.value, written), count: part.value }, {}, said.language);
}

/**
 * What the "i" at the end of the line over the graph opens (the founder, 23 December 2026): one short line for each
 * part that is on the line, in the line's own order, with her own numbers in it and no general definition (the
 * founder, the same day). "Earned" is her share after the fees; "a month" is what her members pay, before them:
 * the two are not to be added. "tips included" is said only while tips are switched on (in the phone apps: on for
 * the apps; a tip is never named there otherwise). Empty with no part to explain: then there is no "i".
 *
 * `said`: the area "insights" in the reader's language (English when left out). `more`: the lines that name her
 * members or tips, as said to the reader (`TotalsMore`).
 */
export function totalsAbout(parts: ReadonlyArray<TotalPart>, days: number, tips: boolean, said: InsightsSaid = INSIGHTS_ENGLISH, more: TotalsMore = MORE_ENGLISH): string[] {
  const of = (kind: TotalPart["kind"]) => parts.find((one) => one.kind === kind) ?? null;
  const [talked, earned, aMonth, members] = [of("talked"), of("earned"), of("aMonth"), of("members")];
  const about = more.members;
  // The time she talked stands INSIDE its sentence, so it follows it: English while the sentence still waits.
  const talkedWithMembers = (seconds: number): string | null => {
    const amount = talkSaid(seconds, sentenceLanguage(about.aboutTalked, INSIGHTS_MEMBERS_WORDS.aboutTalked, said.language) === said.language ? said : INSIGHTS_ENGLISH);
    return amount === null ? null : say(about.aboutTalked, { amount }, said.language);
  };
  // The line that names tips: the website's page hands its sentence in; anyone else gets it in English (the apps'
  // door, which asks for it only while tips are switched on for the apps).
  const earnedWithTips = (amount: string): string => (more.tips ? say(more.tips.aboutEarnedTips, { amount, days }, said.language) : say(INSIGHTS_WEB_WORDS.aboutEarnedTips, { amount, days }, ENGLISH));
  return [
    talked ? (members ? talkedWithMembers(talked.value) : aboutTalkedSaid(talked.value, said)) : null,
    earned ? (tips ? earnedWithTips(earned.amount) : aboutEarnedSaid(earned.sums ?? earned.value, days, said)) : null,
    aMonth && members ? say(about.aboutAMonth, { count: members.value, amount: aMonth.amount }, said.language) : null,
  ].flatMap((one) => one ?? []);
}
