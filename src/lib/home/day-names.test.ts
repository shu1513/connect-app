import { describe, expect, it } from "vitest";
import { hourSaid, regionTag, weekdaySaid } from "./day-names";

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

  it("an hour is written the device's own way where the device's language is the page's (plans/171, piece 2f)", () => {
    const at = (hour: number) => Date.UTC(2026, 0, 5, hour);
    // A Mexican phone that reads Spanish writes "2 p.m.", as its times to book are written; Spanish alone has a clock of 24 hours.
    const mexican = new Intl.DateTimeFormat("es-MX", { hour: "numeric", timeZone: "UTC" });
    const spanish = new Intl.DateTimeFormat("es", { hour: "numeric", timeZone: "UTC" });
    for (const hour of [0, 9, 14, 23]) expect(hourSaid(hour, "es", false, "es-MX"), String(hour)).toBe(mexican.format(at(hour)));
    expect(hourSaid(14, "es", false, "es-MX")).not.toBe(hourSaid(14, "es"));
    expect(hourSaid(14, "es", false, "es-MX")).toContain("2");
    // (Some devices write their language with an underscore.)
    expect(hourSaid(14, "es", false, "es_MX")).toBe(mexican.format(at(14)));
    // A page in a language the device does not speak, or a device that said nothing: the language's own way.
    for (const own of ["en-US", "de-DE", null, undefined, ""]) expect(hourSaid(14, "es", false, own), String(own)).toBe(spanish.format(at(14)));
    // A tag nothing can read: the language's own way too.
    expect(hourSaid(14, "es", false, "es-!!")).toBe(spanish.format(at(14)));
    // English stays to the letter, whatever the device: someone in London reads "2 PM" as before.
    expect(hourSaid(14, "en", false, "en-GB")).toBe("2 PM");
    expect(hourSaid(14, "en", true, "en-GB")).toBe("2 pm");
  });

  it("what is no weekday has no name, in any language", () => {
    expect([0, 8].map((day) => weekdaySaid(day, "short", "en"))).toEqual(["", ""]);
    expect([0, 8].map((day) => weekdaySaid(day, "long", "de"))).toEqual(["", ""]);
  });
});

describe("a device's tag, cut down to its language and region", () => {
  it("keeps the region and drops everything else", () => {
    expect(regionTag("es-MX", "es")).toBe("es-MX");
    expect(regionTag("es_MX", "es")).toBe("es-MX");
    expect(regionTag("es-mx-u-hc-h23-x-anything-at-all", "es")).toBe("es-MX");
    expect(regionTag("zh-Hans-CN", "zh-Hans")).toBe("zh-Hans-CN");
    expect(regionTag("es-419", "es")).toBe("es-419");
  });

  it("a language that names its region, and a tag without one, stay as they are", () => {
    expect(regionTag("pt-BR", "pt-BR")).toBe("pt-BR");
    expect(regionTag("de", "de")).toBe("de");
    expect(regionTag("de-" + "x".repeat(500), "de")).toBe("de");
  });

  it("a stranger's long tags do not change what an hour reads", () => {
    for (let n = 0; n < 1000; n++) expect(hourSaid(14, "es", false, `es-MX-u-nu-latn-x-${n}`)).toBe(hourSaid(14, "es", false, "es-MX"));
  });
});
