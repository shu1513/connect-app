/**
 * What the page after a call shows, its results, read once for the website's page
 * (/calls/[id]/results) and for the phone app (plans/45-phone-apps/10-after-a-call.md, decision 1):
 * the times, every payment of the call with what was held, charged and given back and when the
 * money is taken, where the rating stands, the follow box, the host's note, how the call ended,
 * and whether the customer may book again. It only reads.
 *
 * Not read here, because the phone app does not get them and the website's page asks their own
 * functions: the host's project, a tip, and "Write to". (The refund request is read here, because
 * what will be taken for a charge depends on its answer. What the page and the app say about a
 * refund is read from this reading in refund.ts; the app is sent it from an address of its own.)
 */
import "server-only";
import { and, asc, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Payment } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { followEmailsOf } from "@/lib/follows/emails";
import { asksForOnline, followingOf, followStillToCome, hasBlocked } from "@/lib/follows/follows";
import { followEmailsOn } from "@/lib/follows/rules";
import { inviteAfterCall } from "@/lib/membership/after-call";
import { MEMBER_PART } from "@/lib/membership/part-call";
import { isFrozen } from "@/lib/membership/rules";
import { callForViewer } from "@/lib/payments/access";
import { owedFor } from "@/lib/payments/owed";
import { recordCentsFrom } from "@/lib/refunds/requests";
import { paymentsOfCall } from "@/lib/payments/own";
import { minChargeOf } from "@/lib/payments/pricing";
import { moneyTiming } from "@/lib/payments/rules";
import { isDecided, moneyPlan } from "@/lib/payments/take";
import { notesWith } from "@/lib/people/call-notes";
import { publicProfile } from "@/lib/profiles/profiles";
import { myRatingGiven, ratingViewOf } from "@/lib/ratings/ratings";
import { callIsOver, ratingDeadline } from "@/lib/ratings/rules";
import { answeredByItself } from "@/lib/quality-member/words";
import { needsAnAnswer, requestViewOf } from "@/lib/refunds/requests";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import { END_WORDS, endMoneyFor } from "./end-words";
import { holdCounts } from "@/lib/safety/hold";

/** One payment of the call (its own, or one for time added during it), with what its receipt is written from. */
export type ResultsReceipt = {
  payment: Payment;
  refunds: Array<typeof schema.refunds.$inferSelect>;
  /** For a payment from a membership: what of it is owed back to the member's card. */
  toCard: Array<typeof schema.membershipRefunds.$inferSelect>;
  /** The payment's month is frozen by a bank dispute. */
  monthFrozen: boolean;
  /** A refund request on this call still waits for the host's answer. */
  awaitsAnswer: boolean;
  /** The payment's month was charged in the host's name, and the host has collected it: the call's time counts as collected (plans/78, piece 5d). */
  monthCollected: boolean;
  /** Null for the call's own payment. Otherwise the minutes this payment was asked for. */
  addedMinutes: number | null;
  /** A real charge of the call: its own payment, or one for more time that the host accepted (as `ordinaryPayments` reads them). A request that was not accepted only ever lets its hold go. */
  ordinary: boolean;
  /** For a charge still on hold: what the record gives now (null until it is final), when the money is taken, and whether a refund request was made and decided. */
  waiting: { cents: number | null; takeAt: Date | null; decided: boolean; askedFor: boolean } | null;
  /**
   * For the tip box alone: what a charge still on hold will most likely come to, while the record is not final yet
   * and so `waiting` has no sum (plans/126-tip-at-once.md). Null once the record is final, and for every other
   * payment. No page shows it as money owed.
   */
  likelyCents: number | null;
};

/**
 * Null for anyone who may not see the call: only its two people may, and (on the website, with a
 * full admin login) the founder, who is then "admin" here and gets no rating, no note and no follow box.
 */
