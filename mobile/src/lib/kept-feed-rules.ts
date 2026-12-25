/**
 * The plain logic of the feed the phone keeps from last time (plans/119-kept-feed-on-the-phone.md):
 * what is kept of a home answer, and whether what was kept may still be shown.
 */
import type { AppFeed, AppHome } from "../../../src/lib/app-door/types";
import { isFeed } from "./post-rules";

/** What was kept is shown for this many days at most. After that the app opens as it did before: it waits for the server. */
export const KEPT_DAYS = 7;
/** While the feed has not changed, the kept copy is still written again this often, so that its age counts from the person's last visit. */
export const KEEP_AGAIN_MS = 3_600_000;

const DAY_MS = 24 * 3_600_000;

export type KeptFeed = {
  /** Counts up when what is kept changes shape: a copy with another number is not read. */
  v: 1;
  /** Whose feed it is. It is only ever shown to this person. */
  personId: string;
  /** When it was kept, by the phone's own clock. */
  keptAt: string;
  /** For the greeting over it. */
  firstName: string;
  feed: AppFeed;
};

/**
 * What the phone keeps of a home answer: the feed's first cards, with its words. Null when there is nothing to
 * keep (no feed, or no card in it).
 *
 * Left out: who is available now (that is true for a minute, so a kept card never says it); the numbers of the
 * posts that follow (the kept feed is only looked at, it never asks for more); and the list of every host in the
 * whole feed, which the kept cards do not need.
 *
 * A host's text posts are left out too (plans/144-text-posts-by-hosts.md, part 4): what is kept is shown for up to
 * seven days before the server has been asked, and a post she deleted, or that was taken down, must not come back
 * that way. So on opening the app her text posts appear a moment after the videos.
 */
export function toKeep(personId: string, home: Pick<AppHome, "firstName" | "feed">, now: Date): KeptFeed | null {
  const feed = home.feed;
  const cards = feed ? feed.cards.filter((card) => !("text" in card)) : [];
  if (!personId || !feed || cards.length === 0) return null;
  return { v: 1, personId, keptAt: now.toISOString(), firstName: home.firstName, feed: { ...feed, cards, rest: [], available: [], hosts: [], suggestedHosts: [], videoHosts: [] } };
}

/**
 * What was kept, read back from its text. Null for anything that is not a whole kept feed of this shape, for one
 * that is older than `KEPT_DAYS`, and for one "kept" at a moment that has not come yet (a phone whose clock was
 * set back).
 */
export function keptFrom(text: string, now: Date): KeptFeed | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const kept = value as Record<string, unknown>;
  if (kept.v !== 1 || typeof kept.personId !== "string" || kept.personId === "" || typeof kept.firstName !== "string" || typeof kept.keptAt !== "string") return null;
  const at = Date.parse(kept.keptAt);
  if (Number.isNaN(at) || at > now.getTime() || now.getTime() - at > KEPT_DAYS * DAY_MS) return null;
  if (!isFeed(kept.feed) || kept.feed.cards.length === 0) return null;
  // Never a text post: `toKeep` leaves them out, and a copy that holds one is not shown.
  if (kept.feed.cards.some((card) => "text" in card) || (kept.feed.videoHosts ?? []).length > 0) return null;
  // Written by `toKeep`, so these are empty; a copy that says otherwise is not this app's.
  if (kept.feed.rest.length > 0 || kept.feed.available.length > 0 || kept.feed.hosts.length > 0 || (kept.feed.suggestedHosts ?? []).length > 0) return null;
  return { v: 1, personId: kept.personId, keptAt: kept.keptAt, firstName: kept.firstName, feed: kept.feed };
}

/** The greeting over the kept feed, as the home page says it: the website's own function, with the words of the area "home". */
export { greetingSaid as greetingFor } from "../../../src/lib/home/home-words";
