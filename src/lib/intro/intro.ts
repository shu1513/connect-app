/**
 * A host's introduction video (plans/136-host-intro-video.md): everything that writes or reads it.
 *
 * Saving asks YouTube one question, with Connect's own key: who published this video, may it play
 * on other sites, and is it marked "made for kids". The channel is compared by its lasting number,
 * which Connect kept when she signed in at Google. Nothing else of the video is ever looked at.
 *
 * Showing asks nobody. The video is shown only on a page that is open to everyone, and only while
 * her confirmed YouTube account is still the channel the video was saved for.
 */
import { and, desc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { YOUTUBE_CHANNEL, YOUTUBE_VIDEO } from "@/lib/posts/rules";
import { askNetwork } from "@/lib/profiles/bio-check";
import { handleShapeProblem, tidyHandle } from "@/lib/profiles/handles";
import { lockedProfile } from "@/lib/profiles/profiles";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { youtubeKey } from "@/lib/profiles/youtube-photo";
import { recordAdminAction } from "@/lib/safety/audit";
import { INTRO, introToAdd, readVideoAnswer, videoKeyFromLink, YOUTUBE_INTRO, type VideoAnswer } from "./rules";
import type { SaveOutcome } from "./words";

const profiles = schema.hostProfiles;
const accounts = schema.socialAccounts;

/** Asks YouTube about one video. Given the video's number and the channel's lasting number, both checked again here. */
export type VideoAsker = (videoKey: string, channelId: string) => Promise<VideoAnswer>;

/** True while an intro video can be saved: Connect's own YouTube key is set. */
export function introVideoOpen(): boolean {
  return youtubeKey() !== null;
}

/** One request to Google, no second try. The key travels in a header, never in the address. */
export const askYouTubeAboutVideo: VideoAsker = async (videoKey, channelId) => {
  const key = youtubeKey();
  let answer: VideoAnswer = { kind: "unavailable" };
  if (key && YOUTUBE_VIDEO.test(videoKey) && YOUTUBE_CHANNEL.test(channelId)) {
    const address = new URL("https://www.googleapis.com/youtube/v3/videos");
    address.searchParams.set("part", "snippet,status");
    address.searchParams.set("fields", "items(id,snippet/channelId,status(privacyStatus,embeddable,madeForKids))");
    address.searchParams.set("id", videoKey);
    const got = await askNetwork(address, { "x-goog-api-key": key });
    if (got) answer = readVideoAnswer(got.status, got.body, videoKey, channelId);
  }
  if (answer.kind === "too_often" || answer.kind === "refused" || answer.kind === "unavailable") {
    console.error(`[intro-video] youtube: ${answer.kind}${answer.code === undefined ? "" : ` (${answer.code})`}`);
  }
  return answer;
};

type Reader = Pick<typeof db, "select">;

/** Her confirmed YouTube channel: its @name, and its lasting number when Connect holds one. */
async function channelOf(reader: Reader, userId: string): Promise<{ nameKey: string; channelId: string | null } | null> {
  const [row] = await reader
    .select({ nameKey: accounts.nameKey, providerAccountId: accounts.providerAccountId })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt)));
  if (!row) return null;
  return { nameKey: row.nameKey, channelId: row.providerAccountId && YOUTUBE_CHANNEL.test(row.providerAccountId) ? row.providerAccountId : null };
}

/** Whether staff took this very video down, as a post or as an intro: such a video is never taken again (the list posts already keep). */
async function takenDown(reader: Reader, videoKey: string): Promise<boolean> {
  const [refused] = await reader
    .select({ itemKey: schema.postRefusals.itemKey })
    .from(schema.postRefusals)
    .where(and(eq(schema.postRefusals.network, "youtube"), eq(schema.postRefusals.itemKey, videoKey)));
  return refused !== undefined;
}

const OUTCOME: Record<VideoAnswer["kind"], SaveOutcome> = {
  ok: "saved",
  no_video: "no_video",
  other_channel: "other_channel",
  no_embedding: "no_embedding",
  for_kids: "for_kids",
  too_often: "try_later",
  refused: "try_later",
  unavailable: "try_later",
};

/**
 * "Save" on her Hosting page. `name` is her channel's @name, for the sentence she is told.
 * `ask` and `now` are only passed by tests and the check script, which pretend YouTube.
 */
