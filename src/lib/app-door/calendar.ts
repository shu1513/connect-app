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
 *
 * The screen's own sentences are said in the asker's language (plans/171, part 3, piece 3l): the frame, her own
 * bookings and "My choices" from the area "hours", what a step answers from "hours" and "hours-terms",
 * and what one is refused with from "hours-refusals" (thrown here as a `CalendarError` that knows its sentence; the
 * address says it). A time kept for one person and the step for a cut in hours say their own words.
 */
import { waitNumbersOf } from "@/lib/waits/numbers";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ownBookingsTakingTime } from "@/lib/booking/bookings";
import {
  addWeeklyHoursOnDays,
  CalendarError,
  calendarOf,
  changeWeeklyHours,
  hasHours,
  inZone,
  mayKeepMemberHours,
  mayPaintMemberHours,
  weeklyHoursOf,
  previewWeeklyHoursChange,
  saveCalendarChoices,
  saveCalendarZone,
  saveHours,
  type DateChoices,
  type HoursChange,
  type HoursSet,
  momentIn,
  type HoursInput,
  type MemberChoice,
} from "@/lib/booking/calendar";
import { cutAnswer, cutAnswerForSet, cutSaidIn, datesAnswer } from "@/lib/booking/cut-answer";
import { cutChangeSaid, FEWER_HOURS_REFUSALS } from "@/lib/booking/fewer-hours-words";
import { ownDaysOf } from "@/lib/booking/own-days";
import { keepCardFor, keepTime, type KeepWeek, keepWeekFor, keptTimesOfHost, peopleToKeepFor, removeKeptTime } from "@/lib/booking/kept-times";
import { KEPT_TIME_REFUSALS } from "@/lib/booking/kept-refusals";
import { keptBusySaid, keptHintsSaid, keptLengthSaid, keptListSaid, keptPersonSaid, keptRemoveSaid, keptStartSaid } from "@/lib/booking/kept-said";
import { clockText } from "@/lib/booking/calendar-words";
import { HOURS_REFUSALS } from "@/lib/booking/hours-refusals";
import { AFTER_CALL_MINUTES, BREAK_CHOICES_MINUTES, DEFAULT_LENGTHS, firstLength, HORIZON_CHOICES_WEEKS, isUuid, LENGTHS_MOST, lengthsFromEnds, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES, NOTICE_CHOICES_MINUTES, OLD_LENGTH_CHOICES_MINUTES, OLD_NOTICE_CHOICES_HOURS, readLengths, SHORTEST_NOTICE_MINUTES } from "@/lib/booking/rules";
import { isCalendarZone, todayIn } from "@/lib/booking/slots";
import { weekdaySaid } from "@/lib/home/day-names";
import { notesWithSaid } from "@/lib/home/person-words";
import { weekdayOfDay } from "@/lib/home/hours-draft";
import { hoursAddedSaid, hoursLineSaid, ownLineSaid, zoneLineSaid } from "@/lib/home/hours-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { lengthSaid, noticeSaid } from "@/lib/home/length-words";
import { weeksSaid } from "@/lib/home/time-words";
import { cutTouchesSomeone, hostMinutes } from "@/lib/membership/room";
import { timeZones, zoneList } from "@/lib/time-zones";
import { words } from "@/words/areas";
import { markFor } from "./mark";
import { mayInApp } from "./rules";
import type { AppCalendar, AppCalendarDone, AppKeepCard, AppMemberships } from "./types";

type Host = { id: string; timeZone: string | null; paused: boolean };

const NO = HOURS_REFUSALS;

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
 * The calendar on which a host chooses the time of a call she offers to one person, as the apps are sent it: for a
 * time she keeps (plans/97, part 2) and for a time she proposes in place of a request (plans/102, part 2).
 * `language`: the asker's, for the calendar's words (plans/171, part 3, piece 3n); English when left out, as a
 * screen that is not moved yet still asks.
 */
