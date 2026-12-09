/**
 * The helper's work for posts (plans/103-new-videos-as-posts.md, plans/105-posts-without-a-key.md):
 * one round reads the list of each channel whose turn it is, and deletes what grew too old.
 * Called from worker/closer.ts, about once a minute, never waited for by anything else.
 *
 * A channel's public list is all that is read. What is in it becomes a post; a kept post that is
 * in it is seen again (and takes the title of today); a kept post that is no longer in it leaves.
 *
 * A network is never asked inside a database step. What it answered is written in one short step
 * that first takes the source's own line, the same line the host's slide takes: a slide switched
 * off, or an account removed, while YouTube was being asked means nothing is written.
 */
import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { hasNotAllowedWord } from "@/lib/conversations/filter";
import { switches } from "@/lib/safety/switches";
import { HUB, lookEvery, publicBase, PUSH, signUpForm } from "./push";
import { beyondKept, cutWords, POSTS, stateFor, toTake, YOUTUBE_VIDEO } from "./rules";
import { youtube, type YouTubeReader } from "./youtube";

const sources = schema.postSources;
const posts = schema.networkPosts;

const minutes = (from: Date, n: number) => new Date(from.getTime() + n * 60_000);
const hours = (from: Date, n: number) => minutes(from, n * 60);

/** After "you ask too often", YouTube is left alone until this moment. Kept in the helper's memory only. */
let quietUntil = 0;

/** `confirmed`: kept posts seen in their channel's list again. `removed`: posts that left. */
export type RoundResult = { looked: number; taken: number; confirmed: number; removed: number; signedUp: number };

/** Sends one sign-up to Google's hub and says what the hub answered: its status, or null when it could not be reached. */
export type HubSender = (form: URLSearchParams) => Promise<number | null>;

