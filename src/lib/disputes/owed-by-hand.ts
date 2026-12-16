/**
 * "Owed by hand": money a person at Connect has to pay somebody outside the app
 * (plans/45-phone-apps/19b-settling-money.md, the fourth revision).
 *
 * A plain list of things to do, and nothing more. The app moves no money for these, adds nothing
 * up and matches nothing. A line is written by the step that already works the amount out and
 * tells the founder "this one needs you" (takeback.ts), in that same database step. The founder
 * closes each line with one button and a note.
 *
 * The one rule that hangs on it: while a line that names a person is not closed, that person's
 * details are not removed (part 19c asks `openOwedByHandOf`).
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, like } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OwedByHand } from "@/db/schema";
import type { Tx } from "@/lib/payments/operations";
import { lockForMonth } from "@/lib/membership/locks";
import { ByHandError, closeStoppedByHand } from "@/lib/membership/payback";
import { recordAdminAction } from "@/lib/safety/audit";
import { stoppedPayBackOf, type ClosedHow } from "./owed-by-hand-rules";

export { isClosedHow, stoppedPayBackOf, type ClosedHow } from "./owed-by-hand-rules";

const owed = schema.owedByHand;

export type OwedReason = "taken_on_top" | "fell_away" | "share_not_sent" | "taken_too_much" | "refund_failed" | "objection_in_time" | "taken_from_own_account";

/** Why each line is on the list, as the founder reads it. */
export const OWED_REASONS: Record<OwedReason, string> = {
  taken_on_top: "taken from the host by hand on top of a take-back that had ended: to give back to the host",
  fell_away: "the host paid this back for a take-back that then turned out not to be owed: to give back to the host",
  share_not_sent: "the host collected while a refund that later failed had made her share smaller: never sent to her, to send to the host",
  taken_too_much: "too much was taken from the host for a later refund: to give back to the host",
  refund_failed: "a refund that failed at Stripe: the customer did not get it",
  objection_in_time: "taken after an objection made in time: to look at, and to give back by hand if she is right",
  taken_from_own_account: "a refund that failed had taken this out of the host's own Stripe account, and Stripe did not put it back: to send to the host",
};

export class OwedError extends Error {}

/**
 * Writes one line, in the caller's own database step. `event` names what happened (a take-back, a refund, a reversal);
 * with the person and the reason it is the line's key, so the same amount is on the list once, however often the step
 * runs. An amount of nothing is not written, except for an objection: that line is about looking, not about a sum.
 */
export async function writeOwedByHand(
  tx: Tx,
  item: { personId: string; reason: OwedReason; amountCents: number; event: string; paymentId?: string | null; debtId?: string | null; refundId?: string | null },
): Promise<void> {
  if (item.amountCents <= 0 && item.reason !== "objection_in_time") return;
  await tx
    .insert(owed)
    .values({ personId: item.personId, reason: item.reason, amountCents: Math.max(0, item.amountCents), paymentId: item.paymentId ?? null, debtId: item.debtId ?? null, refundId: item.refundId ?? null, key: `${item.reason}:${item.event}:${item.personId}` })
    .onConflictDoNothing();
}

/**
 * The founder closes a line: it was paid by hand, or nothing is owed. The note says which. Written on the line and in
 * the record of the founder's actions, in one step. False when the line is not there or is closed.
 *
 * A line about a member's stopped pay-back also needs `how`, and the same step closes that pay-back in the
 * membership's own books (membership/payback.ts, closeStoppedByHand): otherwise the month would never be finished.
 * The month is locked before this line is looked at, as everywhere; a line that is already closed changes nothing,
 * in the membership's books either, so it happens once however often it is pressed; a refusal there (OwedError)
 * leaves the line open.
 * Returns "booked" when the membership's books were changed with it.
 */
export async function closeOwedByHand(input: { itemId: string; adminId: string; note: string; how?: ClosedHow | null; now?: Date }): Promise<boolean | "booked"> {
  const note = input.note.replace(/\r\n/g, "\n").trim();
  if (note.length < 3) throw new OwedError("Write a short note first: how it was paid, or why nothing is owed.");
  if (note.length > 2000) throw new OwedError("Please keep the note under 2,000 characters.");
  const [seen] = await db.select({ reason: owed.reason, key: owed.key }).from(owed).where(eq(owed.id, input.itemId));
  if (!seen) return false;
  const payBackId = stoppedPayBackOf(seen);
  const how = payBackId ? input.how : null;
  if (payBackId && !how) throw new OwedError('Choose first: "I paid it by hand" or "Nothing is owed".');
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    // The month's lock first, as everywhere (membership/locks.ts); then this line, looked at under that lock: a
    // second press waits here, and then finds the line closed before it books anything.
    if (payBackId) {
      const [line] = await tx.select({ monthId: schema.membershipRefunds.monthId }).from(schema.membershipRefunds).where(eq(schema.membershipRefunds.id, payBackId));
      if (line) await lockForMonth(tx, line.monthId);
    }
    const [open] = await tx.select({ id: owed.id }).from(owed).where(and(eq(owed.id, input.itemId), isNull(owed.closedAt))).for("update");
    if (!open) return false;
    let booked = false;
    if (payBackId && how) {
      try {
        booked = (await closeStoppedByHand(tx, payBackId, { how, note, now })) === "booked";
      } catch (error) {
        throw error instanceof ByHandError ? new OwedError(error.message) : error;
      }
    }
    const [closed] = await tx
      .update(owed)
      .set({ closedAt: now, closedBy: input.adminId, closedNote: how ? `${how === "paid" ? "Paid by hand" : "Nothing is owed"}: ${note}` : note })
      .where(and(eq(owed.id, input.itemId), isNull(owed.closedAt)))
      .returning();
    if (!closed) return false;
    await recordAdminAction({ adminId: input.adminId, action: how === "paid" ? "owed by hand: closed, a member's pay-back paid by hand" : how === "not_owed" ? "owed by hand: closed, a member's pay-back not owed" : "owed by hand: closed", targetUserId: closed.personId, targetId: closed.id, detail: note }, tx);
    return booked ? "booked" : true;
  });
}

