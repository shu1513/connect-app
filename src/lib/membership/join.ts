/**
 * How a membership comes to exist: inviting, taking an invitation back, an invitation running
 * out, "Join", and resuming after a pause (the rulebook's "Inviting", "Joining" and "A paused
 * membership, and resuming").
 *
 * Every step takes the host's calendar lock first (the lock that guards room), then the two
 * people's rows, then the membership, and checks everything again under them. Nothing here asks
 * Stripe: "Join" and "Resume" write the first month down, and the card step that follows is
 * `payNow` in charge.ts.
 */
import { randomUUID } from "node:crypto";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { stoppedSentence } from "@/lib/disputes/stopped-words";
import { and, eq, gt, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Membership, MembershipOffer } from "@/db/schema";
import type { Tx } from "@/lib/payments/operations";
import { canBePaidIn } from "@/lib/payments/pay-way";
import { stripeConfigured } from "@/lib/payments/stripe";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { identityState } from "@/lib/safety/identity";
import { membershipsOnFor, switches } from "@/lib/safety/switches";
import { writeDownMonth } from "./charge";
import { ACCOUNT_PAUSE, queueInvitationOverEmail, queueInvitedEmail } from "./emails";
import { inviteMessageOf } from "./invite-message";
import { agreedMoney, lockCalendar, lockMembership } from "./locks";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { roomLeft, roomLeftForMonth } from "./room";
import { afterTheWait, CARD_STEP_MS, INVITATION_MS, INVITATIONS_PER_PERSON, INVITATIONS_WINDOW_MS, lengthFor, MembershipError, resumeTerms } from "./rules";
import { MEMBERSHIP_WORDING_VERSION } from "./wording";
import { holdCounts } from "@/lib/safety/hold";

const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// What these steps refuse with: the area "membership-refusals" (./refusal-words.ts), each thrown with its entry, so
// that whoever catches it says it in the reader's language (plans/171, part 4, piece 4b).
const NO = MEMBERSHIP_REFUSALS;
const NOT_OPEN = NO.invitationNotOpen;
const NOT_AVAILABLE = NO.notAvailable;
/** What the person agrees to is the wording the page showed them, never one that changed while it was open. */
const STALE_WORDING = NO.wordingChanged;

/**
 * What a customer with a bank dispute is told, as a refusal that knows its sentence: one of the three sentences
 * that stand among what booking refuses with (the area "booking-refusals"; a sentence stands once). A text it does
 * not know is thrown as it came, and is then read in English.
 */
export function stoppedRefusal(text: string): MembershipError {
  const known = stoppedSentence(text);
  return known ? new MembershipError(known.sentence, known.values) : new MembershipError(text);
}

/** The two people's rows, locked in one order (the way a profile decision locks a person). */
export async function lockPeople(tx: Tx, ids: string[]): Promise<Map<string, { pausedAt: Date | null; closedAt: Date | null }>> {
  const rows = await tx
    .select({ id: schema.user.id, pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt })
    .from(schema.user)
    .where(inArray(schema.user.id, [...new Set(ids)]))
    .orderBy(schema.user.id)
    .for("no key update");
  return new Map(rows.map((row) => [row.id, row]));
}

/**
 * Everything a new promise between these two needs (an invitation, a joining, a resuming, a
 * renewal switched back on): both accounts active, no block either way, the host approved and
 * able to be paid, her membership switched on, the founder's switch covering her, and her
 * "confirmed ID only" rule met. Throws a plain sentence if not; returns the host's membership.
 * The caller holds the host's calendar lock.
 */
/**
 * A customer with a chargeback cannot make a NEW agreement to pay (plans/47-bank-disputes.md, decision 9). Asked in
 * the steps that write one: joining, resuming, switching renewals back on. Not part of `mustBeOpen`, which steps
 * that carry an existing agreement on also go through (a host who withdraws an offer of less time).
 */
