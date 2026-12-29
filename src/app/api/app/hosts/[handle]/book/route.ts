import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { bookSummaryFor, hostToAsk } from "@/lib/app-door/booking";
import { roughFigureFor } from "@/lib/rates/reader";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppBookSent, AppSwitches } from "@/lib/app-door/types";
import { askForCall, BookingError, requestWithKey, requestWithKeySettled } from "@/lib/booking/bookings";
import type { Language } from "@/lib/home/languages";

/**
 * Asking a host for a call at a time, from the phone app
 * (plans/45-phone-apps/06-asking-for-a-call.md), on the very functions the website's page uses:
 *
 *   GET  /api/app/hosts/[handle]/book?start=…&length=30   what the customer reads before sending
 *   GET  /api/app/hosts/[handle]/book?kept=<id>           the same, for a time the host keeps for this person
 *        (plans/45-phone-apps/15b-a-time-kept-for-one-person.md): the id decides the time and the length,
 *        and goes back with the request as `kept`; everything else goes back as for any request
 *   POST /api/app/hosts/[handle]/book                      send the request
 *        { start, length, note?, requestKey, cardTerms?, cardTermsVersion?, savedCardId?, seen: { price, freeCancel, currency? } }
 *        With `savedCardId` (one of the person's saved cards, plans/121-saved-cards.md) a paid request is sent
 *        in this one step; without it, it stands at its card step until a card is typed.
 *   GET  …/book?start=…&part=1 and POST with `part: { memberMinutes, cardCents }`: her shortest call with the
 *        member's time left and the rest by card (plans/169). The two numbers are what the member was shown; the
 *        request is refused when they no longer hold.
 *
 * For someone who may act (not a paused person). Who asks comes from the sign-in, never from what
 * is sent. Sending holds every rule again, whatever the summary said: the time, the limits, a
 * block, the identity check, the price and cancelling rule the person was shown, and, for a paid
 * call, that the box about the card was ticked. Nothing is held or charged by either address.
 *
 * The summary's sentences, and the door's own refusals, are said in the language the app asked in (plans/171,
 * piece 2g). So is what booking itself refuses with: each refusal knows its sentence (piece 2h).
 */
export async function GET(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/book">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const { handle } = await ctx.params;
  const query = new URL(request.url).searchParams;
  // With member time (plans/169): only where the apps may book from a paid month, the one rule the address for a
  // member's own booking asks too (rules.ts, mayInApp).
  if (query.get("part") !== null && !mayInApp(switchesForApps(asked.switches).memberships, "book_paid")) return refuse("switched_off", undefined, undefined, asked.language);
  const summary = await bookSummaryFor(asked.person!, handle, { start: query.get("start"), length: query.get("length"), kept: query.get("kept"), proposal: query.get("proposal"), part: query.get("part") }, new Date(), asked.language, await roughFigureFor({ timeZone: asked.person!.timeZone ?? null, headers: request.headers }, new Date(), asked.switches.ownCurrency !== "off"), switchesForApps(asked.switches).memberships);
  return summary ? answer(summary) : refuse("not_found", undefined, undefined, asked.language);
}

