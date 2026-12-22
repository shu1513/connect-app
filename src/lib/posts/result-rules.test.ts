import { describe, expect, it } from "vitest";
import { barPixels, chartDays, chartFrom, COUNTING, countedSince, dayLabel, openShare, postDay, pressedSince, resultLine, RESULTS } from "./result-rules";
import { RESULT_WORDS } from "./words";

// plans/161-post-results.md, part 1: the chart and the page.

const LA = "America/Los_Angeles";
// 22 December 2026, 1 PM in Los Angeles.
const now = new Date("2026-12-22T21:00:00.000Z");

describe("the chart's days", () => {
  it("are the last 28 days on her own clock, the oldest first and today last", () => {
    const days = chartDays(now, LA, [], []);
    expect(days).toHaveLength(28);
    expect(days[0]).toEqual({ day: "2026-11-25", label: "Nov 25", requests: 0, posts: 0 });
    expect(days[27]).toEqual({ day: "2026-12-22", label: "Dec 22", requests: 0, posts: 0 });
  });

  it("put a request on the day it was sent, by her clock and not the world's", () => {
    // 11 PM on 12 December in Los Angeles is already 13 December by the world clock.
    const days = chartDays(now, LA, [new Date("2026-12-13T07:00:00.000Z"), new Date("2026-12-12T20:00:00.000Z"), new Date("2026-12-13T08:00:00.000Z")], []);
    expect(days.find((day) => day.day === "2026-12-12")?.requests).toBe(2);
    expect(days.find((day) => day.day === "2026-12-13")?.requests).toBe(1);
  });

  it("put a dot's post on the day it went up", () => {
    const days = chartDays(now, LA, [], [new Date("2026-12-08T18:00:00.000Z"), new Date("2026-12-12T18:00:00.000Z"), new Date("2026-12-12T19:00:00.000Z")]);
    expect(days.filter((day) => day.posts > 0).map((day) => [day.label, day.posts])).toEqual([
      ["Dec 8", 1],
      ["Dec 12", 2],
    ]);
  });

  it("leave out what is older than the chart, and today is in it", () => {
    const days = chartDays(now, LA, [new Date("2026-11-25T07:59:00.000Z"), new Date("2026-11-25T08:00:00.000Z"), now], [new Date("2026-10-01T12:00:00.000Z")]);
    // 11:59 PM on 24 November in Los Angeles is the day before the chart begins.
    expect(days[0].requests).toBe(1);
    expect(days[27].requests).toBe(1);
    expect(days.reduce((sum, day) => sum + day.requests, 0)).toBe(2);
    expect(days.every((day) => day.posts === 0)).toBe(true);
  });

  it("count the day the clocks change as one day", () => {
    // Clocks go back in Los Angeles on 1 November 2026: that day has 25 hours.
    const days = chartDays(new Date("2026-11-10T20:00:00.000Z"), LA, [new Date("2026-11-01T07:30:00.000Z"), new Date("2026-11-02T07:30:00.000Z")], []);
    expect(days.map((day) => day.day)).toContain("2026-11-01");
    expect(new Set(days.map((day) => day.day)).size).toBe(28);
    expect(days.find((day) => day.day === "2026-11-01")?.requests).toBe(2);
  });

  it("are read from a moment before the first day begins, in every time zone", () => {
    for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago", LA, "UTC"]) {
      const first = chartDays(now, zone, [], [])[0].day;
      // The first day begins at the earliest 14 hours before that day by the world clock.
      expect(chartFrom(now).getTime()).toBeLessThan(new Date(`${first}T00:00:00.000Z`).getTime() - 14 * 3_600_000);
    }
  });
});

describe("a day's bar", () => {
  it("is tallest on the busiest day, and none where nothing was asked", () => {
    expect(barPixels(6, 6)).toBe(RESULTS.barPixels);
    expect(barPixels(3, 6)).toBe(RESULTS.barPixels / 2);
    expect(barPixels(0, 6)).toBe(0);
    expect(barPixels(0, 0)).toBe(0);
  });
  it("can still be seen for one request beside a very busy day", () => {
    expect(barPixels(1, 200)).toBe(4);
  });
});

describe("the day of a post in the list", () => {
  it("is written without its year in this year, on her own clock", () => {
    expect(dayLabel("2026-12-12")).toBe("Dec 12");
    expect(postDay(new Date("2026-12-13T07:00:00.000Z"), now, LA)).toBe("Dec 12");
  });
  it("names the year of an older one", () => {
    expect(postDay(new Date("2025-12-30T20:00:00.000Z"), now, LA)).toBe("Dec 30, 2025");
  });
});

