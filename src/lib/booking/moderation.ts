/**
 * What suspending a host does to their bookings: their waiting requests end
 * and their calls that have not started are cancelled for free. (Closing an
 * account does the same and more; see profiles/closing.ts.)
 */
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { cancelCall } from "@/lib/payments/cancel";
import { endWaitingRequestsOf } from "./bookings";
import { ownPaymentOn } from "@/lib/payments/own";

/**
 * Returns how many calls could not be cancelled, so the founder can be told.
 *
 * `madeBefore` is for a host who was paused for missed calls (plans/99-host-misses-calls.md): she can lift that
 * pause herself, so a second run of this after she did must never end what was booked since. Only requests and
 * calls made before that moment are ended then.
 */
export async function endBookingsOfSuspendedHost(hostId: string, now: Date, madeBefore?: Date): Promise<number> {
  await endWaitingRequestsOf(hostId, { asHost: true, asCustomer: false }, now, madeBefore);
  const upcoming = await db
    .select({ call: schema.calls, payment: schema.payments })
    .from(schema.calls)
    .leftJoin(schema.payments, ownPaymentOn(schema.calls.id))
    // (Not a call that was ended with the call's button, "End call now": it is over and cannot be cancelled; its money follows that button's own rule.)
    .where(and(eq(schema.calls.hostId, hostId), isNull(schema.calls.cancelledAt), isNull(schema.calls.safetyEndedAt), gt(schema.calls.startsAt, now), madeBefore ? lt(schema.calls.createdAt, madeBefore) : undefined));
  let failed = 0;
  for (const { call, payment } of upcoming) {
    try {
      await cancelCall({ call, payment, by: "admin", now });
    } catch (error) {
      failed++;
      console.error(`[bookings] could not cancel call ${call.id} of suspended host ${hostId}`, error);
    }
  }
  return failed;
}
