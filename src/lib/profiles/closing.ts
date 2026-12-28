/**
 * Closing an account, and opening it again.
 */
import { cleanUpEndedMemberships, endMembershipsOf } from "@/lib/membership/state";
import { endContributionsOf, letGoAll } from "@/lib/contributions/ending";
import { and, eq, gt, isNull, lt, lte, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { endWaitingRequestsOf } from "@/lib/booking/bookings";
import { cancelCall } from "@/lib/payments/cancel";
import { roomState } from "@/lib/calls";
import { removeFromRoom } from "@/lib/video/livekit";
import { deletePhotoInStep, stopTriesInStep } from "./photo-steps";
import { deleteSourcesInStep } from "@/lib/posts/sources";
import { ProfileError } from "./profiles";
import { ownPaymentOn } from "@/lib/payments/own";
import { deletedEmail } from "./delete-words";
import { accountClosedEmail } from "./decision-email";
import { deletingEmailSaid, profileEmailSaid } from "./email-said";
import { receiverLanguages } from "@/lib/receiver-language";
import { settleClaimsAtDeletion } from "@/lib/safety/id-claims";
import { endWaitsOfInStep } from "@/lib/waits/end";

/** The reason stored on an account its owner deleted. A fixed sentence: nothing a person typed. */
export const DELETED_BY_OWNER = "Deleted by its owner.";

/**
 * The founder closes an account: it is logged out everywhere, cannot log in
 * again, and its host profile is suspended. Its waiting requests end, its
 * calls that have not started are cancelled at no charge, and it is put out
 * of any call in progress.
 * Nothing is deleted but their photo (plans/29); records of paid calls must be kept.
 *
 * Returns how many of its calls could not be ended (-1 when its requests or
 * calls could not be dealt with at all), so the founder can be told to check them.
 */
export async function closeAccount(input: {
  userId: string;
  by: string;
  /**
   * Why, as the person is told by email in this same database step (plans/46, decision 11). The founder's two
   * "close" buttons always give one. Without it nothing is sent, as before: only check scripts close that way.
   */
  reason?: string;
  /**
   * The person deleted the account themselves (plans/45-phone-apps/19): the same closing, with the mark that never
   * comes off, a fixed reason, and the deletion's own email in place of the closing's. The founder's closing never passes it.
   */
  byOwner?: boolean;
  /** With `byOwner`, for a host: she has, or will have, earnings in another money than US dollars, so the deletion's email names the collection charge without a figure (plans/182, part 12). */
  otherMoney?: boolean;
}): Promise<{ callsNotEnded: number }> {
  const now = new Date();
  const reason = input.byOwner ? DELETED_BY_OWNER : input.reason;
  let endedMemberships: string[] = [];
  let givenUpPayments: string[] = [];
  await db.transaction(async (tx) => {
    const [admin] = await tx.select().from(schema.admins).where(eq(schema.admins.userId, input.userId));
    if (admin) throw new ProfileError("An admin account cannot be closed here.");
    // An owner's deletion decides what happens to the account's ID by what is held against it (plans/86). So the
    // account's line is held in full first: a report about this person that is being written at this very moment
    // then comes wholly before the deletion, or wholly after it.
    if (input.byOwner) await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, input.userId)).for("update");
    const closed = await tx
      .update(schema.user)
      .set({ closedAt: now, closedReason: reason ?? null, ...(input.byOwner ? { deletedByOwnerAt: now } : {}), updatedAt: now })
      .where(and(eq(schema.user.id, input.userId), isNull(schema.user.closedAt)))
      .returning({ id: schema.user.id, name: schema.user.name, email: schema.user.email, language: schema.user.language, pausedAt: schema.user.pausedAt });
    if (closed.length === 0) throw new ProfileError("That account was not found, or is already closed.");
    // The one email about the closing is written in the language of the person whose account it is, whoever
    // closed it (plans/171, part 5): their kept language comes back with their row, and is asked through this step.
    const language = await receiverLanguages(tx).of(closed[0]);
    // One ID, one account (plans/86, decisions 10 and 11): an account its owner deletes lets its ID go at once,
    // unless something is held against it. In this step, which holds the account's line: a check result that
    // arrives from Stripe a moment later finds the account deleted and claims nothing. (An account the founder
    // closes still exists, and keeps its ID.)
    if (input.byOwner) await settleClaimsAtDeletion(tx, input.userId, closed[0], now);
    // Written straight to the person's address: the usual wrappers do not write to a closed account, and this is the one email about the closing.
    // (The email of a deletion by the owner is written at the end of this step, once it is known whether a photo was deleted.)
    if (!input.byOwner && input.reason) {
      await queueEmail(tx, { to: closed[0].email, ...accountClosedEmail({ name: closed[0].name, reason: input.reason }, profileEmailSaid(language)), key: `account-closed:${input.userId}:${now.getTime()}` });
    }
    await tx.delete(schema.session).where(eq(schema.session.userId, input.userId));
    const hostProfile = await tx
      .update(schema.hostProfiles)
      // (Her intro video's number goes with the closing: plans/136-host-intro-video.md, rule 7.)
      // (So does the stop of her posting: her text posts are deleted below, and with them what stopped her.)
      .set({ status: "suspended", decidedBy: input.by, decidedAt: now, decidedReason: reason ? `Your account was closed. ${reason}` : null, introVideoKey: null, introVideoChannel: null, introVideoSetAt: null, textPostsStoppedAt: null, updatedAt: now })
      .where(eq(schema.hostProfiles.userId, input.userId))
      .returning({ userId: schema.hostProfiles.userId });
    // Their memberships, as a host and as a member, end at once and for good, in this same step
    // (after the person and the profile, which is the order of locks everywhere).
    endedMemberships = await endMembershipsOf(tx, input.userId, { by: "connect", reason: "one of the two accounts was closed" }, now);
    // So do their contributions, as a host and as a contributor; what was only held is let go below.
    givenUpPayments = await endContributionsOf(tx, input.userId, "closed", now);
    // Their photo is deleted, and a try at taking one that is under way writes nothing (plans/29). A locked photo is kept.
    await stopTriesInStep(tx, input.userId, now, "the account was closed");
    const photoDeleted = await deletePhotoInStep(tx, input.userId);
    // The posts made from their videos are deleted at once, not with the wipe later (plans/103-new-videos-as-posts.md).
    await deleteSourcesInStep(tx, input.userId);
    // So are the text posts they wrote (plans/144-text-posts-by-hosts.md, M11), whatever state each is in.
    await tx.delete(schema.textPosts).where(eq(schema.textPosts.userId, input.userId));
    // Nobody waits for a time with a closed account, and it waits for nobody (plans/149-tell-me-when-a-time-opens.md).
    await endWaitsOfInStep(tx, input.userId);
    // Her graph's numbers per day and her price changes go with the closing, whoever closed the account: her
    // account's row stays, so nothing deletes them by itself (plans/161-post-results.md, part 5).
    await tx.delete(schema.postRequestDays).where(eq(schema.postRequestDays.hostId, input.userId));
    await tx.delete(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, input.userId));
    if (input.byOwner) {
      await queueEmail(tx, { to: closed[0].email, ...deletedEmail({ name: closed[0].name, reference: input.userId, supportEmail: SUPPORT_EMAIL, photoDeleted, host: hostProfile.length > 0, otherMoney: input.otherMoney }, deletingEmailSaid(language)), key: `account-deleted:${input.userId}` });
    }
  });
  // The account is closed from here on, whatever happens next. First what keeps people safe (requests and
  // calls), then the money of the memberships that ended with it (the helper repeats that if it does not finish).
  const callsNotEnded = await endRequestsAndCallsOf(input.userId, new Date());
  await cleanUpEndedMemberships(endedMemberships, now);
  await letGoAll(givenUpPayments, now);
  return { callsNotEnded };
}

