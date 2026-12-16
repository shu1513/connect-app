/**
 * What cancelling a call does to the booking it came from: the booking ends
 * and the two people's time is free again, in the same database step as the
 * cancellation. Kept apart from the rest of the booking code so the payment
 * code can use it without the two depending on each other in a circle.
 */
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueBookingEmails, type BookingEvent, type MemberMoney } from "./emails";
import { takenUntil } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** `memberMoney`: for a call booked from a membership, where its money went (see emails.ts), so the email can say so. */
export async function releaseBookingOfCall(tx: Tx, callId: string, by: "host" | "customer" | "admin", reason?: string, memberMoney?: MemberMoney | null): Promise<void> {
  const [booking] = await tx
    .update(schema.bookings)
    .set({ stage: "cancelled", endedReason: reason ?? `cancelled by ${by === "admin" ? APP_NAME : `the ${by}`}`, endedAt: new Date() })
    .where(and(eq(schema.bookings.callId, callId), eq(schema.bookings.stage, "accepted")))
    .returning();
  if (!booking) return; // a call made before bookings existed, or by a test tool
  await tx.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, booking.id));
  // Times proposed for this call can no longer be chosen, or answered with "none of these" (plans/131, part 2).
  await tx.update(schema.timeProposals).set({ endedAt: new Date(), endedHow: "replaced" }).where(and(eq(schema.timeProposals.callId, callId), isNull(schema.timeProposals.endedAt)));
  const event: BookingEvent =
    reason === "unpaid" ? "cancelled_unpaid" : by === "host" ? "cancelled_by_host" : by === "customer" ? "cancelled_by_customer" : "cancelled_by_connect";
  await queueBookingEmails(tx, booking, event, memberMoney);
}

/**
 * A call that is paid for afterwards (plans/85-call-now-pay-after.md) is over at `at`, before the time it was
 * given ran out: one of them ended it with the call's button, or both have left it. Such a call has no booked
 * length: its time was given a part at a time, up to an hour ahead. So:
 *   - its end is moved to that moment (when the call had begun), and the room is closed and the money settled
 *     from then, not an hour later;
 *   - both people are free again from that moment, the host after her break. Their taken time is only ever made
 *     shorter here.
 * The caller holds both calendars' locks and the call's row.
 */
export async function endPayAfterAt(tx: Tx, call: { id: string; hostId: string; customerId: string; startsAt: Date; endsAt: Date }, at: Date): Promise<void> {
  if (at > call.startsAt && at < call.endsAt) {
    await tx.update(schema.calls).set({ endsAt: at }).where(eq(schema.calls.id, call.id));
    await tx.update(schema.bookings).set({ endsAt: at }).where(eq(schema.bookings.callId, call.id));
  }
  const [booking] = await tx.select({ id: schema.bookings.id, breakMinutes: schema.bookings.breakMinutes }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
  if (!booking) return;
  const over = at > call.startsAt ? at : call.startsAt;
  const hostUntil = new Date(over.getTime() + booking.breakMinutes * 60_000);
  const mine = (userId: string, until: Date) => and(eq(schema.busyEntries.bookingId, booking.id), eq(schema.busyEntries.userId, userId), gt(schema.busyEntries.endsAt, until));
  await tx.update(schema.busyEntries).set({ endsAt: hostUntil }).where(mine(call.hostId, hostUntil));
  await tx.update(schema.busyEntries).set({ endsAt: takenUntil(over) }).where(mine(call.customerId, takenUntil(over)));
}
