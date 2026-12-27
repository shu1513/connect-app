/**
 * Reading posts for the pages (plans/103-new-videos-as-posts.md). Everything a page shows of a
 * post comes through here, and every reading asks the founder's switch afresh: while a network is
 * not named there, none of its posts is shown anywhere, to anyone.
 *
 * Nothing here asks a network. A page is drawn from Connect's own lines only.
 */
import { and, desc, eq, gt, inArray, isNull, not, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatMoney } from "@/lib/payments/access";
import { openPhotosOf } from "@/lib/profiles/photo";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { reallyPaidCall } from "@/lib/safety/paid-call";
import { switches } from "@/lib/safety/switches";
import { suggestedToday } from "@/lib/suggestions/suggestions";
import { FEED, feedOrder, withSuggested, isPostId, isPostNetwork, playerAddress, postAddress, POSTS, type PostNetwork } from "./rules";
import { textPostsForFeed } from "./text";
import { POST_WORDS } from "./words";

const sources = schema.postSources;
const posts = schema.networkPosts;

/** What the networks are called on the page. */
export const NETWORK_NAMES: Record<PostNetwork, string> = { youtube: "YouTube" };

export type PostShown = {
  id: string;
  network: PostNetwork;
  /** "YouTube". */
  networkName: string;
  words: string;
  publishedAt: Date;
  /** Only her own view ever holds a hidden one. */
  hidden: boolean;
  /** The video's own page at the network. */
  address: string;
  /** The network's player for it. Loaded only after a press on "play". */
  player: string;
};

function shownOf(row: { id: string; network: string; itemKey: string; words: string; publishedAt: Date; state: string }): PostShown[] {
  if (!isPostNetwork(row.network)) return [];
  const address = postAddress(row.network, row.itemKey);
  const player = playerAddress(row.network, row.itemKey);
  if (!address || !player) return [];
  return [{ id: row.id, network: row.network, networkName: NETWORK_NAMES[row.network], words: row.words, publishedAt: row.publishedAt, hidden: row.state === "hidden", address, player }];
}

/**
 * A host's posts, the newest first. For everyone: the ones that are shown. With `own`, for the
 * host herself: the ones she hid as well, so that she can show them again. A post held back by a
 * rule is in neither.
 *
 * Whether the person looking may see her page at all, and whether one of the two has blocked the
 * other, is the caller's to ask: posts are only shown on a page that is open to everyone.
 */
