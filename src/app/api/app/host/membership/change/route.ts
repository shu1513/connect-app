import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { hostMembershipFor, isHost, offerChangeFor } from "@/lib/app-door/host-membership";
import { mayInApp } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import { saveMembership } from "@/lib/membership/host-steps";
import type { Language } from "@/lib/home/languages";
import { HOST_MEMBERSHIP_REFUSALS } from "@/lib/membership/host-sentences";
import { membershipRefusedFor } from "@/lib/membership/refused";
import { MembershipError } from "@/lib/membership/rules";

/**
 * "It cannot be told just now what became of this step": said as the server not being reached (no answer of the
 * door's at all), never as a refusal and never as done. The app then says so, and reads again.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/** One of the door's own refusals, in the asker's language. */
const no = (code: "not_found" | "switched_off", language: Language): Response => refuse(code, undefined, undefined, language);
/** "This change could not be read…": a refusal of this address's own, said from the sentence itself. */
const notRead = (language: Language): Response => refuseWith("not_valid", new MembershipError(HOST_MEMBERSHIP_REFUSALS.lookAtChangeAgain), language);

/**
 * A change to a host's own membership, from the phone app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): the website's page "what this change does",
 * and its button "Save this change", on the very functions the website calls
 * (src/lib/membership/host-page.ts, host-steps.ts).
 *
 *   GET  …/change?on=1&price=7.50&minutes=120   what the change would do. It only reads, and saves nothing
 *   POST …/change  { on, priceCents, minutes, mark }   "Save this change": the four values the reading gave,
 *                                                       handed back as they came
 *
 * Both are for an account that is not paused, and only where the apps may set what members buy
 * ("host_sell": the position "on"). The one rule is asked first, before anything is read or done.
 * Someone with no host profile is "not found".
 *
 * The reading takes the price as the host typed it; the server turns it into cents, by the
 * website's own function, and says what it took it as. Saving takes only what the reading gave:
 * a real true or false for the switch, whole numbers, and the mark. If anything about the
 * membership or the members changed since the reading, nothing is saved, and the refusal is the
 * money function's own sentence.
 *
 * Everything is answered in the asker's language (plans/171, part 4, piece 4d): what the change would do, what
 * saving answers, and a refusal, said from the sentence it carries with a length of time in it written the asker's
 * way (`membershipRefusedFor`).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  // THE rule, before anything is read.
  const { language } = asked;
  if (!mayInApp(switchesForApps(asked.switches).memberships, "host_sell")) return no("switched_off", language);
  // Someone who is no host has no such page, whatever they sent with the question.
  if (!(await isHost(asked.person!.id))) return no("not_found", language);
  const query = new URL(request.url).searchParams;
  // The tick is said outright, on or off: a reading that names neither is not read as "switch it off".
  const on = query.get("on");
  if (on !== "1" && on !== "0") return notRead(language);
  const page = await offerChangeFor(asked.person!.id, { on: on === "1", price: query.get("price"), minutes: query.get("minutes") }, language);
  return page ? answer(page) : no("not_found", language);
}

export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { language } = asked;
  const position = switchesForApps(asked.switches).memberships;
  // THE rule, before anything is read or done.
  if (!mayInApp(position, "host_sell")) return no("switched_off", language);
  if (!(await isHost(me.id))) return no("not_found", language);

  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const { on, priceCents, minutes, mark } = sent;
  // Exactly what the reading gave, in its own kinds: nothing is guessed from a value that is missing or of another kind.
  if (typeof on !== "boolean" || typeof priceCents !== "number" || !Number.isInteger(priceCents) || typeof minutes !== "number" || !Number.isInteger(minutes) || typeof mark !== "string" || mark === "") {
    return notRead(language);
  }
  let notice: string;
  try {
    notice = await saveMembership({ hostId: me.id, offer: { on, pricePer15Cents: priceCents, includedMinutes: minutes }, mark, language });
  } catch (error) {
    // A refusal in the function's own sentence (the terms cannot be offered, or something changed since the reading); anything else means the outcome is not known.
    if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, language), language);
    console.error(`[membership] saving a host's membership failed for the app (${error instanceof Error ? error.message : "unknown error"})`);
    return notKnown();
  }
  // Saved. The answer is her membership as it stands now; if it cannot be read at this moment, that is "not known", never "not saved".
  const page = await hostMembershipFor(me, position, new Date(), notice, language).catch(() => undefined);
  if (page === undefined) return notKnown();
  return page ? answer(page) : no("not_found", language);
}
