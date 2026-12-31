/**
 * A host's calendar settings: time zone, lengths, notice and weekly hours.
 * Everything that changes them goes through here.
 */
import { Temporal } from "@js-temporal/polyfill";
import { and, asc, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import type { DayBlock, HostCalendar } from "@/db/schema";
import { HOURS_REFUSALS } from "./hours-refusals";
import { filled } from "./hours-refused";
import { ownDaysOf } from "./own-days";
import { BREAK_CHOICES_MINUTES, DEFAULT_LENGTHS, HORIZON_CHOICES_WEEKS, isLength, LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES, NOTICE_CHOICES_MINUTES, readLengths } from "./rules";
import { hasBlockFrom, isCalendarZone, todayIn } from "./slots";
import { randomUUID } from "node:crypto";
import type { Membership } from "@/db/schema";
import { giveUpInStep, letHoldGo } from "@/lib/membership/charge";
import { queueLessTimeOfferEmail, queueLessTimeOutcomeEmail, queueMoreTimeOutcomeEmail, queueRenewalStoppedEmail } from "@/lib/membership/emails";
import { endInvitation } from "@/lib/membership/join";
import { lockCalendar, lockMembership, lockMonth } from "@/lib/membership/locks";
import { pausesSooner } from "@/lib/membership/coming-pauses";
import { cutTouchesSomeone, datesCutOf, hostMinutes, lookAhead, saveDateChoices, workOutCut, type Cut, type DatesCut } from "@/lib/membership/room";
import { sql } from "drizzle-orm";
import { lessTimeWhy, NO_MORE_OFFER } from "@/lib/membership/rules";
import type { Tx } from "@/lib/payments/operations";
import { membershipsOnFor } from "@/lib/safety/switches";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { Refusal } from "@/lib/home/refusal";

/**
 * A problem the host can fix. Its message is safe to show them.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). One made from a finished text, as those of a time kept for one
 * person, of proposals and of moving a call still are until the piece of their screen moves them, is shown as it is,
 * in English: its message is that text, to the letter as before.
 *
 * What this file refuses with is the area "hours-refusals" (./hours-refusals.ts; piece 3l). A day or a length in a
 * sentence is put in by `filled` (./hours-refused.ts), which keeps the plain thing beside its English words, so that
 * whoever catches the refusal can have it written the reader's way (`refusedFor`, the same file).
 */
export class CalendarError<T extends string = string> extends Refusal<T> {}

const NO = HOURS_REFUSALS;

const includes = (choices: readonly number[], value: number) => choices.includes(value);

export const CHANGED_MEANWHILE = NO.hoursChangedMeanwhile;
/**
 * What her choices for her members are refused with when they were made on facts that have changed since: the step she
 * was shown is out of date, and she must be shown it again as things stand now. (The page asks by these refusals: `isRefusalOf`, never by their English text.)
 */
export const LOOK_AGAIN = {
  members: NO.lookAgainMembers,
  noCut: NO.lookAgainNoCut,
} as const;

/**
 * Her calendar's time zone alone (the hours screen of `/start`, plans/181): her other choices are not written, so
 * a change of them made at the same moment elsewhere is never put back.
 */
export async function saveCalendarZone(userId: string, timeZone: string): Promise<void> {
  if (!isCalendarZone(timeZone)) throw new CalendarError(NO.zoneNotListed);
  await db.update(schema.hostCalendars).set({ timeZone, updatedAt: new Date() }).where(eq(schema.hostCalendars.userId, userId));
}

/**
 * The host's calendar, created on first use in their own time zone, with calls from 15 minutes to
 * 2 hours. A calendar that already exists is left exactly as it is.
 */
export async function calendarOf(userId: string, fallbackZone: string | null): Promise<HostCalendar> {
  await db
    .insert(schema.hostCalendars)
    .values({ userId, timeZone: fallbackZone && isCalendarZone(fallbackZone) ? fallbackZone : "America/New_York", lengths: DEFAULT_LENGTHS.join(",") })
    .onConflictDoNothing();
  const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId));
  return calendar;
}

/**
 * Her call lengths as she typed them, shortest first, or the refusal that says what is wrong with them
 * (plans/146-three-typed-call-lengths.md): one to three, each a whole number of minutes. The same length twice
 * counts once; a number that is not a length is refused, never dropped: nothing is saved in her name that she did
 * not type.
 */
