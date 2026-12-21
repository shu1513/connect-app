/**
 * The rule for open times: from a host's weekly hours, time off and existing
 * calls, work out the start times a customer can ask for.
 *
 * Plain logic only. Weekly hours are wall-clock times in the host's calendar
 * time zone; everything that comes out is an exact moment in world time.
 * Lengths, breaks, notice and deadlines are real elapsed time, so the day the
 * clocks change is handled by the time-zone library, not by arithmetic here.
 */
import { Temporal } from "@js-temporal/polyfill";

const MINUTE = 60_000;

export type WeeklyRange = { weekday: number; startMinute: number; endMinute: number };
/** One block of hours inside a day: minutes from midnight, the end at most 1440. */
export type DayRange = { startMinute: number; endMinute: number };
/**
 * A date with its own hours (plans/94-available-hours-calendar.md): on that date its list stands in place of the
 * weekly hours, for the whole day. `day` is written "2026-12-21", in the host's calendar time zone. An empty list is
 * a date she is closed on. A date that is not in the list given follows the weekly hours.
 */
export type OwnDay<Block extends DayRange = DayRange> = { day: string; hours: Block[] };
export type Interval = { start: Date; end: Date };

/**
 * What a host is taken for, as her customers must see it. An entry for a call she hosts already
 * holds her break. An entry for a call she booked herself (as a customer) holds only the time kept
 * free after every call; here her break of today is counted after that call too, when it reaches
 * further. `ownCallEnd` is the end of such a call, and null for a call she hosts.
 *
 * This only shapes what others can ask of her. What she chooses herself is limited by the stored
 * entries alone (plans/42).
 */
export function withOwnBreak(entries: Array<Interval & { ownCallEnd: Date | null }>, breakMinutes: number): Interval[] {
  return entries.map(({ start, end, ownCallEnd }) => {
    if (!ownCallEnd) return { start, end };
    return { start, end: new Date(Math.max(end.getTime(), ownCallEnd.getTime() + breakMinutes * MINUTE)) };
  });
}

/**
 * The weekly stretches that count for the person who is looking. A member of the host, booking
 * with their membership time, gets every stretch; everyone else gets the general ones only, so a
 * stretch marked "members only" offers no time to the public.
 */
export function stretchesFor<T extends { membersOnly?: boolean }>(weekly: T[], as: "anyone" | "member"): T[] {
  return as === "member" ? weekly : weekly.filter((stretch) => !stretch.membersOnly);
}

/**
 * The dates with their own hours, as they count for the person who is looking. Every date stays in the list, also one
 * whose blocks are all for members only: for everyone else that date is closed, and it must not fall back to the
 * weekly hours because its list has become empty. So which hours a date has is decided before this filter, never after.
 */
export function ownDaysFor<Block extends DayRange & { membersOnly?: boolean }>(dates: Array<OwnDay<Block>>, as: "anyone" | "member"): Array<OwnDay<Block>> {
  return as === "member" ? dates : dates.map((date) => ({ day: date.day, hours: date.hours.filter((block) => !block.membersOnly) }));
}

/**
 * The list of blocks a stored date holds, read with care: whatever is not a block with whole minutes, a start before
 * its end and an end no later than midnight is left out. So a row that was damaged closes time; it never opens any.
 */
export function dayBlocks(stored: unknown): Array<DayRange & { membersOnly: boolean }> {
  if (!Array.isArray(stored)) return [];
  const blocks: Array<DayRange & { membersOnly: boolean }> = [];
  for (const one of stored as Array<Record<string, unknown> | null>) {
    if (!one || typeof one !== "object") continue;
    const { startMinute, endMinute, membersOnly } = one;
    if (typeof startMinute !== "number" || typeof endMinute !== "number" || !Number.isInteger(startMinute) || !Number.isInteger(endMinute)) continue;
    if (startMinute < 0 || endMinute > 1440 || endMinute <= startMinute) continue;
    blocks.push({ startMinute, endMinute, membersOnly: membersOnly === true });
  }
  return blocks.sort((a, b) => a.startMinute - b.startMinute);
}

/** Today's date in a time zone, written "2026-12-21". */
export function todayIn(timeZone: string, now: Date): string {
  return Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(timeZone).toPlainDate().toString();
}

/** Whether any of these dates, from `today` on, has a real block: a date she is closed on, or one that has passed, is no hours. */
export function hasBlockFrom(dates: OwnDay[], today: string): boolean {
  return dates.some((date) => date.day >= today && date.hours.length > 0);
}

