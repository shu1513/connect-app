/**
 * A host's hours and rules, for the phone app (plans/45-phone-apps/15-a-hosts-hours.md): what the
 * website's calendar page shows, from the same readings and with the same sentences, and its
 * steps on the very functions the website's forms call.
 *
 * One thing is the app's own (decision 5). While memberships are not fully on for the apps, a
 * change of hours made in the app must not do anything to members unseen: hours for members only
 * are shown and cannot be changed, and a cut that would need a choice about a member, or would
 * take an invitation back, is refused. That is decided here, where the change is saved, by THE
 * rule (rules.ts, mayInApp).
 *
 * A time kept for one person (part 15b) is on this screen too, as on the website's page: who she
 * can keep one for, keeping one, removing one. Each person is sent as a choice the server made,
 * never as an account id.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { ownBookingsTakingTime } from "@/lib/booking/bookings";
import {
  addTimeOff,
  addWeeklyHoursOnDays,
  CalendarError,
  calendarOf,
  changeWeeklyHours,
  hasHours,
  hoursAndTimeOff,
  inZone,
  mayKeepMemberHours,
  previewWeeklyHoursChange,
  removeTimeOff,
  saveCalendarChoices,
  type HoursChange,
  momentIn,
  dayInZone,
  type HoursInput,
  type MemberChoice,
} from "@/lib/booking/calendar";
import { keepTime, keptIntroWords, keptTimesOfHost, peopleToKeepFor, removeKeptTime } from "@/lib/booking/kept-times";
import { KEPT_WORDS } from "@/lib/booking/kept-words";
import {
  breakChoice,
  CALENDAR_WORDS,
  lengthsHintFor,
  clockText,
  CUT_WORDS,
  cutChange,
  cutInvitations,
  cutLeaving,
  cutMember,
  cutNeeded,
  cutOpenOffer,
  cutOwed,
  DAYS,
  horizonChoice,
  hoursAddedOn,
  hoursLine,
  noticeChoice,
  ownLine,
  zoneWords,
} from "@/lib/booking/calendar-words";
import { profileCountry } from "@/lib/payments/hosts";
import { paymentTermsFor } from "@/lib/payments/pay-way";
import { AFTER_CALL_MINUTES, BREAK_CHOICES_MINUTES, DEFAULT_LENGTHS, firstLength, HORIZON_CHOICES_WEEKS, isUuid, LENGTH_CHOICES_MINUTES, lengthRange, lengthWords, NOTICE_CHOICES_HOURS, readLengths } from "@/lib/booking/rules";
import { isCalendarZone } from "@/lib/booking/slots";
import { hostMinutes, type Cut } from "@/lib/membership/room";
import { MEMBERSHIP, timeWords } from "@/lib/membership/rules";
import { timeZones } from "@/lib/time-zones";
import { markFor } from "./mark";
import { mayInApp } from "./rules";
import type { AppCalendar, AppCalendarCut, AppCalendarDone, AppMemberships } from "./types";

type Host = { id: string; timeZone: string | null; paused: boolean };

/**
 * A person a host can keep a time for, as the app is sent them: a mark only this server can make, of this host and
 * this person together. It names nobody to anyone else, and is of no use for another host. (How a mark is made,
 * and that none is made without the server's secret, is in mark.ts. These marks are exactly what they were.)
 */
function personKey(hostId: string, customerId: string): string {
  return markFor("kept-for", hostId, customerId);
}

/** May a change of hours made in the app touch members: their hours, a choice about them, an invitation? Only with memberships fully on for the apps. */
const mayTouchMembers = (position: AppMemberships) => mayInApp(position, "host_sell");

/**
 * The calendar screen. Reading it only reads: a host who never opened her calendar is shown what
 * it would start with, and no row is made (the website's page makes the row; here the first step
 * that saves something does).
 */
