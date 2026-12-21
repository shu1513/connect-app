import { Temporal } from "@js-temporal/polyfill";
import { describe, expect, it } from "vitest";
import { dayBlocks, fitsHours, hasBlockFrom, hoursAsStretches, isOpenStart, memberStarts, openStarts, ownDaysFor, stretchesFor, todayIn, withOwnBreak, type WeeklyRange } from "./slots";

const NY = "America/New_York";
const at = (iso: string) => new Date(iso);
const times = (dates: Date[]) => dates.map((d) => d.toISOString().slice(0, 16));

// Monday 2 November 2026, 9:00 in New York (winter time, UTC-5).
const NOW = at("2026-11-02T14:00:00Z");
const base = {
  timeZone: NY,
  timeOff: [],
  busy: [],
  lengthMinutes: 30,
  breakMinutes: 5,
  now: NOW,
  earliestStart: NOW,
  horizonWeeks: 1,
};
// Tuesdays 18:00 to 21:00.
const TUESDAY_EVENING: WeeklyRange[] = [{ weekday: 2, startMinute: 18 * 60, endMinute: 21 * 60 }];
// All day, every day.
const ALWAYS: WeeklyRange[] = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 0, endMinute: 1440 }));
// From Friday 9:00 to Sunday midnight, without a stop.
const FRIDAY_TO_SUNDAY: WeeklyRange[] = [
  { weekday: 5, startMinute: 9 * 60, endMinute: 1440 },
  { weekday: 6, startMinute: 0, endMinute: 1440 },
  { weekday: 7, startMinute: 0, endMinute: 1440 },
];
/** The times that fall on one day in New York in winter (UTC-5), written "2026-11-05". */
const onDay = (dates: Date[], day: string) => {
  const from = at(`${day}T05:00:00Z`).getTime();
  return times(dates.filter((d) => d.getTime() >= from && d.getTime() < from + 24 * 3_600_000));
};

describe("hoursAsStretches", () => {
  it("turns weekly hours into real moments in the host's time zone", () => {
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, now: NOW, days: 7 });
    expect(stretches).toEqual([{ start: at("2026-11-03T23:00:00Z"), end: at("2026-11-04T02:00:00Z") }]);
  });

  it("keeps 18:00 at 18:00 for the host across a clock change", () => {
    // Clocks go forward in New York on Sunday 8 March 2026.
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, now: at("2026-03-02T14:00:00Z"), days: 14 });
    expect(times(stretches.map((s) => s.start))).toEqual(["2026-03-03T23:00", "2026-03-10T22:00"]);
  });

  it("joins hours that run up to midnight with hours that continue the next morning", () => {
    const weekly: WeeklyRange[] = [
      { weekday: 2, startMinute: 22 * 60, endMinute: 1440 },
      { weekday: 3, startMinute: 0, endMinute: 60 },
    ];
    const stretches = hoursAsStretches({ timeZone: NY, weekly, now: NOW, days: 7 });
    expect(stretches).toEqual([{ start: at("2026-11-04T03:00:00Z"), end: at("2026-11-04T06:00:00Z") }]);
  });

  it("works for zones with half-hour offsets and far from UTC", () => {
    const weekly: WeeklyRange[] = [{ weekday: 2, startMinute: 9 * 60, endMinute: 10 * 60 }];
    expect(hoursAsStretches({ timeZone: "Asia/Kolkata", weekly, now: NOW, days: 7 })[0].start).toEqual(at("2026-11-03T03:30:00Z"));
    expect(hoursAsStretches({ timeZone: "Pacific/Kiritimati", weekly, now: NOW, days: 7 })[0].start).toEqual(at("2026-11-02T19:00:00Z"));
  });

  it("on the day the clocks go forward, an hour that does not exist is simply missing", () => {
    // Sunday 8 March 2026: 2:00 to 3:00 does not exist in New York. Hours 1:00 to 4:00 are two real hours.
    const weekly: WeeklyRange[] = [{ weekday: 7, startMinute: 60, endMinute: 240 }];
    const [stretch] = hoursAsStretches({ timeZone: NY, weekly, now: at("2026-03-07T14:00:00Z"), days: 2 });
    expect(stretch).toEqual({ start: at("2026-03-08T06:00:00Z"), end: at("2026-03-08T08:00:00Z") });
  });

  it("hours that lie inside the missing hour give nothing, instead of sliding an hour later", () => {
    // 2:00 to 2:30 does not exist on 8 March 2026 in New York.
    const inside: WeeklyRange[] = [{ weekday: 7, startMinute: 120, endMinute: 150 }];
    expect(hoursAsStretches({ timeZone: NY, weekly: inside, now: at("2026-03-07T14:00:00Z"), days: 2 })).toEqual([]);
    // 2:30 to 4:00: what is left is 3:00 to 4:00.
    const across: WeeklyRange[] = [{ weekday: 7, startMinute: 150, endMinute: 240 }];
    expect(hoursAsStretches({ timeZone: NY, weekly: across, now: at("2026-03-07T14:00:00Z"), days: 2 })).toEqual([
      { start: at("2026-03-08T07:00:00Z"), end: at("2026-03-08T08:00:00Z") },
    ]);
  });

  it("on the day the clocks go back, the repeated hour makes the stretch an hour longer", () => {
    // Sunday 1 November 2026: 1:00 to 2:00 happens twice in New York. Hours 0:00 to 3:00 are four real hours.
    const weekly: WeeklyRange[] = [{ weekday: 7, startMinute: 0, endMinute: 180 }];
    const [stretch] = hoursAsStretches({ timeZone: NY, weekly, now: at("2026-10-31T14:00:00Z"), days: 2 });
    expect(stretch).toEqual({ start: at("2026-11-01T04:00:00Z"), end: at("2026-11-01T08:00:00Z") });
  });
  it("a stretch that was already running when today began starts where it really began", () => {
    // Open from Friday 9:00 to Sunday midnight. Asked on Saturday afternoon: the stretch began on Friday at 9:00.
    const [stretch] = hoursAsStretches({ timeZone: NY, weekly: FRIDAY_TO_SUNDAY, now: at("2026-11-07T20:00:00Z"), days: 7 });
    expect(stretch).toEqual({ start: at("2026-11-06T14:00:00Z"), end: at("2026-11-09T05:00:00Z") });
  });

  it("leaves out hours that were over before today began, and keeps this morning's", () => {
    // Asked on Tuesday at 23:00: Tuesday's 9:00 to 10:00 is still listed, Monday's is not.
    const weekly: WeeklyRange[] = [1, 2].map((weekday) => ({ weekday, startMinute: 9 * 60, endMinute: 10 * 60 }));
    const stretches = hoursAsStretches({ timeZone: NY, weekly, now: at("2026-11-04T04:00:00Z"), days: 1 });
    expect(times(stretches.map((s) => s.start))).toEqual(["2026-11-03T14:00"]);
  });

  it("hours that never stop have no beginning: they start at one fixed moment, whenever it is asked", () => {
    for (const now of [NOW, at("2026-11-04T04:59:00Z"), at("2026-11-04T05:01:00Z"), at("2027-03-01T12:00:00Z")]) {
      const stretches = hoursAsStretches({ timeZone: NY, weekly: ALWAYS, now, days: 7 });
      expect(stretches).toHaveLength(1);
      expect(stretches[0].start).toEqual(at("2024-01-01T05:00:00Z")); // midnight on 1 January 2024 in New York
    }
    // In a zone half an hour off (Adelaide), hour-long spacing still falls on the hour: 45-minute calls, a 15-minute break.
    const adelaide = openStarts({ ...base, timeZone: "Australia/Adelaide", weekly: ALWAYS, lengthMinutes: 45, breakMinutes: 15 });
    expect(adelaide.length).toBeGreaterThan(100);
    // (Adelaide's clock is 10 and a half hours ahead in November: on the hour there is half past in world time.)
    expect(adelaide.every((start) => start.getUTCMinutes() === 30)).toBe(true);
  });
});

