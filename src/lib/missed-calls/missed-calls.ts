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
 *
 * A second reason for the same pause (plans/155-away-pause-invitation-and-note.md; the founder, 20
 * December 2026): a host who gave no sign of life for 14 days while requests of three different
 * people ran out. It uses the same columns and the same step for her members, and differs in three
 * things: her booked calls stay booked, she can always lift it herself, and it leaves the count of
 * missed calls alone (so two missed calls still pause her the first way, in its place).
 */
import { and, asc, countDistinct, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, notInArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Call, Membership } from "@/db/schema";
import { loadAttendance } from "@/lib/attendance/load";
import { whenFor } from "@/lib/booking/emails";
import { momentWritten } from "@/lib/moment-written";
import { receiverLanguages } from "@/lib/receiver-language";
import { safetyEmailSaid } from "@/lib/safety/email-said";
import { endRequestsOfAwayHostIn, offerOf } from "@/lib/booking/bookings";
import { endBookingsOfSuspendedHost } from "@/lib/booking/moderation";
import { setAvailableNow } from "@/lib/booking/now";
import { NOT_ANSWERED } from "@/lib/booking/rules";
import { queueEmail } from "@/lib/email";
import { giveUpInStep, letHoldGo } from "@/lib/membership/charge";
import { queueHostTakesCallsAgainEmail } from "@/lib/membership/emails";
import { lockCalendar, lockMembership, lockMonth } from "@/lib/membership/locks";
import { earlierStop, HOST_CALLS_PAUSE } from "@/lib/membership/rules";
import type { Tx } from "@/lib/payments/operations";
import { noteHostActive } from "@/lib/profiles/last-active";
import { tellFounders } from "@/lib/projects/picture-steps";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { KEPT_OUT_BY_FACE_CHECK } from "@/lib/safety/face-words";
import { afterJudgement, AWAY, AWAY_CUSTOMERS, AWAY_DAYS, awayFrom, BOOKED_SOURCES, isAway, judgeCall, judgeKeptOut, MISSES_TO_PAUSE, type PauseLift } from "./rules";
import { CALLS_PAUSE_REFUSALS } from "./pause-words";
import { awayEmail, founderEmail, pauseEmail, type MissedCall } from "./words";

/**
 * A press that is refused, in words for the person who pressed.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). Both of this file's are made so, from the area
 * "calls-pause-refusals" (./pause-words.ts; piece 3r); their English message is the text it was, to the letter.
 */
export class MissedCallsError<T extends string = string> extends Refusal<T> {}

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

/**
 * The requests a host left without an answer between two moments (plans/155, rules 1 and 2): only a request for
 * a later time that ran out unanswered. Not a request for a call now (that one already switches "Available now"
 * off), not one whose time a call of hers had taken, not one the customer took back or that ended at the card.
 */
const ranOutUnanswered = (hostId: string, after: Date, upTo?: Date) =>
  and(
    eq(schema.bookings.hostId, hostId),
    eq(schema.bookings.stage, "ran_out"),
    eq(schema.bookings.endedReason, NOT_ANSWERED),
    eq(schema.bookings.source, "customer"),
    gt(schema.bookings.endedAt, after),
    upTo ? lte(schema.bookings.endedAt, upTo) : undefined,
  );

/**
 * For her pages: whether she is paused, who can lift it, and what it is about: the calls she missed, or, for a
 * host who was away (`away`), how many requests ran out meanwhile. Null for a host who is taking calls.
 */
export async function callsPauseOf(hostId: string): Promise<{ lift: PauseLift; missed: MissedCall[]; pausedAt: Date; away: { ranOut: number } | null } | null> {
  const [profile] = await db
    .select({ userId: profiles.userId, callsPausedAt: profiles.callsPausedAt, callsPauseLift: profiles.callsPauseLift, callsPauseReason: profiles.callsPauseReason, callsAwayFrom: profiles.callsAwayFrom })
    .from(profiles)
    .where(eq(profiles.userId, hostId));
  if (!profile?.callsPausedAt) return null;
  if (profile.callsPauseReason === AWAY) {
    const ranOut = profile.callsAwayFrom ? await db.$count(schema.bookings, ranOutUnanswered(hostId, profile.callsAwayFrom, profile.callsPausedAt)) : 0;
    return { lift: "host", missed: [], pausedAt: profile.callsPausedAt, away: { ranOut } };
  }
  return { lift: profile.callsPauseLift === "admin" ? "admin" : "host", missed: await missedCallsOf(db, profile), pausedAt: profile.callsPausedAt, away: null };
}