export async function calendarFor(person: Host, position: AppMemberships, now: Date): Promise<AppCalendar> {
  const [saved] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, person.id));
  const calendar = saved ?? { timeZone: person.timeZone && isCalendarZone(person.timeZone) ? person.timeZone : "America/New_York", lengths: DEFAULT_LENGTHS.join(","), noticeHours: 24, horizonWeeks: 4, breakMinutes: 5 };
  // (Her own bookings are read with the break shown here, also when she has no calendar row yet.)
  const [{ hours, off }, own, keepsMemberHours, keepFor, keptTimes, anyHours] = await Promise.all([hoursAndTimeOff(person.id, now), ownBookingsTakingTime(person.id, now, calendar.breakMinutes), mayKeepMemberHours(person.id), peopleToKeepFor(person.id, now), keptTimesOfHost(person.id, now), hasHours(person.id, now)]);
  const full = mayTouchMembers(position);
  const readLengthsSaved = readLengths(calendar.lengths);
  const lengths = readLengthsSaved.length > 0 ? readLengthsSaved : DEFAULT_LENGTHS;
  const zone = calendar.timeZone;
  return {
    paused: person.paused ? CALENDAR_WORDS.paused : null,
    title: CALENDAR_WORDS.title,
    intro: CALENDAR_WORDS.intro,
    hours: {
      title: CALENDAR_WORDS.hoursTitle,
      zoneWords: zoneWords(zone),
      // "Nobody can book you" only when that is so: a host with no weekly hours may have a date with its own (plans/94), which an app that is already installed does not draw.
      none: !anyHours ? CALENDAR_WORDS.noHours : null,
      list: hours.map((one) => ({
        id: one.id,
        words: hoursLine(one),
        weekday: one.weekday,
        from: clockText(one.startMinute),
        to: one.endMinute === 1440 ? "00:00" : clockText(one.endMinute),
        membersOnly: one.membersOnly,
        tag: one.membersOnly ? CALENDAR_WORDS.membersOnly : null,
        locked: one.membersOnly && !full ? CALENDAR_WORDS.touchesMembers : null,
      })),
      days: [...DAYS],
      labels: { day: CALENDAR_WORDS.day, from: CALENDAR_WORDS.from, to: CALENDAR_WORDS.to, add: CALENDAR_WORDS.addHours, change: CALENDAR_WORDS.change, save: CALENDAR_WORDS.save, remove: CALENDAR_WORDS.remove },
      midnight: CALENDAR_WORDS.midnight,
      membersTick: keepsMemberHours && full ? { label: CALENDAR_WORDS.membersOnly, hint: CALENDAR_WORDS.membersHint } : null,
    },
    own:
      own.length > 0
        ? {
            title: CALENDAR_WORDS.ownTitle,
            words: CALENDAR_WORDS.ownIntro,
            list: own.map((one) => ({ bookingId: one.bookingId, words: ownLine({ from: inZone(zone, one.startsAt), to: inZone(zone, one.endsAt), hostName: one.hostName, waiting: one.waiting, freeAgain: inZone(zone, one.freeAgainAt) }) })),
          }
        : null,
    off: {
      title: CALENDAR_WORDS.offTitle,
      words: CALENDAR_WORDS.offIntro,
      list: off.map((one) => ({ id: one.id, words: `${inZone(zone, one.startsAt)} to ${inZone(zone, one.endsAt)}` })),
      labels: { from: CALENDAR_WORDS.from, to: CALENDAR_WORDS.to, add: CALENDAR_WORDS.addOff, remove: CALENDAR_WORDS.remove },
    },
    kept: {
      title: KEPT_WORDS.title,
      words: await keptIntroWords(person.id),
      none: keepFor.length === 0 ? KEPT_WORDS.noPeople : null,
      // The name with the day of the last call beside it, as finished words: an app that is already installed shows them as they come.
      people: keepFor.map((one) => ({ key: personKey(person.id, one.userId), name: KEPT_WORDS.personLine(one.name, dayInZone(zone, one.lastCallAt)) })),
      labels: { person: KEPT_WORDS.person, start: KEPT_WORDS.start(zone), length: KEPT_WORDS.length, keep: KEPT_WORDS.keep, remove: KEPT_WORDS.remove },
      lengths: lengths.map((minutes) => ({ value: minutes, words: lengthWords(minutes) })),
      lengthStart: firstLength(lengths),
      listTitle: KEPT_WORDS.listTitle,
      list: keptTimes.map((kept) => ({ id: kept.id, words: KEPT_WORDS.line(inZone(zone, kept.startsAt), kept.lengthMinutes, kept.name) })),
    },
    choices: {
      title: CALENDAR_WORDS.choicesTitle,
      zone: { label: CALENDAR_WORDS.zoneLabel, hint: CALENDAR_WORDS.zoneHint, saved: zone, zones: timeZones() },
      lengths: {
        label: CALENDAR_WORDS.lengthsLabel,
        shortestLabel: CALENDAR_WORDS.shortest,
        longestLabel: CALENDAR_WORDS.longest,
        hint: lengthsHintFor(paymentTermsFor((await profileCountry(person.id)) ?? "US").feeFixedCents),
        choices: LENGTH_CHOICES_MINUTES.map((minutes) => ({ value: minutes, words: lengthWords(minutes) })),
        shortest: lengths[0],
        longest: lengths[lengths.length - 1],
      },
      notice: { label: CALENDAR_WORDS.noticeLabel, hint: CALENDAR_WORDS.noticeHint, choices: NOTICE_CHOICES_HOURS.map((hours) => ({ value: hours, words: noticeChoice(hours) })), saved: calendar.noticeHours },
      horizon: { label: CALENDAR_WORDS.horizonLabel, choices: HORIZON_CHOICES_WEEKS.map((weeks) => ({ value: weeks, words: horizonChoice(weeks) })), saved: calendar.horizonWeeks },
      break: { label: CALENDAR_WORDS.breakLabel, hint: CALENDAR_WORDS.breakHint, choices: BREAK_CHOICES_MINUTES.map((minutes) => ({ value: minutes, words: breakChoice(minutes) })), saved: Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES) },
      save: CALENDAR_WORDS.save,
    },
  };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);
