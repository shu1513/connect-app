import { describe, expect, it } from "vitest";
import { firstOpenDay, firstOpenDayIn, monthAfter, monthBefore, monthOf, openDays, opensEarlier, opensLater, showMonth, weeksOf, whatToShow } from "./month";

const LA = "America/Los_Angeles";
const NY = "America/New_York";

describe("the day a time falls on", () => {
  it("is Monday in Los Angeles and Tuesday in New York for a time late on Monday", () => {
    // Monday 7 December 2026, 11 PM in Los Angeles; 2 AM on Tuesday in New York.
    const late = "2026-12-08T07:00:00.000Z";
    expect(openDays([late], LA)).toEqual([{ day: "2026-12-07", starts: [late] }]);
    expect(openDays([late], NY)).toEqual([{ day: "2026-12-08", starts: [late] }]);
  });
  it("groups the times of a day, the earliest day and time first", () => {
    const open = openDays(["2026-12-11T23:35:00.000Z", "2026-12-12T20:00:00.000Z", "2026-12-11T23:00:00.000Z"], LA);
    expect(open).toEqual([
      { day: "2026-12-11", starts: ["2026-12-11T23:00:00.000Z", "2026-12-11T23:35:00.000Z"] },
      { day: "2026-12-12", starts: ["2026-12-12T20:00:00.000Z"] },
    ]);
  });
  it("is no day at all without times", () => {
    expect(openDays([], LA)).toEqual([]);
    expect(firstOpenDay([])).toBeNull();
    expect(whatToShow([], null)).toBeNull();
  });
});

describe("the first open day", () => {
  it("is the earliest, and the calendar opens on its month with it chosen", () => {
    const open = openDays(["2026-12-20T20:00:00.000Z", "2026-12-11T23:00:00.000Z", "2027-01-04T20:00:00.000Z"], LA);
    expect(firstOpenDay(open)).toBe("2026-12-11");
    expect(whatToShow(open, null)).toEqual({ month: "2026-12", day: "2026-12-11" });
  });
  it("is in the next month when this month has no open day left", () => {
    const open = openDays(["2027-01-04T20:00:00.000Z"], LA);
    expect(whatToShow(open, null)).toEqual({ month: "2027-01", day: "2027-01-04" });
  });
});

describe("months", () => {
  it("follow each other over the end of a year", () => {
    expect(monthOf("2026-12-11")).toBe("2026-12");
    expect(monthAfter("2026-12")).toBe("2027-01");
    expect(monthBefore("2027-01")).toBe("2026-12");
    expect(monthAfter("2026-01")).toBe("2026-02");
    expect(monthBefore("2026-03")).toBe("2026-02");
  });
});

describe("the weeks of a month", () => {
  // 1 December 2026 is a Tuesday and the month has 31 days.
  it("start on Sunday", () => {
    const weeks = weeksOf("2026-12", 0);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(weeks[4]).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null]);
  });
  it("start on Monday", () => {
    const weeks = weeksOf("2026-12", 1);
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks[4]).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", null, null, null]);
  });
  it("start on Saturday", () => {
    const weeks = weeksOf("2026-12", 6);
    expect(weeks[0]).toEqual([null, null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(weeks[1][0]).toBe("2026-12-05");
  });
  it("hold every day of the month once, in weeks of seven", () => {
    for (const [month, days] of [["2026-02", 28], ["2028-02", 29], ["2026-11", 30], ["2027-01", 31]] as const) {
      for (const weekStartsOn of [0, 1, 6]) {
        const weeks = weeksOf(month, weekStartsOn);
        expect(weeks.every((week) => week.length === 7)).toBe(true);
        expect(weeks.flat().filter(Boolean)).toHaveLength(days);
        // No week is all empty.
        expect(weeks.every((week) => week.some(Boolean))).toBe(true);
      }
    }
  });
  it("need four weeks only for a February that starts with the week", () => {
    expect(weeksOf("2026-02", 0)).toHaveLength(4); // 1 February 2026 is a Sunday
  });
});