export function checkedLengths(typed: readonly number[]): number[] {
  const lengths = [...new Set(typed)].sort((a, b) => a - b);
  if (lengths.length === 0) throw new CalendarError(NO.lengthsNone);
  if (!lengths.every(isLength)) throw new CalendarError(NO.lengthsWrong, { min: MIN_LENGTH_MINUTES, max: MAX_LENGTH_MINUTES });
  if (lengths.length > LENGTHS_MOST) throw new CalendarError(NO.lengthsTooMany, { most: LENGTHS_MOST });
  return lengths;
}

/**
 * Her call lengths, written inside the step that makes or changes her profile on "My price"
 * (plans/198-call-lengths-on-my-price.md): both are saved, or neither (Astra's check of the code, 31 December
 * 2026: written apart, a refused profile left other lengths behind than the form showed). Her calendar is made
 * for it if it is not there, as `calendarOf` makes it, and nothing else of it is touched: a change of her notice
 * or her break made elsewhere at the same moment is not put back. Checked as her hours page checks them.
 */
export async function saveCallLengthsIn(tx: Tx, userId: string, fallbackZone: string | null, typed: readonly number[]): Promise<void> {
  const lengths = checkedLengths(typed).join(",");
  await tx
    .insert(schema.hostCalendars)
    .values({ userId, timeZone: fallbackZone && isCalendarZone(fallbackZone) ? fallbackZone : "America/New_York", lengths })
    .onConflictDoUpdate({ target: schema.hostCalendars.userId, set: { lengths, updatedAt: new Date() } });
}

export async function saveCalendarChoices(
  userId: string,
  input: { timeZone: string; lengths: number[]; noticeMinutes: number; horizonWeeks: number; breakMinutes: number },
): Promise<void> {
  if (!isCalendarZone(input.timeZone)) throw new CalendarError(NO.zoneNotListed);
  const lengths = checkedLengths(input.lengths);
  if (!includes(NOTICE_CHOICES_MINUTES, input.noticeMinutes)) throw new CalendarError(NO.noticeNotListed);
  if (!includes(HORIZON_CHOICES_WEEKS, input.horizonWeeks)) throw new CalendarError(NO.horizonNotListed);
  if (!includes(BREAK_CHOICES_MINUTES, input.breakMinutes)) throw new CalendarError(NO.breakNotListed);
  await db
    .update(schema.hostCalendars)
    .set({ timeZone: input.timeZone, lengths: lengths.join(","), noticeMinutes: input.noticeMinutes, horizonWeeks: input.horizonWeeks, breakMinutes: input.breakMinutes, updatedAt: new Date() })
    .where(eq(schema.hostCalendars.userId, userId));
}

/** "18:30" as minutes from midnight, or null. */
function minutesOf(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return Number(match[1]) <= 23 && Number(match[2]) <= 59 ? minutes : null;
}

/** A stretch of weekly hours in minutes from midnight. An end of 1440 is midnight at the end of the day. */
export type WeeklyBlock = { weekday: number; startMinute: number; endMinute: number; membersOnly: boolean };
/** A stretch of weekly hours as the host types it. "To" of 00:00 means midnight at the end of the day. */
export type HoursInput = { weekday: number; from: string; to: string; membersOnly?: boolean };
/** One change of weekly hours: a stretch removed, a stretch added, or both in one go (a stretch changed or moved). */
export type HoursChange = { remove?: string; add?: HoursInput };
/** What the host decided for one of her members in the step that cuts her hours. */
export type MemberChoice = { membershipId: string; choice: "keep" | "less" | "pause"; minutes?: number };

/** Applies one change to the weekly hours, inside the caller's step. Checks the typed times as before. */
async function applyHoursChange(tx: Tx, userId: string, change: HoursChange): Promise<void> {
  if (change.remove !== undefined) {
    const valid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(change.remove);
    const removed = valid ? await tx.delete(schema.weeklyHours).where(and(eq(schema.weeklyHours.id, change.remove), eq(schema.weeklyHours.hostId, userId))).returning({ id: schema.weeklyHours.id }) : [];
    // A stretch that is being changed or moved must still be there: otherwise this would add hours instead of moving them.
    if (change.add && removed.length === 0) throw new CalendarError(CHANGED_MEANWHILE);
    if (!valid) return;
  }
  if (change.add) {
    const start = minutesOf(change.add.from);
    const typedEnd = minutesOf(change.add.to);
    const weekday = change.add.weekday;
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) throw new CalendarError(NO.chooseDay);
    if (start === null || typedEnd === null) throw new CalendarError(NO.bothTimes);
    await addStretch(tx, userId, { weekday, startMinute: start, endMinute: typedEnd === 0 ? 1440 : typedEnd, membersOnly: change.add.membersOnly === true });
  }
}

