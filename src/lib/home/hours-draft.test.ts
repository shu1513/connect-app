import { describe, expect, it } from "vitest";
import { applyChange, backToUsual, edgeDragged, blocksOn, clockField, clockWords, dayLong, type Draft, isChanged, lastOwnDay, minutesOfField, ownOn, type SavedHours, setOf, snapped, startDraft, tappedBlock, weekdayOfDay, weeksThatFit } from "./hours-draft";
import { blockWords, everyWords, onlyWords } from "./hours-grid-words";

// Anna: 9 to noon every Monday, and 2 to 5 PM every Wednesday. Monday, December 21, 2026 is a Monday.
const MONDAY = "00000000-0000-4000-8000-000000000001";
const WEDNESDAY = "00000000-0000-4000-8000-000000000003";
const anna: SavedHours = {
  weekly: [
    { id: MONDAY, weekday: 1, startMinute: 540, endMinute: 720, membersOnly: false },
    { id: WEDNESDAY, weekday: 3, startMinute: 840, endMinute: 1020, membersOnly: false },
  ],
  dates: {},
};
const block = (startMinute: number, endMinute: number, membersOnly = false) => ({ startMinute, endMinute, membersOnly });
/** A change that must go through. */
function changed(saved: SavedHours, draft: Draft, change: Parameters<typeof applyChange>[2]): Draft {
  const result = applyChange(saved, draft, change);
  if ("problem" in result) throw new Error(result.problem);
  return result.draft;
}
const times = (saved: SavedHours, draft: Draft, day: string) => blocksOn(saved, draft, day).blocks.map((one) => `${one.startMinute}-${one.endMinute}`);

