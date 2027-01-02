/**
 * The one slide "Show my YouTube videos" beside a linked account (plans/205-one-videos-slide.md; the founder,
 * 1 January 2027). It took the place of two: "Show my new YouTube videos on …" (a host's new videos as posts on her
 * page, plans/103-new-videos-as-posts.md) and "Show my newest videos to hosts I book" (a person's newest videos for
 * the hosts they book, plans/166-a-customers-videos-for-his-host.md). One press moves both.
 *
 * Nothing else about the two changed: what is shown, and to whom, is still decided where it was (src/lib/posts and
 * src/lib/customer-videos). This file only says whether a line has the slide, how it stands, and what a press does.
 */
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { canShowVideos, saidYes, setShown } from "@/lib/customer-videos/shown";
import { isPostNetwork } from "@/lib/posts/rules";
import { switches } from "@/lib/safety/switches";
import { switchVideos, type VideosOutcome } from "./profiles";

type Line = { network: string; confirmedAt: Date | null; providerAccountId: string | null; hostVideosFor: string | null };

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether this account's new videos can be posts on a page: the person hosts, and the founder has switched posts on for the network. */
export function postsApply(network: string, host: boolean, postsOn: readonly string[]): boolean {
  return host && isPostNetwork(network) && postsOn.includes(network);
}

/** Whether this account's line has the slide at all: one of the two things it moves is there for it. */
export function hasVideosSlide(account: Line, host: boolean, postsOn: readonly string[]): boolean {
  return postsApply(account.network, host, postsOn) || canShowVideos(account);
}

/**
 * How the slide stands. On while either of the two is on, so that "off" on a screen always means that nothing is
 * shown, and one press on a slide that stands on switches everything off. (The two can differ for an account from
 * before the one slide.) `postsSlideOn`: whether her videos are posts right now (`slidesOf`, src/lib/posts/views.ts).
 */
export function videosSlideOn(account: Line, host: boolean, postsOn: readonly string[], postsSlideOn: boolean): boolean {
  return (postsApply(account.network, host, postsOn) && postsSlideOn) || saidYes(account);
}

/**
 * A press on the slide, for one account of the person's own. `channel`: the channel the screen showed, so that a
 * "yes" is never given for a channel linked since (plans/166, rule 2a). Off always goes through, for both, also for a
 * paused account: it is theirs to switch off at any time. On: the person's newest videos for the hosts they book,
 * and, for a host whose account is not paused, her new videos as posts where the founder has switched those on.
 *
 * Answers what became of the posts, for the sentence a host is told ("Done. Your new YouTube videos will appear on
 * your page."); null where posts are not part of it, and null altogether for an account that is not the person's.
 */
export async function setVideosSlide(input: { userId: string; accountId: string; channel: string; on: boolean; paused: boolean; now?: Date }): Promise<{ network: string; nameKey: string; posts: VideosOutcome | null } | null> {
  if (!IS_ID.test(input.accountId)) return null;
  const accounts = schema.socialAccounts;
  const [found] = await db
    .select({ network: accounts.network, nameKey: accounts.nameKey, confirmedAt: accounts.confirmedAt, providerAccountId: accounts.providerAccountId })
    .from(accounts)
    .where(and(eq(accounts.id, input.accountId), eq(accounts.userId, input.userId)));
  if (!found) return null;
  const account = { network: found.network, nameKey: found.nameKey };
  const shown = await setShown(input.userId, input.accountId, input.channel, input.on, input.now ?? new Date());
  // A press "on" from a screen that showed another channel than the one linked now switches nothing on: neither
  // half of the slide is a yes for a channel the person was not looking at. (A line from the days of a code in the
  // bio has no number to compare; its posts ask for a sign-in, as before.)
  if (input.on && canShowVideos(found) && !shown) return { ...account, posts: null };
  if (!isPostNetwork(account.network)) return { ...account, posts: null };
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, input.userId));
  const applies = postsApply(account.network, Boolean(profile), (await switches()).postsNetworks);
  if (input.on && (!applies || input.paused)) return { ...account, posts: null };
  const { outcome } = await switchVideos(input.userId, account.network, input.on);
  return { ...account, posts: applies ? outcome : null };
}
