/**
 * A host's steps on her own membership and her members, each with the checks that used to sit
 * in the website's form functions (plans/45-phone-apps/13b-a-hosts-memberships.md): the website's
 * buttons (src/app/host/membership-actions.ts) call these, and so do the phone app's addresses
 * (src/app/api/app/host/membership/), so that a check is written once. Each gives back the sentence that says what was done.
 *
 * Nothing here decides anything about money by itself: each step calls the one function that
 * does (offers.ts, ending.ts), which checks again who is asking under its own locks. The host's
 * id is the caller's to give, from the login and never from a form. A refusal comes as a
 * MembershipError with a sentence for the host; anything else that is thrown means the outcome
 * is not known.
 *
 * What only the phone app passes (the website passes none of it, and behaves as it always has):
 * `forApp`, for the app's short sentence about what was done, which says only what the record
 * says at that moment (the giving back, the cancelled calls and the emails follow afterwards);
 * `expected`, what the host said yes to before "Pause"; and `memberOnly`, with which "End
 * membership" never takes back an invitation. The last two are checked by the money function
 * itself, on the locked rows.
 *
 * What a step tells the host afterwards is said in the reader's language (plans/171, part 4, piece 4d): each
 * step is handed `language`, the website's reader's or the phone app's asker's; English without. A refusal
 * carries its English sentence, and whoever catches it says it (`refusalSaid`, `refuseWith`).
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { endByHost, offerMoreTime, stopRenewal, takeBackLessTime, takeBackMoreTime, undoStop, offerLessTime } from "./ending";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { hostSaidIn } from "./host-said";
import { HOST_MEMBERSHIP_REFUSALS } from "./host-sentences";
import { saveOffer, type OfferInput } from "./offers";
import { MembershipError } from "./rules";

/**
 * "Save this change": the proposed values and the short mark of what the page showed. If anything
 * about the membership or the members changed meanwhile, nothing is saved and `saveOffer` refuses.
 */
export async function saveMembership(input: { hostId: string; offer: OfferInput; mark: string; language?: Language }): Promise<string> {
  const change = await saveOffer(input.hostId, input.offer, input.mark);
  const said = hostSaidIn(input.language ?? ENGLISH);
  return change.switchingOff ? said.savedSwitchedOff : input.offer.on ? said.saved : said.savedStillOff;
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
export async function pauseMember(input: { membershipId: string; hostId: string; expected?: { monthId: string; effect: "now" | "after_month"; offerId?: string | null }; forApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await stopRenewal({ membershipId: input.membershipId, by: "host", actorId: input.hostId, expected: input.expected, now: input.now });
  // The pause is saved. How it is worded is looked up after, and a failed look never turns it into "nothing was changed".
  // A member with no month that has started (their payment was still open) is paused at once: said as it happened.
  const after = await statusOf(input.hostId, input.membershipId).catch(() => null);
  const said = hostSaidIn(input.language ?? ENGLISH);
  if (!after) return input.forApp ? said.app.renewalStopped : said.pausedNotRead;
  if (input.forApp) return after === "paused" ? said.app.pausedNow : said.app.pausedAfterMonth;
  return after === "paused" ? said.pausedAtOnce : said.pausedAfterMonth;
}

/** The host undoes her own pause. It needs room; it never undoes a member's own cancelling or a "No thanks". */
export async function undoPause(input: { membershipId: string; hostId: string; shownStopAt?: Date; forApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await undoStop({ membershipId: input.membershipId, by: "host", actorId: input.hostId, shownStopAt: input.shownStopAt, now: input.now });
  const said = hostSaidIn(input.language ?? ENGLISH);
  return input.forApp ? said.app.undone : said.undone;
}

/** "End membership": at once and for good. `sure` is the "yes" to the question "Are you sure you want to end …'s membership?": it is checked here too, not only in the browser. */
export async function endMember(input: { membershipId: string; hostId: string; sure: boolean; memberOnly?: boolean; forApp?: boolean; now: Date; language?: Language; /** The few words she sends with it, as she typed them (./end-message.ts). */ message?: unknown }): Promise<string> {
  if (!input.sure) throw new MembershipError(HOST_MEMBERSHIP_REFUSALS.confirmFirst);
  await endByHost({ membershipId: input.membershipId, hostId: input.hostId, memberOnly: input.memberOnly, now: input.now, message: input.message });
  const said = hostSaidIn(input.language ?? ENGLISH);
  return input.forApp ? said.app.ended : said.ended;
}

/** The host takes an unanswered offer of less time back: keeping the member at their time (which needs room), or pausing them after this month. */
export async function takeBackOffer(input: { membershipId: string; hostId: string; offerId: string; keep: boolean; forApp?: boolean; now: Date; language?: Language }): Promise<string> {
  await takeBackLessTime({ membershipId: input.membershipId, hostId: input.hostId, offerId: input.offerId, keep: input.keep, now: input.now });
  const said = hostSaidIn(input.language ?? ENGLISH);
  if (input.forApp) return input.keep ? said.app.tookBackKept : said.app.tookBackPaused;
  return input.keep ? said.tookBackKept : said.tookBackPaused;
}

/** "Offer more time" to one member (plans/133): nothing changes unless they accept. */
/** "Offer less time", for a member who has more than her membership's time (plans/134). */
export async function offerLess(input: { membershipId: string; hostId: string; minutes: number; now: Date; language?: Language }): Promise<string> {
  await offerLessTime({ membershipId: input.membershipId, hostId: input.hostId, minutes: input.minutes, now: input.now });
  return hostSaidIn(input.language ?? ENGLISH).lessSent;
}

export async function offerMore(input: { membershipId: string; hostId: string; minutes: number; now: Date; language?: Language }): Promise<string> {
  await offerMoreTime({ membershipId: input.membershipId, hostId: input.hostId, minutes: input.minutes, now: input.now });
  return hostSaidIn(input.language ?? ENGLISH).moreSent;
}

/** The host takes an unanswered offer of more time back: nothing else changes. */
export async function takeBackMore(input: { membershipId: string; hostId: string; offerId: string; now: Date; language?: Language }): Promise<string> {
  await takeBackMoreTime({ membershipId: input.membershipId, hostId: input.hostId, offerId: input.offerId, now: input.now });
  return hostSaidIn(input.language ?? ENGLISH).moreTookBack;
}