const text = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 100;

/** "Your choices", saved as the website's form saves them. Every value must be there, and of its kind: a missing one is never read as a choice. */
export async function saveChoicesFor(person: Host, sent: Record<string, unknown>): Promise<string> {
  const { timeZone, shortest, longest, noticeHours, horizonWeeks, breakMinutes } = sent;
  if (!text(timeZone) || !whole(shortest) || !whole(longest) || !whole(noticeHours) || !whole(horizonWeeks) || !whole(breakMinutes)) throw new CalendarError(CALENDAR_WORDS.needsAll);
  await calendarOf(person.id, person.timeZone);
  const lengths = lengthRange(shortest, longest);
  if (!lengths) throw new CalendarError(CALENDAR_WORDS.lengthsWrong);
  await saveCalendarChoices(person.id, { timeZone, lengths, noticeHours, horizonWeeks, breakMinutes });
  return CALENDAR_WORDS.choicesSaved;
}

/** Time off, from and to as "2026-12-24T09:00", read in her calendar's time zone as the website's form is. */
export async function addOffFor(person: Host, sent: Record<string, unknown>, now: Date): Promise<string> {
  if (!text(sent.from) || !text(sent.to)) throw new CalendarError(CALENDAR_WORDS.needsAll);
  const calendar = await calendarOf(person.id, person.timeZone);
  await addTimeOff(person.id, calendar.timeZone, { from: sent.from, to: sent.to }, now);
  return CALENDAR_WORDS.offAdded;
}