export function keepWeekForApp(zone: string, today: string, keepWeek: KeepWeek, language: Language = ENGLISH): NonNullable<AppCalendar["kept"]["week"]> {
  const said = words(language, "kept-time");
  return {
    timeZone: zone,
    today,
    taken: keepWeek.taken,
    earliest: keepWeek.earliest,
    latest: keepWeek.latest,
    breakMinutes: keepWeek.breakMinutes,
    how: said.gridHowPhone,
    keys: { taken: keptBusySaid(language), shut: said.keyShut, block: said.keyBlock },
    hints: keptHintsSaid(language, keepWeek.lead),
    noCard: said.noCard,
  };
}

/**
 * The calendar screen. Reading it only reads: a host who never opened her calendar is shown what
 * it would start with, and no row is made (the website's page makes the row; here the first step
 * that saves something does).
 *
 * `language`: the asker's. The part "A time for one person" is said in it (plans/171, part 3, piece 3n); English
 * when left out.
 */
export async function calendarFor(person: Host, position: AppMemberships, now: Date, language: Language = ENGLISH, /** She came by "Add members-only hours" on her Membership screen (plans/193): the tick "Members only" is there for a host who can offer a membership, also before she has offered one. */ forMembers = false): Promise<AppCalendar> {
  const said = words(language, "hours");
  const lengthsSaid = words(language, "lengths");
  const timeSaid = words(language, "time");
  // What a refusal of the app's own is locked with: said from the refusals' area, where the sentence stands once.
  const touchesMembers = words(language, "hours-refusals").touchesMembers;
  const [saved] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, person.id));
  const calendar = saved ?? { timeZone: person.timeZone && isCalendarZone(person.timeZone) ? person.timeZone : "America/New_York", lengths: DEFAULT_LENGTHS.join(","), noticeMinutes: SHORTEST_NOTICE_MINUTES, horizonWeeks: 4, breakMinutes: 5 };
  // (Her own bookings are read with the break shown here, also when she has no calendar row yet.)
  const [hours, own, keepsMemberHours, keepFor, keptTimes, anyHours, ownDays, keepWeek] = await Promise.all([weeklyHoursOf(person.id), ownBookingsTakingTime(person.id, now, calendar.breakMinutes), forMembers ? mayPaintMemberHours(person.id) : mayKeepMemberHours(person.id), peopleToKeepFor(person.id, now), keptTimesOfHost(person.id, now), hasHours(person.id, now), ownDaysOf(db, person.id), keepWeekFor(person.id, now)]);
  const full = mayTouchMembers(position);
  const readLengthsSaved = readLengths(calendar.lengths);
  const lengths = readLengthsSaved.length > 0 ? readLengthsSaved : DEFAULT_LENGTHS;
  // Her price, for the price of a call beside each of her lengths. None for someone with no host page, or a page from when a price of zero was allowed.
  const [ownProfile] = await db.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents, priceCurrency: schema.hostProfiles.priceCurrency }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id));
  const ownPrice = ownProfile && ownProfile.pricePer15Cents > 0 ? ownProfile.pricePer15Cents : null;
  const zone = calendar.timeZone;
  const today = todayIn(zone, now);
  // How many people asked to be told when a time opens, for each hour of her week (plans/149, part 3): numbers only.
  const waiting = await waitNumbersOf(person.id, zone, now);
  // A moment in her calendar's time zone, in the language of the sentence it is put into.
  const written = (moment: Date, into: Language) => inZone(zone, moment, into);
  // "A time for one person", in the asker's language (the area "kept-time").
  const keptSaid = words(language, "kept-time");
  return {
    paused: person.paused ? said.paused : null,
    title: said.title,
    // The page's opening sentence was taken out (the founder, 7 December 2026): an app that is already installed is sent no words for it.
    intro: "",
    hours: {
      title: said.hoursTitle,
      zoneWords: zoneLineSaid(said, words(language, "zones"), zone, language),
      // "Nobody can book you" only when that is so: a host with no weekly hours may have a date with its own (plans/94), which an app that is already installed does not draw.
      none: !anyHours ? said.noHours : null,
      list: hours.map((one) => ({
        id: one.id,
        words: hoursLineSaid(said, timeSaid, one, language),
        weekday: one.weekday,
        from: clockText(one.startMinute),
        to: one.endMinute === 1440 ? "00:00" : clockText(one.endMinute),
        membersOnly: one.membersOnly,
        tag: one.membersOnly ? said.membersOnly : null,
        locked: one.membersOnly && !full ? touchesMembers : null,
      })),
      // The days of the week by name, Monday first, as the device knows them in her language.
      days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => weekdaySaid(weekday, "long", language)),
      labels: { day: said.day, from: said.from, to: said.to, add: said.addHours, change: said.change, save: said.save, remove: said.remove },
      midnight: said.midnight,
      membersTick: keepsMemberHours && full ? { label: said.membersOnly, hint: words(language, "hours-terms").membersHint } : null,
    },
    // The calendar she paints on (plans/94, part 3). The app's days begin today, so dates that have passed are not sent.
    grid: {
      timeZone: zone,
      today,
      weekly: hours.map((one) => ({ id: one.id, weekday: one.weekday, startMinute: one.startMinute, endMinute: one.endMinute, membersOnly: one.membersOnly })),
      dates: ownDays.filter((date) => date.day >= today).map((date) => ({ day: date.day, hours: date.hours.map((block) => ({ startMinute: block.startMinute, endMinute: block.endMinute, membersOnly: block.membersOnly === true })) })),
      membersLocked: full ? null : touchesMembers,
      waiting,
      // For the numbers that stand out (plans/162, part 2): the same clock, notice and weeks ahead the website's page works with.
      booking: { now: now.toISOString(), noticeMinutes: Math.max(calendar.noticeMinutes, SHORTEST_NOTICE_MINUTES), horizonWeeks: calendar.horizonWeeks },
    },
    own:
      own.length > 0
        ? {
            title: said.ownTitle,
            // (A grey sentence stood under each heading until 18 December 2026; an installed app still expects the part, so it is sent empty.)
            words: "",
            list: own.map((one) => ({ bookingId: one.bookingId, words: ownLineSaid(said, one, language, written) })),
          }
        : null,
    kept: {
      title: keptSaid.title,
      // (No sentence under the heading since 25 December 2026, the founder. An installed app still expects the part, so it is sent empty; the new app shows nothing for an empty one.)
      words: "",
      none: keepFor.length === 0 ? keptSaid.noPeople : null,
      // The name with the day of the last call beside it, as finished words: an app that is already installed shows them as they come.
      people: keepFor.map((one) => ({ key: personKey(person.id, one.userId), name: keptPersonSaid(language, zone, one) })),
      labels: { person: keptSaid.person, start: keptStartSaid(language, zone), length: keptLengthSaid(language), keep: keptSaid.keep, remove: keptRemoveSaid(language) },
      lengths: lengths.map((minutes) => ({ value: minutes, words: lengthSaid(lengthsSaid, minutes, language) })),
      lengthStart: firstLength(lengths),
      listTitle: keptSaid.listTitle,
      list: keptTimes.map((kept) => ({ id: kept.id, words: keptListSaid(language, zone, kept) })),
      // The calendar she chooses the time on (plans/97, part 2). An app that is already installed does not read it.
      week: keepWeekForApp(zone, today, keepWeek, language),
    },
    choices: {
      title: said.choicesTitle,
      zone: { label: said.zoneLabel, hint: "", saved: zone, zones: timeZones(), common: zoneList(words(language, "zones"), zone) },
      lengths: {
        label: said.lengthsLabel,
        // Her one to three lengths, typed as minutes, with what the screen needs to show a price beside each as she
        // types (plans/146-three-typed-call-lengths.md). `pricePer15Cents` is null for someone with no price yet.
        offered: [...lengths],
        most: LENGTHS_MOST,
        min: MIN_LENGTH_MINUTES,
        max: MAX_LENGTH_MINUTES,
        pricePer15Cents: ownPrice,
        // The money of that price (plans/182, part 5): the screen writes the amounts in it.
        ...(ownProfile ? { currency: ownProfile.priceCurrency } : {}),
        minutesLabel: said.lengthsMinutes,
        priceLabel: said.lengthsPrice,
        // The word beside each box, "[15] minutes" (plans/194, part 3). An app that reads it draws no headings over
        // the rows; one installed before it goes on drawing the two labels above.
        minutesWord: said.lengthsMinutesWord,
        add: said.addLength,
        remove: said.removeLength,
        // What an app installed before 18 December 2026 reads: two lists, her shortest and her longest (the ends of
        // her lengths; the lists also name her own lengths, so that an odd one such as 16 minutes has its words), and
        // a note under them, which is empty now.
        shortestLabel: said.shortest,
        longestLabel: said.longest,
        hint: "",
        choices: [...new Set([...OLD_LENGTH_CHOICES_MINUTES, ...lengths])].sort((a, b) => a - b).map((minutes) => ({ value: minutes, words: lengthSaid(lengthsSaid, minutes, language) })),
        shortest: lengths[0],
        longest: lengths[lengths.length - 1],
      },
      notice: { label: said.noticeLabel, hint: "", choices: NOTICE_CHOICES_MINUTES.map((minutes) => ({ value: minutes, words: noticeSaid(lengthsSaid, minutes, language) })), saved: calendar.noticeMinutes },
      horizon: { label: said.horizonLabel, choices: HORIZON_CHOICES_WEEKS.map((weeks) => ({ value: weeks, words: weeksSaid(timeSaid, weeks, language) })), saved: calendar.horizonWeeks },
      break: { label: said.breakLabel, hint: "", choices: BREAK_CHOICES_MINUTES.map((minutes) => ({ value: minutes, words: lengthSaid(lengthsSaid, minutes, language) })), saved: Math.max(calendar.breakMinutes, AFTER_CALL_MINUTES) },
      save: said.save,
    },
  };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);
