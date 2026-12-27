/**
 * Short text posts by hosts (plans/144-text-posts-by-hosts.md): the steps, and what the website's pages read.
 *
 * Nobody at Connect reads a post before it shows. So a post is checked before it is saved (no web address, no
 * word the message filter refuses), and the founder can take one down. Every step and every reading asks the
 * founder's switch afresh: while it is off nobody can write, and no text post is shown anywhere.
 *
 * Built so far (parts 1 to 3): writing, her own page, "Delete", "Report" with the hide at three reports, the
 * founder's "Take down", "Restore" and "Let it go", the stop after two posts taken down, and her followers' home
 * feed on the website with the line she writes in on her own home page. The phone apps come with part 4.
 *
 * The readings here are the website's own. What the phone apps are handed (src/lib/app-door) is not touched: an
 * older copy of the app throws its whole answer away when a card is not a video.
 */
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, ne, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { recordAdminAction } from "@/lib/safety/audit";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { openPhotosOf } from "@/lib/profiles/photo";
import { hostIdStand, identityState, type HostIdStand } from "@/lib/safety/identity";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { switches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { FEED, HOST_PAGE, isPostId, type After } from "./rules";
import { hasWebAddress, lengthOf, readNote, readWords, TEXT_POST_PLACE, TEXT_POSTS, type WriteRefusal } from "./text-rules";
import { words as wordsOf } from "@/words/areas";

const posts = schema.textPosts;
const profiles = schema.hostProfiles;
const reports = schema.reports;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The states in which everyone who may see her page sees a post: as written, or restored by the founder. */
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
    // Every post of hers that is kept counts. A deleted one does not, so fixing a typo costs her nothing (M6): neither
    // one that is gone, nor one she deleted while it was reported, which is only kept for the founder.
    const since = new Date(now.getTime() - TEXT_POSTS.withinHours * 3_600_000);
    const [{ written }] = await tx.select({ written: sql<number>`count(*)::int` }).from(posts).where(and(eq(posts.userId, userId), gt(posts.createdAt, since), ne(posts.state, "withdrawn")));
    if (written >= TEXT_POSTS.most) return refused("too_many");
    if (hasWebAddress(words)) return refused("web_address");
    if (hasNotAllowedWord(words)) return refused("word");
    const [made] = await tx.insert(posts).values({ userId, words, createdAt: now }).returning({ id: posts.id });
    return { ok: true, id: made.id };
  });
}

/**
 * The sentence she reads when a post was not posted, in her language (English when left out). Her words stay in
 * the box. Without the ID check it is the line that stands under a form that is greyed out, which the identity
 * check's own area says ("id-check").
 */
export function writeRefusedWords(refused: { why: WriteRefusal; length: number }, language: Language = ENGLISH): string {
  const said = wordsOf(language, "posts-refusals");
  switch (refused.why) {
    case "nothing":
      return said.nothing;
    case "too_long":
      return say(said.tooLong, { max: TEXT_POSTS.wordsMax, has: refused.length }, language);
    case "web_address":
      return said.webAddress;
    case "word":
      return say(said.notAllowed, { app: APP_NAME }, language);
    case "too_many":
      return say(said.tooMany, { most: TEXT_POSTS.most, hours: TEXT_POSTS.withinHours }, language);
    case "stopped":
      return stoppedSaid(language);
    case "id":
      return wordsOf(language, "id-check").needed.toUse;
    case "not_now":
      return said.notNow;
  }
}

/** "You cannot post at the moment, because two of your posts were removed. …", with the address she can write to: also the line in the place of her writing line. */
export const stoppedSaid = (language: Language = ENGLISH): string => say(wordsOf(language, "posts-refusals").stopped, { supportEmail: SUPPORT_EMAIL }, language);

/**
 * "Delete" under one of her own posts. Only her own post, and only one that is shown: a post that three reports
 * have hidden, or that the founder took down, stays (otherwise "Delete" would be the way round the two strikes).
 *
 * A post nobody reported is gone for good ("deleted"). A post with an open report about it, made after the
 * founder's last decision on that post, is gone for everyone at once too, but kept, out of sight, until the
 * founder has pressed "Take down" or "Let it go" ("kept", M9). The post's line is held while this looks: a report
 * holds it too, so a report sent at the same moment comes before the delete or finds no post.
 */