const sendToHub: HubSender = async (form) => {
  try {
    const answer = await fetch(HUB, { method: "POST", body: form, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
    void answer.body?.cancel().catch(() => undefined);
    return answer.status;
  } catch {
    return null;
  }
};

/**
 * One round. Only the check script passes a pretend YouTube or a pretend hub; a round with a
 * pretend YouTube never talks to the real hub.
 */
export async function runPostRound(now: Date = new Date(), options: { reader?: YouTubeReader; hub?: HubSender } = {}): Promise<RoundResult> {
  const result: RoundResult = { looked: 0, taken: 0, confirmed: 0, removed: 0, signedUp: 0 };
  // Whatever was not seen in its channel's list for 30 days is deleted, whatever the switches say.
  const old = await db
    .delete(posts)
    .where(lt(posts.checkedAt, hours(now, -24 * POSTS.dropAfterDays)))
    .returning({ id: posts.id });
  result.removed += old.length;

  // The founder's switch is asked every round. While YouTube is not named, YouTube is not asked anything.
  if (!(await switches()).postsNetworks.includes("youtube")) return result;
  const reader = options.reader ?? youtube;
  // The hub is not YouTube's counted service: it is asked whatever YouTube said about asking too often.
  const hub = options.hub ?? (options.reader ? null : sendToHub);
  if (hub) result.signedUp = await signUps(now, hub).catch(() => 0);
  if (!options.reader && now.getTime() < quietUntil) return result;
  const quiet = () => {
    if (!options.reader) quietUntil = now.getTime() + POSTS.tooOftenWaitMinutes * 60_000;
  };

  const due = await db
    .select({
      id: sources.id,
      userId: sources.userId,
      accountKey: sources.accountKey,
      startedAt: sources.startedAt,
      lookedAt: sources.lookedAt,
      pushUntil: sources.pushUntil,
      hinted: sources.hinted,
    })
    .from(sources)
    .where(and(eq(sources.network, "youtube"), eq(sources.isOn, true), lte(sources.nextLookAt, now)))
    .orderBy(asc(sources.nextLookAt))
    .limit(POSTS.sourcesPerRound);
  for (const source of due) {
    const outcome = await lookAt(source, now, reader);
    result.looked++;
    result.taken += outcome.taken;
    result.confirmed += outcome.confirmed;
    result.removed += outcome.removed;
    if (outcome.tooOften) {
      quiet();
      return result;
    }
  }
  return result;
}

type Due = { id: string; userId: string; accountKey: string; startedAt: Date; lookedAt: Date | null; pushUntil: Date | null; hinted: string[] };

/**
 * Asks Google's hub to send YouTube's messages for the channels whose sign-up is missing or soon
 * over (part 4). Only where the site has an address the hub can reach. The hub answers at once
 * with "accepted" and then asks back at our address (src/app/api/youtube/feed/route.ts): only that
 * makes a sign-up count. So what is written here is only "asked", and the same channel is not
 * asked about again for an hour, whatever came of it.
 */
async function signUps(now: Date, hub: HubSender): Promise<number> {
  const base = publicBase(process.env.PUBLIC_APP_URL);
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!base || !secret) return 0;
  const due = await db
    .select({ id: sources.id, accountKey: sources.accountKey })
    .from(sources)
    .where(
      and(
        eq(sources.network, "youtube"),
        eq(sources.isOn, true),
        or(isNull(sources.pushUntil), lt(sources.pushUntil, hours(now, PUSH.renewBeforeHours))),
        or(isNull(sources.pushAskedAt), lt(sources.pushAskedAt, minutes(now, -PUSH.askAgainMinutes))),
      ),
    )
    .orderBy(sql`${sources.pushAskedAt} asc nulls first`)
    .limit(PUSH.askedPerRound);
  // All at once: a hub that answers slowly holds the round up by one wait, not by one wait for each channel.
  const taken = await Promise.all(
    due.map(async (source) => {
      // Written first: the hub may ask back before its own answer to us has arrived. Written only if the channel
      // is still on and nobody else asked meanwhile (a second helper during a hand-over, a slide just switched off).
      const mine = await db
        .update(sources)
        .set({ pushAskedAt: now })
        .where(and(eq(sources.id, source.id), eq(sources.isOn, true), or(isNull(sources.pushAskedAt), lt(sources.pushAskedAt, minutes(now, -PUSH.askAgainMinutes)))))
        .returning({ id: sources.id });
      if (mine.length === 0) return false;
      const status = await hub(signUpForm(source.accountKey, base, secret));
      if (status !== null && status >= 200 && status < 300) return true;
      console.warn(`[posts] the hub did not take a sign-up (${status ?? "not reached"})`);
      return false;
    }),
  );
  return taken.filter(Boolean).length;
}

type Looked = { taken: number; confirmed: number; removed: number; tooOften: boolean };

/**
 * Looks at one source: reads her channel's list, writes the posts that are new, marks the kept
 * ones that are still in it, and deletes the kept ones that have left it.
 */
async function lookAt(source: Due, now: Date, reader: YouTubeReader): Promise<Looked> {
  const nothing = { taken: 0, confirmed: 0, removed: 0 };
  // The hints as this look found them. A hint that arrives while the look is under way has marked the channel as
  // due; a look that could not read YouTube must not push that back, or the new video would wait 15 minutes.
  const hintsAtStart = sql`array[${sql.join(source.hinted.map((itemKey) => sql`${itemKey}`), sql`, `)}]::text[]`;
  const later = (wait: number, failing: boolean, tooOften = false) =>
    db
      .update(sources)
      .set({
        // "Too often" is YouTube's own word to wait: that wait holds whatever arrived.
        nextLookAt: tooOften
          ? minutes(now, wait)
          : sql`case when ${sources.hinted} <@ ${hintsAtStart} then ${minutes(now, wait).toISOString()}::timestamptz else ${now.toISOString()}::timestamptz end`,
        ...(failing ? { failingSince: sql`coalesce(${sources.failingSince}, ${now.toISOString()}::timestamptz)` } : {}),
      })
      .where(eq(sources.id, source.id));

  const list = await reader.list(source.accountKey).catch(() => ({ kind: "unavailable" as const }));
  if (list.kind === "too_often") {
    await later(POSTS.tooOftenWaitMinutes, false, true);
    return { ...nothing, tooOften: true };
  }
  if (list.kind !== "listed") {
    // The hints stay as they are: they are looked at with the first list that can be read.
    // Nothing is deleted for an answer that is no list, "no such channel" included: YouTube gives that answer and
    // "try later" by turns (seen for real on 8 December 2026), so it proves nothing about her videos.
    await later(POSTS.lookEveryMinutes, true);
    return { ...nothing, tooOften: false };
  }

  const listed = new Map(list.videos.map((video) => [video.itemKey, video]));
  const listedKeys = [...listed.keys()];
  // A video that YouTube's own message named and the list does not show (yet): the list is read once more, soon.
  const notYet = source.hinted.some((itemKey) => YOUTUBE_VIDEO.test(itemKey) && !listed.has(itemKey));
  // One video is one post, for good: a video that is anybody's post already is not taken again.
  const kept = listedKeys.length === 0 ? [] : await db.select({ itemKey: posts.itemKey }).from(posts).where(and(eq(posts.network, "youtube"), inArray(posts.itemKey, listedKeys)));
  const refused =
    listedKeys.length === 0
      ? []
      : await db
          .select({ itemKey: schema.postRefusals.itemKey })
          .from(schema.postRefusals)
          .where(and(eq(schema.postRefusals.network, "youtube"), inArray(schema.postRefusals.itemKey, listedKeys)));
  const taking = toTake(list.videos, new Set(kept.map((one) => one.itemKey)), new Set(refused.map((one) => one.itemKey)), {
    startedAt: source.startedAt,
    firstLook: source.lookedAt === null,
  });
  const fresh = list.videos.filter((video) => taking.includes(video.itemKey));

  const outcome = await db.transaction(async (tx) => {
    // The person first, then the source: the order everything locks in. (An owner deleting her account holds her own
    // line in full and then deletes the source; a post written here points at that line. Taking it first, lightly,
    // makes the two happen one after the other, never each waiting for the other.)
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, source.userId)).for("key share");
    // Then the source's own line. It must still be this one, switched on, started when we began, and not looked at
    // by anyone else since (a second helper during a hand-over): a list read earlier never undoes a later one, and
    // "her newest six" are taken once.
    const [still] = await tx
      .select({ id: sources.id, hinted: sources.hinted })
      .from(sources)
      .where(
        and(
          eq(sources.id, source.id),
          eq(sources.isOn, true),
          eq(sources.accountKey, source.accountKey),
          eq(sources.startedAt, source.startedAt),
          source.lookedAt ? eq(sources.lookedAt, source.lookedAt) : isNull(sources.lookedAt),
        ),
      )
      .for("update");
    if (!still) return nothing;
    // The founder's switch once more: switched off while YouTube answered, nothing more is written.
    if (!(await switches(tx)).postsNetworks.includes("youtube")) return nothing;

    // Her kept posts. In the list: seen again now. Not in the list: she deleted the video, made it private or
    // unlisted, or it is no longer among her newest. It leaves when it was last seen some hours ago AND the list
    // read before this one did not show it either: one list alone never removes a post, however long ago the one
    // before it was read (YouTube can hand out an older copy of a list for a moment).
    const hers = await tx.select({ id: posts.id, itemKey: posts.itemKey, words: posts.words, publishedAt: posts.publishedAt, state: posts.state, checkedAt: posts.checkedAt }).from(posts).where(eq(posts.sourceId, source.id));
    const seen = hers.filter((post) => listed.has(post.itemKey));
    const before = source.lookedAt?.getTime() ?? 0;
    const gone = hers.filter((post) => !listed.has(post.itemKey) && post.checkedAt.getTime() < before && post.checkedAt.getTime() <= hours(now, -POSTS.goneAfterHours).getTime());
    const removed = gone.length === 0 ? 0 : (await tx.delete(posts).where(inArray(posts.id, gone.map((post) => post.id))).returning({ id: posts.id })).length;
    if (seen.length > 0) await tx.update(posts).set({ checkedAt: now }).where(inArray(posts.id, seen.map((post) => post.id)));
    for (const post of seen) {
      const video = listed.get(post.itemKey);
      if (!video) continue;
      const words = cutWords(video.title);
      const state = stateFor(video.title, hasNotAllowedWord);
      if (words === post.words && video.publishedAt.getTime() === post.publishedAt.getTime() && (post.state === "hidden" || post.state === state)) continue;
      // What she hid stays hidden, also when she pressed "Hide" a moment ago: the line itself is asked, not what was read above.
      await tx
        .update(posts)
        .set({ words, publishedAt: video.publishedAt, state: sql`case when ${posts.state} = 'hidden' then 'hidden' else ${state} end` })
        .where(eq(posts.id, post.id));
    }

    let written = 0;
    // What staff took down is asked once more, with the source's line held: a "Hide" pressed since the list was read counts.
    const downNow =
      fresh.length === 0
        ? []
        : await tx
            .select({ itemKey: schema.postRefusals.itemKey })
            .from(schema.postRefusals)
            .where(and(eq(schema.postRefusals.network, "youtube"), inArray(schema.postRefusals.itemKey, fresh.map((video) => video.itemKey))));
    const writing = fresh.filter((video) => !downNow.some((down) => down.itemKey === video.itemKey));
    if (writing.length > 0) {
      const added = await tx
        .insert(posts)
        .values(
          writing.map((video) => ({
            sourceId: source.id,
            userId: source.userId,
            network: "youtube",
            itemKey: video.itemKey,
            words: cutWords(video.title),
            publishedAt: video.publishedAt,
            state: stateFor(video.title, hasNotAllowedWord),
            checkedAt: now,
          })),
        )
        // One video is one post, for good: a video that is somebody's post already is left as it is.
        .onConflictDoNothing()
        .returning({ id: posts.id });
      written = added.length;
      const all = await tx.select({ id: posts.id, itemKey: posts.itemKey, publishedAt: posts.publishedAt }).from(posts).where(eq(posts.sourceId, source.id));
      // The limit counts only the posts whose video is in her list. One whose video has left the list waits out its
      // hours and is not removed here: if it came back in the next list it would be a new post, and her "Hide" lost.
      const leaving = beyondKept(all.filter((post) => listed.has(post.itemKey)));
      if (leaving.length > 0) await tx.delete(posts).where(inArray(posts.id, leaving));
    }
    // The hints this look began with are done with. One that arrived while YouTube was being asked stays, and the
    // source is looked at again in the next round for it.
    const hintsLeft = still.hinted.filter((itemKey) => !source.hinted.includes(itemKey));
    const usual = lookEvery(source, now, POSTS.lookEveryMinutes);
    await tx
      .update(sources)
      .set({
        lookedAt: now,
        failingSince: null,
        nextLookAt: hintsLeft.length > 0 ? now : minutes(now, notYet ? Math.min(POSTS.hintAgainMinutes, usual) : usual),
        hinted: hintsLeft,
      })
      .where(eq(sources.id, source.id));
    return { taken: written, confirmed: seen.length, removed };
  });
  return { ...outcome, tooOften: false };
}

/** The sources whose every look has failed for three days or longer. For the host's page and the founder's. */
export async function failingSources(now: Date, userId?: string): Promise<Array<{ userId: string; network: string; nameKey: string; failingSince: Date }>> {
  const rows = await db
    .select({ userId: sources.userId, network: sources.network, nameKey: sources.nameKey, failingSince: sources.failingSince })
    .from(sources)
    .where(and(eq(sources.isOn, true), lte(sources.failingSince, hours(now, -24 * POSTS.failingDays)), userId ? eq(sources.userId, userId) : undefined))
    .orderBy(asc(sources.failingSince))
    .limit(50);
  return rows.flatMap((row) => (row.failingSince ? [{ ...row, failingSince: row.failingSince }] : []));
}

/** Only for the check script: forget that YouTube asked to be left alone. */
export function forgetQuiet(): void {
  quietUntil = 0;
}