const text = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 100;

/** "My choices", saved as the website's form saves them. Every value must be there, and of its kind: a missing one is never read as a choice. */
export async function saveChoicesFor(person: Host, sent: Record<string, unknown>, language: Language = ENGLISH): Promise<string> {
  const { timeZone, shortest, longest, horizonWeeks, breakMinutes } = sent;
  // Her lengths as a list of minutes (plans/146-three-typed-call-lengths.md). An app installed before that sends
  // "shortest" and "longest" instead, read below.
  const typed = Array.isArray(sent.lengths) ? sent.lengths : null;
  if (sent.lengths !== undefined && !typed) throw new CalendarError(NO.needsAll);
  // The notice, in minutes (plans/101-booking-on-short-notice.md). An app installed before that change sends its
  // whole form under the old name: there 24, 48 and 72 are hours, as they were, and any other value is one of the
  // choices this server gave it, which are minutes (no number is in both lists).
  const old = sent.noticeHours;
  const noticeMinutes = whole(sent.noticeMinutes) ? sent.noticeMinutes : whole(old) ? ((OLD_NOTICE_CHOICES_HOURS as readonly number[]).includes(old) ? old * 60 : old) : null;
  if (!text(timeZone) || (typed ? !typed.every((one) => typeof one === "number") : !whole(shortest) || !whole(longest)) || noticeMinutes === null || !whole(horizonWeeks) || !whole(breakMinutes)) throw new CalendarError(NO.needsAll);
  const calendar = await calendarOf(person.id, person.timeZone);
  let lengths: number[];
  if (typed) lengths = typed as number[];
  else {
    // The old app's two ends. Left as she has them, her lengths stay exactly as they are (her middle one too);
    // changed, they become the two ends and the step of 5 minutes closest to 30 minutes between them.
    const now = readLengths(calendar.lengths);
    const ends = lengthsFromEnds(shortest as number, longest as number);
    if (!ends) throw new CalendarError(NO.lengthsEndsWrong);
    lengths = now.length > 0 && now[0] === shortest && now[now.length - 1] === longest ? now : ends;
  }
  await saveCalendarChoices(person.id, { timeZone, lengths, noticeMinutes, horizonWeeks, breakMinutes });
  return words(language, "hours-terms").choicesSaved;
}

