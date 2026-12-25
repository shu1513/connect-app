import { BookingError } from "@/lib/booking/bookings";
import { answerNow } from "@/lib/booking/now";
import { viewerLanguage } from "@/lib/language";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The host answers an instant request from their live page: `{ answer: "accept" | "decline" | "block" }`.
 * "block" declines and blocks the person in one go: they cannot ask this host for anything again.
 * Accepting books the call (nothing is held then: a call now is free, or paid for after the call); the
 * answer carries the call's ID so the page can take the host there.
 *
 * The step itself is `answerNow` (src/lib/booking/now.ts), which the phone app's address uses too.
 *
 * What it refuses with is said in the reader's language (plans/171, part 3, piece 3q). "Please sign in." is the
 * sentence the phone apps' door says for the same thing; "Request not found." is the one asking for a call is
 * refused with; "Something went wrong. Nothing was changed. Please try again." is a request's own; what "Accept"
 * and "Decline" are refused with knows its sentence (the area "host-request-refusals", piece 3k). "The call was
 * declined, but the block did not go through." is the area "block" (part 4, piece 4g).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/bookings/[id]/answer">) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  const notFound = words(language, "booking-refusals").requestNotFound;
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: notFound }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { answer?: string };
  const now = new Date();
  try {
    // (For whoever writes a page: the box only ever sends one of the three, so no person reads this.)
    if (body.answer !== "accept" && body.answer !== "decline" && body.answer !== "block") return Response.json({ error: "Say accept, decline or block." }, { status: 400 });
    // Booked requests are answered on the Requests page; this endpoint is the live page's, for instant ones.
    const done = await answerNow({ hostId: user.id, bookingId: id, answer: body.answer, now });
    if (done.kind === "not_found") return Response.json({ error: notFound }, { status: 404 });
    if (done.kind === "block_failed") return Response.json({ error: words(language, "block").now.failed, retryBlock: true }, { status: 500 });
    if (done.kind === "accepted") return Response.json({ ok: true, callId: done.callId });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof BookingError) return Response.json({ error: refusalSaid(error, language) }, { status: 409 });
    console.error("[now] could not answer an instant request", error);
    return Response.json({ error: words(language, "request-refusals").wentWrong }, { status: 500 });
  }
}