describe("openStarts", () => {
  it("lays times out one after another: call length plus break", () => {
    // 18:00, 18:35, 19:10, 19:45, 20:20 in New York. 20:55 would end after 21:00.
    expect(times(openStarts({ ...base, weekly: TUESDAY_EVENING }))).toEqual([
      "2026-11-03T23:00",
      "2026-11-03T23:35",
      "2026-11-04T00:10",
      "2026-11-04T00:45",
      "2026-11-04T01:20",
    ]);
  });

  it("honours a one-minute break and a thirty-minute break", () => {
    const one = openStarts({ ...base, weekly: TUESDAY_EVENING, breakMinutes: 1 });
    expect(times(one).slice(0, 3)).toEqual(["2026-11-03T23:00", "2026-11-03T23:31", "2026-11-04T00:02"]);
    const thirty = openStarts({ ...base, weekly: TUESDAY_EVENING, breakMinutes: 30 });
    expect(times(thirty)).toEqual(["2026-11-03T23:00", "2026-11-04T00:00", "2026-11-04T01:00"]);
  });

  it("lets the last call end exactly when the hours end; its break may run past them", () => {
    const weekly: WeeklyRange[] = [{ weekday: 2, startMinute: 18 * 60, endMinute: 18 * 60 + 30 }];
    expect(times(openStarts({ ...base, weekly }))).toEqual(["2026-11-03T23:00"]);
    expect(openStarts({ ...base, weekly, lengthMinutes: 45 })).toEqual([]);
  });

  it("closes times that touch an existing call or its break, and offers the time right after it", () => {
    // The host has a 15-minute call at 18:00 with a 5-minute break: busy 18:00 to 18:20.
    const busy = [{ start: at("2026-11-03T23:00:00Z"), end: at("2026-11-03T23:20:00Z") }];
    const open = times(openStarts({ ...base, weekly: TUESDAY_EVENING, busy }));
    expect(open).not.toContain("2026-11-03T23:00");
    expect(open[0]).toBe("2026-11-03T23:20"); // right after, so the 15 minutes until 18:35 are not wasted
    expect(open).toContain("2026-11-04T00:10");
  });

  it("offers the time that ends exactly one break before the next call", () => {
    // Busy from 19:00. A 30-minute call with a 5-minute break can start at 18:25 at the latest.
    const busy = [{ start: at("2026-11-04T00:00:00Z"), end: at("2026-11-04T00:35:00Z") }];
    const open = times(openStarts({ ...base, weekly: TUESDAY_EVENING, busy }));
    expect(open).toContain("2026-11-03T23:25");
    expect(open).toContain("2026-11-03T23:00");
    expect(open).not.toContain("2026-11-03T23:35"); // would run into the 19:00 call
  });

  it("never offers a time whose call or break overlaps something the host is busy with", () => {
    const busy = [
      { start: at("2026-11-03T23:40:00Z"), end: at("2026-11-04T00:15:00Z") },
      { start: at("2026-11-04T01:00:00Z"), end: at("2026-11-04T01:20:00Z") },
    ];
    for (const start of openStarts({ ...base, weekly: TUESDAY_EVENING, busy })) {
      const from = start.getTime();
      const to = from + 35 * 60_000;
      expect(busy.every((b) => to <= b.start.getTime() || from >= b.end.getTime())).toBe(true);
    }
  });

  it("removes time off, and starts again right after it", () => {
    const timeOff = [{ start: at("2026-11-03T23:00:00Z"), end: at("2026-11-04T00:30:00Z") }];
    expect(times(openStarts({ ...base, weekly: TUESDAY_EVENING, timeOff }))).toEqual(["2026-11-04T00:30", "2026-11-04T01:05"]);
  });

  it("offers nothing earlier than the earliest start", () => {
    const open = openStarts({ ...base, weekly: TUESDAY_EVENING, earliestStart: at("2026-11-04T00:00:00Z") });
    expect(times(open)).toEqual(["2026-11-04T00:10", "2026-11-04T00:45", "2026-11-04T01:20"]);
  });

  it("stops at the horizon, counted in the host's calendar days", () => {
    const oneWeek = openStarts({ ...base, weekly: TUESDAY_EVENING, horizonWeeks: 1 });
    const twoWeeks = openStarts({ ...base, weekly: TUESDAY_EVENING, horizonWeeks: 2 });
    expect(new Set(times(oneWeek).map((t) => t.slice(0, 10)))).toEqual(new Set(["2026-11-03", "2026-11-04"]));
    expect(twoWeeks.length).toBe(oneWeek.length * 2);
  });

  it("offers the same times whatever lengths exist: each length gets its own layout", () => {
    const fifteen = times(openStarts({ ...base, weekly: TUESDAY_EVENING, lengthMinutes: 15 }));
    expect(fifteen.slice(0, 3)).toEqual(["2026-11-03T23:00", "2026-11-03T23:20", "2026-11-03T23:40"]);
    const sixty = times(openStarts({ ...base, weekly: TUESDAY_EVENING, lengthMinutes: 60 }));
    expect(sixty).toEqual(["2026-11-03T23:00", "2026-11-04T00:05"]);
  });

  it("offers the hour that happens twice only the first time round", () => {
    // Sunday 1 November 2026 in New York: 1:00 to 2:00 happens twice (05:00Z and 06:00Z).
    const weekly: WeeklyRange[] = [{ weekday: 7, startMinute: 0, endMinute: 180 }];
    const now = at("2026-10-31T14:00:00Z");
    const open = times(openStarts({ ...base, weekly, now, earliestStart: now, breakMinutes: 30, lengthMinutes: 30 }));
    // Laid out an hour apart from midnight: 0:00, 1:00 (first time), then 1:00 again (skipped), then 2:00.
    expect(open).toEqual(["2026-11-01T04:00", "2026-11-01T05:00", "2026-11-01T07:00"]);
  });

  it("5-minute calls: one after another, each a call and a break apart, and only whole calls", () => {
    // Tuesday 18:00 to 18:30 with a 1-minute break: starts every 6 minutes; the last whole call starts at 18:24.
    const weekly: WeeklyRange[] = [{ weekday: 2, startMinute: 18 * 60, endMinute: 18 * 60 + 30 }];
    expect(times(openStarts({ ...base, weekly, lengthMinutes: 5, breakMinutes: 1 }))).toEqual([
      "2026-11-03T23:00",
      "2026-11-03T23:06",
      "2026-11-03T23:12",
      "2026-11-03T23:18",
      "2026-11-03T23:24",
    ]);
    // Hours that end at 18:28: a call from 18:24 would run to 18:29, so it is not offered.
    const shorter: WeeklyRange[] = [{ weekday: 2, startMinute: 18 * 60, endMinute: 18 * 60 + 28 }];
    expect(times(openStarts({ ...base, weekly: shorter, lengthMinutes: 5, breakMinutes: 1 }))).toEqual(["2026-11-03T23:00", "2026-11-03T23:06", "2026-11-03T23:12", "2026-11-03T23:18"]);
  });
  it("a 6-hour call: across midnight, only where the whole call fits, and by real hours when the clocks change", () => {
    // Tuesday 20:00 to midnight and Wednesday midnight to 03:00 are one stretch of 7 hours: one 6-hour call fits, from 20:00.
    const overnight: WeeklyRange[] = [
      { weekday: 2, startMinute: 20 * 60, endMinute: 1440 },
      { weekday: 3, startMinute: 0, endMinute: 180 },
    ];
    expect(times(openStarts({ ...base, weekly: overnight, lengthMinutes: 360 }))).toEqual(["2026-11-04T01:00"]);
    // Hours shorter than the call: nothing.
    expect(openStarts({ ...base, weekly: TUESDAY_EVENING, lengthMinutes: 360 })).toEqual([]);
    // Sundays midnight to 05:00. On 1 November 2026 one hour happens twice, so that night is 6 real hours and
    // the call fits; a week later it is 5 hours and it does not.
    const sundayNight: WeeklyRange[] = [{ weekday: 7, startMinute: 0, endMinute: 300 }];
    const now = at("2026-10-31T14:00:00Z");
    expect(times(openStarts({ ...base, weekly: sundayNight, now, earliestStart: now, horizonWeeks: 2, lengthMinutes: 360 }))).toEqual(["2026-11-01T04:00"]);
  });
  it("gives nothing for a host with no hours", () => {
    expect(openStarts({ ...base, weekly: [] })).toEqual([]);
  });
});

