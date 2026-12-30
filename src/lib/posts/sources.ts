/**
 * A host's sources of posts (plans/103-new-videos-as-posts.md): the steps that open one, switch
 * it on and off, and delete it with the account it was proven for.
 *
 * The steps ending in "InStep" run inside another file's database step, with the profile's lock
 * held (profiles.ts, closing.ts). This file imports neither of them, so both can use it.
 */
import { and, eq, gt, isNotNull, ne, notExists, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { switches } from "@/lib/safety/switches";
import { hintsWith, type HubQuestion } from "./push";
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { isAccountKey, isPostId, isPostNetwork, type PostNetwork, stateFor } from "./rules";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const sources = schema.postSources;
const posts = schema.networkPosts;

/**
 * An account was just proven by reading its bio, and the same answer carried the network's
 * lasting number for it. The source is opened in that same step. `on`: switched on from this
 * moment (the founder's decision of 8 December 2026: on from the moment she confirms, with a line
 * telling her). The caller says no while the founder has not switched posts on for that network:
 * such a host was told nothing, so her slide starts off, and she can move it herself later.
 * Whatever source she had on that network before goes first, with its posts.
 *
 * Says whether a source was opened. It is not when the number is another host's source already:
 * the database refuses a second owner, and this step must not fail for it.
 */
export async function openSourceInStep(tx: Tx, input: { userId: string; network: string; accountKey: string | undefined; nameKey: string; on: boolean }, now: Date): Promise<boolean> {
  const { userId, network, accountKey, nameKey } = input;
  if (!isPostNetwork(network) || !accountKey || !isAccountKey(network, accountKey)) return false;
  await tx.delete(sources).where(and(eq(sources.userId, userId), eq(sources.network, network)));
  const opened = await tx
    .insert(sources)
    .values({ userId, network, accountKey, nameKey, isOn: input.on, startedAt: now, nextLookAt: now })
    .onConflictDoNothing()
    .returning({ id: sources.id });
  return opened.length > 0;
}

/**
 * The networks she has stored posts from: what unlinking that account would take with it (plans/192, part 2).
 * Read from the posts themselves, not from her slide or the founder's switch: a network that is switched off for
 * now still has her posts, and they would be gone when it is switched on again (CodeRabbit's check).
 */
export async function networksWithPosts(userId: string): Promise<Set<string>> {
  const rows = await db.selectDistinct({ network: sources.network }).from(sources).innerJoin(posts, eq(posts.sourceId, sources.id)).where(eq(sources.userId, userId));
  return new Set(rows.map((row) => row.network));
}

/**
 * Called at the end of every step that changes a host's confirmed accounts, beside the step that
 * drops her photo: a source whose account is no longer her confirmed account on that network,
 * under the name it was proven with, is deleted. Its posts go with it, in the same step.
 */
export async function dropSourcesIfAccountGone(tx: Tx, userId: string): Promise<void> {
  const accounts = schema.socialAccounts;
  await tx.delete(sources).where(
    and(
      eq(sources.userId, userId),
      notExists(
        tx
          .select({ one: sql`1` })
          .from(accounts)
          .where(and(eq(accounts.userId, userId), eq(accounts.network, sources.network), eq(accounts.nameKey, sources.nameKey), isNotNull(accounts.confirmedAt))),
      ),
    ),
  );
}

/**
 * A channel was proven by signing in (plans/104-connect-your-youtube.md): its videos are shown from that moment.
 *
 * Signing in again with the channel whose videos are shown already changes nothing about them: the posts stay, and
 * so does her slide, on or off. Only the channel's @name is brought up to date, so that the source still belongs
 * to the confirmed account under its new name. Any other channel of hers on this network is replaced.
 * Called before the account itself is written, inside the same step, with the profile's lock held.
 *
 * False when this channel's videos are shown for another host already. The caller then gives the whole step up:
 * by then her own older source is deleted here, and must not stay deleted.
 */
export async function sourceOfSignedInStep(tx: Tx, input: { userId: string; network: string; accountKey: string; nameKey: string; on: boolean }, now: Date): Promise<boolean> {
  const { userId, network, accountKey, nameKey } = input;
  if (!isPostNetwork(network) || !isAccountKey(network, accountKey)) return true;
  const kept = await tx
    .update(sources)
    .set({ nameKey })
    .where(and(eq(sources.userId, userId), eq(sources.network, network), eq(sources.accountKey, accountKey)))
    .returning({ id: sources.id });
  return kept.length > 0 || (await openSourceInStep(tx, input, now));
}

/**
 * Whether this channel's videos are shown for someone else already. Asked when a person with no host profile
 * connects a channel (plans/129-customers-connect-accounts.md): no source is opened for them, but a channel that
 * is another person's source is still not theirs to connect, exactly as for a host.
 */
export async function sourceIsAnothers(tx: Tx, input: { userId: string; network: string; accountKey: string }): Promise<boolean> {
  const [held] = await tx
    .select({ id: sources.id })
    .from(sources)
    .where(and(eq(sources.network, input.network), eq(sources.accountKey, input.accountKey), ne(sources.userId, input.userId)))
    .limit(1);
  return Boolean(held);
}

/** Her account is closed or deleted: every source goes, with its posts, at once. */
export async function deleteSourcesInStep(tx: Tx, userId: string): Promise<void> {
  await tx.delete(sources).where(eq(sources.userId, userId));
}

export type SlideOutcome =
  | "on"
  | "off"
  /** There is no source to switch on: the account's lasting number was never read. It has to be proven for this first. */
  | "needs_proof";

/**
 * The host's slide "Show my new videos on Connect".
 * Off: the posts of that network are deleted in the same step. The source stays, switched off:
 * its number was proven and does not need proving again.
 * On: it starts afresh from this moment, as on the day it was opened.
 */
export async function setSourceOn(userId: string, network: PostNetwork, on: boolean, now: Date = new Date()): Promise<SlideOutcome> {
  return db.transaction(async (tx) => {
    // The source's own line is the lock: the helper takes it too before it writes a post.
    const [source] = await tx
      .select({ id: sources.id, isOn: sources.isOn })
      .from(sources)
      .where(and(eq(sources.userId, userId), eq(sources.network, network)))
      .for("update");
    if (!source) return on ? "needs_proof" : "off";
    if (!on) {
      await tx.update(sources).set({ isOn: false, failingSince: null }).where(eq(sources.id, source.id));
      await tx.delete(posts).where(eq(posts.sourceId, source.id));
      return "off";
    }
    if (!source.isOn) await tx.update(sources).set({ isOn: true, startedAt: now, lookedAt: null, nextLookAt: now, failingSince: null, hinted: [] }).where(eq(sources.id, source.id));
    return "on";
  });
}

/**
 * Google's hub asks back: "did you really ask for this channel's messages?" (part 4).
 * Yes to a sign-up only when the channel is a source that is switched on, the founder has posts on
 * for YouTube, and Connect did ask within the last day. The hub's own length for the sign-up is
 * written down in the same step. Yes to an ending only when no source that is on reads that channel.
 */
export async function answerHub(question: HubQuestion, now: Date = new Date()): Promise<boolean> {
  const ofChannel = and(eq(sources.network, "youtube"), eq(sources.accountKey, question.channel));
  if (question.mode === "unsubscribe") {
    const [on] = await db.select({ id: sources.id }).from(sources).where(and(ofChannel, eq(sources.isOn, true))).limit(1);
    if (on) return false;
    // Only while the slide is still off: one switched on a moment ago may just have been given a new sign-up.
    await db.update(sources).set({ pushUntil: null }).where(and(ofChannel, eq(sources.isOn, false)));
    return true;
  }
  if (!(await switches()).postsNetworks.includes("youtube")) return false;
  const agreed = await db
    .update(sources)
    .set({ pushUntil: new Date(now.getTime() + question.leaseSeconds * 1000) })
    .where(and(ofChannel, eq(sources.isOn, true), gt(sources.pushAskedAt, new Date(now.getTime() - 24 * 3_600_000))))
    .returning({ id: sources.id });
  return agreed.length > 0;
}

/**
 * A message from the hub named these videos of a channel (part 4). They are kept as hints, and the
 * channel is looked at in the helper's next round (within about a minute), where YouTube itself is
 * asked about them. Nothing happens for a channel that is no source, or whose slide is off.
 */
export async function takeHints(channel: string, videos: readonly string[], now: Date = new Date()): Promise<void> {
  if (videos.length === 0) return;
  await db.transaction(async (tx) => {
    // The source's own line is the lock, as everywhere: the helper holds it while it empties the hints it has asked about.
    const [source] = await tx
      .select({ id: sources.id, hinted: sources.hinted, nextLookAt: sources.nextLookAt })
      .from(sources)
      .where(and(eq(sources.network, "youtube"), eq(sources.accountKey, channel), eq(sources.isOn, true)))
      .for("update");
    if (!source) return;
    // A channel that was due already keeps its place in the queue: a message never moves it back.
    const due = source.nextLookAt.getTime() < now.getTime() ? source.nextLookAt : now;
    await tx.update(sources).set({ hinted: hintsWith(source.hinted, videos), nextLookAt: due }).where(eq(sources.id, source.id));
  });
}

/**
 * "Hide" and "Show again" on one of her own posts. A post that is held back by a rule stays held.
 * A post shown again is held back at once when the title it has by now holds a refused word: its
 * title was kept up to date while it was hidden.
 *
 * Says where the post stands now, or nothing when this changed nothing (not her post, or not in
 * the state the button was for).
 */
export async function setPostHidden(userId: string, postId: string, hidden: boolean): Promise<"hidden" | "shown" | "held" | null> {
  if (!isPostId(postId)) return null;
  if (hidden) {
    const done = await db.update(posts).set({ state: "hidden" }).where(and(eq(posts.id, postId), eq(posts.userId, userId), eq(posts.state, "shown"))).returning({ id: posts.id });
    return done.length > 0 ? "hidden" : null;
  }
  return db.transaction(async (tx) => {
    const [post] = await tx.select({ words: posts.words }).from(posts).where(and(eq(posts.id, postId), eq(posts.userId, userId), eq(posts.state, "hidden"))).for("update");
    if (!post) return null;
    // Its title may have changed while it was hidden: the rule for a title is asked of the title of today.
    const state = stateFor(post.words, hasNotAllowedWord);
    await tx.update(posts).set({ state }).where(eq(posts.id, postId));
    return state;
  });
}

/**
 * Staff take a post down. The video's number is written down, so that it is never taken again,
 * and the post's line is deleted, both in one step. Says which host's post it was, or null when
 * there is no such post (any more).
 */
export async function refusePost(postId: string, by: string): Promise<{ userId: string; network: string; itemKey: string } | null> {
  if (!isPostId(postId)) return null;
  return db.transaction(async (tx) => {
    const [gone] = await tx.delete(posts).where(eq(posts.id, postId)).returning({ userId: posts.userId, network: posts.network, itemKey: posts.itemKey });
    if (!gone) return null;
    await tx.insert(schema.postRefusals).values({ network: gone.network, itemKey: gone.itemKey, by }).onConflictDoNothing();
    return gone;
  });
}