export async function gatherResults(userId: string, callId: string, now: Date, options: { founder: boolean }) {
  const access = await callForViewer(callId, userId, options.founder);
  if (!access) return null;
  const { call, payment, role } = access;

  // Every payment of the call: its own, then one for each request for more time. Each is its own line.
  const payments = payment ? await paymentsOfCall(call.id) : [];
  const [attendance, people, refunds, extensions] = await Promise.all([
    loadAttendance(call),
    db
      .select({ id: schema.user.id, name: schema.user.name })
      .from(schema.user)
      .where(inArray(schema.user.id, [call.hostId, call.customerId])),
    payments.length > 0
      ? db.select().from(schema.refunds).where(inArray(schema.refunds.paymentId, payments.map((p) => p.id))).orderBy(asc(schema.refunds.createdAt))
      : [],
    db.select().from(schema.callExtensions).where(eq(schema.callExtensions.callId, call.id)).orderBy(asc(schema.callExtensions.createdAt)),
  ]);
  // For a call paid from a membership: money of it that is owed back to the member's card (what came back after the
  // member could no longer book from that month). Everything else that came back is membership time again.
  const memberPayments = payments.filter((p) => p.kind === "member_call").map((p) => p.id);
  const toCard = memberPayments.length > 0 ? await db.select().from(schema.membershipRefunds).where(inArray(schema.membershipRefunds.paymentId, memberPayments)) : [];
  // A month whose charge the member's bank is disputing is frozen: nothing of it is used, given back, paid back or collected.
  const monthIds = payments.flatMap((p) => (p.kind === "member_call" && p.monthId ? [p.monthId] : []));
  const disputed = monthIds.length > 0 ? await db.select({ id: schema.membershipMonths.id, dispute: schema.membershipMonths.dispute }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)) : [];
  const frozenMonths = new Set(disputed.filter(isFrozen).map((month) => month.id));
  // A month charged in the host's name is ONE earning, the month's own payment. Once the host has collected it, she
  // can no longer give time of its calls back herself (plans/78-six-more-host-countries/05-memberships.md, piece 5d).
  const collectedMonths = new Set(
    monthIds.length > 0
      ? (await db.select({ id: schema.payments.monthId }).from(schema.payments).where(and(inArray(schema.payments.monthId, monthIds), eq(schema.payments.kind, "member_month"), eq(schema.payments.transferStatus, "sent")))).map((row) => row.id)
      : [],
  );
  // Where the money stands: the charges still on hold, what the record gives for each right now, and when they are taken.
  const plan = payments.length > 0 ? await moneyPlan(call) : null;
  const request = payments.length > 0 ? await requestViewOf(call) : null;
  const toBeCharged = new Map<string, number | null>();
  // What a charge still on hold will most likely come to, asked before the record is final: for the tip box alone,
  // which comes right after the call and offers shares of what the call cost (plans/126-tip-at-once.md).
  const likely = new Map<string, number>();
  for (const held of plan?.held ?? []) {
    // (The one rule for it, shared with the saving of a partial refund: `recordCentsFrom`.)
    const owed = await owedFor(call, held, now);
    const record = recordCentsFrom(owed, held);
    // With an answer already saved for this charge, what will be taken is what the answer allows, not what the record gives.
    const answer = request?.request.status === "answered" ? request.answers.find((a) => a.paymentId === held.id) : undefined;
    const cents = record === null || !answer || answer.choice === "full" ? record : answer.choice === "less" ? Math.min(answer.maxCents ?? 0, record) : 0;
    toBeCharged.set(held.id, cents !== null && cents < minChargeOf(held.currency) ? 0 : cents);
    // (Not for a call that is paid for afterwards: its last stretch has no hold yet, so the holds there are would
    // give too small a sum. Its tip box offers the plain amounts until the record is final.)
    if (owed.is === "not_final" && !held.payAfter) {
      const early = await owedFor(call, held, now, db, { early: true });
      if (early.is === "amount") likely.set(held.id, held.kind === "member_call" ? Math.min(early.cents, held.bookedCents) : early.cents);
    }
  }
  // When each payment's money is taken by itself. They share the call's moment, with one exception that settling
  // makes too: time added by card to a call booked with a membership follows its own hold, which can end sooner.
  const takeAtOf = (p: Payment): Date | null =>
    payment?.kind === "member_call" && p.kind === "card" && p.holdExpiresAt
      ? moneyTiming({ callStartsAt: call.startsAt, requestedAt: plan?.request?.askedAt ?? null, holdExpiresAt: p.holdExpiresAt }).takeAt
      : (plan?.timing?.takeAt ?? null);
  const extensionOf = new Map(extensions.map((e) => [e.id, e]));
  // (Not the member's part of a call with member time and the rest by card, plans/169: those minutes were booked, not added.)
  const memberPartIds = new Set(extensions.filter((e) => e.kind === MEMBER_PART).map((e) => e.id));
  const addedMinutes = extensions.filter((e) => e.status === "accepted" && e.kind !== MEMBER_PART).reduce((sum, e) => sum + e.minutes, 0);
  const receipts: ResultsReceipt[] = payments.map((p) => ({
    payment: p,
    // (A refund the host gave out of her earnings that Stripe confirmed and then reported as failed stands in the
    // books as done, plans/210. The two people read what happened to the money: it did not go through.)
    refunds: refunds.filter((r) => r.paymentId === p.id).map((r) => (r.status === "done" && r.fromEarnings && r.failedLateAt !== null ? { ...r, status: "failed" } : r)),
    toCard: toCard.filter((line) => line.paymentId === p.id),
    monthFrozen: Boolean(p.monthId && frozenMonths.has(p.monthId)),
    awaitsAnswer: needsAnAnswer(request) && !request.beingDecided,
    monthCollected: Boolean(p.monthId && collectedMonths.has(p.monthId)),
    addedMinutes: p.extensionId && !memberPartIds.has(p.extensionId) ? (extensionOf.get(p.extensionId)?.minutes ?? 0) : null,
    ordinary: !p.extensionId || extensionOf.get(p.extensionId)?.status === "accepted",
    waiting: toBeCharged.has(p.id) ? { cents: toBeCharged.get(p.id) ?? null, takeAt: takeAtOf(p), decided: isDecided(plan?.request), askedFor: Boolean(plan?.request) } : null,
    likelyCents: likely.get(p.id) ?? null,
  }));

  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  // A customer knows their host by the display name on the host's page, never by the host's account name:
  // everywhere on this page. (A host sees a customer, and an admin sees both, by their own names.)
  const [hostProfile] =
    role === "customer"
      ? await db
          .select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle, callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt })
          .from(schema.hostProfiles)
          .where(eq(schema.hostProfiles.userId, call.hostId))
      : [];
  // (A host with no page, which only a test call can have, is "the host": never her account name.)
  if (role === "customer") nameOf.set(call.hostId, hostProfile?.displayName ?? "the host");
  // A call ended with the call's red button. With "End call now" (plans/51) the page says who ended it and which
  // rule the charge follows; a host is never told here that she was reported. A call ended with the earlier
  // button, "End call and report", keeps its own line: its charge is the founder's to decide.
  const oldStop = call.safetyEndedAt !== null && call.endedNowBy === null;
  const endedBy = call.safetyEndedAt && call.endedNowBy ? (call.safetyEndedBy === userId && role !== "admin" ? "You" : (nameOf.get(call.safetyEndedBy ?? "") ?? (call.endedNowBy === "host" ? "The host" : "The guest"))) : null;
  // (A refund request the app answered by itself, plans/77, says in its own notice that nothing is charged: the rule
  // for a call somebody ended is then not said beside it, since it no longer holds for this call.)
  const endMoney = call.endedNowBy && !answeredByItself(request?.request) ? END_WORDS.money(role, endMoneyFor(call), { host: nameOf.get(call.hostId) ?? "the host", customer: nameOf.get(call.customerId) ?? "the guest" }) : null;
  // For a customer, the way back to the host's page: only while that page can really be opened
  // (approved, not hidden, account open), and never across a block in either direction. Never after the earlier button.
  const openPage = hostProfile ? await publicProfile(hostProfile.handle) : null;
  // Nor while she is not taking calls (plans/99, plans/155), or is on hold (plans/179, part 3): nobody can book her then.
  const bookAgain = hostProfile && openPage && !hostProfile.callsPausedAt && !(await holdCounts(db, hostProfile.onHoldAt)) && !(await isBlockedEitherWay(userId, call.hostId)) && !oldStop ? hostProfile.handle : null;
  // The call he already has with her after this one (booked, not cancelled, not over already, still to come): then her calendar is not
  // put in front of the stars, and the stars' page says when it is (the founder, 21 December 2026).
  const [nextBooked = null] =
    role === "customer"
      ? await db
          .select({ id: schema.calls.id, startsAt: schema.calls.startsAt })
          .from(schema.calls)
          .where(and(eq(schema.calls.hostId, call.hostId), eq(schema.calls.customerId, userId), ne(schema.calls.id, call.id), isNull(schema.calls.cancelledAt), isNull(schema.calls.closedAt), gt(schema.calls.startsAt, now)))
          .orderBy(asc(schema.calls.startsAt))
          .limit(1)
      : [];
  // Following (plans/30), for the customer of the call only. Nothing here depends on whether the host has blocked
  // the customer, so the box never gives a block away; only the customer's own block takes it away.
  let follow: { state: "following" | "ended" | "none"; askEmail: boolean; box: "following" | "to-come" | "offer" } | null = null;
  if (role === "customer" && hostProfile && !(await hasBlocked(userId, call.hostId))) {
    const [booking] = await db.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    const state = await followingOf(userId, call.hostId);
    // Which box it is: "You follow ...", "Don't follow" while the follow that comes by itself is still to come, or
    // the plain Follow button while her page can be opened. Otherwise there is no box.
    const box = state === "following" ? "following" : state === "none" && followStillToCome(call, booking?.source ?? null, now) ? "to-come" : openPage ? "offer" : null;
    // The one question of plans/31: asked here, of a follower who has not said yes yet, while those emails are switched on
    // for the site and for their own account (someone who switched them all off is not asked to tick one).
    if (box) follow = { state, box, askEmail: state === "following" && followEmailsOn() && (await followEmailsOf(userId)) && !(await asksForOnline(userId, call.hostId)) };
  }
  // Rating: for the two people on the call only. Each sees their own rating, never the other's.
  const otherName = role === "admin" ? "" : (nameOf.get(role === "host" ? call.customerId : call.hostId) ?? "the other person");
  // (`soon`: the call is over and the stars only wait for both to have disconnected; the page asks again by itself.
  // `why`: what to say while they are not there, plans/125.)
  const ratingView = role === "admin" ? null : await ratingViewOf(call, now);
  // (`canChange`: for some minutes after the first press on a star, another star can be pressed: plans/157-next-call-first.md.)
  const given = ratingView ? await myRatingGiven(call.id, userId) : null;
  // (Never later than the seven days themselves: a first press in their last minutes can be changed only until they end. CodeRabbit's read.)
  const changeUntil = given ? new Date(Math.min(given.changeUntil.getTime(), ratingDeadline(call.endsAt).getTime())) : null;
  const rating = ratingView
    ? { ...ratingView, why: ratingView.soon ? ("soon" as const) : callIsOver(call, now) ? ("record" as const) : ("running" as const), mine: given?.stars ?? null, canChange: changeUntil !== null && ratingView.state === "open" && now < changeUntil, changeUntil }
    : null;
  // The host's private notepad about this customer (plans/32). It has nothing to do with the rating: it is there
  // after a cancelled or missed call too. Fetched only for the host of this call, with the logged-in person as the
  // host, and never loaded for anyone else: a founder looking at someone else's call is "admin" here and gets nothing.
  // With it her notes for each call with this customer (plans/164, rule 12): the page opens this call's own note.
  const notes = role === "host" ? await notesWith(userId, call.customerId, now) : null;
  const note = role === "host" ? { allowed: notes !== null, text: notes?.lasting ?? null } : null;
  // For the host, right after a call (plans/124): the button that invites this customer to her membership, or the
  // line that says they are invited. Asked of its own function; only read.
  const invite =
    role === "host"
      ? await inviteAfterCall({
          hostId: userId,
          customerId: call.customerId,
          callId: call.id,
          startsAt: call.startsAt,
          cancelled: call.cancelledAt !== null,
          joined: new Set(attendance.events.flatMap((event) => (event.type === "participant_joined" && event.participantIdentity ? [event.participantIdentity] : []))),
          oldStop,
          myStars: rating?.mine ?? null,
          starsOpen: rating?.state === "open",
          now,
        })
      : null;

  return {
    call,
    role,
    /** The call's own payment; null for a free call. */
    payment,
    payments,
    receipts,
    attendance,
    extensionOf,
    addedMinutes,
    /** The refund request and what would be taken for each charge still on hold: for the refund box (refund.ts). */
    request,
    toBeCharged,
    frozenMonths,
    /** Each of the two by the name the person looking knows them by: a customer knows the host by the name on her page. */
    nameOf,
    otherName,
    hostProfile: hostProfile ?? null,
    /** The host's page, while anyone may open it (only asked for a customer). */
    openPage,
    /** The handle of the host's page, when the customer may be offered "Book another call". */
    bookAgain,
    nextBooked,
    follow,
    rating,
    note,
    notes,
    /** For the host: inviting this customer to her membership, right after the call (plans/124). Null where nothing is shown. */
    invite,
    oldStop,
    /** For a call ended with "End call now": who ended it ("You", or their name), and the rule the charge follows, by role. */
    endedBy,
    endMoney,
  };
}

export type CallResults = NonNullable<Awaited<ReturnType<typeof gatherResults>>>;
