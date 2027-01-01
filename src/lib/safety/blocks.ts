/**
 * Blocking: one person cuts off another. It ends every request between the
 * two, cancels their future calls with each other, and stops new requests
 * either way. The blocked person is not told.
 *
 * What the cancelling costs (plans/143-a-block-follows-the-cancelling-rule.md; the founder, 17 December 2026: "do
 * the fair thing here so customer can't avoid the late charge by blocking. of course if host blocks, then no
 * cancellations fees"): a call the blocker booked as its customer is cancelled as if he had cancelled it himself,
 * so one that is past its free time is charged in full. Every other call is cancelled for free: a call the blocker
 * hosts, and a call he booked before he reported her (`cancelsAsOwn`, block-cost.ts).
 */
import { and, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { lockCalendars } from "@/lib/booking/bookings";
import { cancelCall } from "@/lib/payments/cancel";
import { ownPaymentOn } from "@/lib/payments/own";
import { cleanUpEndedMemberships, endMembershipsBetween } from "@/lib/membership/state";
import { endContributionsBetween, letGoAll } from "@/lib/contributions/ending";
import { endFollowInBlock } from "@/lib/follows/follows";
import { Refusal } from "@/lib/home/refusal";
import { cancelsAsOwn } from "./block-cost";
import { BLOCK_REFUSALS } from "./block-sentences";
import { offerIdChoice } from "./id-offer";

/**
 * A block was refused, in a sentence the person can read. Nothing was changed.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). Both are made that way (piece 4g): the area "block-refusals".
 *
 * What the block itself WRITES stays English: the reason a membership ends with, and the reason a request ends
 * with, are saved and read again by rules.
 */
export class BlockError<T extends string = string> extends Refusal<T> {}

/** What a block did to the calls still to come between the two. */
export type Blocked = {
  /** Calls that could not be cancelled yet: the person is told to cancel them by hand, or to block again. */
  callsNotCancelled: number;
  /** Calls the blocker had booked as their customer that were past their free time: charged in full, as a late cancellation is. */
  callsChargedLate: number;
};

export async function block(input: { blockerId: string; blockedId: string; now: Date }): Promise<Blocked> {
  const { blockerId, blockedId, now } = input;
  if (blockerId === blockedId) throw new BlockError(BLOCK_REFUSALS.self);
  const [other] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, blockedId));
  if (!other) throw new BlockError(BLOCK_REFUSALS.personNotFound);

  const pair = or(
    and(eq(schema.bookings.hostId, blockerId), eq(schema.bookings.customerId, blockedId)),
    and(eq(schema.bookings.hostId, blockedId), eq(schema.bookings.customerId, blockerId)),
  );
  let endedMemberships: string[] = [];
  let givenUpPayments: string[] = [];
  await db.transaction(async (tx) => {
    await lockCalendars(tx, [blockerId, blockedId]);
    await tx.insert(schema.blocks).values({ blockerId, blockedId }).onConflictDoNothing();
    // A membership between the two ends at once and for good, in this same step. Its clean-up follows below.
    endedMemberships = await endMembershipsBetween(tx, blockerId, blockedId, { by: "connect", reason: "it can no longer go on" }, now);
    // So does every contribution between the two, whichever of them is the host; what was only held is let go below.
    givenUpPayments = await endContributionsBetween(tx, blockerId, blockedId, "blocked", now);
    // Requests between the two end quietly, whichever way round they were.
    const ended = await tx
      .update(schema.bookings)
      // (These very words are what the request's page goes by to say "this request has ended": COULD_NOT_GO_AHEAD in booking/request-words.ts.)
      .set({ stage: "ran_out", endedReason: "the request could not go ahead", endedAt: now })
      .where(and(pair, inArray(schema.bookings.stage, ["card", "waiting"])))
      .returning({ id: schema.bookings.id });
    if (ended.length > 0) {
      await tx.delete(schema.busyEntries).where(
        inArray(
          schema.busyEntries.bookingId,
          ended.map((b) => b.id),
        ),
      );
    }
    // A call the blocker booked with her that is under way: from here on the block keeps her out of its room
    // (video/enter.ts). That is written on the call, and stays there when he unblocks her. When the call is judged,
    // one she has no time in then counts neither way (plans/99-host-misses-calls.md); one she was in counts as
    // came, as always. Without this, a customer who came in and then blocked her made her look absent.
    // (After the memberships: the order a member call's own steps lock in, membership before call.)
    await tx
      .update(schema.calls)
      .set({ hostKeptOutAt: now })
      .where(and(eq(schema.calls.hostId, blockedId), eq(schema.calls.customerId, blockerId), isNull(schema.calls.cancelledAt), isNull(schema.calls.closedAt), isNull(schema.calls.hostKeptOutAt), lte(schema.calls.startsAt, now), gt(schema.calls.endsAt, now)));
    // The blocker no longer follows the blocked person (plans/30). The other direction is left as it is: removing it
    // would tell them. Last in this step, because it takes the followers' locks, after which no other lock is taken.
    await endFollowInBlock(tx, blockerId, blockedId, now);
  });

  // Future calls between the two are cancelled. (Settlement and the room are handled as usual.)
  const upcoming = await db
    .select({ call: schema.calls, payment: schema.payments })
    .from(schema.calls)
    .leftJoin(schema.payments, ownPaymentOn(schema.calls.id))
    .where(
      and(
        or(
          and(eq(schema.calls.hostId, blockerId), eq(schema.calls.customerId, blockedId)),
          and(eq(schema.calls.hostId, blockedId), eq(schema.calls.customerId, blockerId)),
        ),
        isNull(schema.calls.cancelledAt),
        // A call that was ended with "End call now" is over and cannot be cancelled; its money follows that button's own rule.
        isNull(schema.calls.safetyEndedAt),
        gt(schema.calls.startsAt, now),
      ),
    );
  let callsNotCancelled = 0;
  let callsChargedLate = 0;
  for (const { call, payment } of upcoming) {
    // The blocker's own booking is his own cancellation, with its rule; anything else is Connect's, and free.
    // (A booking of his that a report of his covers is Connect's too: a report's block is free.)
    // (Asked inside the same catch as the cancelling: one call that cannot be judged must not stop the others.)
    const own = call.customerId === blockerId ? cancelsAsOwn(call, db, { hisBlockStands: true }) : Promise.resolve(false);
    await own.then((yes) => cancelCall({ call, payment, by: yes ? "customer" : "admin", now })).then(
      (outcome) => {
        if (outcome === "late_charge") callsChargedLate++;
      },
      (error) => {
        callsNotCancelled++;
        console.error(`[safety] could not cancel call ${call.id} after a block`, error);
      },
    );
  }
  // Last, the money of a membership that ended with the block (the helper repeats this if it does not finish).
  await cleanUpEndedMemberships(endedMemberships, now);
  // And the holds of the contributions that ended with it (the helper repeats this too).
  await letGoAll(givenUpPayments, now);
  // A host who has now blocked or reported two of the people of her last calls is shown her ID choice where she is
  // (plans/203, part B). The block stands whether or not this can be worked out.
  await offerIdChoice(blockerId, blockedId, now).catch((error) => console.error("[safety] the ID choice could not be worked out after a block", error instanceof Error ? error.name : "error"));
  return { callsNotCancelled, callsChargedLate };
}

