/**
 * Reading posts for the pages (plans/103-new-videos-as-posts.md). Everything a page shows of a
 * post comes through here, and every reading asks the founder's switch afresh: while a network is
 * not named there, none of its posts is shown anywhere, to anyone.
 *
 * Nothing here asks a network. A page is drawn from Connect's own lines only.
 */
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { switches } from "@/lib/safety/switches";
import { isPostNetwork, playerAddress, postAddress, POSTS, type PostNetwork } from "./rules";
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
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return null;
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
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return null;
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
  const asked = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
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
