/**
 * Whom a host's home page may suggest she write to: the one rule behind the rows "Haven't seen lately"
 * (plans/158-check-in.md, part B) and "Follow up" (plans/168-follow-up.md). Each row finds its own people and adds
 * its own conditions; this says who of them is someone to suggest at all.
 *
 * A suggestion errs on the side of showing nobody. Left out, and she is never told why: anyone with a call coming
 * with her, a request to her that is alive, a time she keeps or times proposed between the two; a closed account,
 * a block or a report either way; someone who switched her messages off or unfollowed her; a call between the two
 * that was ever ended with the earlier button "End call and report"; a call (the one the row is about) with a
 * refund asked for or a bank dispute; and anyone she may not write to by the rule of messages.
 *
 * A fixed number of questions, however many people are asked about.
 */
import { and, eq, gt, inArray, isNotNull, isNull, or } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { keptOpenAt } from "@/lib/booking/bookings";
import { mayWrite } from "@/lib/conversations/rules";
import { conversationsOn } from "@/lib/safety/switches";
import { openAndUnblocked, sentToHost } from "./contacts";

const { calls, bookings } = schema;

/**
 * Can she be suggested anyone at all? She must be able to write to a past customer: her page is open to everyone,
 * she is not paused, and messages are switched on. One short question for someone who is not a host.
 */
export async function hostMaySuggest(hostId: string): Promise<boolean> {
  const [me] = await db
    .select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt, status: schema.hostProfiles.status, hidden: schema.hostProfiles.hidden })
    .from(schema.user)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(eq(schema.user.id, hostId));
  if (!me || me.closedAt || me.pausedAt || me.status !== "approved" || me.hidden) return false;
  return conversationsOn();
}

/** What a row may want to know about her conversation with someone it suggests. */
export type SuggestedTalk = { lastMessageAt: Date | null; hostLastWroteAt: Date | null };

/**
 * Of these past customers of hers, each with the call the row is about, the ones she may be suggested: with when
 * anyone last wrote in their conversation, and when she did. Someone who is not in the answer is not suggested.
 */
export async function suggestable(hostId: string, asked: Array<{ customerId: string; callId: string }>, now: Date): Promise<Map<string, SuggestedTalk>> {
  const ok = new Map<string, SuggestedTalk>();
  if (asked.length === 0) return ok;
  const left = asked.map((one) => one.customerId);
  const callIds = asked.map((one) => one.callId);

  /** Between her and one of these people, whoever of the two is the host. */
  const between = (host: AnyPgColumn, customer: AnyPgColumn) => or(and(eq(host, hostId), inArray(customer, left)), and(eq(customer, hostId), inArray(host, left)));
  const otherOf = (row: { hostId: string; customerId: string }) => (row.hostId === hostId ? row.customerId : row.hostId);

  const [open, conversations, unfollowed, coming, stopped, asks, kept, proposed, reported, refunds, disputed] = await Promise.all([
    // Both accounts open, and no block either way.
    openAndUnblocked(hostId, left),
    db
      .select({ customerId: schema.conversations.customerId, mutedAt: schema.conversations.customerMutedAt, lastMessageAt: schema.conversations.lastMessageAt, hostLastWroteAt: schema.conversations.hostLastWroteAt })
      .from(schema.conversations)
      .where(and(eq(schema.conversations.hostId, hostId), inArray(schema.conversations.customerId, left))),
    db
      .select({ id: schema.follows.followerId })
      .from(schema.follows)
      .where(and(eq(schema.follows.hostId, hostId), inArray(schema.follows.followerId, left), isNotNull(schema.follows.unfollowedAt))),
    // A call between the two whose time is not over, whoever hosts it: one still to come, one going on, and one
    // finished early with "End call now" until its booked end (only then does it count as a call that happened).
    db
      .select({ hostId: calls.hostId, customerId: calls.customerId })
      .from(calls)
      .where(and(between(calls.hostId, calls.customerId), isNull(calls.cancelledAt), gt(calls.endsAt, now))),
    // A call between the two that was ever ended with the earlier button, "End call and report": the rule of
    // messages closes their conversation then, so he is not someone to suggest. ("End call now" is the ordinary
    // way to finish early, plans/116; a report or a block made after it is asked about here too.)
    db
      .select({ hostId: calls.hostId, customerId: calls.customerId })
      .from(calls)
      .where(and(between(calls.hostId, calls.customerId), isNotNull(calls.safetyEndedAt), isNull(calls.endedNowBy))),
    // A request really sent that has not ended (not one given up at the card step).
    db
      .select({ hostId: bookings.hostId, customerId: bookings.customerId })
      .from(bookings)
      .where(and(between(bookings.hostId, bookings.customerId), inArray(bookings.stage, ["waiting", "card", "paying"]), sentToHost())),
    // A kept time that is still open, by the one rule for that (an expired one does not count).
    db
      .select({ hostId: schema.keptTimes.hostId, customerId: schema.keptTimes.customerId })
      .from(schema.keptTimes)
      .where(and(between(schema.keptTimes.hostId, schema.keptTimes.customerId), keptOpenAt(now))),
    db
      .select({ hostId: schema.timeProposals.hostId, customerId: schema.timeProposals.customerId })
      .from(schema.timeProposals)
      .where(and(between(schema.timeProposals.hostId, schema.timeProposals.customerId), isNull(schema.timeProposals.endedAt), gt(schema.timeProposals.expiresAt, now))),
    db
      .select({ reporterId: schema.reports.reporterId, reportedId: schema.reports.reportedId })
      .from(schema.reports)
      .where(or(and(eq(schema.reports.reporterId, hostId), inArray(schema.reports.reportedId, left)), and(eq(schema.reports.reportedId, hostId), inArray(schema.reports.reporterId, left)))),
    // About that call's own money: a refund he asked for, or his bank's dispute. (Not a membership month's.)
    db.select({ callId: schema.refundRequests.callId }).from(schema.refundRequests).where(inArray(schema.refundRequests.callId, callIds)),
    db
      .select({ callId: schema.payments.callId })
      .from(schema.disputes)
      .innerJoin(schema.payments, eq(schema.payments.id, schema.disputes.paymentId))
      .where(inArray(schema.payments.callId, callIds)),
  ]);

  const out = new Set<string>([
    ...unfollowed.map((row) => row.id),
    ...[...coming, ...stopped, ...asks, ...kept, ...proposed].map(otherOf),
    ...reported.map((row) => (row.reporterId === hostId ? row.reportedId : row.reporterId)),
  ]);
  const troubled = new Set([...refunds, ...disputed].map((row) => row.callId));
  const conversationOf = new Map(conversations.map((row) => [row.customerId, row]));

  for (const one of asked) {
    if (!open.has(one.customerId) || out.has(one.customerId) || troubled.has(one.callId)) continue;
    const conversation = conversationOf.get(one.customerId);
    // The rule of messages itself, with what was read above: may she write to him right now?
    const may = mayWrite(
      { role: "host", switchOn: true, blockedByMe: false, blockedByOther: false, paused: false, closed: false, otherClosed: false, aroundCall: false, talked: true, hostPagePublic: true, muted: Boolean(conversation?.mutedAt), hostLastWroteAt: conversation?.hostLastWroteAt ?? null },
      now,
    ).ok;
    if (may) ok.set(one.customerId, { lastMessageAt: conversation?.lastMessageAt ?? null, hostLastWroteAt: conversation?.hostLastWroteAt ?? null });
  }
  return ok;
}
