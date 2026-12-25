import { describe, expect, it } from "vitest";
import { INVITE_HOURS_WORDS, missingInWeek, weekMinutes, weekNeededFor, WHOLE_WEEK_MINUTES } from "./invite-hours";
import { moreSaid, TIME_WORDS } from "./time-words";

/** How much more time, as the box says it in English (the area "time"). */
const moreWords = (minutes: number) => moreSaid(TIME_WORDS, minutes, "en");

const monday = (startMinute: number, endMinute: number) => ({ weekday: 1, startMinute, endMinute });

describe("add time, then invite (plans/163)", () => {
  it("counts a usual week by the clock, and two stretches that overlap only once", () => {
    expect(weekMinutes([])).toBe(0);
    expect(weekMinutes([monday(540, 600)])).toBe(60);
    expect(weekMinutes([monday(540, 600), monday(570, 660)])).toBe(120);
    expect(weekMinutes([monday(540, 600), { weekday: 3, startMinute: 0, endMinute: 1440 }])).toBe(1500);
    // A stretch with no length, or one on no day of the week, counts for nothing.
    expect(weekMinutes([monday(600, 600), { weekday: 8, startMinute: 0, endMinute: 60 }])).toBe(0);
    expect(WHOLE_WEEK_MINUTES).toBe(10080);
  });

  it("turns what a month must hold into what a week must hold, rounded up", () => {
    // Maya: 8 hours a month are promised and one more member needs 2 hours: 10 hours a month, 2 and a half a week.
    expect(weekNeededFor(600)).toBe(150);
    expect(weekNeededFor(601)).toBe(151);
    expect(weekNeededFor(0)).toBe(0);
  });

  it("says how much is still to add as she paints, and never less than nothing", () => {
    expect(missingInWeek(150, [monday(540, 660)])).toBe(30);
    expect(missingInWeek(150, [monday(540, 660), { weekday: 2, startMinute: 540, endMinute: 555 }])).toBe(15);
    expect(missingInWeek(150, [monday(540, 690)])).toBe(0);
    expect(missingInWeek(150, [monday(0, 1440)])).toBe(0);
  });

  it("writes the time in everyday words", () => {
    expect(moreWords(30)).toBe("30 more minutes");
    expect(moreWords(1)).toBe("1 more minute");
    expect(moreWords(60)).toBe("1 more hour");
    expect(moreWords(120)).toBe("2 more hours");
    expect(moreWords(90)).toBe("1 more hour and 30 minutes");
    expect(moreWords(121)).toBe("2 more hours and 1 minute");
  });

  it("says the founder's line, and names the person on the button", () => {
    expect(INVITE_HOURS_WORDS.line("Sam", 30)).toBe("To invite Sam, add 30 more minutes to your week.");
    expect(INVITE_HOURS_WORDS.title("Sam")).toBe("Invite Sam");
    expect(INVITE_HOURS_WORDS.send("Sam")).toBe("Save and invite Sam");
  });
});
