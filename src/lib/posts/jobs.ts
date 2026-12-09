/**
 * The helper's work for posts (plans/103-new-videos-as-posts.md): one round looks at the sources
 * whose turn it is, confirms the kept videos whose turn it is, and deletes what grew too old.
 * Called from worker/closer.ts, about once a minute, never waited for by anything else.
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
import { beyondKept, cutWords, isHers, nextState, POSTS, type PostState, stateFor, toTake, YOUTUBE_VIDEO } from "./rules";
import { FACTS_PER_REQUEST, youtube, type YouTubeReader } from "./youtube";

const sources = schema.postSources;
const posts = schema.networkPosts;

const minutes = (from: Date, n: number) => new Date(from.getTime() + n * 60_000);
const hours = (from: Date, n: number) => minutes(from, n * 60);

/** After "you ask too often", YouTube is left alone until this moment. Kept in the helper's memory only. */
let quietUntil = 0;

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
  // Whatever could not be confirmed with its network for 30 days is deleted, whatever the switches say.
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
    if (outcome.tooOften) {
      quiet();
      return result;
    }
  }

  const again = await confirmKept(now, reader);
  if (again === "too_often") quiet();
  else {
    result.confirmed += again.confirmed;
    result.removed += again.removed;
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

/** Looks at one source: which videos are new, what YouTube says about them, and the posts written. */
async function lookAt(source: Due, now: Date, reader: YouTubeReader): Promise<{ taken: number; tooOften: boolean }> {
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
    return { taken: 0, tooOften: true };
  }
  const listRead = list.kind === "listed";
  // Our own key refused is never about her channel; everything else counts towards "we could not read your channel".
  const listFailing = !listRead && list.kind !== "refused";
  const listVideos = list.kind === "listed" ? list.videos : [];
  // Videos that YouTube's own messages named and the list does not show (yet). A hint only: YouTube is asked about each.
  const hinted = [...new Set(source.hinted)].filter((itemKey) => YOUTUBE_VIDEO.test(itemKey) && !listVideos.some((video) => video.itemKey === itemKey));
  if (!listRead && hinted.length === 0) {
    await later(POSTS.lookEveryMinutes, listFailing);
    return { taken: 0, tooOften: false };
  }
  // From here on with a list that could not be read: only for the videos a message named. The list failing
  // does not hold those back, and it is still written down as a failed look.
  const listedKeys = [...listVideos.map((video) => video.itemKey), ...hinted];
  const kept = listedKeys.length === 0 ? [] : await db.select({ itemKey: posts.itemKey }).from(posts).where(and(eq(posts.network, "youtube"), inArray(posts.itemKey, listedKeys)));
  const refused =
    listedKeys.length === 0
      ? []
      : await db
          .select({ itemKey: schema.postRefusals.itemKey })
          .from(schema.postRefusals)
          .where(and(eq(schema.postRefusals.network, "youtube"), inArray(schema.postRefusals.itemKey, listedKeys)));
  const keptKeys = new Set(kept.map((one) => one.itemKey));
  const refusedKeys = new Set(refused.map((one) => one.itemKey));
  const fromList = toTake(listVideos, keptKeys, refusedKeys, {
    startedAt: source.startedAt,
    firstLook: source.lookedAt === null,
  });
  const fromHints = hinted.filter((itemKey) => !keptKeys.has(itemKey) && !refusedKeys.has(itemKey));
  const asking = [...fromList, ...fromHints];

  const facts = asking.length === 0 ? { kind: "facts" as const, videos: [] } : await reader.facts(asking).catch(() => ({ kind: "unavailable" as const }));
  if (facts.kind !== "facts") {
    // The channel itself was read. What is missing is our own question about its videos: tried again at the next turn.
    await later(facts.kind === "too_often" ? POSTS.tooOftenWaitMinutes : POSTS.lookEveryMinutes, listFailing, facts.kind === "too_often");
    return { taken: 0, tooOften: facts.kind === "too_often" };
  }

  // A hinted video is taken only when YouTube itself says it was published after her slide went on: a message
  // also comes when she changes an old video's title, and an old video is never a new post.
  const fresh = facts.videos.filter(
    (video) => isHers(video, source) && (fromList.includes(video.itemKey) || (fromHints.includes(video.itemKey) && video.publishedAt.getTime() > source.startedAt.getTime())),
  );
  const taken = await db.transaction(async (tx) => {
    // The person first, then the source: the order everything locks in. (An owner deleting her account holds her own
    // line in full and then deletes the source; a post written here points at that line. Taking it first, lightly,
    // makes the two happen one after the other, never each waiting for the other.)
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, source.userId)).for("key share");
    // Then the source's own line. It must still be this one, switched on, and started when we began.
    const [still] = await tx
      .select({ id: sources.id, hinted: sources.hinted })
      .from(sources)
      .where(and(eq(sources.id, source.id), eq(sources.isOn, true), eq(sources.accountKey, source.accountKey), eq(sources.startedAt, source.startedAt)))
      .for("update");
    if (!still) return 0;
    // The founder's switch once more: switched off while YouTube answered, nothing more is written.
    if (!(await switches(tx)).postsNetworks.includes("youtube")) return 0;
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
            state: stateFor(video, hasNotAllowedWord),
            checkedAt: now,
          })),
        )
        // One video is one post, for good: a video that is somebody's post already is left as it is.
        .onConflictDoNothing()
        .returning({ id: posts.id });
      written = added.length;
      const all = await tx.select({ id: posts.id, publishedAt: posts.publishedAt }).from(posts).where(eq(posts.sourceId, source.id));
      const leaving = beyondKept(all);
      if (leaving.length > 0) await tx.delete(posts).where(inArray(posts.id, leaving));
    }
    // The hints this look began with are done with, whatever YouTube said about them. One that arrived while
    // YouTube was being asked stays, and the source is looked at again in the next round for it.
    const hintsLeft = still.hinted.filter((itemKey) => !source.hinted.includes(itemKey));
    await tx
      .update(sources)
      .set({
        // Only a list that was read counts as a look that worked.
        ...(listRead ? { lookedAt: now, failingSince: null } : listFailing ? { failingSince: sql`coalesce(${sources.failingSince}, ${now.toISOString()}::timestamptz)` } : {}),
        nextLookAt: hintsLeft.length > 0 ? now : minutes(now, listRead ? lookEvery(source, now, POSTS.lookEveryMinutes) : POSTS.lookEveryMinutes),
        hinted: hintsLeft,
      })
      .where(eq(sources.id, source.id));
    return written;
  });
  return { taken, tooOften: false };
}

