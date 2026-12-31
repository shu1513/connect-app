/**
 * A host's hours and rules in the app (plans/45-phone-apps/15-a-hosts-hours.md): the plain logic
 * of the calendar screen, kept apart from the screen so that it can be tested on its own.
 *
 * Every time on that screen is in the calendar's own time zone, whatever the phone's zone is. The
 * app does no arithmetic with zones at all: the phone's time chooser is told to work in UTC, the
 * hands it shows are taken as they stand ("18:00", "2026-12-24T09:00"), and the server reads them
 * in the calendar's zone, as it reads the website's forms.
 */
import type { AppCalendar, AppCalendarCut, AppCalendarDone, AppKeepCard, AppNumberChoice, AppProposeWeek } from "../../../src/lib/app-door/types";
import type { SavedHours } from "../../../src/lib/home/hours-draft";
import { ENGLISH, type Language } from "../../../src/lib/home/languages";
import { moneyText } from "../../../src/lib/home/money";
import { isZoneChoices } from "./where-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isChoices = (value: unknown): value is AppNumberChoice[] => Array.isArray(value) && value.every((one) => isThing(one) && isNumber(one.value) && isText(one.words));
const hasTexts = (value: unknown, keys: string[]): value is Record<string, unknown> => isThing(value) && keys.every((key) => isText(value[key]));

const isBlock = (value: unknown): boolean => isThing(value) && Number.isInteger(value.startMinute) && Number.isInteger(value.endMinute) && typeof value.membersOnly === "boolean";

/** A stretch of time with a start and an end that are moments, the end not before the start: the calendar draws it. */
const isStretch = (value: unknown): boolean => isThing(value) && isText(value.startsAt) && isText(value.endsAt) && Number.isFinite(Date.parse(value.startsAt)) && Date.parse(value.endsAt) >= Date.parse(value.startsAt);

/** Her hours for the calendar she paints on (plans/94): her usual week and the dates with their own hours. (Time off is taken on that calendar since plans/190: none is sent.) */
function isGrid(value: unknown): value is AppCalendar["grid"] {
  if (!hasTexts(value, ["timeZone", "today"]) || !isTextOrNull(value.membersLocked) || !Array.isArray(value.weekly) || !Array.isArray(value.dates)) return false;
  if (!value.weekly.every((one) => isBlock(one) && isText(one.id) && Number.isInteger(one.weekday))) return false;
  if (!value.dates.every((one) => isThing(one) && isText(one.day) && Array.isArray(one.hours) && one.hours.every(isBlock))) return false;
  // The people who wait (plans/149, part 3; plans/162, part 2), when the server sends them: a number of people for an hour of the week, and what the numbers that stand out are worked out with.
  if (value.waiting !== undefined && !(isThing(value.waiting) && Object.entries(value.waiting).every(([mark, people]) => /^(0|[1-9]\d{0,2})$/.test(mark) && Number(mark) < 168 && Number.isInteger(people) && (people as number) > 0))) return false;
  const booking = value.booking;
  // (The clock as the server writes it, with its zone; a notice and a number of weeks the calendar can be worked out with: at most a month's notice, at most a year ahead.)
  return booking === undefined || (isThing(booking) && isText(booking.now) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(booking.now) && Number.isFinite(Date.parse(booking.now)) && Number.isInteger(booking.noticeMinutes) && (booking.noticeMinutes as number) > 0 && (booking.noticeMinutes as number) <= 43_200 && Number.isInteger(booking.horizonWeeks) && (booking.horizonWeeks as number) > 0 && (booking.horizonWeeks as number) <= 52);
}

/** The calendar she chooses a kept time on (plans/97): what she is taken for, the first and last start, and its words. */
function isKeepWeek(value: unknown): boolean {
  if (!hasTexts(value, ["timeZone", "today", "earliest", "latest", "how", "noCard"]) || !isNumber(value.breakMinutes) || !Array.isArray(value.taken)) return false;
  if (!value.taken.every(isStretch)) return false;
  return hasTexts(value.keys, ["taken", "shut", "block"]) && hasTexts(value.hints, ["taken", "tooFar"]) && isTextOrNull(value.hints.tooSoon);
}