/**
 * Her calendar's time zone alone (plans/193): the list over the calendar saves a pick at once. Her other choices
 * stay as the server holds them, also when she changed them somewhere else since this phone read them.
 */
export async function saveZoneFor(person: Host, sent: Record<string, unknown>, language: Language = ENGLISH): Promise<string> {
  const { timeZone } = sent;
  if (!text(timeZone)) throw new CalendarError(NO.needsAll);
  await calendarOf(person.id, person.timeZone);
  await saveCalendarZone(person.id, timeZone);
  return words(language, "hours-terms").choicesSaved;
}

/**
 * She keeps a time for one person: `person` is the choice she was sent, `start` a day and time ("2026-12-24T09:00")
 * read in her calendar's time zone as the website's form is, `length` one of the lengths she offers. Every rule is
 * the website's own function's. Answered, and refused, in the asker's language (`language`).
 */
export async function keepTimeFor(person: Host, sent: Record<string, unknown>, now: Date, language: Language = ENGLISH): Promise<string> {
  if (!text(sent.person) || !text(sent.start) || !whole(sent.length)) throw new CalendarError(NO.needsAll);
  const chosen = (await peopleToKeepFor(person.id, now)).find((one) => personKey(person.id, one.userId) === sent.person);
  if (!chosen) throw new CalendarError(KEPT_TIME_REFUSALS.notThisPerson);
  const calendar = await calendarOf(person.id, person.timeZone);
  await keepTime({ hostId: person.id, customerId: chosen.userId, startsAt: momentIn(calendar.timeZone, sent.start), lengthMinutes: sent.length, now });
  return words(language, "kept-time").kept;
}