describe("times stay where they are from one day to the next (plans/75, choice H)", () => {
  // 30-minute calls and a 5-minute break, as everywhere above. Midnight in New York is 05:00Z.
  const asked = (weekly: WeeklyRange[], now: Date, more: Partial<Parameters<typeof openStarts>[0]> = {}) => openStarts({ ...base, weekly, now, earliestStart: now, horizonWeeks: 2, ...more });

  it("hours that never stop: a day has the same times just before and just after the host's midnight", () => {
    const before = asked(ALWAYS, at("2026-11-04T04:59:00Z"));
    const after = asked(ALWAYS, at("2026-11-04T05:01:00Z"));
    expect(onDay(before, "2026-11-05").length).toBeGreaterThan(30);
    expect(onDay(after, "2026-11-05")).toEqual(onDay(before, "2026-11-05"));
    // And a week later still: what is asked on the day itself is the same list, from the first time not yet past.
    const onTheDay = asked(ALWAYS, at("2026-11-05T15:00:00Z"));
    expect(onDay(onTheDay, "2026-11-05")).toEqual(onDay(before, "2026-11-05").filter((time) => time >= "2026-11-05T15:00"));
  });

  it("hours from Friday morning to Sunday night: counted from Friday 9:00, before and after each midnight", () => {
    const before = asked(FRIDAY_TO_SUNDAY, at("2026-11-07T04:59:00Z")); // Friday 23:59
    const after = asked(FRIDAY_TO_SUNDAY, at("2026-11-07T05:01:00Z")); // Saturday 0:01
    expect(onDay(after, "2026-11-08")).toEqual(onDay(before, "2026-11-08"));
    // Friday 9:00 plus 67 times 35 minutes is Sunday 0:05.
    expect(onDay(after, "2026-11-08")[0]).toBe("2026-11-08T05:05");
    expect(onDay(asked(FRIDAY_TO_SUNDAY, at("2026-11-08T05:01:00Z")), "2026-11-08").slice(0, 2)).toEqual(["2026-11-08T05:05", "2026-11-08T05:40"]);
  });

  it("a shift from Monday 10 PM to Tuesday 2 AM keeps its times after midnight, and from one week to the next", () => {
    const shift: WeeklyRange[] = [
      { weekday: 1, startMinute: 22 * 60, endMinute: 1440 },
      { weekday: 2, startMinute: 0, endMinute: 120 },
    ];
    const thisWeek = ["2026-11-03T03:00", "2026-11-03T03:35", "2026-11-03T04:10", "2026-11-03T04:45", "2026-11-03T05:20", "2026-11-03T05:55", "2026-11-03T06:30"];
    const nextWeek = thisWeek.map((time) => time.replace("2026-11-03", "2026-11-10"));
    // Asked on Monday morning.
    expect(times(asked(shift, NOW))).toEqual([...thisWeek, ...nextWeek]);
    // Asked on Tuesday at 0:10, in the middle of the shift: the times left are the same ones, not 0:35 and 1:10.
    expect(times(asked(shift, at("2026-11-03T05:10:00Z"))).slice(0, 10)).toEqual([...thisWeek.slice(4), ...nextWeek]);
  });

  it("the week the clocks go forward: a host closed only for the hour that is skipped keeps her times at every midnight", () => {
    // Open always, but for Sundays 2 to 3 AM. On 14 March 2027 that hour does not exist in New York, so that week has
    // no stop in it. The times stay counted from the Sunday before (7 March, 3 AM), not from the fixed moment.
    const weekly: WeeklyRange[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 0, endMinute: 1440 }));
    weekly.push({ weekday: 7, startMinute: 0, endMinute: 120 }, { weekday: 7, startMinute: 180, endMinute: 1440 });
    // Each midnight from Sunday 14 March to Saturday 20 March (summer time, 04:00Z): the day after next, asked a minute before and a minute after.
    for (let date = 15; date <= 20; date++) {
      const midnight = at(`2027-03-${date}T04:00:00Z`).getTime();
      const dayAfterNext = (dates: Date[]) => times(dates.filter((d) => d.getTime() >= midnight + 24 * 3_600_000 && d.getTime() < midnight + 48 * 3_600_000));
      const before = dayAfterNext(asked(weekly, new Date(midnight - 60_000)));
      expect(before.length).toBeGreaterThan(30);
      expect(dayAfterNext(asked(weekly, new Date(midnight + 60_000))), `midnight before ${date} March`).toEqual(before);
    }
    // Wednesday 17 March: counted from Sunday 7 March, 3:00 (08:00Z).
    const wednesday = asked(weekly, at("2027-03-15T04:01:00Z")).filter((d) => d.getTime() >= at("2027-03-17T04:00:00Z").getTime());
    expect((wednesday[0].getTime() - at("2027-03-07T08:00:00Z").getTime()) % (35 * 60_000)).toBe(0);
  });

  it("time off inside a long stretch: Saturday's times are the same before and after the time off ends", () => {
    // Friday noon to 1 PM off. The times start again at 1 PM, and stay counted from there.
    const lunch = { start: at("2026-11-06T17:00:00Z"), end: at("2026-11-06T18:00:00Z") };
    const before = asked(FRIDAY_TO_SUNDAY, at("2026-11-06T15:00:00Z"), { timeOff: [lunch] }); // Friday 10:00
    const after = asked(FRIDAY_TO_SUNDAY, at("2026-11-06T19:00:00Z"), { timeOff: [lunch] }); // Friday 14:00: it is over, and still handed in
    expect(onDay(before, "2026-11-07")[0]).toBe("2026-11-07T05:05");
    expect(onDay(after, "2026-11-07")).toEqual(onDay(before, "2026-11-07"));
    // Forgotten once it is over, Saturday's times would move (counted from Friday 9:00 again).
    expect(onDay(asked(FRIDAY_TO_SUNDAY, at("2026-11-06T19:00:00Z")), "2026-11-07")[0]).toBe("2026-11-07T05:10");
  });

  it("time off long ago in hours that never stop still says where the times are counted from", () => {
    const longAgo = { start: at("2026-06-01T12:00:00Z"), end: at("2026-06-01T13:03:00Z") };
    const open = asked(ALWAYS, NOW, { timeOff: [longAgo] });
    // Every time is a whole number of 35 minutes after 13:03 on 1 June.
    expect(open.length).toBeGreaterThan(100);
    expect(open.every((start) => ((start.getTime() - longAgo.end.getTime()) / 60_000) % 35 === 0)).toBe(true);
  });

  it("hours that start in the morning give exactly the times they gave before, whenever it is asked", () => {
    // 9:00 to 17:00 every day: 9:00, 9:35, … 16:00 (the fourteenth would end after 17:00), 14:00Z to 21:00Z in winter.
    const daily: WeeklyRange[] = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMinute: 9 * 60, endMinute: 17 * 60 }));
    const wanted = (day: string) => Array.from({ length: 13 }, (_, index) => new Date(at(`${day}T14:00:00Z`).getTime() + index * 35 * 60_000).toISOString().slice(0, 16));
    for (const now of [at("2026-11-04T04:59:00Z"), at("2026-11-04T05:01:00Z"), at("2026-11-04T13:00:00Z"), at("2026-11-05T03:00:00Z")]) {
      const open = asked(daily, now);
      for (const day of ["2026-11-05", "2026-11-06", "2026-11-09"]) expect(onDay(open, day)).toEqual(wanted(day));
    }
    // Asked at 11:00 on the day itself: the times left are the same ones.
    expect(onDay(asked(daily, at("2026-11-04T16:00:00Z")), "2026-11-04")).toEqual(wanted("2026-11-04").filter((time) => time >= "2026-11-04T16:00"));
  });

  it("no time is offered whose call or break touches another call", () => {
    const busy = [
      { start: at("2026-11-07T05:20:00Z"), end: at("2026-11-07T05:40:00Z") },
      { start: at("2026-11-07T14:00:00Z"), end: at("2026-11-07T15:05:00Z") },
      { start: at("2026-11-08T04:50:00Z"), end: at("2026-11-08T05:25:00Z") },
    ];
    for (const weekly of [ALWAYS, FRIDAY_TO_SUNDAY]) {
      for (const now of [at("2026-11-07T04:59:00Z"), at("2026-11-07T05:01:00Z")]) {
        const open = asked(weekly, now, { busy });
        expect(open.length).toBeGreaterThan(50);
        for (const start of open) {
          const from = start.getTime();
          const to = from + 35 * 60_000;
          expect(busy.every((b) => to <= b.start.getTime() || from >= b.end.getTime())).toBe(true);
        }
        // The time right after a call and its break is still offered.
        expect(times(open)).toContain("2026-11-07T05:40");
      }
    }
  });
});