describe("the arrows", () => {
  // A host who opens her times eight weeks ahead: from 30 November 2026 that reaches into January.
  const eightWeeks = openDays(["2026-11-30T20:00:00.000Z", "2026-12-15T20:00:00.000Z", "2027-01-22T20:00:00.000Z"], LA);

  it("reach a third month with eight weeks of times", () => {
    expect(whatToShow(eightWeeks, null)).toEqual({ month: "2026-11", day: "2026-11-30" });
    expect(opensLater(eightWeeks, "2026-11")).toBe(true);
    expect(opensLater(eightWeeks, "2026-12")).toBe(true);
    expect(showMonth(eightWeeks, "2027-01")).toEqual({ month: "2027-01", day: "2027-01-22" });
  });
  it("are off at both ends: no 'previous' on the first month, no 'next' on the last", () => {
    expect(opensEarlier(eightWeeks, "2026-11")).toBe(false);
    expect(opensEarlier(eightWeeks, "2026-12")).toBe(true);
    expect(opensLater(eightWeeks, "2027-01")).toBe(false);
  });
  it("choose the month's first open day", () => {
    const open = openDays(["2026-12-11T20:00:00.000Z", "2027-01-08T20:00:00.000Z", "2027-01-05T20:00:00.000Z"], LA);
    expect(showMonth(open, "2027-01")).toEqual({ month: "2027-01", day: "2027-01-05" });
    expect(firstOpenDayIn(open, "2026-12")).toBe("2026-12-11");
  });
  it("lead through a month with no open day between two that have some", () => {
    const open = openDays(["2026-12-11T20:00:00.000Z", "2027-02-02T20:00:00.000Z"], LA);
    expect(opensLater(open, "2026-12")).toBe(true);
    const january = showMonth(open, "2027-01");
    expect(january).toEqual({ month: "2027-01", day: null });
    // January stays in view, with both arrows on.
    expect(whatToShow(open, january)).toEqual({ month: "2027-01", day: null });
    expect(opensEarlier(open, "2027-01")).toBe(true);
    expect(opensLater(open, "2027-01")).toBe(true);
    expect(showMonth(open, "2027-02")).toEqual({ month: "2027-02", day: "2027-02-02" });
  });
});

describe("the chosen day when the times change", () => {
  const before = openDays(["2026-12-11T20:00:00.000Z", "2026-12-18T20:00:00.000Z", "2027-01-08T20:00:00.000Z"], LA);
  const chosen = { month: "2027-01", day: "2027-01-08" };

  it("stays while it still has times, in its month", () => {
    expect(whatToShow(before, chosen)).toEqual(chosen);
    const fewer = openDays(["2026-12-18T20:00:00.000Z", "2027-01-08T21:00:00.000Z"], LA);
    expect(whatToShow(fewer, chosen)).toEqual(chosen);
  });
  it("gives way to the first open day when it has none", () => {
    const gone = openDays(["2026-12-18T20:00:00.000Z", "2027-01-09T20:00:00.000Z"], LA);
    expect(whatToShow(gone, chosen)).toEqual({ month: "2026-12", day: "2026-12-18" });
  });
  it("leaves an empty month that is no longer between two open ones", () => {
    const empty = { month: "2027-01", day: null };
    const onlyDecember = openDays(["2026-12-18T20:00:00.000Z"], LA);
    expect(whatToShow(onlyDecember, empty)).toEqual({ month: "2026-12", day: "2026-12-18" });
    // A time opened in the empty month: its first open day is chosen.
    const filled = openDays(["2026-12-18T20:00:00.000Z", "2027-01-20T20:00:00.000Z", "2027-02-02T20:00:00.000Z"], LA);
    expect(whatToShow(filled, empty)).toEqual({ month: "2027-01", day: "2027-01-20" });
  });
});
