/**
 * The plain logic of a host's new videos as posts in the app (plans/103-new-videos-as-posts.md, part 3):
 * checking the server's answers, which player the app may show inside itself, where a touch inside the
 * player may lead, and how the home feed grows.
 */
import type { AppFeed, AppFeedCard, AppFeedMore, AppFeedTextCard, AppPosts, AppTextPost, AppVideo, AppVideos, AppVideosSlide, AppWriteBox } from "../../../src/lib/app-door/types";

/** A card of the feed: a host's video, or one of her short text posts (plans/144-text-posts-by-hosts.md, part 4). */
export type AnyCard = AppFeedCard | AppFeedTextCard;
/** The number of the post a card shows. */
export const cardId = (card: AnyCard): string => ("text" in card ? card.text.id : card.video.id);

/**
 * When a post of the home feed counts as seen (plans/161-post-results.md, R1), as on the website: at least half of
 * it in sight for one second. `atOnce`: how many posts one signal names at most. `gatherMs`: how long posts are
 * gathered before a signal goes.
 */
export const SEEN = { part: 0.5, ms: 1000, atOnce: 10, gatherMs: 500 } as const;
/**
 * Whether at least half of a card is inside the page's own window on the screen. A card taller than twice the
 * window can never be half in sight: it counts while it fills the window.
 */
export function halfInSight(card: { y: number; height: number }, view: { top: number; bottom: number }): boolean {
  const room = view.bottom - view.top;
  if (!(card.height > 0) || !(room > 0)) return false;
  const inSight = Math.min(card.y + card.height, view.bottom) - Math.max(card.y, view.top);
  return inSight >= Math.min(card.height * SEEN.part, room);
}

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isId = (value: unknown): value is string => isText(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const isHandle = (value: unknown): value is string => isText(value) && /^[A-Za-z0-9_-]{1,80}$/.test(value);
const isHttps = (value: unknown): value is string => isText(value) && /^https:\/\/[^\s]+$/.test(value);

/** The app's own name at both stores (app.json). The player is told this name, as YouTube asks of an app that shows its player. */
export const APP_ID = "app.connect.mobile";
/** The address the page around the player stands at: nothing is ever fetched from it. It is what the player is told as the place that shows it. */
export const PLAYER_BASE = `https://${APP_ID}/`;

/**
 * The players the app shows inside itself: YouTube's, in its form without cookies before play. A player this copy
 * of the app does not know (a network that came later) is not shown inside the app: play then opens the video's own page.
 */
const PLAYERS = [/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}\?[A-Za-z0-9=&_-]*$/];
/** The players' own sites: what the player loads from its own site is part of the player. */
const OWN = /^https:\/\/www\.youtube-nocookie\.com\//;
/** The sites a touch inside the player may open in the phone's browser: the networks' own. Anything else is not opened at all. */
const OUTSIDE = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)(\/|$)/;

/** A video whose player is one the app knows has its own page at that network: its address never leads anywhere else. */
const fits = (player: string, address: string): boolean => !PLAYERS.some((known) => known.test(player)) || OUTSIDE.test(address);

/** One video, whole. Its picture is always the path of its own id: no other address is ever asked for a picture. */
export function isVideo(value: unknown): value is AppVideo {
  return isThing(value) && isId(value.id) && isText(value.network) && isText(value.words) && isMoment(value.publishedAt) && typeof value.hidden === "boolean" && value.picture === `/posts/${value.id}/picture` && isHttps(value.player) && isHttps(value.address) && isText(value.play) && fits(value.player, value.address);
}

/** The videos on a host's page. */
export function isVideos(value: unknown): value is AppVideos {
  if (!isThing(value) || !isText(value.title) || !isText(value.note) || !Number.isInteger(value.shownFirst) || (value.shownFirst as number) < 1 || !isText(value.more)) return false;
  if (typeof value.own !== "boolean" || !isTextOrNull(value.report) || !isText(value.hide) || !isText(value.showAgain) || !isText(value.hiddenNote)) return false;
  // A hidden video is only ever sent to the host herself.
  return Array.isArray(value.list) && value.list.every((one) => isVideo(one) && (value.own === true || !one.hidden));
}

