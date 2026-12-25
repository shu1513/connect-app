import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { memberBookFor } from "@/lib/app-door/membership";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppMemberBooked } from "@/lib/app-door/types";
import { BookingError } from "@/lib/booking/bookings";
import { bookAsMember, memberBookingView } from "@/lib/membership/book";
import { hostToBookAsMember } from "@/lib/membership/member-steps";
import { memberBookSaidIn } from "@/lib/membership/book-said";

/**
 * "It cannot be told just now what became of this booking": said as the server not being reached, never as a
 * refusal. The app keeps what was sent exactly as it was, and sends the same again; the key makes that the same
 * one booking.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/**
 * Booking as a member, from the phone app (plans/45-phone-apps/13-memberships.md, decisions 1, 6
 * and 9), on the very function the website's page uses (`bookAsMember`):
 *
 *   GET  /api/app/hosts/[handle]/member-book?start=…&length=30   what the member reads before booking
 *   POST /api/app/hosts/[handle]/member-book                      book it
 *        { start, length, requestKey, wordsVersion, seen: { price, freeCancel, month } }
 *
 * For someone who may act. The one rule is asked first (src/lib/app-door/rules.ts, mayInApp): a
 * booking from time that is already paid, where the apps may use memberships; and a booking that
 * would take the money of a month that is only held so far, only where the apps may take a
 * monthly payment. The booking sends the version of the words the summary showed; one that comes
 * without the version in force is refused by the booking itself ("the words changed"), and the
 * app reads the summary again.
 *
 * Every sentence is said in the asker's language (plans/171, part 4, piece 4c): the summary, what the press
 * answers with, and a refusal of the booking itself.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/member-book">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const position = switchesForApps(asked.switches).memberships;
  if (!mayInApp(position, "book_paid")) return refuse("switched_off", undefined, undefined, asked.language);
  const me = asked.person!;
  const { handle } = await ctx.params;
  const host = await hostToBookAsMember(me.id, handle);
  if (!host) return refuse("not_found", undefined, undefined, asked.language);
  const query = new URL(request.url).searchParams;
  return answer(await memberBookFor(me, host, { start: query.get("start"), length: query.get("length") }, mayInApp(position, "book_held"), new Date(), asked.language));
}

export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/member-book">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const position = switchesForApps(asked.switches).memberships;
  const { language } = asked;
  if (!mayInApp(position, "book_paid")) return refuse("switched_off", undefined, undefined, language);
  const me = asked.person!;
  const { handle } = await ctx.params;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { start?: unknown; length?: unknown; requestKey?: unknown; wordsVersion?: unknown; seen?: unknown };
  const seen = (given.seen !== null && typeof given.seen === "object" ? given.seen : {}) as { price?: unknown; freeCancel?: unknown; month?: unknown };
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (typeof given.start !== "string" || !whole(given.length) || typeof given.requestKey !== "string" || !whole(seen.price) || !whole(seen.freeCancel)) return refuse("not_valid", undefined, undefined, language);
  if (given.wordsVersion !== undefined && typeof given.wordsVersion !== "string") return refuse("not_valid", undefined, undefined, language);

  const host = await hostToBookAsMember(me.id, handle);
  if (!host) return refuse("not_found", undefined, undefined, language);
  const now = new Date();
  // Would this booking take the money of a month that is only held so far? Then it is a monthly payment, and
  // only for the position in which the apps may take one. (The month a booking is made from is the member's
  // current one; a month never goes back from "taken" to "held".)
  if (!mayInApp(position, "book_held")) {
    let view: Awaited<ReturnType<typeof memberBookingView>>;
    try {
      view = await memberBookingView(me.id, host.userId, now);
    } catch (error) {
      console.error(`[membership] could not look at a member's month for the app (${error instanceof Error ? error.message : "unknown error"})`);
      return notKnown();
    }
    if (view?.month.status === "held") return refuse("switched_off", undefined, undefined, language);
  }
  try {
    const result = await bookAsMember({
      customer: me,
      hostId: host.userId,
      startsAt: new Date(given.start),
      lengthMinutes: given.length,
      requestKey: given.requestKey,
      // The version of the words the summary showed. Left out, or another one than is in force: refused, nothing written.
      seen: { pricePer15Cents: seen.price, freeCancelMinutes: seen.freeCancel, wordsVersion: typeof given.wordsVersion === "string" ? given.wordsVersion : undefined, monthId: typeof seen.month === "string" ? seen.month : undefined },
      now,
    });
    // What the press answered with is English as the booking keeps it: looked up, and said to the asker.
    const member = memberBookSaidIn(language);
    const body: AppMemberBooked = { id: result.booking.id, outcome: result.outcome, notice: result.outcome === "booked" ? member.booked : result.message ? member.reason(result.message) : null };
    return answer(body);
  } catch (error) {
    // One of the booking's own refusals says why nothing was booked. After anything else it cannot be told.
    if (error instanceof BookingError) return refuseWith("not_valid", error, language);
    console.error(`[membership] a member's booking failed for the app (${error instanceof Error ? error.message : "unknown error"})`);
    return notKnown();
  }
}
