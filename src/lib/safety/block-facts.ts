/**
 * What stands between two people at this moment that a block would end (plans/203-after-a-bad-call.md, part D):
 * read so that the question before a block says only what is true for these two.
 *
 * Only in the direction the box is asked in: a host about her customer, or a customer about his host. Two people
 * can be each other's host and customer under two names, and that link is kept private
 * (src/lib/people/contacts.ts): a box on a host's page must not show that she is also the reader's member. What
 * stands between the two the other way round ends with the block all the same, and is not said.
 *
 * Read when the page or the screen is drawn, not again at the press. What the block then really did is said right
 * after it (`blockAfterSaid`), with the number of calls that were charged.
 */
import { and, eq, gt, isNotNull, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { cancelOutcomeFor } from "@/lib/payments/cancel";
import { ownPaymentOn } from "@/lib/payments/own";
import type { BlockWebFacts } from "./block-web";
import type { BlockFacts } from "./block-words";

/** Who is the host and who the customer, for the direction the box is asked in. `other`: who would be blocked. */
const sides = (readerId: string, otherId: string, other: "host" | "customer") => (other === "host" ? { hostId: otherId, customerId: readerId } : { hostId: readerId, customerId: otherId });

/**
 * The booked calls and the membership between the two. `namesMemberships`: false where a membership is never
 * named (the apps, while memberships are off for them).
 */
export async function blockFactsBetween(readerId: string, otherId: string, now: Date, other: "host" | "customer", namesMemberships = true): Promise<BlockFacts> {
  const { hostId, customerId } = sides(readerId, otherId, other);
  const [calls, memberships] = await Promise.all([
    // The calls the block cancels (blocks.ts): still to come, not cancelled, not ended with "End call now".
    db
      .select({ call: schema.calls, payment: schema.payments })
      .from(schema.calls)
      .leftJoin(schema.payments, ownPaymentOn(schema.calls.id))
      .where(and(eq(schema.calls.hostId, hostId), eq(schema.calls.customerId, customerId), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.startsAt, now))),
    // A membership somebody has joined: an open invitation is none (membership/state.ts).
    namesMemberships
      ? db
          .select({ id: schema.memberships.id })
          .from(schema.memberships)
          .where(and(ne(schema.memberships.status, "ended"), isNotNull(schema.memberships.since), eq(schema.memberships.hostId, hostId), eq(schema.memberships.customerId, customerId)))
          .limit(1)
      : [],
  ]);
  // A customer's own block is his own cancellation of the calls he booked (plans/143): asked of the one rule that
  // decides it when the block cancels them, so a call with no hold, or one a report of his covers, is not said to
  // be charged.
  let charged = false;
  if (other === "host") {
    for (const { call, payment } of calls) {
      if ((await cancelOutcomeFor(db, { call, by: "customer", now, held: payment?.status === "held" })) === "late_charge") charged = true;
    }
  }
  return { calls: calls.length > 0, charged, theirMembership: other === "customer" && memberships.length > 0, myMembership: other === "host" && memberships.length > 0 };
}

/** The same for the website, with the monthly contribution only the website names: one that has begun, never a try at the card form. */
export async function blockWebFactsBetween(readerId: string, otherId: string, now: Date, other: "host" | "customer"): Promise<BlockWebFacts> {
  const { hostId, customerId } = sides(readerId, otherId, other);
  const [facts, contributions] = await Promise.all([
    blockFactsBetween(readerId, otherId, now, other),
    db
      .select({ id: schema.contributions.id })
      .from(schema.contributions)
      .where(and(ne(schema.contributions.status, "ended"), eq(schema.contributions.kind, "monthly"), isNotNull(schema.contributions.firstHoldAt), eq(schema.contributions.hostId, hostId), eq(schema.contributions.contributorId, customerId)))
      .limit(1),
  ]);
  return { ...facts, theirContribution: other === "customer" && contributions.length > 0, myContribution: other === "host" && contributions.length > 0 };
}