describe("the words of the page", () => {
  it("are the plan's", () => {
    expect(RESULT_WORDS.title).toBe("Post results");
    expect(RESULT_WORDS.chartTitle(28)).toBe("Requests · last 28 days");
    expect(RESULT_WORDS.requests(1)).toBe("1 request");
    expect(RESULT_WORDS.requests(11)).toBe("11 requests");
  });
  it("say a day and the whole chart for someone who cannot see it", () => {
    expect(RESULT_WORDS.daySaid("Dec 12", 3, 1)).toBe("Dec 12: 3 requests, 1 post");
    expect(RESULT_WORDS.daySaid("Dec 13", 0, 0)).toBe("Dec 13: 0 requests");
    // Each day with a request or a post is named, so two charts with the same total do not sound alike.
    expect(RESULT_WORDS.chartSaid(28, 4, [RESULT_WORDS.daySaid("Dec 8", 1, 1), RESULT_WORDS.daySaid("Dec 12", 3, 0), RESULT_WORDS.daySaid("Dec 14", 0, 2)])).toBe("Last 28 days: 4 requests. Dec 8: 1 request, 1 post. Dec 12: 3 requests. Dec 14: 0 requests, 2 posts.");
    expect(RESULT_WORDS.chartSaid(28, 0, [])).toBe("Last 28 days: 0 requests.");
  });
});

// Part 2: the numbers under each post.

describe("the line under a post", () => {
  it("is the plan's", () => {
    expect(resultLine({ views: 320, opens: 32, requests: 3, newRequests: 0 })).toBe("320 views · 32 opened your page (10%) · 3 requests");
    expect(resultLine({ views: 410, opens: 21, requests: 1, newRequests: 0 })).toBe("410 views · 21 opened your page (5%) · 1 request");
  });
  it("also says how many requests came from new people, while there are some (R14)", () => {
    expect(resultLine({ views: 320, opens: 32, requests: 3, newRequests: 2 })).toBe("320 views · 32 opened your page (10%) · 3 requests · 2 from new people");
    expect(resultLine({ views: 320, opens: 32, requests: 3, newRequests: 1 })).toBe("320 views · 32 opened your page (10%) · 3 requests · 1 from a new person");
  });
  it("is not there while all three numbers are zero: never \"0 views\" (R12)", () => {
    expect(resultLine({ views: 0, opens: 0, requests: 0, newRequests: 0 })).toBeNull();
  });
  it("is there once one of them is counted, and writes a single one as one", () => {
    expect(resultLine({ views: 1, opens: 0, requests: 0, newRequests: 0 })).toBe("1 view · 0 opened your page · 0 requests");
    // A quick press can come before the one-second view.
    expect(resultLine({ views: 0, opens: 1, requests: 0, newRequests: 0 })).toBe("0 views · 1 opened your page · 0 requests");
    expect(resultLine({ views: 1200, opens: 3, requests: 0, newRequests: 0 })).toBe("1,200 views · 3 opened your page (under 1%) · 0 requests");
  });
});

describe("the share of views that opened her page", () => {
  it("is a whole percent of the views", () => {
    expect(openShare(320, 32)).toBe("10%");
    expect(openShare(3, 1)).toBe("33%");
    expect(openShare(4, 4)).toBe("100%");
  });
  it("is left out without a view, without a press, and where presses outnumber views", () => {
    expect(openShare(0, 0)).toBeNull();
    expect(openShare(0, 2)).toBeNull();
    expect(openShare(10, 0)).toBeNull();
    expect(openShare(1, 2)).toBeNull();
  });
});

describe("how long things count", () => {
  const at = new Date("2026-12-22T21:00:00.000Z");
  it("a post for its first 7 days (R10)", () => {
    expect(COUNTING.days).toBe(7);
    expect(countedSince(at).toISOString()).toBe("2026-12-15T21:00:00.000Z");
  });
  it("a press for 30 minutes (R3)", () => {
    expect(COUNTING.pressMinutes).toBe(30);
    expect(pressedSince(at).toISOString()).toBe("2026-12-22T20:30:00.000Z");
  });
  it("and a host needs 5 followers to be shown numbers per post (R8)", () => {
    expect(COUNTING.followersNeeded).toBe(5);
  });
});
