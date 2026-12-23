/**
 * A customer's newest videos, shown to the host he books (plans/166-a-customers-videos-for-his-host.md): the rules
 * that are plain logic. No database, no network.
 *
 * The numbers are starting values, chosen by the builder (the plan's points M3 and M6).
 */
import { createHash } from "node:crypto";
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import type { RowVideo } from "@/lib/home/customer-videos";
import { cutWords, YOUTUBE_VIDEO, type Listed } from "@/lib/posts/rules";

export const CUSTOMER_VIDEOS = {
  /** The most videos in the row (rule 8). */
  shown: 3,
  /** A channel's list is remembered in the server's memory for this long, and nowhere else (rule 12). */
  rememberedMinutes: 180,
  /** A look that got no list is not repeated for this long: YouTube did not answer, or said "you ask too often". */
  failedWaitMinutes: 10,
  /** The row gives up on YouTube after this long; the page never waits for it (rule 13). */
  withinMs: 4_000,
  /** The most channels whose list is remembered at once. The oldest leaves first. */
  rememberedMost: 500,
} as const;

/**
 * The row for a channel's list (rules 8 and 9): its newest videos first, three at most. Left out, before the three
 * are counted: a video whose title has a word the message filter refuses, and a video Connect took down before.
 */
export function rowOf(listed: Listed[], refused: ReadonlySet<string>): RowVideo[] {
  return listed
    .filter((video) => YOUTUBE_VIDEO.test(video.itemKey) && !refused.has(video.itemKey) && !hasNotAllowedWord(video.title))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .slice(0, CUSTOMER_VIDEOS.shown)
    .map((video) => ({ key: video.itemKey, title: cutWords(video.title), at: video.publishedAt.toISOString() }));
}

/** What a row is asked for with (rule 13b): one call of hers, or the person her page is about. Never a channel or an address. */
export type VideosAsk = { call: string } | { person: string };

export const CALL_NUMBER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A person's number as Connect makes them: letters, digits, "-" and "_". Anything else is nobody. */
const PERSON_NUMBER = /^[A-Za-z0-9_-]{1,100}$/;

/** The search words of an address, read strictly: exactly one of `call` and `person`, each of the shape Connect gives them. */
export function readAsk(params: URLSearchParams): VideosAsk | null {
  const calls = params.getAll("call");
  const people = params.getAll("person");
  if (calls.length === 1 && people.length === 0) return CALL_NUMBER.test(calls[0]) ? { call: calls[0] } : null;
  if (people.length === 1 && calls.length === 0) return PERSON_NUMBER.test(people[0]) ? { person: people[0] } : null;
  return null;
}

/** Which video of the row a picture is asked for: its place, 0 to 2. Never the video's number, which would stand in a log beside who asked (rule 13a). */
/**
 * A short mark of a row as it stands: which videos, in which order. A picture is asked for with the mark of the row
 * its title came from, so a picture is never handed for a row that has changed since (a video taken down, a newer
 * list): otherwise the next video's picture would stand beside this one's title. It names no video.
 */
export function rowMark(videos: RowVideo[]): string {
  return createHash("sha256").update(videos.map((video) => video.key).join(",")).digest("hex").slice(0, 12);
}

/** The row's mark as a picture's address carries it (`v`), or null for anything else. */
export function readMark(params: URLSearchParams): string | null {
  const marks = params.getAll("v");
  return marks.length === 1 && /^[0-9a-f]{12}$/.test(marks[0]) ? marks[0] : null;
}

export function readPlace(params: URLSearchParams): number | null {
  const places = params.getAll("n");
  if (places.length !== 1 || !/^[0-9]$/.test(places[0])) return null;
  const place = Number(places[0]);
  return place < CUSTOMER_VIDEOS.shown ? place : null;
}