/** The exact moment of a wall-clock time on a date in a time zone. */
function momentOf(date: Temporal.PlainDate, minuteOfDay: number, timeZone: string): number {
  const day = minuteOfDay >= 1440 ? date.add({ days: 1 }) : date;
  const minute = minuteOfDay >= 1440 ? 0 : minuteOfDay;
  const local = day.toPlainDateTime({ hour: Math.floor(minute / 60), minute: minute % 60 });
  const earlier = local.toZonedDateTime(timeZone, { disambiguation: "earlier" });
  const later = local.toZonedDateTime(timeZone, { disambiguation: "later" });
  if (earlier.epochMilliseconds === later.epochMilliseconds) return earlier.epochMilliseconds; // an ordinary time
  // A time that happens twice (clocks go back) means the first one.
  if (earlier.toPlainDateTime().equals(local)) return earlier.epochMilliseconds;
  // A time that does not exist (clocks go forward) means the moment the clocks jump. So hours
  // that lie wholly inside the missing hour come out empty, instead of sliding to an hour later.
  return earlier.getTimeZoneTransition("next")!.epochMilliseconds;
}

/** True for a moment inside the second run of an hour that happens twice (the day the clocks go back). */
function isRepeatOfAnHour(moment: number, timeZone: string): boolean {
  const local = Temporal.Instant.fromEpochMilliseconds(moment).toZonedDateTimeISO(timeZone).toPlainDateTime();
  return local.toZonedDateTime(timeZone, { disambiguation: "earlier" }).epochMilliseconds !== moment;
}

