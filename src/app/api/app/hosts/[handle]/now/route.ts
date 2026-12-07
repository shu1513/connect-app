import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { nowSummaryFor } from "@/lib/app-door/now";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppBookSent } from "@/lib/app-door/types";
import { askNow, BookingError, requestWithKey, requestWithKeySettled } from "@/lib/booking/bookings";
import { publicProfile } from "@/lib/profiles/profiles";

/**
 * Asking a host who is available now for a call right away, from the phone app
 * (plans/45-phone-apps/11-available-now.md, decision 7), on the very functions the website's page uses:
 *
 *   GET  /api/app/hosts/[handle]/now?length=30   what the customer reads before sending
 *   POST /api/app/hosts/[handle]/now             send the request
 *        { length, requestKey, cardTerms?, cardTermsVersion?, seen: { price } }
 *
 * An instant request is a request with other clocks: the summary has the shape of the one for a booked
 * call, the request that is made is opened on the same screen, and its card is entered in the same
 * step. For someone who may act (not a paused person). Who asks comes from the sign-in. Sending holds
 * every rule again, whatever the summary said. Nothing is held or charged by either address. Both are
 * refused while "available now" is switched off for the apps.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/now">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off");
  const { handle } = await ctx.params;
  const summary = await nowSummaryFor(asked.person!, handle, new URL(request.url).searchParams.get("length"), new Date());
  return summary ? answer(summary) : refuse("not_found");
}

/** "It cannot be told just now what became of this request": said as the server not being reached, as for a booked request. */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/**
 * One sending, by the steps of a booked request's sending (../book/route.ts): a request already made with this
 * key is answered as it was made; before "no request was made" is said, the request is looked for once every
 * sending with the key is through; and a "no" for good uses the key up, so a sending that was held up on its
 * way makes nothing afterwards.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/now">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off");
  const me = asked.person!;
  const { handle } = await ctx.params;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { length?: unknown; requestKey?: unknown; cardTerms?: unknown; cardTermsVersion?: unknown; seen?: unknown };
  const seen = (given.seen !== null && typeof given.seen === "object" ? given.seen : {}) as { price?: unknown };
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (given.length !== undefined && !whole(given.length)) return refuse("not_valid");
  if (typeof given.requestKey !== "string" || !whole(seen.price)) return refuse("not_valid");
  if (given.cardTerms !== undefined && typeof given.cardTerms !== "boolean") return refuse("not_valid");
  if (given.cardTermsVersion !== undefined && given.cardTermsVersion !== null && typeof given.cardTermsVersion !== "string") return refuse("not_valid");
  // A tick always says which words it was given for: a tick without them is no tick.
  if (given.cardTerms === true && typeof given.cardTermsVersion !== "string") return refuse("not_valid");
  const requestKey = given.requestKey;

  let again: Awaited<ReturnType<typeof requestWithKey>>;
  try {
    again = await requestWithKey(me.id, requestKey);
  } catch (lookup) {
    console.error("[now] could not look for a request with its key", lookup);
    return notKnown();
  }
  if (again) return answer<AppBookSent>({ id: again.id });
  // No length is sent for a call that is paid for afterwards (plans/85): `askNow` says whether one was needed.
  // A sending that saw a free call has a length, though: one without it is refused here, after the look above (a
  // request already made is still answered as it was made) and before anything is done with the key, so that the
  // same key can still be sent again with the length.
  if (given.length === undefined && seen.price === 0) return refuse("not_valid");
  /** Looks for the request once every sending with this key is through. `spend`: "no request was made" is about to be said for good. */
  const settled = async (spend: boolean) => {
    try {
      const made = await requestWithKeySettled(me.id, requestKey, { spend });
      return made ? answer<AppBookSent>({ id: made.id }) : null;
    } catch (lookup) {
      console.error("[now] could not look for a request after a failed sending", lookup);
      return notKnown();
    }
  };
  const profile = await publicProfile(handle);
  if (!profile) return (await settled(true)) ?? refuse("not_found");
  try {
    const { booking } = await askNow({
      customer: me,
      hostId: profile.userId,
      lengthMinutes: whole(given.length) ? given.length : undefined,
      requestKey,
      // Only the box itself, ticked: nothing else counts as a yes.
      agreedToCardTerms: given.cardTerms === true,
      seen: { pricePer15Cents: seen.price, cardTermsVersion: typeof given.cardTermsVersion === "string" ? given.cardTermsVersion : null },
      fromApp: true,
      now: new Date(),
    });
    return answer<AppBookSent>({ id: booking.id });
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[now] request for a call now from the app failed", error);
    // A paid request is written down first, and its card step is made at Stripe after: if only the second failed,
    // the request exists, and is answered as made. After one of the booking's own refusals "no request was made"
    // is certain, and the key is used up in the same look; after anything else nothing is certain.
    const made = await settled(error instanceof BookingError);
    if (made) return made;
    if (!(error instanceof BookingError)) return notKnown();
    return refuse("not_valid", error.message);
  }
}
