/**
 * A host's sources of posts (plans/103-new-videos-as-posts.md): the steps that open one, switch
 * it on and off, and delete it with the account it was proven for.
 *
 * The steps ending in "InStep" run inside another file's database step, with the profile's lock
 * held (profiles.ts, closing.ts). This file imports neither of them, so both can use it.
 */
import { and, eq, isNotNull, notExists, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAccountKey, isPostNetwork, POSTS, type PostNetwork } from "./rules";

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
    if (!source.isOn) await tx.update(sources).set({ isOn: true, startedAt: now, lookedAt: null, nextLookAt: now, failingSince: null }).where(eq(sources.id, source.id));
    return "on";
  });
}

/**
 * "Hide" and "Show again" on one of her own posts. A post that is held back by a rule stays held.
 * A post shown again is also marked for a fresh look by the helper's next round (within about a
 * minute): while it was hidden, the rules were not applied to it, and it may have to be held back now.
 */
export async function setPostHidden(userId: string, postId: string, hidden: boolean, now: Date = new Date()): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return;
  await db
    .update(posts)
    .set(hidden ? { state: "hidden" } : { state: "shown", checkedAt: new Date(now.getTime() - (POSTS.recheckHours + 1) * 3_600_000) })
    .where(and(eq(posts.id, postId), eq(posts.userId, userId), eq(posts.state, hidden ? "shown" : "hidden")));
}

/**
 * Staff take a post down. The video's number is written down, so that it is never taken again,
 * and the post's line is deleted, both in one step. Says which host's post it was, or null when
 * there is no such post (any more).
 */
export async function refusePost(postId: string, by: string): Promise<{ userId: string; network: string; itemKey: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return null;
  return db.transaction(async (tx) => {
    const [gone] = await tx.delete(posts).where(eq(posts.id, postId)).returning({ userId: posts.userId, network: posts.network, itemKey: posts.itemKey });
    if (!gone) return null;
    await tx.insert(schema.postRefusals).values({ network: gone.network, itemKey: gone.itemKey, by }).onConflictDoNothing();
    return gone;
  });
}
