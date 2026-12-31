/**
 * Who may see what of a membership. Every page and every action of the later parts asks here
 * first, and nothing else decides it.
 *
 * Each function answers "not found" (null, or false) in the same way for something that belongs
 * to someone else and for something that does not exist, so nobody can find out which it is.
 */
import { and, desc, eq, gt, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipMonth, MembershipOffer } from "@/db/schema";
import { handleShapeProblem, tidyHandle } from "@/lib/profiles/handles";
import { membershipsOnFor } from "@/lib/safety/switches";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type HostForMember = {
  userId: string;
  handle: string;
  displayName: string;
  about: string;
  /** The regular price per 15 minutes, shown beside the member price. */
  pricePer15Cents: number;
  /** The money of her price (plans/182-a-hosts-own-currency.md). */
  priceCurrency: string;
  /** False while the host's page is not live (her last confirmed account was taken off, say): it can be looked at, but nothing new can be booked. */
  canBook: boolean;
  /** True while the host is paused for missed calls (plans/99-host-misses-calls.md): `canBook` is false then, and the pages say this in place of "her page is being checked". */
  notTakingCalls: boolean;
  /** The host's cancelling rule, shown on her page. */
  freeCancelMinutes: number;
  /** The codes of the languages she can hold a call in, as on her public page (plans/34-host-languages.md). */
  languages: string[];
};

/**
 * For her page while she is not taking calls (plans/155-away-pause-invitation-and-note.md, rule 6a): the end of
 * this member's running, paid month, when whatever he has not used goes back to his card. Null for anyone else:
 * no such month, nothing left in it, or she takes calls again.
 */
export async function unusedGoesBackAt(viewerId: string, hostId: string, now: Date = new Date()): Promise<Date | null> {
  const [row] = await db
    .select({ endsAt: schema.membershipMonths.endsAt })
    .from(schema.memberships)
    .innerJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.memberships.hostId))
    .where(
      and(
        eq(schema.memberships.hostId, hostId),
        eq(schema.memberships.customerId, viewerId),
        eq(schema.memberships.status, "active"),
        eq(schema.membershipMonths.status, "running"),
        isNotNull(schema.membershipMonths.hostCallsPausedAt),
        isNotNull(schema.hostProfiles.callsPausedAt),
        gt(schema.membershipMonths.endsAt, now),
        gt(schema.membershipMonths.freeCents, 0),
      ),
    )
    .limit(1);
  return row?.endsAt ?? null;
}

/**
 * The way a member or an invited person reaches a host whose page is hidden from the public.
 * (The public reader, `publicProfile`, is not loosened: it still shows a hidden page to nobody.)
 * Null for anyone who is neither, for a suspended or declined host, and for a closed account.
 */
export async function hostForMember(viewerId: string, hostId: string, now: Date = new Date(), /** The step that asks, when it asks inside one (so it needs no second connection). */ reader: Pick<typeof db, "select"> = db): Promise<HostForMember | null> {
  const [link] = await reader
    .select({ status: schema.memberships.status, since: schema.memberships.since, inviteExpiresAt: schema.memberships.inviteExpiresAt, cardStepExpiresAt: schema.membershipMonths.cardStepExpiresAt })
    .from(schema.memberships)
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    .where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.customerId, viewerId), ne(schema.memberships.status, "ended")))
    .limit(1);
  if (!link) return null;
  // Someone who was never a member yet: the invitation opens the page for its 24 hours, and a "Join"
  // for its card step, also when the helper has not closed either yet.
  if (link.status === "invited" && !(link.inviteExpiresAt && link.inviteExpiresAt > now)) return null;
  if (link.status === "joining" && !link.since && !(link.cardStepExpiresAt && link.cardStepExpiresAt > now)) return null;
  const [row] = await reader
    .select({ userId: schema.hostProfiles.userId, handle: schema.hostProfiles.handle, displayName: schema.hostProfiles.displayName, about: schema.hostProfiles.about, pricePer15Cents: schema.hostProfiles.pricePer15Cents, priceCurrency: schema.hostProfiles.priceCurrency, status: schema.hostProfiles.status, callsPausedAt: schema.hostProfiles.callsPausedAt, languages: schema.hostProfiles.languages, freeCancelMinutes: schema.hostSettings.freeCancelMinutes })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .where(and(eq(schema.hostProfiles.userId, hostId), inArray(schema.hostProfiles.status, ["approved", "pending"]), isNull(schema.user.closedAt), isNull(schema.user.pausedAt)));
  if (!row) return null;
  return { userId: row.userId, handle: row.handle, displayName: row.displayName, about: row.about, pricePer15Cents: row.pricePer15Cents, priceCurrency: row.priceCurrency, canBook: row.status === "approved" && !row.callsPausedAt, notTakingCalls: Boolean(row.callsPausedAt), freeCancelMinutes: row.freeCancelMinutes ?? 0, languages: row.languages };
}

