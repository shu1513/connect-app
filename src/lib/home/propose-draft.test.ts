import { describe, expect, it } from "vitest";
import { canMarkDay, cutToLimits, fieldsOf, markLimits, tappedMark, withMarked } from "./propose-draft";

const ZONE = "America/New_York";
// Earliest start 16 December 2026, 9:07 in the morning in New York; the last moment 30 December, 6:00 in the evening.
const limits = markLimits("2026-12-16T14:07:00.000Z", "2026-12-30T23:00:00.000Z", ZONE, 30);

describe("the times a person marks for 'Propose another time'", () => {
  it("reads the limits on the calendar's own clock, the earliest start rounded up to the grid", () => {
    expect(limits).toEqual({ earliest: { day: "2026-12-16", minute: 9 * 60 + 15 }, latestDay: "2026-12-30", latestMinute: 18 * 60, minutes: 30 });
    expect(canMarkDay("2026-12-15", limits)).toBe(false);
    expect(canMarkDay("2026-12-16", limits)).toBe(true);
    expect(canMarkDay("2026-12-31", limits)).toBe(false);
  });

  it("a tap marks an hour from the quarter of an hour at or before it, or as long as the call if that is longer", () => {
    expect(tappedMark("2026-12-18", 18 * 60 + 40, 30)).toEqual({ day: "2026-12-18", from: 18 * 60 + 30, to: 19 * 60 + 30 });
    expect(tappedMark("2026-12-18", 18 * 60 + 40, 90)).toEqual({ day: "2026-12-18", from: 18 * 60 + 30, to: 20 * 60 });
    expect(tappedMark("2026-12-18", 23 * 60 + 10, 90)).toEqual({ day: "2026-12-18", from: 23 * 60, to: 1440 });
  });

  it("cuts a marked time to what can be chosen, and drops what is then too short", () => {
    expect(cutToLimits({ day: "2026-12-16", from: 9 * 60, to: 10 * 60 }, limits)).toEqual({ day: "2026-12-16", from: 9 * 60 + 15, to: 10 * 60 });
    expect(cutToLimits({ day: "2026-12-16", from: 9 * 60, to: 9 * 60 + 30 }, limits)).toBeNull();
    expect(cutToLimits({ day: "2026-12-30", from: 17 * 60, to: 19 * 60 }, limits)).toEqual({ day: "2026-12-30", from: 17 * 60, to: 18 * 60 });
    expect(cutToLimits({ day: "2026-12-31", from: 10 * 60, to: 12 * 60 }, limits)).toBeNull();
    expect(cutToLimits({ day: "2026-12-18", from: NaN, to: 600 }, limits)).toBeNull();
    // A typed start off the quarter of an hour moves to the next one; what is then too short is not offered.
    expect(cutToLimits({ day: "2026-12-18", from: 10 * 60 + 5, to: 11 * 60 }, limits)).toEqual({ day: "2026-12-18", from: 10 * 60 + 15, to: 11 * 60 });
    expect(cutToLimits({ day: "2026-12-18", from: 10 * 60 + 5, to: 10 * 60 + 35 }, { ...limits, minutes: 30 })).toBeNull();
  });

  it("joins times of one day that touch, and keeps them in order", () => {
    const one = withMarked([], { day: "2026-12-18", from: 18 * 60, to: 19 * 60 });
    const two = withMarked(one, { day: "2026-12-18", from: 19 * 60, to: 20 * 60 });
    expect(two).toEqual([{ day: "2026-12-18", from: 18 * 60, to: 20 * 60 }]);
    const three = withMarked(two, { day: "2026-12-17", from: 9 * 60, to: 10 * 60 });
    expect(three.map((part) => part.day)).toEqual(["2026-12-17", "2026-12-18"]);
    expect(withMarked(three, { day: "2026-12-18", from: 21 * 60, to: 22 * 60 })).toHaveLength(3);
  });

  it("sends each time as it would be typed; an end at midnight is the next day's first minute", () => {
    expect(fieldsOf({ day: "2026-12-18", from: 18 * 60, to: 20 * 60 })).toEqual({ start: "2026-12-18T18:00", end: "2026-12-18T20:00" });
    expect(fieldsOf({ day: "2026-12-18", from: 23 * 60, to: 1440 })).toEqual({ start: "2026-12-18T23:00", end: "2026-12-19T00:00" });
  });
});
