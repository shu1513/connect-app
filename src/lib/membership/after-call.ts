/**
 * Inviting to a membership right after a call (plans/124-invite-after-a-call.md), the founder,
 * 14 December 2026: "The goal is for the customer to see right away the invite while it is still
 * fresh just from the call."
 *
 * Two readings, one for each person:
 *
 * - `inviteAfterCall`: for the host, on the page after a call. Whether she is shown the button
 *   "Invite Sam to my membership", or the line that says Sam is invited already, or nothing.
 * - `invitationToShow`: for the invited person, on any page. Their newest open invitation, which
 *   the website and the app show once in a box in the middle of the screen.
 *
 * Both only read. Inviting itself is `invite` (join.ts), which checks everything again.
 *
 * And, for a host who has NO membership (plans/199-first-membership-after-a-call.md): `inviteAfterCall` answers
 * "create" where she is to be shown the way to make one, right there ("Offer Sam a membership").
 *
 * And `weekNeededToInvite`, for both places she invites from (plans/163-add-time-then-invite.md): whether one more
 * member fits her hours now, and if not, what her week must hold before one does.
 */
import "server-only";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { inTheCallNow } from "@/lib/attendance/load";
import { CLOSE_LATE_SECONDS, OPEN_EARLY_SECONDS } from "@/lib/calls";
import { membershipStanding, type MembershipStanding } from "@/lib/people/people-words";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { hostForMember, invitingFor } from "./access";
import { firstMembershipForm, firstMembershipRead, type FirstMembershipForm } from "./first-membership";
import { offerOfHost } from "./offers";
import { WHOLE_WEEK_MINUTES, weekNeededFor } from "@/lib/home/invite-hours";
import { hostMinutes, promisedMinutes } from "./room";
import { monthTotalCents, percentOffOf } from "./rules";

/** A host who gave the customer this many stars or fewer is not shown the button after that call. (She can still invite from her list of people.) */
export const LOW_STARS = 3;

/**
 * `week` (plans/163): null when one more member fits her hours now, and the button invites at once. Otherwise what
 * her week must hold in all, in minutes, before one does: the button then opens the calendar of her hours first.
 */
export type InviteAfterCall = { kind: "invite"; week: number | null } | { kind: "invited"; expiresAt: Date } | { kind: "create"; /** Above the stars (a host who leaves her calls unrated), and not under them. */ above: boolean };

/**
 * A host with no membership is shown the way to make one while she has rated fewer than this many OTHER calls 4 or
 * 5 stars (plans/199; the founder, 31 December 2026: ten times, where it was three), then never again.
 */
export const FIRST_GOOD_CALLS = 10;
/**
 * A host who gives no stars (the founder, 31 December 2026): once she has left this many calls without stars, the
 * way is shown on her later calls with no stars asked, above the stars, for `UNRATED_CALLS` calls.
 */
export const UNRATED_BEFORE = 2;
export const UNRATED_CALLS = 10;

/** Whether she is such a host now: she has left two other calls unrated, and not yet twelve. Then the way stands above the stars. */
export function leavesCallsUnrated(otherUnratedCalls: number): boolean {
  return otherUnratedCalls >= UNRATED_BEFORE && otherUnratedCalls < UNRATED_BEFORE + UNRATED_CALLS;
}

/**
 * Whether a host with no membership is shown "Offer Sam a membership" on the page of this call (plans/199), from
 * the facts. Plain, so it can be tested on its own.
 *
 * - After 4 or 5 stars: through her first ten good calls.
 * - With no stars given: only for a host who leaves her calls unrated (`leavesCallsUnrated`), and only while the
 *   stars of this call are there to press (`starsOpen`): never while the call still runs, and not on the page of an
 *   old call that can no longer be rated. For her it also stays when she then gives 4 or 5 stars, so it never goes
 *   away under a good rating.
 * - After 3 stars or fewer: never.
 *
 * `able`: she could make a first membership now. `personOpen`, `otherGoodCalls`, `otherUnratedCalls`: what
 * `firstMembershipRead` said, without this call.
 */
export function createAfterCallOf(input: { tookPlace: boolean; oldStop: boolean; blocked: boolean; myStars: number | null; starsOpen: boolean; able: boolean; personOpen: boolean; otherGoodCalls: number; otherUnratedCalls: number }): boolean {
  if (!input.tookPlace || input.oldStop || input.blocked || !input.able || !input.personOpen) return false;
  if (input.myStars === null) return input.starsOpen && leavesCallsUnrated(input.otherUnratedCalls);
  if (input.myStars <= LOW_STARS) return false;
  return input.otherGoodCalls < FIRST_GOOD_CALLS || leavesCallsUnrated(input.otherUnratedCalls);
}