export async function mustBeFreeToAgree(tx: Tx, customerId: string, opts: { forTheHost?: boolean; /** The refusal in the phone app's sentence (plans/45-phone-apps/09a, decision 5). The stop itself is the same. */ forApp?: boolean } = {}): Promise<void> {
  const stopped = await whyNoNewPayment(tx, customerId, { forApp: opts.forApp === true });
  // The host is told no more than for anything else that stands in the way.
  if (stopped) throw opts.forTheHost ? new MembershipError(NO.renewalNotBack) : stoppedRefusal(stopped);
}

export async function mustBeOpen(tx: Tx, hostId: string, customerId: string, opts: { forTheHost?: boolean; /** Something new begins: an invitation, a joining, a resuming. A host on hold takes none (plans/179, part 3). */ begins?: boolean } = {}): Promise<MembershipOffer> {
  const people = await lockPeople(tx, [hostId, customerId]);
  const host = people.get(hostId);
  const customer = people.get(customerId);
  // A block looks, from here, exactly like anything else that stands in the way.
  if (!host || !customer || host.pausedAt || host.closedAt || customer.pausedAt || customer.closedAt || (await isBlockedEitherWay(hostId, customerId, tx))) {
    throw new MembershipError(opts.forTheHost ? NO.cannotBecomeMember : NOT_AVAILABLE);
  }
  if (!(await membershipsOnFor(hostId, tx))) throw new MembershipError(NO.notOpenNow);
  const [profile] = await tx.select({ status: schema.hostProfiles.status, pricePer15Cents: schema.hostProfiles.pricePer15Cents, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt, country: schema.hostProfiles.country }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const [settings] = await tx.select({ payoutsReady: schema.hostSettings.payoutsReady, verifiedOnly: schema.hostSettings.verifiedOnly }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId));
  if (!profile || profile.status !== "approved" || profile.pricePer15Cents <= 0 || !settings?.payoutsReady || !stripeConfigured()) {
    throw new MembershipError(opts.forTheHost ? NO.hostNotReady : NOT_AVAILABLE);
  }
  // A host who is paused for missed calls takes no new member, and nobody resumes with her (plans/99-host-misses-calls.md, rule 10).
  // A host on hold (plans/179, part 3) takes no new member either. But nothing her members have is touched: a
  // member who keeps his membership, or an offer of more or less time, is not something new (the founder: a hold
  // must cost her no member).
  if (profile.callsPausedAt || (opts.begins && (await holdCounts(tx, profile.onHoldAt)))) throw new MembershipError(opts.forTheHost ? NO.youNotTakingCalls : NO.hostNotTakingCalls);
  const [offer] = await tx.select().from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, hostId));
  if (!offer || !offer.on) throw new MembershipError(opts.forTheHost ? NO.switchOnFirst : NO.hostNotOffering);
  // A membership in a money her country of today cannot be paid in is not one she offers (plans/182, part 11). A
  // move switches such a membership off in its own step, so this is never reached; if it ever is, nothing new is
  // promised in it, and no month is tried that could not be written.
  if (!canBePaidIn(profile.country, offer.currency)) throw new MembershipError(opts.forTheHost ? NO.switchOnFirst : NO.hostNotOffering);
  if (settings.verifiedOnly && !(await identityState(customerId, tx)).passed) {
    throw new MembershipError(opts.forTheHost ? NO.personIdNeeded : NO.idNeeded);
  }
  return offer;
}

/**
 * Whether the two have had a call with this host as the host: one that has started, was not cancelled, and that both
 * joined. (Until 14 December 2026 its booked end had to have passed. The founder asked for inviting right after a
 * call, and a call the two leave early is over for them before its booked end: plans/124-invite-after-a-call.md.)
 */
