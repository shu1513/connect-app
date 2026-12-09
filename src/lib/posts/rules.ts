/**
 * A host's new videos shown as posts (plans/103-new-videos-as-posts.md): the rules that are plain
 * logic. The numbers, which video becomes a post, where a post stands, and the addresses that are
 * built from a video's number. No database, no network.
 *
 * The numbers are starting values, chosen by the builder. They are here, in one place, to be
 * adjusted once there is something to learn from.
 */

export const POSTS = {
  /** When a source is looked at for the first time, her newest videos are taken, up to this many (C8). */
  takenAtStart: 6,
  /** The most posts kept for one source. The oldest leave (C8). */
  keptPerSource: 30,
  /** A source is looked at again after this many minutes (C6). */
  lookEveryMinutes: 15,
  /** After "you ask too often" from a network, a source is left alone for this long. */
  tooOftenWaitMinutes: 60,
  /** Every kept video is confirmed with its network again after this many hours (C11). */
  recheckHours: 24,
  /** A video that is held back by a rule is asked about again after this many hours: a broadcast may have started since. */
  recheckHeldHours: 1,
  /** A kept video that could not be confirmed for this many days is deleted (the networks' limit for what an app may keep). */
  dropAfterDays: 30,
  /** A title is cut at this many letters. */
  wordsMax: 200,
  /** How many sources one round of the helper looks at. */
  sourcesPerRound: 20,
  /** A source whose every look has failed for this many days is told to the host and the founder. */
  failingDays: 3,
} as const;

/** The networks whose videos can be posts so far. */
export const POST_NETWORKS = ["youtube"] as const;
export type PostNetwork = (typeof POST_NETWORKS)[number];

export function isPostNetwork(value: string): value is PostNetwork {
  return (POST_NETWORKS as readonly string[]).includes(value);
}

/** A saved list of networks ("youtube,instagram"), read strictly: only networks that exist, each once. */
export function readNetworks(saved: string | null | undefined): PostNetwork[] {
  const named = new Set((saved ?? "").split(",").map((one) => one.trim()));
  return POST_NETWORKS.filter((network) => named.has(network));
}

export type PostState = "shown" | "hidden" | "held";

/** A YouTube video's number, and a channel's lasting number. Nothing else is ever put into an address. */
export const YOUTUBE_VIDEO = /^[A-Za-z0-9_-]{11}$/;
export const YOUTUBE_CHANNEL = /^UC[A-Za-z0-9_-]{22}$/;

/** Whether this is a video number of that network as Connect keeps it. */
export function isItemKey(network: PostNetwork, itemKey: string): boolean {
  return network === "youtube" && YOUTUBE_VIDEO.test(itemKey);
}

/** Whether this is an account's lasting number at that network. */
export function isAccountKey(network: PostNetwork, accountKey: string): boolean {
  return network === "youtube" && YOUTUBE_CHANNEL.test(accountKey);
}

/** The video's own page at the network. Built here from its number, never taken from anyone. */
export function postAddress(network: PostNetwork, itemKey: string): string | null {
  if (!isItemKey(network, itemKey)) return null;
  return `https://www.youtube.com/watch?v=${itemKey}`;
}

/**
 * The address of the network's player for one video. For YouTube it is the address that holds
 * cookies back until the video plays. It is only ever loaded after a press on "play" (C4).
 */
export function playerAddress(network: PostNetwork, itemKey: string): string | null {
  if (!isItemKey(network, itemKey)) return null;
  return `https://www.youtube-nocookie.com/embed/${itemKey}?autoplay=1&rel=0`;
}

/**
 * Where the network keeps the picture of a video (its thumbnail), the best first. Connect's
 * server fetches it and hands it on; a browser is never sent to these addresses (C5).
 */