/**
 * A host's short text post, whole (plans/144, part 4). Its words are shown as plain text, never read as anything
 * else. `takenDown` and `waiting` are only ever set on her own page.
 */
export function isTextPost(value: unknown): value is AppTextPost {
  return isThing(value) && isId(value.id) && isText(value.words) && value.words.length <= 4000 && isMoment(value.publishedAt) && isTextOrNull(value.takenDown) && typeof value.waiting === "boolean";
}

const isCardHost = (host: unknown): boolean => isThing(host) && isHandle(host.handle) && isText(host.name) && isTextOrNull(host.photoId) && isText(host.price);

/** A text post as a card of the feed: one that everyone may see, of a host the person follows (never a suggestion). */
export const isFeedTextCard = (value: unknown): value is AppFeedTextCard =>
  isThing(value) && value.video === undefined && value.suggested === undefined && isTextPost(value.text) && value.text.takenDown === null && !value.text.waiting && isCardHost(value.host);

/** A card of the feed, of either kind. */
export const isAnyCard = (value: unknown): value is AnyCard => (isThing(value) && value.text !== undefined ? isFeedTextCard(value) : isFeedCard(value));

/** A card of the feed. A hidden video is never in a feed. */
export const isFeedCard = (value: unknown): value is AppFeedCard =>
  isThing(value) && value.text === undefined && isVideo(value.video) && !value.video.hidden && (value.suggested === undefined || isTextOrNull(value.suggested)) && isThing(value.host) && isHandle(value.host.handle) && isText(value.host.name) && isTextOrNull(value.host.photoId) && isText(value.host.price);

/** The home feed. */
export function isFeed(value: unknown): value is AppFeed {
  if (!isThing(value) || !isText(value.title) || !isText(value.note) || !Number.isInteger(value.atATime) || (value.atATime as number) < 1 || (value.atATime as number) > 10) return false;
  if (!isText(value.report) || !isText(value.callNow) || !isText(value.book) || !isText(value.loading) || !isText(value.end) || !isText(value.more)) return false;
  if (!Array.isArray(value.rest) || !value.rest.every(isId) || !Array.isArray(value.hosts) || !value.hosts.every(isHandle) || !Array.isArray(value.available) || !value.available.every(isHandle)) return false;
  if (value.suggestedHosts !== undefined && (!Array.isArray(value.suggestedHosts) || !value.suggestedHosts.every(isHandle))) return false;
  // (Sent with text posts, plans/144, part 4: a server from before them sends neither.)
  if (value.videoHosts !== undefined && (!Array.isArray(value.videoHosts) || !value.videoHosts.every(isHandle))) return false;
  if (value.menu !== undefined && !isText(value.menu)) return false;
  return Array.isArray(value.cards) && value.cards.every(isAnyCard);
}

/** The feed's next cards. */
export function isFeedMore(value: unknown): value is AppFeedMore {
  return isThing(value) && Array.isArray(value.cards) && value.cards.every(isAnyCard);
}

/** The line a host writes a post in. */
export function isWriteBox(value: unknown): value is AppWriteBox {
  if (!isThing(value) || !isText(value.name) || !isTextOrNull(value.photoId) || !isText(value.ask) || !isText(value.post) || !isText(value.left) || !isText(value.over) || !isTextOrNull(value.closed)) return false;
  if (!Number.isInteger(value.max) || (value.max as number) < 1 || (value.max as number) > 4000 || !Number.isInteger(value.redFrom) || (value.redFrom as number) < 0) return false;
  if (!(value.idNeeded === null || (isThing(value.idNeeded) && isText(value.idNeeded.line) && isTextOrNull(value.idNeeded.button)))) return false;
  return value.see === null || (isThing(value.see) && isText(value.see.label) && isHandle(value.see.handle));
}

/**
 * A host's posts on her page, videos and text posts in one list (plans/144, part 4). A hidden video, a post that
 * waits and one that was taken down are only ever sent to the host herself, and so are "Delete" and the line.
 */