describe("the calendar a host paints her hours on (plans/94)", () => {
  it("an hour added from a waiting number, for one date, keeps that date's usual hours beside it (plans/162)", () => {
    // Three people wait for Monday 2 PM. Anna presses the number on Monday, December 28: only that date gets 2 to 3 PM,
    // her 9 to noon stays on it, and every other Monday is as it was.
    const start = startDraft(anna);
    const draft = changed(anna, start, { day: "2026-12-28", ref: null, block: block(840, 900), scope: "date" });
    expect(times(anna, draft, "2026-12-28")).toEqual(["540-720", "840-900"]);
    expect(times(anna, draft, "2026-12-21")).toEqual(["540-720"]);
    expect(times(anna, draft, "2027-01-04")).toEqual(["540-720"]);
    expect(isChanged(anna, draft)).toBe(true);
  });

  it("days and times, in words", () => {
    expect(weekdayOfDay("2026-12-21")).toBe(1);
    expect(weekdayOfDay("2026-12-27")).toBe(7);
    expect(dayLong("2026-12-21")).toBe("Monday, December 21");
    expect(everyWords(1)).toBe("Every Monday");
    expect(onlyWords("2026-12-21")).toBe("Only Monday, December 21");
    expect(blockWords(block(540, 1440))).toBe("9:00 AM to midnight");
    expect([clockWords(0), clockWords(725), clockWords(1110)]).toEqual(["12:00 AM", "12:05 PM", "6:30 PM"]);
    expect([clockField(570), clockField(1440)]).toEqual(["09:30", "00:00"]);
    expect([minutesOfField("09:30"), minutesOfField("00:00"), minutesOfField("00:00", true), minutesOfField("24:00"), minutesOfField("9")]).toEqual([570, 0, 1440, null, null]);
    // A year ahead as the server counts it: the same date, also across a leap day.
    expect([lastOwnDay("2026-12-07"), lastOwnDay("2027-03-01"), lastOwnDay("2028-02-29")]).toEqual(["2027-12-07", "2028-03-01", "2029-02-28"]);
  });

  it("an edge that is dragged stops a quarter of an hour from the other edge, and at the day's two ends", () => {
    expect(edgeDragged(block(540, 720), "end", 791)).toEqual({ startMinute: 540, endMinute: 795 });
    expect(edgeDragged(block(540, 720), "end", 500)).toEqual({ startMinute: 540, endMinute: 555 });
    expect(edgeDragged(block(540, 720), "start", 900)).toEqual({ startMinute: 705, endMinute: 720 });
    // A very short block by midnight, and one at the day's start: the edge ends with the day, not past it.
    expect(edgeDragged(block(1430, 1435), "end", 1440)).toEqual({ startMinute: 1430, endMinute: 1440 });
    expect(edgeDragged(block(0, 5), "start", 0)).toEqual({ startMinute: 0, endMinute: 5 });
    // A block typed shorter than a quarter of an hour: an edge dragged inward stays where it is, and never makes the block longer.
    expect(edgeDragged(block(540, 545), "end", 500)).toEqual({ startMinute: 540, endMinute: 545 });
    expect(edgeDragged(block(540, 545), "start", 600)).toEqual({ startMinute: 540, endMinute: 545 });
  });

  it("what she drags snaps to 15 minutes, and a tap makes one hour", () => {
    expect([snapped(547), snapped(553), snapped(-20), snapped(1439)]).toEqual([540, 555, 0, 1440]);
    expect(tappedBlock(547)).toEqual({ startMinute: 540, endMinute: 600 });
    // Late in the evening the hour ends with the day.
    expect(tappedBlock(1425)).toEqual({ startMinute: 1425, endMinute: 1440 });
    expect(tappedBlock(1439)).toEqual({ startMinute: 1425, endMinute: 1440 });
  });

  it("with nothing painted, every date shows her usual week and there is nothing to save", () => {
    const draft = startDraft(anna);
    expect(times(anna, draft, "2026-12-21")).toEqual(["540-720"]);
    expect(times(anna, draft, "2026-12-22")).toEqual([]);
    expect(blocksOn(anna, draft, "2026-12-21").own).toBe(false);
    expect(isChanged(anna, draft)).toBe(false);
    expect(setOf(anna, draft)).toEqual({ remove: [], add: [], dates: [] });
  });

  it("a block painted for every week is added to her usual week, on each day that is ticked", () => {
    const draft = changed(anna, startDraft(anna), { day: "2026-12-22", ref: null, block: block(600, 660), scope: "usual", weekdays: [2, 4, 4] });
    expect(times(anna, draft, "2026-12-22")).toEqual(["600-660"]);
    expect(times(anna, draft, "2026-12-31")).toEqual(["600-660"]);
    expect(setOf(anna, draft)).toEqual({ remove: [], add: [{ weekday: 2, ...block(600, 660) }, { weekday: 4, ...block(600, 660) }], dates: [] });
    // With no day named, it is the weekday of the day she painted on.
    expect(setOf(anna, changed(anna, startDraft(anna), { day: "2026-12-22", ref: null, block: block(600, 660), scope: "usual" })).add).toEqual([{ weekday: 2, ...block(600, 660) }]);
    expect(applyChange(anna, startDraft(anna), { day: "2026-12-22", ref: null, block: block(600, 660), scope: "usual", weekdays: [] })).toEqual({ problem: "Choose at least one day." });
  });

  it("a usual block that is changed is one removal and one addition; changed back, it is no change", () => {
    const start = startDraft(anna);
    const later = changed(anna, start, { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: block(600, 720), scope: "usual" });
    expect(setOf(anna, later)).toEqual({ remove: [MONDAY], add: [{ weekday: 1, ...block(600, 720) }], dates: [] });
    const back = changed(anna, later, { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: block(540, 720), scope: "usual" });
    expect(isChanged(anna, back)).toBe(false);
    // "Members only" ticked is a change too.
    expect(setOf(anna, changed(anna, start, { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: block(540, 720, true), scope: "usual" })).add).toEqual([{ weekday: 1, ...block(540, 720, true) }]);
    // Removed for every week.
    expect(setOf(anna, changed(anna, start, { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: null, scope: "usual" }))).toEqual({ remove: [MONDAY], add: [], dates: [] });
  });

  it('"Only this date" gives the date its own hours and leaves every other week alone', () => {
    const draft = changed(anna, startDraft(anna), { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: block(600, 720), scope: "date" });
    expect(times(anna, draft, "2026-12-21")).toEqual(["600-720"]);
    expect(blocksOn(anna, draft, "2026-12-21").own).toBe(true);
    expect(times(anna, draft, "2026-12-28")).toEqual(["540-720"]);
    expect(setOf(anna, draft)).toEqual({ remove: [], add: [], dates: [{ day: "2026-12-21", hours: [block(600, 720)] }] });
  });

  it("the day's other usual blocks are copied into the date's own hours exactly as they are", () => {
    const two: SavedHours = { weekly: [...anna.weekly, { id: "00000000-0000-4000-8000-000000000009", weekday: 1, startMinute: 850, endMinute: 915, membersOnly: true }], dates: {} };
    const draft = changed(two, startDraft(two), { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: block(600, 720), scope: "date" });
    expect(setOf(two, draft).dates).toEqual([{ day: "2026-12-21", hours: [block(600, 720), block(850, 915, true)] }]);
    // A later change to "every Monday" does not reach that date.
    const after = changed(two, draft, { day: "2026-12-28", ref: { kind: "usual", key: MONDAY }, block: block(480, 720), scope: "usual" });
    expect(times(two, after, "2026-12-21")).toEqual(["600-720", "850-915"]);
    expect(times(two, after, "2026-12-28")).toEqual(["480-720", "850-915"]);
  });

  it("an extra date: hours on a day she is usually closed", () => {
    const draft = changed(anna, startDraft(anna), { day: "2026-12-19", ref: null, block: block(840, 1020), scope: "date" });
    expect(times(anna, draft, "2026-12-19")).toEqual(["840-1020"]);
    expect(times(anna, draft, "2026-12-26")).toEqual([]);
    expect(setOf(anna, draft).dates).toEqual([{ day: "2026-12-19", hours: [block(840, 1020)] }]);
    // Removed again, the Saturday follows her usual week, where she is closed: nothing is left to save.
    const gone = changed(anna, draft, { day: "2026-12-19", ref: { kind: "date", day: "2026-12-19", index: 0 }, block: null, scope: "date" });
    expect(ownOn(anna, gone, "2026-12-19")).toBe(null);
    expect(isChanged(anna, gone)).toBe(false);
  });

  it("a date closed: its only block removed for that date leaves it with its own hours, and they are none", () => {
    const draft = changed(anna, startDraft(anna), { day: "2026-12-28", ref: { kind: "usual", key: MONDAY }, block: null, scope: "date" });
    expect(blocksOn(anna, draft, "2026-12-28")).toEqual({ own: true, blocks: [] });
    expect(setOf(anna, draft).dates).toEqual([{ day: "2026-12-28", hours: [] }]);
    // "Back to my usual hours" undoes it.
    expect(isChanged(anna, backToUsual(anna, draft, "2026-12-28"))).toBe(false);
  });

  it("a date that already has its own hours: changed in its list, and put back with null", () => {
    const saved: SavedHours = { weekly: anna.weekly, dates: { "2026-12-21": [block(600, 720)] } };
    const start = startDraft(saved);
    expect(blocksOn(saved, start, "2026-12-21")).toEqual({ own: true, blocks: [{ ...block(600, 720), ref: { kind: "date", day: "2026-12-21", index: 0 } }] });
    // A block added on that date goes into its list, whatever the choice says.
    const more = changed(saved, start, { day: "2026-12-21", ref: null, block: block(840, 900), scope: "date" });
    expect(setOf(saved, more).dates).toEqual([{ day: "2026-12-21", hours: [block(600, 720), block(840, 900)] }]);
    // Changed back to what is saved: no change.
    expect(isChanged(saved, changed(saved, more, { day: "2026-12-21", ref: { kind: "date", day: "2026-12-21", index: 1 }, block: null, scope: "date" }))).toBe(false);
    // Saved hours that her usual week has come to say too, touched and put back as they are saved: still no change (the date is not asked to follow her usual week).
    const same: SavedHours = { weekly: anna.weekly, dates: { "2026-12-21": [block(540, 720)] } };
    const touched = changed(same, startDraft(same), { day: "2026-12-21", ref: null, block: block(840, 900), scope: "date" });
    expect(isChanged(same, changed(same, touched, { day: "2026-12-21", ref: { kind: "date", day: "2026-12-21", index: 1 }, block: null, scope: "date" }))).toBe(false);
    // Put back to her usual week: null is sent. And made the usual week's again by hand: the same.
    expect(setOf(saved, backToUsual(saved, start, "2026-12-21")).dates).toEqual([{ day: "2026-12-21", hours: null }]);
    expect(setOf(saved, changed(saved, start, { day: "2026-12-21", ref: { kind: "date", day: "2026-12-21", index: 0 }, block: block(540, 720), scope: "date" })).dates).toEqual([{ day: "2026-12-21", hours: null }]);
    // Its only block removed: the date is closed, an empty list.
    expect(setOf(saved, changed(saved, start, { day: "2026-12-21", ref: { kind: "date", day: "2026-12-21", index: 0 }, block: null, scope: "date" })).dates).toEqual([{ day: "2026-12-21", hours: [] }]);
  });

  it("what is refused, in words, and the draft stays as it was", () => {
    const start = startDraft(anna);
    expect(applyChange(anna, start, { day: "2026-12-21", ref: null, block: block(700, 800), scope: "usual" })).toEqual({ problem: "Those hours overlap hours you already have on Monday." });
    expect(applyChange(anna, start, { day: "2026-12-21", ref: null, block: block(700, 800), scope: "date" })).toEqual({ problem: "Those hours overlap hours you already have on Monday, December 21." });
    expect(applyChange(anna, start, { day: "2026-12-21", ref: null, block: block(800, 800), scope: "usual" })).toEqual({ problem: "The end must be later than the start. To go past midnight, add the rest on the next day." });
    expect(setOf(anna, start)).toEqual({ remove: [], add: [], dates: [] });
    // Hours that end where others begin do not overlap.
    expect("draft" in applyChange(anna, start, { day: "2026-12-21", ref: null, block: block(720, 800), scope: "usual" })).toBe(true);
    // A seventh block on one day.
    let full = start;
    for (let n = 0; n < 5; n++) full = changed(anna, full, { day: "2026-12-21", ref: null, block: block(n * 30, n * 30 + 15), scope: "usual" });
    expect(applyChange(anna, full, { day: "2026-12-21", ref: null, block: block(1300, 1320), scope: "usual" })).toEqual({ problem: "That is a lot of separate hours for Monday. Remove some first." });
    // Several days ticked, one of them overlapping: nothing is added on any of them.
    expect(applyChange(anna, start, { day: "2026-12-22", ref: null, block: block(600, 660), scope: "usual", weekdays: [1, 2] })).toEqual({ problem: "Those hours overlap hours you already have on Monday." });
  });

  it("a move is one set: Monday's hours removed and Tuesday's added together", () => {
    const start = startDraft(anna);
    const removed = changed(anna, start, { day: "2026-12-21", ref: { kind: "usual", key: MONDAY }, block: null, scope: "usual" });
    const moved = changed(anna, removed, { day: "2026-12-22", ref: null, block: block(540, 720), scope: "usual" });
    expect(setOf(anna, moved)).toEqual({ remove: [MONDAY], add: [{ weekday: 2, ...block(540, 720) }], dates: [] });
  });
});

