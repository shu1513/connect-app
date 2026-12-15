/**
 * A host who is not there for her booked calls is paused as a host (plans/99-host-misses-calls.md).
 * The rule is the founder's (7 December 2026); rules.ts has it as plain logic. Here: the helper's
 * round that judges each finished call once, the pause, and the two ways it is lifted.
 *
 * Only her hosting of calls is paused. Nobody can book her or ask her (`offerOf` in
 * booking/bookings.ts answers "cannot be booked"), "Available now" goes off, her coming calls are
 * cancelled at no charge, and her members cannot use their time. Her account, her own bookings and
 * memberships with other hosts, her earnings and her project go on as before.
 *
 * The order of locks is the one of plans/20: the host's calendar first, then her memberships in id
 * order, then their months in id order. Every change to the pause is made under her calendar's
 * lock, so a booking, a month's end and a switch-on of "Available now" each see it settled.
 */
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, notInArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Membership } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { whenFor } from "@/lib/booking/emails";
import { endBookingsOfSuspendedHost } from "@/lib/booking/moderation";
import { setAvailableNow } from "@/lib/booking/now";
import { queueEmail } from "@/lib/email";
import { giveUpInStep, letHoldGo } from "@/lib/membership/charge";
import { queueHostNotTakingCallsEmail, queueHostTakesCallsAgainEmail } from "@/lib/membership/emails";
import { lockCalendar, lockMembership, lockMonth } from "@/lib/membership/locks";
import { earlierStop, HOST_CALLS_PAUSE } from "@/lib/membership/rules";
import type { Tx } from "@/lib/payments/operations";
import { tellFounders } from "@/lib/projects/picture-steps";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { afterJudgement, BOOKED_SOURCES, judgeCall, MISSES_TO_PAUSE, type PauseLift } from "./rules";
import { founderEmail, MISSED_CALLS_WORDS, pauseEmail, type MissedCall } from "./words";

/** A press that is refused, in words for the person who pressed. */
export class MissedCallsError extends Error {}

type HostProfile = typeof schema.hostProfiles.$inferSelect;

const DAY_MS = 24 * 60 * 60 * 1000;
/** For how many days the helper goes on finishing what a pause left to do (a coming call that could not be cancelled yet). */
const FINISH_DAYS = 7;
const profiles = schema.hostProfiles;
const calls = schema.calls;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The calls a pause is about, the earliest first: the two in a row she missed, or the one call she
 * missed after starting again. Read from the judgements themselves, so the email at the pause and
 * the box days later name the same calls.
 */
async function missedCallsOf(reader: Pick<typeof db, "select">, profile: Pick<HostProfile, "userId" | "callsPauseLift" | "callsPausedAt">): Promise<MissedCall[]> {
  if (!profile.callsPausedAt) return [];
  const rows = await reader
    .select({ name: schema.user.name, startsAt: calls.startsAt })
    .from(calls)
    .innerJoin(schema.user, eq(schema.user.id, calls.customerId))
    .where(and(eq(calls.hostId, profile.userId), eq(calls.hostMissed, true), lte(calls.missCheckedAt, profile.callsPausedAt)))
    .orderBy(desc(calls.startsAt))
    .limit(profile.callsPauseLift === "admin" ? 1 : MISSES_TO_PAUSE);
  return rows.reverse();
}

/** For her pages: whether she is paused, who can lift it, and the calls it is about. Null for a host who is taking calls. */
export async function callsPauseOf(hostId: string): Promise<{ lift: PauseLift; missed: MissedCall[]; pausedAt: Date } | null> {
  const [profile] = await db.select({ userId: profiles.userId, callsPausedAt: profiles.callsPausedAt, callsPauseLift: profiles.callsPauseLift }).from(profiles).where(eq(profiles.userId, hostId));
  if (!profile?.callsPausedAt) return null;
  return { lift: profile.callsPauseLift === "admin" ? "admin" : "host", missed: await missedCallsOf(db, profile), pausedAt: profile.callsPausedAt };
}