async function hadACall(tx: Tx, hostId: string, customerId: string, now: Date): Promise<boolean> {
  const joined = (who: string) => sql`exists (select 1 from ${schema.attendanceEvents} a where a.call_id = ${schema.calls.id} and a.type = 'participant_joined' and a.participant_identity = ${who})`;
  const [call] = await tx
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .innerJoin(schema.bookings, eq(schema.bookings.callId, schema.calls.id))
    .where(and(eq(schema.calls.hostId, hostId), eq(schema.calls.customerId, customerId), ne(schema.bookings.source, "admin"), isNull(schema.calls.cancelledAt), lte(schema.calls.startsAt, now), joined(hostId), joined(customerId)))
    .limit(1);
  return Boolean(call);
}

/**
 * An invitation that ends without a joining: its membership row is closed (this person was never
 * a member, so there is nothing to clean up and nothing to announce as "ended"), the invitation's
 * line says how, and its place is free. The caller holds the calendar lock and the membership.
 *
 * "declined": the invited person pressed "Decline" (plans/195-invite-with-a-message.md). Nobody is written to about
 * it: they did it themselves, and the host is sent no email about a "no" (her list shows the button to invite again).
 */
export async function endInvitation(tx: Tx, membership: Membership, how: "taken_back" | "ran_out" | "declined", now: Date): Promise<void> {
  if (membership.status !== "invited") return;
  const [endedBy, endedReason] = how === "ran_out" ? ["connect", "the invitation ran out"] : how === "declined" ? ["member", "the invitation was declined"] : ["host", "the invitation was taken back"];
  await tx.update(schema.memberships).set({ status: "ended", endedAt: now, endedBy, endedReason, cleanupDoneAt: now, updatedAt: now }).where(eq(schema.memberships.id, membership.id));
  if (membership.inviteId) {
    await tx.update(schema.membershipInvitations).set({ outcome: how }).where(and(eq(schema.membershipInvitations.inviteId, membership.inviteId), eq(schema.membershipInvitations.outcome, "open")));
    if (how !== "declined") await queueInvitationOverEmail(tx, membership, membership.inviteId, how);
  }
}

/**
 * The host invites someone she has had a call with, to her membership as it stands now. The
 * invitation holds a place of that size for 24 hours. Inviting someone who already has an open
 * invitation makes a new one: the old link stops working.
 *
 * `message`: the few words she sends with it, as she typed them (./invite-message.ts). One that is too long or
 * holds a word messages do not allow refuses the invitation whole, before anything is locked; so does any message
 * while messages between hosts and customers are switched off.
 */
export async function invite(input: { hostId: string; customerId: string; now: Date; message?: unknown }): Promise<{ membershipId: string; inviteId: string; expiresAt: Date }> {
  const { hostId, customerId, now } = input;
  if (hostId === customerId) throw new MembershipError(NO.inviteYourself);
  const message = inviteMessageOf(input.message);
  return db.transaction(async (tx) => {
    // Her own words are a message from a host to a customer: with the founder's switch "No messages between hosts
    // and customers" on, they do not go. The invitation itself still can, without them.
    if (message !== null && (await switches(tx)).conversationsOff) throw new MembershipError(NO.inviteMessageOff);
    await lockCalendar(tx, hostId);
    const offer = await mustBeOpen(tx, hostId, customerId, { forTheHost: true, begins: true });
    if (!(await hadACall(tx, hostId, customerId, now))) throw new MembershipError(NO.inviteAfterCall);
    const [live] = await tx.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.customerId, customerId), ne(schema.memberships.status, "ended"))).for("update");
    if (live && live.status === "paused") throw new MembershipError(NO.pausedMember);
    if (live && live.status !== "invited") throw new MembershipError(NO.alreadyMember);
    const [sent] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.membershipInvitations)
      .where(and(eq(schema.membershipInvitations.hostId, hostId), eq(schema.membershipInvitations.customerId, customerId), gt(schema.membershipInvitations.sentAt, new Date(now.getTime() - INVITATIONS_WINDOW_MS))));
    if (sent.n >= INVITATIONS_PER_PERSON) throw new MembershipError(NO.invitedTooOften, { times: INVITATIONS_PER_PERSON });
    // Room for someone new: the host's hours, less everything already promised (an invitation being renewed is not counted twice).
    const room = await roomLeft(tx, hostId, now, live?.id);
    if (room < offer.includedMinutes) {
      throw new MembershipError(NO.noRoomToInvite, { ...lengthFor("need", offer.includedMinutes), ...lengthFor("free", Math.max(room, 0)) });
    }

    const inviteId = randomUUID();
    const expiresAt = new Date(now.getTime() + INVITATION_MS);
    const invitation = { inviteId, invitedAt: now, inviteExpiresAt: expiresAt, inviteOfferVersion: offer.version, inviteMinutes: offer.includedMinutes, updatedAt: now };
    let membership: Membership;
    if (live) {
      // The old link stops working.
      if (live.inviteId) await tx.update(schema.membershipInvitations).set({ outcome: "replaced" }).where(and(eq(schema.membershipInvitations.inviteId, live.inviteId), eq(schema.membershipInvitations.outcome, "open")));
      [membership] = await tx.update(schema.memberships).set(invitation).where(eq(schema.memberships.id, live.id)).returning();
    } else {
      [membership] = await tx.insert(schema.memberships).values({ hostId, customerId, status: "invited", ...invitation }).returning();
    }
    await tx.insert(schema.membershipInvitations).values({ hostId, customerId, membershipId: membership.id, inviteId, sentAt: now, message });
    await queueInvitedEmail(tx, membership, { inviteId, pricePer15Cents: offer.pricePer15Cents, currency: offer.currency, minutes: offer.includedMinutes, expiresAt, message });
    return { membershipId: membership.id, inviteId, expiresAt };
  });
}