describe("time off taken on the calendar (plans/190)", () => {
  // Maya: 3 to 5 PM and 7 to 9 PM every Friday. January 1, 2027 is a Friday.
  const AFTERNOON = "00000000-0000-4000-8000-000000000051";
  const EVENING = "00000000-0000-4000-8000-000000000052";
  const weekly = [
    { id: AFTERNOON, weekday: 5, startMinute: 900, endMinute: 1020, membersOnly: false },
    { id: EVENING, weekday: 5, startMinute: 1140, endMinute: 1260, membersOnly: false },
  ];
  const maya: SavedHours = { weekly, dates: {} };
  const pressed = { kind: "usual", key: AFTERNOON } as const;

  it('"Remove" for only that date takes the block off on that date and on no other', () => {
    const draft = changed(maya, startDraft(maya), { day: "2027-01-01", ref: pressed, block: null, scope: "date" });
    expect(times(maya, draft, "2027-01-01")).toEqual(["1140-1260"]);
    expect(times(maya, draft, "2027-01-08")).toEqual(["900-1020", "1140-1260"]);
    expect(setOf(maya, draft)).toEqual({ remove: [], add: [], dates: [{ day: "2027-01-01", hours: [block(1140, 1260)] }] });
  });

  it('"For 3 weeks" takes it off on that date and the two Fridays after, and her usual week stays', () => {
    const draft = changed(maya, startDraft(maya), { day: "2027-01-01", ref: pressed, block: null, scope: "date", weeks: 3 });
    for (const day of ["2027-01-01", "2027-01-08", "2027-01-15"]) expect(times(maya, draft, day)).toEqual(["1140-1260"]);
    expect(times(maya, draft, "2026-12-25")).toEqual(["900-1020", "1140-1260"]);
    expect(times(maya, draft, "2027-01-22")).toEqual(["900-1020", "1140-1260"]);
    const set = setOf(maya, draft);
    expect(set.remove).toEqual([]);
    expect(set.add).toEqual([]);
    expect(set.dates.map((date) => date.day)).toEqual(["2027-01-01", "2027-01-08", "2027-01-15"]);
  });

  it('"Done" for 3 weeks changes the block on the three dates', () => {
    const draft = changed(maya, startDraft(maya), { day: "2027-01-01", ref: pressed, block: block(900, 1080), scope: "date", weeks: 3 });
    for (const day of ["2027-01-01", "2027-01-08", "2027-01-15"]) expect(times(maya, draft, day)).toEqual(["900-1080", "1140-1260"]);
    expect(times(maya, draft, "2027-01-22")).toEqual(["900-1020", "1140-1260"]);
  });

  it("her only block taken off for two weeks: both dates have their own hours, and they are none", () => {
    const one: SavedHours = { weekly: [weekly[0]], dates: {} };
    const draft = changed(one, startDraft(one), { day: "2027-01-01", ref: pressed, block: null, scope: "date", weeks: 2 });
    expect(blocksOn(one, draft, "2027-01-01")).toEqual({ own: true, blocks: [] });
    expect(blocksOn(one, draft, "2027-01-08")).toEqual({ own: true, blocks: [] });
    expect(blocksOn(one, draft, "2027-01-15").own).toBe(false);
  });

  it("a later date with its own hours: what lies in the pressed block's time is taken off, a date with nothing there is left", () => {
    // January 8 is open 3 to 6 PM on its own, January 15 only 10 to 11 AM.
    const saved: SavedHours = { weekly, dates: { "2027-01-08": [block(900, 1080)], "2027-01-15": [block(600, 660)] } };
    const draft = changed(saved, startDraft(saved), { day: "2027-01-01", ref: pressed, block: null, scope: "date", weeks: 3 });
    expect(times(saved, draft, "2027-01-01")).toEqual(["1140-1260"]);
    expect(blocksOn(saved, draft, "2027-01-08")).toEqual({ own: true, blocks: [] });
    expect(times(saved, draft, "2027-01-15")).toEqual(["600-660"]);
    expect("2027-01-15" in draft.dates).toBe(false);
  });

  it("hours for members on a later date are not taken off with hours for everyone", () => {
    const saved: SavedHours = { weekly, dates: { "2027-01-08": [block(900, 1020, true)] } };
    const draft = changed(saved, startDraft(saved), { day: "2027-01-01", ref: pressed, block: null, scope: "date", weeks: 2 });
    expect("2027-01-08" in draft.dates).toBe(false);
  });

  it("a change reaches a later date only where the very same hours stand", () => {
    const saved: SavedHours = { weekly, dates: { "2027-01-08": [block(900, 1080)] } };
    const draft = changed(saved, startDraft(saved), { day: "2027-01-01", ref: pressed, block: block(840, 1020), scope: "date", weeks: 3 });
    expect(times(saved, draft, "2027-01-01")).toEqual(["840-1020", "1140-1260"]);
    expect(times(saved, draft, "2027-01-08")).toEqual(["900-1080"]);
    expect(times(saved, draft, "2027-01-15")).toEqual(["840-1020", "1140-1260"]);
  });

  it("wrong on one of the dates: said with that date, and nothing is changed", () => {
    // January 8 has the afternoon and, right after it, 5 to 6 PM.
    const saved: SavedHours = { weekly, dates: { "2027-01-08": [block(900, 1020), block(1020, 1080)] } };
    const start = startDraft(saved);
    expect(applyChange(saved, start, { day: "2027-01-01", ref: pressed, block: block(900, 1050), scope: "date", weeks: 2 })).toEqual({ problem: "Those hours overlap hours you already have on Friday, January 8." });
    expect(isChanged(saved, start)).toBe(false);
  });

  it("new hours, and hours of every week, take no number of weeks", () => {
    const added = changed(maya, startDraft(maya), { day: "2027-01-01", ref: null, block: block(600, 660), scope: "date", weeks: 3 });
    expect(times(maya, added, "2027-01-08")).toEqual(["900-1020", "1140-1260"]);
    const usual = changed(maya, startDraft(maya), { day: "2027-01-01", ref: pressed, block: null, scope: "usual", weeks: 3 });
    expect(setOf(maya, usual)).toEqual({ remove: [AFTERNOON], add: [], dates: [] });
  });

  it("how many weeks fit before the last date that can have its own hours", () => {
    const last = lastOwnDay("2026-12-29");
    expect(last).toBe("2027-12-29");
    expect(weeksThatFit("2027-01-01", last)).toBe(52);
    expect(weeksThatFit("2026-12-29", last)).toBe(53);
    expect(weeksThatFit("2027-12-22", last)).toBe(2);
    expect(weeksThatFit("2027-12-25", last)).toBe(1);
    expect(weeksThatFit("2027-12-30", last)).toBe(0);
  });
});
