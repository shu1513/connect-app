import { describe, expect, it } from "vitest";
import { roundSteps, type RoundCall } from "./round-rules";

const NOW = new Date("2026-12-17T12:00:00Z");
const WEDNESDAY = new Date("2026-12-23T19:00:00Z");
const THURSDAY = new Date("2026-12-24T21:00:00Z");
const YESTERDAY = new Date("2026-12-16T19:00:00Z");

const call = (callId: string, change: Partial<RoundCall> = {}): RoundCall => ({ callId, startsAt: WEDNESDAY, cancelled: false, byEmail: false, ...change });

describe("the calendar round's rule", () => {
  it("makes the entry of a coming call that has none", () => {
    expect(roundSteps([call("a")], [], NOW)).toEqual([{ callId: "a", what: "write" }]);
  });

  it("does nothing a second time: a call with its entry at the same start is left alone", () => {
    expect(roundSteps([call("a")], [{ callId: "a", startsAt: WEDNESDAY, sure: true }], NOW)).toEqual([]);
  });

  it("moves the entry of a call that has another start now", () => {
    expect(roundSteps([call("a", { startsAt: THURSDAY })], [{ callId: "a", startsAt: WEDNESDAY, sure: true }], NOW)).toEqual([{ callId: "a", what: "move" }]);
  });

  it("removes the entry of a cancelled call, and writes none for a cancelled call without one", () => {
    expect(roundSteps([call("a", { cancelled: true })], [{ callId: "a", startsAt: WEDNESDAY, sure: true }], NOW)).toEqual([{ callId: "a", what: "remove" }]);
    expect(roundSteps([call("a", { cancelled: true })], [], NOW)).toEqual([]);
  });

  it("removes the entry of a call that was cancelled although its time has passed meanwhile", () => {
    expect(roundSteps([call("a", { cancelled: true, startsAt: YESTERDAY })], [{ callId: "a", startsAt: YESTERDAY, sure: true }], NOW)).toEqual([{ callId: "a", what: "remove" }]);
  });

  it("asks again for an entry whose answer got lost, and takes it out if the call was cancelled meanwhile", () => {
    expect(roundSteps([call("a")], [{ callId: "a", startsAt: WEDNESDAY, sure: false }], NOW)).toEqual([{ callId: "a", what: "write" }]);
    expect(roundSteps([call("a", { startsAt: THURSDAY })], [{ callId: "a", startsAt: WEDNESDAY, sure: false }], NOW)).toEqual([{ callId: "a", what: "write" }]);
    expect(roundSteps([call("a", { cancelled: true })], [{ callId: "a", startsAt: WEDNESDAY, sure: false }], NOW)).toEqual([{ callId: "a", what: "remove" }]);
  });

  it("leaves a call alone whose invitation was written by email: it stays with the email", () => {
    expect(roundSteps([call("a", { byEmail: true })], [], NOW)).toEqual([]);
  });

  it("leaves a call that has started or is over alone, with or without an entry", () => {
    expect(roundSteps([call("a", { startsAt: YESTERDAY })], [], NOW)).toEqual([]);
    expect(roundSteps([call("a", { startsAt: YESTERDAY })], [{ callId: "a", startsAt: WEDNESDAY, sure: true }], NOW)).toEqual([]);
    expect(roundSteps([call("a", { startsAt: NOW })], [], NOW)).toEqual([]);
  });

  it("leaves an entry alone whose call is not among the calls looked at", () => {
    expect(roundSteps([], [{ callId: "gone", startsAt: WEDNESDAY, sure: true }], NOW)).toEqual([]);
  });

  it("decides each call by itself", () => {
    const calls = [call("new"), call("same"), call("moved", { startsAt: THURSDAY }), call("cancelled", { cancelled: true }), call("email", { byEmail: true }), call("over", { startsAt: YESTERDAY })];
    const entries = ["same", "moved", "cancelled"].map((callId) => ({ callId, startsAt: WEDNESDAY, sure: true }));
    expect(roundSteps(calls, entries, NOW)).toEqual([
      { callId: "new", what: "write" },
      { callId: "moved", what: "move" },
      { callId: "cancelled", what: "remove" },
    ]);
  });
});