/** How many stretches a day can have, a weekday of the usual week and a date with its own hours alike. */
const STRETCHES_A_DAY = 6;

/** One stretch of weekly hours added inside the caller's step, with the checks every way of adding hours shares. */
async function addStretch(tx: Tx, userId: string, stretch: WeeklyBlock): Promise<void> {
  const { weekday, startMinute: start, endMinute: end } = stretch;
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) throw new CalendarError(NO.chooseDay);
  if (end <= start) throw new CalendarError(NO.endAfterStart);
  const sameDay = await tx.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, userId), eq(schema.weeklyHours.weekday, weekday)));
  if (sameDay.some((h) => start < h.endMinute && end > h.startMinute)) throw new CalendarError(NO.hoursOverlap, filled.weekday(weekday));
  if (sameDay.length >= STRETCHES_A_DAY) throw new CalendarError(NO.hoursTooMany, filled.weekday(weekday));
  // The tick does not change the week's total, so it never starts the step for a cut in hours.
  await tx.insert(schema.weeklyHours).values({ hostId: userId, weekday, startMinute: start, endMinute: end, membersOnly: stretch.membersOnly });
}

class NothingSaved extends Error {
  constructor(readonly cut: Cut) {
    super("nothing saved");
  }
}

/** The same for the step about dates she took off (plans/191, rule 2). */
class NothingSavedDates extends Error {
  constructor(readonly cut: DatesCut) {
    super("nothing saved");
  }
}

/** Her choices in the step about dates she took off: keep or pause for each member she was asked about, with her message to each one she pauses, and the mark of what she was shown. */
export type DateChoices = { mark: string; members: Array<{ membershipId: string; choice: "keep" | "pause"; note?: string }> };

/**
 * What a change of weekly hours would need of the host's members, worked out WITHOUT saving
 * anything: the change is made inside a step that is then thrown away. For the page that shows
 * the host her members and her choices before she confirms.
 */
export async function previewWeeklyHoursChange(userId: string, change: HoursChange, now: Date = new Date()): Promise<Cut> {
  try {
    await db.transaction(async (tx) => {
      await lockCalendar(tx, userId);
      await applyHoursChange(tx, userId, change);
      throw new NothingSaved(await workOutCut(tx, userId, now));
    });
  } catch (error) {
    if (error instanceof NothingSaved) return error.cut;
    throw error;
  }
  throw new Error("unreachable");
}

/**
 * Every change of weekly hours: one step under the host's calendar lock (the lock a booking and
 * a membership take), so hours cannot change while a time is being booked or a place is given.
 *
 * A change that leaves less than the host's members need for their next months is saved only
 * together with her choice for each of them (the rulebook's "When a host later offers fewer
 * hours"): keep, offer less time, or pause after this month, so that those she keeps fit. The
 * choices carry the mark of the preview they were made on; if anything about her members changed
 * since, nothing is saved. Without choices such a cut is refused with a plain sentence.
 *
 * Months that have started are never touched. Open invitations give way before members: the ones
 * that no longer fit beside what she owes are taken back, the oldest staying first.
 */
export async function changeWeeklyHours(
  userId: string,
  change: HoursChange,
  choices?: { mark: string; members: MemberChoice[] },
  asOf: Date = new Date(),
  /**
   * `unseen`: for a caller that worked the change out first and found that it touches nobody (the phone app). If,
   * now that the calendar is held, it would after all leave a member without room or take an invitation back, and
   * no choices came with it, nothing is saved and this sentence is said. The website does not pass it.
   */
  options: { unseen?: string } = {},
): Promise<void> {
  let now = asOf;
  const letGo = await db.transaction(async (tx) => {
    await lockCalendar(tx, userId);
    // The clock is read again now that the lock is held: an offer of less time must still be answerable when it is saved, not when the wait for the lock began.
    now = new Date(Math.max(asOf.getTime(), Date.now()));
    const before = await hostMinutes(tx, userId);
    await applyHoursChange(tx, userId, change);
    // Hours that stay the same or grow promise nothing less: nothing more to do, and no member is looked at.
    if ((await hostMinutes(tx, userId)) >= before) {
      // Choices for members belong to a cut. If this change no longer makes the week shorter (the stretch was changed or
      // removed meanwhile), nothing is saved, so that nobody is told their choices were kept when they were not looked at.
      if (choices) throw new CalendarError(LOOK_AGAIN.noCut);
      return [];
    }
    const cut = await workOutCut(tx, userId, now);
    if (!choices && options.unseen && cutTouchesSomeone(cut)) throw new CalendarError(options.unseen);
    if (cut.needed > cut.hoursAfter && !choices) {
      // Thrown inside the step, so the hours stay as they were.
      throw new CalendarError(NO.membersNoFit, filled.room(cut.needed, cut.hoursAfter));
    }
    return choices ? saveCut(tx, userId, cut, choices, now) : takeBackWhatNoLongerFits(tx, cut, now);
  });
  for (const monthId of letGo) {
    await letHoldGo(monthId, now).catch((error) => console.error(`[membership] could not let go of month ${monthId} yet; the helper will retry`, error));
  }
}