/**
 * A bank dispute that was lost had ended a month for good, and the founder closed the line of a stopped pay-back of
 * that month, which changed nothing in the month (closeStoppedByHand). Now the bank has decided the other way: the
 * month counts again, the pay-back is owed again, and its line is opened again so that somebody sees it, with the
 * note it was closed with still on it. In the step
 * that records the bank's new decision (membership/ending.ts, recordMonthDispute), with the month locked.
 */
export async function reopenForStoppedPayBacks(tx: Tx, monthId: string): Promise<void> {
  const still = await tx
    .select({ id: schema.membershipRefunds.id })
    .from(schema.membershipRefunds)
    .where(and(eq(schema.membershipRefunds.monthId, monthId), eq(schema.membershipRefunds.status, "owed"), isNotNull(schema.membershipRefunds.stoppedAt)));
  for (const line of still) {
    await tx
      .update(owed)
      // The note stays on the line and is shown on it (the founder's page): it may say that the member was already
      // paid by hand, and nobody must pay a second time for want of it.
      .set({ closedAt: null, closedBy: null })
      .where(and(eq(owed.reason, "refund_failed"), like(owed.key, `refund_failed:pay-back:${line.id}:%`), isNotNull(owed.closedAt)));
  }
}

/**
 * A line as the founder's list shows it: with the person's name, and Stripe's number of the refund it is about, where it has one.
 * `about`: for a member's stopped pay-back, which membership and month it is, so that two lines of the same amount
 * to the same member are told apart before one is closed (closing it settles that very month).
 */
export type OwedLine = OwedByHand & { personName: string; /** Stripe's number of the refund ("re_…"), which tells two refunds of the same amount to the same person apart. */ refundRef: string | null; about: string | null };

/** For the founder's list: every open line, the oldest first, and the latest that were closed. */
export async function owedByHandForFounder(closedShown = 20): Promise<{ open: OwedLine[]; closed: OwedLine[] }> {
  const read = (reader: Pick<typeof db, "select">, where: ReturnType<typeof isNull>) =>
    reader
      .select({ item: owed, personName: schema.user.name, refundRef: schema.refunds.stripeRefundId })
      .from(owed)
      .innerJoin(schema.user, eq(schema.user.id, owed.personId))
      .leftJoin(schema.refunds, eq(schema.refunds.id, owed.refundId))
      .where(where);
  // Both lists in one picture: a line that is closed between two separate reads would be shown in both.
  const [open, closed] = await db.transaction(
    async (tx) => [await read(tx, isNull(owed.closedAt)).orderBy(asc(owed.createdAt)), await read(tx, isNotNull(owed.closedAt)).orderBy(desc(owed.closedAt)).limit(closedShown)] as const,
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  const payBackIds = [...open, ...closed].map((row) => stoppedPayBackOf(row.item)).filter((id): id is string => id !== null);
  const months =
    payBackIds.length > 0
      ? await db
          .select({ id: schema.membershipRefunds.id, number: schema.membershipMonths.number, hostName: schema.user.name })
          .from(schema.membershipRefunds)
          .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.membershipRefunds.monthId))
          .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
          .innerJoin(schema.user, eq(schema.user.id, schema.memberships.hostId))
          .where(inArray(schema.membershipRefunds.id, payBackIds))
      : [];
  const aboutOf = (item: OwedByHand): string | null => {
    const month = months.find((one) => one.id === stoppedPayBackOf(item));
    return month ? `Membership with ${month.hostName}, month ${month.number}.` : null;
  };
  const flat = (row: { item: OwedByHand; personName: string; refundRef: string | null }): OwedLine => ({ ...row.item, personName: row.personName, refundRef: row.refundRef, about: aboutOf(row.item) });
  return { open: open.map(flat), closed: closed.map(flat) };
}

/**
 * The open lines that name this person. For part 19c: while there is one, that person's name and address, and the
 * records of the payment the line is about, are kept.
 */
export async function openOwedByHandOf(personId: string, reader: Pick<typeof db, "select"> = db): Promise<OwedByHand[]> {
  return reader.select().from(owed).where(and(eq(owed.personId, personId), isNull(owed.closedAt))).orderBy(asc(owed.createdAt));
}
