import { BookingError } from "@/lib/booking/bookings";
import { answerNow } from "@/lib/booking/now";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { getUser } from "@/lib/session";

/**
 * The host answers an instant request from their live page: `{ answer: "accept" | "decline" | "block" }`.
 * "block" declines and blocks the person in one go: they cannot ask this host for anything again.
 * Accepting books the call (nothing is held then: a call now is free, or paid for after the call); the
 * answer carries the call's ID so the page can take the host there.
 *
 * The step itself is `answerNow` (src/lib/booking/now.ts), which the phone app's address uses too.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/bookings/[id]/answer">) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: NOW_WORDS.notFound }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { answer?: string };
  const now = new Date();
  try {
    if (body.answer !== "accept" && body.answer !== "decline" && body.answer !== "block") return Response.json({ error: "Say accept, decline or block." }, { status: 400 });
    // Booked requests are answered on the Requests page; this endpoint is the live page's, for instant ones.
    const done = await answerNow({ hostId: user.id, bookingId: id, answer: body.answer, now });
    if (done.kind === "not_found") return Response.json({ error: NOW_WORDS.notFound }, { status: 404 });
    if (done.kind === "block_failed") return Response.json({ error: NOW_WORDS.blockFailed, retryBlock: true }, { status: 500 });
    if (done.kind === "accepted") return Response.json({ ok: true, callId: done.callId });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: error.message }, { status: 409 });
    console.error("[now] could not answer an instant request", error);
    return Response.json({ error: NOW_WORDS.wrong }, { status: 500 });
  }
}