function merged(intervals: Array<[number, number]>): Array<[number, number]> {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Array<[number, number]> = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Removes the `holes` from the `pieces`. */
function without(pieces: Array<[number, number]>, holes: Array<[number, number]>): Array<[number, number]> {
  let left = pieces;
  for (const [h0, h1] of holes) {
    const next: Array<[number, number]> = [];
    for (const [a, b] of left) {
      if (h1 <= a || h0 >= b) next.push([a, b]);
      else {
        if (h0 > a) next.push([a, h0]);
        if (h1 < b) next.push([h1, b]);
      }
    }
    left = next;
  }
  return left;
}

/**
 * How many days before the host's "today" are looked at for the beginning of hours that were already running when today
 * began. Two weeks, not one: in the week the clocks go forward, a host who closes only for the hour that is skipped
 * (Sundays 2 to 3 AM) has no stop at all, and one week back would take her hours for hours that never stop.
 */
const LOOK_BACK_DAYS = 14;
/** The day whose midnight, in the host's time zone, hours that never stop are counted from. */
const FIXED_DAY = Temporal.PlainDate.from("2024-01-01");

/**
 * The stretches of real time a host's weekly hours cover, up to the end of `days` calendar days
 * starting with the host's "today". Hours that run up to midnight and continue the next morning
 * come out as one stretch.
 *
 * A stretch that was already running when today began starts where it really began (Friday
 * morning, for hours from Friday morning to Sunday night), found by looking back over the two
 * weeks before today. So the times laid out in it do not move when "today" moves on at midnight
 * (plans/75-easier-to-use.md, choice H). Hours that never stop all week have no beginning: they
 * start at one fixed moment, the same whenever it is asked: midnight on 1 January 2024 in the
 * host's own time zone, so that hour-long spacing gives 9:00 and 10:00 in Adelaide or India too,
 * where the clock stands half an hour off.
 *
 * A date with its own hours (`dates`) has those instead of its weekday's, for the whole day. Such a date can be
 * where running hours began (she was closed on one Monday, months ago; or she has no weekly hours and opened three
 * weeks of dates). So hours that reach all the way back through the two weeks are followed further, until their
 * beginning is in sight or it is certain that they never began: the times laid out today then do not jump on the
 * day such a date slips out of the two weeks. `dates` should therefore hold every date she ever gave its own hours.
 * A host with no such date gets exactly the two weeks, as before.
 */
export function hoursAsStretches(input: { timeZone: string; weekly: WeeklyRange[]; dates?: OwnDay[]; now: Date; days: number }): Interval[] {
  const zone = input.timeZone;
  const today = Temporal.Instant.fromEpochMilliseconds(input.now.getTime()).toZonedDateTimeISO(zone).toPlainDate();
  const own = new Map((input.dates ?? []).map((date) => [date.day, date.hours]));
  /** The hours of `days` calendar days from `first` on, as stretches of real time. */
  const layout = (first: Temporal.PlainDate, days: number) => {
    const raw: Array<[number, number]> = [];
    for (let d = 0; d < days; d++) {
      const date = first.add({ days: d });
      // Which hours the date has is decided here, once: its own list (an empty one too), or its weekday's.
      const ranges: DayRange[] = own.get(date.toString()) ?? input.weekly.filter((range) => range.weekday === date.dayOfWeek);
      for (const range of ranges) raw.push([momentOf(date, range.startMinute, zone), momentOf(date, range.endMinute, zone)]);
    }
    return merged(raw);
  };
  /** Whether a date is open from its midnight to the next in real time. Asked of the moments, not of the clock: on the day the clocks go forward, hours to 2:00 and from 3:00 touch. */
  const openAllDay = (day: string) => {
    const date = Temporal.PlainDate.from(day);
    const starts = momentOf(date, 0, zone);
    const ends = momentOf(date.add({ days: 1 }), 0, zone);
    return layout(date, 1).some(([a, b]) => a <= starts && b >= ends);
  };
  const todayStarts = momentOf(today, 0, zone);
  const ownDays = [...own.keys()].sort();
  let first = today.subtract({ days: LOOK_BACK_DAYS });
  let stretches = layout(first, LOOK_BACK_DAYS + input.days);
  let lookedBackTo = momentOf(first, 0, zone);
  /** Where hours that reach the start of the look began, when that was found further back. Null: they never began. */
  let began: number | null = null;
  // Only while hours that still count today reach the start of the look. With weekly hours alone that means they never stop.
  while (ownDays.length > 0 && stretches.some(([a, b]) => a <= lookedBackTo && b > todayStarts)) {
    const firstDay = first.toString();
    const usualUntil = first.add({ days: LOOK_BACK_DAYS }).toString();
    const amongFirst = ownDays.filter((day) => day >= firstDay && day < usualUntil);
    if (amongFirst.length > 0) {
      // The look does not yet begin with two whole weeks of her usual hours (two, for the same reason as above: one
      // week can be the week whose only stop falls in the hour the clocks skip). Back to two weeks before the oldest
      // of these dates. Only the days not yet looked at are worked out, and joined to what is there.
      const earlier = Temporal.PlainDate.from(amongFirst[0]).subtract({ days: LOOK_BACK_DAYS });
      stretches = merged([...layout(earlier, earlier.until(first).days), ...stretches]);
      first = earlier;
      lookedBackTo = momentOf(first, 0, zone);
      continue;
    }
    // Two whole weeks of her usual hours, open without a stop: her weekly hours never stop. So these hours began on
    // her newest earlier date that is not open all day, or never. Only the days around that date need working out.
    const stop = ownDays.filter((day) => day < firstDay).reverse().find((day) => !openAllDay(day));
    if (stop) {
      const day = Temporal.PlainDate.from(stop);
      const dayAfterEnds = momentOf(day.add({ days: 2 }), 0, zone);
      began = layout(day.subtract({ days: 1 }), 3).find(([, b]) => b >= dayAfterEnds)?.[0] ?? dayAfterEnds;
    }
    break;
  }
  return stretches
    .filter(([, b]) => b > todayStarts) // what was over before today began is not asked for
    .map(([a, b]) => ({ start: new Date(a <= lookedBackTo ? (began ?? momentOf(FIXED_DAY, 0, zone)) : a), end: new Date(b) })); // no stop in all the days looked at: open always
}


/**
 * The start times that can be asked for.
 *
 * Within each free stretch the times are laid out one after another from its
 * start: one call length plus the break apart. A stretch starts where the host's hours really
 * began (see hoursAsStretches) or where time off ended, also when that was before today; so
 * `timeOff` should include the latest time off that is already over. The moment right after an
 * existing call (and its break), and the moment that ends exactly one break
 * before the next one, are offered too, so no time is wasted around calls of
 * other lengths.
 *
 * A time is open only if the whole call fits in the stretch and the call plus
 * its break touches nothing the host is busy with. `busy` entries already
 * include the break after each of the host's calls.
 */
export function openStarts(input: {
  timeZone: string;
  weekly: WeeklyRange[];
  /** Every date she gave its own hours (see hoursAsStretches). Left out by a caller that knows of none. */
  dates?: OwnDay[];
  timeOff: Interval[];
  busy: Interval[];
  lengthMinutes: number;
  breakMinutes: number;
  now: Date;
  /** Nothing before this can be asked for (notice, and time to answer and to pay). */
  earliestStart: Date;
  horizonWeeks: number;
}): Date[] {
  const length = input.lengthMinutes * MINUTE;
  const padded = length + input.breakMinutes * MINUTE;
  const stretches = hoursAsStretches({ timeZone: input.timeZone, weekly: input.weekly, dates: input.dates, now: input.now, days: input.horizonWeeks * 7 });
  const off = input.timeOff.map((t): [number, number] => [t.start.getTime(), t.end.getTime()]);
  const pieces = without(
    stretches.map((s): [number, number] => [s.start.getTime(), s.end.getTime()]),
    off,
  );
  const busy = merged(input.busy.map((b): [number, number] => [b.start.getTime(), b.end.getTime()]));
  const earliest = input.earliestStart.getTime();

  const found = new Set<number>();
  for (const [from, to] of pieces) {
    const candidates: number[] = [];
    // (The same times as counting one by one from `from`; only the ones that are too early anyway are stepped over at once.)
    const first = from + Math.max(0, Math.ceil((earliest - from) / padded)) * padded;
    for (let start = first; start + length <= to; start += padded) candidates.push(start);
    for (const [b0, b1] of busy) {
      if (b1 >= from && b1 < to) candidates.push(b1); // right after a call and its break
      if (b0 > from && b0 <= to + padded) candidates.push(b0 - padded); // ending one break before the next call
    }
    for (const start of candidates) {
      if (start < from || start + length > to || start < earliest) continue;
      if (start % MINUTE !== 0) continue;
      const clash = busy.some(([b0, b1]) => start < b1 && start + padded > b0);
      if (clash || found.has(start)) continue;
      // The hour that happens twice is offered once: the first time round.
      if (isRepeatOfAnHour(start, input.timeZone)) continue;
      found.add(start);
    }
  }
  return [...found].sort((a, b) => a - b).map((ms) => new Date(ms));
}

/**
 * The start times a member can book with membership time (plans/19: "the host's general times and the host's
 * member-only times"). `weekly` holds every stretch, each saying whether it is for members only; `dates` every date
 * with its own hours, each block saying the same.
 *
 * Inside the general hours a member is offered exactly the times anyone is offered there. The times laid out over all
 * the hours together are added only where the general hours alone could not hold the call; those are the times for
 * members only. The two layouts can differ: where member-only hours run straight into general hours (Friday 10 PM to
 * midnight for members, the weekend for everyone), the joined stretch is counted from Friday 10 PM and the general one
 * from midnight. Without this a member could not book a time the public can.
 */
export function memberStarts(
  input: Omit<Parameters<typeof openStarts>[0], "weekly" | "dates"> & { weekly: Array<WeeklyRange & { membersOnly?: boolean }>; dates?: Array<OwnDay<DayRange & { membersOnly?: boolean }>> },
): Array<{ start: Date; membersOnly: boolean }> {
  const generalWeekly = stretchesFor(input.weekly, "anyone");
  // A date with its own hours keeps its place in the general layout too, also when nothing on it is for everyone.
  const generalDates = ownDaysFor(input.dates ?? [], "anyone");
  const general = openStarts({ ...input, weekly: generalWeekly, dates: generalDates });
  const isGeneral = new Set(general.map((start) => start.getTime()));
  const generalHours = hoursAsStretches({ timeZone: input.timeZone, weekly: generalWeekly, dates: generalDates, now: input.now, days: input.horizonWeeks * 7 });
  const length = input.lengthMinutes * MINUTE;
  const fitsGeneralHours = (start: Date) => generalHours.some((hours) => start >= hours.start && start.getTime() + length <= hours.end.getTime());
  const membersOnly = openStarts(input).filter((start) => !isGeneral.has(start.getTime()) && !fitsGeneralHours(start));
  return [...general.map((start) => ({ start, membersOnly: false })), ...membersOnly.map((start) => ({ start, membersOnly: true }))].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Whether a start time asked for by a browser really is one of the open times. Never trust the browser. */
/**
 * Whether a call could start at this very moment, whether or not it is one of the starts `openStarts` lists: inside
 * her hours with her time off taken out, not too soon, and clear of everything she is taken for, its break counted.
 * For the time someone first asked for, which an invitation offers again (plans/155, rule 17): it was on her list
 * then, and her list may have shifted since (a call she had before it was cancelled).
 */
export function fitsHours(start: Date, input: Parameters<typeof openStarts>[0]): boolean {
  const at = start.getTime();
  const length = input.lengthMinutes * MINUTE;
  const padded = length + input.breakMinutes * MINUTE;
  if (Number.isNaN(at) || at < input.earliestStart.getTime() || at % MINUTE !== 0 || isRepeatOfAnHour(at, input.timeZone)) return false;
  const stretches = hoursAsStretches({ timeZone: input.timeZone, weekly: input.weekly, dates: input.dates, now: input.now, days: input.horizonWeeks * 7 });
  const pieces = without(
    stretches.map((s): [number, number] => [s.start.getTime(), s.end.getTime()]),
    input.timeOff.map((t): [number, number] => [t.start.getTime(), t.end.getTime()]),
  );
  if (!pieces.some(([from, to]) => at >= from && at + length <= to)) return false;
  return !input.busy.some((b) => at < b.end.getTime() && at + padded > b.start.getTime());
}

export function isOpenStart(start: Date, input: Parameters<typeof openStarts>[0]): boolean {
  const wanted = start.getTime();
  return openStarts(input).some((open) => open.getTime() === wanted);
}

/** True for a name like "America/New_York" that the time-zone library knows. */
export function isCalendarZone(timeZone: string): boolean {
  try {
    Temporal.Now.zonedDateTimeISO(timeZone);
    return timeZone.includes("/") || timeZone === "UTC";
  } catch {
    return false;
  }
}