export async function deleteTextPost(userId: string, postId: string): Promise<"deleted" | "kept" | "no"> {
  if (!isPostId(postId)) return "no";
  return db.transaction(async (tx) => {
    const [post] = await tx.select({ decidedAt: posts.decidedAt }).from(posts).where(and(eq(posts.id, postId), eq(posts.userId, userId), inArray(posts.state, SEEN))).for("update");
    if (!post) return "no";
    const [reported] = await tx
      .select({ id: reports.id })
      .from(reports)
      .where(and(eq(reports.context, TEXT_POST_PLACE), eq(reports.contextId, postId.toLowerCase()), eq(reports.status, "open"), post.decidedAt ? gt(reports.createdAt, post.decidedAt) : undefined))
      .limit(1);
    if (reported) {
      await tx.update(posts).set({ state: "withdrawn" }).where(eq(posts.id, postId));
      return "kept";
    }
    await tx.delete(posts).where(eq(posts.id, postId));
    return "deleted";
  });
}

/**
 * One text post, for the report form and for the report itself (src/lib/safety/reports.ts): only a post the person
 * asking can really see right now. The founder's switch, her page open to everyone, the post shown, and no block
 * either way: someone she blocked, or who blocked her, cannot report her post. Null otherwise, which gives nothing
 * away.
 */
export async function openTextPost(postId: string, viewerId: string): Promise<{ id: string; hostId: string; hostName: string; words: string; createdAt: Date } | null> {
  if (!isPostId(postId) || !(await switches()).textPosts) return null;
  const [found] = await db
    .select({ id: posts.id, hostId: posts.userId, hostName: profiles.displayName, words: posts.words, createdAt: posts.createdAt })
    .from(posts)
    .innerJoin(profiles, eq(profiles.userId, posts.userId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(and(eq(posts.id, postId), inArray(posts.state, SEEN), pageIsOpen));
  if (!found || (viewerId !== found.hostId && (await isBlockedEitherWay(viewerId, found.hostId)))) return null;
  return found;
}

/**
 * A report about a text post, inside the report's own database step and BEFORE the report is written: the post's
 * line is held from here until that step ends. So three reports sent at the same moment are written and counted
 * one after the other, and the third always hides the post. False when the post is not shown any more (in this
 * very moment she deleted it, the founder took it down, or three others hid it): then no report is written.
 *
 * Her own line is asked for first, as lightly as the report's own writing asks for it: an account being deleted
 * holds that line and then deletes her posts, so asked the other way round the two could wait for each other.
 */
export async function holdTextPost(tx: Tx, postId: string, hostId: string): Promise<boolean> {
  await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, hostId)).for("key share");
  const [post] = await tx.select({ id: posts.id }).from(posts).where(and(eq(posts.id, postId), inArray(posts.state, SEEN))).for("update");
  return Boolean(post);
}

/**
 * Right after the report is written, with the post's line still held: when three different people have an open
 * report about this post, made within the last 7 days, it is hidden until the founder has looked (M5, and the
 * founder's 7 days: three reports spread over months are not one wave). Every report reaches the founder, but
 * only a reporter whose account is at least 3 days old, and neither paused nor closed, counts toward the three:
 * a report needs no more than a confirmed email address. One person counts once, however many reports they send,
 * and whatever reasons the three chose.
 *
 * Only a post the founder has not decided on is hidden ("shown"). One the founder has restored ("cleared")
 * never is: three people who dislike a host must not be able to silence her twice.
 */
export async function hideAtThreeReports(tx: Tx, postId: string, now: Date): Promise<void> {
  const oldEnough = new Date(now.getTime() - TEXT_POSTS.reporterDays * 24 * 3_600_000);
  const since = new Date(now.getTime() - TEXT_POSTS.reportsWithinDays * 24 * 3_600_000);
  const [{ people }] = await tx
    .select({ people: sql<number>`count(distinct ${reports.reporterId})::int` })
    .from(reports)
    .innerJoin(schema.user, eq(schema.user.id, reports.reporterId))
    .where(and(eq(reports.context, TEXT_POST_PLACE), eq(reports.contextId, postId), eq(reports.status, "open"), gt(reports.createdAt, since), lte(schema.user.createdAt, oldEnough), isNull(schema.user.pausedAt), isNull(schema.user.closedAt)));
  if (people >= TEXT_POSTS.hideAtReporters) await tx.update(posts).set({ state: "waiting" }).where(and(eq(posts.id, postId), eq(posts.state, "shown")));
}

