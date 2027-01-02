/**
 * A customer's newest videos, shown to the host he books (plans/166-a-customers-videos-for-his-host.md): who is
 * shown the row, and the row itself. The one place that decides it, for the row's own address and for the address
 * of each picture, so the two can never differ.
 *
 * Three things must hold, each asked afresh every time (rules 1 to 7):
 *   - his own yes, given for the very channel that is linked now;
 *   - she is a host he booked: a booked call of theirs is still to come or running, or she hosted a call with him
 *     that took place;
 *   - she is handed his photo and account name today: his account is open and not paused, and there is no block.
 */
import { and, eq, gt, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { RowVideo } from "@/lib/home/customer-videos";
import { wasCustomerOf } from "@/lib/people/contacts";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import type { YouTubeReader } from "@/lib/posts/youtube";
import { isHandedTo } from "@/lib/profiles/photo";
import { newestOf } from "./list";
import { CALL_NUMBER, rowMark, rowOf, type VideosAsk } from "./rules";

export { readAsk, readMark, readPlace, rowMark, type VideosAsk } from "./rules";

/** The linked channel whose videos this person has said yes to showing, or null: the yes counts only for the channel linked now (rule 2a). */
export async function channelSaidYesFor(personId: string): Promise<string | null> {
  const accounts = schema.socialAccounts;
  const [account] = await db
    .select({ channel: accounts.providerAccountId, yesFor: accounts.hostVideosFor })
    .from(accounts)
    .where(and(eq(accounts.userId, personId), eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt), isNotNull(accounts.providerAccountId), isNotNull(accounts.hostVideosFor)));
  if (!account?.channel || account.channel !== account.yesFor || !YOUTUBE_CHANNEL.test(account.channel)) return null;
  return account.channel;
}

/** Whether she is a host he booked (rule 5). A waiting request, a cancelled call, a call she was HIS customer in and following her are none of it. */
async function bookedBy(hostId: string, customerId: string, now: Date): Promise<boolean> {
  const coming = await db
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .innerJoin(schema.bookings, eq(schema.bookings.callId, schema.calls.id))
    .where(
      and(
        eq(schema.calls.hostId, hostId),
        eq(schema.calls.customerId, customerId),
        eq(schema.bookings.stage, "accepted"),
        // Not a test call the founder set up.
        ne(schema.bookings.source, "admin"),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.safetyEndedAt),
        gt(schema.calls.endsAt, now),
      ),
    )
    .limit(1);
  return coming.length > 0 || (await wasCustomerOf(hostId, customerId, now));
}

/** The channel whose newest videos this host is shown of this person right now, or null. */
export async function channelShownTo(hostId: string, customerId: string, now: Date): Promise<string | null> {
  if (hostId === customerId) return null;
  // Whether she is a host he booked comes first, and his yes only after it: someone with no tie to him is answered
  // the same way, after the same work, whether his slide is on or off.
  if (!(await bookedBy(hostId, customerId, now))) return null;
  const channel = await channelSaidYesFor(customerId);
  if (!channel) return null;
  // Asked last, as for his photo: what is handed out is never older than this look.
  return (await isHandedTo(hostId, customerId)) ? channel : null;
}

/** Who the row is asked about: the customer of a call she hosts, or the person named. Null for a call that is not hers to host. */
export async function customerOf(hostId: string, ask: VideosAsk): Promise<string | null> {
  if ("person" in ask) return ask.person;
  if (!CALL_NUMBER.test(ask.call)) return null;
  const [call] = await db
    .select({ customerId: schema.calls.customerId })
    .from(schema.calls)
    .where(and(eq(schema.calls.id, ask.call), eq(schema.calls.hostId, hostId)));
  return call?.customerId ?? null;
}

/**
 * The row for this host: the person's newest videos, three at most, or none. None says nothing about why (rule
 * 11): the slide is off, she may not be shown it, the channel has no public video, or YouTube did not answer in time.
 */