/**
 * The calendar of "Propose another time" on one request (plans/102-propose-on-a-calendar.md, part 2), as the server
 * answers: null when the answer cannot be read, and when its numbers are for another time zone than the form names
 * (`zone`). A time she chose on such a calendar would be read as another hour, so the form then stays as it is
 * without one: the day-and-time field alone.
 */
export function proposeWeekOf(value: unknown, zone: string): AppProposeWeek | null {
  if (!isThing(value) || !isKeepWeek(value.week) || !isNumber(value.minutes) || value.minutes <= 0 || !hasTexts(value, ["lengthWords", "askedFor", "askedKey"])) return null;
  if (!Array.isArray(value.asked) || !value.asked.every((one) => hasTexts(one, ["startsAt", "endsAt"]))) return null;
  const answer = value as unknown as AppProposeWeek;
  return answer.week.timeZone === zone ? answer : null;
}

/** That answer with what the screen of "Propose another time" shows around the calendar (plans/156-propose-in-its-own-box.md). */
export type ProposeAnswer = AppProposeWeek & { screen: NonNullable<AppProposeWeek["screen"]> };

/**
 * The same answer for that screen: null when it cannot be read, or comes from a server before the screen (no
 * `screen`). The one-time form names its own clock: where that is not the calendar's, nothing is drawn either, as a
 * time chosen there would be read as another hour.
 */
export function proposeScreenOf(value: unknown): ProposeAnswer | null {
  if (!isThing(value) || !isThing(value.week) || !isText(value.week.timeZone)) return null;
  const answer = proposeWeekOf(value, value.week.timeZone);
  const screen = value.screen;
  if (!answer || !hasTexts(screen, ["title", "asked"]) || typeof screen.invite !== "boolean") return null;
  // What follows the time that was asked for (plans/171, piece 3o): absent from a server before it.
  if (screen.askedAfter !== undefined && !isText(screen.askedAfter)) return null;
  if (!isThing(screen.note) || !isText(screen.note.label) || !isNumber(screen.note.max) || screen.note.max <= 0) return null;
  if (screen.one !== null && !(hasTexts(screen.one, ["start", "zone", "send", "hint"]) && screen.one.zone === answer.week.timeZone)) return null;
  // An invitation has no one-time form.
  if (screen.invite && screen.one !== null) return null;
  return answer as ProposeAnswer;
}

/** The card of the person she chose in "A time for one person" (plans/97), as the server answers: the card, or null when nothing may be shown; undefined when the answer cannot be read. */
export function keepCardOf(value: unknown): AppKeepCard["card"] | undefined {
  if (!isThing(value)) return undefined;
  const card = value.card;
  if (card === null) return null;
  if (!hasTexts(card, ["name", "line"]) || !isTextOrNull(card.photoId) || !isTextOrNull(card.ratingWords) || typeof card.idConfirmed !== "boolean") return undefined;
  if (card.rating !== null && !(isThing(card.rating) && isNumber(card.rating.average) && isNumber(card.rating.count))) return undefined;
  if (card.note !== null && !hasTexts(card.note, ["title", "hint", "text"])) return undefined;
  return card as unknown as AppKeepCard["card"];
}

/** Her hours as the rules of the calendar read them (src/lib/home/hours-draft.ts). */
export function savedHoursOf(grid: AppCalendar["grid"]): SavedHours {
  return { weekly: grid.weekly, dates: Object.fromEntries(grid.dates.map((date) => [date.day, date.hours])) };
}

/** Names the hours the server holds: while it stays the same, what she painted and has not saved stays; once it changes (a save), she starts from what is saved. */
export const hoursStamp = (grid: AppCalendar["grid"] | undefined): string => (grid ? JSON.stringify([grid.weekly, grid.dates]) : "");