/**
 * The host's lock for the founder's steps: her own line and then her profile's, the two lines "Post" holds, in the
 * same order (and the order in which deleting an account takes them, before it deletes her posts). Her own line is held only as hard as a pause holds it, so that a request or a report that names her
 * can still be written meanwhile. Gives back her profile's line (null for someone who has no page).
 */
async function holdHost(tx: Tx, userId: string): Promise<{ handle: string; stoppedAt: Date | null } | null> {
  await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, userId)).for("no key update");
  const [page] = await tx.select({ handle: profiles.handle, stoppedAt: profiles.textPostsStoppedAt }).from(profiles).where(eq(profiles.userId, userId)).for("update");
  return page ?? null;
}

/** How many of her posts are taken down right now: her strikes. */
async function takenDownOf(tx: Tx, userId: string): Promise<number> {
  const [{ down }] = await tx.select({ down: sql<number>`count(*)::int` }).from(posts).where(and(eq(posts.userId, userId), eq(posts.state, "taken_down")));
  return down;
}

/**
 * The founder's "Take down": the post is shown to nobody but her, greyed, with the few words typed here, which
 * must be filled (the Community Rules promise "We tell the person which rule it is about"). Any post that is not
 * taken down already: one that is shown, one that three reports have hidden, one she deleted while it was
 * reported. It can be undone with "Restore".
 *
 * The second post of hers that is taken down stops her posting until the founder presses "Let her post again"
 * (M7): "stopped". Her posts that are taken down are counted with her lock held, taken before the post's line, so
 * two posts taken down at the same moment are both counted. Nothing else of hers changes. The step and its lines
 * in the record of staff actions are saved together.
 */
export async function takeDownTextPost(input: { postId: string; adminId: string; note: string }, now: Date = new Date()): Promise<"done" | "stopped" | "no_note" | "gone"> {
  const note = readNote(input.note);
  if (!note) return "no_note";
  if (!isPostId(input.postId)) return "gone";
  return db.transaction(async (tx) => {
    const [whose] = await tx.select({ userId: posts.userId }).from(posts).where(eq(posts.id, input.postId));
    if (!whose) return "gone";
    const host = await holdHost(tx, whose.userId);
    const [post] = await tx
      .update(posts)
      .set({ state: "taken_down", decidedBy: input.adminId, decidedAt: now, decidedNote: note })
      .where(and(eq(posts.id, input.postId), ne(posts.state, "taken_down")))
      .returning({ userId: posts.userId });
    if (!post) return "gone";
    const name = `@${host?.handle ?? post.userId}`;
    // The record says whose post it was: the list of staff actions shows only these words.
    await recordAdminAction({ adminId: input.adminId, action: "text post taken down", targetUserId: post.userId, targetId: input.postId, detail: `${name}: ${note}` }, tx);
    const down = await takenDownOf(tx, post.userId);
    if (!host || host.stoppedAt || down < TEXT_POSTS.strikes) return "done";
    await tx.update(profiles).set({ textPostsStoppedAt: now }).where(eq(profiles.userId, post.userId));
    await recordAdminAction({ adminId: input.adminId, action: "text posting stopped", targetUserId: post.userId, detail: `${name}: ${down} of her posts are taken down` }, tx);
    return "stopped";
  });
}

/**
 * The founder's "Restore", on a post that was taken down or that three reports have hidden: everyone who may
 * see her page sees it again, and reports no longer hide it ("cleared").
 *
 * It undoes "Take down" whole: when fewer than two of her posts are still taken down afterwards, she can post
 * again ("posting_again"). False when the post is gone, or is neither taken down nor hidden.
 */
