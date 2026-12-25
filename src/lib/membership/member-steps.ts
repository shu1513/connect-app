/**
 * A member's steps on their own membership, each with the checks that used to sit in the
 * website's form functions (plans/45-phone-apps/13-memberships.md): the website's buttons
 * (src/app/memberships/[id]/actions.ts, src/app/h/[handle]/membership/actions.ts,
 * src/app/h/[handle]/book/actions.ts, src/app/bookings/[id]/actions.ts) and the phone app's
 * addresses (src/app/api/app/memberships/) both call these, so that a check is written once.
 *
 * Nothing here decides anything about money by itself: each step calls the one function that
 * does (ending.ts, charge.ts, book.ts), which checks again who is asking under its own locks. A
 * refusal comes as a MembershipError or a BookingError with a sentence for the person; anything
 * else that is thrown means the outcome is not known.
 *
 * What a step tells the member afterwards is said in the reader's language (plans/171, part 4, piece 4b2):
 * each step is handed `language`, the website's reader's or the phone app's asker's; English without. A
 * refusal carries its English sentence, and whoever catches it says it (`refusalSaid`).
 */
import "server-only";
import type { AppApprove } from "@/lib/app-door/types";
import { bookingFor } from "@/lib/booking/bookings";
import { callSaid } from "@/lib/call-page/call-said";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { approveOffer } from "@/lib/payments/steps";
import { publicProfile, type PublicProfile } from "@/lib/profiles/profiles";
import { hostForMemberByHandle, membershipFor } from "./access";
import { bookAsMember, type MemberBookingResult } from "./book";
import { payNow } from "./charge";
import { acceptLessTime, acceptMoreTime, cancelNow, declineLessTime, declineMoreTime, stopRenewal, undoStop } from "./ending";
import { cancelWithin14Days } from "./fourteen-days";
import { memberSaidIn } from "./member-said";
import { MEMBER_REFUSALS } from "./member-sentences";
import { MEMBER_WORDS } from "./member-words";
import { MembershipError } from "./rules";

/** The membership a step is about, as its member's own (access.ts, membershipFor). */
type Mine = { id: string; currentMonthId: string | null };

/**
 * "Pay now" and "Continue to the card step": makes the current month's payment ready to be paid
 * by hand, for its member only. `shownMonthId` is the month the page showed: the payment the page
 * showed is the one that is made ready, never a later month's the member has not seen. Null when
 * there is nothing to pay at the moment.
 *
 * With `approve`, the membership's saved card only waits for its owner's approval at the bank: that is offered
 * first, with the words a call's hold has, and the card form on request (plans/66-approve-the-membership-month.md).
 * Those words are said in `language`.
 */
export async function payCurrentMonth(input: { membership: Mine; memberId: string; shownMonthId: string; language?: Language }): Promise<{ monthId: string; clientSecret: string; approve?: AppApprove } | null> {
  const { membership } = input;
  if (input.shownMonthId && input.shownMonthId !== membership.currentMonthId) throw new MembershipError(MEMBER_REFUSALS.movedOnPay);
  const ready = membership.currentMonthId ? await payNow({ monthId: membership.currentMonthId, memberId: input.memberId }) : null;
  if (!ready || !membership.currentMonthId) return null;
  return { monthId: membership.currentMonthId, clientSecret: ready.clientSecret, ...(ready.approve ? { approve: approveOffer(ready.approve, callSaid(input.language ?? ENGLISH)) } : {}) };
}

/**
 * "Cancel membership", the normal way: the renewal is stopped. (With a payment still open there
 * is no month to run out: it is paused at once.) Returns what to tell the member.
 */
export async function cancelAtMonthEnd(input: { membership: Mine; memberId: string; now: Date; language?: Language }): Promise<string> {
  await stopRenewal({ membershipId: input.membership.id, by: "member", actorId: input.memberId, now: input.now });
  // (Read apart from the save: a failed read never turns a saved cancellation into "nothing was changed".)
  const after = await membershipFor(input.memberId, input.membership.id).catch(() => null);
  // Said only as far as it is certain. Whether "Keep my membership" is still open (it needs the founder's switch, room,
  // and a month that has not ended) is for the page to show.
  const said = memberSaidIn(input.language ?? ENGLISH);
  return after?.membership.status === "paused" ? said.nowPaused : said.cancelled;
}

/**
 * "Cancel now, nothing is charged": while the month's amount is only held. It is for the month
 * the page showed (`shownMonthId`): if another month is the current one by now (the page was left
 * open across a renewal), nothing is cancelled. Looked at here, with the membership as it was read
 * for the page, and once more by `cancelNow` itself when it holds the lock: the membership can
 * move on to another month between the two.
 */
export async function cancelNowShown(input: { membership: Mine; memberId: string; shownMonthId: string; now: Date; language?: Language }): Promise<string> {
  // The sentence `cancelNow` itself refuses with (ending.ts, the area "membership-refusals").
  if (input.shownMonthId && input.shownMonthId !== input.membership.currentMonthId) throw new MembershipError(MEMBER_WORDS.movedOnCancel);
  await cancelNow({ membershipId: input.membership.id, memberId: input.memberId, shownMonthId: input.shownMonthId, now: input.now });
  // (The hold is let go right after the pause is saved; if Stripe cannot be reached at that moment, the helper does it. So: "is being let go".)
  return memberSaidIn(input.language ?? ENGLISH).cancelledNow;
}