/**
 * The same, by the handle in a page's address: how the host's page and her booking page open for
 * a member (or an invited person) when the page is hidden from the public. Null for everyone
 * else, exactly as for a handle that does not exist.
 */
export async function hostForMemberByHandle(viewerId: string, typedHandle: string, now: Date = new Date()): Promise<HostForMember | null> {
  const handle = tidyHandle(typedHandle);
  if (handleShapeProblem(handle)) return null;
  const [found] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.handle, handle));
  return found ? hostForMember(viewerId, found.userId, now) : null;
}

/**
 * An open invitation, for the person it was sent to and nobody else, by the id its link carries.
 * `expired` says its 24 hours are over (the page then says so; "Join" would be refused anyway).
 */
export async function invitationFor(viewerId: string, inviteId: string, now: Date = new Date()): Promise<{ membership: Membership; offer: MembershipOffer; host: HostForMember; expired: boolean; /** The few words the host sent with it, or null (plans/195-invite-with-a-message.md). */ message: string | null } | null> {
  if (!IS_ID.test(inviteId)) return null;
  const [membership] = await db.select().from(schema.memberships).where(and(eq(schema.memberships.inviteId, inviteId), eq(schema.memberships.customerId, viewerId), eq(schema.memberships.status, "invited")));
  if (!membership) return null;
  const [offer] = await db.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, membership.hostId));
  const expired = !membership.inviteExpiresAt || membership.inviteExpiresAt <= now;
  // (Read as of the invitation's own time, so that a link whose 24 hours are over can still say so.)
  const host = await hostForMember(viewerId, membership.hostId, expired ? new Date(0) : now);
  if (!offer || !host) return null;
  const [sent] = await db.select({ message: schema.membershipInvitations.message }).from(schema.membershipInvitations).where(eq(schema.membershipInvitations.inviteId, membership.inviteId ?? inviteId));
  return { membership, offer, host, expired, message: sent?.message ?? null };
}

/**
 * What became of an invitation whose link no longer opens: for the person it was sent to and nobody
 * else. So an old link can say "this invitation is no longer open" instead of "not found", and
 * never opens a newer invitation. Null for someone else's link and for one that does not exist.
 */
export async function oldInvitationFor(viewerId: string, inviteId: string): Promise<{ outcome: string } | null> {
  if (!IS_ID.test(inviteId)) return null;
  const [found] = await db
    .select({ outcome: schema.membershipInvitations.outcome })
    .from(schema.membershipInvitations)
    .where(and(eq(schema.membershipInvitations.inviteId, inviteId.toLowerCase()), eq(schema.membershipInvitations.customerId, viewerId)));
  return found ?? null;
}

/**
 * A person's own live membership with the host whose handle an address carries, and that host's
 * name: for the joining page, which must still say what became of a payment when the host's page
 * is closed to this person again (a card step whose time has just run out). Their own only: null
 * for anyone who has no membership with that host, exactly as for a handle that does not exist.
 */
