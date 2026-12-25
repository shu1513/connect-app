import { describe, expect, it } from "vitest";
import { DAYS, clockWords as calendarClockWords, dayWords as calendarDayWords, typedClockWords } from "@/lib/booking/calendar-words";
import { HORIZON_CHOICES_WEEKS } from "@/lib/booking/rules";
import { dayWords as noteDayWords } from "@/lib/people/note-rules";
import { checkInDayWords } from "./check-in";
import { clockTimeSaid, monthSaid, plainDaySaid, weekdaySaid } from "./day-names";
import { clockWords as gridClockWords, dayLong, weekdayName } from "./hours-draft";
import { WHOLE_WEEK_MINUTES } from "./invite-hours";
import { lastCallDayWords } from "./not-lately";
import { clockSaid, moreSaid, TIME_WORDS, typedClockSaid, weeksSaid } from "./time-words";
import { hourName } from "./wait-hours";

/**
 * Hours, days and months through the date helper (plans/171, part 3, piece 3a; rule 1). Each helper is held here
 * against the function that writes the same English by hand today, over everything it can be asked: the piece
 * that moves a screen swaps one for the other and the English cannot change.
 */
describe("a host's hours in English are what was written by hand before", () => {
  it("a time of day, for every minute and the end of the day: `clockWords`, in both files that have one", () => {
    for (let minutes = 0; minutes <= 1440; minutes++) {
      expect(clockSaid(TIME_WORDS, minutes, "en"), String(minutes)).toBe(calendarClockWords(minutes));
      expect(clockSaid(TIME_WORDS, minutes, "en"), String(minutes)).toBe(gridClockWords(minutes));
    }
    expect([clockSaid(TIME_WORDS, 0, "en"), clockSaid(TIME_WORDS, 1110, "en"), clockSaid(TIME_WORDS, 1440, "en")]).toEqual(["12:00 AM", "6:30 PM", "midnight"]);
  });

  it("a time as a form sends it: `typedClockWords`, for every time a form can send, as a start and as an end", () => {
    const two = (n: number) => String(n).padStart(2, "0");
    for (let hour = 0; hour <= 24; hour++) {
      for (let minute = 0; minute < 60; minute++) {
        const typed = `${two(hour)}:${two(minute)}`;
        for (const end of [false, true]) expect(typedClockSaid(TIME_WORDS, typed, "en", end), `${typed} ${end}`).toBe(typedClockWords(typed, end));
      }
    }
    expect([typedClockSaid(TIME_WORDS, "18:30", "en"), typedClockSaid(TIME_WORDS, "00:00", "en"), typedClockSaid(TIME_WORDS, "00:00", "en", true), typedClockSaid(TIME_WORDS, "24:00", "en")]).toEqual(["6:30 PM", "12:00 AM", "midnight", "midnight"]);
    // What is no time of day comes back as it was typed.
    for (const typed of ["", "soon", "25:00", "9", "-1:00", "12:xx"]) expect(typedClockSaid(TIME_WORDS, typed, "en"), typed).toBe(typedClockWords(typed));
  });

  it("an hour on the hour: `hourName`, and the time with its minutes says the same hour", () => {
    for (let hour = 0; hour < 24; hour++) expect(clockTimeSaid(hour * 60, "en")).toBe(hourName(hour, "en").replace(" ", ":00 "));
  });

  it("the days of the week: `DAYS`, and the hours calendar's `weekdayName`", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((weekday) => weekdaySaid(weekday, "long", "en"))).toEqual([...DAYS]);
    expect([1, 2, 3, 4, 5, 6, 7].map((weekday) => weekdayName(weekday))).toEqual([...DAYS]);
    // The short form her hours calendar cuts off by hand today.
    expect([1, 2, 3, 4, 5, 6, 7].map((weekday) => weekdaySaid(weekday, "short", "en"))).toEqual(DAYS.map((name) => name.slice(0, 3)));
    // What is no weekday stays the "?" the calendar always showed.
    expect([0, 8].map((weekday) => weekdayName(weekday))).toEqual(["?", "?"]);
    expect([1, 7].map((weekday) => weekdayName(weekday, "de"))).toEqual(["Montag", "Sonntag"]);
  });

  it("the months: the yearly statement's list", () => {
    // The list src/lib/payments/statement.ts wrote by hand until piece 3j, which reads the months from here now and has no list of its own.
    const list = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    expect(Array.from({ length: 12 }, (_, at) => monthSaid(at + 1, "long", "en"))).toEqual(list);
  });

  it("a plain day: the writers that take a language since this piece still say their English, and the reader's language when handed one", () => {
    for (const day of ["2026-12-21", "2026-01-05", "2027-02-28", "2028-02-29", "2025-11-02"]) {
      expect(calendarDayWords(day)).toBe(plainDaySaid(day, "weekdayLong", "en"));
      expect(dayLong(day)).toBe(plainDaySaid(day, "weekdayLong", "en"));
      expect(noteDayWords(day)).toBe(plainDaySaid(day, "weekdayShortYear", "en"));
      expect(checkInDayWords(day)).toBe(plainDaySaid(day, "short", "en"));
    }
    expect([calendarDayWords("2026-12-21"), dayLong("2026-12-21"), noteDayWords("2026-12-12"), checkInDayWords("2026-12-28")]).toEqual(["Monday, December 21", "Monday, December 21", "Sat, Dec 12, 2026", "Dec 28"]);
    expect([calendarDayWords("2026-12-21", "de"), dayLong("2026-12-21", "de")]).toEqual(["Montag, 21. Dezember", "Montag, 21. Dezember"]);
    expect(noteDayWords("2026-12-12", "de")).toBe(plainDaySaid("2026-12-12", "weekdayShortYear", "de"));
    expect(checkInDayWords("2026-12-28", "de")).toBe(plainDaySaid("2026-12-28", "short", "de"));
    // The day of a last call: without its year in this year, with it in another, and never broken across two lines.
    expect(lastCallDayWords("2026-11-02", "2026-12-24")).toBe("Nov\u00a02");
    expect(lastCallDayWords("2025-11-02", "2026-12-24")).toBe("Nov\u00a02,\u00a02025");
    expect(lastCallDayWords("2025-11-02", "2026-12-24", "de")).toBe(plainDaySaid("2025-11-02", "shortYear", "de").replace(/ /g, "\u00a0"));
  });

  it("how much more time: `moreWords`, for every length up to a whole week", () => {
    // The English as it was written by hand before "Invite Sam" could be said in a language: 30 → "30 more minutes", 60 → "1 more hour", 90 → "1 more hour and 30 minutes".
    const moreWords = (minutes: number): string => {
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      const m = `${rest} ${rest === 1 ? "minute" : "minutes"}`;
      if (hours === 0) return `${rest} more ${rest === 1 ? "minute" : "minutes"}`;
      const h = `${hours} more ${hours === 1 ? "hour" : "hours"}`;
      return rest === 0 ? h : `${h} and ${m}`;
    };
    for (let minutes = 0; minutes <= WHOLE_WEEK_MINUTES; minutes++) expect(moreSaid(TIME_WORDS, minutes, "en"), String(minutes)).toBe(moreWords(minutes));
    expect([30, 1, 60, 61, 90, 120, 150].map((minutes) => moreSaid(TIME_WORDS, minutes, "en"))).toEqual(["30 more minutes", "1 more minute", "1 more hour", "1 more hour and 1 minute", "1 more hour and 30 minutes", "2 more hours", "2 more hours and 30 minutes"]);
  });

  it("a number of weeks: `horizonChoice`, for every choice a host has", () => {
    // `horizonChoice` as it stood in src/lib/booking/calendar-words.ts until piece 3l, which made the page and the door say this.
    const horizonChoice = (weeks: number) => `${weeks} weeks`;
    for (const weeks of HORIZON_CHOICES_WEEKS) expect(weeksSaid(TIME_WORDS, weeks, "en"), String(weeks)).toBe(horizonChoice(weeks));
    expect(weeksSaid(TIME_WORDS, 1, "en")).toBe("1 week");
  });
});

