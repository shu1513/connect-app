import { clockRead, dayRead } from "./calendar-rules";
import { dateLocaleFor, dateLocaleIs, dateLocaleNow, ownTagNow, ownTagOf } from "./date-locale";
import { wordsIn } from "./words";
import { clockTimeSaid, hourSaid, monthSaid, plainDaySaid, weekdaySaid } from "../../../src/lib/home/day-names";
import { LENGTH_WORDS, lengthSaid } from "../../../src/lib/home/length-words";
import { LIST_WORDS, listParts, listSaid } from "../../../src/lib/home/list-words";
import { notesWithSaid, PERSON_WORDS } from "../../../src/lib/home/person-words";
import { clockSaid, moreSaid, TIME_WORDS, weeksSaid } from "../../../src/lib/home/time-words";

/**
 * What piece 3a made for a host's screens (plans/171-the-app-in-your-language/03-a-hosts-way.md), as the app has
 * it: the same helpers the website uses, held against what the app writes by hand today, so that the piece that
 * moves a screen swaps one for the other and the English cannot change.
 */
describe("hours, days and lengths in the app are what its own screens write by hand today", () => {
  const two = (n: number) => String(n).padStart(2, "0");

  it("a time of day: `clockRead`, for every minute, in English and in a language with a clock of 24 hours", () => {
    for (let minutes = 0; minutes < 1440; minutes++) {
      const typed = `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
      expect(clockTimeSaid(minutes, "en")).toBe(clockRead(typed, "en"));
      if (minutes % 7 === 0) expect(clockTimeSaid(minutes, "de")).toBe(clockRead(typed, "de"));
    }
    expect([clockSaid(TIME_WORDS, 1110, "en"), clockSaid(TIME_WORDS, 1440, "en")]).toEqual(["6:30 PM", "midnight"]);
  });

  it("a plain day: `dayRead`, for every day of two years", () => {
    for (let at = Date.UTC(2026, 0, 1); at < Date.UTC(2028, 0, 1); at += 86_400_000) {
      const day = new Date(at).toISOString().slice(0, 10);
      expect(plainDaySaid(day, "weekdayShortYear", "en")).toBe(dayRead(day, "en"));
      expect(plainDaySaid(day, "weekdayShortYear", "de")).toBe(dayRead(day, "de"));
    }
    expect(plainDaySaid("2026-12-12", "weekdayShortYear", "en")).toBe("Sat, Dec 12, 2026");
    expect([plainDaySaid("2026-12-21", "weekdayLong", "en"), plainDaySaid("2026-12-28", "short", "en")]).toEqual(["Monday, December 21", "Dec 28"]);
  });

  it("a length under its box, for every length a host can type, as the hours screen wrote it by hand until piece 3l", () => {
    // The screen's own `lengthInWords`, kept here as it stood: the screen says the area "lengths" now, and the English is the same.
    const byHand = (minutes: number) => {
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      const h = hours === 0 ? "" : hours === 1 ? "1 hour" : `${hours} hours`;
      const m = rest === 0 ? "" : rest === 1 ? "1 minute" : `${rest} minutes`;
      return [h, m].filter(Boolean).join(" ");
    };
    for (let minutes = 1; minutes <= 1440; minutes++) expect(lengthSaid(LENGTH_WORDS, minutes, "en")).toBe(byHand(minutes));
    // The app carries the area with its translations (it was translated in the first round).
    expect(wordsIn("en", "lengths")).toBe(LENGTH_WORDS);
    expect(lengthSaid(wordsIn("de", "lengths"), 135, "de")).toBe("2 Stunden 15 Minuten");
  });

  it("the names of days, hours and months", () => {
    expect([1, 7].map((weekday) => weekdaySaid(weekday, "long", "en"))).toEqual(["Monday", "Sunday"]);
    expect([hourSaid(9, "en"), monthSaid(12, "long", "en"), monthSaid(12, "short", "en")]).toEqual(["9 AM", "December", "Dec"]);
    expect([weekdaySaid(1, "long", "de"), monthSaid(12, "long", "de")]).toEqual(["Montag", "Dezember"]);
  });
});

describe("counted sentences on a phone that has no knowledge of plurals (Hermes)", () => {
  // The apps' engine has no `Intl.PluralRules` (seen on the Android test phone): the forms are written out in say.ts.
  const kept = Intl.PluralRules;
  beforeAll(() => {
    (Intl as { PluralRules?: unknown }).PluralRules = undefined;
  });
  afterAll(() => {
    (Intl as { PluralRules?: unknown }).PluralRules = kept;
  });

  it("how much more time, and a number of weeks, still count rightly", () => {
    expect([1, 30, 60, 61, 150].map((minutes) => moreSaid(TIME_WORDS, minutes, "en"))).toEqual(["1 more minute", "30 more minutes", "1 more hour", "1 more hour and 1 minute", "2 more hours and 30 minutes"]);
    expect([weeksSaid(TIME_WORDS, 1, "en"), weeksSaid(TIME_WORDS, 8, "en")]).toEqual(["1 week", "8 weeks"]);
    // Polish has four forms; the sentence still waits in English, so it counts the English way there.
    expect(moreSaid(wordsIn("pl", "time"), 150, "pl")).toBe("2 more hours and 30 minutes");
    const polish = { ...TIME_WORDS, weeks: "{weeks, plural, one {# tydzień} few {# tygodnie} many {# tygodni} other {# tygodnia}}" } as unknown as typeof TIME_WORDS;
    expect([1, 2, 5, 22].map((weeks) => weeksSaid(polish, weeks, "pl"))).toEqual(["1 tydzień", "2 tygodnie", "5 tygodni", "22 tygodnie"]);
  });
});

describe("the three areas of piece 3a, as the app carries them", () => {
  it("English is the list in the code; another language reads English until the founder says \"translate\"", () => {
    expect(wordsIn("en", "time")).toBe(TIME_WORDS);
    expect(wordsIn("en", "lists")).toBe(LIST_WORDS);
    expect(wordsIn("en", "person")).toBe(PERSON_WORDS);
    expect(wordsIn("de", "time").midnight).toBe("midnight");
    expect(wordsIn("fr", "time").weeks).toBe("{weeks, plural:en, one {# week} other {# weeks}}");
    expect(wordsIn("de", "person").thisCustomer).toBe("this customer");
  });

  it("a list of names, and the heading of her notes", () => {
    expect(listSaid(wordsIn("de", "lists"), ["Sam", "Priya", "Leo"], "de")).toBe("Sam, Priya and Leo");
    expect(listParts(LIST_WORDS, 3, "en")).toEqual([0, ", ", 1, " and ", 2]);
    expect(notesWithSaid(wordsIn("de", "person"), "Sam", "de")).toBe("My notes with Sam");
  });
});

describe("the phone's own language, for the shared writers of hours and days", () => {
  it("is the first of the phone's languages, or nothing", () => {
    expect([ownTagOf("es-MX,es,en"), ownTagOf("de"), ownTagOf("")]).toEqual(["es-MX", "de", null]);
    // How a date is written did not change with it.
    expect([dateLocaleFor("en", "de-CH,de,en"), dateLocaleFor("de", "de-CH,de,en"), dateLocaleFor("de", "en-US")]).toEqual([undefined, undefined, "de"]);
  });

  it("is kept with the language in effect, and gives a Mexican phone its own clock in Spanish", () => {
    dateLocaleIs("es", "es-MX,es,en");
    expect(ownTagNow()).toBe("es-MX");
    expect(dateLocaleNow()).toBeUndefined();
    expect(clockTimeSaid(1110, "es", ownTagNow())).not.toBe(clockTimeSaid(1110, "es"));
    dateLocaleIs("de", "");
    expect(ownTagNow()).toBeNull();
    expect(dateLocaleNow()).toBe("de");
  });
});
