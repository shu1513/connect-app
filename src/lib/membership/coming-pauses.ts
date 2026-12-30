/**
 * Who would be paused, and when, as her calendar stands now (plans/191-members-when-dates-are-taken-off.md, rule 2).
 *
 * Maya is open every Friday from 3:00 PM to 5:00 PM: 8 hours in four weeks. Mia has 6 hours a month and her month
 * ends on January 20; Sam, the newer member, has 2 hours and his month ends on January 10. Maya takes Friday,
 * January 15 off. This file walks every member's coming months in the order of their dates, each with the one rule
 * a renewal uses (room.ts, `hostMinutesForMonth` and rules.ts, `placesKept`), and answers: Sam would be paused on
 * January 10, and 2 hours are missing between January 10 and February 9.
 *
 * The step "Fewer hours: what happens to my members" is drawn from this before she saves. It is a look ahead and
 * decides nothing: when a month really ends, the renewal counts again with the hours as they are then.
 *
 * Plain rules only: no database, no clock of its own.
 */
import { minutesInMonth, monthDates, monthSpan, type OwnDate } from "./month-room";
import { hostMinutesInFourWeeks, monthEnd, placesKept, type WeeklyStretch } from "./rules";

/** A member who wants a next month. */
export type WalkMember = {
  id: string;
  since: Date;
  /** The time of their next month. */
  minutes: number;
  /** When their next month would start: the end of the month they are in (now, for one whose payment is being tried). */
  nextStart: Date;
  /** She chose this member to give way first. */
  givesWay: boolean;
  /** The month that choice is for: it is used up by a renewal on or after this day that goes through, as at a real renewal. Without it the choice stays. */
  giveWayFrom?: Date | null;
};

export type ComingPause = {
  id: string;
  /** The day their month ends and no next one starts. */
  at: Date;
  /** The dates of the month that would not start: "between January 10 and February 9". */
  first: string;
  last: string;
  /**
   * What is missing in that month for all her members to fit, in minutes: adding this much on its dates keeps this
   * member whoever else keeps theirs (a member paused earlier in this look would keep theirs too, once she adds
   * hours, and stands before this one). 0 when hours on single dates cannot make up for it, because her usual week
   * itself no longer carries her members.
   */
  missing: number;
};

export type Walk = {
  /** In the order of their days. */
  pauses: ComingPause[];
  /** The members with a coming month of their own that does not hold everyone, each with the day the first such month would start: the ones she can choose among. */
  short: Array<{ id: string; at: Date }>;
};

/** A date can have its own hours up to a year ahead: no member has more coming months than this to look at. */
const MONTHS_AHEAD = 14;

export function comingPauses(input: { weekly: ReadonlyArray<WeeklyStretch>; own: ReadonlyArray<OwnDate>; timeZone: string; members: ReadonlyArray<WalkMember> }): Walk {
  const { weekly, own, timeZone, members } = input;
  const usual = hostMinutesInFourWeeks([...weekly]);
  // A month that starts after the last date with its own hours holds her usual week, as every month did before.
  const lastOwn = own.reduce((last, date) => (date.day > last ? date.day : last), "");
  const events: Array<{ member: WalkMember; start: Date }> = [];
  for (const member of members) {
    let start = member.nextStart;
    for (let n = 0; n < MONTHS_AHEAD && monthSpan(start, timeZone).first <= lastOwn; n++) {
      events.push({ member, start });
      start = monthEnd(start);
    }
  }
  events.sort((a, b) => a.start.getTime() - b.start.getTime() || a.member.since.getTime() - b.member.since.getTime() || (a.member.id < b.member.id ? -1 : 1));

  const everyone = members.reduce((sum, member) => sum + member.minutes, 0);
  const wanting = new Map(members.map((member) => [member.id, member]));
  const pauses: ComingPause[] = [];
  const short = new Map<string, Date>();
  for (const { member: first, start } of events) {
    const member = wanting.get(first.id);
    if (!member) continue;
    const span = monthSpan(start, timeZone);
    const touched = own.some((date) => date.day >= span.first && date.day <= span.end);
    const room = touched ? Math.min(usual, minutesInMonth(weekly, own, span)) : usual;
    // Said of the month itself, whoever has been paused before it: it does not hold all her members.
    if (everyone > room && !short.has(member.id)) short.set(member.id, start);
    const still = [...wanting.values()];
    const total = still.reduce((sum, one) => sum + one.minutes, 0);
    if (total <= room || placesKept({ hostMinutes: room, members: still }).has(member.id)) {
      // Her choice was for a month that starts about now, and her hours hold this member after all: it is used up.
      if (member.givesWay && member.giveWayFrom && start >= member.giveWayFrom) wanting.set(member.id, { ...member, givesWay: false });
      continue;
    }
    pauses.push({ id: member.id, at: start, ...monthDates(start, timeZone), missing: total <= usual ? Math.max(0, (everyone <= usual ? everyone : total) - room) : 0 });
    wanting.delete(member.id);
  }
  return { pauses, short: members.filter((member) => short.has(member.id)).map((member) => ({ id: member.id, at: short.get(member.id)! })) };
}

/** Whether the second look pauses someone the first did not, or pauses someone earlier: only then is she asked. */
export function pausesSooner(before: Walk, after: Walk): boolean {
  const was = new Map(before.pauses.map((pause) => [pause.id, pause.at.getTime()]));
  return after.pauses.some((pause) => !was.has(pause.id) || pause.at.getTime() < was.get(pause.id)!);
}