describe("fitsHours", () => {
  // Tuesday 18:00 to 21:00 in New York is 23:00 to 02:00 UTC.
  const input = { ...base, weekly: TUESDAY_EVENING };
  it("takes a time inside her hours that is not one of the listed starts", () => {
    expect(isOpenStart(at("2026-11-03T23:20:00Z"), input)).toBe(false);
    expect(fitsHours(at("2026-11-03T23:20:00Z"), input)).toBe(true);
  });
  it("refuses a time outside her hours, too soon, or one whose call would end after them", () => {
    expect(fitsHours(at("2026-11-03T22:45:00Z"), input)).toBe(false);
    expect(fitsHours(at("2026-11-04T01:45:00Z"), input)).toBe(false);
    expect(fitsHours(at("2026-11-03T23:20:00Z"), { ...input, earliestStart: at("2026-11-03T23:30:00Z") })).toBe(false);
  });
  it("refuses a time that touches what she is taken for, its break counted, and her time off", () => {
    const busy = [{ start: at("2026-11-03T23:55:00Z"), end: at("2026-11-04T00:30:00Z") }];
    // 23:20 to 23:50 with a break to 23:55 just fits; 23:25 does not.
    expect(fitsHours(at("2026-11-03T23:20:00Z"), { ...input, busy })).toBe(true);
    expect(fitsHours(at("2026-11-03T23:25:00Z"), { ...input, busy })).toBe(false);
    expect(fitsHours(at("2026-11-03T23:20:00Z"), { ...input, timeOff: [{ start: at("2026-11-03T23:40:00Z"), end: at("2026-11-04T00:00:00Z") }] })).toBe(false);
  });
});