export async function ownMembershipByHandle(viewerId: string, typedHandle: string): Promise<{ membership: Membership; hostName: string; handle: string } | null> {
  const handle = tidyHandle(typedHandle);
  if (handleShapeProblem(handle)) return null;
  const [found] = await db
    .select({ membership: schema.memberships, hostName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle })
    .from(schema.memberships)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.memberships.hostId))
    .where(and(eq(schema.hostProfiles.handle, handle), eq(schema.memberships.customerId, viewerId), ne(schema.memberships.status, "ended")))
    .orderBy(desc(schema.memberships.createdAt))
    .limit(1);
  return found ?? null;
}

/** One membership with its months, the newest first, for its member only. */
export async function membershipFor(viewerId: string, membershipId: string): Promise<{ membership: Membership; months: MembershipMonth[] } | null> {
  if (!IS_ID.test(membershipId)) return null;
  const [membership] = await db.select().from(schema.memberships).where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.customerId, viewerId)));
  if (!membership) return null;
  const months = await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.membershipId, membershipId)).orderBy(desc(schema.membershipMonths.number));
  return { membership, months };
}

/** Every membership a person has or had as a member, for "My account". */
export async function membershipsOf(viewerId: string): Promise<Membership[]> {
  return db.select().from(schema.memberships).where(eq(schema.memberships.customerId, viewerId)).orderBy(desc(schema.memberships.createdAt));
}

/** A host's own members and invitations (everything that has not ended), each with its current month if it has one, for her member list. (Months of earlier periods and ended memberships are not here; the pages of part three read those on their own.) */
export async function membersOfHost(hostId: string): Promise<Array<{ membership: Membership; month: MembershipMonth | null }>> {
  return db
    .select({ membership: schema.memberships, month: schema.membershipMonths })
    .from(schema.memberships)
    .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
    .where(and(eq(schema.memberships.hostId, hostId), ne(schema.memberships.status, "ended")))
    .orderBy(schema.memberships.createdAt);
}

/**
 * For "People I have talked to", as a host: whether she can invite anyone right now (her
 * membership is switched on and memberships are open for her), and where each person she has a
 * membership or an invitation with stands. Only her own; keyed by the other person.
 */
export async function invitingFor(hostId: string): Promise<{ canInvite: boolean; byCustomer: Map<string, Membership> }> {
  const [offer] = await db.select({ on: schema.membershipOffers.on }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId));
  const links = await db.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), ne(schema.memberships.status, "ended")));
  return { canInvite: Boolean(offer?.on) && (await membershipsOnFor(hostId)), byCustomer: new Map(links.map((link) => [link.customerId, link])) };
}

async function monthOf(viewerId: string, monthId: string): Promise<MembershipMonth | null> {
  if (!IS_ID.test(monthId)) return null;
  const [row] = await db
    .select({ month: schema.membershipMonths })
    .from(schema.membershipMonths)
    .innerJoin(schema.memberships, eq(schema.memberships.id, schema.membershipMonths.membershipId))
    .where(and(eq(schema.membershipMonths.id, monthId), eq(schema.memberships.customerId, viewerId)));
  return row?.month ?? null;
}

/**
 * May this person start or confirm this month's payment, or be given its secret? Only the member,
 * and only while the month may still be paid.
 */
export async function mayPay(viewerId: string, monthId: string, now: Date = new Date()): Promise<boolean> {
  const month = await monthOf(viewerId, monthId);
  if (!month || month.status !== "to_pay" || month.endedHow || month.problem) return false;
  // Not after the card step's time or the 7 days are over, also when the helper has not been by yet.
  return !(month.cardStepExpiresAt && month.cardStepExpiresAt <= now) && !(month.giveUpAt && month.giveUpAt <= now);
}

/**
 * May this person see or refresh this month's outcome? The member, always, also after the payment
 * step has closed (so the page can say what became of it). Returns the month, or null.
 */
export async function maySeePayment(viewerId: string, monthId: string): Promise<MembershipMonth | null> {
  return monthOf(viewerId, monthId);
}