/**
 * The same way, on the page about one person she was the host for (the founder, 31 December 2026: "Add it"): a host
 * who closed the page after the call meets it again there. No stars are asked of this one person, as the button
 * "Invite Sam to my membership" asks none there. Shown through her first ten good calls, and through the twelve
 * calls a host who gives no stars is counted by, as after a call (there the call on the page is left out of the
 * counts; here every call is counted), so a host who does not want memberships is left alone after that.
 */
export function createForPersonOf(input: { able: boolean; personOpen: boolean; goodCalls: number; unratedCalls: number }): boolean {
  return input.able && input.personOpen && input.goodCalls <= FIRST_GOOD_CALLS && input.unratedCalls <= UNRATED_BEFORE + UNRATED_CALLS;
}

/**
 * For a host with no membership, about people she was the host for: the form of her first membership and those of
 * `customerIds` it is shown beside, or null when it is shown beside nobody. Her Hosting row is read only where the
 * cheap facts allow it.
 */
export async function firstMembershipForPeople(hostId: string, customerIds: string[], now: Date): Promise<{ form: FirstMembershipForm; people: ReadonlySet<string> } | null> {
  // A host who has a membership, on or off, is never shown it: one small reading, before anything else is asked.
  if (customerIds.length === 0 || (await offerOfHost(db, hostId))) return null;
  const read = await firstMembershipRead({ hostId, customerIds, exceptCallId: null });
  if (read.openPeople.size === 0 || !createForPersonOf({ able: true, personOpen: read.hostOpen, goodCalls: read.goodCalls, unratedCalls: read.unratedCalls })) return null;
  const form = await firstMembershipForm(hostId, now);
  return form ? { form, people: read.openPeople } : null;
}

/**
 * What the host is shown, from the facts. Plain, so it can be tested on its own.
 *
 * `tookPlace`: the call has started, was not cancelled, and both joined it (the rule `invite`
 * asks of "a call she has had with this person"). `week`: what `weekNeededToInvite` said.
 */
export function inviteAfterCallOf(input: { standing: MembershipStanding | null; tookPlace: boolean; oldStop: boolean; blocked: boolean; week: number | null; myStars: number | null }): InviteAfterCall | null {
  if (!input.tookPlace || input.oldStop || input.blocked) return null;
  // Someone she has invited already: said, whatever she rated them since.
  if (input.standing?.kind === "invited") return { kind: "invited", expiresAt: input.standing.expiresAt };
  if (input.standing?.kind !== "invite") return null;
  if (input.myStars !== null && input.myStars <= LOW_STARS) return null;
  return { kind: "invite", week: input.week };
}

/**
 * Whether one more member fits a host's hours now (null), and if not, what her usual week must hold in all, in
 * minutes, before one does: everything she has promised and one more membership, as a week (plans/163). The count is
 * `invite`'s own (her hours in four weeks, less what is promised), read without its lock: `invite` decides.
 *
 * Null too for a host with no membership to invite to, and for one whose members would need more than a whole week:
 * there the button invites as before, and `invite` says why it cannot.
 */
export async function weekNeededToInvite(hostId: string, now: Date): Promise<number | null> {
  const offer = await offerOfHost(db, hostId);
  if (!offer) return null;
  const [hours, promised] = await Promise.all([hostMinutes(db, hostId), promisedMinutes(db, hostId, now)]);
  if (hours - promised >= offer.includedMinutes) return null;
  const week = weekNeededFor(promised + offer.includedMinutes);
  return week > WHOLE_WEEK_MINUTES ? null : week;
}

/**
 * What the question before an invitation says her members pay and get (plans/195-invite-with-a-message.md): her offer
 * as it stands, which is what `invite` sends. Null for a host with no membership.
 */
export async function inviteAskFacts(hostId: string): Promise<{ monthlyCents: number; minutes: number; currency: string } | null> {
  const offer = await offerOfHost(db, hostId);
  return offer ? { monthlyCents: monthTotalCents(offer.pricePer15Cents, offer.includedMinutes), minutes: offer.includedMinutes, currency: offer.currency } : null;
}