/** Whether the server's answer about the calendar is whole. */
export function isCalendar(value: unknown): value is AppCalendar {
  if (!isThing(value) || !isTextOrNull(value.paused) || !isText(value.title) || !isText(value.intro)) return false;
  const { hours, own, choices, kept } = value;
  if (!hasTexts(kept, ["title", "words", "listTitle"]) || !isTextOrNull(kept.none) || !hasTexts(kept.labels, ["person", "start", "length", "keep", "remove"]) || !isChoices(kept.lengths) || !(kept.lengthStart === null || isNumber(kept.lengthStart))) return false;
  if (!Array.isArray(kept.people) || !kept.people.every((one) => hasTexts(one, ["key", "name"])) || !Array.isArray(kept.list) || !kept.list.every((one) => hasTexts(one, ["id", "words"]))) return false;
  // (An older server sends no week: the screen then shows the fields alone.)
  if (kept.week !== undefined && !isKeepWeek(kept.week)) return false;
  if (!hasTexts(hours, ["title", "zoneWords", "midnight"]) || !isTextOrNull(hours.none) || !isTexts(hours.days) || hours.days.length !== 7 || !Array.isArray(hours.list)) return false;
  if (!hasTexts(hours.labels, ["day", "from", "to", "add", "change", "save", "remove"])) return false;
  if (hours.membersTick !== null && !hasTexts(hours.membersTick, ["label", "hint"])) return false;
  if (!isGrid(value.grid)) return false;
  // (The numbers that stand out are worked out with what she is taken for: a server that sends the one sends the other.)
  if (value.grid.booking !== undefined && kept.week === undefined) return false;
  if (!hours.list.every((one) => hasTexts(one, ["id", "words", "from", "to"]) && isNumber(one.weekday) && typeof one.membersOnly === "boolean" && isTextOrNull(one.tag) && isTextOrNull(one.locked))) return false;
  if (own !== null && !(hasTexts(own, ["title", "words"]) && Array.isArray(own.list) && own.list.every((one) => hasTexts(one, ["bookingId", "words"])))) return false;
  if (!hasTexts(choices, ["title", "save"])) return false;
  const { zone, lengths, notice, horizon } = choices;
  const rest = choices.break;
  if (!hasTexts(zone, ["label", "hint", "saved"]) || !isTexts(zone.zones) || (zone.common !== undefined && !isZoneChoices(zone.common))) return false;
  if (!hasTexts(lengths, ["label", "shortestLabel", "longestLabel", "hint"]) || !isChoices(lengths.choices) || !isNumber(lengths.shortest) || !isNumber(lengths.longest)) return false;
  // Her lengths for typing (plans/146-three-typed-call-lengths.md). A server from before them sends none of these parts; one that sends them sends them all.
  if (lengths.offered !== undefined && !(Array.isArray(lengths.offered) && lengths.offered.every(isNumber) && isNumber(lengths.most) && isNumber(lengths.min) && isNumber(lengths.max) && (lengths.pricePer15Cents === null || isNumber(lengths.pricePer15Cents)) && (lengths.currency === undefined || typeof lengths.currency === "string") && (lengths.minutesWord === undefined || typeof lengths.minutesWord === "string") && hasTexts(lengths, ["minutesLabel", "priceLabel", "add", "remove"]))) return false;
  if (!hasTexts(notice, ["label", "hint"]) || !isChoices(notice.choices) || !isNumber(notice.saved)) return false;
  if (!hasTexts(horizon, ["label"]) || !isChoices(horizon.choices) || !isNumber(horizon.saved)) return false;
  return hasTexts(rest, ["label", "hint"]) && isChoices(rest.choices) && isNumber(rest.saved);
}

function isCut(value: unknown): value is AppCalendarCut {
  if (!hasTexts(value, ["title", "change", "heading", "intro", "mark", "save", "cancel"]) || !isTexts(value.lines) || !isTexts(value.after) || !isTextOrNull(value.none) || !Array.isArray(value.members)) return false;
  // The step for dates she took off (plans/191, rule 2): its mark, and its field for a message.
  if (value.kind !== undefined && value.kind !== "dates") return false;
  if (value.message !== undefined && (!hasTexts(value.message, ["label"]) || !isNumber(value.message.most))) return false;
  return value.members.every(
    (one) =>
      hasTexts(one, ["membershipId", "words", "keep", "pause"]) &&
      isTexts(one.notes) &&
      (one.suggested === "keep" || one.suggested === "pause") &&
      (one.wrote === undefined || isText(one.wrote)) &&
      (one.less === null || (hasTexts(one.less, ["label", "tail"]) && isChoices(one.less.choices) && one.less.choices.length > 0 && isNumber(one.less.start))),
  );
}

/** What a calendar step answered: the sentence for what was done, the step for a cut to show first, or nothing that can be read. */
export function doneOf(value: unknown): { said: string } | { ask: AppCalendarCut } | null {
  if (!isThing(value)) return null;
  const done = value as Partial<Record<"said" | "ask", unknown>> & AppCalendarDone;
  if (isText(done.said)) return { said: done.said };
  return isCut(done.ask) ? { ask: done.ask } : null;
}

