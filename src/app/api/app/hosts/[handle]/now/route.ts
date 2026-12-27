import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { nowSummaryFor } from "@/lib/app-door/now";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppBookSent } from "@/lib/app-door/types";
import { askNow, BookingError, requestWithKey, requestWithKeySettled } from "@/lib/booking/bookings";
import { isUuid } from "@/lib/booking/rules";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { publicProfile } from "@/lib/profiles/profiles";

/**
 * Asking a host who is available now for a call right away, from the phone app
 * (plans/45-phone-apps/11-available-now.md, decision 7), on the very functions the website's page uses:
 *
 *   GET  /api/app/hosts/[handle]/now?length=30   what the customer reads before sending
 *   POST /api/app/hosts/[handle]/now             send the request
 *        { length, requestKey, cardTerms?, cardTermsVersion?, savedCardId?, seen: { price, currency? } }
 *
 * An instant request is a request with other clocks: the summary has the shape of the one for a booked
 * call, the request that is made is opened on the same screen, and its card is entered in the same
 * step. For someone who may act (not a paused person). Who asks comes from the sign-in. Sending holds
 * every rule again, whatever the summary said. Nothing is held or charged by either address. Both are
 * refused while "available now" is switched off for the apps.
 *
 * The summary's sentences, the door's own refusals and what a call now refuses with are said in the language the
 * app asked in (plans/171, piece 2j). One of booking's refusals that is not moved yet (piece 2h) is sent as it
 * comes, in English.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/now">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off", undefined, undefined, asked.language);
  const { handle } = await ctx.params;
  const summary = await nowSummaryFor(asked.person!, handle, new URL(request.url).searchParams.get("length"), new Date(), asked.language);
  return summary ? answer(summary) : refuse("not_found", undefined, undefined, asked.language);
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
  if (!switchesForApps(asked.switches).availableNow) return refuse("switched_off", undefined, undefined, asked.language);
  const me = asked.person!;
  const { handle } = await ctx.params;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { length?: unknown; requestKey?: unknown; cardTerms?: unknown; cardTermsVersion?: unknown; savedCardId?: unknown; seen?: unknown };
  const seen = (given.seen !== null && typeof given.seen === "object" ? given.seen : {}) as { price?: unknown; currency?: unknown };
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (given.length !== undefined && !whole(given.length)) return refuse("not_valid", undefined, undefined, asked.language);
  if (typeof given.requestKey !== "string" || !whole(seen.price)) return refuse("not_valid", undefined, undefined, asked.language);
  // (The money the summary showed: a string, or left out by an app from before plans/182, part 5.)
  if (seen.currency !== undefined && typeof seen.currency !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.cardTerms !== undefined && typeof given.cardTerms !== "boolean") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.cardTermsVersion !== undefined && given.cardTermsVersion !== null && typeof given.cardTermsVersion !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  // A tick always says which words it was given for: a tick without them is no tick.
  if (given.cardTerms === true && typeof given.cardTermsVersion !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  // The saved card the box showed as chosen (plans/151, part 5b); nothing, for a card typed now.
  if (given.savedCardId !== undefined && given.savedCardId !== null && !(typeof given.savedCardId === "string" && isUuid(given.savedCardId))) return refuse("not_valid", undefined, undefined, asked.language);
  const savedCardId = typeof given.savedCardId === "string" ? given.savedCardId : null;
  const requestKey = given.requestKey;
  /** A request begun with a saved card that still waits for the bank: the answer carries what the app needs to show the bank's step. */
  // (Without a secret there is nothing for the customer to do at a bank: the two were blocked or paused meanwhile, and the request's own screen says what it can.)
  const sentOrApprove = (booking: { id: string; stage: string; stripePaymentMethodId: string | null }, clientSecret: string | null) =>
    answer<AppBookSent>(booking.stage === "card" && booking.stripePaymentMethodId && clientSecret ? { id: booking.id, approve: { clientSecret, publishableKey: stripePublishableKey() } } : { id: booking.id });

  let again: Awaited<ReturnType<typeof requestWithKey>>;
  try {
    again = await requestWithKey(me.id, requestKey);
  } catch (lookup) {
    console.error("[now] could not look for a request with its key", lookup);
    return notKnown();
  }
  // (A request begun with a saved card that still waits for its bank is gone on with below: the same sending again
  // finds the same check, and the bank's step with it.)
  const waitsForBank = again !== null && again.source === "now" && again.stage === "card" && again.stripePaymentMethodId !== null;
  if (again && !waitsForBank) return answer<AppBookSent>({ id: again.id });
  // No length is sent for a call that is paid for afterwards (plans/85): `askNow` says whether one was needed.
  // A sending that saw a free call has a length, though: one without it is refused here, after the look above (a
  // request already made is still answered as it was made) and before anything is done with the key, so that the
  // same key can still be sent again with the length.
  if (given.length === undefined && seen.price === 0) return refuse("not_valid", undefined, undefined, asked.language);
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
  if (!profile) return (await settled(true)) ?? refuse("not_found", undefined, undefined, asked.language);
  try {
    const { booking, clientSecret } = await askNow({
      customer: me,
      hostId: profile.userId,
      lengthMinutes: whole(given.length) ? given.length : undefined,
      requestKey,
      // Only the box itself, ticked: nothing else counts as a yes.
      agreedToCardTerms: given.cardTerms === true,
      seen: { pricePer15Cents: seen.price, cardTermsVersion: typeof given.cardTermsVersion === "string" ? given.cardTermsVersion : null, ...(seen.currency !== undefined ? { currency: seen.currency } : {}) },
      savedCardId,
      fromApp: true,
      now: new Date(),
    });
    return sentOrApprove(booking, clientSecret);
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[now] request for a call now from the app failed", error);
    // A paid request is written down first, and its card step is made at Stripe after: if only the second failed,
    // the request exists, and is answered as made. After one of the booking's own refusals "no request was made"
    // is certain, and the key is used up in the same look; after anything else nothing is certain.
    // A saved card whose check at Stripe did not come through (a timeout, say): the request is written down and
    // still waits for it. Not known: the same sending again asks Stripe again.
    if (!(error instanceof BookingError) && savedCardId) {
      const waits = await requestWithKey(me.id, requestKey).catch(() => null);
      if (waits && waits.source === "now" && waits.stage === "card" && waits.stripePaymentMethodId !== null) return notKnown();
    }
    // A saved card the bank refused outright (`savedCardStepFor`): the request that was begun has ended with that
    // reason, and nothing went to the host. That is a "no" to read in the box, where the next press is a new try
    // (plans/151, part 5), and not a request made: the app is not sent to the ended request's screen.
    if (error instanceof BookingError && savedCardId) {
      const begun = await requestWithKey(me.id, requestKey).catch(() => null);
      if (begun && begun.source === "now" && begun.endedAt !== null) return refuseWith("not_valid", error, asked.language);
    }
    const made = await settled(error instanceof BookingError);
    if (made) return made;
    if (!(error instanceof BookingError)) return notKnown();
    return refuseWith("not_valid", error, asked.language);
  }
}