/** Allows new requests again. It does not bring back what the block ended. */
export async function unblock(blockerId: string, blockedId: string): Promise<void> {
  await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, blockerId), eq(schema.blocks.blockedId, blockedId)));
}

/**
 * The people this person has blocked, for their account page. Each under the name this person knew
 * them by: someone they asked for a call, or whose host page they reported, by their host display
 * name (never the host's account name); so is someone they never had a request or a conversation
 * with, since such a person can only have been blocked from her host page (plans/120, decision 29).
 * A request that never reached its host counts as none: a host who began to ask this person for a
 * call and stopped at the card step is still known to them only by her page.
 * Anyone else by their own name.
 */
export async function blockedBy(blockerId: string) {
  const knownAsHost = sql<boolean>`(
    exists (select 1 from ${schema.bookings} b where b.host_id = ${schema.blocks.blockedId} and b.customer_id = ${blockerId})
    or exists (select 1 from ${schema.reports} r where r.reporter_id = ${blockerId} and r.reported_id = ${schema.blocks.blockedId} and r.context = 'profile')
    or (
      not exists (
        select 1 from ${schema.bookings} b
        where ((b.host_id = ${blockerId} and b.customer_id = ${schema.blocks.blockedId}) or (b.host_id = ${schema.blocks.blockedId} and b.customer_id = ${blockerId}))
          -- Only a request that reached its host (the rule of mayBlockThrough, app-door/booking.ts). One that stopped at
          -- its card step, or a member's booking that never became a call, showed neither of the two anything.
          and b.stage <> 'card'
          and (b.call_id is not null or (b.source <> 'member' and b.requested_at is not null))
      )
      and not exists (select 1 from ${schema.conversations} c where (c.host_id = ${blockerId} and c.customer_id = ${schema.blocks.blockedId}) or (c.host_id = ${schema.blocks.blockedId} and c.customer_id = ${blockerId}))
    )
  )`;
  const rows = await db
    .select({ id: schema.user.id, name: schema.user.name, displayName: schema.hostProfiles.displayName, knownAsHost, since: schema.blocks.createdAt })
    .from(schema.blocks)
    .innerJoin(schema.user, eq(schema.user.id, schema.blocks.blockedId))
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.blocks.blockedId))
    .where(eq(schema.blocks.blockerId, blockerId));
  return rows.map((row) => ({ id: row.id, name: row.knownAsHost && row.displayName ? row.displayName : row.name, since: row.since }));
}