/**
 * The card of the person she chose (plans/97-keep-a-time-on-a-calendar.md, part 2): `person` is the choice she was
 * sent, looked up in the list of people she can keep a time for right now, as keeping a time looks it up. Every rule
 * of what may be shown is `keepCardFor`'s. It reads and changes nothing.
 */
export async function keepCardForApp(person: Host, sent: Record<string, unknown>, now: Date, language: Language = ENGLISH): Promise<AppKeepCard> {
  if (!text(sent.person)) throw new CalendarError(NO.needsAll);
  const chosen = (await peopleToKeepFor(person.id, now)).find((one) => personKey(person.id, one.userId) === sent.person);
  if (!chosen) return { card: null };
  // Her calendar's time zone, read as the reading of this screen reads it: a look at a card saves no calendar.
  const [saved] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, person.id));
  const zone = saved?.timeZone ?? (person.timeZone && isCalendarZone(person.timeZone) ? person.timeZone : "America/New_York");
  const card = await keepCardFor(person.id, chosen.userId, zone, now, language);
  if (!card) return { card: null };
  const requests = words(language, "host-requests");
  return {
    card: {
      name: card.name,
      photoId: card.photoId,
      accounts: card.accounts,
      line: card.line,
      rating: card.rating ? { average: card.rating.average, count: card.rating.count } : null,
      // ("Rating: New" and the line under her notes are the words of "Requests for calls", the area "host-requests"; the heading of her notes is the area "person".)
      ratingWords: card.rating ? null : requests.ratingNew,
      idConfirmed: card.idConfirmed,
      note: card.note !== null ? { title: notesWithSaid(words(language, "person"), card.name, language), hint: requests.noteHint, text: card.note } : null,
    },
  };
}