/**
 * The host takes an invitation back, until it is accepted.
 *
 * `inviteId`, where it is given: the one invitation the button was shown for. A new invitation to the same person can
 * be written into the same row, so it is compared here, with the row locked: if another invitation has taken its
 * place meanwhile, nothing is taken back. (The phone app passes it; the website's form names the row alone, as before.)
 */
export async function takeBackInvitation(input: { hostId: string; membershipId: string; inviteId?: string | null; now: Date }): Promise<void> {
  await db.transaction(async (tx) => {
    await lockCalendar(tx, input.hostId);
    const membership = await lockMembership(tx, input.membershipId).catch(() => null);
    if (!membership || membership.hostId !== input.hostId) throw new MembershipError(NO.invitationNotFound);
    if (membership.status !== "invited" || (input.inviteId !== undefined && membership.inviteId !== input.inviteId)) throw new MembershipError(NO.invitationAnswered);
    await endInvitation(tx, membership, "taken_back", input.now);
  });
}

/**
 * The invited person says no: "Decline" in the invitation's box (plans/195-invite-with-a-message.md). The invitation
 * ends at once and its place is free. Only their own, and only the one the button was shown for: a newer invitation
 * from the same host, written into the same row, is never ended by an older box.
 */
export async function declineInvitation(input: { customerId: string; inviteId: string; now: Date }): Promise<void> {
  if (!IS_ID.test(input.inviteId)) throw new MembershipError(NO.invitationNotFound);
  const [found] = await db
    .select({ id: schema.memberships.id, hostId: schema.memberships.hostId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.inviteId, input.inviteId.toLowerCase()), eq(schema.memberships.customerId, input.customerId)));
  if (!found) throw new MembershipError(NO.invitationNotFound);
  await db.transaction(async (tx) => {
    await lockCalendar(tx, found.hostId);
    const membership = await lockMembership(tx, found.id);
    if (membership.customerId !== input.customerId) throw new MembershipError(NO.invitationNotFound);
    if (membership.status !== "invited" || membership.inviteId !== input.inviteId.toLowerCase()) throw new MembershipError(NO.invitationAnswered);
    // One whose 24 hours are over is not declined: it runs out, as it would have, and both are told as for any that ran out.
    if (!membership.inviteExpiresAt || membership.inviteExpiresAt <= input.now) throw new MembershipError(NO.invitationAnswered);
    await endInvitation(tx, membership, "declined", input.now);
  });
}