// ---------------------------------------------------------------------------
// The pause
// ---------------------------------------------------------------------------

/**
 * Her members' months, in the step that pauses her. The caller holds her calendar's lock.
 *
 * - every running month of a member of hers is marked: at its end all its unused money goes back
 *   to the member, also when she has started again meanwhile;
 * - a month that is not paid for yet, or only held, is given up, exactly as any month is
 *   (`giveUpInStep`): the membership is paused with the reason "the host is not taking calls at the
 *   moment", and no payment and no booking can start from it any more.
 *
 * Her members are not written to (plans/155-away-pause-invitation-and-note.md, rule 6a; the founder,
 * 20 December 2026): she may be back in a day. A member reads it on her page and on his membership's
 * page, and a booked call of his that is cancelled has its own email.
 *
 * Returns the months that were given up: their holds are let go after the step is saved.
 */
async function pauseMembersInStep(tx: Tx, hostId: string, now: Date): Promise<string[]> {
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
      // Marked once, at the first pause in the month.
      if (!month.hostCallsPausedAt) await tx.update(schema.membershipMonths).set({ hostCallsPausedAt: now, updatedAt: now }).where(eq(schema.membershipMonths.id, month.id));
    } else if ((month.status === "to_pay" || month.status === "held") && !month.endedHow) {
      // The month is given up because of her pause. The membership's reason is an earlier stop where there is one
      // (a member who had stopped the renewal, say), as at a month's end (`whyNoRenewal`).
      // No email when her pause is the reason (plans/155, rule 6a): "paused, because the host is not taking calls at the
      // moment" is the very letter the founder took away. His pages say it, and he is written to when she is back.
      const why = earlierStop(membership) ?? HOST_CALLS_PAUSE;
      if (await giveUpInStep(tx, { membership, month }, HOST_CALLS_PAUSE, now, why, why === HOST_CALLS_PAUSE)) givenUp.push(month.id);
    }
  }
  return givenUp;
}

/**
 * Writes the pause for missed calls on her profile and tells her (and, for a pause only an admin
 * lifts, the founder). The caller holds her calendar's lock and her profile's line. Also the step
 * that puts this pause in the place of a pause for being away (plans/155, rule 9): then her
 * members' months were gone through when that pause began, and are not gone through again.
 */
async function pauseForMissedCallsInStep(tx: Tx, profile: HostProfile, lift: PauseLift, trigger: Pick<Call, "customerId" | "startsAt">, now: Date): Promise<void> {
  const hostId = profile.userId;
  const [paused] = await tx.update(profiles).set({ callsPausedAt: now, callsPauseLift: lift, callsPauseReason: null, missedInARow: 0, callsOnTrial: false, updatedAt: now }).where(eq(profiles.userId, hostId)).returning();
  // (Her language is read beside her time zone: her email is written in it, plans/171, part 5.)
  const [host] = await tx.select({ name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, hostId));
  if (!host) return;
  // The calls this pause is about. The call that set it off is written down as missed only at the end of this
  // step (after her memberships and months, see `judge`), so it is added here to the misses written before it.
  const [waited] = await tx.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, trigger.customerId));
  const earlier = (await missedCallsOf(tx, paused)).slice(lift === "admin" ? 1 : -(MISSES_TO_PAUSE - 1));
  const calls = [...earlier, { name: waited?.name ?? "", startsAt: trigger.startsAt }];
  // To her: in her language, each call's moment written in the language of the sentence it stands in, in her time zone.
  const said = safetyEmailSaid(await receiverLanguages(tx).of(host));
  const toHost = pauseEmail({ name: host.name, lift, missed: calls.map((call) => ({ name: call.name, when: (written) => momentWritten(host, written, call.startsAt) })), supportEmail: SUPPORT_EMAIL, homeUrl: `${appUrl()}/` }, said);
  await queueEmail(tx, { to: host.email, subject: toHost.subject, text: toHost.text, key: `calls-paused:${hostId}:${now.getTime()}` });
  if (lift === "admin") {
    // To the founder: English, with the moments as her own time zone has them.
    const missed = calls.map((call) => ({ name: call.name, when: whenFor(host, call.startsAt) }));
    const toFounder = founderEmail({ name: host.name, email: host.email, handle: `${appUrl()}/@${profile.handle}`, missed, adminUrl: `${appUrl()}/admin/people` });
    await tellFounders(tx, { subject: toFounder.subject, text: toFounder.text, key: `calls-paused:${hostId}:${now.getTime()}:founder` });
  }
}

