import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { membershipPageFor, shownInApp, sureFor } from "@/lib/app-door/membership";
import { mayInApp, type MembershipStep } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppMembershipAsk, AppMembershipPay } from "@/lib/app-door/types";
import { maySeePayment } from "@/lib/membership/access";
import { markBegunInApp } from "@/lib/membership/app-switch";
import { syncMonth } from "@/lib/membership/charge";
import { join, resume } from "@/lib/membership/join";
import { gatherMembership } from "@/lib/membership/member-page";
import { acceptOffer, cancelAtMonthEnd, cancelNowShown, declineOffer, keepMembership, payCurrentMonth } from "@/lib/membership/member-steps";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { MembershipError } from "@/lib/membership/rules";
import { stripePublishableKey } from "@/lib/payments/stripe";

/**
 * Each step of the app, with the one rule's name for it (src/lib/app-door/rules.ts, mayInApp) and
 * whether it is for someone who may act (not a paused person): anything that starts or brings back
 * something to pay. Cancelling, "No thanks" and asking what became of a payment are also for a
 * paused person, as on the website.
 */
const STEPS: Record<string, { rule: MembershipStep; active: boolean }> = {
  join: { rule: "join", active: true },
  resume: { rule: "resume", active: true },
  pay: { rule: "pay", active: true },
  "pay-check": { rule: "pay", active: false },
  cancel: { rule: "cancel", active: false },
  "cancel-now": { rule: "cancel", active: false },
  keep: { rule: "keep", active: true },
  "accept-offer": { rule: "accept_offer", active: true },
  "decline-offer": { rule: "decline_offer", active: false },
};

/**
 * "It cannot be told just now what became of this step": said as the server not being reached (no answer of the
 * door's at all), never as a refusal and never as done. The app then says so, and reads the membership again.
 */
function notKnown(): Response {
  return new Response(null, { status: 503, headers: { "cache-control": "private, no-store" } });
}

