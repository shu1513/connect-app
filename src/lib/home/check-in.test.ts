import { describe, expect, it } from "vitest";
import { CHECK_IN_WORDS, checkInDay, checkInDayWords, checkInToday, isCheckInWhen } from "./check-in";

describe("the day of a reminder (plans/158)", () => {
  it('"Next week" is seven days on, across the end of a month and of a year', () => {
    expect(checkInDay("week", "2026-12-21")).toBe("2026-12-28");
    expect(checkInDay("week", "2026-12-28")).toBe("2027-01-04");
    expect(checkInDay("week", "2027-02-25")).toBe("2027-03-04");
  });

  it('"Next month" is the same day number in the next month', () => {
    expect(checkInDay("month", "2026-12-21")).toBe("2027-01-21");
    expect(checkInDay("month", "2027-03-05")).toBe("2027-04-05");
  });

  it("or that month's last day when it is shorter", () => {
    expect(checkInDay("month", "2027-01-31")).toBe("2027-02-28");
    expect(checkInDay("month", "2028-01-31")).toBe("2028-02-29");
    expect(checkInDay("month", "2027-05-31")).toBe("2027-06-30");
    expect(checkInDay("month", "2027-01-29")).toBe("2027-02-28");
  });

  it("only the two choices are choices", () => {
    expect(isCheckInWhen("week")).toBe(true);
    expect(isCheckInWhen("month")).toBe(true);
    for (const other of ["", "year", "Week", null, undefined, 7]) expect(isCheckInWhen(other)).toBe(false);
  });
});

describe("today, where she is", () => {
  const lateEvening = new Date("2026-12-22T03:30:00Z");
  it("is the day of her saved time zone", () => {
    expect(checkInToday("America/Los_Angeles", lateEvening)).toBe("2026-12-21");
    expect(checkInToday("Europe/London", lateEvening)).toBe("2026-12-22");
  });
  it("is the day of the world's clock with no time zone saved, or with one that is not real", () => {
    expect(checkInToday(null, lateEvening)).toBe("2026-12-22");
    expect(checkInToday("", lateEvening)).toBe("2026-12-22");
    expect(checkInToday("Not/AZone", lateEvening)).toBe("2026-12-22");
  });
});

describe("the words", () => {
  it("a day is said in two words, the same everywhere", () => {
    expect(checkInDayWords("2026-12-28")).toBe("Dec 28");
    expect(checkInDayWords("2027-01-04")).toBe("Jan 4");
    expect(CHECK_IN_WORDS.set("2026-12-28")).toBe("Reminder: Dec 28");
  });
  it("the row on the home page names the person", () => {
    expect(CHECK_IN_WORDS.due("Sam Rivera")).toBe("Check in with Sam Rivera");
    expect(CHECK_IN_WORDS.bell("Sam Rivera")).toBe("Remind me to check in with Sam Rivera");
  });
});