export async function showTextPostAgain(input: { postId: string; adminId: string }, now: Date = new Date()): Promise<"shown" | "posting_again" | false> {
  if (!isPostId(input.postId)) return false;
  return db.transaction(async (tx) => {
    const [whose] = await tx.select({ userId: posts.userId }).from(posts).where(eq(posts.id, input.postId));
    if (!whose) return false;
    const host = await holdHost(tx, whose.userId);
    const [post] = await tx
      .update(posts)
      .set({ state: "cleared", decidedBy: input.adminId, decidedAt: now, decidedNote: null })
      .where(and(eq(posts.id, input.postId), inArray(posts.state, ["taken_down", "waiting"])))
      .returning({ userId: posts.userId });
    if (!post) return false;
    const name = `@${host?.handle ?? post.userId}`;
    await recordAdminAction({ adminId: input.adminId, action: "text post restored", targetUserId: post.userId, targetId: input.postId, detail: name }, tx);
    if (!host?.stoppedAt || (await takenDownOf(tx, post.userId)) >= TEXT_POSTS.strikes) return "shown";
    await tx.update(profiles).set({ textPostsStoppedAt: null }).where(eq(profiles.userId, post.userId));
    await recordAdminAction({ adminId: input.adminId, action: "text posting allowed again", targetUserId: post.userId, detail: name }, tx);
    return "posting_again";
  });
}

/**
 * The founder's "Let it go", on a post she deleted while it was reported: it is deleted for good, as she asked,
 * and counts as no strike. The reports about it keep its words as they were.
 */
export async function letTextPostGo(input: { postId: string; adminId: string }): Promise<boolean> {
  if (!isPostId(input.postId)) return false;
  return db.transaction(async (tx) => {
    const [whose] = await tx.select({ userId: posts.userId }).from(posts).where(eq(posts.id, input.postId));
    if (!whose) return false;
    const host = await holdHost(tx, whose.userId);
    const [post] = await tx.delete(posts).where(and(eq(posts.id, input.postId), eq(posts.state, "withdrawn"))).returning({ userId: posts.userId });
    if (!post) return false;
    await recordAdminAction({ adminId: input.adminId, action: "text post let go", targetUserId: post.userId, targetId: input.postId, detail: `@${host?.handle ?? post.userId}` }, tx);
    return true;
  });
}

/**
 * The founder's "Let her post again", for a host whose posting was stopped (M7). Her posts that were taken down
 * stay taken down, so the next one that is taken down stops her again.
 *
 * `since`: the moment of the stop the founder was looking at; given, only that very stop is lifted (a page left
 * open cannot lift a later stop of the same host), as with a pause (`liftPause`).
 */
export async function letPostAgain(input: { hostUserId: string; adminId: string; since?: Date }): Promise<boolean> {
  return db.transaction(async (tx) => {
    await holdHost(tx, input.hostUserId);
    const [page] = await tx
      .update(profiles)
      .set({ textPostsStoppedAt: null })
      .where(and(eq(profiles.userId, input.hostUserId), isNotNull(profiles.textPostsStoppedAt), input.since ? eq(profiles.textPostsStoppedAt, input.since) : undefined))
      .returning({ handle: profiles.handle });
    if (!page) return false;
    await recordAdminAction({ adminId: input.adminId, action: "text posting allowed again", targetUserId: input.hostUserId, detail: `@${page.handle}` }, tx);
    return true;
  });
}

export type TextPostShown = {
  id: string;
  words: string;
  createdAt: Date;
  /** Only her own view ever holds a post that was taken down: the founder's few words. Null for a post that is shown. */
  takenDown: string | null;
  /** Only her own view ever holds a post that three reports have hidden until the founder has looked. */
  waiting: boolean;
};

/**
 * A host's text posts for her page on the website, the newest first, and whether the person looking gets the box
 * "Write a post". By the rules her videos have (M11): only on a page that is open to everyone, to nobody she
 * blocked or who blocked her, to nobody while her account is paused. She herself also gets the ones the founder
 * took down and the ones three reports have hidden, each in its place in the order, and the box, with where she
 * stands with the ID check. A post she deleted while it was reported is kept for the founder only: she does not
 * get it.
 *
 * Not all of them at once (the founder, 17 December 2026: "Show more" keeps going until her first post). Without
 * `after`: one more than her page shows at first. With it: every post down to that place, and one more than a
 * press on "Show more" brings after it. The page puts them into one order with her videos and cuts there
 * (`pagePosts`); the one more tells it whether the button stays. The place is a moment and a post's number, so a
 * post that is deleted or hidden between two presses makes the list neither skip nor repeat one. (The address
 * carries the moment in whole milliseconds, so the reading orders and compares by whole milliseconds too.)
 */