// ---------------------------------------------------------------------------
// The hands of a clock, as they stand
// ---------------------------------------------------------------------------

const two = (n: number) => String(n).padStart(2, "0");

/** "18:00" as a moment for the time chooser, which is told to work in UTC. Nine in the morning when nothing is chosen yet. */
export function clockDate(clock: string): Date {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock);
  const hours = match ? Number(match[1]) : 9;
  const minutes = match ? Number(match[2]) : 0;
  return new Date(Date.UTC(2000, 0, 1, hours <= 23 ? hours : 9, minutes <= 59 ? minutes : 0));
}

/** What the time chooser gave back, as the hands stand: "18:00". */
export function clockOf(chosen: Date): string {
  return `${two(chosen.getUTCHours())}:${two(chosen.getUTCMinutes())}`;
}

/** "2026-12-24T09:00" as a moment for the chooser. With nothing chosen yet: tomorrow, by the phone's own date, at nine. */
export function stampDate(stamp: string, today: Date = new Date()): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(stamp);
  if (match) return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5])));
  return new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + 1, 9, 0));
}

/** What the chooser gave back, as day and hands stand: "2026-12-24T09:00". */
export function stampOf(chosen: Date): string {
  return `${chosen.getUTCFullYear()}-${two(chosen.getUTCMonth() + 1)}-${two(chosen.getUTCDate())}T${clockOf(chosen)}`;
}

/** A day chosen first and a time after it (an Android phone asks one after the other), put together as they stand. */
export function dayWithClock(day: Date, time: Date): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), time.getUTCHours(), time.getUTCMinutes()));
}

/**
 * "18:05" for a person to read, as every other time in the app is written: "6:05 PM". (What is sent stays "18:05".)
 * English is written by hand, as it always was; another language writes the time its own way ("18:05").
 */