describe("a host's hours in another language", () => {
  // A made-up translation, with the minutes before the hours and its own word for the end of a day.
  const made = {
    midnight: "Mitternacht",
    moreMinutes: "noch {minutes, plural, one {# Minute} other {# Minuten}}",
    moreHours: "noch {hours, plural, one {# Stunde} other {# Stunden}}",
    moreHoursMinutes: "{minutes, plural, one {# Minute} other {# Minuten}} und noch {hours, plural, one {# Stunde} other {# Stunden}}",
    weeks: "{weeks, plural, one {# Woche} other {# Wochen}}",
  } as unknown as typeof TIME_WORDS;

  it("the time is the language's own, and midnight its own word", () => {
    expect(clockSaid(made, 1110, "de")).toBe("18:30");
    expect(clockSaid(made, 1440, "de")).toBe("Mitternacht");
    expect(typedClockSaid(made, "00:00", "de", true)).toBe("Mitternacht");
    expect(typedClockSaid(made, "00:00", "de")).toBe(clockTimeSaid(0, "de"));
    expect(clockSaid(made, 1110, "es", "es-MX")).toBe(clockTimeSaid(1110, "es", "es-MX"));
  });

  it("each count takes its own form, wherever the translation puts it", () => {
    expect(moreSaid(made, 150, "de")).toBe("30 Minuten und noch 2 Stunden");
    expect(moreSaid(made, 61, "de")).toBe("1 Minute und noch 1 Stunde");
    expect([moreSaid(made, 1, "de"), moreSaid(made, 120, "de")]).toEqual(["noch 1 Minute", "noch 2 Stunden"]);
    expect([weeksSaid(made, 1, "de"), weeksSaid(made, 8, "de")]).toEqual(["1 Woche", "8 Wochen"]);
  });
});
