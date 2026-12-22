import { describe, expect, it } from "vitest";
import { daysBetween, gapsOf, limitDays, RHYTHM, rhythmOf } from "./rhythm";

/** The days of calls that lie these gaps apart, the first on 1 January 2026. */
function daysWithGaps(gaps: number[]): string[] {
  const days = ["2026-01-01"];
  for (const gap of gaps) days.push(new Date(Date.parse(`${days[days.length - 1]}T00:00:00Z`) + gap * 86_400_000).toISOString().slice(0, 10));
  return days;
}
const dayAfter = (day: string, more: number) => new Date(Date.parse(`${day}T00:00:00Z`) + more * 86_400_000).toISOString().slice(0, 10);

describe("the gaps between someone's calls (plans/158, the rhythm rule)", () => {
  it("counts calendar days, across the end of a month, a year and a leap day", () => {
    expect(daysBetween("2026-12-01", "2026-12-08")).toBe(7);
    expect(daysBetween("2026-12-28", "2027-01-04")).toBe(7);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });
  it("takes the days in any order, and leaves out gaps of no day or one day: such calls are one call day", () => {
    expect(gapsOf(["2026-03-15", "2026-03-01", "2026-03-08"])).toEqual([7, 7]);
    expect(gapsOf(["2026-03-01", "2026-03-01", "2026-03-02", "2026-03-03", "2026-03-10"])).toEqual([7]);
    expect(gapsOf(["2026-03-01", "2026-03-03"])).toEqual([2]);
    expect(gapsOf(["2026-03-01"])).toEqual([]);
    expect(gapsOf([])).toEqual([]);
  });
});

describe("after how many days someone is overdue", () => {
  it("with too little to go on: 45 days, the founder's number", () => {
    expect(limitDays([])).toBe(45);
    expect(limitDays([7])).toBe(45);
    expect(limitDays([14, 20])).toBe(45);
  });
  it("with too little to go on and a long gap already shown: one and a half times that gap", () => {
    expect(limitDays([60])).toBe(90);
    expect(limitDays([10, 40])).toBe(60);
    // Never more than 180 days.
    expect(limitDays([200])).toBe(180);
  });
  it("the plan's examples, each with real gaps", () => {
    expect(limitDays([7, 7, 7])).toBe(21);
    expect(limitDays([7, 7, 7, 7, 7, 7, 7])).toBe(21);
    expect(limitDays([14, 14, 14])).toBe(28);
    expect(limitDays([30, 28, 35, 31])).toBe(61);
    expect(limitDays([5, 40, 10, 60])).toBe(90);
    // Weekly a year ago, monthly for the last four calls: only the last five gaps are looked at.
    expect(limitDays([7, 7, 7, 7, 7, 7, 30, 30, 30])).toBe(60);
    expect(limitDays([120, 120, 120])).toBe(180);
    // The known weak spot: one long break keeps a regular off the row until it drops out of his last five gaps.
    expect(limitDays([14, 14, 90, 14, 14])).toBe(135);
    expect(limitDays([14, 90, 14, 14, 14, 14, 14])).toBe(28);
  });
  it("is a whole number of days, rounded up, and never under 21 with a rhythm", () => {
    expect(limitDays([3, 3, 3])).toBe(21);
    expect(limitDays([11, 11, 11])).toBe(22);
    // A middle gap of 15.5 days, twice: 31.
    expect(limitDays([15, 15, 16, 16])).toBe(31);
    // One and a half times 15 is 22.5: rounded up.
    expect(limitDays([9, 9, 9, 15])).toBe(23);
  });
  it("four call days are three gaps: from there his own rhythm is used", () => {
    expect(RHYTHM.callDaysForRhythm).toBe(4);
    expect(limitDays([7, 7])).toBe(45);
    expect(limitDays([7, 7, 7])).toBe(21);
  });
});

describe("where someone stands on a day", () => {
  it("someone with one call is first overdue on day 46", () => {
    const days = ["2026-01-01"];
    expect(rhythmOf(days, dayAfter("2026-01-01", 45))).toEqual({ lastDay: "2026-01-01", since: 45, limit: 45, overdue: false });
    expect(rhythmOf(days, dayAfter("2026-01-01", 46))).toEqual({ lastDay: "2026-01-01", since: 46, limit: 45, overdue: true });
  });
  it("a weekly caller is overdue from day 22 after his last call; calls on days running count once", () => {
    const days = [...daysWithGaps([7, 7, 7]), "2026-01-22"];
    const last = "2026-01-22";
    expect(rhythmOf(days, dayAfter(last, 21))?.overdue).toBe(false);
    expect(rhythmOf(days, dayAfter(last, 22))).toEqual({ lastDay: last, since: 22, limit: 21, overdue: true });
  });
  it("takes the days in any order, and says nothing about someone with no call", () => {
    expect(rhythmOf(["2026-03-15", "2026-03-01", "2026-03-08"], "2026-05-01")?.lastDay).toBe("2026-03-15");
    expect(rhythmOf([], "2026-05-01")).toBeNull();
  });
});