// ---------------------------------------------------------------------------
// The pause
// ---------------------------------------------------------------------------

/**
 * Pauses her hosting, in the step that judged the call. The caller holds her calendar's lock and
 * her profile's line. In this one step:
 *
 * - her profile says "not taking calls", with who can lift it;
 * - every running month of a member of hers is marked: at its end all its unused money goes back
 *   to the member, also when she has started again meanwhile;
 * - a month that is not paid for yet, or only held, is given up, exactly as any month is
 *   (`giveUpInStep`): the membership is paused with the reason "the host is not taking calls at the
 *   moment", and no payment and no booking can start from it any more;
 * - she, her members and (for a pause only an admin lifts) the founder are written to.
 *
 * Returns the months that were given up: their holds are let go after the step is saved.
 */
async function pauseInStep(tx: Tx, profile: HostProfile, lift: PauseLift, trigger: Pick<Call, "customerId" | "startsAt">, now: Date): Promise<string[]> {
  const hostId = profile.userId;
  const [paused] = await tx.update(profiles).set({ callsPausedAt: now, callsPauseLift: lift, missedInARow: 0, callsOnTrial: false, updatedAt: now }).where(eq(profiles.userId, hostId)).returning();

  // Her memberships first, in id order; only then their months, in id order (plans/20, "The order of locks").
  const mine = await tx.select({ id: schema.memberships.id }).from(schema.memberships).where(and(eq(schema.memberships.hostId, hostId), notInArray(schema.memberships.status, ["ended", "paused"]))).orderBy(asc(schema.memberships.id));
  for (const { id } of mine) await lockMembership(tx, id);
  const open = mine.length
    ? await tx
        .select({ id: schema.membershipMonths.id })
        .from(schema.membershipMonths)
        .where(and(inArray(schema.membershipMonths.membershipId, mine.map((one) => one.id)), inArray(schema.membershipMonths.status, ["running", "to_pay", "held"])))
        .orderBy(asc(schema.membershipMonths.id))
    : [];
  const givenUp: string[] = [];
  for (const { id } of open) {
    const month = await lockMonth(tx, id);
    // Read again for each month: giving one up changes its membership.
    const [membership] = await tx.select().from(schema.memberships).where(eq(schema.memberships.id, month.membershipId));
    if (month.status === "running") {
      if (!month.endsAt || month.endsAt <= now) continue;
      // Marked once, at the first pause in the month. The member is told at every pause: after "she takes calls
      // again", a second pause in the same month would otherwise reach them only as cancelled calls.
      if (!month.hostCallsPausedAt) await tx.update(schema.membershipMonths).set({ hostCallsPausedAt: now, updatedAt: now }).where(eq(schema.membershipMonths.id, month.id));
      if (membership.status === "active" && membership.currentMonthId === month.id) await queueHostNotTakingCallsEmail(tx, membership, month, now);
    } else if ((month.status === "to_pay" || month.status === "held") && !month.endedHow) {
      // The month is given up because of her pause. The membership's reason is an earlier stop where there is one
      // (a member who had stopped the renewal, say), as at a month's end (`whyNoRenewal`).
      if (await giveUpInStep(tx, { membership, month }, HOST_CALLS_PAUSE, now, earlierStop(membership) ?? HOST_CALLS_PAUSE)) givenUp.push(month.id);
    }
  }

  const [host] = await tx.select({ name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, hostId));
  if (host) {
    // The calls this pause is about. The call that set it off is written down as missed only at the end of this
    // step (after her memberships and months, see `judge`), so it is added here to the misses written before it.
    const [waited] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, trigger.customerId));
    const earlier = (await missedCallsOf(tx, paused)).slice(lift === "admin" ? 1 : -(MISSES_TO_PAUSE - 1));
    const missed = [...earlier, { name: waited?.name ?? "", startsAt: trigger.startsAt }].map((call) => ({ name: call.name, when: whenFor(host, call.startsAt) }));
    const toHost = pauseEmail({ name: host.name, lift, missed, supportEmail: SUPPORT_EMAIL, homeUrl: `${appUrl()}/` });
    await queueEmail(tx, { to: host.email, subject: toHost.subject, text: toHost.text, key: `calls-paused:${hostId}:${now.getTime()}` });
    if (lift === "admin") {
      const toFounder = founderEmail({ name: host.name, email: host.email, handle: `${appUrl()}/h/${profile.handle}`, missed, adminUrl: `${appUrl()}/admin/people` });
      await tellFounders(tx, { subject: toFounder.subject, text: toFounder.text, key: `calls-paused:${hostId}:${now.getTime()}:founder` });
    }
  }
  return givenUp;
}