export async function rowFor(hostId: string, ask: VideosAsk, now: Date, options: { reader?: YouTubeReader } = {}): Promise<RowVideo[]> {
  const customerId = await customerOf(hostId, ask);
  if (!customerId) return [];
  const channel = await channelShownTo(hostId, customerId, now);
  if (!channel) return [];
  const listed = await newestOf(channel, now, options.reader);
  if (!listed || listed.length === 0) return [];
  // What Connect took down before stays out (rule 9), asked now and not remembered.
  const refused = await db
    .select({ itemKey: schema.postRefusals.itemKey })
    .from(schema.postRefusals)
    .where(
      and(
        eq(schema.postRefusals.network, "youtube"),
        inArray(
          schema.postRefusals.itemKey,
          listed.map((video) => video.itemKey),
        ),
      ),
    );
  // Nor does a video the person hid themself on their own page ("Hidden. Only I see this."): since the one slide
  // (plans/205-one-videos-slide.md) both are the same "my videos" to them.
  const hidden = await db
    .select({ itemKey: schema.networkPosts.itemKey })
    .from(schema.networkPosts)
    .where(
      and(
        eq(schema.networkPosts.userId, customerId),
        eq(schema.networkPosts.network, "youtube"),
        eq(schema.networkPosts.state, "hidden"),
        inArray(
          schema.networkPosts.itemKey,
          listed.map((video) => video.itemKey),
        ),
      ),
    );
  return rowOf(listed, new Set([...refused, ...hidden].map((one) => one.itemKey)));
}

/**
 * The video whose picture this host may be handed right now (rule 13a): the one standing at this place of her row at
 * this moment, or null. Asked for by its place, so that no video's number stands in an address.
 */
export async function pictureAt(hostId: string, ask: VideosAsk, place: number, now: Date, options: { reader?: YouTubeReader; /** The mark of the row its title came from: the picture is handed only while her row is still that one. */ mark?: string } = {}): Promise<string | null> {
  if (!Number.isInteger(place) || place < 0) return null;
  const row = await rowFor(hostId, ask, now, options);
  if (options.mark !== undefined && rowMark(row) !== options.mark) return null;
  return row[place]?.key ?? null;
}

/**
 * The person's own slide (rules 1 to 2a). On: only for an account of their own that is linked by a sign-in, and only
 * while it is still the channel the page showed. Off: always, whatever the page showed. Says whether anything changed.
 */
export async function setShown(personId: string, accountId: string, channel: string, on: boolean, now: Date): Promise<boolean> {
  if (!CALL_NUMBER.test(accountId)) return false;
  const accounts = schema.socialAccounts;
  const own = and(eq(accounts.id, accountId), eq(accounts.userId, personId));
  const changed = on
    ? await db
        .update(accounts)
        .set({ hostVideosFor: channel, hostVideosAt: now })
        .where(and(own, eq(accounts.network, "youtube"), isNotNull(accounts.confirmedAt), eq(accounts.providerAccountId, channel)))
        .returning({ id: accounts.id })
    : await db.update(accounts).set({ hostVideosFor: null, hostVideosAt: null }).where(own).returning({ id: accounts.id });
  return changed.length > 0;
}

/** Whether the slide stands on for this account's line: the yes is for the channel linked now. */
export function saidYes(account: { network: string; confirmedAt: Date | null; providerAccountId: string | null; hostVideosFor: string | null }): boolean {
  return canShowVideos(account) && account.hostVideosFor === account.providerAccountId;
}

/** Whether this linked account gets the slide at all: a YouTube channel proven by a sign-in (today the only kind whose videos can be read). */
export function canShowVideos(account: { network: string; confirmedAt: Date | null; providerAccountId: string | null }): boolean {
  return account.network === "youtube" && account.confirmedAt !== null && account.providerAccountId !== null && YOUTUBE_CHANNEL.test(account.providerAccountId);
}
