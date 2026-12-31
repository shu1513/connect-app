import { answer, appRequest, refuse, refuseWith } from "@/lib/app-door/gate";
import { membershipPageFor, shownInApp, sureFor } from "@/lib/app-door/membership";
import { mayInApp, type MembershipStep } from "@/lib/app-door/rules";
import { switchesForApps } from "@/lib/app-door/start";
import type { AppMembershipAsk, AppMembershipPay } from "@/lib/app-door/types";
import { maySeePayment } from "@/lib/membership/access";
import { markBegunInApp } from "@/lib/membership/app-switch";
import { syncMonth } from "@/lib/membership/charge";
import { MOVED_ON, NotFinishedYet } from "@/lib/membership/fourteen-days";
import { declineInvitation, join, resume } from "@/lib/membership/join";
import { gatherMembership } from "@/lib/membership/member-page";
import { acceptMore, acceptOffer, cancelAtMonthEnd, cancelNowShown, cancelWithin14DaysShown, declineMore, declineOffer, keepMembership, payCurrentMonth } from "@/lib/membership/member-steps";
import { MEMBER_REFUSALS } from "@/lib/membership/member-sentences";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { MembershipError } from "@/lib/membership/rules";
import { stripePublishableKey } from "@/lib/payments/stripe";
import { APP_NAME } from "@/lib/home/app-name";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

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
  "cancel-14-days": { rule: "cancel", active: false },
  keep: { rule: "keep", active: true },
  "accept-offer": { rule: "accept_offer", active: true },
  "decline-offer": { rule: "decline_offer", active: false },
  // A host's offer of more time (plans/133): accepting is new terms that are paid for; "No thanks" changes nothing.
  "accept-more": { rule: "accept_offer", active: true },
  "decline-more": { rule: "decline_offer", active: false },
  // "Decline" in an invitation's box (plans/195-invite-with-a-message.md): wherever an invitation may be shown; saying no starts nothing.
  "decline-invitation": { rule: "invitation", active: false },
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
 *   POST …/[id]/cancel-14-days { month, sure? }: "Cancel within 14 days", a new membership in its first 14 days
 *                              (plans/45-phone-apps/13c-cancelling-within-14-days.md). It ends for good
 *   POST …/[id]/keep           "Keep my membership"
 *   POST …/[id]/accept-offer   { offer, sure? }: accept a host's offer of less time
 *   POST …/[id]/decline-offer  { offer, sure? }: "No thanks"
 *   POST …/[id]/accept-more    { offer, amount, sure? }: accept a host's offer of more time, for the monthly amount shown
 *   POST …/[id]/decline-more   { offer }: "No thanks" to it; nothing changes, so nothing is asked
 *   POST …/[id]/decline-invitation { invite }: "Decline" in an invitation's box. The invitation ends; answers { done: true }
 *
 * Before anything else each asks the one rule whether the apps may do this step as the switch
 * stands, and is refused with "switched_off" if not: the app hides what would be refused, but
 * hiding is never the protection. Cancelling is never refused by the switch (decision 2).
 *
 * A step that cannot be taken back, sent without `sure`, does nothing and answers with the
 * question to ask once more. Every step but the three that lead to the card sheet answers with
 * the membership as it stands afterwards. So does "Cancel within 14 days" when it could not be
 * finished yet: its request is on record, which is not a refusal, and the answer's `notice` says
 * so. An outcome that is not known is said as exactly that.
 * Who is asking comes from the sign-in; someone else's membership is "not found".
 *
 * Everything is answered in the asker's language (plans/171, part 4, piece 4b2): the membership, what a step
 * says it did, and a refusal, which is said from the sentence it carries (`refuseWith`).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/memberships/[id]/[step]">) {
  const { id, step } = await ctx.params;
  const known = Object.hasOwn(STEPS, step) ? STEPS[step] : null;
  if (!known) {
    const anyone = await appRequest(request, "anyone");
    return anyone instanceof Response ? anyone : refuse("not_found", undefined, undefined, anyone.language);
  }
  const asked = await appRequest(request, known.active ? "active" : "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { language } = asked;
  const position = switchesForApps(asked.switches).memberships;
  /** One of the door's own refusals, in the asker's language. */
  const no = (code: "not_found" | "switched_off"): Response => refuse(code, undefined, undefined, language);
  /** A refusal in a sentence of the membership's own, said from the sentence itself. */
  const notValid = (sentence: string): Response => refuseWith("not_valid", new MembershipError(sentence), language);
  // THE rule, before anything is read or done.
  if (!mayInApp(position, known.rule)) return no("switched_off");

  const now = new Date();
  const found = await gatherMembership(me.id, id, now);
  // Someone else's, one that does not exist, and one the switch does not show this person: the same answer.
  if (!found || !shownInApp(found.membership, position)) return no("not_found");
  const membership = { id: found.membership.id, currentMonthId: found.membership.currentMonthId };
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const text = (value: unknown): string => (typeof value === "string" ? value : "");
  const page = async (notice: string | null = null) => {
    const body = await membershipPageFor(me, id, position, new Date(), notice, language);
    return body ? answer(body) : no("not_found");
  };
  /** A refusal in the function's own sentence; anything else means the outcome is not known. */
  const refusedOr = (error: unknown, what: string): Response => {
    if (error instanceof MembershipError) return refuseWith("not_valid", error, language);
    console.error(`[membership] the step "${what}" failed for the app (${error instanceof Error ? error.message : "unknown error"})`);
    return notKnown();
  };

  if (step === "decline-invitation") {
    // Only the invitation the box was shown for, which must be this membership's own (as for "Join").
    if (!found.membership.inviteId || text(sent.invite).toLowerCase() !== found.membership.inviteId) return no("not_found");
    try {
      await declineInvitation({ customerId: me.id, inviteId: found.membership.inviteId, now });
    } catch (error) {
      return refusedOr(error, step);
    }
    // (The membership was never theirs: there is no screen of it to answer with.)
    return answer({ done: true });
  }

  if (step === "join" || step === "resume" || step === "pay") {
    let monthId: string;
    let membershipId = id;
    try {
      if (step === "join") {
        // The box itself, ticked, for the wording the screen showed: nothing else counts as a yes (join.ts checks both).
        // (A refusal for a bank dispute comes in the apps' own sentence: `fromApp`, plans/45-phone-apps/09a, decision 5.)
        // "Join" is for the membership in the address: the invitation named must be this membership's own (ids are
        // compared as the database stores them). Another invitation, also one of this person's own, is "not found" here.
        if (!found.membership.inviteId || text(sent.invite).toLowerCase() !== found.membership.inviteId) return no("not_found");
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
        if (!text(sent.month)) return notValid(MEMBER_REFUSALS.movedOnPay);
        if (text(sent.month) !== membership.currentMonthId) return notValid(MEMBER_REFUSALS.movedOnPay);
        monthId = membership.currentMonthId;
      }
    } catch (error) {
      return refusedOr(error, step);
    }
    // The payment is handed to a card sheet on a phone: marked first, in one step with a look at the switch, so
    // that a turn of the switch to a stricter position finds it (src/lib/membership/app-switch.ts). If the switch
    // was turned in this very moment, no payment is handed out.
    if (!(await markBegunInApp(monthId, now))) return no("switched_off");
    try {
      const ready = await payCurrentMonth({ membership: { id: membershipId, currentMonthId: monthId }, memberId: me.id, shownMonthId: monthId, language });
      // Nothing to pay: the payment is not waiting for a card (held already, or given up meanwhile). The screen says how it stands.
      if (!ready) return step === "pay" ? refuse("not_valid", words(language, "membership").nothingToPayNow, undefined, language) : notKnown();
      const body: AppMembershipPay = { membershipId, month: ready.monthId, clientSecret: ready.clientSecret, publishableKey: stripePublishableKey(), merchant: APP_NAME, ...(ready.approve ? { approve: ready.approve } : {}) };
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
    if (!month || month.membershipId !== id.toLowerCase()) return no("not_found");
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
  if (step === "cancel" || step === "cancel-now" || step === "cancel-14-days" || step === "accept-offer" || step === "decline-offer") {
    const question = sureFor(found, step, language);
    // "Cancel now" lets a hold go for good, so it is never carried out without its question. Where there is no
    // question for it (no month that is only held, with its time for "Cancel now" still open), it does not apply:
    // refused, and nothing done. (Without this, a membership whose month is unpaid would be paused at once, unasked.)
    // This sentence, and the one named `MOVED_ON` below, are the money functions' own refusals (ending.ts,
    // fourteen-days.ts): said in the asker's language from the areas that hold them.
    if (step === "cancel-now" && !question) return notValid(MEMBER_WORDS.movedOnCancel);
    if (question && sent.sure !== true) {
      const body: AppMembershipAsk = { ask: question };
      return answer(body);
    }
    // "Cancel within 14 days" ends a membership for good and gives money back, so a press that was not confirmed
    // never reaches the money function. Where there is no question for it (the button is not open as the membership
    // stands at this reading), such a press is refused, and nothing done: the screen it came from is an old one.
    // (Without this, a press without "sure" could go through if the button opened again in the moment before the
    // function takes its locks. A confirmed press from an old screen is still refused by the function, in its own
    // sentence for the case.)
    if (step === "cancel-14-days" && sent.sure !== true) return notValid(MOVED_ON);
  }
  // Accepting more time is a bigger promise to pay: never without its question, which says the amount and the day.
  // Where there is none (the offer is no longer open as the membership stands), the press is from an old screen.
  if (step === "accept-more") {
    const question = sureFor(found, "accept-more", language);
    if (!question) return notValid(MOVED_ON);
    if (sent.sure !== true) {
      const body: AppMembershipAsk = { ask: question };
      return answer(body);
    }
  }

  try {
    if (step === "cancel") return page(await cancelAtMonthEnd({ membership, memberId: me.id, now, language }));
    if (step === "cancel-now") {
      // "Cancel now" is for the month the screen showed: a press that names none is held to nothing, and refused.
      if (!text(sent.month)) return notValid(MEMBER_WORDS.movedOnCancel);
      return page(await cancelNowShown({ membership, memberId: me.id, shownMonthId: text(sent.month), now, language }));
    }
    if (step === "cancel-14-days") {
      // It is for the month the screen showed, like "Cancel now": a press that names none is held to nothing, and
      // refused here. (The function itself only compares a month that is handed in.)
      if (!text(sent.month)) return notValid(MOVED_ON);
      let notice: string;
      try {
        notice = await cancelWithin14DaysShown({ membership, memberId: me.id, shownMonthId: text(sent.month), language });
      } catch (error) {
        // "Not finished yet" is not a refusal: the request is on record, calls may already be cancelled, and the
        // helper goes on with it. The app is answered with the membership as it stands and the function's sentence.
        if (!(error instanceof NotFinishedYet)) throw error;
        // The helper may finish the request in the moment between that answer and the reading here: a screen that
        // says "Ended" then comes with the sentence for done, never with "not cancelled yet" above it.
        const body = await membershipPageFor(me, id, position, new Date(), refusalSaid(error, language), language);
        if (!body) return no("not_found");
        return answer(body.status === "ended" ? { ...body, notice: words(language, "member-terms").fourteenDone } : body);
      }
      return page(notice);
    }
    // "Keep" carries the amount its button stood for (plans/133); an app from before that sends none.
    if (step === "keep") return page(await keepMembership({ membership, memberId: me.id, shownCents: typeof sent.amount === "number" ? sent.amount : undefined, fromApp: true, now, language }));
    // The amount the question showed goes to the money function, which agrees to no more than that.
    if (step === "accept-more") return page(await acceptMore({ membership, memberId: me.id, offerId: text(sent.offer), shownCents: typeof sent.amount === "number" ? sent.amount : Number.NaN, fromApp: true, now, language }));
    if (step === "decline-more") return page(await declineMore({ membership, memberId: me.id, offerId: text(sent.offer), now, language }));
    if (step === "accept-offer") return page(await acceptOffer({ membership, memberId: me.id, offerId: text(sent.offer), fromApp: true, now, language }));
    return page(await declineOffer({ membership, memberId: me.id, offerId: text(sent.offer), now, language }));
  } catch (error) {
    return refusedOr(error, step);
  }
}