export async function removeKeptFor(person: Host, sent: Record<string, unknown>, now: Date, language: Language = ENGLISH): Promise<string> {
  if (!text(sent.id)) throw new CalendarError(NO.needsAll);
  await removeKeptTime({ hostId: person.id, keptTimeId: sent.id, now });
  return words(language, "kept-time").removed;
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
/**
 * Her choices in the step for dates she took off (plans/191, rule 2), read as something anyone could have sent:
 * `{ mark, members: [{ membershipId, choice: "keep" | "pause", note? }] }`. Null: not of that shape.
 */
function dateChoicesFrom(sent: unknown): DateChoices | null {
  const cut = sent as { mark?: unknown; members?: unknown } | null;
  if (!cut || typeof cut !== "object" || !text(cut.mark) || !Array.isArray(cut.members) || cut.members.length > 5000) return null;
  const members: DateChoices["members"] = [];
  for (const one of cut.members as Array<Record<string, unknown> | null>) {
    if (!one || !text(one.membershipId) || (one.choice !== "keep" && one.choice !== "pause")) return null;
    if (one.note !== undefined && typeof one.note !== "string") return null;
    members.push({ membershipId: one.membershipId, choice: one.choice, ...(typeof one.note === "string" ? { note: one.note } : {}) });
  }
  return { mark: cut.mark, members };
}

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
 *
 * `language`: the asker's, for the step that is shown (plans/171, part 3, piece 3n); English when left out.
 */
export async function changeHoursFor(person: Host, position: AppMemberships, sent: Record<string, unknown>, now: Date, language: Language = ENGLISH): Promise<AppCalendarDone> {
  const read = changeFrom(sent);
  if (!read) throw new CalendarError(NO.needsAll);
  const { change, days } = read;
  const choices = sent.cut === undefined ? null : choicesFrom(sent.cut);
  if (sent.cut !== undefined && !choices) throw new CalendarError(NO.needsAll);
  const full = mayTouchMembers(position);
  const [removed] = change.remove !== undefined && isUuid(change.remove) ? await db.select().from(schema.weeklyHours).where(and(eq(schema.weeklyHours.id, change.remove), eq(schema.weeklyHours.hostId, person.id))) : [];
  if (!full && (change.add?.membersOnly || removed?.membersOnly || choices)) throw new CalendarError(NO.touchesMembers);
  if (change.add?.membersOnly && !(await mayPaintMemberHours(person.id))) throw new CalendarError(change.remove === undefined ? NO.membersNotYetAdd : NO.membersNotYetKeep);
  // (A look saves nothing, so it makes no calendar either.)
  if (sent.look !== true) await calendarOf(person.id, person.timeZone);

  // Choices for members, and a look at the step, belong to a stretch that is removed or changed (the website's step says the same).
  if ((choices || sent.look === true) && change.remove === undefined) throw new CalendarError(NO.hoursGone);
  if (change.remove === undefined) {
    // The same hours on every day that was sent, all or nothing.
    const added = await addWeeklyHoursOnDays(person.id, { weekdays: days, from: change.add!.from, to: change.add!.to, membersOnly: change.add!.membersOnly });
    return { said: hoursAddedSaid(words(language, "hours"), words(language, "lists"), added, change.add!.membersOnly === true, language) };
  }
  if (choices && sent.look !== true) {
    await changeWeeklyHours(person.id, change, choices, now);
    return { said: words(language, "hours-terms").cutSaved };
  }
  // A stretch that is changed must still be hers: the website's form says the same before it works anything out.
  if (change.add && !removed) throw new CalendarError(NO.hoursGone);
  const before = await hostMinutes(db, person.id);
  const cut = await previewWeeklyHoursChange(person.id, change, now);
  const shrinks = cut.hoursAfter < before;
  if (sent.look === true) {
    // Only to be shown the step: nothing is saved, whatever it finds.
    if (!full) throw new CalendarError(NO.touchesMembers);
    if (!removed) throw new CalendarError(NO.hoursGone);
    if (!shrinks) throw new CalendarError(FEWER_HOURS_REFUSALS.notShorter);
    return { ask: await cutAnswer(person.id, cutChangeSaid(cutSaidIn(language), removed, change.add), cut, language) };
  }
  if (shrinks && cutTouchesSomeone(cut)) {
    if (!full || !removed) throw new CalendarError(NO.touchesMembers);
    return { ask: await cutAnswer(person.id, cutChangeSaid(cutSaidIn(language), removed, change.add), cut, language) };
  }
  // Saved as touching nobody. If it would touch someone after all once the calendar is held, nothing is saved.
  const unseen = full ? NO.membersChangedMeanwhile : NO.touchesMembers;
  await changeWeeklyHours(person.id, change, shrinks ? { mark: cut.mark, members: cut.members.map((member) => ({ membershipId: member.membershipId, choice: "keep" as const })) } : undefined, now, { unseen });
  return { said: change.add ? words(language, "hours-terms").hoursChanged : words(language, "hours-terms").hoursRemoved };
}

/** The hours for members only in a list, written so that two lists can be compared: "840-960,1020-1080". */
const memberHours = (blocks: ReadonlyArray<{ startMinute: number; endMinute: number; membersOnly?: boolean } | null>) =>
  blocks
    .filter((block) => block?.membersOnly)
    .map((block) => `${block!.startMinute}-${block!.endMinute}`)
    .sort()
    .join();

/**
 * Whether a set would change anything "members only": such a stretch of her usual week added or removed, or a date
 * that would have other hours for members than it has now (its own, or her usual week's when it follows that). A date
 * closed, or put back to her usual week, counts like any other change of its list. A set that is not of its shape
 * touches nothing here: the saving refuses it in its own words.
 */
async function touchesMemberHours(hostId: string, set: HoursSet): Promise<boolean> {
  if (!set || !Array.isArray(set.remove) || !Array.isArray(set.add) || !Array.isArray(set.dates)) return false;
  if (set.add.some((stretch) => stretch?.membersOnly)) return true;
  const weekly = await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId));
  // (An id is compared as the database compares it: in capitals it is the same stretch.)
  const removed = new Set(set.remove.map((id) => String(id).toLowerCase()));
  if (weekly.some((row) => row.membersOnly && removed.has(row.id.toLowerCase()))) return true;
  if (set.dates.length === 0) return false;
  const own = new Map((await ownDaysOf(db, hostId)).map((date) => [date.day, date.hours]));
  return set.dates.some((date) => {
    if (!date || typeof date.day !== "string") return false;
    const usual = weekly.filter((row) => row.weekday === weekdayOfDay(date.day));
    const after = date.hours === null ? usual : Array.isArray(date.hours) ? date.hours : [];
    return memberHours(own.get(date.day) ?? usual) !== memberHours(after);
  });
}