/**
 * "It cannot be told just now what became of this request": said as the server not being reached (no
 * answer of the door's at all), not as a refusal. The app then keeps what was sent exactly as it was, and
 * sends the same again; the key makes that the same one request.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request, ctx: RouteContext<"/api/app/hosts/[handle]/book">) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { handle } = await ctx.params;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { start?: unknown; length?: unknown; note?: unknown; requestKey?: unknown; cardTerms?: unknown; cardTermsVersion?: unknown; seen?: unknown; kept?: unknown; proposal?: unknown; savedCardId?: unknown; part?: unknown };
  const seen = (given.seen !== null && typeof given.seen === "object" ? given.seen : {}) as { price?: unknown; freeCancel?: unknown; currency?: unknown };
  const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (typeof given.start !== "string" || !whole(given.length) || typeof given.requestKey !== "string" || !whole(seen.price) || !whole(seen.freeCancel)) return refuse("not_valid", undefined, undefined, asked.language);
  // (The money the summary showed: a string, or left out by an app from before plans/182, part 5. Anything else is no request.)
  if (seen.currency !== undefined && typeof seen.currency !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.note !== undefined && typeof given.note !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.kept !== undefined && given.kept !== null && typeof given.kept !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.proposal !== undefined && given.proposal !== null && typeof given.proposal !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.cardTerms !== undefined && typeof given.cardTerms !== "boolean") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.cardTermsVersion !== undefined && given.cardTermsVersion !== null && typeof given.cardTermsVersion !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  if (given.savedCardId !== undefined && given.savedCardId !== null && typeof given.savedCardId !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  const part = (given.part !== null && typeof given.part === "object" ? given.part : null) as { memberMinutes?: unknown; cardCents?: unknown } | null;
  if (given.part !== undefined && given.part !== null && !(part && whole(part.memberMinutes) && whole(part.cardCents))) return refuse("not_valid", undefined, undefined, asked.language);
  // A tick always says which words it was given for: a tick without them is no tick.
  if (given.cardTerms === true && typeof given.cardTermsVersion !== "string") return refuse("not_valid", undefined, undefined, asked.language);

  const memberships = switchesForApps(asked.switches).memberships;
  const partOff = part !== null && !mayInApp(memberships, "book_paid");
  return send(me, handle, asked.language, { memberships, partOff, savedCardId: typeof given.savedCardId === "string" ? given.savedCardId : null, kept: typeof given.kept === "string" ? given.kept : null, proposal: typeof given.proposal === "string" ? given.proposal : null, start: given.start, length: given.length, note: typeof given.note === "string" ? given.note : "", requestKey: given.requestKey, cardTerms: given.cardTerms === true, cardTermsVersion: typeof given.cardTermsVersion === "string" ? given.cardTermsVersion : null, seen: { price: seen.price, freeCancel: seen.freeCancel, ...(seen.currency !== undefined ? { currency: seen.currency } : {}) }, part: part && whole(part.memberMinutes) && whole(part.cardCents) ? { memberMinutes: part.memberMinutes, cardCents: part.cardCents } : null });
}

/**
 * One sending. Two sendings with the same key never decide side by side: the step that makes a request takes
 * the key's place in the queue before it looks at anything (`askForCall`), and before a refusal is answered
 * here the request is looked for once every such step is through (`requestWithKeySettled`). So a sending that
 * is tried again is never told "nothing was sent" while the first is still being written down.
 *
 * And a "no" for good uses the key up, written down in that same place in the queue: a sending with the same key
 * that was held up on its way and only arrives afterwards makes nothing. What the app was told stays true. The
 * app takes a new key for whatever the person sends next.
 */
