import { describe, expect, it } from "vitest";
import { markOf } from "./wait-hours";
import { segmentsOf } from "./calendar";
import { bookableDays, dayToShowFor, earliestStart, spotKey, spotWords, standsIn, stillTaken, waitSpots } from "./wait-spots";

// The founder's example (22 December 2026): Ana and Ben marked Tuesday 2 to 4 PM, Cy Tuesday 2 to 5 PM, Dee Monday
// 1 to 3 PM. Tuesday, December 22, 2026 is "today"; Maya's calendar is on the clock of Los Angeles.
const LA = "America/Los_Angeles";
const TODAY = "2026-12-22";
const waiting = { [markOf(2, 14)]: 3, [markOf(2, 15)]: 3, [markOf(2, 16)]: 1, [markOf(1, 13)]: 1, [markOf(1, 14)]: 1 };
const block = (startMinute: number, endMinute: number) => ({ startMinute, endMinute });
type Blocks = Record<string, Array<{ startMinute: number; endMinute: number }>>;
/** 10 in the morning in Los Angeles on a day. */
const morning = (day: string) => new Date(`${day}T18:00:00Z`);

function spots(over: { now?: Date; weeks?: number; notice?: number; blocks?: Blocks; taken?: Array<{ day: string; from: number; to: number }>; off?: Array<{ day: string; from: number; to: number }>; waiting?: Record<number, number> | Record<string, number> } = {}) {
  const now = over.now ?? morning(TODAY);
  const today = now.toISOString().slice(0, 10);
  const found = waitSpots({
    waiting: over.waiting ?? waiting,
    days: bookableDays(today, over.weeks ?? 2),
    earliest: earliestStart(now, over.notice ?? 10, LA),
    blocksOn: (day) => over.blocks?.[day] ?? [],
    taken: over.taken ?? [],
    off: over.off ?? [],
  });
  return { filled: [...found.filled].sort(), first: found.first };
}

