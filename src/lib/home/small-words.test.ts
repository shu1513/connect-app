import { describe, expect, it } from "vitest";
import { agoWords, countdownWords } from "./rules";
import { SMALL_WORDS, averageSaid, cardSaid } from "./small-words";
import { translated } from "./translated";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = translated(SMALL_WORDS, {
  inDays: [SMALL_WORDS.inDays, "in {days, plural, one {# Tag} other {# Tagen}}"],
  inDaysHours: [SMALL_WORDS.inDaysHours, "in {days, plural, one {# Tag} other {# Tagen}} {hours, plural, one {# Stunde} other {# Stunden}}"],
  minutesAgo: [SMALL_WORDS.minutesAgo, "vor {minutes, plural, one {# Minute} other {# Minuten}}"],
  hoursMinutesAgo: [SMALL_WORDS.hoursMinutesAgo, "vor {hours, plural, one {# Stunde} other {# Stunden}} {minutes, plural, one {# Minute} other {# Minuten}}"],
  justNow: [SMALL_WORDS.justNow, "gerade eben"],
  average: [SMALL_WORDS.average, "{average} aus {count, plural, one {# Bewertung} other {# Bewertungen}}"],
  averageNew: [SMALL_WORDS.averageNew, "Neu"],
  card: [SMALL_WORDS.card, "{brand} mit den Endziffern {last4}"],
  cardNoBrand: [SMALL_WORDS.cardNoBrand, "Karte mit den Endziffern {last4}"],
});
const JAPANESE = translated(SMALL_WORDS, {
  average: [SMALL_WORDS.average, "評価{count, plural, other {#件}}で{average}"],
  card: [SMALL_WORDS.card, "末尾が{last4}の{brand}"],
});

describe("small things many screens say (plans/171, piece 2a)", () => {
  it("a person's average reads in English as it always did", () => {
    expect(averageSaid(SMALL_WORDS, { average: 4.8, count: 21 }, "en")).toBe("4.8 from 21 ratings");
    expect(averageSaid(SMALL_WORDS, { average: 5, count: 5 }, "en")).toBe("5.0 from 5 ratings");
    expect(averageSaid(SMALL_WORDS, null, "en")).toBe("New");
  });

  it("another language writes the number its own way and puts the count where it belongs", () => {
    expect(averageSaid(GERMAN, { average: 4.8, count: 21 }, "de")).toBe("4,8 aus 21 Bewertungen");
    expect(averageSaid(GERMAN, null, "de")).toBe("Neu");
    expect(averageSaid(JAPANESE, { average: 4.8, count: 21 }, "ja")).toBe("評価21件で4.8");
  });

  it("a card's name reads in English as it always did, and the brand keeps its name in every language", () => {
    expect(cardSaid(SMALL_WORDS, "Visa", "4242", "en")).toBe("Visa ending 4242");
    expect(cardSaid(SMALL_WORDS, undefined, "4242", "en")).toBe("Card ending 4242");
    expect(cardSaid(GERMAN, "Visa", "4242", "de")).toBe("Visa mit den Endziffern 4242");
    expect(cardSaid(GERMAN, undefined, "4242", "de")).toBe("Karte mit den Endziffern 4242");
    // The number before the brand.
    expect(cardSaid(JAPANESE, "American Express", "0005", "ja")).toBe("末尾が0005のAmerican Express");
  });

  it("the countdown and \"ago\" count by the reader's language, one whole sentence each", () => {
    expect(countdownWords(GERMAN, 3 * 86_400, "de")).toEqual({ text: "in 3 Tagen", everySecond: false });
    expect(countdownWords(GERMAN, 86_400 + 3600, "de")).toEqual({ text: "in 1 Tag 1 Stunde", everySecond: false });
    // The last hour is a clock of digits in every language.
    expect(countdownWords(GERMAN, 754, "de")).toEqual({ text: "12:34", everySecond: true });
    expect(agoWords(GERMAN, 20, "de")).toBe("gerade eben");
    expect(agoWords(GERMAN, 60, "de")).toBe("vor 1 Minute");
    expect(agoWords(GERMAN, 2 * 3600 + 5 * 60, "de")).toBe("vor 2 Stunden 5 Minuten");
    // A sentence that waits for its translation stands in English, counted the English way.
    expect(countdownWords(GERMAN, 5 * 3600, "de")).toEqual({ text: "in 5 hours", everySecond: false });
    expect(agoWords(GERMAN, 3600, "de")).toBe("1 hour ago");
  });
});

describe("an average while its sentence waits for a translation", () => {
  it("is English to the last letter, number and all, also between the marks of a test server", () => {
    const waiting = translated(SMALL_WORDS, {});
    expect(averageSaid(waiting, { average: 4.8, count: 8 }, "de")).toBe("4.8 from 8 ratings");
    expect(averageSaid(waiting, { average: 5, count: 5 }, "de")).toBe("5.0 from 5 ratings");
    expect(averageSaid(translated(SMALL_WORDS, {}, true), { average: 4.8, count: 8 }, "de")).toBe("‹4.8 from 8 ratings›");
  });

  it("is written the language's own way once the sentence is translated", () => {
    const german = translated(SMALL_WORDS, { average: [SMALL_WORDS.average, "{average} aus {count, plural, one {# Bewertung} other {# Bewertungen}}"] });
    expect(averageSaid(german, { average: 4.8, count: 8 }, "de")).toBe("4,8 aus 8 Bewertungen");
  });
});