describe("isOpenStart", () => {
  it("accepts only a time the rule itself would offer", () => {
    const input = { ...base, weekly: TUESDAY_EVENING };
    expect(isOpenStart(at("2026-11-03T23:35:00Z"), input)).toBe(true);
    expect(isOpenStart(at("2026-11-03T23:36:00Z"), input)).toBe(false);
    expect(isOpenStart(at("2026-11-03T22:00:00Z"), input)).toBe(false);
  });
});

describe("hours for members only", () => {
  // Tuesdays 18:00 to 19:00 for everyone, 19:00 to 20:00 for members only.
  const weekly = [
    { weekday: 2, startMinute: 18 * 60, endMinute: 19 * 60, membersOnly: false },
    { weekday: 2, startMinute: 19 * 60, endMinute: 20 * 60, membersOnly: true },
  ];
  it("offer no time to someone who is not booking as a member", () => {
    const open = times(openStarts({ ...base, weekly: stretchesFor(weekly, "anyone") }));
    // (Starts are 35 minutes apart: a 30-minute call and the 5-minute break.)
    expect(open).toEqual(["2026-11-03T23:00"]);
  });
  it("are open to a member, joined to the general hours beside them", () => {
    const open = times(openStarts({ ...base, weekly: stretchesFor(weekly, "member") }));
    expect(open).toEqual(["2026-11-03T23:00", "2026-11-03T23:35", "2026-11-04T00:10"]);
  });
  it("a host whose hours are all for members has no times for the public", () => {
    expect(openStarts({ ...base, weekly: stretchesFor([weekly[1]], "anyone") })).toEqual([]);
  });
});

