/**
 * A host's followers, as she herself may see them (plans/98-your-followers.md): how many, and
 * who. Until this plan a host was told nothing about them.
 *
 * Whose followers are read is always the caller's to say from the sign-in; nothing here takes a
 * host from what a browser sent.
 *
 * Who counts as a follower is written once (`followerOf`): a line that is not ended, of a person
 * whose account is open and not paused, with no block between the two in either direction. A
 * block is asked each time and never read off the line: when the host blocks a follower, the
 * follower's line stays as it is (only the blocker's own follow is ended). The host's own pause
 * plays no part, so a paused host still reads her list, as she still reads her requests.
 *
 * A follower who has a host page of their own that is open to everyone is shown as a host, with
 * the way to that page (part 3 of the plan; the founder, 7 December 2026).
 *
 * Never said about a follower: whom else they follow, how many hosts they follow, that they are
 * a host when their page is not open to everyone, their email, their account's id.
 */
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, notExists, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { haveAskedHost, hostNotesAbout, talkedBefore } from "@/lib/people/contacts";
import { shownName } from "@/lib/people/people-words";
import { accountsForHost, photosForHost, type HandedAccount } from "@/lib/profiles/photo";
import { averagesFor } from "@/lib/ratings/ratings";
import type { ShownAverage } from "@/lib/ratings/rules";
import { verifiedAmong } from "@/lib/safety/identity";
import type { FollowSpan } from "./graph-rules";

export const FOLLOWERS = {
  /** How many followers one page of the list holds. */
  perPage: 50,
  /** No list has more pages than this: a larger number in the address is read as the first page. */
  lastPage: 100_000,
} as const;

/**
 * The page of the list an address asked for: a whole number from 2 up to the last page. Anything
 * else (nothing, a word, a number far too large) is the first page.
 */
export function followersPageAsked(asked: unknown): number {
  const page = Number(asked);
  return Number.isInteger(page) && page > 1 && page <= FOLLOWERS.lastPage ? page : 1;
}

/** The one condition for "follows this host, and may be shown to her". For a query over `follows` joined with the follower's `user` line. */
const followerOf = (hostId: string) =>
  and(
    eq(schema.follows.hostId, hostId),
    isNull(schema.follows.unfollowedAt),
    isNull(schema.user.closedAt),
    isNull(schema.user.pausedAt),
    notExists(
      db
        .select({ one: sql`1` })
        .from(schema.blocks)
        .where(
          or(
            and(eq(schema.blocks.blockerId, hostId), eq(schema.blocks.blockedId, schema.follows.followerId)),
            and(eq(schema.blocks.blockedId, hostId), eq(schema.blocks.blockerId, schema.follows.followerId)),
          ),
        ),
    ),
  );

/** How many people follow this host, by the rule of the list. */
export async function followerCountOf(hostId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(schema.follows)
    .innerJoin(schema.user, eq(schema.user.id, schema.follows.followerId))
    .where(followerOf(hostId));
  return row?.n ?? 0;
}

/**
 * Her follows as the followers graph needs them (plans/161-post-results.md, F6): for each, when it began and when
 * it ended. A follow ends at the earliest of his unfollow, a block between the two in either direction, and his
 * account being paused or closed: the very things `followerOf` asks, each at its own moment, so a past day does not
 * change when she blocks someone today, and today's number is `followerCountOf`.
 *
 * `steady` counts the follows that began before `since` and have not ended; `moving` are the ones that began, or
 * ended, from `since` on. A follow that ended before `since` is not read. Only moments leave here: no person.
 */