/**
 * What a pause leaves to do outside its own step, each of it safe to run again: "Available now"
 * goes off, requests that waited for her answer end, and the calls she had coming are cancelled at
 * no charge. Only what was made before the pause: she can lift it herself, and what is booked
 * after that is hers to keep, also when this runs late.
 */
async function finishPause(hostId: string, pausedAt: Date, now: Date): Promise<void> {
  await setAvailableNow({ hostId, on: false, now });
  const failed = await endBookingsOfSuspendedHost(hostId, now, pausedAt);
  if (failed > 0) console.error(`[missed calls] ${failed} coming call(s) of paused host ${hostId} could not be cancelled yet; the helper will retry`);
}

// ---------------------------------------------------------------------------
// The helper's round
// ---------------------------------------------------------------------------

/**
 * Judges one call, once, under its host's calendar lock. "later": it could not be judged yet
 * (another step has the call, or its record is not final), so no later call of the same host is
 * judged before it. "paused": this call paused her.
 */
async function judge(callId: string, hostId: string, now: Date): Promise<"done" | "later" | "paused"> {
  let givenUp: string[] = [];
  let at = now;
  const result = await db.transaction(async (tx) => {
    await lockCalendar(tx, hostId);
    // The moment of this judgement, read once her calendar is ours: a round that began a while ago must not date a
    // pause before a booking that was made since (what is cancelled afterwards is "what was made before the pause"),
    // and a call judged after a pause is dated after it.
    at = new Date(Math.max(now.getTime(), Date.now()));
    // Every judgement of this host is made under her calendar's lock, so the call's own line is not locked here.
    // It is written last, after her memberships and their months: the order a member call's settling uses.
    const [call]: Call[] = await tx.select().from(calls).where(and(eq(calls.id, callId), isNull(calls.missCheckedAt), isNotNull(calls.closedAt)));
    if (!call) return "done" as const;
    // A cancelled call says nothing about her, whatever its record gives (`judgeCall`): written down at once. Its
    // record is only final after the end it was booked with, and waiting for that held back the judging of her
    // later calls, for a long call by hours.
    if (call.cancelledAt) {
      await tx.update(calls).set({ missCheckedAt: at, hostMissed: null }).where(eq(calls.id, call.id));
      return "done" as const;
    }
    // The record the charge uses, read inside this step.
    const attendance = await loadAttendance(call, now, undefined, tx);
    if (!attendance.final) return "later" as const;
    const [booking] = await tx.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    let judgement = judgeCall({
      source: booking?.source ?? null,
      cancelled: Boolean(call.cancelledAt),
      recordComplete: attendance.result.status === "complete",
      hostSeconds: attendance.result.totals?.hostSeconds ?? null,
      customerSeconds: attendance.result.totals?.customerSeconds ?? null,
    });
    const written = () => tx.update(calls).set({ missCheckedAt: at, hostMissed: judgement === "missed" ? true : judgement === "came" ? false : null }).where(eq(calls.id, call.id));
    if (judgement === "neither") return (await written(), "done" as const);
    // Her calls are counted in the order they were to start. A call whose room was written down as closed more than
    // a day late (see `runMissedCalls`) comes up after a later call of hers was counted: it says nothing any more.
    // Counted now, a miss from before a call she came to would begin a new row of misses.
    const [countedSince] = await tx.select({ id: calls.id }).from(calls).where(and(eq(calls.hostId, hostId), isNotNull(calls.hostMissed), gt(calls.startsAt, call.startsAt))).limit(1);
    if (countedSince) return ((judgement = "neither"), await written(), "done" as const);
    // And a miss is not counted while an earlier booked call of hers is still not judged (its room was never written
    // down as closed, and the day it could hold her calls back is over): she may have been there for that one, and
    // then this miss and the one before it were not in a row. A call she came to counts as always.
    if (judgement === "missed") {
      const [notJudged] = await tx
        .select({ id: calls.id })
        .from(calls)
        .innerJoin(schema.bookings, eq(schema.bookings.callId, calls.id))
        .where(and(eq(calls.hostId, hostId), isNull(calls.missCheckedAt), isNull(calls.cancelledAt), lt(calls.startsAt, call.startsAt), inArray(schema.bookings.source, BOOKED_SOURCES)))
        .limit(1);
      if (notJudged) return ((judgement = "neither"), await written(), "done" as const);
    }

    const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, hostId)).for("update");
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, hostId));
    // A closed account hosts nothing any more: there is nothing to count or to pause.
    if (!profile || !person || person.closedAt) return (await written(), "done" as const);
    // A call judged while she is paused is dated after that pause, whatever this computer's clock says: her box
    // names the misses up to the pause's moment.
    if (profile.callsPausedAt && at.getTime() <= profile.callsPausedAt.getTime()) at = new Date(profile.callsPausedAt.getTime() + 1);
    const effect = afterJudgement({ pausedAt: profile.callsPausedAt, missedInARow: profile.missedInARow, onTrial: profile.callsOnTrial, countFrom: profile.callsCountFrom }, call, judgement);
    if (!effect) return (await written(), "done" as const);
    if (!effect.pause) {
      await tx.update(profiles).set({ missedInARow: effect.missedInARow, callsOnTrial: effect.onTrial, updatedAt: at }).where(eq(profiles.userId, hostId));
      await written();
      return "done" as const;
    }
    givenUp = await pauseInStep(tx, profile, effect.pause, call, at);
    await written();
    return "paused" as const;
  });
  if (result === "paused") {
    // The holds of the months that were given up. (If this does not get that far, the membership helper lets them go.)
    for (const monthId of givenUp) await letHoldGo(monthId, at).catch((error) => console.error(`[missed calls] could not let go of month ${monthId} yet; the helper will retry`, error));
    await finishPause(hostId, at, at).catch((error) => console.error(`[missed calls] could not finish the pause of host ${hostId} yet; the helper will retry`, error));
  }
  return result;
}