/**
 * What a pause leaves to do outside its own step, each of it safe to run again: "Available now"
 * goes off, requests that waited for her answer end, and the calls she had coming are cancelled at
 * no charge. Only what was made before the pause: she can lift it herself, and what is booked
 * after that is hers to keep, also when this runs late.
 *
 * A pause for being away (`reason`, plans/155, rule 5) leaves nothing to do here: **her booked
 * calls stay booked**, and "Available now" and the requests that waited ended inside the pause's
 * own step (`endRequestsOfAwayHostIn`).
 */
async function finishPause(hostId: string, pausedAt: Date, now: Date, reason: string | null): Promise<void> {
  if (reason === AWAY) return;
  await setAvailableNow({ hostId, on: false, now });
  const failed = await endBookingsOfSuspendedHost(hostId, now, pausedAt);
  if (failed > 0) console.error(`[missed calls] ${failed} coming call(s) of paused host ${hostId} could not be cancelled yet; the helper will retry`);
}

// ---------------------------------------------------------------------------
// The helper's round
// ---------------------------------------------------------------------------

/**
 * Whether Connect cancelled this call because its host did not pass the face check before it: the step that
 * cancels after the last failed try writes that reason on the call's booking (safety/face-check.ts,
 * `cancelIfNotStarted`). A call Connect cancelled for another reason (an account was closed) is not such a call,
 * whatever her tries for it were.
 */