/** For the helper: invitations whose 24 hours are over end by themselves, and both are told. */
export async function runInvitations(now: Date): Promise<void> {
  const over = await db
    .select({ id: schema.memberships.id, hostId: schema.memberships.hostId })
    .from(schema.memberships)
    .where(and(eq(schema.memberships.status, "invited"), lte(schema.memberships.inviteExpiresAt, now)))
    .limit(100);
  for (const row of over) {
    await db
      .transaction(async (tx) => {
        await lockCalendar(tx, row.hostId);
        const membership = await lockMembership(tx, row.id);
        if (membership.status === "invited" && membership.inviteExpiresAt && membership.inviteExpiresAt <= now) await endInvitation(tx, membership, "ran_out", now);
      })
      .catch((error) => console.error(`[membership] could not end invitation ${row.id} that ran out; will retry`, error));
  }
}

/** The month a joining or resuming request already made, if this request was sent before (a button pressed twice). */
async function alreadyAsked(tx: Tx, requestId: string, membershipId: string): Promise<{ membershipId: string; monthId: string } | null> {
  const [agreement] = await tx.select().from(schema.membershipAgreements).where(eq(schema.membershipAgreements.requestId, requestId));
  if (!agreement) return null;
  if (agreement.membershipId !== membershipId) throw new MembershipError(NO.openAgain);
  const [month] = await tx.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(eq(schema.membershipMonths.originKey, `agreement:${agreement.id}`));
  if (!month) throw new MembershipError(NO.openAgain);
  return { membershipId, monthId: month.id };
}

/**
 * The agreement, the membership's new period and its first month, in one step: what "Join" and
 * "Resume" have in common. The place becomes the membership's for the card step, which has the
 * same short time limit a booking's card step has.
 */
async function agreeAndStart(
  tx: Tx,
  membership: Membership,
  offer: MembershipOffer,
  kind: "joined" | "resumed",
  requestId: string,
  now: Date,
  /** The price and the time agreed to. The host's own, unless a resume after a pause with an account keeps the member's (plans/55). */
  terms: { pricePer15Cents: number; includedMinutes: number } = offer,
): Promise<{ membershipId: string; monthId: string }> {
  const [last] = await tx.select({ number: sql<number>`coalesce(max(${schema.membershipMonths.number}), 0)::int` }).from(schema.membershipMonths).where(eq(schema.membershipMonths.membershipId, membership.id));
  const [agreement] = await tx
    .insert(schema.membershipAgreements)
    // (What is agreed to is in the money of the host's member price: plans/182, part 7.)
    .values({ membershipId: membership.id, requestId, kind, offerVersion: offer.version, pricePer15Cents: terms.pricePer15Cents, currency: offer.currency, minutes: terms.includedMinutes, cardWordingVersion: MEMBERSHIP_WORDING_VERSION, firstMonthNumber: last.number + 1, at: now })
    .returning();
  const [started] = await tx
    .update(schema.memberships)
    // The period goes up once per joining or resuming, so work left over from before can never touch this one.
    .set({ status: "joining", period: membership.period + 1, ownPricePer15Cents: terms.pricePer15Cents, ownMinutes: terms.includedMinutes, agreementId: agreement.id, memberStoppedAt: null, hostStoppedAt: null, offerStoppedAt: null, updatedAt: now })
    .where(eq(schema.memberships.id, membership.id))
    .returning();
  const month = await writeDownMonth(tx, started, { originKey: `agreement:${agreement.id}`, agreementId: agreement.id, pricePer15Cents: terms.pricePer15Cents, includedMinutes: terms.includedMinutes, cardStepExpiresAt: new Date(now.getTime() + CARD_STEP_MS) }, now);
  return { membershipId: membership.id, monthId: month.id };
}

/**
 * "Join": the invited person pressed the button with the box ticked, before the invitation's 24
 * hours were over. `requestId` was made when the page was drawn, so a second press gets the month
 * the first one made. `wordingVersion` is the version of the sentences the page showed. Returns
 * the month to pay (charge.ts, `payNow`).
 */