/**
 * Invitations that no longer fit beside what the host owes are taken back, and so are offers of more time that no
 * longer fit (plans/133). Every membership is locked first, in one order. Returns nothing to let go.
 */
async function takeBackWhatNoLongerFits(tx: Tx, cut: Cut, now: Date): Promise<string[]> {
  const locked = new Map<string, Membership>();
  for (const id of [...new Set([...cut.invitationsTakenBack, ...cut.moreOffersTakenBack])].sort()) locked.set(id, await lockMembership(tx, id));
  for (const id of cut.moreOffersTakenBack) await takeBackMoreOffer(tx, locked.get(id)!, now);
  for (const id of cut.invitationsTakenBack) await endInvitation(tx, locked.get(id)!, "taken_back", now);
  return [];
}

/** One offer of more time is taken back because the host's hours no longer hold it: nothing else about the membership changes, and the member is told. */
async function takeBackMoreOffer(tx: Tx, membership: Membership, now: Date): Promise<void> {
  if (!membership.moreOfferId || membership.status === "paused" || membership.status === "ended") return;
  await tx.update(schema.memberships).set({ ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membership.id));
  await queueMoreTimeOutcomeEmail(tx, membership, { offerId: membership.moreOfferId, outcome: "taken_back", offeredMinutes: membership.moreOfferMinutes ?? 0 });
}

/** Saves the host's choices for her members with the cut, in the same step. Returns the months whose open payment must be cancelled after it. */
async function saveCut(tx: Tx, userId: string, cut: Cut, choices: { mark: string; members: MemberChoice[] }, now: Date): Promise<string[]> {
  if (choices.mark !== cut.mark) throw new CalendarError(LOOK_AGAIN.members);
  const chosen = new Map(choices.members.map((choice) => [choice.membershipId, choice]));
  const [lengthsRow] = await tx.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId));
  const offered = readLengths(lengthsRow?.lengths ?? "");
  const shortestCallMinutes = offered.length > 0 ? Math.min(...offered) : null;
  let kept = 0;
  for (const member of cut.members) {
    const choice = chosen.get(member.membershipId);
    if (!choice) throw new CalendarError(NO.chooseForEach);
    if (choice.choice === "less") {
      // Only a member whose month has started, and who has no open offer already: one offer at a time.
      if (!member.monthStarted || member.openOfferMinutes !== null) throw new CalendarError(NO.lessOnlyStarted);
      const refused = lessTimeWhy({ offeredMinutes: choice.minutes ?? 0, minutesNow: member.minutes, shortestCallMinutes });
      // What a membership's own rules refuse an offer of less time with: its own sentence (the area "membership-refusals"), which whoever catches it says in the reader's language (`refusedFor`).
      if (refused) throw new CalendarError(refused.sentence, refused.values);
      kept += choice.minutes!;
    } else if (choice.choice === "keep") {
      // A member with an open offer who is kept is left with that offer, and counts with its smaller time.
      kept += member.openOfferMinutes ?? member.minutes;
    }
  }
  if (kept > cut.hoursAfter) throw new CalendarError(NO.keptTooMuch, filled.room(kept, cut.hoursAfter));

  // Every membership this touches is locked first, in one order; their months only after.
  const locked = new Map<string, Membership>();
  for (const id of [...cut.members.map((member) => member.membershipId), ...cut.invitationsTakenBack].sort()) locked.set(id, await lockMembership(tx, id));
  const letGo: string[] = [];
  for (const member of cut.members) {
    const choice = chosen.get(member.membershipId)!;
    const membership = locked.get(member.membershipId)!;
    // Read again now that it is held: a membership that was paused or ended since the cut was worked out (one of
    // the two accounts was paused in this very moment, say) takes no place any more, and is left exactly as it is.
    // Writing a host's stop on it would wipe the reason of its pause, and with it the pay-back of its month.
    if (membership.status === "paused" || membership.status === "ended") continue;
    const month = membership.currentMonthId ? await lockMonth(tx, membership.currentMonthId) : null;
    if (choice.choice === "pause") {
      if (month?.status === "to_pay") {
        // No month that has started (a payment being tried, or a renewal only just written down): paused at once, and the open payment is cancelled.
        if (await giveUpInStep(tx, { membership, month }, "given_up", now, "host")) letGo.push(month.id);
        continue;
      }
      // Pausing takes an open offer back, of less time and of more time alike.
      await tx.update(schema.memberships).set({ hostStoppedAt: now, pausedReason: null, offerId: null, offerMonthId: null, offeredMinutes: null, offeredAt: null, ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membership.id));
      if (membership.offerId && membership.offeredMinutes) await queueLessTimeOutcomeEmail(tx, membership, { offerId: membership.offerId, outcome: "taken_back_paused", offeredMinutes: membership.offeredMinutes });
      else if (month?.endsAt) await queueRenewalStoppedEmail(tx, membership, "host", month.endsAt, now);
    } else if (choice.choice === "less") {
      // An offer must still be answerable: the member has until their month ends, strictly before it.
      if (!month?.endsAt || month.endsAt <= now || (month.status !== "running" && month.status !== "held")) throw new CalendarError(NO.monthJustEnded);
      const offerId = randomUUID();
      // (The two offers are never open together: an offer of more time gives way to this one.)
      await tx.update(schema.memberships).set({ offerId, offerMonthId: month.id, offeredMinutes: choice.minutes!, offeredAt: now, ...NO_MORE_OFFER, updatedAt: now }).where(eq(schema.memberships.id, membership.id));
      await queueLessTimeOfferEmail(tx, membership, { offerId, offeredMinutes: choice.minutes!, minutesNow: member.minutes, pricePer15Cents: membership.ownPricePer15Cents ?? 0, currency: month.currency, answerBy: month.endsAt });
    }
  }
  // An offer of more time that no longer fits is taken back for a member she keeps as they are. (A pause, and an
  // offer of less time, have taken it back above.)
  for (const id of cut.moreOffersTakenBack) if (chosen.get(id)?.choice === "keep") await takeBackMoreOffer(tx, locked.get(id)!, now);
  for (const id of cut.invitationsTakenBack) await endInvitation(tx, locked.get(id)!, "taken_back", now);
  return letGo;
}