export function isPosts(value: unknown): value is AppPosts {
  if (!isThing(value) || !isText(value.title) || !isTextOrNull(value.note) || !isText(value.more) || !isTextOrNull(value.next) || typeof value.own !== "boolean" || !isTextOrNull(value.report)) return false;
  if (!isText(value.menu) || !isText(value.hide) || !isText(value.showAgain) || !isText(value.hiddenNote) || !isText(value.waiting) || !isText(value.takenDown) || !isText(value.onlyYou)) return false;
  const remove = value.remove;
  if (!(remove === null || (isThing(remove) && isText(remove.label) && isText(remove.title) && isText(remove.words) && isText(remove.yes) && isText(remove.no)))) return false;
  if (!(value.write === null || isWriteBox(value.write))) return false;
  if (value.own !== true && (remove !== null || value.write !== null)) return false;
  // How each of her own posts did (plans/161, part 4): only ever on her own page; a server from before it sends none.
  const results = value.results;
  if (results !== undefined && !(value.own === true && isThing(results) && Object.values(results).every(isText))) return false;
  // Where "Show more" goes on from: a moment and a post's number, as the server wrote it.
  if (value.next !== null && !/^\d{1,15}_[0-9a-f-]{36}$/i.test(value.next as string)) return false;
  return (
    Array.isArray(value.list) &&
    value.list.every((one) => {
      if (!isThing(one)) return false;
      if (one.text !== undefined) return one.video === undefined && isTextPost(one.text) && (value.own === true || (one.text.takenDown === null && !one.text.waiting));
      return isVideo(one.video) && (value.own === true || !one.video.hidden);
    })
  );
}

/**
 * The start of a post on one line, for the box that asks before "Delete": so that she sees which post it is
 * (the website's `firstWords` in src/lib/posts/text-rules.ts; post-rules.test.ts holds the two together).
 */
export function firstWords(words: string, most = 80): string {
  const letters = Array.from(words.replace(/\s+/g, " "));
  return letters.length <= most ? letters.join("") : `${letters.slice(0, most).join("").trimEnd()}…`;
}

/**
 * The words she typed as the server keeps them, and how long they are: the reading of the website's line
 * (`readWords` and `lengthOf` in src/lib/posts/text-rules.ts, which the app cannot load; post-rules.test.ts holds
 * the two against each other). Only for the count beside "Post": what is posted is decided by the server.
 */
export function postLength(typed: string): number {
  const words = typed
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/[^\S\n]/g, " ")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return /[^\p{Cf}\s]/u.test(words) ? Array.from(words).length : 0;
}

/** The count beside "Post": nothing while nothing is written, then "482 left" (red near the end), then "3 over". */
export function postCount(typed: string, box: Pick<AppWriteBox, "max" | "redFrom" | "left" | "over">): { words: string; red: boolean } | null {
  const has = postLength(typed);
  if (has <= 0) return null;
  const left = box.max - has;
  return left < 0 ? { words: `${-left} ${box.over}`, red: true } : { words: `${left} ${box.left}`, red: left <= box.redFrom };
}

/**
 * When a post was written, in friendly words, as the website says it: "Just now", whole minutes, whole hours up to
 * a day, "Yesterday" for the day before today by the phone's own calendar. Null from the day before yesterday on:
 * the day itself is then written.
 */
export function friendlyTime(then: Date, now: Date): string | null {
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  if (minutes < 24 * 60) return Math.floor(minutes / 60) === 1 ? "1 hour ago" : `${Math.floor(minutes / 60)} hours ago`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return then.getFullYear() === yesterday.getFullYear() && then.getMonth() === yesterday.getMonth() && then.getDate() === yesterday.getDate() ? "Yesterday" : null;
}

/** The slide under a confirmed account. */
export const isVideosSlide = (value: unknown): value is AppVideosSlide => isThing(value) && isText(value.label) && typeof value.on === "boolean" && isText(value.words) && isTextOrNull(value.failing);

/**
 * The small page the app shows the player in, or null for a player it does not show inside itself. The page holds
 * the network's player and nothing else, and tells it no more than the app's name.
 */
export function playerPage(player: string): string | null {
  if (!PLAYERS.some((one) => one.test(player))) return null;
  const address = player.replace(/&/g, "&amp;");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}</style></head><body><iframe src="${address}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
}