async function keptOutByFaceCheck(reader: Pick<typeof db, "select">, call: Call): Promise<boolean> {
  if (call.cancelledBy !== "admin") return false;
  const [booking] = await reader.select({ endedReason: schema.bookings.endedReason }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
  return booking?.endedReason === KEPT_OUT_BY_FACE_CHECK;
}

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
    // later calls, for a long call by hours. The one exception: a call Connect cancelled because she did not pass
    // the face check before it (plans/179, part 2, B). She could not come to that one, and it is judged below.
    const keptOut = call.cancelledAt !== null && (await keptOutByFaceCheck(tx, call));
    if (call.cancelledAt && !keptOut) {
      await tx.update(calls).set({ missCheckedAt: at, hostMissed: null }).where(eq(calls.id, call.id));
      return "done" as const;
    }
    // The record the charge uses, read inside this step.
    const attendance = keptOut ? null : await loadAttendance(call, now, undefined, tx);
    if (attendance && !attendance.final) return "later" as const;
    const [booking] = await tx.select({ source: schema.bookings.source }).from(schema.bookings).where(eq(schema.bookings.callId, call.id));
    let judgement = attendance === null ? judgeKeptOut(booking?.source ?? null) : judgeCall({
      source: booking?.source ?? null,
      cancelled: Boolean(call.cancelledAt),
      recordComplete: attendance.result.status === "complete",
      hostSeconds: attendance.result.totals?.hostSeconds ?? null,
      customerSeconds: attendance.result.totals?.customerSeconds ?? null,
      // (He blocked her during the call; or he ended it, by who pressed, which a call ended with the earlier button has too.)
      customerShutHerOut: call.hostKeptOutAt !== null || (call.safetyEndedAt !== null && call.safetyEndedBy === call.customerId),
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
      const notJudged = await tx
        .select({ endsAt: calls.endsAt })
        .from(calls)
        .innerJoin(schema.bookings, eq(schema.bookings.callId, calls.id))
        // (A cancelled call says nothing and is left out, but for the one that is judged: cancelled after her last failed face check.)
        .where(and(eq(calls.hostId, hostId), isNull(calls.missCheckedAt), or(isNull(calls.cancelledAt), and(eq(calls.cancelledBy, "admin"), eq(schema.bookings.endedReason, KEPT_OUT_BY_FACE_CHECK))), lt(calls.startsAt, call.startsAt), inArray(schema.bookings.source, BOOKED_SOURCES)));
      // An earlier call that is still running, or ended within the day it can hold her calls back: this one waits
      // for it. (A call cancelled after her last failed face check is judged before its time: the call before it
      // may not be over.)
      if (notJudged.some((earlier) => earlier.endsAt.getTime() >= now.getTime() - DAY_MS)) return "later" as const;
      if (notJudged.length > 0) return ((judgement = "neither"), await written(), "done" as const);
    }

    const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, hostId)).for("update");
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, hostId));
    // A closed account hosts nothing any more: there is nothing to count or to pause.
    if (!profile || !person || person.closedAt) return (await written(), "done" as const);
    // A call judged while she is paused is dated after that pause, whatever this computer's clock says: her box
    // names the misses up to the pause's moment.
    if (profile.callsPausedAt && at.getTime() <= profile.callsPausedAt.getTime()) at = new Date(profile.callsPausedAt.getTime() + 1);
    const effect = afterJudgement({ pausedAt: profile.callsPausedAt, pauseReason: profile.callsPauseReason, missedInARow: profile.missedInARow, onTrial: profile.callsOnTrial, countFrom: profile.callsCountFrom }, call, judgement);
    if (!effect) return (await written(), "done" as const);
    if (!effect.pause) {
      await tx.update(profiles).set({ missedInARow: effect.missedInARow, callsOnTrial: effect.onTrial, updatedAt: at }).where(eq(profiles.userId, hostId));
      await written();
      return "done" as const;
    }
    // Paused for being away already (plans/155, rule 9): her members' months were gone through then. This pause
    // takes that one's place: its own date, its own rule for who lifts it, and her coming calls are cancelled.
    if (!profile.callsPausedAt) givenUp = await pauseMembersInStep(tx, hostId, at);
    await pauseForMissedCallsInStep(tx, profile, effect.pause, call, at);
    await written();
    return "paused" as const;
  });
  if (result === "paused") {
    // The holds of the months that were given up. (If this does not get that far, the membership helper lets them go.)
    for (const monthId of givenUp) await letHoldGo(monthId, at).catch((error) => console.error(`[missed calls] could not let go of month ${monthId} yet; the helper will retry`, error));
    await finishPause(hostId, at, at, null).catch((error) => console.error(`[missed calls] could not finish the pause of host ${hostId} yet; the helper will retry`, error));
  }
  return result;
}

// ---------------------------------------------------------------------------
// A host who is away (plans/155-away-pause-invitation-and-note.md)
// ---------------------------------------------------------------------------

/** From how many different customers a request of this host ran out unanswered since `after`. */
async function customersUnanswered(reader: Pick<typeof db, "select">, hostId: string, after: Date): Promise<number> {
  const [row] = await reader.select({ customers: countDistinct(schema.bookings.customerId) }).from(schema.bookings).where(ranOutUnanswered(hostId, after));
  return Number(row?.customers ?? 0);
}

/**
 * Pauses one host for being away, if the rule still holds once her calendar is ours (rules 1 to 3):
 * a sign-in writes her date without that lock, and she may have come back between the look and
 * this step. In the one step: her profile says "not taking calls" with the reason, her members'
 * months are gone through as at any pause, and she gets one email. Her count of missed calls, "her
 * next call decides" and the date that count starts from stay as they are (rule 9).
 */