// ---------------------------------------------------------------------------
// A whole set of changes, saved in one step (plans/94-available-hours-calendar.md)
// ---------------------------------------------------------------------------

/**
 * Everything the host changed on her calendar of hours before she pressed Save: weekly stretches removed (by id) and
 * added (a stretch that is changed or moved is removed and added in the same set), and dates given their own hours:
 * the full list for the day (an empty list closes the date), or null to put the date back to the usual week.
 */
export type HoursSet = { remove: string[]; add: WeeklyBlock[]; dates: Array<{ day: string; hours: DayBlock[] | null }> };

/** The most one Save can carry: every stretch of a full week, and a year of dates (a date can be given its own hours up to a year ahead). More than that is no calendar a person painted. */
const SET_AT_MOST = { stretches: 7 * STRETCHES_A_DAY, dates: 367 };

const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
/** Whole minutes inside one day, and a "members only" that is a yes or a no (or left out): a tick sent as anything else is refused, never read as "for everyone". */
const isBlock = (block: { startMinute: unknown; endMinute: unknown; membersOnly?: unknown }): boolean =>
  Number.isInteger(block.startMinute) && Number.isInteger(block.endMinute) && (block.startMinute as number) >= 0 && (block.endMinute as number) <= 1440 && (block.membersOnly === undefined || typeof block.membersOnly === "boolean");

/**
 * The set as it will be saved, or a CalendarError: every part of its kind, each date named once and a real date, each
 * date's list in order with no two blocks over each other. Nothing here reads the database.
 */