/**
 * One round: every call whose room is closed and that was not judged yet, in the order the calls
 * were to start; then what a pause of the last seven days left to finish. `only` keeps a check script to
 * its own hosts on a database it shares.
 */
export async function runMissedCalls(now: Date, only?: { hostIds: string[] }): Promise<void> {
  if (only && only.hostIds.length === 0) return;
  // Also a call that ended in the last 24 hours and whose room is not written down as closed yet: it cannot be
  // judged, and her later calls wait behind it. (She may have been there for it: judged without it, a missed call
  // before it and one after it would read as two in a row.) After 24 hours such a call no longer holds anything up.
  const notClosedYet = and(isNull(calls.closedAt), isNull(calls.cancelledAt), lte(calls.endsAt, now), gte(calls.endsAt, new Date(now.getTime() - DAY_MS)));
  const due = await db
    .select({ id: calls.id, hostId: calls.hostId, closedAt: calls.closedAt, source: schema.bookings.source })
    .from(calls)
    .leftJoin(schema.bookings, eq(schema.bookings.callId, calls.id))
    .where(and(isNull(calls.missCheckedAt), or(isNotNull(calls.closedAt), notClosedYet), only ? inArray(calls.hostId, only.hostIds) : undefined))
    .orderBy(asc(calls.startsAt), asc(calls.id))
    .limit(100);
  /** Hosts with a call that could not be judged yet: their later calls wait, so the order holds. */
  const waiting = new Set<string>();
  for (const call of due) {
    // (Only a booked call holds her later calls back: a call from "Available now" counts neither way, closed or not.)
    if (!call.closedAt && call.source !== null && BOOKED_SOURCES.includes(call.source)) waiting.add(call.hostId);
    if (!call.closedAt || waiting.has(call.hostId)) continue;
    const result = await judge(call.id, call.hostId, now).catch((error) => {
      console.error(`[missed calls] could not judge call ${call.id}; will retry`, error);
      return "later" as const;
    });
    if (result === "later") waiting.add(call.hostId);
  }
  const paused = await db
    .select({ hostId: profiles.userId, pausedAt: profiles.callsPausedAt })
    .from(profiles)
    .where(and(isNotNull(profiles.callsPausedAt), gte(profiles.callsPausedAt, new Date(now.getTime() - FINISH_DAYS * DAY_MS)), only ? inArray(profiles.userId, only.hostIds) : undefined));
  for (const host of paused) {
    // The clock is read again here: a call that began while this round ran is under way, not "coming".
    if (host.pausedAt) await finishPause(host.hostId, host.pausedAt, new Date(Math.max(now.getTime(), Date.now()))).catch((error) => console.error(`[missed calls] could not finish the pause of host ${host.hostId}; will retry`, error));
  }
}