export function clockRead(clock: string, language: Language): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!match) return clock;
  const hour = Number(match[1]);
  const english = `${hour % 12 === 0 ? 12 : hour % 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
  if (language === ENGLISH) return english;
  try {
    return new Intl.DateTimeFormat(language, { timeZone: "UTC", hour: "numeric", minute: "2-digit" }).format(new Date(Date.UTC(2020, 0, 1, hour, Number(match[2]))));
  } catch {
    return english;
  }
}

/** A day as the field writes it, "Sat, Dec 12, 2026": the American way in English, as before, and each other language's own way. */
const dayWriter = (language: Language) => new Intl.DateTimeFormat(language === ENGLISH ? "en-US" : language, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** A plain day ("2026-12-12") in words, "Sat, Dec 12, 2026"; nothing for what is no day. For the field of a note's day. */
export function dayRead(day: string, language: Language): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  return dayWriter(language).format(stampDate(`${day}T12:00`));
}
/** "2026-12-24T09:00" for a person to read: "Thu, Dec 24, 2026, 9:00 AM". */
export function stampWords(stamp: string, language: Language): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(stamp)) return "";
  return `${dayWriter(language).format(stampDate(stamp))}, ${clockRead(stamp.slice(11), language)}`;
}

// ---------------------------------------------------------------------------
// What is sent
// ---------------------------------------------------------------------------

/** What is chosen for one member in the step for a cut. */
export type Pick = { choice: "keep" | "less" | "pause"; minutes: number | null };

/** What the step starts with: the server's suggestion for each member, and for "less time" the time its list starts on. */
export function startPicks(cut: AppCalendarCut): Record<string, Pick> {
  return Object.fromEntries(cut.members.map((one) => [one.membershipId, { choice: one.suggested, minutes: one.less?.start ?? null }]));
}

/** Her choices as the server reads them, with the mark of what she was shown. A member with no pick is left out: the server then says that a choice is missing. */
export function cutBody(cut: AppCalendarCut, picks: Record<string, Pick>): { mark: string; members: { membershipId: string; choice: string; minutes?: number }[] } {
  return {
    mark: cut.mark,
    members: cut.members.flatMap((one) => {
      const pick = picks[one.membershipId];
      if (!pick) return [];
      return [{ membershipId: one.membershipId, choice: pick.choice, ...(pick.choice === "less" && pick.minutes !== null ? { minutes: pick.minutes } : {}) }];
    }),
  };
}

/** What each member's message field starts on in the step for dates she took off: what she wrote to them when she chose them before. */
export function startNotes(cut: AppCalendarCut): Record<string, string> {
  return Object.fromEntries(cut.members.flatMap((one) => (one.wrote ? [[one.membershipId, one.wrote]] : [])));
}

/**
 * Her choices in the step for dates she took off (plans/191, rule 2), as the server reads them: "Keep" or "Pause" for
 * each member, and with each "Pause" what she wrote to that member (`notes`, by membership). What she typed for a
 * member she then kept is not sent.
 */
export function datesBody(cut: AppCalendarCut, picks: Record<string, Pick>, notes: Record<string, string>): { mark: string; members: { membershipId: string; choice: "keep" | "pause"; note?: string }[] } {
  return {
    mark: cut.mark,
    members: cut.members.flatMap((one): { membershipId: string; choice: "keep" | "pause"; note?: string }[] => {
      const pick = picks[one.membershipId];
      if (!pick) return [];
      return pick.choice === "pause" ? [{ membershipId: one.membershipId, choice: "pause", note: notes[one.membershipId] ?? "" }] : [{ membershipId: one.membershipId, choice: "keep" }];
    }),
  };
}

export type ChoicesForm = { timeZone: string; shortest: number; longest: number; /** Her shortest notice, in minutes (plans/101-booking-on-short-notice.md). */ noticeMinutes: number; horizonWeeks: number; breakMinutes: number };
/** "My choices" as the server last said they stand. */
export function choicesOf(page: AppCalendar): ChoicesForm {
  const { zone, lengths, notice, horizon } = page.choices;
  return { timeZone: zone.saved, shortest: lengths.shortest, longest: lengths.longest, noticeMinutes: notice.saved, horizonWeeks: horizon.saved, breakMinutes: page.choices.break.saved };
}

/**
 * Her call lengths as she types them (plans/146-three-typed-call-lengths.md): one box per length, each holding the
 * minutes as she typed them. Null from a server that only knows a shortest and a longest call: the two lists are
 * shown then.
 */
export function lengthRowsOf(page: AppCalendar): string[] | null {
  const offered = page.choices.lengths.offered;
  return offered ? offered.map(String) : null;
}

/** What is typed into a box of minutes: digits only, and no more of them than a length has. */
export function minutesTyped(typed: string): string {
  return typed.replace(/[^0-9]/g, "").slice(0, 3);
}

/** The lengths the boxes hold, as the server is sent them: an empty box is no length. Whether each is a length is the server's to say. */
export function lengthsToSend(rows: readonly string[]): number[] {
  return rows.filter((typed) => typed !== "").map(Number);
}

/**
 * What Save sends when her lengths are typed: the form with her lengths, and WITHOUT the two old ends. A server that
 * does not know typed lengths then refuses the form (it needs the ends), where with the ends it would save the old
 * range and say "saved".
 */
export function choicesWithLengths(form: ChoicesForm, rows: readonly string[]): Omit<ChoicesForm, "shortest" | "longest"> & { lengths: number[] } {
  return { timeZone: form.timeZone, noticeMinutes: form.noticeMinutes, horizonWeeks: form.horizonWeeks, breakMinutes: form.breakMinutes, lengths: lengthsToSend(rows) };
}

/** The minutes of one box when they are a length the server would take (it sends the two ends), or null. */
export function lengthOf(typed: string, lengths: { min?: number; max?: number }): number | null {
  const minutes = typed === "" ? NaN : Number(typed);
  return Number.isInteger(minutes) && minutes >= (lengths.min ?? 0) && minutes <= (lengths.max ?? Infinity) ? minutes : null;
}

/**
 * The price of a call of this length, shown beside the box as she types: her price for 15 minutes times the length,
 * to the nearest cent. The same arithmetic as the server's `bookedTotalCents` (src/lib/payments/pricing.ts), which
 * the app's bundler cannot read; a test here holds the two to the same amounts.
 */
export function lengthPriceWords(pricePer15Cents: number, minutes: number, currency?: string): string {
  return moneyText(Math.floor((2 * pricePer15Cents * minutes + 15) / 30), currency);
}

/** The words of a choice, for showing what is chosen now. */
export function wordsOf(choices: readonly AppNumberChoice[], value: number): string {
  return choices.find((one) => one.value === value)?.words ?? String(value);
}