async function pauseIfAway(hostId: string, now: Date): Promise<boolean> {
  let givenUp: string[] = [];
  let at = now;
  const paused = await db.transaction(async (tx) => {
    await lockCalendar(tx, hostId);
    at = new Date(Math.max(now.getTime(), Date.now()));
    // Her own row first, then her profile: the order everything else locks the two in (`lockedProfile`). Her row is
    // locked, not only read, because a sign-in writes her date on it without her calendar's lock: it now waits for
    // this step, or was written before this read.
    const [person] = await tx.select({ name: schema.user.name, email: schema.user.email, language: schema.user.language, closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt, lastActiveAt: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, hostId)).for("no key update");
    const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, hostId)).for("update");
    // Only a host who can be asked today (rule 3): not one who is paused already, whose account is paused or closed, or whose page is not open.
    if (!profile || !person || profile.status !== "approved" || profile.callsPausedAt || person.closedAt || person.pausedAt) return false;
    // Nor one whom nobody can book anyway (rule 3), by the one rule booking asks: no hours ahead, no call length, or
    // a price without a way to be paid. A hidden page can still be booked by her members, and by nobody when she has none.
    const members = profile.hidden ? await tx.$count(schema.memberships, and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.status, "active"))) : 0;
    const offer = await offerOf(hostId, tx, { forMember: members > 0 });
    // (A host whom Stripe has not approved yet can be asked for a time, plans/176, part 2: when she lets requests
    // run out, this pause reaches her like any host.)
    if (!offer || !offer.takesRequests) return false;
    const from = awayFrom({ lastActiveAt: person.lastActiveAt, awayFrom: profile.callsAwayFrom });
    // (The rule is asked with the moment the round began: a check script plays a day that is not today.)
    if (!from || !isAway(from, await customersUnanswered(tx, hostId, from), now)) return false;
    await tx.update(profiles).set({ callsPausedAt: at, callsPauseLift: "host", callsPauseReason: AWAY, callsAwayFrom: from, updatedAt: at }).where(eq(profiles.userId, hostId));
    givenUp = await pauseMembersInStep(tx, hostId, at);
    // (Counted before the requests that still wait are ended: those end as "declined", and are not what ran out.)
    const ranOut = await tx.$count(schema.bookings, ranOutUnanswered(hostId, from, at));
    await endRequestsOfAwayHostIn(tx, hostId, at);
    // Written in her language (plans/171, part 5), asked through this step.
    const toHost = awayEmail({ name: person.name, ranOut, homeUrl: `${appUrl()}/` }, safetyEmailSaid(await receiverLanguages(tx).of(person)));
    await queueEmail(tx, { to: person.email, subject: toHost.subject, text: toHost.text, key: `calls-paused:${hostId}:${at.getTime()}` });
    return true;
  });
  if (paused) {
    for (const monthId of givenUp) await letHoldGo(monthId, at).catch((error) => console.error(`[away] could not let go of month ${monthId} yet; the helper will retry`, error));
  }
  return paused;
}

/**
 * One round, about once an hour (rule 4): every host who can be asked, gave no sign of life for 14
 * days and left requests of three different customers unanswered since is paused. The 14th day can
 * come days after the third request ran out, so this cannot hang on a request ending. Returns how
 * many were paused. `only` keeps a check script to its own hosts on a database it shares.
 */
export async function runAwayPauses(now: Date, only?: { hostIds: string[] }): Promise<number> {
  if (only && only.hostIds.length === 0) return 0;
  const longAgo = new Date(now.getTime() - AWAY_DAYS * DAY_MS);
  // A first look without any lock: hosts whose two dates are both old enough, with unanswered requests of enough
  // different customers since the later of the two. So the steps below, each with her calendar's lock, are taken
  // only for the few hosts the rule most likely holds for. The rule itself is asked again in `pauseIfAway`.
  const since = sql`greatest(${schema.user.hostLastActiveAt}, coalesce(${profiles.callsAwayFrom}, ${schema.user.hostLastActiveAt}))`;
  const quiet = await db
    .select({ hostId: profiles.userId })
    .from(profiles)
    .innerJoin(schema.user, eq(schema.user.id, profiles.userId))
    .where(
      and(
        eq(profiles.status, "approved"),
        isNull(profiles.callsPausedAt),
        isNull(schema.user.closedAt),
        isNull(schema.user.pausedAt),
        lte(schema.user.hostLastActiveAt, longAgo),
        or(isNull(profiles.callsAwayFrom), lte(profiles.callsAwayFrom, longAgo)),
        sql`(select count(distinct ${schema.bookings.customerId}) from ${schema.bookings} where ${schema.bookings.hostId} = ${profiles.userId} and ${schema.bookings.stage} = 'ran_out' and ${schema.bookings.endedReason} = ${NOT_ANSWERED} and ${schema.bookings.source} = 'customer' and ${schema.bookings.endedAt} > ${since}) >= ${AWAY_CUSTOMERS}`,
        only ? inArray(profiles.userId, only.hostIds) : undefined,
      ),
    );
  let paused = 0;
  for (const { hostId } of quiet) {
    if (await pauseIfAway(hostId, now).catch((error) => (console.error(`[away] could not look at host ${hostId}; will retry`, error), false))) paused++;
  }
  return paused;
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
    .select({ hostId: profiles.userId, pausedAt: profiles.callsPausedAt, reason: profiles.callsPauseReason })
    .from(profiles)
    .where(and(isNotNull(profiles.callsPausedAt), gte(profiles.callsPausedAt, new Date(now.getTime() - FINISH_DAYS * DAY_MS)), only ? inArray(profiles.userId, only.hostIds) : undefined));
  for (const host of paused) {
    // The clock is read again here: a call that began while this round ran is under way, not "coming".
    // (With the pause's reason: after a pause for being away no call is cancelled, however late this runs.)
    if (host.pausedAt) await finishPause(host.hostId, host.pausedAt, new Date(Math.max(now.getTime(), Date.now())), host.reason).catch((error) => console.error(`[missed calls] could not finish the pause of host ${host.hostId}; will retry`, error));
  }
}