export function pictureAddresses(network: PostNetwork, itemKey: string): string[] {
  if (!isItemKey(network, itemKey)) return [];
  // The wide picture exists for most videos; the small one for all of them. Both are wide, with no black bars.
  return [`https://i.ytimg.com/vi/${itemKey}/hq720.jpg`, `https://i.ytimg.com/vi/${itemKey}/mqdefault.jpg`];
}

/** A title as it is kept: one line, cut at the limit. */
export function cutWords(title: string): string {
  const oneLine = title.replace(/\s+/g, " ").trim();
  // Cut by whole characters, so that a picture-letter at the limit is never cut in half.
  const letters = Array.from(oneLine);
  return letters.length <= POSTS.wordsMax ? oneLine : `${letters.slice(0, POSTS.wordsMax - 1).join("")}…`;
}

/** One video in a channel's list of newest videos. */
export type Listed = { itemKey: string; publishedAt: Date };

/**
 * Which of the listed videos are asked about now: none that is kept already or that Connect took
 * down; everything published since the source began; and, at the very first look, her newest few
 * as well, so that her page is not empty on the first day (C8).
 */
export function toTake(listed: Listed[], kept: ReadonlySet<string>, refused: ReadonlySet<string>, source: { startedAt: Date; firstLook: boolean }): string[] {
  const fresh = listed.filter((one) => !kept.has(one.itemKey) && !refused.has(one.itemKey));
  const newestFirst = [...fresh].sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const atStart = source.firstLook ? new Set(newestFirst.slice(0, POSTS.takenAtStart).map((one) => one.itemKey)) : new Set<string>();
  return newestFirst.filter((one) => atStart.has(one.itemKey) || one.publishedAt.getTime() > source.startedAt.getTime()).map((one) => one.itemKey);
}

/** What the network says about one video, as far as the rules need it. */
export type VideoFacts = {
  itemKey: string;
  /** The lasting number of the channel the video belongs to. */
  accountKey: string;
  title: string;
  publishedAt: Date;
  /** "public", "unlisted" or "private", in the network's own word. */
  privacy: string;
  /** May it be played on other sites? */
  embeddable: boolean;
  madeForKids: boolean;
  adultsOnly: boolean;
  /** "none" for an ordinary video, "live" while a broadcast runs, "upcoming" before it starts. */
  broadcast: string;
};

/**
 * Is this video the source's own, and open to everyone? If not, it is no post at all: a kept
 * line of it is deleted. (A private video is usually not answered about in the first place.)
 */
export function isHers(facts: VideoFacts, source: { accountKey: string }): boolean {
  return facts.accountKey === source.accountKey && facts.privacy === "public";
}

/**
 * Where a video that is hers and public stands (C7): held back when it cannot be played on other
 * sites, is for adults only, is made for children, has not started yet, or its title holds a word
 * the message filter refuses. Everything else is shown.
 */
export function stateFor(facts: VideoFacts, hasRefusedWord: (text: string) => boolean): Exclude<PostState, "hidden"> {
  if (!facts.embeddable || facts.adultsOnly || facts.madeForKids || facts.broadcast === "upcoming") return "held";
  if (hasRefusedWord(facts.title)) return "held";
  return "shown";
}

/** The state to save: what she hid stays hidden, whatever the rules say today. */
export function nextState(was: PostState | null, now: Exclude<PostState, "hidden">): PostState {
  return was === "hidden" ? "hidden" : now;
}

/** The posts that leave because the source holds more than it may keep: the oldest ones. */
export function beyondKept<T extends { id: string; publishedAt: Date }>(posts: T[]): string[] {
  return [...posts]
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || (a.id < b.id ? -1 : 1))
    .slice(POSTS.keptPerSource)
    .map((post) => post.id);
}