export async function postsOfHost(hostUserId: string, options: { own?: boolean } = {}): Promise<PostShown[]> {
  const on = (await switches()).postsNetworks;
  if (on.length === 0) return [];
  const rows = await db
    .select({ id: posts.id, network: posts.network, itemKey: posts.itemKey, words: posts.words, publishedAt: posts.publishedAt, state: posts.state })
    .from(posts)
    .innerJoin(sources, eq(sources.id, posts.sourceId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(
      and(
        eq(posts.userId, hostUserId),
        eq(sources.isOn, true),
        inArray(posts.network, on),
        inArray(posts.state, options.own ? ["shown", "hidden"] : ["shown"]),
        // While her account is paused or closed nothing of hers is shown (the plan's rule), to herself either.
        isNull(schema.user.pausedAt),
        isNull(schema.user.closedAt),
      ),
    )
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(POSTS.keptPerSource * on.length);
  return rows.flatMap(shownOf);
}

/**
 * One post that anyone can see right now, with its host: shown, its source and its network
 * switched on, on a page that is open to everyone, of a host who is not paused. With `viewerId`:
 * and with no block between the two. Null for everything else, all alike. Used by the report
 * form, which takes a report only about what the reporter can really see.
 */
export async function openPost(postId: string, viewerId?: string): Promise<{ post: PostShown; itemKey: string; hostId: string; handle: string; hostName: string } | null> {
  if (!isPostId(postId)) return null;
  const on = (await switches()).postsNetworks;
  if (on.length === 0) return null;
  const [row] = await db
    .select({
      id: posts.id,
      network: posts.network,
      itemKey: posts.itemKey,
      words: posts.words,
      publishedAt: posts.publishedAt,
      state: posts.state,
      hostId: posts.userId,
      handle: schema.hostProfiles.handle,
      hostName: schema.hostProfiles.displayName,
    })
    .from(posts)
    .innerJoin(sources, eq(sources.id, posts.sourceId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, posts.userId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(
      and(
        eq(posts.id, postId),
        eq(posts.state, "shown"),
        eq(sources.isOn, true),
        inArray(posts.network, on),
        // A page that is open to everyone, as the public reader of a profile decides it.
        eq(schema.hostProfiles.status, "approved"),
        eq(schema.hostProfiles.hidden, false),
        isNull(schema.user.closedAt),
        isNull(schema.user.pausedAt),
      ),
    );
  const [post] = row ? shownOf(row) : [];
  if (!row || !post) return null;
  // A person she blocked, or who blocked her, sees no post of hers anywhere: not through a saved address either.
  if (viewerId && viewerId !== row.hostId && (await isBlockedEitherWay(viewerId, row.hostId))) return null;
  return { post, itemKey: row.itemKey, hostId: row.hostId, handle: row.handle, hostName: row.hostName };
}

/**
 * The video whose picture may be handed on: a post that is shown, or hidden by her (she sees it
 * on her own page), with its source and network switched on. The picture is the network's own,
 * public one; this only decides whether Connect fetches it.
 */
export async function pictureOf(postId: string): Promise<{ network: PostNetwork; itemKey: string } | null> {
  if (!isPostId(postId)) return null;
  const on = (await switches()).postsNetworks;
  if (on.length === 0) return null;
  const [row] = await db
    .select({ network: posts.network, itemKey: posts.itemKey })
    .from(posts)
    .innerJoin(sources, eq(sources.id, posts.sourceId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, posts.userId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(
      and(
        eq(posts.id, postId),
        eq(sources.isOn, true),
        inArray(posts.network, on),
        inArray(posts.state, ["shown", "hidden"]),
        // Only while her page is open to everyone and her account is neither paused nor closed, as her posts are.
        eq(schema.hostProfiles.status, "approved"),
        eq(schema.hostProfiles.hidden, false),
        isNull(schema.user.closedAt),
        isNull(schema.user.pausedAt),
      ),
    );
  return row && isPostNetwork(row.network) ? { network: row.network, itemKey: row.itemKey } : null;
}

/**
 * The line that tells a host, at the moment her account is confirmed, that her new videos are shown from now on
 * (the founder's decision of 8 December 2026). Empty when they are not: another outcome, a network without posts,
 * or a source that was opened switched off.
 */
export async function toldAtConfirm(userId: string, outcome: string, network: string, where: "website" | "app"): Promise<string> {
  if (outcome !== "confirmed" || !isPostNetwork(network)) return "";
  const [source] = await db.select({ isOn: sources.isOn }).from(sources).where(and(eq(sources.userId, userId), eq(sources.network, network)));
  if (!source?.isOn) return "";
  return where === "app" ? POST_WORDS.onFromNowInApp(NETWORK_NAMES[network]) : POST_WORDS.onFromNow(NETWORK_NAMES[network]);
}

/** The host's slide, for her Hosting page: per network, whether a source is there and on. */
export async function slidesOf(userId: string): Promise<Map<string, { on: boolean }>> {
  const rows = await db.select({ network: sources.network, isOn: sources.isOn }).from(sources).where(eq(sources.userId, userId));
  return new Map(rows.map((row) => [row.network, { on: row.isOn }]));
}

/** Every post there is, the newest first, for the founder's list. Posts held back by a rule are in it, marked. */
/** Which of these posts are still kept, for staff: a report keeps the number of a video that may be gone since. */
export async function postsStillKept(ids: string[]): Promise<Set<string>> {
  const asked = ids.filter(isPostId);
  if (asked.length === 0) return new Set();
  const rows = await db.select({ id: posts.id }).from(posts).where(inArray(posts.id, asked));
  return new Set(rows.map((row) => row.id));
}

export async function allPosts(limit = 100): Promise<Array<{ id: string; handle: string; hostName: string; networkName: string; words: string; address: string; publishedAt: Date; state: string }>> {
  const rows = await db
    .select({ id: posts.id, network: posts.network, itemKey: posts.itemKey, words: posts.words, publishedAt: posts.publishedAt, state: posts.state, handle: schema.hostProfiles.handle, hostName: schema.hostProfiles.displayName })
    .from(posts)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, posts.userId))
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    .limit(limit);
  return rows.flatMap((row) => {
    const [post] = shownOf(row);
    return post ? [{ id: row.id, handle: row.handle, hostName: row.hostName, networkName: post.networkName, words: row.words, address: post.address, publishedAt: row.publishedAt, state: row.state }] : [];
  });
}

/** One card of the home feed, as plain values a page can be handed: the post (a video), and the host it leads to. */
export type FeedCard = {
  /** True for a post of a host the person does not follow: one of today's suggested hosts (C15). The card says "Suggested". */
  suggested: boolean;
  post: { id: string; networkName: string; words: string; publishedIso: string; hidden: false; address: string; player: string };
  /** `price`: her price as every card of a host says it, "Free calls" or "$5.00 per 15 minutes". */
  host: { id: string; handle: string; name: string; photoId: string | null; price: string; available: boolean };
};

/**
 * A host's short text post as a card of the home feed (plans/144-text-posts-by-hosts.md, part 3). Only the website's
 * feed ever holds one (`homeFeedFor`, `homeFeedCards`): what the phone apps are handed is videos only. Never
 * suggested: a text post is shown to her followers only. `post` is what a text post on her own page is made of.
 */
export type TextFeedCard = { suggested: false; post: { text: true; id: string; words: string; publishedIso: string; takenDown: null; waiting: false }; host: FeedCard["host"] };
export type HomeCard = FeedCard | TextFeedCard;
const isVideoCard = (card: HomeCard): card is FeedCard => !("text" in card.post);

/**
 * The videos a person may have in their home feed: shown posts, of the last 30 days, of hosts they
 * follow now, whose page is open to everyone and whose account is neither paused nor closed, with
 * the slide and the founder's switch on, and no block between the two.
 */
async function feedRows(viewerId: string, now: Date, of: { ids?: readonly string[]; suggested?: readonly string[] } = {}) {
  const on = (await switches()).postsNetworks;
  const { ids, suggested } = of;
  if (on.length === 0 || (ids && ids.length === 0) || (suggested && suggested.length === 0)) return [];
  // A post is in the feed for one of two reasons, asked for apart: the person follows its host, or (with
  // `suggested`) its host is one of these suggested hosts and the person does not follow her (C15).
  const follows = sql`exists (select 1 from "follows" f where f.host_id = ${posts.userId} and f.follower_id = ${viewerId} and f.unfollowed_at is null)`;
  return db
    .select({
      id: posts.id,
      network: posts.network,
      itemKey: posts.itemKey,
      words: posts.words,
      publishedAt: posts.publishedAt,
      state: posts.state,
      hostId: posts.userId,
      handle: schema.hostProfiles.handle,
      hostName: schema.hostProfiles.displayName,
      pricePer15Cents: schema.hostProfiles.pricePer15Cents,
      priceCurrency: schema.hostProfiles.priceCurrency,
    })
    .from(posts)
    .innerJoin(sources, eq(sources.id, posts.sourceId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, posts.userId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(
      and(
        ids ? inArray(posts.id, [...ids]) : undefined,
        suggested ? and(inArray(posts.userId, [...suggested]), not(follows)) : follows,
        eq(posts.state, "shown"),
        eq(sources.isOn, true),
        inArray(posts.network, on),
        gt(posts.publishedAt, new Date(now.getTime() - FEED.days * 24 * 3_600_000)),
        eq(schema.hostProfiles.status, "approved"),
        eq(schema.hostProfiles.hidden, false),
        isNull(schema.user.closedAt),
        isNull(schema.user.pausedAt),
        sql`not exists (select 1 from "blocks" b where (b.blocker_id = ${viewerId} and b.blocked_id = ${posts.userId}) or (b.blocker_id = ${posts.userId} and b.blocked_id = ${viewerId}))`,
      ),
    )
    .orderBy(desc(posts.publishedAt), desc(posts.id))
    // Far more than a feed holds: the order is made from these.
    .limit(FEED.most * 5);
}

type VideoRow = Awaited<ReturnType<typeof feedRows>>[number];
type TextRow = Awaited<ReturnType<typeof textPostsForFeed>>[number];

async function asCards(rows: ReadonlyArray<VideoRow | TextRow>, available: ReadonlySet<string>, suggested: ReadonlySet<string> = new Set()): Promise<HomeCard[]> {
  const photos = await openPhotosOf([...new Set(rows.map((row) => row.hostId))]);
  return rows.flatMap((row): HomeCard[] => {
    const host = { id: row.hostId, handle: row.handle, name: row.hostName, photoId: photos.get(row.hostId) ?? null, price: row.pricePer15Cents === 0 ? "Free calls" : `${formatMoney(row.pricePer15Cents, row.priceCurrency)} per 15 minutes`, available: available.has(row.hostId) };
    // A text post has no network.
    if (!("network" in row)) return [{ suggested: false, post: { text: true, id: row.id, words: row.words, publishedIso: row.publishedAt.toISOString(), takenDown: null, waiting: false }, host }];
    const [post] = shownOf(row);
    if (!post) return [];
    return [{ suggested: suggested.has(row.id), post: { id: post.id, networkName: post.networkName, words: post.words, publishedIso: post.publishedAt.toISOString(), hidden: false as const, address: post.address, player: post.player }, host }];
  });
}

/**
 * The newest post of each of these suggested hosts that the person may see, in the hosts' order
 * (C15). Asked apart from the posts of followed hosts, so a busy feed cannot crowd one out; and
 * only ever the newest, also when a card is asked for by its number.
 */
async function newestOfSuggested(viewerId: string, now: Date, suggested: readonly string[]) {
  const newest = new Map<string, Awaited<ReturnType<typeof feedRows>>[number]>();
  // The rows come newest first.
  for (const row of await feedRows(viewerId, now, { suggested })) if (!newest.has(row.hostId)) newest.set(row.hostId, row);
  return suggested.flatMap((hostId) => newest.get(hostId) ?? []);
}

/**
 * The home feed, "New from my hosts" (C9, C18, C19): the first ten cards, and the numbers of the
 * posts that follow, in their order. The order is made here once, as the page opens; the page asks
 * for the next ten by their numbers (`feedCards`, `homeFeedCards`), so a post never shows twice and never jumps.
 * Read from Connect's own lines only: no network is asked.
 *
 * `available`: the hosts who are available now, which the home page has already worked out.
 * `hosts` in the answer: the hosts of whom the person may see a post at this moment, each with whether she is
 * a suggested host (not followed) right now. A page that
 * is open for a while is told this afresh, and takes away the cards of a host who is no longer in it.
 *
 * `texts`: with the text posts of the hosts the person follows among the videos, in one order: the website
 * (plans/144-text-posts-by-hosts.md, part 3). Without: videos only, which is all the phone apps are handed.
 */
async function readFeed(viewerId: string, now: Date, available: ReadonlySet<string>, suggested: readonly string[], texts: boolean): Promise<{ cards: HomeCard[]; rest: string[]; hosts: Array<{ id: string; handle: string; suggested: boolean; /** She has a video in this answer, not text posts alone. */ videos: boolean }> }> {
  // The newest post of each suggested host is mixed in below. Nothing here marks a suggestion as seen.
  const [videoRows, fromSuggested, textRows] = await Promise.all([feedRows(viewerId, now), newestOfSuggested(viewerId, now, suggested), texts ? textPostsForFeed(viewerId, now) : []]);
  // The posts of the hosts the person follows, both kinds: one order is made from all of them, so "three of one
  // host in ten" counts her videos and her text posts together.
  const rows: Array<VideoRow | TextRow> = [...videoRows, ...textRows];
  if (rows.length === 0 && fromSuggested.length === 0) return { cards: [], rest: [], hosts: [] };
  const hostIds = [...new Set(rows.map((row) => row.hostId))];
  // The hosts this person has had a call with that was really paid for (the rule plan 52 uses).
  const paid =
    hostIds.length === 0
      ? []
      : await db
          .selectDistinct({ hostId: sql<string>`c.host_id` })
          .from(sql`"calls" c`)
          .where(and(sql`c.customer_id = ${viewerId}`, inArray(sql`c.host_id`, hostIds), reallyPaidCall("c")));
  // The feed ends after `FEED.most` cards, the suggested ones counted.
  const order = withSuggested(
    feedOrder(rows, { available, paid: new Set(paid.map((one) => one.hostId)) }, fromSuggested.length),
    fromSuggested.map((row) => row.id),
  ).slice(0, FEED.most);
  const first = order.slice(0, FEED.page);
  const inFeed = [...rows, ...fromSuggested];
  const marked = new Set(fromSuggested.map((row) => row.id));
  const byId = new Map(inFeed.map((row) => [row.id, row]));
  const withVideos = new Set(inFeed.filter((row) => "network" in row).map((row) => row.hostId));
  return { cards: await asCards(first.flatMap((id) => byId.get(id) ?? []), available, marked), rest: order.slice(FEED.page), hosts: [...new Map(inFeed.map((row) => [row.hostId, { id: row.hostId, handle: row.handle, suggested: marked.has(row.id), videos: withVideos.has(row.hostId) }])).values()] };
}

/** The feed of videos alone: what the phone apps are handed (src/lib/app-door/posts.ts). No text post is read for it. */
export async function feedFor(
  viewerId: string,
  now: Date,
  available: ReadonlySet<string>,
  /** The hosts in the person's "Suggested hosts" row as the home page has just read it, in their places. None for a person who is shown no suggestions (a paused account). */
  suggested: readonly string[] = [],
): Promise<{ cards: FeedCard[]; rest: string[]; hosts: Array<{ id: string; handle: string; suggested: boolean; videos: boolean }> }> {
  const feed = await readFeed(viewerId, now, available, suggested, false);
  return { ...feed, cards: feed.cards.filter(isVideoCard) };
}

/** The website's feed (plans/144, part 3): the same, with the text posts of the hosts the person follows among the videos. */
export async function homeFeedFor(viewerId: string, now: Date, available: ReadonlySet<string>, suggested: readonly string[] = []) {
  return readFeed(viewerId, now, available, suggested, true);
}

/**
 * The next cards of a feed, by the numbers the feed gave, in that order. A post the person may no longer see is simply not in the answer.
 * Who is available now is not worked out again for these: the page is told that every minute, for all its cards.
 */
async function readCards(viewerId: string, ids: readonly string[], now: Date, available: ReadonlySet<string>, texts: boolean): Promise<HomeCard[]> {
  const { rows, marked } = await rowsAsked(viewerId, ids, now, texts);
  return asCards(rows, available, marked);
}

/**
 * The posts among these numbers that the person may have in their feed right now, in the order asked, a number
 * named twice once, ten at most; and which of them are a suggested host's (`marked`).
 */
async function rowsAsked(viewerId: string, ids: readonly string[], now: Date, texts: boolean): Promise<{ rows: Array<VideoRow | TextRow>; marked: Set<string> }> {
  const asked = [...new Set(ids)].filter(isPostId).slice(0, FEED.page);
  const [videoRows, textRows] = await Promise.all([feedRows(viewerId, now, { ids: asked }), texts ? textPostsForFeed(viewerId, now, asked) : []]);
  const byId = new Map<string, VideoRow | TextRow>([...videoRows, ...textRows].map((row) => [row.id, row]));
  // A number that is no followed host's post may be a suggested host's: only her newest post, and only while she is suggested.
  const marked = new Set<string>();
  if (asked.some((id) => !byId.has(id))) {
    for (const row of await newestOfSuggested(viewerId, now, await suggestedToday(viewerId, now))) {
      byId.set(row.id, row);
      marked.add(row.id);
    }
  }
  return { rows: asked.flatMap((id) => byId.get(id) ?? []), marked };
}

/**
 * Which of these posts the person may have in their home feed right now, each with its host and its kind: what a
 * signal about a post is believed for (plans/161-post-results.md). The very looks the feed's own cards get: shown,
 * of a host they follow or are suggested today, her page open to everyone, no block either way. Ten at most.
 */
export async function feedPostsAmong(viewerId: string, ids: readonly string[], now: Date): Promise<Array<{ id: string; hostId: string; text: boolean }>> {
  const { rows } = await rowsAsked(viewerId, ids, now, true);
  return rows.map((row) => ({ id: row.id, hostId: row.hostId, text: !("network" in row) }));
}

/** The next cards for the phone apps: videos only. A text post's number gets no card here. */
export async function feedCards(viewerId: string, ids: readonly string[], now: Date, available: ReadonlySet<string> = new Set()): Promise<FeedCard[]> {
  return (await readCards(viewerId, ids, now, available, false)).filter(isVideoCard);
}

/** The next cards for the website: videos and text posts. */
export async function homeFeedCards(viewerId: string, ids: readonly string[], now: Date, available: ReadonlySet<string> = new Set()): Promise<HomeCard[]> {
  return readCards(viewerId, ids, now, available, true);
}
