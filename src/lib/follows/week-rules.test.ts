import { describe, expect, it } from "vitest";
import { weekFor, weekLabel, weekOf } from "./week-rules";

// Sunday 20 December 2026, 6:00 PM in Los Angeles.
const now = new Date("2026-12-21T02:00:00Z");
const LA = "America/Los_Angeles";

describe("a followed host's week bars (plans/154)", () => {
  it("are seven days from today in the viewer's time zone, each open or not", () => {
    // Thursday 2:00 PM and Saturday 10:00 AM in Los Angeles.
    const week = weekOf([new Date("2026-12-24T22:00:00Z"), new Date("2026-12-26T18:00:00Z")], LA, now, "en");
    expect(week?.map((day) => day.day)).toEqual(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
    expect(week?.map((day) => day.letter).join("")).toBe("SMTWTFS");
    expect(week?.map((day) => day.open)).toEqual([false, false, false, false, true, false, true]);
  });

  it("are none at all when no time falls in the seven days", () => {
    expect(weekOf([], LA, now, "en")).toBeNull();
    // The eighth day, Sunday 27 December, is outside.
    expect(weekOf([new Date("2026-12-27T20:00:00Z")], LA, now, "en")).toBeNull();
  });

  it("count a time on the viewer's day, not the day elsewhere", () => {
    // Monday 11:30 PM in Los Angeles is already Tuesday in UTC and in Tokyo.
    const late = [new Date("2026-12-22T07:30:00Z")];
    expect(weekOf(late, LA, now, "en")?.filter((day) => day.open).map((day) => day.name)).toEqual(["Mon"]);
    expect(weekOf(late, "Asia/Tokyo", now, "en")?.filter((day) => day.open).map((day) => day.name)).toEqual(["Tue"]);
    // In Tokyo it is already Monday: the bars begin there.
    expect(weekOf(late, "Asia/Tokyo", now, "en")?.[0].day).toBe("2026-12-21");
  });

  it("stay seven calendar days over a clock change", () => {
    // Saturday 7 March 2026 in Los Angeles; the clocks go forward on Sunday 8 March.
    const week = weekOf([new Date("2026-03-13T20:00:00Z")], LA, new Date("2026-03-07T20:00:00Z"), "en");
    expect(week?.map((day) => day.day)).toEqual(["2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10", "2026-03-11", "2026-03-12", "2026-03-13"]);
    expect(week?.[6].open).toBe(true);
  });

  it("are read out by the names of the open days, and sent to the apps without dates", () => {
    const week = weekOf([new Date("2026-12-24T22:00:00Z"), new Date("2026-12-26T18:00:00Z")], LA, now, "en")!;
    expect(weekLabel(week)).toBe("Open times: Thu, Sat");
    expect(weekFor(week)).toEqual({ label: "Open times: Thu, Sat", days: [..."SMTWTFS"].map((letter, at) => ({ letter, open: at === 4 || at === 6 })) });
    expect(weekFor(undefined)).toBeNull();
  });

  it("draw the days' letters and names in the viewer's language (plans/171, piece 2a)", () => {
    const week = weekOf([new Date("2026-12-24T22:00:00Z")], LA, now, "de")!;
    expect(week.map((day) => day.letter).join("")).toBe("SMDMDFS");
    expect(week.filter((day) => day.open).map((day) => day.name)).toEqual(["Do"]);
    // Which days are open is the same in every language.
    expect(week.map((day) => day.open)).toEqual(weekOf([new Date("2026-12-24T22:00:00Z")], LA, now, "en")!.map((day) => day.open));
  });
});