/** Whether these letters can be a post's number in Connect's own table. Anything else is never handed to the database. */
export const isPostId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** The feed on the home page ("New from your hosts"). Starting values, chosen by the builder (C9, C18). */
export const FEED = {
  /** Only posts of the last so many days are in the feed. */
  days: 30,
  /** How many posts come with the page, and how many each time the person nears the end. */
  page: 10,
  /** At most this many posts of one host among each `page` posts, while other hosts have posts left. */
  perHostInPage: 3,
  /** The feed ends after this many posts. */
  most: 100,
  /** A post counts as this many hours newer while its host is available now. */
  availableHours: 24,
  /** A post counts as this many hours newer when the person has had a paid call with its host. */
  paidCallHours: 12,
  /** One suggested post after every so many posts of the person's own hosts: at most 1 in every 5 cards (C15). */
  suggestedAfter: 4,
} as const;

/** How many of the cards of the feed's page number `page` (from 0) are suggested posts, with so many suggested posts in all. */
function suggestedIn(page: number, suggested: number): number {
  const before = (cards: number) => Math.min(suggested, Math.floor(cards / (FEED.suggestedAfter + 1)));
  return before((page + 1) * FEED.page) - before(page * FEED.page);
}

/**
 * The feed's order with the suggested posts in it (C15): one after every four posts of the
 * person's own hosts, for as long as there are both. So a suggested post is never more than 1 in
 * 5 cards. A person who follows nobody, or whose hosts have published nothing, sees the suggested
 * posts alone.
 */
export function withSuggested(own: readonly string[], suggested: readonly string[]): string[] {
  if (own.length === 0) return [...suggested];
  const mixed: string[] = [];
  let next = 0;
  own.forEach((id, index) => {
    mixed.push(id);
    if ((index + 1) % FEED.suggestedAfter === 0 && next < suggested.length) mixed.push(suggested[next++]);
  });
  return mixed;
}

export type FeedEntry = { id: string; hostId: string; publishedAt: Date };

/**
 * The order of the feed: "the most relevant first" (the founder, F12; how, C18, is the builder's).
 * Newest first, where a post counts as newer while its host is available now, and as newer when
 * the person has had a paid call with her. Then, ten by ten, no host has more than three posts
 * among the ten while another host still has one to show.
 *
 * The answer is the whole order, as post numbers. It is made once, when the page opens, and the
 * page then asks for the posts by these numbers: a post never shows twice and never jumps.
 */
export function feedOrder(entries: readonly FeedEntry[], signs: { available: ReadonlySet<string>; paid: ReadonlySet<string> }, suggested = 0): string[] {
  const HOUR_MS = 3_600_000;
  const weight = (entry: FeedEntry) =>
    entry.publishedAt.getTime() + (signs.available.has(entry.hostId) ? FEED.availableHours * HOUR_MS : 0) + (signs.paid.has(entry.hostId) ? FEED.paidCallHours * HOUR_MS : 0);
  let left = [...entries].sort((a, b) => weight(b) - weight(a) || (a.id < b.id ? -1 : 1));
  const order: string[] = [];
  let pages = 0;
  while (left.length > 0 && order.length < FEED.most) {
    const page: FeedEntry[] = [];
    const ofHost = new Map<string, number>();
    // A page of the finished feed holds ten cards. Where suggested posts will stand in it (`withSuggested`: every
    // fifth card while there are some), that many fewer of the person's own hosts' posts belong to the page, so
    // "three of one host in a page" is counted on the pages the person really gets.
    const full = Math.min(FEED.page - suggestedIn(pages++, suggested), left.length);
    // Three of each host first. If that leaves places empty (every host with a post left already has three), the
    // limit goes up one at a time, so the places that are left are shared evenly and no page is cut short: a person
    // who follows one host, or two, still gets ten at a time.
    for (let most = FEED.perHostInPage; page.length < full; most++) {
      for (const entry of left) {
        if (page.length === full) break;
        const has = ofHost.get(entry.hostId) ?? 0;
        if (has >= most || page.includes(entry)) continue;
        ofHost.set(entry.hostId, has + 1);
        page.push(entry);
      }
    }
    left = left.filter((entry) => !page.includes(entry));
    order.push(...page.map((entry) => entry.id));
  }
  return order.slice(0, FEED.most);
}