export async function textPostsOnPage(hostUserId: string, viewerId: string | null, after: After | null = null): Promise<{ posts: TextPostShown[]; box: { idStand: HostIdStand; /** Two of her posts were taken down: the box is closed, with the sentence. */ stopped: boolean } | null }> {
  const nothing = { posts: [], box: null };
  if (!(await switches()).textPosts) return nothing;
  // Only for someone signed in (the founder, 18 December 2026), as her videos (profiles/host-page.ts): a visitor's page is for booking a call.
  if (!viewerId) return nothing;
  const own = viewerId === hostUserId;
  if (viewerId && !own && (await isBlockedEitherWay(viewerId, hostUserId))) return nothing;
  const [open] = await db.select({ userId: profiles.userId, stoppedAt: profiles.textPostsStoppedAt }).from(profiles).innerJoin(schema.user, eq(schema.user.id, profiles.userId)).where(and(eq(profiles.userId, hostUserId), pageIsOpen));
  if (!open) return nothing;
  // The moment to the millisecond, as the page's address carries it and as the page orders (`pagePosts`): one order
  // here and there, also for rows written with a finer moment than the website ever writes.
  const moment = sql`date_trunc('milliseconds', ${posts.createdAt})`;
  const read = (range?: SQL, most?: number) => {
    const rows = db
      .select({ id: posts.id, words: posts.words, createdAt: posts.createdAt, state: posts.state, note: posts.decidedNote })
      .from(posts)
      .where(and(eq(posts.userId, hostUserId), inArray(posts.state, own ? [...SEEN, "taken_down", "waiting"] : SEEN), range))
      .orderBy(desc(moment), desc(posts.id));
    return most ? rows.limit(most) : rows;
  };
  const place = after ? sql`(${after.at.toISOString()}::timestamptz, ${after.id}::uuid)` : null;
  const rows = place ? [...(await read(sql`(${moment}, ${posts.id}) >= ${place}`)), ...(await read(sql`(${moment}, ${posts.id}) < ${place}`, HOST_PAGE.more + 1))] : await read(undefined, HOST_PAGE.first + 1);
  return {
    posts: rows.map((row) => ({ id: row.id, words: row.words, createdAt: row.createdAt, takenDown: row.state === "taken_down" ? (row.note ?? "") : null, waiting: row.state === "waiting" })),
    box: own ? { idStand: hostIdStand(await identityState(hostUserId)), stopped: open.stoppedAt !== null } : null,
  };
}

/**
 * The text posts a person may have in their home feed on the website (part 3), the newest first: posts that
 * everyone sees, of the last 30 days, of hosts the person follows now, whose page is open to everyone and whose
 * account is neither paused nor closed, with the founder's switch on and no block between the two. The rules a
 * video in the feed has (`feedRows` in views.ts), held here for a text post. Never a host the person does not
 * follow: a text post is not shown as a suggested host's post (M11).
 *
 * `ids`: only these posts, for the cards a page asks for by their numbers.
 */
export async function textPostsForFeed(viewerId: string, now: Date, ids?: readonly string[]) {
  if ((ids && ids.length === 0) || !(await switches()).textPosts) return [];
  return db
    .select({ id: posts.id, words: posts.words, publishedAt: posts.createdAt, hostId: posts.userId, handle: profiles.handle, hostName: profiles.displayName, pricePer15Cents: profiles.pricePer15Cents, priceCurrency: profiles.priceCurrency })
    .from(posts)
    .innerJoin(profiles, eq(profiles.userId, posts.userId))
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(
      and(
        ids ? inArray(posts.id, [...ids]) : undefined,
        sql`exists (select 1 from "follows" f where f.host_id = ${posts.userId} and f.follower_id = ${viewerId} and f.unfollowed_at is null)`,
        inArray(posts.state, SEEN),
        gt(posts.createdAt, new Date(now.getTime() - FEED.days * 24 * 3_600_000)),
        pageIsOpen,
        sql`not exists (select 1 from "blocks" b where (b.blocker_id = ${viewerId} and b.blocked_id = ${posts.userId}) or (b.blocker_id = ${posts.userId} and b.blocked_id = ${viewerId}))`,
      ),
    )
    .orderBy(desc(posts.createdAt), desc(posts.id))
    // As many as are read of videos: the feed's order is made from these.
    .limit(FEED.most * 5);
}

/**
 * A host's own text posts that everyone who may see her page sees, the newest first, for her page "Post results"
 * (plans/161-post-results.md): with the founder's switch on and her account neither paused nor closed, as her
 * videos are read (`postsOfHost`). Whether her page is open to everyone is the caller's to ask.
 */