export async function followSpansOf(hostId: string, since: Date): Promise<{ steady: number; moving: FollowSpan[] }> {
  const { follows, user, blocks } = schema;
  const blockedAt = sql`(select min(${blocks.createdAt}) from ${blocks} where (${blocks.blockerId} = ${hostId} and ${blocks.blockedId} = ${follows.followerId}) or (${blocks.blockedId} = ${hostId} and ${blocks.blockerId} = ${follows.followerId}))`;
  // (`least` passes over what is empty, and is empty only when all four are.)
  const until = sql<Date | null>`least(${follows.unfollowedAt}, ${user.pausedAt}, ${user.closedAt}, ${blockedAt})`.mapWith(follows.createdAt);
  // Both readings in one look at the database (one snapshot): a follow that ends between two looks would be counted
  // by both, as steady and as moving.
  return db.transaction(
    async (tx) => {
      const [steady] = await tx
        .select({ n: count() })
        .from(follows)
        .innerJoin(user, eq(user.id, follows.followerId))
        .where(and(eq(follows.hostId, hostId), lt(follows.createdAt, since), sql`${until} is null`));
      const moving = await tx
        .select({ from: follows.createdAt, until })
        .from(follows)
        .innerJoin(user, eq(user.id, follows.followerId))
        .where(and(eq(follows.hostId, hostId), or(and(gte(follows.createdAt, since), sql`${until} is null`), sql`${until} >= ${since.toISOString()}::timestamptz`)));
      return { steady: steady?.n ?? 0, moving };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

/** What a host sees of one follower: the card is "the profile" (Connect has no profile page for a customer). */
export type FollowerCard = {
  /** The name of their account; null where it may not be shown (none, or one that holds an email address). */
  name: string | null;
  photoId: string | null;
  /** The accounts they have connected, by the photo's rule (plans/132). */
  accounts: HandedAccount[];
  /** When the follow began. */
  since: Date;
  /**
   * Their own host page, while anyone can find it (approved, not hidden, not unlisted): its handle, for
   * the link, and its name. Null for everyone else, also for a host whose page is hidden, unlisted, waiting,
   * declined or suspended: that someone is such a host stays theirs to tell.
   */
  hostPage: { handle: string; name: string } | null;
  /**
   * What she may already see about someone who really asked her for a call, each piece by the
   * rule it has beside a request. Null for a follower who never asked her.
   */
  asked: {
    /** How often the two have talked, and when the last of those calls started. */
    calls: number;
    lastCallAt: Date | null;
    idConfirmed: boolean;
    /** They have an active membership with her: a month is held or running. */
    member: boolean;
    /** How other hosts have rated them as a customer; null while there is too little to show. */
    rating: ShownAverage | null;
    /** Her own private note about them, or null. */
    note: string | null;
  } | null;
};

/**
 * One page of this host's followers, the newest first, and whether older ones follow. A fixed
 * number of questions to the database, however many followers.
 *
 * The condition is asked before the page is cut, so a page is never short while older followers
 * wait; and once more, last, after the details were gathered: whoever unfollowed, blocked her or
 * was paused in between is dropped, so nothing handed out is older than that last look.
 */
export async function followersOf(hostId: string, page: number, now: Date): Promise<{ cards: FollowerCard[]; older: boolean }> {
  const from = (Math.min(FOLLOWERS.lastPage, Math.max(1, Math.floor(page) || 1)) - 1) * FOLLOWERS.perPage;
  const rows = await db
    .select({ id: schema.follows.followerId, name: schema.user.name, since: schema.follows.createdAt })
    .from(schema.follows)
    .innerJoin(schema.user, eq(schema.user.id, schema.follows.followerId))
    .where(followerOf(hostId))
    // The helper writes one moment for all the follows of one round: the id settles the order between those.
    .orderBy(desc(schema.follows.createdAt), asc(schema.follows.followerId))
    .limit(FOLLOWERS.perPage + 1)
    .offset(from);
  const older = rows.length > FOLLOWERS.perPage;
  const shown = rows.slice(0, FOLLOWERS.perPage);
  if (shown.length === 0) return { cards: [], older: false };
  const ids = shown.map((row) => row.id);

  // Everything more than name, photo and day hangs on this: did they really ask her for a call? Only those are
  // handed on. (`talkedBefore` counts calls in either role: a follower who was once HER host gets no line of calls.)
  const asked = [...(await haveAskedHost(hostId, ids))];
  const [photos, accounts, talked, confirmed, members, ratings, notes] = await Promise.all([
    // The photo goes by its own rule, which is the rule of the photo's address (`handedTo`).
    photosForHost(hostId, ids),
    // Their connected accounts go by that same rule (plans/132).
    accountsForHost(hostId, ids),
    asked.length > 0 ? talkedBefore(hostId, asked, now) : new Map<string, { calls: number; lastCallAt: Date }>(),
    asked.length > 0 ? verifiedAmong(asked) : new Set<string>(),
    asked.length > 0
      ? db
          .select({ customerId: schema.memberships.customerId })
          .from(schema.memberships)
          .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.customerId, asked), eq(schema.memberships.status, "active")))
      : [],
    asked.length > 0 ? averagesFor(asked, "customer", now) : new Map<string, ShownAverage | null>(),
    asked.length > 0 ? hostNotesAbout(hostId, asked) : new Map<string, string>(),
  ]);
  const hasAsked = new Set(asked);
  const member = new Set(members.map((row) => row.customerId));

  // The last look. It also reads each one's own host page, where that page is open to everyone: the rule of the
  // page's own address (`publicProfile`), whose "account not closed" and the list's "not paused" are in `followerOf`.
  const still = new Map(
    (
      await db
        .select({ id: schema.follows.followerId, handle: schema.hostProfiles.handle, hostName: schema.hostProfiles.displayName })
        .from(schema.follows)
        .innerJoin(schema.user, eq(schema.user.id, schema.follows.followerId))
        .leftJoin(schema.hostProfiles, and(eq(schema.hostProfiles.userId, schema.follows.followerId), eq(schema.hostProfiles.status, "approved"), eq(schema.hostProfiles.hidden, false), eq(schema.hostProfiles.unlisted, false)))
        .where(and(followerOf(hostId), inArray(schema.follows.followerId, ids)))
    ).map((row) => [row.id, row.handle !== null && row.hostName !== null ? { handle: row.handle, name: row.hostName } : null]),
  );

  return {
    older,
    cards: shown
      .filter((row) => still.has(row.id))
      .map((row) => ({
        name: shownName(row.name),
        photoId: photos.get(row.id) ?? null,
        accounts: accounts.get(row.id) ?? [],
        since: row.since,
        hostPage: still.get(row.id) ?? null,
        asked: hasAsked.has(row.id)
          ? {
              calls: talked.get(row.id)?.calls ?? 0,
              lastCallAt: talked.get(row.id)?.lastCallAt ?? null,
              idConfirmed: confirmed.has(row.id),
              member: member.has(row.id),
              rating: ratings.get(row.id) ?? null,
              note: notes.get(row.id) ?? null,
            }
          : null,
      })),
  };
}
