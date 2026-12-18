/**
 * Short text posts by hosts (plans/144-text-posts-by-hosts.md): the steps, and what the website's pages read.
 *
 * Nobody at Connect reads a post before it shows. So a post is checked before it is saved (no web address, no
 * word the message filter refuses), and the founder can take one down. Every step and every reading asks the
 * founder's switch afresh: while it is off nobody can write, and no text post is shown anywhere.
 *
 * Built so far (part 1): writing, her own page, "Delete", and the founder's "Take down" and "Show again". The
 * reports about a post, the two strikes and the home feed come with the plan's later parts.
 *
 * The readings here are the website's own. What the phone apps are handed (src/lib/app-door) is not touched: an
 * older copy of the app throws its whole answer away when a card is not a video.
 */
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { recordAdminAction } from "@/lib/safety/audit";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { hostIdStand, identityState, type HostIdStand } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { switches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { isPostId } from "./rules";
import { hasWebAddress, lengthOf, readNote, readWords, TEXT_POSTS, type WriteRefusal } from "./text-rules";
import { TEXT_WORDS } from "./words";

const posts = schema.textPosts;
const profiles = schema.hostProfiles;

/** The states in which everyone who may see her page sees a post: as written, or shown again by the founder. */
const SEEN = ["shown", "cleared"];

/** A page that is open to everyone, of a host whose account is neither paused nor closed: the rule her videos have. */
const pageIsOpen = and(eq(profiles.status, "approved"), eq(profiles.hidden, false), isNull(schema.user.pausedAt), isNull(schema.user.closedAt));

export type WriteResult = { ok: true; id: string } | { ok: false; why: WriteRefusal; length: number };

/**
 * She presses "Post". The words are read first (nothing written, too long). Then, with her own line and her
 * profile's line held so that two presses at the same moment are counted one after the other: the founder's
 * switch, an account that is not paused, a page that is open to everyone, the ID check, not stopped, fewer than
 * three posts in the last 24 hours, no web address and no refused word. A refused post is saved nowhere.
 */
export async function writeTextPost(userId: string, typed: string, now: Date = new Date()): Promise<WriteResult> {
  const words = readWords(typed);
  const length = lengthOf(words);
  const refused = (why: WriteRefusal): WriteResult => ({ ok: false, why, length });
  if (length === 0) return refused("nothing");
  if (length > TEXT_POSTS.wordsMax) return refused("too_long");
  return db.transaction(async (tx) => {
    if (!(await switches(tx)).textPosts) return refused("not_now");
    // The locks in the order every step takes them: the person, then her profile. Deleting an account holds the
    // person's line and then asks for the profile's; taken the other way round here, the two could wait for each
    // other. The profile's line is the host's lock: closing her account takes it too, and deletes her posts there.
    const [person] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    if (!person || person.pausedAt || person.closedAt) return refused("not_now");
    const [page] = await tx.select({ status: profiles.status, hidden: profiles.hidden, stoppedAt: profiles.textPostsStoppedAt }).from(profiles).where(eq(profiles.userId, userId)).for("update");
    if (!page || page.status !== "approved" || page.hidden) return refused("not_now");
    // A known person behind every post (M10): asked as "Available now" asks it.
    if (!(await identityState(userId, tx)).passed) return refused("id");
    if (page.stoppedAt) return refused("stopped");
    // Every post of hers that is kept counts. A deleted one is gone, so fixing a typo costs her nothing (M6).
    const since = new Date(now.getTime() - TEXT_POSTS.withinHours * 3_600_000);
    const [{ written }] = await tx.select({ written: sql<number>`count(*)::int` }).from(posts).where(and(eq(posts.userId, userId), gt(posts.createdAt, since)));
    if (written >= TEXT_POSTS.most) return refused("too_many");
    if (hasWebAddress(words)) return refused("web_address");
    if (hasNotAllowedWord(words)) return refused("word");
    const [made] = await tx.insert(posts).values({ userId, words, createdAt: now }).returning({ id: posts.id });
    return { ok: true, id: made.id };
  });
}

/** The sentence she reads when a post was not posted. Her words stay in the box. */
export function writeRefusedWords(refused: { why: WriteRefusal; length: number }): string {
  switch (refused.why) {
    case "nothing":
      return TEXT_WORDS.nothing;
    case "too_long":
      return TEXT_WORDS.tooLong(TEXT_POSTS.wordsMax, refused.length);
    case "web_address":
      return TEXT_WORDS.webAddress;
    case "word":
      return TEXT_WORDS.notAllowed;
    case "too_many":
      return TEXT_WORDS.tooMany(TEXT_POSTS.most, TEXT_POSTS.withinHours);
    case "stopped":
      return `${TEXT_WORDS.stopped} ${SUPPORT_EMAIL}`;
    case "id":
      return HOST_ID_WORDS.toUse;
    case "not_now":
      return TEXT_WORDS.notNow;
  }
}

/**
 * "Delete" under one of her own posts: the post is gone for good. Only her own post, and only one that is shown:
 * a post the founder took down stays, greyed, on her own page. Says whether a post was deleted.
 *
 * (Part 2 of the plan keeps a post that has an open report for the founder. Until then no text post can be
 * reported, so there is nothing to keep.)
 */
export async function deleteTextPost(userId: string, postId: string): Promise<boolean> {
  if (!isPostId(postId)) return false;
  const gone = await db.delete(posts).where(and(eq(posts.id, postId), eq(posts.userId, userId), inArray(posts.state, SEEN))).returning({ id: posts.id });
  return gone.length > 0;
}

/**
 * The founder's "Take down": the post is shown to nobody but her, greyed, with the few words typed here, which
 * must be filled (the Community Rules promise "We tell the person which rule it is about"). The step and its line
 * in the record of staff actions are saved together. It can be undone with "Show again".
 */
export async function takeDownTextPost(input: { postId: string; adminId: string; note: string }, now: Date = new Date()): Promise<"done" | "no_note" | "gone"> {
  const note = readNote(input.note);
  if (!note) return "no_note";
  if (!isPostId(input.postId)) return "gone";
  return db.transaction(async (tx) => {
    const [post] = await tx
      .update(posts)
      .set({ state: "taken_down", decidedBy: input.adminId, decidedAt: now, decidedNote: note })
      .where(and(eq(posts.id, input.postId), inArray(posts.state, SEEN)))
      .returning({ userId: posts.userId });
    if (!post) return "gone";
    // The record says whose post it was: the list of staff actions shows only these words.
    await recordAdminAction({ adminId: input.adminId, action: "text post taken down", targetUserId: post.userId, targetId: input.postId, detail: `${await handleIn(tx, post.userId)}: ${note}` }, tx);
    return "done";
  });
}

/** "@handle" of a host, for the record of staff actions. */
async function handleIn(tx: Pick<typeof db, "select">, userId: string): Promise<string> {
  const [page] = await tx.select({ handle: profiles.handle }).from(profiles).where(eq(profiles.userId, userId));
  return `@${page?.handle ?? userId}`;
}

/** The founder's "Show again" on a post that was taken down: everyone who may see her page sees it again. */
export async function showTextPostAgain(input: { postId: string; adminId: string }, now: Date = new Date()): Promise<boolean> {
  if (!isPostId(input.postId)) return false;
  return db.transaction(async (tx) => {
    const [post] = await tx
      .update(posts)
      .set({ state: "cleared", decidedBy: input.adminId, decidedAt: now, decidedNote: null })
      .where(and(eq(posts.id, input.postId), eq(posts.state, "taken_down")))
      .returning({ userId: posts.userId });
    if (!post) return false;
    await recordAdminAction({ adminId: input.adminId, action: "text post shown again", targetUserId: post.userId, targetId: input.postId, detail: await handleIn(tx, post.userId) }, tx);
    return true;
  });
}

export type TextPostShown = {
  id: string;
  words: string;
  createdAt: Date;
  /** Only her own view ever holds a post that was taken down: the founder's few words. Null for a post that is shown. */
  takenDown: string | null;
};

/**
 * A host's text posts for her page on the website, the newest first, and whether the person looking gets the box
 * "Write a post". By the rules her videos have (M11): only on a page that is open to everyone, to nobody she
 * blocked or who blocked her, to nobody while her account is paused. She herself also gets the ones the founder
 * took down, and the box, with where she stands with the ID check.
 *
 * Her newest thirty that are shown are the same thirty for her as for everyone: the ones that were taken down are
 * read beside them, not in their places. Otherwise a post could be on her page for everyone and missing for her,
 * with its "Delete".
 */
export async function textPostsOnPage(hostUserId: string, viewerId: string | null): Promise<{ posts: TextPostShown[]; box: { idStand: HostIdStand } | null }> {
  const nothing = { posts: [], box: null };
  if (!(await switches()).textPosts) return nothing;
  const own = viewerId === hostUserId;
  if (viewerId && !own && (await isBlockedEitherWay(viewerId, hostUserId))) return nothing;
  const [open] = await db.select({ userId: profiles.userId }).from(profiles).innerJoin(schema.user, eq(schema.user.id, profiles.userId)).where(and(eq(profiles.userId, hostUserId), pageIsOpen));
  if (!open) return nothing;
  const newest = (states: string[]) =>
    db
      .select({ id: posts.id, words: posts.words, createdAt: posts.createdAt, state: posts.state, note: posts.decidedNote })
      .from(posts)
      .where(and(eq(posts.userId, hostUserId), inArray(posts.state, states)))
      .orderBy(desc(posts.createdAt), desc(posts.id))
      .limit(TEXT_POSTS.onPage);
  const rows = own ? [...(await newest(SEEN)), ...(await newest(["taken_down"]))].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1)) : await newest(SEEN);
  return {
    posts: rows.map((row) => ({ id: row.id, words: row.words, createdAt: row.createdAt, takenDown: row.state === "taken_down" ? (row.note ?? "") : null })),
    box: own ? { idStand: hostIdStand(await identityState(hostUserId)) } : null,
  };
}

/** The newest text posts there are, for the founder's list: nobody reads a post before it shows, so this is where one is read. */
export async function allTextPosts(limit: number = TEXT_POSTS.staffList): Promise<Array<{ id: string; handle: string; hostName: string; words: string; createdAt: Date; state: string; note: string | null }>> {
  return db
    .select({ id: posts.id, handle: profiles.handle, hostName: profiles.displayName, words: posts.words, createdAt: posts.createdAt, state: posts.state, note: posts.decidedNote })
    .from(posts)
    .innerJoin(profiles, eq(profiles.userId, posts.userId))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit);
}
