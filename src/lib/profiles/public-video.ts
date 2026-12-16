/**
 * Does a host's YouTube channel have a public video? (plans/136-host-intro-video.md, rule 12.)
 *
 * Her YouTube name is shown to other people only when it does: a channel opened for one unlisted
 * intro video would lead a visitor to an empty page. Connect looks by itself: right when she
 * connects the channel, and then about once a day. The look is YouTube's free public list of the
 * channel, the one her posts are read from (posts/youtube.ts); it needs no key. It does not depend
 * on her slide for posts or on the founder's switch for posts.
 *
 * A look that could not be made changes nothing: the name stays as it was, and the channel is
 * looked at again in an hour. "No such channel" is such a look too: YouTube gives that answer and
 * "try later" by turns (posts/jobs.ts), so it proves nothing.
 */
import { and, asc, eq, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { youtube, type ListAnswer, type YouTubeReader } from "@/lib/posts/youtube";

const accounts = schema.socialAccounts;

/** Starting values, chosen by the builder. */
export const PUBLIC_VIDEO = {
  /** A channel is looked at again this long after a look that was read. */
  lookEveryHours: 24,
  /** And this long after a look that could not be made. */
  retryMinutes: 60,
  /** The most channels looked at in one round of the helper (about once a minute). */
  perRound: 5,
  /** After "you ask too often", YouTube is left alone this long. */
  tooOftenWaitMinutes: 60,
} as const;

/** What a look says: yes, no, or nothing (the name stays as it was). */
export function publicVideoFrom(answer: ListAnswer): boolean | null {
  // Only a list that was read says anything. "No such channel" does not: YouTube gives that answer for a channel
  // that is there, by turns with "try later" (seen for real on 8 December 2026, posts/jobs.ts).
  return answer.kind === "listed" ? answer.videos.length > 0 : null;
}

/** After "you ask too often", YouTube is left alone until this moment. Kept in the helper's memory only. */
let quietUntil = 0;

type Due = { id: string; channelId: string };

/** One look, written in one short step. The line must still be that channel, confirmed: one she replaced meanwhile is left alone. */
async function lookAt(account: Due, now: Date, reader: YouTubeReader): Promise<ListAnswer["kind"]> {
  const answer = await reader.list(account.channelId);
  const found = publicVideoFrom(answer);
  const next = new Date(now.getTime() + (found === null ? PUBLIC_VIDEO.retryMinutes * 60_000 : PUBLIC_VIDEO.lookEveryHours * 3_600_000));
  await db
    .update(accounts)
    .set(found === null ? { publicVideoLookAt: next } : { hasPublicVideo: found, publicVideoLookAt: next })
    .where(and(eq(accounts.id, account.id), eq(accounts.network, "youtube"), eq(accounts.providerAccountId, account.channelId), isNotNull(accounts.confirmedAt)));
  return answer.kind;
}

/**
 * One round of the helper: the channels of hosts whose look is due, the longest-waiting first.
 * Only the check script passes a pretend YouTube.
 */
export async function runPublicVideoRound(now: Date = new Date(), options: { reader?: YouTubeReader } = {}): Promise<{ looked: number }> {
  if (!options.reader && now.getTime() < quietUntil) return { looked: 0 };
  const due = await db
    .select({ id: accounts.id, channelId: accounts.providerAccountId })
    .from(accounts)
    // Only a host's channel is ever shown to other people by name.
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, accounts.userId))
    .where(and(eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt), isNotNull(accounts.providerAccountId), or(isNull(accounts.publicVideoLookAt), lte(accounts.publicVideoLookAt, now))))
    .orderBy(sql`${accounts.publicVideoLookAt} asc nulls first`, asc(accounts.id))
    .limit(PUBLIC_VIDEO.perRound);
  let looked = 0;
  for (const account of due) {
    // (A number that is no channel's number is never asked about; its look is put off like one that failed.)
    const channelId = account.channelId && YOUTUBE_CHANNEL.test(account.channelId) ? account.channelId : null;
    if (!channelId) {
      await db.update(accounts).set({ publicVideoLookAt: new Date(now.getTime() + PUBLIC_VIDEO.lookEveryHours * 3_600_000) }).where(eq(accounts.id, account.id));
      continue;
    }
    const kind = await lookAt({ id: account.id, channelId }, now, options.reader ?? youtube);
    looked++;
    if (kind === "too_often") {
      if (!options.reader) quietUntil = now.getTime() + PUBLIC_VIDEO.tooOftenWaitMinutes * 60_000;
      break;
    }
  }
  return { looked };
}

/**
 * The look right when she connects her channel, so that a channel with videos is shown by name
 * from the first moment. Nothing depends on it: when it fails, the helper's round looks within
 * about a minute. Only for a host: a customer's channel is never shown to other people by this
 * rule, so YouTube is not asked about it.
 */
export async function lookAtChannelNow(userId: string, options: { reader?: YouTubeReader; now?: Date } = {}): Promise<void> {
  const [account] = await db
    .select({ id: accounts.id, channelId: accounts.providerAccountId })
    .from(accounts)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, accounts.userId))
    .where(and(eq(accounts.userId, userId), eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt)));
  if (!account?.channelId || !YOUTUBE_CHANNEL.test(account.channelId)) return;
  await lookAt({ id: account.id, channelId: account.channelId }, options.now ?? new Date(), options.reader ?? youtube);
}
