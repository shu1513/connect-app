import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { insightsSaid } from "@/lib/posts/post-said";
import { betweenSides, columnUnder, fromRight, lanePlace, leftBeside } from "./from-start";
import { InsightsGraph } from "./insights-graph";
import { RowLink } from "./row-link";
import { SlideSwitch } from "./slide-switch";
import { TWO_WORD_BAR } from "./two-word-bar";
import { WeekBars } from "./week-bars";

/**
 * Plans/171, part 6 (Arabic from the right), rule 4: a place worked out from x lands on the same day, and a box
 * opens toward the inside of the page, whichever side the page starts on. Each test below turns the page.
 */

/** Seven day columns, 100 wide, after a strip of hour names 44 wide: as the browser lays them out on a page 744 wide. */
const fromTheLeft = Array.from({ length: 7 }, (_, day) => ({ left: 44 + day * 100, right: 144 + day * 100 }));
/** The same week on a page written from the right: the hour names stand at the right, the first day beside them, the last day at the left edge. */
const fromTheRight = Array.from({ length: 7 }, (_, day) => ({ left: 600 - day * 100, right: 700 - day * 100 }));

describe("the day under a pointer (the calendars of a kept time and of \"Propose another time\")", () => {
  it("a press over the third day from the start marks the third day, from the left and from the right", () => {
    // Maya: the third day is the third column from the left.
    expect(columnUnder(fromTheLeft, 44 + 250)).toBe(2);
    // Noor: the third day is the third column from the right.
    expect(columnUnder(fromTheRight, 700 - 250)).toBe(2);
    // The same spot on the screen is another day for each of them.
    expect(columnUnder(fromTheLeft, 450)).toBe(4);
    expect(columnUnder(fromTheRight, 450)).toBe(2);
  });

  it("every day is found by its own edges, the first and the last too", () => {
    for (let day = 0; day < 7; day++) {
      expect(columnUnder(fromTheLeft, fromTheLeft[day].left)).toBe(day);
      expect(columnUnder(fromTheLeft, fromTheLeft[day].right - 0.5)).toBe(day);
      expect(columnUnder(fromTheRight, fromTheRight[day].left)).toBe(day);
      expect(columnUnder(fromTheRight, fromTheRight[day].right - 0.5)).toBe(day);
    }
  });

  it("a press on the hour names beside the days is on no day", () => {
    expect(columnUnder(fromTheLeft, 20)).toBe(-1);
    expect(columnUnder(fromTheRight, 720)).toBe(-1);
    expect(columnUnder([], 20)).toBe(-1);
    expect(columnUnder([], 20, true)).toBe(-1);
  });

  it("a drag that leaves the days stays on the nearest day: the first beyond the first, the last beyond the last", () => {
    // From the left: left of everything is the first day, right of everything the last (as it always was).
    expect(columnUnder(fromTheLeft, 10, true)).toBe(0);
    expect(columnUnder(fromTheLeft, 900, true)).toBe(6);
    // From the right: the first day is the rightmost, so right of everything is the first day and left of everything the last.
    expect(columnUnder(fromTheRight, 900, true)).toBe(0);
    expect(columnUnder(fromTheRight, -30, true)).toBe(6);
    // Still inside a day, "near" changes nothing.
    expect(columnUnder(fromTheRight, 450, true)).toBe(2);
  });
});

describe("where a box opens beside what was pressed", () => {
  const button = { left: 500, right: 580 };

  it("from the left it begins at the button's left edge and runs to the right, as before", () => {
    expect(leftBeside(button, 300, 1000, 12, false)).toBe(500);
  });

  it("from the right its right edge stands at the button's right edge and it runs to the left", () => {
    const left = leftBeside(button, 300, 1000, 12, true);
    expect(left).toBe(280);
    expect(left + 300).toBe(button.right);
  });

  it("it never leaves the window on either side, in either direction", () => {
    // A button at the far edge: the box is pushed back inside.
    expect(leftBeside({ left: 900, right: 980 }, 300, 1000, 12, false)).toBe(1000 - 300 - 12);
    expect(leftBeside({ left: 20, right: 100 }, 300, 1000, 12, true)).toBe(12);
    // A box wider than the window keeps to the left edge, as before.
    expect(leftBeside(button, 1200, 1000, 12, false)).toBe(12);
    expect(leftBeside(button, 1200, 1000, 12, true)).toBe(12);
  });

  it("a press on one spot (a day's column) opens the box from that spot toward the inside", () => {
    const spot = { left: 640, right: 640 };
    expect(leftBeside(spot, 300, 1000, 12, false)).toBe(640);
    expect(leftBeside(spot, 300, 1000, 12, true)).toBe(340);
  });
});