export async function join(input: { customerId: string; inviteId: string; requestId: string; agreed: boolean; wordingVersion: string; /** Asked from the phone app: only the words of a refusal for a bank dispute differ. */ fromApp?: boolean; now: Date }): Promise<{ membershipId: string; monthId: string }> {
  const { customerId } = input;
  if (!IS_ID.test(input.inviteId) || !IS_ID.test(input.requestId)) throw new MembershipError(NOT_OPEN);
  // Ids are compared as the database stores them.
  const inviteId = input.inviteId.toLowerCase();
  const requestId = input.requestId.toLowerCase();
  if (!input.agreed) throw new MembershipError(NO.tickToJoin);
  return db.transaction(async (tx) => {
    // Found by the link's own id, and only for the person it was sent to. Someone else's and one that does not exist look the same.
    const [found] = await tx
      .select({ id: schema.membershipInvitations.membershipId, hostId: schema.membershipInvitations.hostId })
      .from(schema.membershipInvitations)
      .where(and(eq(schema.membershipInvitations.inviteId, inviteId), eq(schema.membershipInvitations.customerId, customerId)));
    if (!found) throw new MembershipError(NOT_OPEN);
    await lockCalendar(tx, found.hostId);
    const before = await alreadyAsked(tx, requestId, found.id);
    if (before) return before;
    if (input.wordingVersion !== MEMBERSHIP_WORDING_VERSION) throw new MembershipError(STALE_WORDING);
    const offer = await mustBeOpen(tx, found.hostId, customerId, { begins: true });
    await mustBeFreeToAgree(tx, customerId, { forApp: input.fromApp });
    const membership = await lockMembership(tx, found.id);
    const now = afterTheWait(input.now);
    if (membership.status !== "invited" || membership.inviteId !== inviteId) throw new MembershipError(NOT_OPEN);
    // The 24 hours are checked here too, so a late helper never lets an old invitation through.
    if (!membership.inviteExpiresAt || membership.inviteExpiresAt <= now) throw new MembershipError(NO.invitationRanOut);
    // An invitation is for the membership as it stood. (A change takes open invitations back; this is the safety net.)
    if (offer.version !== membership.inviteOfferVersion) throw new MembershipError(NOT_OPEN);
    // The invitation kept a place by her usual week. The month that starts now must have its hours too (plans/191,
    // rule 1): nobody joins, and pays, while she has taken its dates off. (The invitation itself is left out of the count.)
    if ((await roomLeftForMonth(tx, found.hostId, now, now, membership.id)) < offer.includedMinutes) throw new MembershipError(NO.noRoomToResume);
    const started = await agreeAndStart(tx, membership, offer, "joined", requestId, now);
    await tx.update(schema.membershipInvitations).set({ outcome: "accepted" }).where(eq(schema.membershipInvitations.inviteId, inviteId));
    return started;
  });
}

/**
 * "Resume membership": joining again without an invitation. Everything joining needs, the host's
 * membership as it is now (`offerVersion` is the version the page showed, so nobody agrees to
 * terms they did not see), a new agreement, and room for one more member now.
 */
/**
 * Could this paused membership be resumed this minute (plans/191, rule 3)? Everything "Resume" checks that does not
 * depend on what the person's page showed: both accounts and her membership are open, the person may make a new
 * agreement to pay, a pause with an account is settled, and a month that starts now has room for the time they come
 * back with, by the hours that really stand on her calendar. The locks are taken in the order "Resume" takes them
 * (the caller holds her calendar's lock when it goes on to write). The membership, locked; null when it cannot be resumed.
 */
