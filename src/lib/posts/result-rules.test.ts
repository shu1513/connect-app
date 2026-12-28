import { describe, expect, it } from "vitest";
import { barParts, barPixels, byMostRequests, crowdedNumber, priceMarks, chartDays, talkWords, chartFrom, customerOrder, moneysOf, orderCents, dayBegins, graphMoments, COUNTING, countedSince, dayLabel, keptFromDay, keptSince, openShare, postDay, pressedSince, resultLine, resultParts, RESULTS } from "./result-rules";
import { chartDaySaid, chartSaid, countSaid, graphDaySaid, graphTitleSaid, INSIGHTS_WORDS, priceSaid, requestsSaid } from "@/lib/home/insights-words";
import { say } from "@/lib/home/say";

// plans/161-post-results.md, part 1: the chart and the page.

const LA = "America/Los_Angeles";
// 22 December 2026, 1 PM in Los Angeles.
const now = new Date("2026-12-22T21:00:00.000Z");

describe("the chart's days", () => {
  it("are the last 30 days on her own clock, the oldest first and today last", () => {
    const days = chartDays(now, LA, [], []);
    expect(days).toHaveLength(30);
    expect(RESULTS.chartDays).toBe(30);
    expect(days[0]).toEqual({ day: "2026-11-23", label: "Nov 23", requests: 0, posts: 0, fromPosts: 0 });
    expect(days[29]).toEqual({ day: "2026-12-22", label: "Dec 22", requests: 0, posts: 0, fromPosts: 0 });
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
    const days = chartDays(now, LA, [new Date("2026-11-23T07:59:00.000Z"), new Date("2026-11-23T08:00:00.000Z"), now], [new Date("2026-10-01T12:00:00.000Z")]);
    // 11:59 PM on 22 November in Los Angeles is the day before the chart begins.
    expect(days[0].requests).toBe(1);
    expect(days[29].requests).toBe(1);
    expect(days.reduce((sum, day) => sum + day.requests, 0)).toBe(2);
    expect(days.every((day) => day.posts === 0)).toBe(true);
  });

  it("count the day the clocks change as one day", () => {
    // Clocks go back in Los Angeles on 1 November 2026: that day has 25 hours.
    const days = chartDays(new Date("2026-11-10T20:00:00.000Z"), LA, [new Date("2026-11-01T07:30:00.000Z"), new Date("2026-11-02T07:30:00.000Z")], []);
    expect(days.map((day) => day.day)).toContain("2026-11-01");
    expect(new Set(days.map((day) => day.day)).size).toBe(30);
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
    expect(INSIGHTS_WORDS.title).toBe("Insights");
    expect(say(INSIGHTS_WORDS.chartTitle, { days: 30 }, "en")).toBe("Requests · last 30 days");
    expect(countSaid("requests", 1)).toBe("1 request");
    expect(countSaid("requests", 11)).toBe("11 requests");
  });
  it("say a day and the whole chart for someone who cannot see it", () => {
    expect(chartDaySaid("2026-12-12", 3, 1)).toBe("Dec 12: 3 requests, 1 post");
    expect(chartDaySaid("2026-12-13", 0, 0)).toBe("Dec 13: 0 requests");
    // Each day with a request or a post is named, so two charts with the same total do not sound alike.
    // (The chart's 30 days, 24 November to 23 December, with what three of them hold.)
    const thirty = (held: Record<string, { requests: number; posts: number }>) =>
      Array.from({ length: 30 }, (_, at) => {
        const day = new Date(Date.UTC(2026, 10, 24 + at)).toISOString().slice(0, 10);
        return { day, ...(held[day] ?? { requests: 0, posts: 0 }) };
      });
    expect(chartSaid(thirty({ "2026-12-08": { requests: 1, posts: 1 }, "2026-12-12": { requests: 3, posts: 0 }, "2026-12-14": { requests: 0, posts: 2 } }))).toBe("Last 30 days: 4 requests. Dec 8: 1 request, 1 post. Dec 12: 3 requests. Dec 14: 0 requests, 2 posts.");
    expect(chartSaid(thirty({}))).toBe("Last 30 days: 0 requests.");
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

describe("part 5: the one graph", () => {
  it("a day's requests from a post are that day's, and never more than the day has", () => {
    const asked = [new Date("2026-12-12T20:00:00.000Z"), new Date("2026-12-12T21:00:00.000Z"), new Date("2026-12-13T20:00:00.000Z")];
    const days = chartDays(now, LA, asked, [], new Map([["2026-12-12", 1], ["2026-12-13", 5], ["2026-12-14", 2], ["2026-10-01", 9]]));
    const of = (day: string) => days.find((one) => one.day === day)!;
    expect([of("2026-12-12").requests, of("2026-12-12").fromPosts]).toEqual([2, 1]);
    // Her clock changed between the counting and the reading: the day shows what it has, not what was counted.
    expect([of("2026-12-13").requests, of("2026-12-13").fromPosts]).toEqual([1, 1]);
    expect([of("2026-12-14").requests, of("2026-12-14").fromPosts]).toEqual([0, 0]);
    expect(days.reduce((sum, day) => sum + day.fromPosts, 0)).toBe(2);
    // Without the numbers (the switch is off, or she has four followers) no day has any.
    expect(chartDays(now, LA, asked, []).every((day) => day.fromPosts === 0)).toBe(true);
  });

  it("a bar's height is worked out once and shared: each colour that has a request gets at least one pixel", () => {
    expect(barParts(0, 0, 6)).toEqual({ whole: 0, warm: 0 });
    expect(barParts(6, 0, 6)).toEqual({ whole: RESULTS.barPixels, warm: 0 });
    expect(barParts(6, 6, 6)).toEqual({ whole: RESULTS.barPixels, warm: RESULTS.barPixels });
    expect(barParts(6, 3, 6)).toEqual({ whole: RESULTS.barPixels, warm: RESULTS.barPixels / 2 });
    // One of 200 from a post, and 199 of 200: neither colour vanishes.
    expect(barParts(200, 1, 200)).toEqual({ whole: RESULTS.barPixels, warm: 1 });
    expect(barParts(200, 199, 200)).toEqual({ whole: RESULTS.barPixels, warm: RESULTS.barPixels - 1 });
    // The smallest bar there is, with both colours.
    expect(barParts(2, 1, 400)).toEqual({ whole: 4, warm: 2 });
    for (const [requests, fromPosts, most] of [[1, 1, 300], [3, 1, 300], [3, 2, 300], [7, 3, 9]]) {
      const { whole, warm } = barParts(requests, fromPosts, most);
      expect([warm >= 1, fromPosts === requests || whole - warm >= 1]).toEqual([true, true]);
    }
  });

  it("a number of three digits beside another day's requests has no room on a phone, nor two of two digits side by side; alone, or beside one digit, a number has", () => {
    const counts = [0, 120, 130, 0, 250, 0, 99, 98, 7, 100];
    expect(counts.map((_, index) => crowdedNumber(counts, index))).toEqual([false, true, true, false, false, false, true, true, false, true]);
    const tens = [12, 5, 14, 0, 10, 10, 3, 99, 100, 0, 11];
    expect(tens.map((_, index) => crowdedNumber(tens, index))).toEqual([false, false, false, false, true, true, false, true, true, false, false]);
  });

  it("the numbers per day are kept 35 days by the calendar, a price change 35 days to the moment", () => {
    expect(keptFromDay(new Date("2026-12-22T23:59:00.000Z"))).toBe("2026-11-17");
    expect(keptFromDay(new Date("2026-12-23T00:00:00.000Z"))).toBe("2026-11-18");
    // The graph's first day, in any time zone, is well inside what is kept.
    for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago", LA]) expect(chartDays(now, zone, [], [])[0].day > keptFromDay(now)).toBe(true);
    expect(keptSince(now).toISOString()).toBe("2026-11-17T21:00:00.000Z");
  });

  it('"Most requests": her posts of the 30 days, the most requests first, the newer of two first, the ones without a request after them', () => {
    const post = (id: string, at: string, requests: number) => ({ id, at: new Date(at), requests });
    const posts = [post("new-none", "2026-12-21T18:00:00.000Z", 0), post("six", "2026-12-12T18:00:00.000Z", 6), post("two-older", "2026-12-05T18:00:00.000Z", 2), post("two-newer", "2026-12-15T18:00:00.000Z", 2), post("old-none", "2026-12-01T18:00:00.000Z", 0), post("before", "2026-11-22T18:00:00.000Z", 40)];
    const shown = new Set(chartDays(now, LA, [], []).map((day) => day.day));
    expect(byMostRequests(posts, shown, LA).map((one) => one.id)).toEqual(["six", "two-newer", "two-older", "new-none", "old-none"]);
    // A post of the graph's first day by her clock belongs to it; one of the evening before does not, nor one of the
    // day after the graph's last (the page was asked for a moment before midnight).
    expect(byMostRequests([post("first", "2026-11-23T08:00:00.000Z", 1), post("eve", "2026-11-23T07:59:00.000Z", 9), post("last", "2026-12-23T07:59:00.000Z", 2), post("tomorrow", "2026-12-23T08:00:00.000Z", 9)], shown, LA).map((one) => one.id)).toEqual(["last", "first"]);
    // Ordered before the cut to 30: the best post may be the oldest of 40.
    const many = Array.from({ length: 40 }, (_, index) => post(`p${index}`, new Date(now.getTime() - index * 3_600_000).toISOString(), index === 39 ? 3 : 0));
    const ordered = byMostRequests(many, shown, LA);
    expect([ordered.length, ordered[0].id]).toEqual([RESULTS.listed, "p39"]);
  });

  it("a post in the list: the requests to stand out, the views under them, and a line with nothing to say is left out", () => {
    expect(resultParts({ views: 540, opens: 61, requests: 6, newRequests: 4 })).toEqual({ requests: "6 requests · 4 from new people", views: "540 views · 61 opened your page (11%)" });
    expect(resultParts({ views: 540, opens: 61, requests: 1, newRequests: 1 })).toEqual({ requests: "1 request · 1 from a new person", views: "540 views · 61 opened your page (11%)" });
    expect(resultParts({ views: 12, opens: 0, requests: 0, newRequests: 0 })).toEqual({ requests: null, views: "12 views · 0 opened your page" });
    expect(resultParts({ views: 0, opens: 0, requests: 2, newRequests: 0 })).toEqual({ requests: "2 requests", views: null });
    expect(resultParts({ views: 0, opens: 0, requests: 0, newRequests: 0 })).toEqual({ requests: null, views: null });
  });

  it("the words: the heading, the two totals beside the requests, the two orders, a day under the pointer and the bars read aloud", () => {
    expect(graphTitleSaid(30)).toBe("Last 30 days");
    expect([countSaid("fromPosts", 14), countSaid("fromPosts", 1)]).toEqual(["14 from posts", "1 from a post"]);
    expect([countSaid("fromNow", 6), countSaid("fromNow", 1)]).toEqual(["6 from Available now", "1 from Available now"]);
    expect([INSIGHTS_WORDS.orderMost, INSIGHTS_WORDS.orderNewest]).toEqual(["Most requests", "Newest"]);
    expect(graphDaySaid("2026-12-12", 120, 3, 2)).toBe("Dec 12: 120 followers, 3 requests, 2 from posts");
    expect(graphDaySaid("2026-12-13", 1, 1, 1)).toBe("Dec 13: 1 follower, 1 request, 1 from a post");
    // Only the parts that are drawn, and never "0 requests": a day without a request says its followers, or nothing.
    expect(graphDaySaid("2026-12-14", 120, 0, 0)).toBe("Dec 14: 120 followers");
    expect(graphDaySaid("2026-12-14", null, 2, 0)).toBe("Dec 14: 2 requests");
    expect(graphDaySaid("2026-12-14", null, 0, 0)).toBeNull();
    const days = [{ day: "2026-12-11", requests: 0, fromPosts: 0 }, { day: "2026-12-12", requests: 3, fromPosts: 2 }, { day: "2026-12-13", requests: 1, fromPosts: 0 }];
    expect(requestsSaid(4, 2, 1, days)).toBe("Requests, last 3 days: 4, 2 from posts, 1 from Available now. Dec 12: 3 requests, 2 from posts. Dec 13: 1 request.");
    // (This case had a graph of one day, which read "last 1 days". The graph always holds 30 days, and since piece 3u
    // of plans/171 the sentence counts its days itself, so the case is given two days: nothing a host reads changed.)
    expect(requestsSaid(1, 0, 0, [{ day: "2026-12-12", requests: 0, fromPosts: 0 }, { day: "2026-12-13", requests: 1, fromPosts: 0 }])).toBe("Requests, last 2 days: 1. Dec 13: 1 request.");
  });

  it("a change of her price: the last two of the graph's days, the earlier first, on the day of its moment on her clock; never from or to zero", () => {
    const shown = new Set(chartDays(now, LA, [], []).map((day) => day.day));
    const change = (at: string, was: number, to: number) => ({ changedAt: new Date(at), wasPer15Cents: was, nowPer15Cents: to });
    const marks = priceMarks([change("2026-12-20T18:00:00.000Z", 3000, 3500), change("2026-12-05T18:00:00.000Z", 2500, 3000), change("2026-12-01T18:00:00.000Z", 2000, 2500), change("2026-11-22T18:00:00.000Z", 1000, 2000)], shown, LA);
    expect(marks.map((mark) => `${mark.day} ${mark.wasPer15Cents}>${mark.nowPer15Cents}`)).toEqual(["2026-12-05 2500>3000", "2026-12-20 3000>3500"]);
    // Up at 9 AM and back at noon: both are kept, side by side under that day.
    expect(priceMarks([change("2026-12-10T17:00:00.000Z", 2500, 3000), change("2026-12-10T20:00:00.000Z", 3000, 2500)], shown, LA).map((mark) => mark.day)).toEqual(["2026-12-10", "2026-12-10"]);
    // The day is by her clock of now: 11 PM on the 9th in Los Angeles is the 10th in New York.
    expect(priceMarks([change("2026-12-10T07:00:00.000Z", 2500, 3000)], shown, LA)[0].day).toBe("2026-12-09");
    expect(priceMarks([change("2026-12-10T07:00:00.000Z", 2500, 3000)], shown, "America/New_York")[0].day).toBe("2026-12-10");
    // Never "free", never a change that changed nothing, and nothing from before the graph's first day or after its last.
    expect(priceMarks([change("2026-12-10T18:00:00.000Z", 0, 2500), change("2026-12-11T18:00:00.000Z", 2500, 0), change("2026-12-12T18:00:00.000Z", 2500, 2500), change("2026-11-23T07:59:00.000Z", 2000, 2500), change("2026-12-23T08:00:00.000Z", 2000, 2500)], shown, LA)).toEqual([]);
    expect(priceSaid({ day: "2026-12-05", was: "$50.00", now: "$60.00", minutes: 30 }).line).toBe("Dec 5 · $50.00 → $60.00 for 30 minutes");
    expect(priceSaid({ day: "2026-12-05", was: "$50.00", now: "$60.00", minutes: 60 }).said).toBe("Dec 5: your price changed from $50.00 to $60.00 for 1 hour");
  });
});

describe("part 6: the moment a day of the graph begins on her clock", () => {
  it("midnight on that clock, in winter and in summer", () => {
    expect(dayBegins("2026-11-26", "America/Los_Angeles").toISOString()).toBe("2026-11-26T08:00:00.000Z");
    expect(dayBegins("2026-07-01", "America/Los_Angeles").toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(dayBegins("2026-11-26", "UTC").toISOString()).toBe("2026-11-26T00:00:00.000Z");
  });
  it("on clocks far ahead and far behind, and one that is a quarter of an hour off", () => {
    expect(dayBegins("2026-11-26", "Pacific/Kiritimati").toISOString()).toBe("2026-11-25T10:00:00.000Z");
    expect(dayBegins("2026-11-26", "Pacific/Pago_Pago").toISOString()).toBe("2026-11-26T11:00:00.000Z");
    expect(dayBegins("2026-11-26", "Asia/Kathmandu").toISOString()).toBe("2026-11-25T18:15:00.000Z");
  });
  it("the day after the last day begins where the last day ends, also on the day the clocks change", () => {
    // 1 November 2026: the clocks go back in Los Angeles, and the day is 25 hours long.
    expect(dayBegins("2026-11-02", "America/Los_Angeles").getTime() - dayBegins("2026-11-01", "America/Los_Angeles").getTime()).toBe(25 * 60 * 60_000);
  });
});

describe("part 6: the time talked, over the graph", () => {
  it("is said in hours and minutes, to the nearest minute", () => {
    expect(talkWords(45 * 60)).toBe("45 minutes");
    expect(talkWords(60 * 60)).toBe("1 hour");
    expect(talkWords(61 * 60)).toBe("1 hour 1 minute");
    expect(talkWords(9.5 * 3600)).toBe("9 hours 30 minutes");
    expect(talkWords(60)).toBe("1 minute");
    // 59 minutes and 40 seconds is an hour, not "60 minutes".
    expect(talkWords(59 * 60 + 40)).toBe("1 hour");
    expect(talkWords(1234 * 3600)).toBe("1,234 hours");
  });

  it("is not said for less than half a minute, and never as nothing", () => {
    expect(talkWords(0)).toBeNull();
    expect(talkWords(29)).toBeNull();
    expect(talkWords(30)).toBe("1 minute");
    expect(talkWords(-5)).toBeNull();
  });
});

describe("her customers of the graph's days (part 7)", () => {
  const ana = { id: "a", name: "Ana", cents: 28350, seconds: 7200 };
  const ben = { id: "b", name: "Ben", cents: 18900, seconds: 13200 };
  const cho = { id: "c", name: "Chloe", cents: 18900, seconds: 5400 };
  const dan = { id: "d", name: "Dan", cents: 0, seconds: 5400 };

  it("puts them by what she earned, or by the time talked; the other number decides between two who are level, then the name", () => {
    expect(customerOrder([dan, cho, ben, ana], "earned").map((one) => one.name)).toEqual(["Ana", "Ben", "Chloe", "Dan"]);
    expect(customerOrder([dan, cho, ben, ana], "time").map((one) => one.name)).toEqual(["Ben", "Ana", "Chloe", "Dan"]);
    expect(customerOrder([{ ...ben, name: "Zed" }, ben], "earned").map((one) => one.name)).toEqual(["Ben", "Zed"]);
  });
  it("puts two of one name and the same numbers in one order, whichever way they came", () => {
    const twin = { ...ben, id: "z" };
    for (const by of ["earned", "time"] as const) {
      expect(customerOrder([twin, ben], by).map((one) => one.id)).toEqual(["b", "z"]);
      expect(customerOrder([ben, twin], by).map((one) => one.id)).toEqual(["b", "z"]);
    }
  });
  it("changes nothing of the list it was given", () => {
    const given = [dan, ana];
    customerOrder(given, "earned");
    expect(given).toEqual([dan, ana]);
  });
  // plans/182, part 12. Tom's price was in Australian dollars and is in US dollars now: people paid him in both.
  it("orders a host's two moneys without ever adding or comparing them: the money of his price today first, then the other", () => {
    const eve = { id: "e", name: "Eve", cents: 8000, otherCents: [0], seconds: 600 };
    const fay = { id: "f", name: "Fay", cents: 8000, otherCents: [4000], seconds: 300 };
    // Gus paid a great deal in the other money alone: no exchange rate says how much that is in US dollars, so he comes after everyone who paid in them.
    const gus = { id: "g", name: "Gus", cents: 0, otherCents: [900000], seconds: 9000 };
    const hal = { id: "h", name: "Hal", cents: 100, otherCents: [0], seconds: 60 };
    const ian = { id: "i", name: "Ian", cents: 0, otherCents: [5000], seconds: 60 };
    expect(customerOrder([ian, hal, gus, fay, eve], "earned").map((one) => one.name)).toEqual(["Fay", "Eve", "Hal", "Gus", "Ian"]);
    // By time, the money decides only between two who talked as long.
    expect(customerOrder([ian, hal, gus, fay, eve], "time").map((one) => one.name)).toEqual(["Gus", "Eve", "Fay", "Hal", "Ian"]);
    // Someone with no other amounts written down has none: the same as nothing in each.
    expect(customerOrder([{ ...eve, otherCents: undefined }, fay], "earned").map((one) => one.name)).toEqual(["Fay", "Eve"]);
    expect(customerOrder([{ ...eve, otherCents: undefined, name: "Zoe" }, eve], "earned").map((one) => one.name)).toEqual(["Eve", "Zoe"]);
  });
  it("reads every person's amounts in one order of moneys, the money of his price today first", () => {
    const eve = [{ currency: "aud", cents: 4000 }];
    const fay = [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }];
    const moneys = moneysOf([eve, fay, []], "usd");
    expect(moneys).toEqual(["usd", "aud"]);
    expect(moneysOf([eve, fay], "aud")).toEqual(["aud", "usd"]);
    expect([orderCents(eve, moneys), orderCents(fay, moneys), orderCents([], moneys)]).toEqual([{ cents: 0, otherCents: [4000] }, { cents: 8000, otherCents: [4000] }, { cents: 0, otherCents: [0] }]);
    // Nobody paid in the money of his price today yet: the money they did pay in is the one the order goes by.
    expect(moneysOf([eve], "usd")).toEqual(["aud"]);
    expect(orderCents(eve, ["aud"])).toEqual({ cents: 4000 });
    // A host with US dollars alone: the one number, as before, and nothing beside it. Someone she only talked with has nothing.
    expect(orderCents([{ currency: "usd", cents: 28350 }], moneysOf([[{ currency: "usd", cents: 28350 }]], "usd"))).toEqual({ cents: 28350 });
    expect(orderCents([], moneysOf([[]], "usd"))).toEqual({ cents: 0 });
  });
  it("reads the graph's days as two moments on her clock: 30 days, today included", () => {
    const now = new Date("2026-12-23T20:00:00.000Z");
    // Noon on 23 December in Los Angeles: from 24 November, midnight there, to 24 December, midnight there.
    expect(graphMoments(now, "America/Los_Angeles")).toEqual({ from: new Date("2026-11-24T08:00:00.000Z"), before: new Date("2026-12-24T08:00:00.000Z") });
    // In Tokyo it is already the 24th.
    expect(graphMoments(now, "Asia/Tokyo")).toEqual({ from: new Date("2026-11-24T15:00:00.000Z"), before: new Date("2026-12-24T15:00:00.000Z") });
    const days = chartDays(now, "America/Los_Angeles", [], []);
    expect(dayBegins(days[0].day, "America/Los_Angeles")).toEqual(graphMoments(now, "America/Los_Angeles").from);
  });
});