describe("the direction is read from the page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a piece on a page written from the right says so; on any other page, and with no piece, it does not", () => {
    const node = {} as Element;
    vi.stubGlobal("getComputedStyle", () => ({ direction: "rtl" }));
    expect(fromRight(node)).toBe(true);
    vi.stubGlobal("getComputedStyle", () => ({ direction: "ltr" }));
    expect(fromRight(node)).toBe(false);
    expect(fromRight(null)).toBe(false);
  });
});

describe("a block's share of its day (the home calendar, the small week beside a request)", () => {
  it("counts from the side the day starts on, never from the left", () => {
    expect(lanePlace(0, 3)).toEqual({ insetInlineStart: "calc(0% + 1px)", width: `calc(${100 / 3}% - 2px)` });
    expect(lanePlace(1, 2)).toEqual({ insetInlineStart: "calc(50% + 1px)", width: "calc(50% - 2px)" });
    expect(Object.keys(lanePlace(1, 2))).not.toContain("left");
    expect(betweenSides("50%", 2)).toEqual({ insetInlineStart: "50%", insetInlineEnd: 2 });
    expect(Object.keys(betweenSides(1, "50%"))).toEqual(["insetInlineStart", "insetInlineEnd"]);
  });
});

describe("as drawn", () => {
  it("a slide's knob rests at the start side and travels the other way on a page written from the right", () => {
    const on = renderToStaticMarkup(createElement(SlideSwitch, { on: true, label: "Available now" }));
    const off = renderToStaticMarkup(createElement(SlideSwitch, { on: false, label: "Available now" }));
    expect(on).toContain("start-1");
    expect(on).toContain("translate-x-6 rtl:-translate-x-6");
    expect(off).toContain("start-1");
    expect(off).not.toContain("translate-x-6");
    expect(on + off).not.toMatch(/\bleft-1\b/);
  });

  it("the bar of two words rounds its outer corners and draws its line between the words by start and end", () => {
    expect(TWO_WORD_BAR.half(true, false)).toContain("rounded-s-full");
    expect(TWO_WORD_BAR.half(false, true)).toContain("rounded-e-full border-s");
    expect(TWO_WORD_BAR.half(true, false) + TWO_WORD_BAR.half(false, true)).not.toMatch(/rounded-[lr]-|border-[lr]\b/);
  });

  it("the sign at a row's end is left to the browser, which draws it turned on a page written from the right", () => {
    expect(renderToStaticMarkup(createElement(RowLink, { href: "/calls/1", label: "Open: Emma" }))).toContain('<span aria-hidden="true">›</span>');
  });

  it("seven days are a calendar and turn with the page: the small week names no direction of its own", () => {
    const week = ["M", "T", "W", "T", "F", "S", "S"].map((letter, at) => ({ day: `2026-12-${21 + at}`, letter, name: letter, open: at === 2 }));
    expect(renderToStaticMarkup(createElement(WeekBars, { handle: "olive", week }))).not.toContain("dir=");
  });

  it("a graph with time along the bottom runs from the left in every language; the words under it turn with the page", () => {
    const days = Array.from({ length: 30 }, (_, at) => ({ day: `2026-11-${String(at + 1).padStart(2, "0")}`, label: `Nov ${at + 1}`, requests: at === 4 ? 3 : 0, posts: 0, fromPosts: at === 4 ? 1 : 0 }));
    const graph = { before: 2, days: days.map((day, at) => ({ day: day.day, label: day.label, followers: 2 + at })) };
    const markup = renderToStaticMarkup(createElement(InsightsGraph, { graph, days, fromPosts: 1, fromNow: 0, prices: [{ day: days[4].day, line: "Nov 5 · $50.00 → $60.00 for 30 minutes", said: "On Nov 5 the price changed." }], followersHref: "/host/followers", said: insightsSaid("en") }));
    // The drawing, the price marks under its days and the two dates at its ends: three boxes that say "from the left".
    expect(markup.match(/dir="ltr"/g)?.length).toBe(3);
    expect(markup).toMatch(/<div class="relative" role="img"[^>]*dir="ltr"/);
    expect(markup).toMatch(/<div[^>]*dir="ltr"[^>]*data-graph-prices/);
    // The words under the graph carry no direction of their own, and their row is pulled toward its start.
    const caption = markup.slice(markup.indexOf("<figcaption"));
    expect(caption).not.toContain("dir=");
    expect(caption).toContain("-ms-[1em]");
    expect(caption).toContain("me-1");
  });
});