/**
 * "Cancel within 14 days": a new membership, in its first 14 days (plans/46-part-3-money-owed.md, decision 13;
 * plans/45-phone-apps/13c-cancelling-within-14-days.md). It ends at once and for good; what was not used goes back
 * to the card. This is the one way a member's own press reaches `cancelWithin14Days`: the website's button and the
 * phone app's address both call it, and nothing else does.
 *
 * It is for the month the page showed, like "Cancel now": a page left open across a renewal cancels nothing.
 * `shownMonthId` is handed on as it was sent. The library compares it, as text, with the membership locked, and
 * says first if the membership has ended or is paused.
 *
 * A refusal is a MembershipError in the library's own sentence. "Not finished yet" (`NotFinishedYet`) is one too,
 * but is not a refusal: the request is on record. Anything else that is thrown may have happened after the ending
 * was saved, so the outcome is not known.
 */
export async function cancelWithin14DaysShown(input: { membership: Mine; memberId: string; shownMonthId: string; language?: Language }): Promise<string> {
  await cancelWithin14Days({ membershipId: input.membership.id, by: { as: "member", memberId: input.memberId }, shownMonthId: input.shownMonthId });
  return memberSaidIn(input.language ?? ENGLISH).fourteenDone;
}

/**
 * "Keep my membership": takes back the member's own cancelling (and the stop from the host's
 * switch). It never takes back the host's pause, and its sentence never promises a renewal by itself.
 */
export async function keepMembership(input: { membership: Mine; memberId: string; /** The amount of the next month that the button showed, in cents (plans/133). */ shownCents?: number; fromApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await undoStop({ membershipId: input.membership.id, by: "member", actorId: input.memberId, shownCents: input.shownCents, fromApp: input.fromApp, now: input.now });
  const after = await membershipFor(input.memberId, input.membership.id).catch(() => null);
  // What was done is said; a renewal is not promised here. The page knows every condition for one (the host's pause, an
  // offer to answer, the founder's switch), also when this form was an old one from another tab.
  const said = memberSaidIn(input.language ?? ENGLISH);
  return after?.membership.status === "active" && after.membership.hostStoppedAt ? said.keptStillPausing : said.kept;
}

/** The member accepts the smaller time the host offered. The button carries the offer's own id, so an old button answers nothing. */
export async function acceptOffer(input: { membership: Mine; memberId: string; offerId: string; fromApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await acceptLessTime({ membershipId: input.membership.id, memberId: input.memberId, offerId: input.offerId, fromApp: input.fromApp, now: input.now });
  return memberSaidIn(input.language ?? ENGLISH).accepted;
}

/** "No thanks": the member keeps the month they paid for and is paused when it ends. */
export async function declineOffer(input: { membership: Mine; memberId: string; offerId: string; now: Date; language?: Language }): Promise<string> {
  await declineLessTime({ membershipId: input.membership.id, memberId: input.memberId, offerId: input.offerId, now: input.now });
  return memberSaidIn(input.language ?? ENGLISH).declined;
}

/**
 * The host a member's booking names by her handle: her page as anyone may open it, or, when it is
 * hidden, as a member reaches it through the membership's own access rules. Null for everyone else.
 */
export async function hostToBookAsMember(memberId: string, handle: string): Promise<{ userId: string; handle: string; displayName: string; /** Only on a page that is open to everyone: a hidden page shows none of her accounts. */ socials?: PublicProfile["socials"] } | null> {
  return (await publicProfile(handle)) ?? (await hostForMemberByHandle(memberId, handle));
}

/**
 * A member's booking that is waiting for its month's payment: the same press again, with the
 * booking's own key and terms, continues from wherever it stopped. Null for a booking that is
 * not this person's own member's booking.
 */
export async function continueMemberBooking(input: { customer: { id: string; name: string; email: string }; bookingId: string; now: Date }): Promise<MemberBookingResult | null> {
  const found = await bookingFor(input.bookingId, input.customer.id);
  if (!found || found.role !== "customer" || found.booking.source !== "member") return null;
  const { booking } = found;
  return bookAsMember({
    customer: input.customer,
    hostId: booking.hostId,
    startsAt: booking.startsAt,
    lengthMinutes: booking.lengthMinutes,
    requestKey: booking.requestKey,
    seen: { pricePer15Cents: booking.pricePer15Cents, freeCancelMinutes: booking.freeCancelMinutes },
    now: input.now,
  });
}

/** The member accepts the bigger time the host offered (plans/133). The button carries the offer's own id and the monthly amount it showed: never more than that is agreed to. */
export async function acceptMore(input: { membership: Mine; memberId: string; offerId: string; shownCents: number; fromApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await acceptMoreTime({ membershipId: input.membership.id, memberId: input.memberId, offerId: input.offerId, shownCents: input.shownCents, fromApp: input.fromApp, now: input.now });
  return memberSaidIn(input.language ?? ENGLISH).moreAccepted;
}

/** "No thanks" to more time: nothing changes. */
export async function declineMore(input: { membership: Mine; memberId: string; offerId: string; now: Date; language?: Language }): Promise<string> {
  await declineMoreTime({ membershipId: input.membership.id, memberId: input.memberId, offerId: input.offerId, now: input.now });
  return memberSaidIn(input.language ?? ENGLISH).moreDeclined;
}
