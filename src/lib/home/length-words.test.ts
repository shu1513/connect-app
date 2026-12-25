import { describe, expect, it } from "vitest";
import { lengthWords, noticeWords } from "@/lib/booking/rules";
import { LENGTH_WORDS, lengthSaid, noticeSaid } from "./length-words";
import { translated } from "./translated";

describe("a length of time in words", () => {
  it("says in English what the pages that are not moved yet say", () => {
    for (const minutes of [1, 5, 30, 45, 59, 60, 61, 90, 120, 121, 150, 180]) expect(lengthSaid(LENGTH_WORDS, minutes, "en"), String(minutes)).toBe(lengthWords(minutes));
  });

  it("chooses each number's own form in another language", () => {
    const german = translated(LENGTH_WORDS, {
      hours: [LENGTH_WORDS.hours, "{hours, plural, one {# Stunde} other {# Stunden}}"],
      minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"],
      both: [LENGTH_WORDS.both, "{hours} {minutes}"],
    });
    expect(lengthSaid(german, 30, "de")).toBe("30 Minuten");
    expect(lengthSaid(german, 60, "de")).toBe("1 Stunde");
    expect(lengthSaid(german, 61, "de")).toBe("1 Stunde 1 Minute");
    expect(lengthSaid(german, 150, "de")).toBe("2 Stunden 30 Minuten");
  });

  it("an English sentence that stands in keeps English forms, whatever the reader's language", () => {
    // French counts 0 like 1: by its own rule the English sentence would say "0 minute".
    const french = translated(LENGTH_WORDS, {});
    expect(lengthSaid(french, 0, "fr")).toBe("0 minutes");
    expect(lengthSaid(LENGTH_WORDS, 0, "fr")).toBe("0 minute");
    expect(lengthSaid(french, 1, "fr")).toBe("1 minute");
    expect(lengthSaid(french, 90, "fr")).toBe("1 hour 30 minutes");
  });

  it("a notice says whole days as days, in English as the pages that are not moved yet say it (plans/171, piece 2a)", () => {
    for (const minutes of [10, 60, 240, 1440, 1500, 2880, 4320, 10080]) expect(noticeSaid(LENGTH_WORDS, minutes, "en"), String(minutes)).toBe(noticeWords(minutes));
    expect(noticeSaid(LENGTH_WORDS, 1440, "en")).toBe("1 day");
    expect(noticeSaid(LENGTH_WORDS, 2880, "en")).toBe("2 days");
    const german = translated(LENGTH_WORDS, { days: [LENGTH_WORDS.days, "{days, plural, one {# Tag} other {# Tage}}"] });
    expect(noticeSaid(german, 1440, "de")).toBe("1 Tag");
    expect(noticeSaid(german, 4320, "de")).toBe("3 Tage");
  });
});
