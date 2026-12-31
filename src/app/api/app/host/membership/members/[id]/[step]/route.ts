import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { endSureFor, hostMemberFor, hostMembershipFor, pauseFor, pauseSureFor } from "@/lib/app-door/host-membership";
import { mayInApp, type MembershipStep } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppHostAsk } from "@/lib/app-door/types";
import { endMember, pauseMember, takeBackOffer, undoPause, offerLess, offerMore, takeBackMore } from "@/lib/membership/host-steps";
import { HOST_MEMBERSHIP_REFUSALS } from "@/lib/membership/host-sentences";
import { MEMBERSHIP_REFUSALS } from "@/lib/membership/refusal-words";
import { membershipRefusedFor } from "@/lib/membership/refused";
import { MembershipError, MembershipNotFound } from "@/lib/membership/rules";

/**
 * Each step of a host's with one of her members, with the one rule's name for it
 * (src/lib/app-door/rules.ts, mayInApp). Pausing and ending can only ever stop a payment, and are
 * there in every position of the apps' switch. "Undo" and taking back an offer of less time bring
 * a renewal back, or keep one: only in "on".
 */
const STEPS: Record<string, MembershipStep> = {
  pause: "host_stop",
  end: "host_stop",
  "undo-pause": "host_sell",
  "take-back-offer": "host_sell",
  // The offer of more time (plans/133): offering sets what a member would pay; cancelling it changes nothing for anyone.
  "offer-more": "host_sell",
  "cancel-more": "host_stop",
  // "Offer less time" (plans/134): a "no" to it pauses the member and she cannot undo that, so only where the apps offer memberships.
  "offer-less": "host_sell",
};

