import { describe, expect, it } from "vitest";
import { canMarkDay, cutToLimits, fieldsOf, markedLineSaid, markLimits, PROPOSE_FORM_WORDS, tappedMark, withMarked } from "./propose-draft";
import { TIME_WORDS } from "./time-words";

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

describe("what the form of 'Propose another time' says by itself", () => {
  it("reads in English as it always did", () => {
    expect(PROPOSE_FORM_WORDS).toEqual({
      extraLine: "{day}, {from} to {to}",
      unsentTitle: "Leave without sending?",
      unsentWords: "The times you marked will be lost.",
      unsentStay: "Stay",
      pageNotFound: "This page could not be found.",
      calendarNotLoaded: "Your calendar could not be loaded. Please try again.",
    });
  });

  it("the line of one marked time: the day written out on the website, short on a phone, the end of a day by its name", () => {
    const evening = { day: "2026-12-21", from: 9 * 60, to: 10 * 60 };
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, evening, "weekdayLong", "en")).toBe("Monday, December 21, 9:00 AM to 10:00 AM");
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, { day: "2026-12-19", from: 19 * 60, to: 20 * 60 }, "weekdayShort", "en")).toBe("Sat, Dec 19, 7:00 PM to 8:00 PM");
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, { day: "2026-12-19", from: 23 * 60, to: 1440 }, "weekdayShort", "en")).toBe("Sat, Dec 19, 11:00 PM to midnight");
    // English is written the same on a phone that speaks another language.
    expect(markedLineSaid(PROPOSE_FORM_WORDS, TIME_WORDS, evening, "weekdayLong", "en", "de-AT")).toBe("Monday, December 21, 9:00 AM to 10:00 AM");
  });

  it("in another language the day and the two times are that language's, where the sentence puts them", () => {
    const line = markedLineSaid({ extraLine: "von {from} bis {to} am {day}" as never }, { midnight: "Mitternacht" as never }, { day: "2026-12-21", from: 9 * 60, to: 1440 }, "weekdayLong", "de");
    expect(line).toBe("von 9:00 bis Mitternacht am Montag, 21. Dezember");
  });

  it("while the sentence still waits in English for its translation, its day and its times are English too", () => {
    // (What a page shows with the marks on: the English sentence between the marks.)
    const waiting = { extraLine: "‹{day}, {from} to {to}›" as never };
    expect(markedLineSaid(waiting, { midnight: "Mitternacht" as never }, { day: "2026-12-21", from: 9 * 60, to: 1440 }, "weekdayLong", "de")).toBe("‹Monday, December 21, 9:00 AM to midnight›");
  });
});
