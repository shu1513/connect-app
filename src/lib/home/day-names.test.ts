import { describe, expect, it } from "vitest";
import { hourSaid, weekdaySaid } from "./day-names";

describe("the names of days and hours where they are drawn (plans/171, piece 2a)", () => {
  it("English reads to the letter as it was written by hand", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => weekdaySaid(day, "letter", "en")).join("")).toBe("MTWTFSS");
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => weekdaySaid(day, "short", "en"))).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => weekdaySaid(day, "long", "en"))).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect([0, 1, 11, 12, 13, 23].map((hour) => hourSaid(hour, "en"))).toEqual(["12 AM", "1 AM", "11 AM", "12 PM", "1 PM", "11 PM"]);
    // The list a follower chooses from has always written its hours small.
    expect([0, 9, 12, 23].map((hour) => hourSaid(hour, "en", true))).toEqual(["12 am", "9 am", "12 pm", "11 pm"]);
  });

  it("another language has its own names, from the device's knowledge of dates, with nothing translated here", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => weekdaySaid(day, "long", "de"))).toEqual(["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]);
    expect([1, 7].map((day) => weekdaySaid(day, "short", "de"))).toEqual(["Mo", "So"]);
    expect([1, 2, 3, 4, 5, 6, 7].map((day) => weekdaySaid(day, "letter", "de")).join("")).toBe("MDMDFSS");
    expect(weekdaySaid(1, "long", "ja")).toBe("月曜日");
    // The right hour, written the language's own way: a clock of 24 hours where the language has one. (Exactly how
    // is the device's to say, and differs a little from one to the next: "14 Uhr", "14 h".)
    const german = new Intl.DateTimeFormat("de", { hour: "numeric", timeZone: "UTC" });
    for (const hour of [0, 9, 14, 23]) expect(hourSaid(hour, "de"), String(hour)).toBe(german.format(Date.UTC(2026, 0, 5, hour)));
    expect(hourSaid(14, "de")).toContain("14");
    expect(hourSaid(14, "fr")).toContain("14");
    expect(hourSaid(0, "de")).not.toBe(hourSaid(12, "de"));
    // "small" is English's own way of writing: another language takes no notice of it.
    expect(hourSaid(14, "de", true)).toBe(hourSaid(14, "de"));
  });

  it("what is no weekday has no name, in any language", () => {
    expect([0, 8].map((day) => weekdaySaid(day, "short", "en"))).toEqual(["", ""]);
    expect([0, 8].map((day) => weekdaySaid(day, "long", "de"))).toEqual(["", ""]);
  });
});
