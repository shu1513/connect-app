/**
 * Inviting to a membership right after a call (plans/124-invite-after-a-call.md), the founder,
 * 14 December 2026: "The goal is for the customer to see right away the invite while it is still
 * fresh just from the call."
 *
 * Two readings, one for each person:
 *
 * - `inviteAfterCall`: for the host, on the page after a call. Whether she is shown the button
 *   "Invite Sam to your membership", or the line that says Sam is invited already, or nothing.
 * - `invitationToShow`: for the invited person, on any page. Their newest open invitation, which
 *   the website and the app show once in a box in the middle of the screen.
 *
 * Both only read. Inviting itself is `invite` (join.ts), which checks everything again.
 */
import "server-only";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { inTheCallNow } from "@/lib/attendance/load";
import { CLOSE_LATE_SECONDS, OPEN_EARLY_SECONDS } from "@/lib/calls";
import { membershipStanding, type MembershipStanding } from "@/lib/people/people-words";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { hostForMember, invitingFor } from "./access";
import { offerOfHost } from "./offers";
import { roomLeft } from "./room";
import { monthTotalCents } from "./rules";

/** A host who gave the customer this many stars or fewer is not shown the button after that call. (She can still invite from her list of people.) */
export const LOW_STARS = 3;

export type InviteAfterCall = { kind: "invite" } | { kind: "invited"; expiresAt: Date };

/**
 * What the host is shown, from the facts. Plain, so it can be tested on its own.
 *
 * `tookPlace`: the call has started, was not cancelled, and both joined it (the rule `invite`
 * asks of "a call she has had with this person"). `room`: her hours have room for one more member.
 */
export function inviteAfterCallOf(input: { standing: MembershipStanding | null; tookPlace: boolean; oldStop: boolean; blocked: boolean; room: boolean; myStars: number | null }): InviteAfterCall | null {
  if (!input.tookPlace || input.oldStop || input.blocked) return null;
  // Someone she has invited already: said, whatever she rated them since.
  if (input.standing?.kind === "invited") return { kind: "invited", expiresAt: input.standing.expiresAt };
  if (input.standing?.kind !== "invite" || !input.room) return null;
  if (input.myStars !== null && input.myStars <= LOW_STARS) return null;
  return { kind: "invite" };
}

/** For the host of a call, on its page afterwards. `joined`: the accounts that joined the call's room. */
export async function inviteAfterCall(input: { hostId: string; customerId: string; startsAt: Date; cancelled: boolean; joined: ReadonlySet<string>; oldStop: boolean; myStars: number | null; now: Date }): Promise<InviteAfterCall | null> {
  const { hostId, customerId, now } = input;
  const tookPlace = !input.cancelled && input.startsAt <= now && input.joined.has(hostId) && input.joined.has(customerId);
  if (!tookPlace || input.oldStop) return null;
  const [{ canInvite, byCustomer }, blocked] = await Promise.all([invitingFor(hostId), isBlockedEitherWay(hostId, customerId)]);
  const standing = membershipStanding(byCustomer.get(customerId) ?? null, canInvite, now);
  let room = false;
  if (standing?.kind === "invite") {
    const offer = await offerOfHost(db, hostId);
    room = offer !== null && (await roomLeft(db, hostId, now)) >= offer.includedMinutes;
  }
  return inviteAfterCallOf({ standing, tookPlace, oldStop: input.oldStop, blocked, room, myStars: input.myStars });
}

/** An open invitation as the invited person is shown it in the box: who invites, what a month costs and holds, and until when. */
export type InvitationToShow = { membershipId: string; inviteId: string; hostName: string; handle: string; monthlyCents: number; minutes: number; until: Date };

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
 */
export async function invitationToShow(customerId: string, now: Date): Promise<InvitationToShow | null> {
  const [open] = await db
    .select({ id: schema.memberships.id, hostId: schema.memberships.hostId, inviteId: schema.memberships.inviteId, until: schema.memberships.inviteExpiresAt })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.customerId, customerId), eq(schema.memberships.status, "invited"), gt(schema.memberships.inviteExpiresAt, now)))
    .orderBy(desc(schema.memberships.invitedAt))
    .limit(1);
  if (!open?.inviteId || !open.until) return null;
  const [host, offer, blocked] = await Promise.all([hostForMember(customerId, open.hostId, now), offerOfHost(db, open.hostId), isBlockedEitherWay(customerId, open.hostId)]);
  if (!host || !offer?.on || blocked || (await inACallNow(customerId, now))) return null;
  return { membershipId: open.id, inviteId: open.inviteId, hostName: host.displayName, handle: host.handle, monthlyCents: monthTotalCents(offer.pricePer15Cents, offer.includedMinutes), minutes: offer.includedMinutes, until: open.until };
}