/**
 * Ends the waiting requests and the calls of a person whose account was just closed or paused.
 * The two are tried separately: a problem with the requests must not leave the person in a call.
 * Never throws. Returns how many calls could not be ended, or -1 when the requests or the calls
 * could not be dealt with at all.
 *
 * `since` is the moment the account was closed or paused, when that was not just now (the helper finishing
 * an interrupted pause): a call that had not started at that moment is still cancelled for free.
 */
export async function endRequestsAndCallsOf(userId: string, now: Date, since: Date = now, madeBy?: Date): Promise<number> {
  let requestsEnded = true;
  try {
    await endWaitingRequestsOf(userId, { asHost: true, asCustomer: true }, now, madeBy);
  } catch (error) {
    requestsEnded = false;
    console.error(`[accounts] could not end the waiting requests of closed or paused account ${userId}`, error);
  }
  try {
    const callsNotEnded = await endCallsOf(userId, now, since, madeBy);
    return requestsEnded ? callsNotEnded : -1;
  } catch (error) {
    console.error(`[accounts] could not look up the calls of closed or paused account ${userId}`, error);
    return -1;
  }
}

/**
 * The calls of a person whose account was closed or paused. One that has not started is cancelled for free,
 * so the other person is never charged for it. In one that is under way, the
 * closed person is put out and their entry pass stops working; the call is
 * then settled by the usual rule for the time that counted.
 */
