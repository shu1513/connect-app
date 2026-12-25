import { describe, expect, it } from "vitest";
import { weekStartFrom } from "./calendar";
import { LANGUAGES } from "./languages";
import { WEEK_STARTS, weekInfoOf, weekStartFor, weekStartOfLanguage } from "./week-start";

const CODES = LANGUAGES.map((language) => language.code);
const SUNDAY = 0;
const MONDAY = 1;
const SATURDAY = 6;

/** What the website's calendar did before there were languages (src/components/slot-picker.tsx, until piece 2e), to the letter. */
function before(tag: string): number {
  try {
    const locale = new Intl.Locale(tag) as Intl.Locale & { getWeekInfo?: () => { firstDay?: number }; weekInfo?: { firstDay?: number } };
    return weekStartFrom(locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay);
  } catch {
    return 0;
  }
}

describe("the day a week starts on in the calendar of a host's open times (plans/171, piece 2e)", () => {
  it("English stays exactly as it was: the device's own day, whatever the device's language", () => {
    // The website: the browser's own knowledge of its own language.
    for (const tag of ["en-US", "en-GB", "en-AU", "en-CA", "en", "de-DE", "fr-CA", "ar-EG", "pt-BR", "ja-JP", "he-IL"]) expect(weekStartFor("en", tag, weekInfoOf(tag)), tag).toBe(before(tag));
    expect(weekStartFor("en", "en-US", weekInfoOf("en-US"))).toBe(SUNDAY);
    expect(weekStartFor("en", "en-GB", weekInfoOf("en-GB"))).toBe(MONDAY);
    // The apps: the day the phone's owner set, whichever it is.
    for (let day = 0; day < 7; day += 1) expect(weekStartFor("en", "en-US", day)).toBe(day);
    for (let day = 0; day < 7; day += 1) expect(weekStartFor("en", "de-DE", day)).toBe(day);
  });

  it("English is Sunday when the device cannot say, as it was", () => {
    expect(weekStartFor("en", "en-US", null)).toBe(SUNDAY);
    expect(weekStartFor("en", undefined, null)).toBe(SUNDAY);
    expect(weekStartFor("en", "not a language!", weekInfoOf("not a language!"))).toBe(before("not a language!"));
    expect(before("not a language!")).toBe(SUNDAY);
  });

  it("a page in a language the device does not speak follows that language's custom", () => {
    // Lena reads German on an American phone.
    expect(weekStartFor("de", "en-US", SUNDAY)).toBe(MONDAY);
    expect(weekStartFor("fr", "en-US", SUNDAY)).toBe(MONDAY);
    // Arabic on a British phone: Saturday.
    expect(weekStartFor("ar", "en-GB", MONDAY)).toBe(SATURDAY);
    // Japanese on a German phone: Sunday.
    expect(weekStartFor("ja", "de-DE", MONDAY)).toBe(SUNDAY);
    // And where the device's own language is not known at all.
    expect(weekStartFor("de", undefined, null)).toBe(MONDAY);
    expect(weekStartFor("de", null, SUNDAY)).toBe(MONDAY);
  });

  it("a page in the device's own language keeps the device's own day", () => {
    // A phone set to German whose owner chose Sunday keeps Sunday.
    expect(weekStartFor("de", "de-AT", SUNDAY)).toBe(SUNDAY);
    // Spanish in Mexico starts on Sunday, in Spain on Monday: the device knows which it is.
    expect(weekStartFor("es", "es-MX", SUNDAY)).toBe(SUNDAY);
    expect(weekStartFor("es", "es-ES", MONDAY)).toBe(MONDAY);
    // The device's own language, and it cannot say: the language's custom.
    expect(weekStartFor("de", "de-DE", null)).toBe(MONDAY);
  });

  it("the written list has a day for every language, and the three customs", () => {
    expect(Object.keys(WEEK_STARTS).sort()).toEqual([...CODES].sort());
    expect(CODES).toHaveLength(25);
    for (const language of CODES) expect([SUNDAY, MONDAY, SATURDAY], language).toContain(WEEK_STARTS[language]);
    expect(WEEK_STARTS).toMatchObject({ en: SUNDAY, de: MONDAY, fr: MONDAY, "pt-BR": SUNDAY, ja: SUNDAY, ar: SATURDAY });
  });

  it("the written list says what this device itself says, for every language it knows the weeks of", () => {
    for (const language of CODES) {
      const known = weekInfoOf(language);
      if (known !== null) expect(WEEK_STARTS[language], language).toBe(known);
      expect(weekStartOfLanguage(language), language).toBe(WEEK_STARTS[language]);
    }
  });

  it("a device that knows nothing about weeks answers null, never a wrong day", () => {
    expect(weekInfoOf("not a language!")).toBeNull();
    expect(weekInfoOf("")).toBeNull();
  });
});
