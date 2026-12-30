import { describe, expect, it } from "vitest";
import { minutesInMonth, monthDates, monthSpan } from "./month-room";

/**
 * Maya is open every Friday from 3:00 PM to 5:00 PM (plans/191-members-when-dates-are-taken-off.md). Sam's next
 * month starts on January 10, 2027 at noon in Los Angeles and ends on February 10 at noon.
 */
const friday = { weekday: 5, startMinute: 15 * 60, endMinute: 17 * 60 };
const LA = "America/Los_Angeles";
const sams = monthSpan(new Date("2027-01-10T20:00:00Z"), LA);

describe("a member's month on her calendar", () => {
  it("starts and ends at its own minute, on her clock", () => {
    expect(sams).toEqual({ first: "2027-01-10", firstMinute: 12 * 60, end: "2027-02-10", endMinute: 12 * 60 });
  });

  it("is her day, not the day in world time", () => {
    // 3:00 AM on January 11 in world time is 7:00 PM on January 10 in Los Angeles.
    expect(monthSpan(new Date("2027-01-11T03:00:00Z"), LA)).toMatchObject({ first: "2027-01-10", firstMinute: 19 * 60, end: "2027-02-10" });
  });

  it("is named from the day it starts to the day before it ends", () => {
    expect(monthDates(new Date("2027-01-10T20:00:00Z"), LA)).toEqual({ first: "2027-01-10", last: "2027-02-09" });
    // January 31 to February 28.
    expect(monthDates(new Date("2027-01-31T20:00:00Z"), LA)).toEqual({ first: "2027-01-31", last: "2027-02-27" });
  });
});

describe("the hours that really stand on her calendar in that month", () => {
  it("counts her usual week on every date that has no hours of its own", () => {
    // January 15, 22, 29 and February 5: four Fridays, 8 hours.
    expect(minutesInMonth([friday], [], sams)).toBe(8 * 60);
  });

  it("counts nothing for a date she took off", () => {
    expect(minutesInMonth([friday], [{ day: "2027-01-15", hours: [] }], sams)).toBe(6 * 60);
  });

  it("counts a date's own hours in place of the usual week, and hours added on another date", () => {
    const own = [
      { day: "2027-01-15", hours: [] },
      // A Wednesday she opened for two hours, and a Friday she made one hour longer.
      { day: "2027-01-20", hours: [{ startMinute: 600, endMinute: 720 }] },
      { day: "2027-01-22", hours: [{ startMinute: 15 * 60, endMinute: 18 * 60 }] },
    ];
    expect(minutesInMonth([friday], own, sams)).toBe(6 * 60 + 120 + 60);
  });

  it("leaves a date outside the month alone", () => {
    expect(minutesInMonth([friday], [{ day: "2027-07-16", hours: [] }], sams)).toBe(8 * 60);
  });

  it("does not count two stretches over each other twice", () => {
    const own = [{ day: "2027-01-15", hours: [{ startMinute: 600, endMinute: 720 }, { startMinute: 660, endMinute: 780 }] }];
    expect(minutesInMonth([], own, sams)).toBe(180);
    expect(minutesInMonth([friday, { weekday: 5, startMinute: 16 * 60, endMinute: 18 * 60 }], [], sams)).toBe(4 * 180);
  });

  it("counts nothing of the first day that had passed when the month started", () => {
    // A month that starts on Friday, January 15 at 6:00 PM: that Friday's 3:00 to 5:00 PM is over.
    const late = monthSpan(new Date("2027-01-16T02:00:00Z"), LA);
    expect(late).toMatchObject({ first: "2027-01-15", firstMinute: 18 * 60, end: "2027-02-15" });
    expect(minutesInMonth([friday], [], late)).toBe(8 * 60);
    // With every later Friday taken off, nothing is left, though January 15 has hours on paper.
    const off = ["2027-01-22", "2027-01-29", "2027-02-05", "2027-02-12"].map((day) => ({ day, hours: [] }));
    expect(minutesInMonth([friday], off, late)).toBe(0);
    // And a month that starts in the middle of them counts the rest: 4:00 PM leaves one hour of that Friday.
    expect(minutesInMonth([friday], off, monthSpan(new Date("2027-01-16T00:00:00Z"), LA))).toBe(60);
  });

  it("counts the last day up to the minute the month ends", () => {
    // A month from Friday, January 15 at 4:00 PM to Monday, February 15 at 4:00 PM, with Monday hours from 3:00 to 5:00 PM.
    const monday = { weekday: 1, startMinute: 15 * 60, endMinute: 17 * 60 };
    const span = monthSpan(new Date("2027-01-16T00:00:00Z"), LA);
    // Mondays January 18, 25, February 1, 8 in full, and one hour of February 15.
    expect(minutesInMonth([monday], [], span)).toBe(4 * 120 + 60);
  });

  it("is never less than her usual week times four when no date has hours of its own", () => {
    const week = [friday, { weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 }, { weekday: 3, startMinute: 0, endMinute: 1440 }];
    const usual = (120 + 180 + 1440) * 4;
    for (const start of ["2027-01-10T20:00:00Z", "2027-01-31T08:30:00Z", "2027-02-01T23:59:00Z", "2027-02-28T10:00:00Z", "2028-02-29T10:00:00Z", "2027-06-15T00:00:00Z"]) {
      expect(minutesInMonth(week, [], monthSpan(new Date(start), LA))).toBeGreaterThanOrEqual(usual);
    }
  });
});
