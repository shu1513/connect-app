import { describe, expect, it } from "vitest";
import { ASKED_HERE_MINUTES, askedHereStands, justStarted, markAskedHere, markStands, markStraightIn, STRAIGHT_IN_AFTER_START_SECONDS, STRAIGHT_IN_MARK_SECONDS, stillFromRing, takeAskedHere, takeStraightIn } from "./straight-in";

describe("straight into a call now (plans/151, part 2)", () => {
  const at = Date.parse("2026-12-19T20:00:00Z");

  it("a mark left a moment ago stands", () => {
    expect(markStands(at, at)).toBe(true);
    expect(markStands(at, at + 2_000)).toBe(true);
    expect(markStands(at, at + STRAIGHT_IN_MARK_SECONDS * 1000)).toBe(true);
  });

  it("no mark, an old mark, a mark from the future and a mark that is no number count for nothing", () => {
    expect(markStands(null, at)).toBe(false);
    expect(markStands(undefined, at)).toBe(false);
    expect(markStands(at, at + STRAIGHT_IN_MARK_SECONDS * 1000 + 1)).toBe(false);
    expect(markStands(at + 5_000, at)).toBe(false);
    expect(markStands(Number.NaN, at)).toBe(false);
  });

  it("\"asked here\" stands for the minutes a request can take, and not without a press", () => {
    expect(askedHereStands(at, at + 3 * 60_000)).toBe(true);
    expect(askedHereStands(at, at + ASKED_HERE_MINUTES * 60_000)).toBe(true);
    expect(askedHereStands(at, at + ASKED_HERE_MINUTES * 60_000 + 1)).toBe(false);
    expect(askedHereStands(null, at)).toBe(false);
    expect(askedHereStands(Number.NaN, at)).toBe(false);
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

  it("a mark and a note are each read once, and only for the call or request they were left for", () => {
    markStraightIn("call-1");
    expect(takeStraightIn("call-2")).toBe(null);
    expect(typeof takeStraightIn("call-1")).toBe("number");
    expect(takeStraightIn("call-1")).toBe(null);
    markAskedHere("request-1");
    expect(takeAskedHere("request-2")).toBe(false);
    expect(takeAskedHere("request-1")).toBe(true);
    expect(takeAskedHere("request-1")).toBe(false);
  });

  it("after the camera question the call must still be one that was just answered", () => {
    expect(stillFromRing(at, at + 4_000)).toBe(true);
    expect(stillFromRing(at, at + STRAIGHT_IN_AFTER_START_SECONDS * 1000 + 1)).toBe(false);
  });
});