/**
 * What becomes of an address the player's window is asked to go to. "stay": it is the window's own page, or a part
 * inside the player. "outside": a touch on the network's own name or title; it opens in the phone's browser, and the
 * window stays where it is. "no": anything else is not opened anywhere.
 */
export function playerMove(address: string, topFrame: boolean): "stay" | "outside" | "no" {
  if (address === PLAYER_BASE || address === "about:blank" || address === "about:srcdoc") return "stay";
  // The player itself. (An Android phone does not say which part of the page asks, so this is decided by the address alone.)
  if (OWN.test(address)) return "stay";
  // (An iPhone says when it is a part inside the page that asks: those are the player and what it loads itself.)
  if (!topFrame) return /^https:\/\//.test(address) || address.startsWith("about:") ? "stay" : "no";
  return OUTSIDE.test(address) ? "outside" : "no";
}

/** The numbers of the posts to ask for next. */
export const nextIds = (rest: readonly string[], atATime: number): string[] => rest.slice(0, Math.max(1, Math.min(atATime, 10)));

/**
 * The feed after more cards came: they stand after the ones already there (none twice), and what was asked for is
 * no longer waiting, whether or not it came (a post that may no longer be seen simply does not come).
 */
export function withMore(now: { cards: AnyCard[]; rest: string[] }, asked: readonly string[], got: readonly AnyCard[]): { cards: AnyCard[]; rest: string[] } {
  const have = new Set(now.cards.map(cardId));
  const gone = new Set(asked);
  const fresh: AnyCard[] = [];
  for (const card of got) {
    // Only what was asked for, and each once.
    if (!gone.has(cardId(card)) || have.has(cardId(card))) continue;
    have.add(cardId(card));
    fresh.push(card);
  }
  return { cards: [...now.cards, ...fresh], rest: now.rest.filter((id) => !gone.has(id)) };
}

/**
 * The cards that may be on the screen now: only those the newest answer still knows. A card stays when its
 * host is still named and its video is still among the answer's cards or the numbers that wait. So a video
 * its host has hidden since, or a host who blocked the person since, leaves the screen with the next answer.
 *
 * One exception: the server's list ends after `FEED_FULL` videos. When the newest answer is that long, a
 * video missing from it may only have fallen behind newer ones (or behind a host who became available now),
 * so nothing can be told from its absence and the card stays while its host is named.
 *
 * A text post does not get that exception (plans/144, part 4, the website's rule): it stays only while the newest
 * answer knows it, so one she deleted, or that was hidden or taken down, leaves a full feed with the next answer
 * too. Nor does a video of a host who has no video in the newest answer at all (`videoHosts`): she is named only
 * for her text posts, so her videos are gone, not fallen behind.
 */
export const FEED_FULL = 100;
export const cardsNow = (
  cards: readonly AnyCard[],
  newest: { cards: readonly AnyCard[]; rest: readonly string[]; hosts: readonly string[]; suggestedHosts?: readonly string[]; videoHosts?: readonly string[] },
): AnyCard[] => {
  const named = new Set(newest.hosts);
  const known = new Set([...newest.cards.map(cardId), ...newest.rest]);
  const whole = known.size < FEED_FULL;
  // (A server from before text posts does not say who has videos: every named host then has.)
  const withVideos = newest.videoHosts ? new Set(newest.videoHosts) : named;
  // Who is a suggested host is read from the newest answer too (an older server does not say: the card's own mark
  // then stands). A suggested host has one video in the feed, near its start, so hers must always be known; and
  // a host the person has followed since loses the word "Suggested".
  const suggestedNow = newest.suggestedHosts ? new Set(newest.suggestedHosts) : null;
  const isSuggested = (card: AnyCard) => !("text" in card) && (suggestedNow ? suggestedNow.has(card.host.handle) : Boolean(card.suggested));
  return cards
    .filter((card) => named.has(card.host.handle) && (known.has(cardId(card)) || (!whole && !("text" in card) && withVideos.has(card.host.handle) && !isSuggested(card))))
    .map((card) => (!("text" in card) && card.suggested && !isSuggested(card) ? { ...card, suggested: null } : card));
};