async function send(
  me: { id: string; name: string; email: string },
  handle: string,
  /** The asker's language, for the door's own refusals and for booking's. */
  language: Language,
  given: { /** The apps' own switch for memberships: with it off a page hidden from the public opens for nobody. */ memberships: AppSwitches["memberships"]; savedCardId: string | null; kept: string | null; /** A proposal of other times the start was chosen out of (plans/131). */ proposal?: string | null; start: string; length: number; note: string; requestKey: string; cardTerms: boolean; cardTermsVersion: string | null; seen: { price: number; freeCancel: number; currency?: string }; /** `part` was sent where the apps may not book with member time. */ partOff?: boolean; /** With member time and the rest by card (plans/169): what the member was shown. */ part?: { memberMinutes: number; cardCents: number } | null },
): Promise<Response> {
  // A request this person already made with this key is answered as it was made, before anything is looked at as it
  // stands now: the answer to the first sending may have been lost on the way, and since then the host may have
  // changed her price, or hidden her page. The app then opens that request, which shows its own terms.
  let again: Awaited<ReturnType<typeof requestWithKey>>;
  try {
    again = await requestWithKey(me.id, given.requestKey);
  } catch (lookup) {
    console.error("[bookings] could not look for a request with its key", lookup);
    return notKnown();
  }
  if (again) return answer<AppBookSent>({ id: again.id });
  // Member time where the apps may not book with it: refused, after a request already made with this key was answered as made.
  if (given.partOff) return refuse("switched_off", undefined, undefined, language);
  // Her page as this person may open it in the app: open to everyone, or hidden and he is her member or invited.
  const profile = await hostToAsk(me, handle, given.memberships);
  if (!profile) {
    // Her page is not there now. It may have been a moment ago, when an earlier sending with this key was let in:
    // that one is waited for before "not found" is said.
    const settled = await requestWithKeySettled(me.id, given.requestKey, { spend: true }).catch((lookup) => {
      console.error("[bookings] could not look for a request with its key", lookup);
      return "unknown" as const;
    });
    return settled === "unknown" ? notKnown() : settled ? answer<AppBookSent>({ id: settled.id }) : refuse("not_found", undefined, undefined, language);
  }
  try {
    const { booking } = await askForCall({
      customer: me,
      hostId: profile.userId,
      startsAt: new Date(given.start),
      lengthMinutes: given.length,
      // A time the host keeps for this person: the kept time itself then says when it is and how long.
      ...(given.kept !== null ? { keptTimeId: given.kept } : {}),
      // Her shortest call with the member's time left and the rest by card (plans/169), as the website's box sends it.
      ...(given.kept === null && typeof given.proposal !== "string" && given.part ? { withMemberTime: given.part } : {}),
      // A start chosen out of a proposal: it is made a kept time inside the step, and the call is booked at once.
      ...(given.kept === null && typeof given.proposal === "string" ? { proposalId: given.proposal } : {}),
      note: given.note,
      requestKey: given.requestKey,
      // Only the box itself, ticked: nothing else counts as a yes.
      agreedToCardTerms: given.cardTerms,
      // (`currency`: the money the summary showed, handed back by an app since plans/182, part 5; an older app sends none and is not asked.)
      seen: { pricePer15Cents: given.seen.price, freeCancelMinutes: given.seen.freeCancel, cardTermsVersion: given.cardTermsVersion, ...(given.seen.currency !== undefined ? { currency: given.seen.currency } : {}) },
      // One of the person's saved cards (plans/121-saved-cards.md): the request is then sent in this one step.
      ...(given.savedCardId !== null ? { savedCardId: given.savedCardId } : {}),
      fromApp: true,
      now: new Date(),
    });
    return answer<AppBookSent>({ id: booking.id });
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[bookings] request from the app failed", error);
    // A paid request is written down first, and its card step is made at Stripe after. If only the second failed
    // (whatever the kind of failure), the request exists: it is answered as made (its own screen makes the card step
    // when it is asked for), never as "nothing was sent".
    let made: Awaited<ReturnType<typeof requestWithKeySettled>>;
    try {
      // After one of the booking's own refusals the answer will be "no request was made", for good: the key is used
      // up in the same look. After anything else nothing is certain, and the key stays good for the next try.
      made = await requestWithKeySettled(me.id, given.requestKey, { spend: error instanceof BookingError });
    } catch (lookup) {
      console.error("[bookings] could not look for a request after a failed sending", lookup);
      return notKnown();
    }
    if (made) return answer<AppBookSent>({ id: made.id });
    // No request with this key was made. After one of the booking's own refusals that is certain, and the sentence
    // says why. After anything else (the database, Stripe, the unforeseen) the answer is "it cannot be told".
    if (!(error instanceof BookingError)) return notKnown();
    // Booking's own sentence, in the asker's language.
    return refuseWith("not_valid", error, language);
  }
}
