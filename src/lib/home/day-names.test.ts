import { describe, expect, it } from "vitest";
import { clockTimeSaid, type DayForm, hourSaid, monthSaid, plainDaySaid, regionTag, sentenceLanguage, weekdaySaid } from "./day-names";
import { SMALL_WORDS } from "./small-words";
import { markedEnglish, shownWaiting } from "./translated";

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

describe("a clock time, a month and a plain day, for a host's screens (plans/171, part 3, piece 3a)", () => {
  /** The days of four years, a leap year among them. */
  const days: string[] = [];
  for (let at = Date.UTC(2025, 0, 1); at < Date.UTC(2029, 0, 1); at += 86_400_000) days.push(new Date(at).toISOString().slice(0, 10));

  it("a clock time in English is the time as it was always written by hand, for every minute of a day", () => {
    // The form the code has had since plans/61: `clockWords` in src/lib/booking/calendar-words.ts and ./hours-draft.ts.
    const byHand = (minutes: number) => {
      const hour = Math.floor(minutes / 60);
      return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
    };
    for (let minutes = 0; minutes < 1440; minutes++) expect(clockTimeSaid(minutes, "en"), String(minutes)).toBe(byHand(minutes));
    expect([0, 540, 725, 1110, 1439].map((minutes) => clockTimeSaid(minutes, "en"))).toEqual(["12:00 AM", "9:00 AM", "12:05 PM", "6:30 PM", "11:59 PM"]);
    // On the hour it is the hour's own name with ":00" in it: "9 AM" and "9:00 AM" never disagree.
    for (let hour = 0; hour < 24; hour++) expect(clockTimeSaid(hour * 60, "en").replace(":00", "")).toBe(hourSaid(hour, "en"));
    // English takes no notice of the device: someone in London reads "6:30 PM" as before.
    expect(clockTimeSaid(1110, "en", "en-GB")).toBe("6:30 PM");
  });

  it("another language writes the time its own way, and the device's own way of it where it has one", () => {
    const at = (minutes: number) => Date.UTC(2026, 0, 5, 0, minutes);
    const german = new Intl.DateTimeFormat("de", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    for (const minutes of [0, 540, 725, 1110, 1439]) expect(clockTimeSaid(minutes, "de"), String(minutes)).toBe(german.format(at(minutes)));
    expect(clockTimeSaid(1110, "de")).toBe("18:30");
    expect(clockTimeSaid(0, "de")).not.toBe(clockTimeSaid(720, "de"));
    const mexican = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
    expect(clockTimeSaid(1110, "es", "es-MX")).toBe(mexican.format(at(1110)));
    expect(clockTimeSaid(1110, "es", "es-MX")).not.toBe(clockTimeSaid(1110, "es"));
    for (const own of ["en-US", "de-DE", null, undefined, "", "es-!!"]) expect(clockTimeSaid(1110, "es", own), String(own)).toBe(clockTimeSaid(1110, "es"));
  });

  it("what is no minute of a day has no time, in any language: the end of a day is a word, said elsewhere", () => {
    for (const minutes of [-1, 1440, 1441, 0.5, Number.NaN]) expect([clockTimeSaid(minutes, "en"), clockTimeSaid(minutes, "de")], String(minutes)).toEqual(["", ""]);
  });

  it("a month in English is its name as the device's American way writes it, for every month", () => {
    expect(Array.from({ length: 12 }, (_, at) => monthSaid(at + 1, "long", "en"))).toEqual(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);
    expect(Array.from({ length: 12 }, (_, at) => monthSaid(at + 1, "short", "en"))).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
    for (const form of ["short", "long"] as const) {
      const american = new Intl.DateTimeFormat("en-US", { month: form, timeZone: "UTC" });
      for (let month = 1; month <= 12; month++) expect(monthSaid(month, form, "en"), `${form} ${month}`).toBe(american.format(Date.UTC(2026, month - 1, 15)));
    }
    expect([0, 13, 1.5].map((month) => monthSaid(month, "long", "en"))).toEqual(["", "", ""]);
    expect([0, 13].map((month) => monthSaid(month, "long", "de"))).toEqual(["", ""]);
  });

  it("another language has its own months, from the device's knowledge of dates", () => {
    expect([1, 3, 12].map((month) => monthSaid(month, "long", "de"))).toEqual(["Januar", "März", "Dezember"]);
    expect(monthSaid(12, "long", "fr")).toBe("décembre");
    expect(monthSaid(12, "long", "ja")).toBe("12月");
    expect(monthSaid(3, "short", "de")).toBe(new Intl.DateTimeFormat("de", { month: "short", timeZone: "UTC" }).format(Date.UTC(2026, 2, 15)));
  });

  it("a plain day in English is written to the letter as each of its writers wrote it before, for every day of four years", () => {
    // Each line is the writer as it stood in the code until piece 3a, word for word.
    const before: Record<DayForm, (day: string) => string> = {
      // `dayWords` (src/lib/booking/calendar-words.ts) and `dayLong` (./hours-draft.ts).
      weekdayLong: (day) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00Z`)),
      // `dayShort` (mobile/src/hosting/mark-times.tsx), until piece 3p.
      weekdayShort: (day) => {
        const [year, month, date] = day.split("-").map(Number);
        return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
      },
      // `dayWords` (src/lib/people/note-rules.ts).
      weekdayShortYear: (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
      // `checkInDayWords` (./check-in.ts).
      short: (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      // `lastCallDayWords` (./not-lately.ts) for a day in another year, and the date line of a note (./note-page.ts).
      shortYear: (day) => `${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}, ${day.slice(0, 4)}`,
      // `callDay` (the rules of a tip after a call), until piece 4k: the day of a call, in the sentences before a tip is paid.
      long: (day) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00Z`)),
    };
    for (const form of Object.keys(before) as DayForm[]) for (const day of days) expect(plainDaySaid(day, form, "en"), `${form} ${day}`).toBe(before[form](day));
    expect((Object.keys(before) as DayForm[]).map((form) => plainDaySaid("2026-12-21", form, "en"))).toEqual(["Monday, December 21", "Mon, Dec 21", "Mon, Dec 21, 2026", "Dec 21", "Dec 21, 2026", "December 21"]);
    // The American way whatever the device, as before.
    expect(plainDaySaid("2026-12-21", "short", "en", "en-GB")).toBe("Dec 21");
  });

  it("another language writes the day its own way; what is no day has no words", () => {
    expect(plainDaySaid("2026-12-21", "weekdayLong", "de")).toBe("Montag, 21. Dezember");
    expect(plainDaySaid("2026-12-21", "shortYear", "de")).toBe(new Intl.DateTimeFormat("de", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(Date.UTC(2026, 11, 21, 12)));
    expect(plainDaySaid("2026-12-21", "short", "ja")).toBe("12月21日");
    // The device's own way of the language, where the device speaks it; the language's own way where it does not.
    const austrian = new Intl.DateTimeFormat("de-AT", { timeZone: "UTC", month: "short", day: "numeric" }).format(Date.UTC(2026, 0, 5, 12));
    expect(plainDaySaid("2026-01-05", "short", "de", "de-AT")).toBe(austrian);
    expect(plainDaySaid("2026-01-05", "short", "de", "en-US")).toBe(plainDaySaid("2026-01-05", "short", "de"));
    for (const not of ["", "2026-12", "2026-12-21T09:00", "21 December", "2026-13-01", "2026-02-29", "2026-04-31"]) expect([plainDaySaid(not, "short", "en"), plainDaySaid(not, "weekdayLong", "de")], not).toEqual(["", ""]);
  });

  it("what stands inside a sentence follows the sentence: English while the sentence waits for its translation", () => {
    const english = SMALL_WORDS.minutesAgo;
    // An English reader, always.
    expect(sentenceLanguage(english, english, "en")).toBe("en");
    // A German reader whose sentence waits, as it is handed out (its plural marked English), and with the test server's marks.
    expect(sentenceLanguage(markedEnglish(english), english, "de")).toBe("en");
    expect(sentenceLanguage(shownWaiting(markedEnglish(english)), english, "de")).toBe("en");
    expect(sentenceLanguage(SMALL_WORDS.justNow, SMALL_WORDS.justNow, "de")).toBe("en");
    // Once it is translated, the reader's own.
    expect(sentenceLanguage("vor {minutes, plural, one {# Minute} other {# Minuten}}", english, "de")).toBe("de");
  });
});