export async function shownTextPostsOf(hostUserId: string, most: number): Promise<Array<{ id: string; words: string; createdAt: Date }>> {
  if (!(await switches()).textPosts) return [];
  return db
    .select({ id: posts.id, words: posts.words, createdAt: posts.createdAt })
    .from(posts)
    .innerJoin(schema.user, eq(schema.user.id, posts.userId))
    .where(and(eq(posts.userId, hostUserId), inArray(posts.state, SEEN), isNull(schema.user.pausedAt), isNull(schema.user.closedAt)))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(most);
}

/**
 * The line a host writes in on her own home page (part 3): only for a host who may write right now. The founder's
 * switch on, her page open to everyone, her account not paused, the ID check passed, her posting not stopped: what
 * "Post" itself asks (`writeTextPost`), which still decides afresh at every press. Null for everyone else: the
 * home page has no closed line; that one stands on her own page, with the way to the check.
 */
export async function writeLineOnHome(userId: string): Promise<{ handle: string; name: string; photoId: string | null } | null> {
  if (!(await switches()).textPosts) return null;
  const [open] = await db.select({ handle: profiles.handle, name: profiles.displayName, stoppedAt: profiles.textPostsStoppedAt }).from(profiles).innerJoin(schema.user, eq(schema.user.id, profiles.userId)).where(and(eq(profiles.userId, userId), pageIsOpen));
  if (!open || open.stoppedAt || !(await identityState(userId)).passed) return null;
  return { handle: open.handle, name: open.name, photoId: (await openPhotosOf([userId])).get(userId) ?? null };
}

export type StaffTextPost = { id: string; hostUserId: string; handle: string; hostName: string; words: string; createdAt: Date; state: string; note: string | null; /** Open reports about it. */ reports: number };

const staffPosts = () =>
  db
    .select({
      id: posts.id,
      hostUserId: posts.userId,
      handle: profiles.handle,
      hostName: profiles.displayName,
      words: posts.words,
      createdAt: posts.createdAt,
      state: posts.state,
      note: posts.decidedNote,
      reports: sql<number>`(select count(*)::int from "reports" r where r.context = ${TEXT_POST_PLACE} and r.context_id = ${posts.id}::text and r.status = 'open')`,
    })
    .from(posts)
    .innerJoin(profiles, eq(profiles.userId, posts.userId));

/** The posts that wait for the founder, the oldest first: hidden by three reports, or deleted by her while reported. All of them. */
export async function textPostsWaiting(): Promise<StaffTextPost[]> {
  return staffPosts().where(inArray(posts.state, ["waiting", "withdrawn"])).orderBy(asc(posts.createdAt), asc(posts.id));
}

/** The newest text posts that are shown, for the founder's list: nobody reads a post before it shows, so this is where one is read. */
export async function allTextPosts(limit: number = TEXT_POSTS.staffList): Promise<StaffTextPost[]> {
  return staffPosts().where(inArray(posts.state, SEEN)).orderBy(desc(posts.createdAt), desc(posts.id)).limit(limit);
}

/** Every post that is taken down, the newest first: however old it is, the founder can restore it. */
export async function textPostsTakenDown(): Promise<StaffTextPost[]> {
  return staffPosts().where(eq(posts.state, "taken_down")).orderBy(desc(posts.createdAt), desc(posts.id));
}

/** The hosts who cannot post because two of their posts were taken down, for the founder's "Let her post again". */
export async function hostsStoppedPosting(): Promise<Array<{ userId: string; handle: string; hostName: string; stoppedAt: Date }>> {
  const rows = await db.select({ userId: profiles.userId, handle: profiles.handle, hostName: profiles.displayName, stoppedAt: profiles.textPostsStoppedAt }).from(profiles).where(isNotNull(profiles.textPostsStoppedAt)).orderBy(asc(profiles.textPostsStoppedAt));
  return rows.flatMap((row) => (row.stoppedAt ? [{ ...row, stoppedAt: row.stoppedAt }] : []));
}

/** Where each of these text posts stands now, for the reports about them. A post that is gone is not in the answer. */
export async function textPostStates(ids: string[]): Promise<Map<string, string>> {
  const asked = ids.filter(isPostId);
  if (asked.length === 0) return new Map();
  const rows = await db.select({ id: posts.id, state: posts.state }).from(posts).where(inArray(posts.id, asked));
  return new Map(rows.map((row) => [row.id, row.state]));
}