export async function couldResume(tx: Tx, of: { id: string; hostId: string; customerId: string }, now: Date): Promise<Membership | null> {
  try {
    const offer = await mustBeOpen(tx, of.hostId, of.customerId, { begins: true });
    await mustBeFreeToAgree(tx, of.customerId);
    const membership = await lockMembership(tx, of.id);
    if (membership.status !== "paused" || membership.customerId !== of.customerId || membership.hostId !== of.hostId) return null;
    if (membership.pausedReason === ACCOUNT_PAUSE && !membership.cleanupDoneAt) return null;
    const terms = resumeTerms(membership, offer, (await agreedMoney(tx, membership)) === offer.currency);
    return (await roomLeftForMonth(tx, of.hostId, now, now, of.id)) >= terms.includedMinutes ? membership : null;
  } catch (error) {
    if (error instanceof MembershipError) return null;
    throw error;
  }
}

export async function resume(input: {
  customerId: string;
  membershipId: string;
  requestId: string;
  agreed: boolean;
  offerVersion: number;
  wordingVersion: string;
  /** The price and the time the page showed beside the box. They no longer follow from the host's offer alone (plans/55), so they are checked for themselves. */
  shown?: { pricePer15Cents: number; includedMinutes: number };
  /** Asked from the phone app: only the words of a refusal for a bank dispute differ. */
  fromApp?: boolean;
  now: Date;
}): Promise<{ membershipId: string; monthId: string }> {
  const { customerId } = input;
  if (!IS_ID.test(input.membershipId) || !IS_ID.test(input.requestId)) throw new MembershipError(NO.notFound);
  const membershipId = input.membershipId.toLowerCase();
  const requestId = input.requestId.toLowerCase();
  if (!input.agreed) throw new MembershipError(NO.tickToResume);
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ hostId: schema.memberships.hostId }).from(schema.memberships).where(and(eq(schema.memberships.id, membershipId), eq(schema.memberships.customerId, customerId)));
    if (!found) throw new MembershipError(NO.notFound);
    await lockCalendar(tx, found.hostId);
    const before = await alreadyAsked(tx, requestId, membershipId);
    if (before) return before;
    if (input.wordingVersion !== MEMBERSHIP_WORDING_VERSION) throw new MembershipError(STALE_WORDING);
    const offer = await mustBeOpen(tx, found.hostId, customerId, { begins: true });
    await mustBeFreeToAgree(tx, customerId, { forApp: input.fromApp });
    const membership = await lockMembership(tx, membershipId);
    const now = afterTheWait(input.now);
    if (membership.status !== "paused") throw new MembershipError(membership.status === "ended" ? NO.endedNoResume : NO.notPaused);
    // Paused with an account (plans/53): the month that was paid for is settled first (calls cancelled, unused time
    // owed back). A new month must not start before that, or what is owed back could be taken for expired.
    if (membership.pausedReason === ACCOUNT_PAUSE && !membership.cleanupDoneAt) throw new MembershipError(NO.stillSettling);
    // What the person agrees to is the membership the page showed them, never one the host changed in the meantime.
    if (offer.version !== input.offerVersion) throw new MembershipError(NO.hostChangedIt);
    // The price and the time they come back with: the host's membership as it is now, or, after a pause with an
    // account, their own (plans/55). The page showed the same, from the same rule.
    // (Never their own price across two moneys, plans/182, part 11: then it is her membership as it is now.)
    const terms = resumeTerms(membership, offer, (await agreedMoney(tx, membership)) === offer.currency);
    // What the person agrees to is what the page showed them. A page left open from before (another pause, another
    // price of their own) may show other terms than they would get now, though the host changed nothing.
    if (input.shown && (input.shown.pricePer15Cents !== terms.pricePer15Cents || input.shown.includedMinutes !== terms.includedMinutes)) {
      throw new MembershipError(NO.termsChanged);
    }
    // Room for a month that starts now, with the hours that really stand on her calendar in it (plans/191, rule 1).
    const room = await roomLeftForMonth(tx, found.hostId, now, now, membershipId);
    if (room < terms.includedMinutes) throw new MembershipError(NO.noRoomToResume);
    return agreeAndStart(tx, membership, offer, "resumed", requestId, now, terms);
  });
}