describe("the times a member can book (plans/19): every general time, and the times for members only", () => {
  const starred = (list: Array<{ start: Date; membersOnly: boolean }>) => list.map(({ start, membersOnly }) => `${start.toISOString().slice(0, 16)}${membersOnly ? "*" : ""}`);

  it("member-only hours after the general hours: as before, the joined times, with a star where the public has none", () => {
    // Tuesdays 18:00 to 19:00 for everyone, 19:00 to 20:00 for members only.
    const weekly = [
      { weekday: 2, startMinute: 18 * 60, endMinute: 19 * 60, membersOnly: false },
      { weekday: 2, startMinute: 19 * 60, endMinute: 20 * 60, membersOnly: true },
    ];
    expect(starred(memberStarts({ ...base, weekly }))).toEqual(["2026-11-03T23:00", "2026-11-03T23:35*", "2026-11-04T00:10*"]);
  });

  it("member-only hours right before the general hours: the member gets the public's own times there, not a second set beside them", () => {
    // Tuesdays 17:00 to 18:00 for members only, 18:00 to 21:00 for everyone. The public is offered 18:00, 18:35, …
    const weekly = [
      { weekday: 2, startMinute: 17 * 60, endMinute: 18 * 60, membersOnly: true },
      { weekday: 2, startMinute: 18 * 60, endMinute: 21 * 60, membersOnly: false },
    ];
    const forAnyone = times(openStarts({ ...base, weekly: stretchesFor(weekly, "anyone") }));
    const forMember = memberStarts({ ...base, weekly });
    // 17:00 and 17:35 (which runs to 18:05) need the member-only hour; from 18:00 on, the list is the public's.
    expect(starred(forMember)).toEqual(["2026-11-03T22:00*", "2026-11-03T22:35*", ...forAnyone]);
  });

  it("member-only hours on Friday night, the weekend for everyone: asked on Saturday, every public time is a member's time too", () => {
    const weekly = [
      { weekday: 5, startMinute: 22 * 60, endMinute: 1440, membersOnly: true },
      { weekday: 6, startMinute: 0, endMinute: 1440, membersOnly: false },
      { weekday: 7, startMinute: 0, endMinute: 1440, membersOnly: false },
    ];
    for (const now of [at("2026-11-05T15:00:00Z"), at("2026-11-07T14:00:00Z")]) {
      // Asked on Thursday, and on Saturday at 9:00.
      const input = { ...base, weekly, now, earliestStart: now };
      const forAnyone = times(openStarts({ ...input, weekly: stretchesFor(weekly, "anyone") }));
      const forMember = memberStarts(input);
      // Sunday 9:15 (57 times 35 minutes after Saturday's midnight) is one of them.
      expect(forAnyone).toContain("2026-11-08T14:15");
      expect(starred(forMember).filter((time) => !time.endsWith("*"))).toEqual(forAnyone);
      // The only times for members only are a Friday night's: this Friday's, the last of them running into Saturday; or,
      // asked on Saturday, next Friday's as far as the week ahead reaches (it ends at that midnight).
      const stars = starred(forMember).filter((time) => time.endsWith("*"));
      expect(stars).toEqual(now < at("2026-11-07T00:00:00Z") ? ["2026-11-07T03:00*", "2026-11-07T03:35*", "2026-11-07T04:10*", "2026-11-07T04:45*"] : ["2026-11-14T03:00*", "2026-11-14T03:35*", "2026-11-14T04:10*"]);
    }
  });

  it("a host with no member-only hours: a member's times are the public's", () => {
    const forMember = memberStarts({ ...base, weekly: TUESDAY_EVENING });
    expect(starred(forMember)).toEqual(times(openStarts({ ...base, weekly: TUESDAY_EVENING })));
  });
});

describe("a host's break after a call she booked herself (plans/42)", () => {
  // She is the customer in a call from 18:30 to 19:00. As stored, that takes her time until 19:02.
  const own = { start: at("2026-11-03T23:30:00Z"), end: at("2026-11-04T00:02:00Z"), ownCallEnd: at("2026-11-04T00:00:00Z") };
  // And she hosts a call from 20:00 to 20:15, stored with the 5-minute break it was booked with.
  const hosted = { start: at("2026-11-04T01:00:00Z"), end: at("2026-11-04T01:20:00Z"), ownCallEnd: null };

  it("counts her break after her own call, and leaves a call she hosts as it is stored", () => {
    expect(withOwnBreak([own, hosted], 5)).toEqual([
      { start: own.start, end: at("2026-11-04T00:05:00Z") },
      { start: hosted.start, end: hosted.end },
    ]);
  });

  it("never makes the stored time shorter: a break of 2 minutes, or none, changes nothing", () => {
    expect(withOwnBreak([own], 2)).toEqual([{ start: own.start, end: own.end }]);
    expect(withOwnBreak([own], 0)).toEqual([{ start: own.start, end: own.end }]);
  });

  it("counts from the end of the call, not from the stored end, so the 2 minutes are not added twice", () => {
    expect(withOwnBreak([own], 15)).toEqual([{ start: own.start, end: at("2026-11-04T00:15:00Z") }]);
  });

  it("keeps a request for a call right now from the moment it was sent", () => {
    // Sent at 18:00; the call could run until 18:33; stored until 18:35.
    const waiting = { start: at("2026-11-03T23:00:00Z"), end: at("2026-11-03T23:35:00Z"), ownCallEnd: at("2026-11-03T23:33:00Z") };
    expect(withOwnBreak([waiting], 10)).toEqual([{ start: waiting.start, end: at("2026-11-03T23:43:00Z") }]);
  });

  it("the first time offered after her own call is the end of her break, and the last one before it leaves the new call's break", () => {
    const open = times(openStarts({ ...base, weekly: TUESDAY_EVENING, busy: withOwnBreak([own], 5) }));
    // 30-minute calls with a 5-minute break: 18:00 would run to 18:35 with its break, into her own call at 18:30.
    expect(open).not.toContain("2026-11-03T23:00");
    expect(open).not.toContain("2026-11-04T00:00"); // the minute her own call ends
    expect(open).not.toContain("2026-11-04T00:02"); // the end of the 2 minutes: for others her break still runs
    expect(open.find((time) => time > "2026-11-03T23:30")).toBe("2026-11-04T00:05");
  });
});