async function endCallsOf(userId: string, now: Date, since: Date, madeBy?: Date): Promise<number> {
  const open = await db
    .select({ call: schema.calls, payment: schema.payments })
    .from(schema.calls)
    .leftJoin(schema.payments, ownPaymentOn(schema.calls.id))
    .where(
      and(
        or(eq(schema.calls.hostId, userId), eq(schema.calls.customerId, userId)),
        isNull(schema.calls.cancelledAt),
        isNull(schema.calls.closedAt),
        gt(schema.calls.endsAt, now),
        // Only calls that were there when the account was paused (plans/53, decision 10): one booked after a
        // pause was lifted is the person's to keep, also when this runs a moment late.
        madeBy ? lte(schema.calls.createdAt, madeBy) : undefined,
      ),
    );
  let notEnded = 0;
  for (const { call, payment } of open) {
    try {
      // (A call that was ended with "End call now" before its start is over already: it cannot be cancelled, and its room is being closed.)
      // Not started yet: cancelled for free. So is a call that has reached its start since the account was closed or
      // paused, when the helper finishes an interrupted pause a few minutes late, but only if its room was not
      // even open at that moment: then nobody can have been in it with the person, and the other one has only been
      // waiting for someone who may not join. It is cancelled as of that moment, so that nobody pays for the waiting.
      // A call whose room was open already may really have been held: its record of who was there decides the money.
      const ahead = call.startsAt > now;
      const aheadWhenMarked = !ahead && call.startsAt > since && roomState(call, since) === "not_open_yet";
      if ((ahead || aheadWhenMarked) && !call.safetyEndedAt) {
        try {
          await cancelCall({ call, payment, by: "admin", now: ahead ? now : since });
        } catch (error) {
          const [fresh] = await db.select({ cancelledAt: schema.calls.cancelledAt }).from(schema.calls).where(eq(schema.calls.id, call.id));
          // Someone else cancelled it in the same moment (the founder's own step and the helper): it is ended.
          if (fresh?.cancelledAt) continue;
          if (ahead) throw error;
          // Started meanwhile: the person is at least put out. A member's call cannot be cancelled once it has
          // started, and that is expected; anything else that went wrong still counts as a call not ended.
          await removeFromRoom(call.roomName, userId);
          if (payment?.kind !== "member_call") throw error;
        }
      } else await removeFromRoom(call.roomName, userId);
    } catch (error) {
      // The account is closed or paused either way. The founder is told how many calls need a look.
      notEnded++;
      console.error(`[accounts] could not end call ${call.id} of closed or paused account ${userId}`, error);
    }
  }
  return notEnded;
}

/** How long a pause or a closure is left to finish by itself before the helper looks for what it left. */
const LEFT_ALONE_MS = 2 * 60_000;

/**
 * For the helper, about once a minute. A paused or closed account has no waiting request and no call ahead:
 * pausing and closing end them. They do it after the account is marked, though, and a server that stops in
 * between would leave them there (a customer waiting for a call the paused person may not join). So the helper
 * looks for such leftovers and ends them with the same step. Normally it finds nothing.
 *
 * A call that is under way is found again each time until it ends; putting the person out again is harmless.
 */
export async function finishPausesAndClosures(now: Date, only?: string): Promise<void> {
  const before = new Date(now.getTime() - LEFT_ALONE_MS);
  // Paused or closed, and not just now: the pause or the closure itself may still be at work.
  // (`only` is for the check script, which must not touch other people's accounts in the shared test database.)
  const off = and(or(lt(schema.user.pausedAt, before), lt(schema.user.closedAt, before)), only ? eq(schema.user.id, only) : undefined);
  const withCalls = await db
    .selectDistinct({ id: schema.user.id })
    .from(schema.user)
    .innerJoin(schema.calls, or(eq(schema.calls.hostId, schema.user.id), eq(schema.calls.customerId, schema.user.id)))
    .where(and(off, isNull(schema.calls.cancelledAt), isNull(schema.calls.closedAt), gt(schema.calls.endsAt, now)));
  const withRequests = await db
    .selectDistinct({ id: schema.user.id })
    .from(schema.user)
    .innerJoin(schema.bookings, or(eq(schema.bookings.hostId, schema.user.id), eq(schema.bookings.customerId, schema.user.id)))
    .where(and(off, eq(schema.bookings.stage, "waiting")));
  for (const id of new Set([...withCalls, ...withRequests].map((row) => row.id))) {
    // Read again just before acting: the founder may have lifted the pause or opened the account a moment ago,
    // and what the person asks for from then on is theirs to keep.
    const [person] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, id));
    const marked = [person?.pausedAt, person?.closedAt].filter((at): at is Date => Boolean(at));
    if (marked.length === 0) continue;
    await endRequestsAndCallsOf(id, now, new Date(Math.min(...marked.map((at) => at.getTime()))));
  }
}

/**
 * Undoes a closure made by mistake. A host profile stays suspended until the founder approves it again.
 * An account its owner deleted is never opened again (plans/45-phone-apps/19): what the deletion ended cannot
 * be brought back, and its details are on their way out.
 */
export async function reopenAccount(userId: string): Promise<void> {
  const opened = await db
    .update(schema.user)
    .set({ closedAt: null, updatedAt: new Date() })
    .where(and(eq(schema.user.id, userId), isNull(schema.user.deletedByOwnerAt)))
    .returning({ id: schema.user.id });
  if (opened.length > 0) return;
  const [person] = await db.select({ deleted: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (person?.deleted) throw new ProfileError("This account was deleted by its owner and cannot be opened again.");
}
