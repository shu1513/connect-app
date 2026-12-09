/**
 * The plain logic of a host's new videos as posts in the app (plans/103-new-videos-as-posts.md, part 3):
 * checking the server's answers, which player the app may show inside itself, where a touch inside the
 * player may lead, and how the home feed grows.
 */
import type { AppFeed, AppFeedCard, AppFeedMore, AppVideo, AppVideos, AppVideosSlide } from "../../../src/lib/app-door/types";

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

/** A video whose player is one the app knows has its own page at that network: "Watch on YouTube" never leads anywhere else. */
const fits = (player: string, address: string): boolean => !PLAYERS.some((known) => known.test(player)) || OUTSIDE.test(address);

/** One video, whole. Its picture is always the path of its own id: no other address is ever asked for a picture. */
export function isVideo(value: unknown): value is AppVideo {
  return isThing(value) && isId(value.id) && isText(value.network) && isText(value.words) && isMoment(value.publishedAt) && typeof value.hidden === "boolean" && value.picture === `/posts/${value.id}/picture` && isHttps(value.player) && isHttps(value.address) && isText(value.play) && isText(value.watch) && fits(value.player, value.address);
}

/** The videos on a host's page. */
export function isVideos(value: unknown): value is AppVideos {
  if (!isThing(value) || !isText(value.title) || !isText(value.note) || !Number.isInteger(value.shownFirst) || (value.shownFirst as number) < 1 || !isText(value.more)) return false;
  if (typeof value.own !== "boolean" || !isTextOrNull(value.report) || !isText(value.hide) || !isText(value.showAgain) || !isText(value.hiddenNote)) return false;
  // A hidden video is only ever sent to the host herself.
  return Array.isArray(value.list) && value.list.every((one) => isVideo(one) && (value.own === true || !one.hidden));
}

/** A card of the feed. A hidden video is never in a feed. */
export const isFeedCard = (value: unknown): value is AppFeedCard =>
  isThing(value) && isVideo(value.video) && !value.video.hidden && (value.suggested === undefined || isTextOrNull(value.suggested)) && isThing(value.host) && isHandle(value.host.handle) && isText(value.host.name) && isTextOrNull(value.host.photoId) && isText(value.host.price);

/** The home feed. */
export function isFeed(value: unknown): value is AppFeed {
  if (!isThing(value) || !isText(value.title) || !isText(value.note) || !Number.isInteger(value.atATime) || (value.atATime as number) < 1 || (value.atATime as number) > 10) return false;
  if (!isText(value.report) || !isText(value.callNow) || !isText(value.book) || !isText(value.loading) || !isText(value.end) || !isText(value.more)) return false;
  if (!Array.isArray(value.rest) || !value.rest.every(isId) || !Array.isArray(value.hosts) || !value.hosts.every(isHandle) || !Array.isArray(value.available) || !value.available.every(isHandle)) return false;
  if (value.suggestedHosts !== undefined && (!Array.isArray(value.suggestedHosts) || !value.suggestedHosts.every(isHandle))) return false;
  return Array.isArray(value.cards) && value.cards.every(isFeedCard);
}

/** The feed's next cards. */
export function isFeedMore(value: unknown): value is AppFeedMore {
  return isThing(value) && Array.isArray(value.cards) && value.cards.every(isFeedCard);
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
export function withMore(now: { cards: AppFeedCard[]; rest: string[] }, asked: readonly string[], got: readonly AppFeedCard[]): { cards: AppFeedCard[]; rest: string[] } {
  const have = new Set(now.cards.map((card) => card.video.id));
  const gone = new Set(asked);
  const fresh: AppFeedCard[] = [];
  for (const card of got) {
    // Only what was asked for, and each once.
    if (!gone.has(card.video.id) || have.has(card.video.id)) continue;
    have.add(card.video.id);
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
 */
export const FEED_FULL = 100;
export const cardsNow = (
  cards: readonly AppFeedCard[],
  newest: { cards: readonly AppFeedCard[]; rest: readonly string[]; hosts: readonly string[]; suggestedHosts?: readonly string[] },
): AppFeedCard[] => {
  const named = new Set(newest.hosts);
  const known = new Set([...newest.cards.map((card) => card.video.id), ...newest.rest]);
  const whole = known.size < FEED_FULL;
  // Who is a suggested host is read from the newest answer too (an older server does not say: the card's own mark
  // then stands). A suggested host has one video in the feed, near its start, so hers must always be known; and
  // a host the person has followed since loses the word "Suggested".
  const suggestedNow = newest.suggestedHosts ? new Set(newest.suggestedHosts) : null;
  const isSuggested = (card: AppFeedCard) => (suggestedNow ? suggestedNow.has(card.host.handle) : Boolean(card.suggested));
  return cards
    .filter((card) => named.has(card.host.handle) && (isSuggested(card) ? known.has(card.video.id) : !whole || known.has(card.video.id)))
    .map((card) => (card.suggested && !isSuggested(card) ? { ...card, suggested: null } : card));
};
