import { describe, expect, it } from "vitest";
import { requestWords } from "@/lib/home/words";
import { gotANo, NOT_ANSWERED, PASSED_OVER, TIME_TAKEN } from "./rules";

const NOW = new Date("2026-12-16T12:00:00Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 60 * 60_000);
const sent = { requestedAt: hoursAgo(30), callId: null, source: "customer", stage: "declined", endedReason: "declined by the host", endedAt: hoursAgo(2) };

describe('a request that got a "no", for "Your requests" on the home page (plans/141)', () => {
  it("is one the host declined, left unanswered, or whose time was taken", () => {
    expect(gotANo(sent, NOW)).toBe(true);
    expect(gotANo({ ...sent, endedReason: TIME_TAKEN }, NOW)).toBe(true);
    expect(gotANo({ ...sent, stage: "ran_out", endedReason: NOT_ANSWERED }, NOW)).toBe(true);
    expect(gotANo({ ...sent, stage: "ran_out", endedReason: TIME_TAKEN }, NOW)).toBe(true);
    expect(gotANo({ ...sent, stage: "passed_over", endedReason: PASSED_OVER.ownCall }, NOW)).toBe(true);
    expect(gotANo({ ...sent, source: "now", stage: "passed_over", endedReason: PASSED_OVER.taken }, NOW)).toBe(true);
    // A call asked for right now whose host switched "available now" off, or was gone, before answering.
    expect(gotANo({ ...sent, source: "now", stage: "ran_out", endedReason: "the host is no longer available" }, NOW)).toBe(true);
  });

  it("stays for 24 hours and no longer", () => {
    expect(gotANo({ ...sent, endedAt: hoursAgo(23.9) }, NOW)).toBe(true);
    expect(gotANo({ ...sent, endedAt: hoursAgo(24) }, NOW)).toBe(false);
    expect(gotANo({ ...sent, endedAt: null }, NOW)).toBe(false);
  });

  it("is never one that did not reach the host, a member's booking, or one that became a call", () => {
    expect(gotANo({ ...sent, requestedAt: null, stage: "ran_out", endedReason: "the card was not entered in time" }, NOW)).toBe(false);
    expect(gotANo({ ...sent, source: "member", stage: "ran_out", endedReason: "not booked" }, NOW)).toBe(false);
    expect(gotANo({ ...sent, callId: "a-call" }, NOW)).toBe(false);
  });

  it("is not one the host answered with another time, one a block ended, or one the customer cancelled", () => {
    expect(gotANo({ ...sent, stage: "passed_over", endedReason: PASSED_OVER.proposed }, NOW)).toBe(false);
    expect(gotANo({ ...sent, stage: "ran_out", endedReason: "the request could not go ahead" }, NOW)).toBe(false);
    expect(gotANo({ ...sent, stage: "ran_out", endedReason: "replaced by a newer request" }, NOW)).toBe(false);
    expect(gotANo({ ...sent, stage: "taken_back", endedReason: "taken back" }, NOW)).toBe(false);
    expect(gotANo({ ...sent, stage: "waiting", endedReason: null, endedAt: null }, NOW)).toBe(false);
  });

  it("is never said to have lost to someone else (plans/135)", () => {
    for (const ended of [{ stage: "passed_over", endedReason: PASSED_OVER.anotherRequest }, { stage: "declined", endedReason: TIME_TAKEN }, { stage: "ran_out", endedReason: TIME_TAKEN }]) {
      expect(requestWords({ source: "customer", ...ended })).toBe(TIME_TAKEN);
    }
  });
});