export async function removeOffFor(person: Host, sent: Record<string, unknown>): Promise<string> {
  if (!text(sent.id)) throw new CalendarError(CALENDAR_WORDS.needsAll);
  await removeTimeOff(person.id, sent.id);
  return CALENDAR_WORDS.offRemoved;
}

/**
 * She keeps a time for one person: `person` is the choice she was sent, `start` a day and time ("2026-12-24T09:00")
 * read in her calendar's time zone as the website's form is, `length` one of the lengths she offers. Every rule is
 * the website's own function's.
 */
export async function keepTimeFor(person: Host, sent: Record<string, unknown>, now: Date): Promise<string> {
  if (!text(sent.person) || !text(sent.start) || !whole(sent.length)) throw new CalendarError(CALENDAR_WORDS.needsAll);
  const chosen = (await peopleToKeepFor(person.id, now)).find((one) => personKey(person.id, one.userId) === sent.person);
  if (!chosen) throw new CalendarError(KEPT_WORDS.notThisPerson);
  const calendar = await calendarOf(person.id, person.timeZone);
  await keepTime({ hostId: person.id, customerId: chosen.userId, startsAt: momentIn(calendar.timeZone, sent.start), lengthMinutes: sent.length, now });
  return KEPT_WORDS.kept;
}

export async function removeKeptFor(person: Host, sent: Record<string, unknown>, now: Date): Promise<string> {
  if (!text(sent.id)) throw new CalendarError(CALENDAR_WORDS.needsAll);
  await removeKeptTime({ hostId: person.id, keptTimeId: sent.id, now });
  return KEPT_WORDS.removed;
}

/**
 * The days hours are meant for: a list (`weekdays`, a tick per day, plans/75-easier-to-use.md Part 5a), or one day
 * sent the old way (`weekday`), which an app that is already installed still sends.
 */
function daysFrom(add: Record<string, unknown>): number[] | null {
  if (add.weekdays !== undefined) return Array.isArray(add.weekdays) && add.weekdays.length <= 7 && add.weekdays.every(whole) ? (add.weekdays as number[]) : null;
  return whole(add.weekday) ? [add.weekday] : null;
}

/**
 * The change of weekly hours a request describes, or null if it is not one: a stretch added, removed, or replaced in
 * one go; and the days it is added on. Several days (or none ticked, which the saving refuses in its own words) only
 * where hours are added: a stretch is changed one day at a time.
 */
function changeFrom(sent: Record<string, unknown>): { change: HoursChange; days: number[] } | null {
  const change: HoursChange = {};
  let days: number[] = [];
  if (sent.remove !== undefined) {
    if (!text(sent.remove)) return null;
    change.remove = sent.remove;
  }
  if (sent.add !== undefined) {
    const add = sent.add as Record<string, unknown> | null;
    const sentDays = add && typeof add === "object" ? daysFrom(add) : null;
    if (!add || !sentDays || !text(add.from) || !text(add.to) || (add.membersOnly !== undefined && typeof add.membersOnly !== "boolean")) return null;
    if (change.remove !== undefined && sentDays.length !== 1) return null;
    days = sentDays;
    change.add = { weekday: days[0] ?? 0, from: add.from, to: add.to, membersOnly: add.membersOnly === true } satisfies HoursInput;
  }
  return change.remove === undefined && !change.add ? null : { change, days };
}

/** The host's choices for her members, as sent with a cut, or null if they are not that. */
function choicesFrom(sent: unknown): { mark: string; members: MemberChoice[] } | null {
  const cut = sent as { mark?: unknown; members?: unknown } | null;
  if (!cut || typeof cut !== "object" || !text(cut.mark) || !Array.isArray(cut.members) || cut.members.length > 5000) return null;
  const members: MemberChoice[] = [];
  for (const one of cut.members as Array<Record<string, unknown> | null>) {
    if (!one || !text(one.membershipId) || (one.choice !== "keep" && one.choice !== "less" && one.choice !== "pause")) return null;
    if (one.choice === "less" && !whole(one.minutes)) return null;
    members.push({ membershipId: one.membershipId, choice: one.choice, ...(one.choice === "less" ? { minutes: one.minutes as number } : {}) });
  }
  return { mark: cut.mark, members };
}