export async function saveIntroVideo(input: { userId: string; link: string; ask?: VideoAsker; now?: Date }): Promise<{ outcome: SaveOutcome; name: string }> {
  const now = input.now ?? new Date();
  if (!input.ask && !introVideoOpen()) return { outcome: "not_open", name: "" };
  const videoKey = videoKeyFromLink(input.link);
  if (!videoKey) return { outcome: "bad_link", name: "" };

  // Before YouTube is asked: is she a host with a channel, and has she asked too often? The question is written
  // down in this same step, so that two presses at once count as two.
  const before = await db.transaction(async (tx) => {
    const { closed, profile } = await lockedProfile(tx, input.userId);
    if (closed || !profile) return { stop: "not_open" as const, name: "" };
    const channel = await channelOf(tx, input.userId);
    if (!channel) return { stop: "no_channel" as const, name: "" };
    if (!channel.channelId) return { stop: "needs_sign_in" as const, name: channel.nameKey };
    if (await takenDown(tx, videoKey)) return { stop: "taken_down" as const, name: channel.nameKey };
    const [{ asked }] = await tx
      .select({ asked: sql<number>`count(*)::int` })
      .from(schema.bioChecks)
      .where(and(eq(schema.bioChecks.userId, input.userId), eq(schema.bioChecks.network, YOUTUBE_INTRO), gt(schema.bioChecks.startedAt, new Date(now.getTime() - 3_600_000))));
    if (asked >= INTRO.savesPerHour) return { stop: "limit" as const, name: channel.nameKey };
    const [question] = await tx.insert(schema.bioChecks).values({ userId: input.userId, network: YOUTUBE_INTRO, startedAt: now }).returning({ id: schema.bioChecks.id });
    return { questionId: question.id, channelId: channel.channelId, name: channel.nameKey };
  });
  if (before.stop !== undefined) return { outcome: before.stop, name: before.name };

  const answer = await (input.ask ?? askYouTubeAboutVideo)(videoKey, before.channelId);

  return db.transaction(async (tx) => {
    await tx.update(schema.bioChecks).set({ result: answer.kind }).where(eq(schema.bioChecks.id, before.questionId));
    if (answer.kind !== "ok") return { outcome: OUTCOME[answer.kind], name: before.name };
    // The channel is read again, with her profile held: one she disconnected or replaced while YouTube answered gets no video.
    const { closed, profile } = await lockedProfile(tx, input.userId);
    const channel = await channelOf(tx, input.userId);
    if (closed || !profile || channel?.channelId !== before.channelId) return { outcome: "no_channel" as const, name: "" };
    // So is the list of videos staff took down: one taken down while YouTube answered is not saved back.
    if (await takenDown(tx, videoKey)) return { outcome: "taken_down" as const, name: before.name };
    await tx.update(profiles).set({ introVideoKey: videoKey, introVideoChannel: before.channelId, introVideoSetAt: now, updatedAt: now }).where(eq(profiles.userId, input.userId));
    return { outcome: "saved" as const, name: before.name };
  });
}

const NONE = { introVideoKey: null, introVideoChannel: null, introVideoSetAt: null } as const;

/** "Remove" on her Hosting page. True when there was one. */
export async function removeIntroVideo(userId: string, now: Date = new Date()): Promise<boolean> {
  const gone = await db
    .update(profiles)
    .set({ ...NONE, updatedAt: now })
    .where(and(eq(profiles.userId, userId), isNotNull(profiles.introVideoKey)))
    .returning({ userId: profiles.userId });
  return gone.length > 0;
}

/**
 * Staff take a host's intro video off her page. The video's number is written down, so that it is
 * never taken again, as a post or as an intro; the same video as a post of hers goes too; and it
 * is written in the admins' record. One step.
 * `videoKey` is the video staff saw: if she has saved another one since, nothing is removed.
 */
export async function removeIntroVideoByStaff(input: { hostUserId: string; videoKey: string; by: string; now?: Date }): Promise<{ videoKey: string } | null> {
  const now = input.now ?? new Date();
  if (!YOUTUBE_VIDEO.test(input.videoKey)) return null;
  return db.transaction(async (tx) => {
    const [gone] = await tx
      .update(profiles)
      .set({ ...NONE, updatedAt: now })
      .where(and(eq(profiles.userId, input.hostUserId), eq(profiles.introVideoKey, input.videoKey)))
      .returning({ userId: profiles.userId });
    if (!gone) return null;
    await tx.insert(schema.postRefusals).values({ network: "youtube", itemKey: input.videoKey, by: input.by }).onConflictDoNothing();
    await tx.delete(schema.networkPosts).where(and(eq(schema.networkPosts.network, "youtube"), eq(schema.networkPosts.itemKey, input.videoKey)));
    await recordAdminAction({ adminId: input.by, action: "intro video removed", targetUserId: input.hostUserId, detail: `youtube ${input.videoKey}` }, tx);
    return { videoKey: input.videoKey };
  });
}

