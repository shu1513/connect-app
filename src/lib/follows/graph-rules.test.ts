import { describe, expect, it } from "vitest";
import { PEOPLE_WORDS } from "@/lib/home/people-words";
import { dayOf } from "@/lib/home/rules";
import { markedEnglish } from "@/lib/home/translated";
import { endSide, followerGraph, followerLine, followerLineSaid, graphDaySaid, graphPoints, graphSaid, graphSaidIn, graphTitleSaid, GRAPH, GRAPH_WORDS, hasFollowerGraph, type FollowSpan } from "./graph-rules";

const LA = "America/Los_Angeles";
// Tuesday 22 December 2026, 1 PM in Los Angeles: the graph runs from 23 November to 22 December.
const now = new Date("2026-12-22T21:00:00.000Z");
// An hour of a December day in Los Angeles (8 hours behind UTC).
const la = (day: string, hour = 12) => new Date(new Date(`${day}T00:00:00.000Z`).getTime() + (hour + 8) * 3_600_000);
const span = (from: string, until: string | null = null): FollowSpan => ({ from: la(from), until: until ? la(until) : null });
const numbers = (steady: number, moving: FollowSpan[]) => followerGraph(now, LA, steady, moving);
const on = (graph: ReturnType<typeof followerGraph>, day: string) => graph.days.find((one) => one.day === day)?.followers;

describe("the followers graph, day by day", () => {
  it("holds the 30 days of the requests chart, the oldest first", () => {
    const graph = numbers(0, []);
    expect(graph.days).toHaveLength(30);
    expect(graph.days[0]).toEqual({ day: "2026-11-23", label: "Nov 23", followers: 0 });
    expect(graph.days.at(-1)?.day).toBe("2026-12-22");
  });

  it("counts a follow from the day it began, and up to the day before it ended (F6)", () => {
    const graph = numbers(0, [span("2026-12-12", "2026-12-15")]);
    expect(on(graph, "2026-12-11")).toBe(0);
    expect(on(graph, "2026-12-12")).toBe(1);
    expect(on(graph, "2026-12-14")).toBe(1);
    expect(on(graph, "2026-12-15")).toBe(0);
  });

  it("says for today the number of people who follow her right now", () => {
    // 118 from long ago, one who followed this morning, one who unfollowed this morning.
    const graph = numbers(118, [span("2026-12-22"), span("2026-12-01", "2026-12-22")]);
    expect(graph.days.at(-1)?.followers).toBe(119);
    expect(on(graph, "2026-12-21")).toBe(119);
    expect(on(graph, "2026-12-01")).toBe(119);
    expect(on(graph, "2026-11-30")).toBe(118);
  });

  it("writes a day as the rest of the app does (`dayOf`), in zones far from each other", () => {
    for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago", "Asia/Kolkata", LA]) {
      const moment = new Date("2026-12-12T10:30:00.000Z");
      const graph = followerGraph(now, zone, 0, [{ from: moment, until: null }]);
      expect(graph.days.find((one) => one.day === dayOf(moment, zone))?.followers).toBe(1);
      expect(graph.days.filter((one) => one.followers === 0).every((one) => one.day < dayOf(moment, zone))).toBe(true);
    }
  });

  it("puts a follow on the day of her own clock", () => {
    // 11 PM on 11 December in Los Angeles is already the 12th in UTC.
    const graph = numbers(0, [{ from: new Date("2026-12-12T07:00:00.000Z"), until: null }]);
    expect(on(graph, "2026-12-11")).toBe(1);
    expect(on(graph, "2026-12-10")).toBe(0);
  });

  it("leaves out a follow that began and ended in the same moment (\"Don't follow\" after a call) or on the same day", () => {
    const moment = la("2026-12-10");
    const graph = numbers(5, [{ from: moment, until: moment }, { from: la("2026-12-11", 9), until: la("2026-12-11", 17) }]);
    expect(graph.days.every((day) => day.followers === 5)).toBe(true);
    expect(graph.before).toBe(5);
  });

  it("counts for the day before the first day whoever followed by then and had not left (F5)", () => {
    const graph = numbers(100, [
      span("2026-11-20"), // followed before the graph: counts before and on every day
      span("2026-11-22", "2026-12-01"), // there before, left inside
      span("2026-11-23"), // followed on the first day: gained
      span("2026-11-10", "2026-11-22"), // left the day before the first day: neither
      span("2026-11-10", "2026-11-23"), // left on the first day: there before, not on the first day
    ]);
    expect(graph.before).toBe(103);
    expect(on(graph, "2026-11-23")).toBe(103);
    expect(on(graph, "2026-12-01")).toBe(102);
  });
});