/**
 * "It cannot be told just now what became of this step": said as the server not being reached (no answer of the
 * door's at all), never as a refusal and never as done. The app then says so, and reads again.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/**
 * What a host does with one of her members, from the phone app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md), on the very steps the website's buttons call
 * (src/lib/membership/host-steps.ts). `[id]` is the membership's own id.
 *
 *   POST …/[id]/pause            { month, effect, sure? }: "Pause after this month" or "Pause now", for the month
 *                                and with the effect the screen showed
 *   POST …/[id]/undo-pause       "Undo" of her own pause
 *   POST …/[id]/end              { sure? }: "End membership"
 *   POST …/[id]/take-back-offer  { offer, keep }: take back an offer of less time, keeping the member at their
 *                                time (keep: true) or pausing them after this month (keep: false)
 *   POST …/[id]/offer-more       { minutes }: offer this member more time a month, one of the times her row listed
 *   POST …/[id]/cancel-more      { offer }: "Cancel offer", for her open offer of more time
 *   POST …/[id]/offer-less       { minutes }: "Offer less time" to a member who has more than her membership's
 *                                time, one of the times her row listed (plans/134)
 *
 * All are for an account that is not paused. Before anything is read each asks the one rule
 * whether the apps may do this step as the switch stands, and is refused with "switched_off" if
 * not. Then the membership is looked for among the rows her list shows: someone else's, one that
 * does not exist, an ended one, an invitation, and any membership for someone who is no host, are
 * the same "not found", also before a question is asked.
 *
 * A step that cannot be undone does nothing until the host has said yes to its question, and the
 * question is worked out here from the member as they stand. "Pause" is held to what she was
 * shown: the month and the effect go to the money function, which compares them once it holds its
 * locks and changes nothing if either differs. "End membership" never takes back an invitation,
 * also when a first joining fell back to one while the question was open: looked at on the locked
 * row, and "not found" then.
 *
 * Every step answers with her membership and her members as they stand afterwards, and a short
 * sentence that says only what the record says. An outcome that is not known is said as exactly
 * that. Who is asking comes from the sign-in.
 *
 * Everything is answered in the asker's language (plans/171, part 4, piece 4d): her membership, a question, what a
 * step did, and a refusal, said from the sentence it carries with a length of time in it written the asker's way
 * (`membershipRefusedFor`).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/host/membership/members/[id]/[step]">) {
  const { id, step } = await ctx.params;
  const rule = Object.hasOwn(STEPS, step) ? STEPS[step] : null;
  if (!rule) {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found", undefined, undefined, anyone.language);
  }
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { language } = asked;
  /** One of the door's own refusals, in the asker's language. */
  const no = (code: "not_found" | "switched_off"): Response => refuse(code, undefined, undefined, language);
  /** A refusal in a sentence of the membership's own, said from the sentence itself. */
  const notValid = (sentence: string): Response => refuseWith("not_valid", new MembershipError(sentence), language);
  // The apps' switch as the founder's own memberships switch leaves it: off for everyone is "off" here.
  const position = switchesForApps(asked.switches).memberships;
  // THE rule, before anything is read or done.
  if (!mayInApp(position, rule)) return no("switched_off");

  const now = new Date();
  const member = await hostMemberFor(me.id, id, now);
  if (!member) return no("not_found");
  const membershipId = member.membership.id;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  let notice: string;
  try {
    if (step === "pause") {
      // What the press says the host was shown: the month, and which of the two things pausing does to it.
      const effect = sent.effect === "now" ? ("now" as const) : sent.effect === "after_month" ? ("after_month" as const) : null;
      // The offer of less time the row showed goes back too (null, or left out: it showed none).
      const shown = typeof sent.month === "string" && sent.month !== "" && effect ? { monthId: sent.month.toLowerCase(), effect, offerId: typeof sent.offer === "string" && sent.offer !== "" ? sent.offer.toLowerCase() : null } : null;
      const stands = pauseFor(member);
      const question = pauseSureFor(member, language);
      // A question is answered only by a real "yes" to exactly this month and this effect. Anything else (no answer
      // yet, an answer to a question about another month, a month that has moved on) asks afresh, and nothing is done.
      if (question && stands && !(sent.sure === true && shown?.monthId === stands.month && shown.effect === stands.effect && shown.offerId === stands.offer)) {
        const body: AppHostAsk = { ask: question, pause: stands };
        return answer(body);
      }
      // A press that does not say what it was shown is held to nothing, and is refused.
      if (!shown) return notValid(MEMBERSHIP_REFUSALS.movedOn);
      // The money function compares both once more under its locks, and changes nothing if either differs by then.
      notice = await pauseMember({ membershipId, hostId: me.id, expected: shown, forApp: true, now, language });
    } else if (step === "end") {
      // Only a real "yes" counts. Without one, the question, which names the member; nothing is done.
      if (sent.sure !== true) {
        const body: AppHostAsk = { ask: endSureFor(member, language), pause: null };
        return answer(body);
      }
      // (With the few words she wrote for the member, if any: a refused message ends nothing, and is said in its own sentence.)
      notice = await endMember({ membershipId, hostId: me.id, sure: true, memberOnly: true, forApp: true, message: sent.message, now, language });
    } else if (step === "undo-pause") {
      // "Undo" is for the pause the row showed: its moment goes back with the press. A press that names none, or
      // something that is no moment, is held to nothing, and refused.
      const stopped = typeof sent.stopped === "string" && !Number.isNaN(Date.parse(sent.stopped)) ? new Date(sent.stopped) : null;
      if (stopped === null) return notValid(MEMBERSHIP_REFUSALS.movedOn);
      notice = await undoPause({ membershipId, hostId: me.id, shownStopAt: stopped, forApp: true, now, language });
    } else if (step === "offer-more") {
      // The time is one of the row's list; anything else is refused by the money function in its own sentence.
      notice = await offerMore({ membershipId, hostId: me.id, minutes: typeof sent.minutes === "number" ? sent.minutes : Number.NaN, now, language });
    } else if (step === "offer-less") {
      // The time is one of the row's list; anything else is refused by the money function in its own sentence.
      notice = await offerLess({ membershipId, hostId: me.id, minutes: typeof sent.minutes === "number" ? sent.minutes : Number.NaN, now, language });
    } else if (step === "cancel-more") {
      // "Cancel offer" is for the offer the row showed: a press that names none is held to nothing, and refused.
      if (typeof sent.offer !== "string" || sent.offer.trim() === "") return notValid(MEMBERSHIP_REFUSALS.movedOn);
      notice = await takeBackMore({ membershipId, hostId: me.id, offerId: sent.offer, now, language });
    } else {
      // Which offer, and which of the two ways, said outright: a missing value is never read as "pause them".
      if (typeof sent.offer !== "string" || sent.offer.trim() === "" || typeof sent.keep !== "boolean") return notValid(HOST_MEMBERSHIP_REFUSALS.chooseHow);
      notice = await takeBackOffer({ membershipId, hostId: me.id, offerId: sent.offer, keep: sent.keep, forApp: true, now, language });
    }
  } catch (error) {
    // No longer a member's row once the locks were held (an invitation again, or ended meanwhile): as any membership that is not hers to act on.
    if (error instanceof MembershipNotFound) return no("not_found");
    // A refusal in the money function's own sentence; anything else means the outcome is not known.
    if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, language), language);
    console.error(`[membership] a host's step "${step}" failed for the app (${error instanceof Error ? error.message : "unknown error"})`);
    return notKnown();
  }
  // Done. The answer is her membership as it stands now, in the position the switch has; if it cannot be read at
  // this moment, that is "not known", never "not done".
  const page = await hostMembershipFor(me, position, new Date(), notice, language).catch(() => undefined);
  if (page === undefined) return notKnown();
  return page ? answer(page) : no("not_found");
}