function checkedSet(set: HoursSet): HoursSet {
  const shaped = set && Array.isArray(set.remove) && Array.isArray(set.add) && Array.isArray(set.dates);
  if (!shaped || set.remove.length > SET_AT_MOST.stretches || set.add.length > SET_AT_MOST.stretches || set.dates.length > SET_AT_MOST.dates) throw new CalendarError(NO.hoursGone);
  if (!set.remove.every(isId) || new Set(set.remove).size !== set.remove.length) throw new CalendarError(NO.hoursGone);
  if (!set.add.every((stretch) => stretch && typeof stretch === "object" && isBlock(stretch))) throw new CalendarError(NO.hoursGone);
  const days = new Set<string>();
  const dates = set.dates.map((date) => {
    let real = false;
    try {
      // Written exactly "2026-12-21", and a date that exists.
      real = typeof date?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.day) && Temporal.PlainDate.from(date.day).toString() === date.day;
    } catch {
      // Not a date.
    }
    if (!real || days.has(date.day) || (date.hours !== null && !Array.isArray(date.hours))) throw new CalendarError(NO.hoursGone);
    days.add(date.day);
    if (date.hours === null) return { day: date.day, hours: null };
    if (!date.hours.every((block) => block && typeof block === "object" && isBlock(block))) throw new CalendarError(NO.hoursGone);
    const hours = date.hours.map((block) => ({ startMinute: block.startMinute, endMinute: block.endMinute, membersOnly: block.membersOnly === true })).sort((a, b) => a.startMinute - b.startMinute);
    if (hours.some((block) => block.endMinute <= block.startMinute)) throw new CalendarError(NO.endAfterStart);
    if (hours.some((block, i) => i > 0 && block.startMinute < hours[i - 1].endMinute)) throw new CalendarError(NO.dayOverlap, filled.date(date.day));
    if (hours.length > STRETCHES_A_DAY) throw new CalendarError(NO.dayTooMany, filled.date(date.day));
    return { day: date.day, hours };
  });
  return { remove: set.remove, add: set.add.map((stretch) => ({ weekday: stretch.weekday, startMinute: stretch.startMinute, endMinute: stretch.endMinute, membersOnly: stretch.membersOnly === true })), dates };
}

/**
 * Saves a whole set of changes to the host's hours, or nothing of it: one step under her calendar's lock.
 *
 * Whether her members are touched is decided once, from her usual week before and after the whole set. A week that
 * is no shorter touches nobody: stretches moved, a "Members only" tick, and dates with their own hours (which never
 * count for members' room) can therefore never start the step for a cut. A week that is
 * shorter is worked out as changeWeeklyHours works it out. If her members would no longer fit, or an invitation
 * would be taken back, and she has not chosen yet, nothing is saved and the answer is that step (`ask`): she is
 * always shown it first. With her choices the set and the choices are saved together, against the mark of what she
 * was shown.
 *
 * Dates she took off (plans/191-members-when-dates-are-taken-off.md, rule 2), for a caller that knows that step
 * (`dates.knows`, or her choices in it): once the set is applied, and her choices for a shorter week with it, the
 * app looks ahead at every member's coming months. If someone would be paused who would not have been before this
 * Save, or earlier than before, and she has not chosen in that step yet, nothing is saved and the answer is that
 * step (`askDates`). With her choices, the set, the choices of both steps and her message are saved together.
 * Nothing is sent to anybody then: a renewal counts again when the month ends.
 *
 * The older functions above (changeWeeklyHours and the rest) stay as they are for the phone apps that are already
 * installed; this stands beside them and uses the same pieces.
 */