/**
 * A change of weekly hours: `{ add }`, `{ remove }`, or both in one go for a stretch that is
 * changed; and `cut` with her choices for her members, when she was shown the step for a cut.
 * Hours that are only added can be for several days at once (`add.weekdays`, a list): all of
 * them are saved, or none.
 *
 * As the website does it: hours added are saved. A stretch removed or changed is first worked out
 * without saving. If it would leave less than her members need, or would take an invitation back,
 * nothing is saved and the step is answered instead (`ask`), for her to choose. A cut that touches
 * nobody is saved with the mark of what was just worked out and every member kept, so that if
 * anything changed in between, nothing is saved.
 *
 * `look: true` asks only for that step, as things stand now, and never saves: the app asks it
 * after her choices were refused, as the website shows its step again.
 *
 * While memberships are not fully on for the apps (decision 5) nothing here touches members:
 * hours for members only cannot be added, changed or removed, and a cut that would be answered
 * with the step is refused. The mark protects the moment between working out and saving, as on
 * the website; and a change saved without a mark (it was worked out as not making her week
 * shorter) is refused inside the saving itself if it would touch anyone after all.
 */
export async function changeHoursFor(person: Host, position: AppMemberships, sent: Record<string, unknown>, now: Date): Promise<AppCalendarDone> {
  const read = changeFrom(sent);
  if (!read) throw new CalendarError(CALENDAR_WORDS.needsAll);
  const { change, days } = read;
  const choices = sent.cut === undefined ? null : choicesFrom(sent.cut);
  if (sent.cut !== undefined && !choices) throw new CalendarError(CALENDAR_WORDS.needsAll);
  const full = mayTouchMembers(position);
  const [removed] = change.remove !== undefined && isUuid(change.remove) ? await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.id, change.remove), eq(schema.weeklyHours.hostId, person.id))) : [];
  if (!full && (change.add?.membersOnly || removed?.membersOnly || choices)) throw new CalendarError(CALENDAR_WORDS.touchesMembers);
  if (change.add?.membersOnly && !(await mayKeepMemberHours(person.id))) throw new CalendarError(change.remove === undefined ? CALENDAR_WORDS.membersNotYetAdd : CALENDAR_WORDS.membersNotYetKeep);
  // (A look saves nothing, so it makes no calendar either.)
  if (sent.look !== true) await calendarOf(person.id, person.timeZone);

  // Choices for members, and a look at the step, belong to a stretch that is removed or changed (the website's step says the same).
  if ((choices || sent.look === true) && change.remove === undefined) throw new CalendarError(CALENDAR_WORDS.hoursGone);
  if (change.remove === undefined) {
    // The same hours on every day that was sent, all or nothing.
    const added = await addWeeklyHoursOnDays(person.id, { weekdays: days, from: change.add!.from, to: change.add!.to, membersOnly: change.add!.membersOnly });
    return { said: hoursAddedOn(added, change.add!.membersOnly === true) };
  }
  if (choices && sent.look !== true) {
    await changeWeeklyHours(person.id, change, choices, now);
    return { said: CALENDAR_WORDS.cutSaved };
  }
  // A stretch that is changed must still be hers: the website's form says the same before it works anything out.
  if (change.add && !removed) throw new CalendarError(CALENDAR_WORDS.hoursGone);
  const before = await hostMinutes(db, person.id);
  const cut = await previewWeeklyHoursChange(person.id, change, now);
  const shrinks = cut.hoursAfter < before;
  if (sent.look === true) {
    // Only to be shown the step: nothing is saved, whatever it finds.
    if (!full) throw new CalendarError(CALENDAR_WORDS.touchesMembers);
    if (!removed) throw new CalendarError(CALENDAR_WORDS.hoursGone);
    if (!shrinks) throw new CalendarError(CUT_WORDS.notShorter);
    return { ask: await cutAnswer(person.id, removed, change.add, cut) };
  }
  if (shrinks && (cut.needed > cut.hoursAfter || cut.invitationsTakenBack.length > 0)) {
    if (!full || !removed) throw new CalendarError(CALENDAR_WORDS.touchesMembers);
    return { ask: await cutAnswer(person.id, removed, change.add, cut) };
  }
  // Saved as touching nobody. If it would touch someone after all once the calendar is held, nothing is saved.
  const unseen = full ? CALENDAR_WORDS.changedMeanwhile : CALENDAR_WORDS.touchesMembers;
  await changeWeeklyHours(person.id, change, shrinks ? { mark: cut.mark, members: cut.members.map((member) => ({ membershipId: member.membershipId, choice: "keep" as const })) } : undefined, now, { unseen });
  return { said: change.add ? CALENDAR_WORDS.hoursChanged : CALENDAR_WORDS.hoursRemoved };
}