/**
 * Confirms kept videos with YouTube again, up to one request's worth a round: the ones not
 * confirmed for a day, and the ones held back, every hour (a broadcast that has started, or a
 * video she has since allowed on other sites, should not wait a day). A video YouTube no longer
 * answers about, or that is no longer public or hers, is deleted. A failed request changes nothing.
 */
async function confirmKept(now: Date, reader: YouTubeReader): Promise<{ confirmed: number; removed: number } | "too_often"> {
  const due = await db
    .select({ id: posts.id, itemKey: posts.itemKey, state: posts.state, accountKey: sources.accountKey })
    .from(posts)
    .innerJoin(sources, eq(sources.id, posts.sourceId))
    .where(
      and(
        eq(posts.network, "youtube"),
        or(lte(posts.checkedAt, hours(now, -POSTS.recheckHours)), and(eq(posts.state, "held"), lte(posts.checkedAt, hours(now, -POSTS.recheckHeldHours)))),
      ),
    )
    .orderBy(asc(posts.checkedAt))
    .limit(FACTS_PER_REQUEST);
  if (due.length === 0) return { confirmed: 0, removed: 0 };
  const facts = await reader.facts(due.map((post) => post.itemKey)).catch(() => ({ kind: "unavailable" as const }));
  if (facts.kind === "too_often") return "too_often";
  if (facts.kind !== "facts") return { confirmed: 0, removed: 0 };

  let confirmed = 0;
  let removed = 0;
  for (const post of due) {
    const video = facts.videos.find((one) => one.itemKey === post.itemKey);
    // Each change holds only while the post stands where it was read: "Hide" pressed meanwhile is never undone here.
    // (Such a post is not marked as confirmed, and so comes up again in the next round.)
    const asRead = and(eq(posts.id, post.id), eq(posts.state, post.state));
    if (!video || !isHers(video, post)) {
      removed += (await db.delete(posts).where(asRead).returning({ id: posts.id })).length;
      continue;
    }
    const state = nextState(post.state as PostState, stateFor(video, hasNotAllowedWord));
    confirmed += (await db.update(posts).set({ words: cutWords(video.title), publishedAt: video.publishedAt, state, checkedAt: now }).where(asRead).returning({ id: posts.id })).length;
  }
  return { confirmed, removed };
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
