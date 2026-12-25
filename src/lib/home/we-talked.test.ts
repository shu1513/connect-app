import { describe, expect, it } from "vitest";
import { say } from "./say";
import { sentencesOf, translated } from "./translated";
import { CALL_NOTES_OPEN, callDayWords, earlierCallsWords, lastTimeWords, pageWords, paidWords, personPage, photosTogether, rowWords, sinceWords, talkedLine, talkedWords, timesWords, WE_TALKED_WORDS } from "./we-talked";

const now = new Date("2026-12-22T20:00:00Z");
const zone = "America/Los_Angeles";
const W = WE_TALKED_WORDS;
/** An English reader in a time zone. */
const at = (timeZone: string) => ({ language: "en", timeZone });
const here = at(zone);

describe("We talked 7 times (plans/164)", () => {
  it("counts in words a person would say", () => {
    expect(timesWords(1)).toBe("once");
    expect(timesWords(2)).toBe("twice");
    expect(timesWords(3)).toBe("3 times");
    expect(timesWords(7)).toBe("7 times");
  });

  it("says we, or names the other where no photos stand together", () => {
    expect(talkedWords(W, 7, null, "en")).toBe("We talked 7 times");
    expect(talkedWords(W, 1, null, "en")).toBe("We talked once");
    expect(talkedWords(W, 7, "Sam", "en")).toBe("Sam and I talked 7 times");
  });

  it("puts the photos together only when the two have talked and both have a photo", () => {
    expect(photosTogether(7, "a", "b")).toBe(true);
    expect(photosTogether(0, "a", "b")).toBe(false);
    expect(photosTogether(7, null, "b")).toBe(false);
    expect(photosTogether(7, "a", null)).toBe(false);
    expect(photosTogether(7, "a", undefined)).toBe(false);
  });

  it("says since which month, with the year only when it is not this year", () => {
    expect(sinceWords(W, new Date("2026-03-10T18:00:00Z"), now, here)).toBe("Since March");
    expect(sinceWords(W, new Date("2025-03-10T18:00:00Z"), now, here)).toBe("Since March 2025");
  });

  it("says the last time, with the year only when it is not this year", () => {
    expect(lastTimeWords(W, new Date("2026-12-02T18:00:00Z"), now, here)).toBe("Last time Dec 2");
    expect(lastTimeWords(W, new Date("2025-12-02T18:00:00Z"), now, here)).toBe("Last time Dec 2, 2025");
  });

  it("reads the month and the day where the reader is", () => {
    // 1 March 2026, 03:00 in London is still 28 February in Los Angeles.
    const first = new Date("2026-03-01T03:00:00Z");
    expect(sinceWords(W, first, now, at("Europe/London"))).toBe("Since March");
    expect(sinceWords(W, first, now, here)).toBe("Since February");
    expect(lastTimeWords(W, first, now, here)).toBe("Last time Feb 28");
  });

  it("counts a year as the reader's own: New Year's Eve in Los Angeles is not next year", () => {
    const eve = new Date("2027-01-01T03:00:00Z");
    expect(lastTimeWords(W, new Date("2026-12-02T18:00:00Z"), eve, here)).toBe("Last time Dec 2");
    expect(lastTimeWords(W, new Date("2026-12-02T18:00:00Z"), eve, at("Europe/London"))).toBe("Last time Dec 2, 2026");
  });

  it("a person's row, their page and the link to it", () => {
    expect(rowWords(7, null)).toBe("Talked 7 times");
    expect(rowWords(1, "Member")).toBe("Talked once · Member");
    expect(personPage("abc_1-2")).toBe("/contacts/abc_1-2");
    expect(pageWords("Sam")).toBe("Sam's page");
  });

  it("adds since only from the second call on", () => {
    const first = "2026-03-10T18:00:00Z";
    expect(talkedLine(W, { times: 7, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, null, now, here)).toBe("We talked 7 times · Since March");
    expect(talkedLine(W, { times: 2, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, "Sam", now, here)).toBe("Sam and I talked twice · Since March");
    expect(talkedLine(W, { times: 1, firstAt: first, lastAt: first }, null, now, here)).toBe("We talked once");
    expect(talkedLine(W, { times: 3, firstAt: null, lastAt: null }, null, now, here)).toBe("We talked 3 times");
  });

  it("says the day of a call over its note, and how many calls are folded away", () => {
    expect(callDayWords(new Date("2026-12-02T18:00:00Z"), now, here)).toBe("Dec 2");
    expect(callDayWords(new Date("2025-11-05T19:00:00Z"), now, here)).toBe("Nov 5, 2025");
    // Late in the evening in London it is still the day before in Los Angeles.
    expect(callDayWords(new Date("2026-12-03T02:00:00Z"), now, here)).toBe("Dec 2");
    expect(earlierCallsWords(1)).toBe("1 earlier call");
    expect(earlierCallsWords(4)).toBe("4 earlier calls");
    expect(CALL_NOTES_OPEN).toBe(3);
  });

  it("says what a customer has paid in one sentence, with the money as everywhere (rule 23)", () => {
    expect(paidWords("Sam", 42000)).toBe("Sam paid $420.00 in total");
    expect(paidWords("Sam Rivera", 123456)).toBe("Sam Rivera paid $1,234.56 in total");
  });
});

describe("the two lines in the reader's language (plans/171, piece 2k)", () => {
  // A made-up translation that puts the month first, the day first, and the name last.
  const german = translated(WE_TALKED_WORDS, {
    weTalked: [W.weTalked, "{times, plural, =1 {Ein Gespräch} =2 {Zwei Gespräche} other {# Gespräche}}"],
    namedTalked: [W.namedTalked, "{times, plural, =1 {Ein Gespräch mit {name}} =2 {Zwei Gespräche mit {name}} other {# Gespräche mit {name}}}"],
    since: [W.since, "{month} war das erste"],
    lastTime: [W.lastTime, "{day} zuletzt"],
    line: [W.line, "{since} · {talked}"],
  });
  /** Nothing translated yet: every sentence waits in English, as on a test server (between its marks). */
  const waiting = translated(WE_TALKED_WORDS, {}, true);
  const reader = { language: "de", timeZone: zone };
  const first = "2026-03-10T18:00:00Z";

  it("holds sentences only, each with the blanks its function fills", () => {
    expect(sentencesOf(W).map((one) => one.name)).toEqual(["weTalked", "namedTalked", "since", "lastTime", "line"]);
    expect(say(W.namedTalked, { times: 2, name: "Sam" }, "en")).toBe("Sam and I talked twice");
    expect(say(W.weTalked, { times: 1000 }, "en")).toBe("We talked 1,000 times");
  });

  it("a translation moves the count, the name, the month and the day, and writes the date its own way", () => {
    expect(talkedWords(german, 1, null, "de")).toBe("Ein Gespräch");
    expect(talkedWords(german, 7, "Sam", "de")).toBe("7 Gespräche mit Sam");
    expect(sinceWords(german, new Date(first), now, reader)).toBe("März war das erste");
    expect(sinceWords(german, new Date("2025-03-10T18:00:00Z"), now, reader)).toBe("März 2025 war das erste");
    expect(lastTimeWords(german, new Date("2026-12-02T18:00:00Z"), now, reader)).toBe("2. Dez. zuletzt");
    expect(talkedLine(german, { times: 7, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, null, now, reader)).toBe("März war das erste · 7 Gespräche");
    expect(talkedLine(german, { times: 1, firstAt: first, lastAt: first }, "Sam", now, reader)).toBe("Ein Gespräch mit Sam");
  });

  it("while a sentence waits for its translation, its date is English too: never \"Since März\"", () => {
    const english = translated(WE_TALKED_WORDS, {});
    expect(sinceWords(english, new Date(first), now, reader)).toBe("Since March");
    expect(lastTimeWords(english, new Date("2025-12-02T18:00:00Z"), now, reader)).toBe("Last time Dec 2, 2025");
    // A French reader's "1" and "0" take the English forms while the sentence is English.
    expect(talkedWords(english, 1, null, "fr")).toBe("We talked once");
    // As a test server shows a waiting sentence, between its marks.
    expect(sinceWords(waiting, new Date(first), now, reader)).toBe("‹Since March›");
    expect(talkedLine(waiting, { times: 7, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, null, now, reader)).toBe("‹‹We talked 7 times› · ‹Since March››");
  });

  it("a day that stands alone follows the reader's language, and a device's own way of it", () => {
    expect(callDayWords(new Date("2026-12-02T18:00:00Z"), now, reader)).toBe("2. Dez.");
    expect(callDayWords(new Date("2026-12-02T18:00:00Z"), now, { ...reader, locale: "de-AT" })).toBe("2. Dez.");
    // English stays American whatever the device.
    expect(callDayWords(new Date("2025-12-02T18:00:00Z"), now, { language: "en", timeZone: zone, locale: "en-GB" })).toBe("Dec 2, 2025");
  });
});