/** The step for a cut, in the website's words: what the cut does, and for each member what can be chosen. */
async function cutAnswer(hostId: string, removed: { weekday: number; startMinute: number; endMinute: number }, add: HoursInput | undefined, cut: Cut): Promise<AppCalendarCut> {
  const invited = cut.invitationsTakenBack.length > 0 ? await db.select({ customerId: schema.memberships.customerId }).from(schema.memberships).where(and(inArray(schema.memberships.id, cut.invitationsTakenBack), eq(schema.memberships.hostId, hostId))) : [];
  const ids = [...cut.members.map((member) => member.customerId), ...invited.map((row) => row.customerId)];
  const names = new Map(ids.length > 0 ? (await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, ids))).map((row) => [row.id, row.name]) : []);
  const lines = [cutNeeded(cut.needed, cut.hoursAfter), cutOwed(cut.owedThisMonth)];
  if (cut.invitationsTakenBack.length > 0) lines.push(cutInvitations(cut.invitationsTakenBack.length, invited.map((row) => names.get(row.customerId) ?? "someone").join(", ")));
  if (cut.leaving.length > 0) lines.push(cutLeaving(cut.leaving.length));
  return {
    title: CUT_WORDS.title,
    change: cutChange(removed, add),
    lines,
    heading: CUT_WORDS.heading,
    intro: cut.needed <= cut.hoursAfter ? CUT_WORDS.allFit : CUT_WORDS.notAllFit,
    none: cut.members.length === 0 ? CUT_WORDS.noMembers : null,
    members: cut.members.map((member) => {
      const smaller = Array.from({ length: Math.max(0, member.minutes / MEMBERSHIP.stepMinutes - 1) }, (_, i) => (i + 1) * MEMBERSHIP.stepMinutes);
      const canOfferLess = member.monthStarted && member.openOfferMinutes === null && smaller.length > 0;
      return {
        membershipId: member.membershipId,
        words: cutMember(names.get(member.customerId) ?? "A member", member.minutes),
        notes: [...(member.openOfferMinutes !== null ? [cutOpenOffer(member.openOfferMinutes)] : []), ...(member.openPayment ? [CUT_WORDS.openPayment] : [])],
        keep: CUT_WORDS.keep,
        less: canOfferLess ? { label: CUT_WORDS.less, tail: CUT_WORDS.lessTail, choices: smaller.map((minutes) => ({ value: minutes, words: timeWords(minutes) })), start: smaller[smaller.length - 1] } : null,
        pause: member.openPayment ? CUT_WORDS.pauseNow : CUT_WORDS.pauseLater,
        suggested: member.suggested,
      };
    }),
    after: [...CUT_WORDS.after],
    mark: cut.mark,
    save: CUT_WORDS.save,
    cancel: CUT_WORDS.cancel,
  };
}