export async function saveHours(
  userId: string,
  sent: HoursSet,
  choices?: { mark: string; members: MemberChoice[] },
  asOf: Date = new Date(),
  dates: { knows?: boolean; choices?: DateChoices } = {},
): Promise<{ saved: true } | { ask: Cut } | { askDates: DatesCut }> {
  const set = checkedSet(sent);
  // Her choices are of their kind before anything is done with them: a choice that is none of the three would keep a member without counting their time.
  if (choices && (typeof choices.mark !== "string" || !Array.isArray(choices.members) || !choices.members.every((one) => one && typeof one.membershipId === "string" && (one.choice === "keep" || one.choice === "less" || one.choice === "pause")))) {
    throw new CalendarError(NO.chooseForEach);
  }
  // The same rule the page shows the tick by. A tick that cannot be kept is refused, never saved as hours for everyone.
  const dateChoices = dates.choices;
  if (dateChoices && (typeof dateChoices.mark !== "string" || !Array.isArray(dateChoices.members) || !dateChoices.members.every((one) => one && typeof one.membershipId === "string" && (one.choice === "keep" || one.choice === "pause")))) {
    throw new CalendarError(NO.chooseKeepOrPause);
  }
  const forMembers = set.add.some((stretch) => stretch.membersOnly) || set.dates.some((date) => date.hours?.some((block) => block.membersOnly));
  if (forMembers && !(await mayPaintMemberHours(userId))) throw new CalendarError(NO.membersNotYetKeep);
  let now = asOf;
  let letGo: string[];
  try {
    letGo = await db.transaction(async (tx) => {
      await lockCalendar(tx, userId);
      now = new Date(Math.max(asOf.getTime(), Date.now()));
      const [calendar] = await tx.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId));
      if (!calendar) throw new CalendarError(NO.wentWrong);
      const before = await hostMinutes(tx, userId);
      // Who would be paused as her calendar stands before this Save: what the look ahead after it is held against.
      const aheadBefore = dates.knows || dateChoices ? await lookAhead(tx, userId, now) : null;

      // The usual week: removals first, so that a stretch can be moved onto the place of one that goes.
      for (const id of set.remove) {
        const removed = await tx.delete(schema.weeklyHours).where(and(eq(schema.weeklyHours.id, id), eq(schema.weeklyHours.hostId, userId))).returning({ id: schema.weeklyHours.id });
        if (removed.length === 0) throw new CalendarError(CHANGED_MEANWHILE);
      }
      for (const stretch of set.add) await addStretch(tx, userId, stretch);

      // Dates with their own hours: from today on in her calendar's time zone. A date that has passed is never written or removed.
      const today = todayIn(calendar.timeZone, now);
      const last = Temporal.PlainDate.from(today).add({ years: 1 }).toString();
      for (const date of set.dates) {
        if (date.day < today) throw new CalendarError(NO.dayPast);
        if (date.day > last) throw new CalendarError(NO.dayTooFar);
        if (date.hours === null) await tx.delete(schema.dayHours).where(and(eq(schema.dayHours.hostId, userId), eq(schema.dayHours.day, date.day)));
        else await tx.insert(schema.dayHours).values({ hostId: userId, day: date.day, hours: date.hours }).onConflictDoUpdate({ target: [schema.dayHours.hostId, schema.dayHours.day], set: { hours: date.hours } });
      }

      let open: string[] = [];
      // A usual week that stays the same or grows promises nothing less: no member is looked at for it, and choices for a shorter week belong to nothing.
      if ((await hostMinutes(tx, userId)) >= before) {
        if (choices) throw new CalendarError(LOOK_AGAIN.noCut);
      } else {
        const cut = await workOutCut(tx, userId, now);
        if (choices) open = await saveCut(tx, userId, cut, choices, now);
        // Thrown inside the step, so nothing of the set stays: she is shown her members, and any invitation that would go, first.
        else if (cutTouchesSomeone(cut)) throw new NothingSaved(cut);
      }
      // Dates she took off: the look ahead again, with the hours as they would be (and her choices for a shorter week).
      if (aheadBefore) {
        const aheadAfter = await lookAhead(tx, userId, now);
        if (dateChoices) {
          await saveDateChoices(tx, userId, aheadAfter, dateChoices, {
            stale: () => new CalendarError(LOOK_AGAIN.members),
            chooseForEach: () => new CalendarError(NO.chooseKeepOrPause),
            keptNoFit: () => new CalendarError(NO.keptDatesNoFit),
          });
        } else if (pausesSooner(aheadBefore.walk, aheadAfter.walk)) {
          throw new NothingSavedDates(datesCutOf(aheadAfter));
        }
      }
      return open;
    });
  } catch (error) {
    if (error instanceof NothingSaved) return { ask: error.cut };
    if (error instanceof NothingSavedDates) return { askDates: error.cut };
    throw error;
  }
  for (const monthId of letGo) {
    await letHoldGo(monthId, now).catch((error) => console.error(`[membership] could not let go of month ${monthId} yet; the helper will retry`, error));
  }
  return { saved: true };
}

/** Adds a stretch of weekly hours. */
export async function addWeeklyHours(userId: string, input: HoursInput): Promise<void> {
  await changeWeeklyHours(userId, { add: input });
}

/**
 * The same hours added on several days at once (plans/75-easier-to-use.md, Part 5a): one step under
 * the calendar's lock, all or nothing. If one day is refused (it overlaps hours she already has,
 * say), nothing is saved for any day. Adding hours never makes a week shorter, so no member is
 * looked at. Answers with the days the hours were added on, each once, in the week's order.
 */
export async function addWeeklyHoursOnDays(userId: string, input: { weekdays: number[]; from: string; to: string; membersOnly?: boolean }): Promise<number[]> {
  const weekdays = [...new Set(input.weekdays)].sort((a, b) => a - b);
  if (weekdays.length === 0) throw new CalendarError(NO.chooseDay);
  await db.transaction(async (tx) => {
    await lockCalendar(tx, userId);
    for (const weekday of weekdays) await applyHoursChange(tx, userId, { add: { weekday, from: input.from, to: input.to, membersOnly: input.membersOnly } });
  });
  return weekdays;
}

/** Removes a stretch of weekly hours. Refused when the host's members would no longer fit and she has not chosen what happens to them. */
export async function removeWeeklyHours(userId: string, id: string): Promise<void> {
  await changeWeeklyHours(userId, { remove: id });
}

