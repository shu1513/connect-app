/**
 * A host's steps on her own membership and her members, each with the checks that used to sit
 * in the website's form functions (plans/45-phone-apps/13b-a-hosts-memberships.md): the website's
 * buttons (src/app/host/membership-actions.ts) call these, and the phone app's addresses will,
 * so that a check is written once. Each gives back the sentence that says what was done.
 *
 * Nothing here decides anything about money by itself: each step calls the one function that
 * does (offers.ts, ending.ts), which checks again who is asking under its own locks. The host's
 * id is the caller's to give, from the login and never from a form. A refusal comes as a
 * MembershipError with a sentence for the host; anything else that is thrown means the outcome
 * is not known.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { endByHost, stopRenewal, takeBackLessTime, undoStop } from "./ending";
import { HOST_WORDS } from "./host-words";
import { saveOffer, type OfferInput } from "./offers";
import { MembershipError } from "./rules";

/**
 * "Save this change": the proposed values and the short mark of what the page showed. If anything
 * about the membership or the members changed meanwhile, nothing is saved and `saveOffer` refuses.
 */
export async function saveMembership(input: { hostId: string; offer: OfferInput; mark: string }): Promise<string> {
  const change = await saveOffer(input.hostId, input.offer, input.mark);
  return change.switchingOff ? HOST_WORDS.savedSwitchedOff : input.offer.on ? HOST_WORDS.saved : HOST_WORDS.savedStillOff;
}

/** How one of her memberships stands now. Nothing for someone else's. */
async function statusOf(hostId: string, membershipId: string): Promise<string | null> {
  const [found] = await db
    .select({ status: schema.memberships.status })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.hostId, hostId)));
  return found?.status ?? null;
}

/** "Pause after this month" for one member (at once, if they have no month that has started). */
export async function pauseMember(input: { membershipId: string; hostId: string; now: Date }): Promise<string> {
  await stopRenewal({ membershipId: input.membershipId, by: "host", actorId: input.hostId, now: input.now });
  // The pause is saved. How it is worded is looked up after, and a failed look never turns it into "nothing was changed".
  // A member with no month that has started (their payment was still open) is paused at once: said as it happened.
  const after = await statusOf(input.hostId, input.membershipId).catch(() => null);
  if (!after) return HOST_WORDS.pausedNotRead;
  return after === "paused" ? HOST_WORDS.pausedAtOnce : HOST_WORDS.pausedAfterMonth;
}

/** The host undoes her own pause. It needs room; it never undoes a member's own cancelling or a "No thanks". */
export async function undoPause(input: { membershipId: string; hostId: string; now: Date }): Promise<string> {
  await undoStop({ membershipId: input.membershipId, by: "host", actorId: input.hostId, now: input.now });
  return HOST_WORDS.undone;
}

/** "End membership": at once and for good. `sure` is the tick "End it for good": it is checked here too, not only in the browser. */
export async function endMember(input: { membershipId: string; hostId: string; sure: boolean; now: Date }): Promise<string> {
  if (!input.sure) throw new MembershipError(HOST_WORDS.tickFirst);
  await endByHost({ membershipId: input.membershipId, hostId: input.hostId, now: input.now });
  return HOST_WORDS.ended;
}

/** The host takes an unanswered offer of less time back: keeping the member at their time (which needs room), or pausing them after this month. */
export async function takeBackOffer(input: { membershipId: string; hostId: string; offerId: string; keep: boolean; now: Date }): Promise<string> {
  await takeBackLessTime({ membershipId: input.membershipId, hostId: input.hostId, offerId: input.offerId, keep: input.keep, now: input.now });
  return input.keep ? HOST_WORDS.tookBackKept : HOST_WORDS.tookBackPaused;
}
