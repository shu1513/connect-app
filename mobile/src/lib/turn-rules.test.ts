import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { GRAPH, graphBoxes, graphPoints } from "./insights-rules";
import { arrowSigns, boxUnder, type Direction, foldSign, laneAcross, onwardIcon, onwardSign, slopFrom } from "./turn-rules";

const SRC = path.join(__dirname, "..");
/** The three folders of the apps' calendars, graphs and home rows (plans/171, part 6, piece 6e). */
const FOLDERS = ["home", "hosting", "hosts"];
const names = FOLDERS.flatMap((folder) =>
  readdirSync(path.join(SRC, folder))
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
    .map((name) => `${folder}/${name}`),
).sort();
/** A file as the phone runs it: without what is only written for a reader. */
const code = (name: string) =>
  readFileSync(path.join(SRC, name), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

/**
 * What the phone makes of a place given from the start side (`start`, as a part of the room there is): how far the
 * thing's left edge then is from the room's left edge. From the left in English; from the right in Arabic.
 */
const leftEdge = (box: { start: `${number}%`; width: `${number}%` }, room: number, direction: Direction) => {
  const [start, width] = [(parseFloat(box.start) / 100) * room, (parseFloat(box.width) / 100) * room];
  return Math.round(direction === "rtl" ? room - start - width : start);
};

describe("the signs that point (plans/171, part 6, rule 3)", () => {
  it("a calendar's arrows are today's in English, and point the other way where the days run from the right", () => {
    expect(arrowSigns("ltr")).toEqual({ before: "‹", after: "›" });
    // (The letter stays; its line runs from the right, in which the phone draws "‹" as "›": direction-rules.ts.)
    expect(arrowSigns("rtl")).toEqual({ before: "\u200F‹", after: "\u200F›" });
  });

  it("the sign at the end of a row that is pressed whole points the way the reading goes on", () => {
    expect([onwardSign("ltr"), onwardSign("rtl")]).toEqual(["›", "\u200F›"]);
    expect([onwardIcon("ltr"), onwardIcon("rtl")]).toEqual(["chevron-forward", "chevron-back"]);
  });

  it("a folded line's sign turns; an open line's points down in every language", () => {
    expect([foldSign(false, "ltr"), foldSign(true, "ltr")]).toEqual(["▸", "▾"]);
    expect([foldSign(false, "rtl"), foldSign(true, "rtl")]).toEqual(["\u200F◂", "\u200F▾"]);
  });
});

describe("a place given as a number is counted from the start side (plans/171, part 6, rule 4)", () => {
  it("the room around a waiting number on her hours: as it always was in English, the wide side toward the day's start in Arabic", () => {
    const room = { top: 5, start: 10, end: 2, bottom: 0 };
    expect(slopFrom(room, "ltr")).toEqual({ top: 5, left: 10, right: 2, bottom: 0 });
    expect(slopFrom(room, "rtl")).toEqual({ top: 5, left: 2, right: 10, bottom: 0 });
  });

  it("calls that share an hour on the home calendar stand side by side from the day's start", () => {
    expect(laneAcross(0, 1)).toEqual({ start: "0%", width: "100%" });
    expect(laneAcross(1, 2)).toEqual({ start: "50%", width: "50%" });
    // The value is the one the calendar always had; only its name is "start", never "left".
    expect(Object.keys(laneAcross(2, 3)).sort()).toEqual(["start", "width"]);
    // Three calls in one hour, in a day's column 90 points wide: from the left in English …
    const three = [0, 1, 2].map((lane) => laneAcross(lane, 3));
    expect(three.map((box) => leftEdge(box, 90, "ltr"))).toEqual([0, 30, 60]);
    // … and with the calendar turned the first stands at the right, beside the hours' names, and the third at the left.
    expect(three.map((box) => leftEdge(box, 90, "rtl"))).toEqual([60, 30, 0]);
  });

  it("the little box of an \"i\" hangs under its row, placed from the left edge the phone measured the row from", () => {
    expect(boxUnder({ x: 20, y: 12, width: 300, height: 24 }, 6)).toEqual({ top: 42, left: 20, width: 300 });
  });

  it("a graph over time is drawn from the left in every language: its first day's point is the leftmost", () => {
    const points = graphPoints([5, 6, 9], 300);
    expect(points.map((point) => point.x)).toEqual([50, 150, 250]);
    expect(graphBoxes(points)[0].left).toBeCloseTo(100 - (Math.hypot(100, points[1].y - points[0].y) + GRAPH.stroke) / 2);
    for (const name of ["hosting/insights-graph.tsx", "hosting/followers-graph.tsx", "hosting/requests-chart.tsx"]) {
      expect(code(name)).toContain('graph: { direction: "ltr" }');
      expect(code(name)).toContain("style={styles.graph}>");
    }
  });
});

describe("the apps' calendars, graphs and home rows name no left and no right (plans/171, part 6, rule 1)", () => {
  /** A look's word that does not follow the direction, a finger's x, or a row laid out backwards by hand. */
  const fixed = /\b(?:left|right|marginLeft|marginRight|paddingLeft|paddingRight|border(?:Top|Bottom)?(?:Left|Right)\w*)\s*:|textAlign:\s*"(?:left|right)"|\b(?:locationX|pageX|translateX|scaleX)\b|row-reverse|I18nManager/g;
  const found = Object.fromEntries(names.map((name) => [name, (code(name).match(fixed) ?? []).map((one) => one.replace(/\s/g, ""))]).filter(([, all]) => all.length > 0));

  it("but where it is meant: inside a graph's box, where a row was measured, and where a finger's x only tells a tap from a pull", () => {
    expect(found).toEqual({
      // The phone measures the row from the left, and the little box is placed from the same edge (`boxUnder`).
      "home/not-lately.tsx": ["left:"],
      // A graph: runs from the left in every language. (The bars' two upper corners are rounded alike.)
      "hosting/followers-graph.tsx": ["left:", "left:", "right:"],
      "hosting/insights-graph.tsx": ["left:", "left:", "right:", "borderTopLeftRadius:", "borderTopRightRadius:"],
      // A price at the end of its row, on her call lengths' rows (moved here from her hours screen, plans/198): the
      // phone turns "right" round by itself where the screen is read from the right, and a text has no "end" to name.
      "hosting/length-rows.tsx": ['textAlign:"right"'],
      "hosting/requests-chart.tsx": ["borderTopLeftRadius:", "borderTopRightRadius:"],
      // How far the finger has moved from where it came down, in any direction.
      "hosts/wait-week.tsx": ["pageX", "pageX", "pageX", "pageX"],
    });
  });

  it("no calendar finds a day from a finger's x: a pull says only how far it went up or down", () => {
    const week = code("hosts/wait-week.tsx");
    expect(week).toContain("if (seen(event) && moved.current) onMove(at.current.y - from.current.y);");
    expect(week).toContain("onDone(at.current.y - from.current.y, moved.current);");
    expect(week).toContain("Math.abs(pageX - from.current.x) > TAP");
    // Every day is a column of its own in a row, which the phone lays out from the start side; a touch belongs to its column.
    for (const name of ["hosting/hours-grid.tsx", "hosting/keep-week.tsx", "hosting/mark-times.tsx", "home/calendar.tsx"]) {
      const file = code(name);
      expect(file).toContain('grid: { flexDirection: "row" }');
      expect(file).toContain("column: { flex: 1, borderStartWidth: 1 }");
      expect(file).toContain("{days.map((one) =>");
    }
    expect(week).toContain('line: { flexDirection: "row" }');
    expect(week).toContain("{days.map((weekday) =>");
    expect(code("hosts/open-times.tsx")).toContain('week: { flexDirection: "row", gap: 2, marginTop: 2 }');
  });

  it("no sign that points is typed in place: each comes from the rules, which turn it", () => {
    const typed = names.filter((name) => /[‹›▸◂]|chevron-(?:forward|back)|arrow-(?:forward|back)/.test(code(name)));
    expect(typed).toEqual([]);
  });
});