/**
 * Save on the app's calendar of hours (plans/94-available-hours-calendar.md, part 3): everything she painted as one
 * set, `{ remove, add, dates }`, and `cut` with her choices for her members when she was shown that step. All of it is
 * saved, or nothing. Every rule is `saveHours`'s, the website's own, which reads the whole set as something anyone
 * could have sent.
 *
 * The app's own rule stands here too (decision 5). While memberships are not fully on for the apps, a set must leave
 * everything "members only" exactly as it is, and can carry no choice about a member. A set that would be answered
 * with the step for her members is refused; nothing was saved by asking.
 *
 * The step for dates she took off (plans/191, rule 2) is only for an app that says it knows it (`datesStep: true`)
 * and only where memberships are fully on for the apps: `datesCut` are her choices in it. Any other app saves as
 * before that step, and the renewal decides by her real hours.
 *
 * `language`: the asker's, for the step that is shown (plans/171, part 3, piece 3n); English when left out.
 */
export async function saveSetFor(person: Host, position: AppMemberships, sent: Record<string, unknown>, now: Date, language: Language = ENGLISH): Promise<AppCalendarDone> {
  const set = { remove: sent.remove, add: sent.add, dates: sent.dates } as HoursSet;
  const choices = sent.cut === undefined ? undefined : choicesFrom(sent.cut);
  if (choices === null) throw new CalendarError(NO.needsAll);
  const dateChoices = sent.datesCut === undefined ? undefined : dateChoicesFrom(sent.datesCut);
  if (dateChoices === null) throw new CalendarError(NO.needsAll);
  const full = mayTouchMembers(position);
  if (!full && (choices || dateChoices || (await touchesMemberHours(person.id, set)))) throw new CalendarError(NO.touchesMembers);
  await calendarOf(person.id, person.timeZone);
  const answer = await saveHours(person.id, set, choices, now, { knows: full && sent.datesStep === true, choices: dateChoices });
  if ("askDates" in answer) return { ask: await datesAnswer(person.id, answer.askDates, language) };
  if ("ask" in answer) {
    if (!full) throw new CalendarError(NO.touchesMembers);
    return { ask: await cutAnswerForSet(person.id, set, answer.ask, language) };
  }
  return { said: choices ? words(language, "hours-terms").cutSaved : words(language, "hours-terms").hoursSaved };
}
