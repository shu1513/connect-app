import { describe, expect, it } from "vitest";
import { ASKED_HERE_MINUTES, askedHereStands, justStarted, markStands, STRAIGHT_IN_AFTER_START_SECONDS, STRAIGHT_IN_MARK_SECONDS } from "./straight-in";

describe("straight into a call now (plans/151, part 2)", () => {
  const at = Date.parse("2026-12-19T20:00:00Z");

  it("a mark left a moment ago stands", () => {
    expect(markStands(String(at), at)).toBe(true);
    expect(markStands(String(at), at + 2_000)).toBe(true);
    expect(markStands(String(at), at + STRAIGHT_IN_MARK_SECONDS * 1000)).toBe(true);
  });

  it("no mark, an old mark, a mark from the future and a mark that is no number count for nothing", () => {
    expect(markStands(null, at)).toBe(false);
    expect(markStands("", at)).toBe(false);
    expect(markStands(String(at), at + STRAIGHT_IN_MARK_SECONDS * 1000 + 1)).toBe(false);
    expect(markStands(String(at + 5_000), at)).toBe(false);
    expect(markStands("yes", at)).toBe(false);
  });

  it("\"asked here\" stands for the minutes a request can take, and not without a press", () => {
    expect(askedHereStands(String(at), at + 3 * 60_000)).toBe(true);
    expect(askedHereStands(String(at), at + ASKED_HERE_MINUTES * 60_000)).toBe(true);
    expect(askedHereStands(String(at), at + ASKED_HERE_MINUTES * 60_000 + 1)).toBe(false);
    expect(askedHereStands(null, at)).toBe(false);
    expect(askedHereStands("yes", at)).toBe(false);
  });

  it("only a call that has just started: later the person is coming back to it", () => {
    expect(justStarted(at, at)).toBe(true);
    expect(justStarted(at, at + STRAIGHT_IN_AFTER_START_SECONDS * 1000)).toBe(true);
    expect(justStarted(at, at + STRAIGHT_IN_AFTER_START_SECONDS * 1000 + 1)).toBe(false);
    // A booked call whose room is open before its start is not a call that was just answered.
    expect(justStarted(at, at - 2_000)).toBe(true);
    expect(justStarted(at, at - 5 * 60_000)).toBe(false);
    expect(justStarted(Number.NaN, at)).toBe(false);
  });
});