/** For the host of a call, on its page afterwards. `joined`: the accounts that joined the call's room. */
export async function inviteAfterCall(input: { hostId: string; customerId: string; /** The call whose page this is: her other good calls are counted without it. */ callId: string; startsAt: Date; cancelled: boolean; joined: ReadonlySet<string>; oldStop: boolean; myStars: number | null; /** The stars of this call can be pressed now (it is over, and not too old to rate). */ starsOpen: boolean; now: Date }): Promise<InviteAfterCall | null> {
  const { hostId, customerId, now } = input;
  const tookPlace = !input.cancelled && input.startsAt <= now && input.joined.has(hostId) && input.joined.has(customerId);
  if (!tookPlace || input.oldStop) return null;
  const [{ canInvite, byCustomer }, blocked] = await Promise.all([invitingFor(hostId), isBlockedEitherWay(hostId, customerId)]);
  const standing = membershipStanding(byCustomer.get(customerId) ?? null, canInvite, now);
  const week = standing?.kind === "invite" ? await weekNeededToInvite(hostId, now) : null;
  const answer = inviteAfterCallOf({ standing, tookPlace, oldStop: input.oldStop, blocked, week, myStars: input.myStars });
  // Nothing to say about a membership she has. For a host who has none at all, on or off: the way to make one
  // (plans/199). Her whole Hosting row is read only where the cheap facts allow it.
  if (answer || standing || canInvite || blocked || (input.myStars === null ? !input.starsOpen : input.myStars <= LOW_STARS) || (await offerOfHost(db, hostId))) return answer;
  const read = await firstMembershipRead({ hostId, customerIds: [customerId], exceptCallId: input.callId });
  const facts = { tookPlace, oldStop: input.oldStop, blocked, myStars: input.myStars, starsOpen: input.starsOpen, personOpen: read.hostOpen && read.openPeople.has(customerId), otherGoodCalls: read.goodCalls, otherUnratedCalls: read.unratedCalls };
  if (!createAfterCallOf({ ...facts, able: true }) || !(await firstMembershipForm(hostId, now))) return null;
  return { kind: "create", above: leavesCallsUnrated(read.unratedCalls) };
}

/** An open invitation as the invited person is shown it in the box: who invites, what a month costs and holds, and until when. */
export type InvitationToShow = { membershipId: string; inviteId: string; /** For her picture on the home row. */ hostId: string; hostName: string; handle: string; monthlyCents: number; /** The money of that amount: her offer's (plans/182, part 7). */ currency: string; minutes: number; until: Date; /** The few words the host sent with it, or null (plans/195-invite-with-a-message.md). */ message: string | null; /** How much less a member's time costs than her regular price, in whole percent; null when it is not cheaper. */ percentOff: number | null };

/**
 * Whether this person is in a call right now, as far as the video service has told us. The box never comes up
 * during a call, in whichever tab or on whichever phone the person is looking: so the server holds the invitation
 * back until they have left. (Someone who left a call before its booked end is not in it.)
 */
async function inACallNow(userId: string, now: Date): Promise<boolean> {
  const running = await db
    .select({ id: schema.calls.id, hostId: schema.calls.hostId, customerId: schema.calls.customerId, startsAt: schema.calls.startsAt, endsAt: schema.calls.endsAt })
    .from(schema.calls)
    .where(
      and(
        or(eq(schema.calls.hostId, userId), eq(schema.calls.customerId, userId)),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.safetyEndedAt),
        // The time the call's room is open.
        lt(schema.calls.startsAt, new Date(now.getTime() + OPEN_EARLY_SECONDS * 1000)),
        gt(schema.calls.endsAt, new Date(now.getTime() - CLOSE_LATE_SECONDS * 1000)),
      ),
    );
  for (const call of running) {
    const there = await inTheCallNow(call, now);
    if (call.hostId === userId ? there.host : there.customer) return true;
  }
  return false;
}

/**
 * The newest open invitation of this person, or null. Never one whose host's page they may not
 * open (a closed or paused account), and never across a block: `hostForMember` and the block
 * check say so, as for the invitation's own page. And never while they are in a call.
 *
 * `onPageOf`: the same invitation drawn on its host's own page (plans/195-invite-with-a-message.md): only that host's,
 * and also during a call (it is no box that comes up by itself).
 */
export async function invitationToShow(customerId: string, now: Date, onPageOf?: { hostId: string }): Promise<InvitationToShow | null> {
  const [open] = await db
    .select({ id: schema.memberships.id, hostId: schema.memberships.hostId, inviteId: schema.memberships.inviteId, until: schema.memberships.inviteExpiresAt })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.customerId, customerId), eq(schema.memberships.status, "invited"), gt(schema.memberships.inviteExpiresAt, now), onPageOf ? eq(schema.memberships.hostId, onPageOf.hostId) : undefined))
    .orderBy(desc(schema.memberships.invitedAt))
    .limit(1);
  if (!open?.inviteId || !open.until) return null;
  const [host, offer, blocked] = await Promise.all([hostForMember(customerId, open.hostId, now), offerOfHost(db, open.hostId), isBlockedEitherWay(customerId, open.hostId)]);
  if (!host || !offer?.on || blocked || (!onPageOf && (await inACallNow(customerId, now)))) return null;
  const [sent] = await db.select({ message: schema.membershipInvitations.message }).from(schema.membershipInvitations).where(eq(schema.membershipInvitations.inviteId, open.inviteId));
  return { message: sent?.message ?? null, membershipId: open.id, hostId: open.hostId, inviteId: open.inviteId, hostName: host.displayName, handle: host.handle, monthlyCents: monthTotalCents(offer.pricePer15Cents, offer.includedMinutes), currency: offer.currency, minutes: offer.includedMinutes, until: open.until, percentOff: host.priceCurrency === offer.currency ? percentOffOf(offer.pricePer15Cents, host.pricePer15Cents) : null };
}