describe("the line under the graph", () => {
  it("says today's number and nothing else, whether it went up or down (the founder, 23 December 2026)", () => {
    expect(followerLine(numbers(118, [...Array.from({ length: 10 }, () => span("2026-12-05"))]))).toBe("128 followers");
    expect(followerLine(numbers(125, [span("2026-11-01", "2026-12-03"), span("2026-11-01", "2026-12-04"), span("2026-11-01", "2026-12-20")]))).toBe("125 followers");
  });
  it("says the same when it is the one it was, also after ups and downs", () => {
    expect(followerLine(numbers(128, []))).toBe("128 followers");
    expect(followerLine(numbers(127, [span("2026-12-05"), span("2026-11-01", "2026-12-10")]))).toBe("128 followers");
  });
  it("writes one follower as one", () => {
    expect(followerLine(numbers(0, [span("2026-12-05")]))).toBe("1 follower");
  });
});

describe("whether there is a graph at all (F7)", () => {
  it("none for a host whose number was zero on every day", () => {
    expect(hasFollowerGraph(numbers(0, []))).toBe(false);
    expect(hasFollowerGraph(numbers(0, [span("2026-10-01", "2026-11-01")]))).toBe(false);
  });
  it("one for a host with followers and no change, and for one who lost her last follower yesterday", () => {
    expect(hasFollowerGraph(numbers(50, []))).toBe(true);
    const lost = numbers(0, [span("2026-11-01", "2026-12-21")]);
    expect(hasFollowerGraph(lost)).toBe(true);
    expect(lost.days.at(-1)?.followers).toBe(0);
  });
});

describe("the drawing", () => {
  it("runs from left to right between her lowest and her highest number", () => {
    const graph = numbers(118, [...Array.from({ length: 10 }, () => span("2026-12-22"))]);
    const points = graphPoints(graph.days);
    expect(points).toHaveLength(30);
    // Each day in the middle of its 30th of the width, as the bars of the requests chart are.
    // (To the hundredth, as the drawing writes it.)
    const hundredth = (x: number) => Math.round(x * 100) / 100;
    expect(points[0]).toEqual({ x: hundredth(GRAPH.width / 60), y: GRAPH.height - GRAPH.pad });
    expect(points.at(-1)).toEqual({ x: hundredth(GRAPH.width - GRAPH.width / 60), y: GRAPH.pad });
  });
  it("writes the number at an end over the line, or under it where the line beside it is higher", () => {
    const rising = graphPoints(numbers(118, [span("2026-11-24"), span("2026-12-21")]).days);
    expect(endSide(rising, "first")).toBe("under");
    expect(endSide(rising, "last")).toBe("over");
    const falling = graphPoints(numbers(118, [span("2026-11-01", "2026-11-24"), span("2026-11-01", "2026-12-21")]).days);
    expect(endSide(falling, "first")).toBe("over");
    expect(endSide(falling, "last")).toBe("under");
    expect(endSide(graphPoints(numbers(50, []).days), "first")).toBe("over");
  });
  it("is a flat line in the middle when nothing changed", () => {
    expect(graphPoints(numbers(50, []).days).every((point) => point.y === GRAPH.height / 2)).toBe(true);
  });
  it("is said in words for someone who cannot see it", () => {
    const graph = numbers(118, [...Array.from({ length: 10 }, () => span("2026-12-05")), span("2026-11-01", "2026-11-27")]);
    expect(graphSaid(graph.days)).toBe("Followers, last 30 days: from 119 on Nov 23 to 128 on Dec 22. Lowest 118, highest 128. Nov 27: 118. Dec 5: 128.");
    expect(graphSaid(numbers(50, []).days)).toBe("Followers, last 30 days: from 50 on Nov 23 to 50 on Dec 22. Lowest 50, highest 50.");
  });
});