describe("the people who wait, on her hours calendar (plans/162)", () => {
  it("the founder's example: Tuesday 2 to 4 PM stands out, on every Tuesday people can book", () => {
    expect(spots()).toEqual({
      filled: ["2026-12-22:14", "2026-12-22:15", "2026-12-29:14", "2026-12-29:15"],
      first: { day: "2026-12-22", hour: 14 },
    });
  });

  it("an hour with fewer people is never filled while a fuller one can be opened", () => {
    const { filled } = spots();
    expect(filled.some((key) => key.endsWith(":16") || key.endsWith(":13"))).toBe(false);
  });

  it("on Wednesday, this week's Tuesday has passed: next Tuesday wins, not Thursday with one person", () => {
    const found = spots({ now: morning("2026-12-23"), waiting: { [markOf(2, 14)]: 3, [markOf(4, 14)]: 1 } });
    expect(found).toEqual({ filled: ["2026-12-29:14", "2027-01-05:14"], first: { day: "2026-12-29", hour: 14 } });
  });

  it("only dates as far ahead as she lets herself be booked", () => {
    expect(spots({ weeks: 4 }).filled).toHaveLength(8);
    expect(bookableDays(TODAY, 2)).toHaveLength(14);
    expect(bookableDays(TODAY, 2)[13]).toBe("2027-01-04");
  });

  it("the whole hour must be free of her hours: open from 2:30 is no, open until 2:00 exactly is yes", () => {
    expect(spots({ blocks: { [TODAY]: [block(870, 1020)] } }).filled).toEqual(["2026-12-29:14", "2026-12-29:15"]);
    expect(spots({ blocks: { [TODAY]: [block(540, 840)] } }).first).toEqual({ day: TODAY, hour: 14 });
  });

  it("a date she closed has no hours, so its number can be filled", () => {
    expect(spots({ blocks: { [TODAY]: [] } }).first).toEqual({ day: TODAY, hour: 14 });
  });

  it("time off from 2:50 to 3:10 takes both hours", () => {
    expect(spots({ off: [{ day: TODAY, from: 890, to: 910 }] }).filled).toEqual(["2026-12-29:14", "2026-12-29:15"]);
  });

  it("taken until 2:05, her break included: 2 to 3 PM is not one to open, 3 to 4 PM is", () => {
    expect(spots({ taken: [{ day: TODAY, from: 780, to: 845 }] }).filled).toEqual(["2026-12-22:15", "2026-12-29:14", "2026-12-29:15"]);
    // Taken until 2:00 exactly: the two only meet.
    expect(spots({ taken: [{ day: TODAY, from: 780, to: 840 }] }).first).toEqual({ day: TODAY, hour: 14 });
  });

  it("a date with six separate hours has no room for a seventh", () => {
    const six = [0, 100, 200, 300, 400, 500].map((start) => block(start, start + 30));
    expect(spots({ blocks: { [TODAY]: six } }).filled).toEqual(["2026-12-29:14", "2026-12-29:15"]);
  });

  it("an hour of today that has begun, or that starts sooner than her notice allows, is not filled", () => {
    // 2:01 PM in Los Angeles, notice 10 minutes: 2 to 3 PM has begun; 3 to 4 PM can still be asked for.
    const at = new Date("2026-12-22T22:01:00Z");
    expect(spots({ now: at }).filled).toEqual(["2026-12-22:15", "2026-12-29:14", "2026-12-29:15"]);
    // Notice of a day: nothing today, and tomorrow only from 2:01 PM.
    expect(spots({ now: at, notice: 1440 }).filled).toEqual(["2026-12-29:14", "2026-12-29:15"]);
    expect(earliestStart(at, 1440, LA)).toEqual({ day: "2026-12-23", minute: 841 });
    // Half a minute past is rounded up to the next whole minute.
    expect(earliestStart(new Date("2026-12-22T22:01:30Z"), 10, LA)).toEqual({ day: TODAY, minute: 852 });
  });

  it("one person waiting: his hours are the highest", () => {
    expect(spots({ waiting: { [markOf(5, 9)]: 1 } })).toEqual({ filled: ["2026-12-25:9", "2027-01-01:9"], first: { day: "2026-12-25", hour: 9 } });
  });

  it("nothing she could open: nothing is filled and she lands as always", () => {
    const all = Object.fromEntries(bookableDays(TODAY, 2).map((day) => [day, [block(0, 1440)]]));
    expect(spots({ blocks: all })).toEqual({ filled: [], first: null });
    expect(spots({ waiting: {} })).toEqual({ filled: [], first: null });
  });

  it("the marks may come as words, as the apps are sent them", () => {
    expect(spots({ waiting: { "38": 2 } }).first).toEqual({ day: TODAY, hour: 14 });
  });

  it("what stands in an hour: taken first, then time off, then her open hours", () => {
    const on = { blocks: [block(840, 900)], taken: [{ from: 850, to: 860 }], off: [{ from: 840, to: 900 }] };
    expect(standsIn(14, on)).toBe("taken");
    expect(standsIn(14, { ...on, taken: [] })).toBe("off");
    expect(standsIn(14, { ...on, taken: [], off: [] })).toBe("open");
    expect(standsIn(15, on)).toBe(null);
  });

  it("where the calendar opens: the date's week, or the day before it on three columns, never before today", () => {
    expect(dayToShowFor("2026-12-29", 7, TODAY)).toBe("2026-12-29");
    expect(dayToShowFor("2026-12-29", 3, TODAY)).toBe("2026-12-28");
    expect(dayToShowFor(TODAY, 3, TODAY)).toBe(TODAY);
  });

  it("what an hour says aloud", () => {
    expect(spotWords("2026-12-29", 14, 3, "add")).toBe("Tuesday, December 29, 2 PM to 3 PM. 3 people waiting. Add hours.");
    expect(spotWords("2026-12-29", 23, 1, "open")).toBe("Tuesday, December 29, 11 PM to 12 AM. 1 person waiting. Open.");
    expect(spotWords("2026-12-29", 14, 2, "taken")).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting. Busy.");
    expect(spotWords("2026-12-29", 14, 2, "off")).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting. Time off.");
    expect(spotWords("2026-12-29", 14, 2, null)).toBe("Tuesday, December 29, 2 PM to 3 PM. 2 people waiting.");
    expect(spotKey("2026-12-29", 14)).toBe("2026-12-29:14");
  });

  it("what she is still taken for: nothing that is over, and an end with seconds is the next whole minute", () => {
    const zone = "America/Los_Angeles";
    // A call now, accepted at 11:25:30 PM on Monday, December 28: 30 minutes and a 5-minute break, so until 12:00:30 AM.
    const call = { startsAt: new Date("2026-12-29T07:25:30Z"), endsAt: new Date("2026-12-29T08:00:30Z") };
    const during = Date.parse("2026-12-29T07:30:00Z");
    expect(stillTaken([call], during)[0].endsAt.toISOString()).toBe("2026-12-29T08:01:00.000Z");
    // Laid on the days, the half minute past midnight is in the way of Tuesday's first hour.
    const parts = segmentsOf(stillTaken([call], during), ["2026-12-28", "2026-12-29"], zone).map((part) => `${part.day} ${part.from}-${part.to}`);
    expect(parts).toContain("2026-12-29 0-1");
    // An end on the minute stays where it is: nothing reaches into Tuesday.
    const even = { startsAt: call.startsAt, endsAt: new Date("2026-12-29T08:00:00Z") };
    expect(stillTaken([even], during)[0].endsAt.toISOString()).toBe("2026-12-29T08:00:00.000Z");
    expect(segmentsOf(stillTaken([even], during), ["2026-12-28", "2026-12-29"], zone).some((part) => part.day === "2026-12-29")).toBe(false);
    // Once it is over it is gone, also from a page that was opened before.
    expect(stillTaken([call], Date.parse("2026-12-29T08:00:30Z"))).toEqual([]);
    expect(stillTaken([call], Date.parse("2026-12-29T08:00:29Z"))).toHaveLength(1);
  });

  it("the days she can be booked on move on at her calendar's midnight", () => {
    // Two weeks ahead, read at 11:59 PM and at midnight in Los Angeles: the window gains January 5 and loses December 22.
    const zone = "America/Los_Angeles";
    const before = bookableDays(earliestStart(Date.parse("2026-12-23T07:59:00Z"), 0, zone).day, 2);
    const after = bookableDays(earliestStart(Date.parse("2026-12-23T08:00:00Z"), 0, zone).day, 2);
    expect([before[0], before[before.length - 1]]).toEqual(["2026-12-22", "2027-01-04"]);
    expect([after[0], after[after.length - 1]]).toEqual(["2026-12-23", "2027-01-05"]);
  });
});