/** The video is hers to show only while her confirmed YouTube account is still the channel it was saved for. */
const stillHerChannel = and(eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt), eq(accounts.providerAccountId, profiles.introVideoChannel));
/** And never a video staff took down: "Hide" on the same video as a post takes it off as an intro too. */
const notTakenDown = sql`not exists (select 1 from ${schema.postRefusals} where ${schema.postRefusals.network} = 'youtube' and ${schema.postRefusals.itemKey} = ${profiles.introVideoKey})`;

/**
 * The intro video a visitor is shown, or null. The rule her posts have: only while her page is
 * open to everyone and her account is neither paused nor closed. (Whether this visitor and she
 * have blocked one another is the caller's to ask.)
 */
export async function introVideoOf(hostUserId: string): Promise<string | null> {
  const [row] = await db
    .select({ videoKey: profiles.introVideoKey })
    .from(profiles)
    .innerJoin(schema.user, eq(schema.user.id, profiles.userId))
    .innerJoin(accounts, and(eq(accounts.userId, profiles.userId), stillHerChannel))
    .where(and(eq(profiles.userId, hostUserId), eq(profiles.status, "approved"), eq(profiles.hidden, false), isNull(schema.user.closedAt), isNull(schema.user.pausedAt), notTakenDown));
  return row?.videoKey && YOUTUBE_VIDEO.test(row.videoKey) ? row.videoKey : null;
}

/** The same, asked by her handle: for the address that hands on the video's picture. */
export async function introVideoByHandle(typedHandle: string): Promise<string | null> {
  const handle = tidyHandle(typedHandle);
  if (handleShapeProblem(handle)) return null;
  const [row] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.handle, handle));
  return row ? introVideoOf(row.userId) : null;
}

/**
 * What her own Hosting page shows: her channel, and her video while it is still that channel's.
 * Her page's state plays no part here: she sets a video before her page is live, too.
 */
export async function introVideoForHosting(userId: string): Promise<{ channel: { nameKey: string; hasNumber: boolean } | null; videoKey: string | null }> {
  const channel = await channelOf(db, userId);
  const [row] = await db.select({ videoKey: profiles.introVideoKey, channelId: profiles.introVideoChannel }).from(profiles).where(eq(profiles.userId, userId));
  const hers = Boolean(row?.videoKey && channel?.channelId && row.channelId === channel.channelId && !(await takenDown(db, row.videoKey)));
  return { channel: channel ? { nameKey: channel.nameKey, hasNumber: channel.channelId !== null } : null, videoKey: hers ? row.videoKey : null };
}

/**
 * Her own page's address after a step of "Add my intro video" taken on that page (the founder, 29 December 2026: the
 * press opens the part right there, and leads to no other page). `said`: what the step has to say. `open`: the part
 * is shown open again, for a link that was refused or a channel that has just been connected. Null for someone
 * with no page.
 */
export async function ownPageAfterIntro(userId: string, said: string | null, open: boolean): Promise<string | null> {
  const [row] = await db.select({ handle: profiles.handle }).from(profiles).where(eq(profiles.userId, userId));
  if (!row) return null;
  const to = `/@${row.handle}${open ? "?intro=open" : ""}`;
  return said ? withNotice(to, said) : to;
}

/** Whether her own page offers her "Add my intro video": the rule is `introToAdd` (./rules.ts). */
export async function canAddIntroVideo(userId: string): Promise<boolean> {
  // (Asked first, so that nothing is read while intro videos are switched off.)
  if (!introVideoOpen()) return false;
  // Not for a paused account: it can save nothing, and every step on its Hosting page ends at "/paused".
  const [person] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (!person || person.pausedAt) return false;
  return introToAdd({ open: true, ...(await introVideoForHosting(userId)), youtubeOn: youtubeSignInOn() });
}

/** For the founder's page: the intro videos that could be shown, the newest first. */
export async function allIntroVideos(limit = 100): Promise<Array<{ hostUserId: string; handle: string; displayName: string; videoKey: string; setAt: Date | null }>> {
  const rows = await db
    .select({ hostUserId: profiles.userId, handle: profiles.handle, displayName: profiles.displayName, videoKey: profiles.introVideoKey, setAt: profiles.introVideoSetAt })
    .from(profiles)
    .innerJoin(accounts, and(eq(accounts.userId, profiles.userId), stillHerChannel))
    .where(and(isNotNull(profiles.introVideoKey), notTakenDown))
    .orderBy(desc(profiles.introVideoSetAt))
    .limit(limit);
  return rows.flatMap((row) => (row.videoKey ? [{ ...row, videoKey: row.videoKey }] : []));
}