/**
 * What a member does with their own membership, from the phone app
 * (plans/45-phone-apps/13-memberships.md), on the very functions the website's buttons call
 * (src/lib/membership/member-steps.ts, join.ts, charge.ts):
 *
 *   POST …/[id]/join           { invite, requestId, agreed, wording }: "Join", with the box ticked for the
 *                              wording the screen showed. Answers with what Stripe's sheet needs
 *   POST …/[id]/resume         { requestId, agreed, wording, offerVersion, shown: { price, minutes } }: "Resume"
 *   POST …/[id]/pay            { month }: the card step again, or a month that did not go through
 *   POST …/[id]/pay-check      { month }: the server asks Stripe where the payment stands
 *   POST …/[id]/cancel         { sure? }: cancel, the normal way
 *   POST …/[id]/cancel-now     { month, sure? }: "Cancel now", while the month's money is only held
 *   POST …/[id]/keep           "Keep my membership"
 *   POST …/[id]/accept-offer   { offer, sure? }: accept a host's offer of less time
 *   POST …/[id]/decline-offer  { offer, sure? }: "No thanks"
 *
 * Before anything else each asks the one rule whether the apps may do this step as the switch
 * stands, and is refused with "switched_off" if not: the app hides what would be refused, but
 * hiding is never the protection. Cancelling is never refused by the switch (decision 2).
 *
 * A step that cannot be taken back, sent without `sure`, does nothing and answers with the
 * question to ask once more. Every step but the three that lead to the card sheet answers with
 * the membership as it stands afterwards. An outcome that is not known is said as exactly that.
 * Who is asking comes from the sign-in; someone else's membership is "not found".
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/memberships/[id]/[step]">) {
  const { id, step } = await ctx.params;
  const known = Object.hasOwn(STEPS, step) ? STEPS[step] : null;
  if (!known) {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found");
  }
  const asked = await appRequest(request, known.active ? "active" : "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const position = switchesForApps(asked.switches).memberships;
  // THE rule, before anything is read or done.
  if (!mayInApp(position, known.rule)) return refuse("switched_off");

  const now = new Date();
  const found = await gatherMembership(me.id, id, now);
  // Someone else's, one that does not exist, and one the switch does not show this person: the same answer.
  if (!found || !shownInApp(found.membership, position)) return refuse("not_found");
  const membership = { id: found.membership.id, currentMonthId: found.membership.currentMonthId };
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const text = (value: unknown): string => (typeof value === "string" ? value : "");
  const page = async (notice: string | null = null) => {
    const body = await membershipPageFor(me, id, position, new Date(), notice);
    return body ? answer(body) : refuse("not_found");
  };
  /** A refusal in the function's own sentence; anything else means the outcome is not known. */
  const refusedOr = (error: unknown, what: string): Response => {
    if (error instanceof MembershipError) return refuse("not_valid", error.message);
    console.error(`[membership] the step "${what}" failed for the app (${error instanceof Error ? error.message : "unknown error"})`);
    return notKnown();
  };

  if (step === "join" || step === "resume" || step === "pay") {
    let monthId: string;
    let membershipId = id;
    try {
      if (step === "join") {
        // The box itself, ticked, for the wording the screen showed: nothing else counts as a yes (join.ts checks both).
        // (A refusal for a bank dispute comes in the apps' own sentence: `fromApp`, plans/45-phone-apps/09a, decision 5.)
        // "Join" is for the membership in the address: the invitation named must be this membership's own (ids are
        // compared as the database stores them). Another invitation, also one of this person's own, is "not found" here.
        if (!found.membership.inviteId || text(sent.invite).toLowerCase() !== found.membership.inviteId) return refuse("not_found");
        const joined = await join({ customerId: me.id, inviteId: text(sent.invite), requestId: text(sent.requestId), agreed: sent.agreed === true, wordingVersion: text(sent.wording), fromApp: true, now });
        // The invitation names its own membership, the one in the address: the answer is about that one.
        ({ monthId, membershipId } = joined);
      } else if (step === "resume") {
        const shown = (sent.shown !== null && typeof sent.shown === "object" ? sent.shown : {}) as { price?: unknown; minutes?: unknown };
        monthId = (
          await resume({
            customerId: me.id,
            membershipId: id,
            requestId: text(sent.requestId),
            agreed: sent.agreed === true,
            offerVersion: Number(sent.offerVersion),
            wordingVersion: text(sent.wording),
            // The terms the screen showed beside the box: always sent, and always checked (plans/55).
            shown: { pricePer15Cents: Number(shown.price), includedMinutes: Number(shown.minutes) },
            fromApp: true,
            now,
          })
        ).monthId;
      } else {
        // The month the screen showed is the one that is paid, never a later one the member has not seen. A press
        // that names no month is refused: it could not be held to anything.
        if (!text(sent.month)) return refuse("not_valid", MEMBER_WORDS.movedOnPay);
        if (text(sent.month) !== membership.currentMonthId) return refuse("not_valid", MEMBER_WORDS.movedOnPay);
        monthId = membership.currentMonthId;
      }
    } catch (error) {
      return refusedOr(error, step);
    }
    // The payment is handed to a card sheet on a phone: marked first, in one step with a look at the switch, so
    // that a turn of the switch to a stricter position finds it (src/lib/membership/app-switch.ts). If the switch
    // was turned in this very moment, no payment is handed out.
    if (!(await markBegunInApp(monthId, now))) return refuse("switched_off");
    try {
      const ready = await payCurrentMonth({ membership: { id: membershipId, currentMonthId: monthId }, memberId: me.id, shownMonthId: monthId });
      // Nothing to pay: the payment is not waiting for a card (held already, or given up meanwhile). The screen says how it stands.
      if (!ready) return step === "pay" ? refuse("not_valid", MEMBER_WORDS.nothingToPayNow) : notKnown();
      const body: AppMembershipPay = { membershipId, month: ready.monthId, clientSecret: ready.clientSecret, publishableKey: stripePublishableKey(), merchant: "Connect" };
      return answer(body);
    } catch (error) {
      // After "Join" or "Resume" the joining stands also when Stripe could not be reached: the screen offers the
      // card step again for the 30 minutes it has. Never said as "nothing happened".
      if (step !== "pay" && !(error instanceof MembershipError)) {
        console.error(`[membership] could not make month ${monthId}'s payment ready for the app yet (${error instanceof Error ? error.message : "unknown error"})`);
        return notKnown();
      }
      return refusedOr(error, step);
    }
  }

  if (step === "pay-check") {
    // For the member of that month, and only a month of this membership: someone else's and one that does not exist look the same.
    const month = await maySeePayment(me.id, text(sent.month));
    if (!month || month.membershipId !== id.toLowerCase()) return refuse("not_found");
    try {
      // What the app says happened in Stripe's sheet is never believed: Stripe is asked.
      await syncMonth(month.id, now);
    } catch (error) {
      console.error(`[membership] could not check a month's payment for the app (${error instanceof Error ? error.message : "unknown error"})`);
      return notKnown();
    }
    return page();
  }

  // The steps that are asked about once more: sent without "sure", nothing is done.
  if (step === "cancel" || step === "cancel-now" || step === "accept-offer" || step === "decline-offer") {
    const question = sureFor(found, step);
    // "Cancel now" lets a hold go for good, so it is never carried out without its question. Where there is no
    // question for it (no month that is only held, with its time for "Cancel now" still open), it does not apply:
    // refused, and nothing done. (Without this, a membership whose month is unpaid would be paused at once, unasked.)
    if (step === "cancel-now" && !question) return refuse("not_valid", MEMBER_WORDS.movedOnCancel);
    if (question && sent.sure !== true) {
      const body: AppMembershipAsk = { ask: question };
      return answer(body);
    }
  }

  try {
    if (step === "cancel") return page(await cancelAtMonthEnd({ membership, memberId: me.id, now }));
    if (step === "cancel-now") {
      // "Cancel now" is for the month the screen showed: a press that names none is held to nothing, and refused.
      if (!text(sent.month)) return refuse("not_valid", MEMBER_WORDS.movedOnCancel);
      return page(await cancelNowShown({ membership, memberId: me.id, shownMonthId: text(sent.month), now }));
    }
    if (step === "keep") return page(await keepMembership({ membership, memberId: me.id, fromApp: true, now }));
    if (step === "accept-offer") return page(await acceptOffer({ membership, memberId: me.id, offerId: text(sent.offer), fromApp: true, now }));
    return page(await declineOffer({ membership, memberId: me.id, offerId: text(sent.offer), now }));
  } catch (error) {
    return refusedOr(error, step);
  }
}
