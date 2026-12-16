/**
 * Where a call stands, from our own record (no call to Stripe): its end (which moves when time is
 * added), whether it was cancelled or stopped, and a request for more time. One reading for the
 * website's address (/api/calls/[id]/live) and the phone app's.
 */
import "server-only";
import type { Call } from "@/db/schema";
import { addTimeChoices, extensionView } from "@/lib/extend/extend";
import { payAfterLive, type PayAfterLive } from "@/lib/booking/pay-after";
import { askWindow, WATCH_SECONDS } from "@/lib/extend/rules";
import { callForParticipant } from "@/lib/payments/access";

export type CallLive = {
  paymentStatus: string | null;
  cancelled: boolean;
  safetyEnded: boolean;
  /** The booked start: it changes when the call is moved to another time (plans/131, part 2), and a page left open then loads again. */
  startsAt: string;
  endsAt: string;
  serverNow: string;
  extension: Awaited<ReturnType<typeof extensionView>>["open"];
  lastExtension: Awaited<ReturnType<typeof extensionView>>["last"];
  addTime: Awaited<ReturnType<typeof addTimeChoices>> | null;
  /**
   * For a call now that is paid for after the call (plans/85-call-now-pay-after.md): why it ends where it ends, and
   * the booked thing it will run into. Null for every other call, and once such a call is over or stopped.
   */
  payAfter: PayAfterLive | null;
};

/** Null for anyone who is not one of the call's two people, whether or not the call exists. */
export async function liveFor(userId: string, callId: string): Promise<CallLive | null> {
  return (await liveAndCallFor(userId, callId))?.live ?? null;
}

/**
 * The same reading, together with the call and which of its two people is asking: for the phone
 * app's address, which writes the sentences about more time on the server
 * (src/lib/app-door/more-time.ts) and needs to know for whom.
 */
export async function liveAndCallFor(userId: string, callId: string): Promise<{ live: CallLive; call: Call; role: "host" | "customer" } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(callId)) return null;
  const access = await callForParticipant(callId, userId);
  if (!access) return null;
  const { call, payment, role } = access;

  const now = new Date();
  // Requests for more time only exist near the end of a call, so they are only looked up then.
  const running = !call.cancelledAt && !call.safetyEndedAt && now >= call.startsAt;
  // (Never for a call that is paid for afterwards: it goes on by itself, and nobody asks for more time in it.)
  const nearEnd = running && !call.payAfter && call.endsAt.getTime() - now.getTime() <= (WATCH_SECONDS + 30) * 1000;
  const requests = nearEnd ? await extensionView(call.id) : { open: null, last: null };
  // The customer's choices are only sent while this server's clock says asking is open, so the
  // buttons never show on a screen whose own clock runs a little ahead or behind.
  const addTime = nearEnd && role === "customer" && askWindow({ now, endsAt: call.endsAt }) === "open" ? await addTimeChoices(call) : null;

  const live: CallLive = {
    paymentStatus: payment?.status ?? null,
    cancelled: call.cancelledAt !== null,
    safetyEnded: call.safetyEndedAt !== null,
    startsAt: call.startsAt.toISOString(),
    endsAt: call.endsAt.toISOString(),
    serverNow: new Date().toISOString(),
    extension: requests.open,
    lastExtension: requests.last,
    addTime,
    payAfter: call.payAfter && !call.cancelledAt && !call.safetyEndedAt && now < call.endsAt ? await payAfterLive(call, now) : null,
  };
  return { live, call, role };
}
