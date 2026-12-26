/**
 * The lists of payments that wait for staff (plans/178-admin-for-a-support-team.md, part 2), read the same way by
 * the "Payments" page, which shows them, and by "To do", which counts them. Nothing here checks who asks: the
 * pages do (`requireAdmin`).
 */
import { standInReferenceOf } from "@/lib/safety/stand-in-words";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { planFor } from "@/lib/disputes/rules";
import { standingOf } from "@/lib/disputes/status";
import { memberDecisionDeadline } from "@/lib/membership/calls";
import { decisionDeadline } from "@/lib/payments/rules";

const paymentsWithCalls = () =>
  db
    .select({ payment: schema.payments, call: schema.calls })
    .from(schema.payments)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId));

/**
 * Payments held for a call whose record did not add up: nothing is charged until staff decide. Oldest call first,
 * each with the moment it must be decided by (after it, the hold is let go and nothing is charged).
 */
export async function waitingPayments() {
  const rows = await paymentsWithCalls()
    .where(and(eq(schema.payments.status, "held"), eq(schema.payments.needsReview, true)))
    .orderBy(asc(schema.calls.endsAt));
  // Money that waits because a customer reported that someone else took the call is decided by the app, by the
  // call's record (plans/179-someone-else-took-my-call-without-staff.md, part 1): it is not on staff's list.
  return rows.filter(({ payment }) => standInReferenceOf(payment.reviewReason) === null).map(({ payment, call }) => ({
    payment,
    call,
    decideBy:
      payment.kind === "member_call"
        ? // No card hold that could run out: the limit is 3 days after the call.
          memberDecisionDeadline(call)
        : decisionDeadline({ callEndsAt: call.endsAt, holdExpiresAt: payment.holdExpiresAt ?? call.endsAt }),
  }));
}

/** Payments whose record changed after the charge, or that a customer's bank is disputing. Newest call first. */
export async function flaggedPayments() {
  return paymentsWithCalls()
    .where(or(eq(schema.payments.flaggedAfterCharge, true), eq(schema.payments.disputeOpen, true)))
    .orderBy(desc(schema.calls.startsAt));
}

/**
 * Whether a bank dispute waits for a person: the app answers the bank by itself, except in an appeal, and except
 * for a dispute it does not fight (`planFor` says "leave"). Null when it does not wait for a person.
 */
export function leftToStaff(dispute: { status: string; noAnswer: boolean } & Parameters<typeof planFor>[0]): "appeal" | "not_fought" | null {
  if (dispute.noAnswer) return null;
  if (dispute.status === "appeal_needs_response") return "appeal";
  return standingOf(dispute.status) === "waiting" && planFor(dispute) === "leave" ? "not_fought" : null;
}