describe("a date with its own hours (plans/94)", () => {
  it("has its own hours in place of its weekday's, for the whole day", () => {
    // Tuesday 3 November: 10:00 to 12:00 on that date only, and nothing of the usual evening.
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, dates: [{ day: "2026-11-03", hours: [{ startMinute: 600, endMinute: 720 }] }], now: NOW, days: 14 });
    expect(stretches).toEqual([
      { start: at("2026-11-03T15:00:00Z"), end: at("2026-11-03T17:00:00Z") },
      // The Tuesday after is as usual.
      { start: at("2026-11-10T23:00:00Z"), end: at("2026-11-11T02:00:00Z") },
    ]);
  });

  it("is closed when its list is empty, and the weeks around it are as usual", () => {
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, dates: [{ day: "2026-11-03", hours: [] }], now: NOW, days: 14 });
    expect(stretches).toEqual([{ start: at("2026-11-10T23:00:00Z"), end: at("2026-11-11T02:00:00Z") }]);
  });

  it("can be an extra date, on a weekday she is usually closed", () => {
    // Saturday 7 November, 2 PM to 5 PM.
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, dates: [{ day: "2026-11-07", hours: [{ startMinute: 840, endMinute: 1020 }] }], now: NOW, days: 7 });
    expect(stretches).toEqual([
      { start: at("2026-11-03T23:00:00Z"), end: at("2026-11-04T02:00:00Z") },
      { start: at("2026-11-07T19:00:00Z"), end: at("2026-11-07T22:00:00Z") },
    ]);
  });

  it("runs into the next day's usual hours over midnight as one stretch", () => {
    const weekly: WeeklyRange[] = [{ weekday: 3, startMinute: 0, endMinute: 120 }];
    const stretches = hoursAsStretches({ timeZone: NY, weekly, dates: [{ day: "2026-11-03", hours: [{ startMinute: 22 * 60, endMinute: 1440 }] }], now: NOW, days: 7 });
    expect(stretches).toEqual([{ start: at("2026-11-04T03:00:00Z"), end: at("2026-11-04T07:00:00Z") }]);
  });

  it("is read as clock times on the days the clocks change, as weekly hours are", () => {
    // Sunday 14 March 2027: 2 AM does not exist in New York. 1:00 to 4:00 on the clock is two real hours.
    const spring = hoursAsStretches({ timeZone: NY, weekly: [], dates: [{ day: "2027-03-14", hours: [{ startMinute: 60, endMinute: 240 }] }], now: at("2027-03-12T14:00:00Z"), days: 7 });
    expect(spring).toEqual([{ start: at("2027-03-14T06:00:00Z"), end: at("2027-03-14T08:00:00Z") }]);
    // Sunday 7 November 2027: 1 AM happens twice. 1:00 (the first) to 3:00 on the clock is three real hours.
    const autumn = hoursAsStretches({ timeZone: NY, weekly: [], dates: [{ day: "2027-11-07", hours: [{ startMinute: 60, endMinute: 180 }] }], now: at("2027-11-05T14:00:00Z"), days: 7 });
    expect(autumn).toEqual([{ start: at("2027-11-07T05:00:00Z"), end: at("2027-11-07T08:00:00Z") }]);
  });

  describe("with blocks for members only", () => {
    // Tuesday evenings are for everyone. On Tuesday 3 November the same evening is for members only.
    const weekly = TUESDAY_EVENING.map((stretch) => ({ ...stretch, membersOnly: false }));
    const dates = [{ day: "2026-11-03", hours: [{ startMinute: 18 * 60, endMinute: 21 * 60, membersOnly: true }] }];

    it("is closed for everyone else: it does not fall back to the usual hours of its weekday", () => {
      const forAnyone = ownDaysFor(dates, "anyone");
      // The date is still in the list, with nothing in it.
      expect(forAnyone).toEqual([{ day: "2026-11-03", hours: [] }]);
      const open = openStarts({ ...base, horizonWeeks: 2, weekly: stretchesFor(weekly, "anyone"), dates: forAnyone });
      expect(onDay(open, "2026-11-03")).toEqual([]);
      expect(onDay(open, "2026-11-10").length).toBeGreaterThan(0);
      expect(isOpenStart(at("2026-11-03T23:00:00Z"), { ...base, horizonWeeks: 2, weekly: stretchesFor(weekly, "anyone"), dates: forAnyone })).toBe(false);
    });

    it("is open for a member, and every time on it is one for members only", () => {
      const starts = memberStarts({ ...base, horizonWeeks: 2, weekly, dates });
      const thatDay = starts.filter(({ start }) => start >= at("2026-11-03T05:00:00Z") && start < at("2026-11-04T05:00:00Z"));
      expect(thatDay.length).toBeGreaterThan(0);
      expect(thatDay.every((one) => one.membersOnly)).toBe(true);
      // The Tuesday after is as usual: general times, the ones anyone is offered.
      const weekAfter = starts.filter(({ start }) => start >= at("2026-11-10T05:00:00Z") && start < at("2026-11-11T05:00:00Z"));
      expect(weekAfter.length).toBeGreaterThan(0);
      expect(weekAfter.every((one) => !one.membersOnly)).toBe(true);
    });
  });

  it("for hours that never stop, an old closed date keeps the times where they were when it slips out of the two weeks", () => {
    // Open always, except Monday 5 October 2026. Her times are laid out from the midnight after it.
    const dates = [{ day: "2026-10-05", hours: [] }];
    const ask = (now: Date, given: typeof dates) => onDay(openStarts({ ...base, weekly: ALWAYS, dates: given, now, earliestStart: now, horizonWeeks: 5 }), "2026-11-05");
    const oneWeekAfter = ask(at("2026-10-12T14:00:00Z"), dates); // the closed date is 7 days back
    const fourWeeksAfter = ask(NOW, dates); // and now 28 days back
    expect(oneWeekAfter.length).toBeGreaterThan(0);
    expect(fourWeeksAfter).toEqual(oneWeekAfter);
    // Without that date the times are counted from the fixed day, and stand elsewhere: so the look back is what keeps them.
    expect(ask(NOW, [])).not.toEqual(oneWeekAfter);
  });

  it("dates open all day, one after another, keep their times on the day their first one reaches the edge of the two weeks", () => {
    // No weekly hours. Open all day on every date from 2 to 20 November, in a calendar on world time. Hour-long calls.
    const dates = Array.from({ length: 19 }, (_, i) => ({ day: `2026-11-${String(i + 2).padStart(2, "0")}`, hours: [{ startMinute: 0, endMinute: 1440 }] }));
    const ask = (now: Date) => times(openStarts({ ...base, timeZone: "UTC", weekly: [], dates, lengthMinutes: 60, now, earliestStart: now, horizonWeeks: 1 }).filter((start) => start.toISOString().startsWith("2026-11-18")));
    const onThe15th = ask(at("2026-11-15T12:00:00Z")); // the first date is 13 days back
    const onThe16th = ask(at("2026-11-16T12:00:00Z")); // and now exactly 14: the edge of the two weeks
    const onThe19thBack = ask(at("2026-11-17T12:00:00Z")); // and now out of them
    // Counted from midnight on the 2nd, 65 minutes apart.
    expect(onThe15th[0]).toBe("2026-11-18T00:35");
    expect(onThe16th).toEqual(onThe15th);
    expect(onThe19thBack).toEqual(onThe15th);
  });

  it("for hours that never stop, only her newest date with a stop counts, however many older ones she has", () => {
    // On 5 October she stopped at 10 AM for the rest of the day; 12 October has its own hours, open all day; and there is a much older closed date.
    const dates = [{ day: "2024-03-04", hours: [] }, { day: "2026-10-05", hours: [{ startMinute: 0, endMinute: 600 }] }, { day: "2026-10-12", hours: [{ startMinute: 0, endMinute: 1440 }] }];
    const stretches = hoursAsStretches({ timeZone: NY, weekly: ALWAYS, dates, now: NOW, days: 7 });
    // The hours running today began after her last stop: midnight on 6 October (summer time, UTC-4). The 12th is no stop, and 2024 is not looked at.
    expect(stretches).toEqual([{ start: at("2026-10-06T04:00:00Z"), end: at("2026-11-09T05:00:00Z") }]);
  });

  it("a date open all day does not hide her weekly stop in the week the clocks go forward", () => {
    // Open always, except Sundays 2 to 3 AM. On Sunday 14 March 2027 that hour does not exist in New York, so that
    // week has no stop. Sunday 21 March has its own hours: open all day. Her last real stop is then Sunday 7 March.
    const weekly: WeeklyRange[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMinute: 0, endMinute: 1440 }));
    weekly.push({ weekday: 7, startMinute: 0, endMinute: 120 }, { weekday: 7, startMinute: 180, endMinute: 1440 });
    const dates = [{ day: "2027-03-21", hours: [{ startMinute: 0, endMinute: 1440 }] }];
    const startOn = (now: Date) => hoursAsStretches({ timeZone: NY, weekly, dates, now, days: 3 })[0].start.toISOString();
    // 3 AM on 7 March (winter time, UTC-5), on the 21st and on the days after it alike.
    expect(startOn(at("2027-03-21T16:00:00Z"))).toBe("2027-03-07T08:00:00.000Z");
    expect(startOn(at("2027-03-22T16:00:00Z"))).toBe("2027-03-07T08:00:00.000Z");
    expect(startOn(at("2027-03-25T16:00:00Z"))).toBe("2027-03-07T08:00:00.000Z");
  });

  it("whether a date stops her hours is asked of real time: hours to 2:00 and from 3:00 touch on the day the clocks go forward", () => {
    // Open always. Closed on 2 February 2027. On 14 March her own hours are midnight to 2:00 and 3:00 to midnight: no stop, that hour does not exist.
    const dates = [{ day: "2027-02-02", hours: [] }, { day: "2027-03-14", hours: [{ startMinute: 0, endMinute: 120 }, { startMinute: 180, endMinute: 1440 }] }];
    const stretches = hoursAsStretches({ timeZone: NY, weekly: ALWAYS, dates, now: at("2027-04-05T16:00:00Z"), days: 2 });
    // Her hours began at midnight after 2 February (winter time, UTC-5), not on 14 March.
    expect(stretches[0].start.toISOString()).toBe("2027-02-03T05:00:00.000Z");
  });

  it("a long run of dates open all day is followed back to its beginning", () => {
    // No weekly hours. Open all day on each of the 120 days up to today. Her hours began on the first of them.
    const first = Temporal.PlainDate.from("2026-11-02").subtract({ days: 119 });
    const dates = Array.from({ length: 120 }, (_, i) => ({ day: first.add({ days: i }).toString(), hours: [{ startMinute: 0, endMinute: 1440 }] }));
    const stretches = hoursAsStretches({ timeZone: "UTC", weekly: [], dates, now: NOW, days: 1 });
    expect(stretches).toEqual([{ start: at(`${first.toString()}T00:00:00Z`), end: at("2026-11-03T00:00:00Z") }]);
  });

  it("an old date does not make the look longer for hours that do stop", () => {
    const stretches = hoursAsStretches({ timeZone: NY, weekly: TUESDAY_EVENING, dates: [{ day: "2025-01-06", hours: [] }], now: NOW, days: 7 });
    expect(stretches).toEqual([{ start: at("2026-11-03T23:00:00Z"), end: at("2026-11-04T02:00:00Z") }]);
  });
});