// ---------------------------------------------------------------------------
// Taking calls again
// ---------------------------------------------------------------------------

/**
 * Lifts the pause. By the host herself: only a pause she may lift, and from then on her next
 * booked call decides (rules.ts). By an admin: any pause, and it is a fresh start.
 *
 * A pause for being away (plans/155, rules 7 to 9) is always hers to lift, and its lift leaves her
 * count of missed calls, "her next call decides" and the date that count starts from as they were.
 * Being away is counted anew from this moment, whoever lifted it; her own press is also a sign of
 * life. `away` in the answer says it was this kind.
 *
 * A member whose membership was paused meanwhile is written to: he can resume, which only he can do.
 * A member whose paid month is still running is not (plans/155, rule 6a): he was never written to
 * about the pause, and his pages say he can book again. Calls that were cancelled stay cancelled.
 * Pressing twice does nothing the second time.
 */
export async function takeCallsAgain(input: { hostId: string; by: "host" | "admin"; now: Date }): Promise<{ membersTold: number; lifted: boolean; away: boolean }> {
  const { hostId, by, now } = input;
  return db.transaction(async (tx) => {
    await lockCalendar(tx, hostId);
    // Her own row, then her profile, as everywhere (`lockedProfile`): her press writes her sign of life on her row below.
    const [person] = await tx.select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, hostId)).for("no key update");
    const [profile] = await tx.select().from(profiles).where(eq(profiles.userId, hostId)).for("update");
    if (!profile?.callsPausedAt) return { membersTold: 0, lifted: false, away: false };
    const away = profile.callsPauseReason === AWAY;
    if (by === "host") {
      if (!away && profile.callsPauseLift !== "host") throw new MissedCallsError(CALLS_PAUSE_REFUSALS.onlyApp, { app: APP_NAME, supportEmail: SUPPORT_EMAIL });
      if (!person || person.closedAt || person.pausedAt) throw new MissedCallsError(CALLS_PAUSE_REFUSALS.accountPaused);
    }
    const lifted = { callsPausedAt: null, callsPauseLift: null, callsPauseReason: null, callsAwayFrom: now, updatedAt: now };
    await tx.update(profiles).set(away ? lifted : { ...lifted, missedInARow: 0, callsOnTrial: by === "host", callsCountFrom: now }).where(eq(profiles.userId, hostId));
    // Her own press is a sign of life (rule 8): written down here, not left to the daily renewal of her sign-in.
    if (by === "host") await noteHostActive(hostId, now, tx);

    const paused: Membership[] = await tx
      .select()
      .from(schema.memberships)
      .where(and(eq(schema.memberships.hostId, hostId), eq(schema.memberships.status, "paused"), eq(schema.memberships.pausedReason, HOST_CALLS_PAUSE)));
    for (const membership of paused) await queueHostTakesCallsAgainEmail(tx, membership, now);
    const membersTold = paused.length;
    return { membersTold, lifted: true, away };
  });
}