// ---------------------------------------------------------------------------
// Taking calls again
// ---------------------------------------------------------------------------

/**
 * Lifts the pause. By the host herself: only a pause she may lift, and from then on her next
 * booked call decides (rules.ts). By an admin: any pause, and it is a fresh start.
 *
 * Her members are written to: one whose paid month is still running can book again, and one whose
 * membership was paused meanwhile can resume, which only they can do. Calls that were cancelled
 * stay cancelled. Pressing twice does nothing the second time.
 */
export async function takeCallsAgain(input: { hostId: string; by: "host" | "admin"; now: Date }): Promise<{ membersTold: number; lifted: boolean }> {
  const { hostId, by, now } = input;
  return db.transaction(async (tx) => {
    await lockCalendar(tx, hostId);
    const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, hostId)).for("update");
    if (!profile?.callsPausedAt) return { membersTold: 0, lifted: false };
    if (by === "host") {
      if (profile.callsPauseLift !== "host") throw new MissedCallsError(MISSED_CALLS_WORDS.onlyConnect(SUPPORT_EMAIL));
      const [person] = await tx.select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, hostId));
      if (!person || person.closedAt || person.pausedAt) throw new MissedCallsError(MISSED_CALLS_WORDS.accountPaused);
    }
    await tx.update(profiles).set({ callsPausedAt: null, callsPauseLift: null, missedInARow: 0, callsOnTrial: by === "host", callsCountFrom: now, updatedAt: now }).where(eq(profiles.userId, hostId));

    const members: { membership: Membership; endsAt: Date | null; monthStatus: string | null; marked: Date | null }[] = await tx
      .select({ membership: schema.memberships, endsAt: schema.membershipMonths.endsAt, monthStatus: schema.membershipMonths.status, marked: schema.membershipMonths.hostCallsPausedAt })
      .from(schema.memberships)
      .leftJoin(schema.membershipMonths, eq(schema.membershipMonths.id, schema.memberships.currentMonthId))
      .where(and(eq(schema.memberships.hostId, hostId), or(eq(schema.memberships.status, "active"), and(eq(schema.memberships.status, "paused"), eq(schema.memberships.pausedReason, HOST_CALLS_PAUSE)))));
    let membersTold = 0;
    for (const { membership, endsAt, monthStatus, marked } of members) {
      if (membership.status === "paused") await queueHostTakesCallsAgainEmail(tx, membership, null, now);
      else if (monthStatus === "running" && marked && endsAt && endsAt > now) await queueHostTakesCallsAgainEmail(tx, membership, { endsAt }, now);
      else continue;
      membersTold++;
    }
    return { membersTold, lifted: true };
  });
}