/** A date-and-time typed into a form ("2026-12-24T09:00"), read in the given time zone. */
export function momentIn(timeZone: string, typed: string): Date | null {
  try {
    return new Date(Temporal.PlainDateTime.from(typed).toZonedDateTime(timeZone, { disambiguation: "compatible" }).epochMilliseconds);
  } catch {
    return null;
  }
}

/**
 * Whether this host may keep hours for members only: she offers a membership (her own membership
 * is switched on, which needs an approved page, a price and a ready payout account) and the
 * founder's memberships switch covers her; or she already has such hours, weekly or on a date (months that are paid for
 * go on while a switch is off, and so do her members' hours). With memberships on for everyone,
 * the founder's switch alone is not enough: a host who cannot have members must not be able to
 * hide her hours from ordinary customers. The calendar page and its action both ask here, so the
 * tick is never shown and then ignored.
 */
export async function mayKeepMemberHours(userId: string): Promise<boolean> {
  const [offer] = await db.select({ on: schema.membershipOffers.on }).from(schema.membershipOffers).where(eq(schema.membershipOffers.hostId, userId));
  if (offer?.on && (await membershipsOnFor(userId))) return true;
  const [has] = await db.select({ id: schema.weeklyHours.id }).from(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, userId), eq(schema.weeklyHours.membersOnly, true))).limit(1);
  if (has) return true;
  // The same for a date with its own hours (plans/94): a block for members only on any date she has.
  const [dated] = await db.select({ day: schema.dayHours.day }).from(schema.dayHours).where(and(eq(schema.dayHours.hostId, userId), sql`jsonb_path_exists(${schema.dayHours.hours}, '$[*] ? (@.membersOnly == true)')`)).limit(1);
  return Boolean(dated);
}

/**
 * Whether the host has any hours to be booked in: weekly hours, or a real block on a date from today on (in her
 * calendar's time zone). A date she is closed on, and a date that has passed, are no hours. offerOf
 * (booking/bookings.ts) asks the same before it says she can be booked.
 */
export async function hasHours(userId: string, now: Date): Promise<boolean> {
  const [weekly] = await db.select({ id: schema.weeklyHours.id }).from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, userId)).limit(1);
  if (weekly) return true;
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, userId));
  return calendar ? hasBlockFrom(await ownDaysOf(db, userId), todayIn(calendar.timeZone, now)) : false;
}

/** Her usual week, in the order of the week. */
export async function weeklyHoursOf(userId: string) {
  return db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, userId)).orderBy(asc(schema.weeklyHours.weekday), asc(schema.weeklyHours.startMinute));
}

export { clockText } from "./calendar-words";

/** How a moment is written for a reader: the American way in English, as it always was, and each other language's own way. */
const writtenFor = (language: Language) => (language === ENGLISH ? "en-US" : language);

/**
 * A moment written out in a given time zone, for the host's own lists: "Sat, Dec 12, 2026, 9:00 AM". `language`: the
 * language of the sentence it is put into (plans/171, part 3, piece 3l); left out, English as before.
 */
export function inZone(timeZone: string, moment: Date, language: Language = ENGLISH): string {
  return new Intl.DateTimeFormat(writtenFor(language), { timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(moment);
}

/** The day alone, written as `inZone` writes it: "Nov 20, 2026". */
export function dayInZone(timeZone: string, moment: Date, language: Language = ENGLISH): string {
  return new Intl.DateTimeFormat(writtenFor(language), { timeZone, month: "short", day: "numeric", year: "numeric" }).format(moment);
}

/**
 * Whether hours for members only may be SAVED for her: the rule above, and also a host who is able to offer a
 * membership and has not offered it yet (the founder, 30 December 2026: she chooses her hours for members before she
 * presses "Offer membership"; such hours count as room, so they can be what lets her offer at all). "Able": memberships
 * are open for her, she has a price, and the payment company pays her out. Until she offers, nobody can book such hours.
 * (Her page "Available hours" still offers "Members only" by the rule above: a host with no membership is not asked there.)
 */
export async function mayPaintMemberHours(userId: string): Promise<boolean> {
  if (await mayKeepMemberHours(userId)) return true;
  if (!(await membershipsOnFor(userId))) return false;
  const [able] = await db
    .select({ userId: schema.hostProfiles.userId })
    .from(schema.hostProfiles)
    .innerJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .where(and(eq(schema.hostProfiles.userId, userId), gt(schema.hostProfiles.pricePer15Cents, 0), eq(schema.hostSettings.payoutsReady, true)))
    .limit(1);
  return Boolean(able);
}