describe("the graph's words in a person's language (plans/171, part 3, piece 3t)", () => {
  const graph = numbers(118, [...Array.from({ length: 10 }, () => span("2026-12-05")), span("2026-11-01", "2026-11-27")]);
  const day = graph.days.find((one) => one.day === "2026-12-12")!;

  it("in English they read as they always did, under their older names too", () => {
    expect([graphTitleSaid(PEOPLE_WORDS, 30, "en"), graphTitleSaid(PEOPLE_WORDS, 1, "en")]).toEqual(["Followers · last 30 days", "Followers · last 1 day"]);
    expect(graphDaySaid(PEOPLE_WORDS, day, "en")).toBe("Dec 12: 128 followers");
    expect(graphDaySaid(PEOPLE_WORDS, { ...day, followers: 1 }, "en")).toBe("Dec 12: 1 follower");
    expect(followerLineSaid(PEOPLE_WORDS, graph, "en")).toBe("128 followers");
    expect(graphSaidIn(PEOPLE_WORDS, graph.days, "en")).toBe(graphSaid(graph.days));
    // A number of followers is written plainly, as it always was: no comma in a thousand.
    const many = numbers(1280, []);
    expect(graphSaidIn(PEOPLE_WORDS, many.days, "en")).toBe("Followers, last 30 days: from 1280 on Nov 23 to 1280 on Dec 22. Lowest 1280, highest 1280.");
    expect([graphDaySaid(PEOPLE_WORDS, many.days[0], "en"), followerLineSaid(PEOPLE_WORDS, many, "en")]).toEqual(["Nov 23: 1280 followers", "1280 followers"]);
    expect([GRAPH_WORDS.title(30), GRAPH_WORDS.none, GRAPH_WORDS.daySaid(day)]).toEqual(["Followers · last 30 days", "Nobody follows you yet.", "Dec 12: 128 followers"]);
  });

  // A made-up translation, with its blanks in another order.
  const made = {
    ...PEOPLE_WORDS,
    followers: "{followers, plural, one {{followers} Follower} other {{followers} Follower}}",
    graphTitle: "{days, plural, one {Letzter Tag · Follower} other {Letzte # Tage · Follower}}",
    graphDay: "{followers, plural, one {{followers} Follower} other {{followers} Follower}} am {day}",
    graphSaid: "{days, plural, one {Follower, letzter Tag: am {lastDay} {last}, am {firstDay} {first}. Höchstens {highest}, mindestens {lowest}.} other {Follower, letzte # Tage: am {lastDay} {last}, am {firstDay} {first}. Höchstens {highest}, mindestens {lowest}.}}",
    graphChange: "{followers} ({day}).",
  } as unknown as typeof PEOPLE_WORDS;

  it("a translated sentence is filled in its own order, with the day written the reader's way", () => {
    expect(graphTitleSaid(made, 30, "de")).toBe("Letzte 30 Tage · Follower");
    expect(graphDaySaid(made, day, "de")).toBe("128 Follower am 12. Dez.");
    expect(followerLineSaid(made, graph, "de")).toBe("128 Follower");
    expect(graphSaidIn(made, graph.days, "de")).toBe("Follower, letzte 30 Tage: am 22. Dez. 128, am 23. Nov. 119. Höchstens 128, mindestens 118. 118 (27. Nov.). 128 (5. Dez.).");
  });

  it("while a sentence waits for its translation, its day stays English too", () => {
    const waiting = Object.fromEntries(Object.entries(PEOPLE_WORDS).map(([name, sentence]) => [name, markedEnglish(sentence)])) as unknown as typeof PEOPLE_WORDS;
    expect(graphDaySaid(waiting, day, "de")).toBe("Dec 12: 128 followers");
    expect(graphSaidIn(waiting, graph.days, "de")).toBe(graphSaid(graph.days));
    expect(graphTitleSaid(waiting, 30, "de")).toBe("Followers · last 30 days");
  });
});
