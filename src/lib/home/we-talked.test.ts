import { describe, expect, it } from "vitest";
import { lastTimeWords, pageWords, personPage, photosTogether, rowWords, sinceWords, talkedLine, talkedWords, timesWords } from "./we-talked";

const now = new Date("2026-12-22T20:00:00Z");
const zone = "America/Los_Angeles";

describe("We talked 7 times (plans/164)", () => {
  it("counts in words a person would say", () => {
    expect(timesWords(1)).toBe("once");
    expect(timesWords(2)).toBe("twice");
    expect(timesWords(3)).toBe("3 times");
    expect(timesWords(7)).toBe("7 times");
  });

  it("says we, or names the other where no photos stand together", () => {
    expect(talkedWords(7, null)).toBe("We talked 7 times");
    expect(talkedWords(1, null)).toBe("We talked once");
    expect(talkedWords(7, "Sam")).toBe("Sam and I talked 7 times");
  });

  it("puts the photos together only when the two have talked and both have a photo", () => {
    expect(photosTogether(7, "a", "b")).toBe(true);
    expect(photosTogether(0, "a", "b")).toBe(false);
    expect(photosTogether(7, null, "b")).toBe(false);
    expect(photosTogether(7, "a", null)).toBe(false);
    expect(photosTogether(7, "a", undefined)).toBe(false);
  });

  it("says since which month, with the year only when it is not this year", () => {
    expect(sinceWords(new Date("2026-03-10T18:00:00Z"), now, zone)).toBe("Since March");
    expect(sinceWords(new Date("2025-03-10T18:00:00Z"), now, zone)).toBe("Since March 2025");
  });

  it("says the last time, with the year only when it is not this year", () => {
    expect(lastTimeWords(new Date("2026-12-02T18:00:00Z"), now, zone)).toBe("Last time Dec 2");
    expect(lastTimeWords(new Date("2025-12-02T18:00:00Z"), now, zone)).toBe("Last time Dec 2, 2025");
  });

  it("reads the month and the day where the reader is", () => {
    // 1 March 2026, 03:00 in London is still 28 February in Los Angeles.
    const first = new Date("2026-03-01T03:00:00Z");
    expect(sinceWords(first, now, "Europe/London")).toBe("Since March");
    expect(sinceWords(first, now, zone)).toBe("Since February");
    expect(lastTimeWords(first, now, zone)).toBe("Last time Feb 28");
  });

  it("counts a year as the reader's own: New Year's Eve in Los Angeles is not next year", () => {
    const eve = new Date("2027-01-01T03:00:00Z");
    expect(lastTimeWords(new Date("2026-12-02T18:00:00Z"), eve, zone)).toBe("Last time Dec 2");
    expect(lastTimeWords(new Date("2026-12-02T18:00:00Z"), eve, "Europe/London")).toBe("Last time Dec 2, 2026");
  });

  it("a person's row, their page and the link to it", () => {
    expect(rowWords(7, null)).toBe("Talked 7 times");
    expect(rowWords(1, "Member")).toBe("Talked once · Member");
    expect(personPage("abc_1-2")).toBe("/contacts/abc_1-2");
    expect(personPage("a b", true)).toBe("/contacts/a%20b?note=1");
    expect(pageWords("Sam")).toBe("Sam's page");
  });

  it("adds since only from the second call on", () => {
    const first = "2026-03-10T18:00:00Z";
    expect(talkedLine({ times: 7, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, null, now, zone)).toBe("We talked 7 times · Since March");
    expect(talkedLine({ times: 2, firstAt: first, lastAt: "2026-12-02T18:00:00Z" }, "Sam", now, zone)).toBe("Sam and I talked twice · Since March");
    expect(talkedLine({ times: 1, firstAt: first, lastAt: first }, null, now, zone)).toBe("We talked once");
    expect(talkedLine({ times: 3, firstAt: null, lastAt: null }, null, now, zone)).toBe("We talked 3 times");
  });
});
