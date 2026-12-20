import { ASKED_HERE_MINUTES, askedHere, forgetTheRing, stayedHere, askedHereStands, justStarted, markAskedHere, markStands, markStraightIn, STRAIGHT_IN_AFTER_START_SECONDS, STRAIGHT_IN_MARK_SECONDS, takeAskedHere, takeStraightIn } from "./straight-in";

describe("straight into a call now (plans/151, part 3)", () => {
  const at = Date.parse("2026-12-19T20:00:00Z");

  it("a mark left a moment ago stands; none, an old one, one from the future do not", () => {
    expect(markStands(at, at + 2_000)).toBe(true);
    expect(markStands(at, at + STRAIGHT_IN_MARK_SECONDS * 1000)).toBe(true);
    expect(markStands(at, at + STRAIGHT_IN_MARK_SECONDS * 1000 + 1)).toBe(false);
    expect(markStands(at + 5_000, at)).toBe(false);
    expect(markStands(null, at)).toBe(false);
    expect(markStands(undefined, at)).toBe(false);
    expect(markStands(Number.NaN, at)).toBe(false);
  });

  it("\"asked here\" stands for the minutes a request can take", () => {
    expect(askedHereStands(at, at + 3 * 60_000)).toBe(true);
    expect(askedHereStands(at, at + ASKED_HERE_MINUTES * 60_000 + 1)).toBe(false);
    expect(askedHereStands(null, at)).toBe(false);
  });

  it("only a call that has just started", () => {
    expect(justStarted(at, at)).toBe(true);
    expect(justStarted(at, at + STRAIGHT_IN_AFTER_START_SECONDS * 1000)).toBe(true);
    expect(justStarted(at, at + STRAIGHT_IN_AFTER_START_SECONDS * 1000 + 1)).toBe(false);
    expect(justStarted(Number.NaN, at)).toBe(false);
    // A booked call whose room is open before its start is not a call that was just answered.
    expect(justStarted(at, at - 2_000)).toBe(true);
    expect(justStarted(at, at - 5 * 60_000)).toBe(false);
  });

  it("a mark is for its own call, and is taken once", () => {
    markStraightIn("call-a");
    expect(takeStraightIn("call-b")).toBe(false);
    expect(takeStraightIn("call-a")).toBe(true);
    expect(takeStraightIn("call-a")).toBe(false);
  });

  it("\"asked here\" is for its own request, is taken once, and is not there without a press", () => {
    expect(takeAskedHere("request-a")).toBe(false);
    markAskedHere("request-a");
    expect(askedHere("request-a")).toBe(true);
    expect(askedHere("request-b")).toBe(false);
    expect(takeAskedHere("request-b")).toBe(false);
    expect(takeAskedHere("request-a")).toBe(true);
    expect(takeAskedHere("request-a")).toBe(false);
    expect(askedHere("request-a")).toBe(false);
  });

  it("an app that was put away, or a touched notification, takes every mark and note away", () => {
    markStraightIn("call-away");
    markAskedHere("request-away");
    const here = stayedHere();
    expect(here()).toBe(true);
    forgetTheRing();
    expect(here()).toBe(false);
    expect(takeStraightIn("call-away")).toBe(false);
    expect(takeAskedHere("request-away")).toBe(false);
    // What is left afterwards counts again.
    markStraightIn("call-away");
    expect(stayedHere()()).toBe(true);
    expect(takeStraightIn("call-away")).toBe(true);
  });
});