describe("the stored list of a date's hours", () => {
  it("is read with care: what is not a block is left out, and a damaged row opens nothing", () => {
    expect(dayBlocks([{ startMinute: 600, endMinute: 720, membersOnly: true }, { startMinute: 60, endMinute: 120 }])).toEqual([
      { startMinute: 60, endMinute: 120, membersOnly: false },
      { startMinute: 600, endMinute: 720, membersOnly: true },
    ]);
    expect(dayBlocks([{ startMinute: 0, endMinute: 0 }, { startMinute: 700, endMinute: 600 }, { startMinute: -5, endMinute: 60 }, { startMinute: 0, endMinute: 1500 }, { startMinute: 1.5, endMinute: 60 }, null, "x"])).toEqual([]);
    expect(dayBlocks(null)).toEqual([]);
    expect(dayBlocks({ startMinute: 0, endMinute: 60 })).toEqual([]);
    expect(dayBlocks([{ startMinute: 0, endMinute: 1440 }])).toEqual([{ startMinute: 0, endMinute: 1440, membersOnly: false }]);
  });

  it("counts as hours only with a real block, on a date from today on in her time zone", () => {
    // 2 November, 9 AM in New York; in Auckland it is already the 3rd.
    expect(todayIn(NY, NOW)).toBe("2026-11-02");
    expect(todayIn("Pacific/Auckland", NOW)).toBe("2026-11-03");
    const block = [{ startMinute: 600, endMinute: 720 }];
    expect(hasBlockFrom([{ day: "2026-11-02", hours: block }], "2026-11-02")).toBe(true);
    expect(hasBlockFrom([{ day: "2026-11-01", hours: block }], "2026-11-02")).toBe(false);
    expect(hasBlockFrom([{ day: "2026-11-07", hours: [] }], "2026-11-02")).toBe(false);
    expect(hasBlockFrom([], "2026-11-02")).toBe(false);
  });
});
