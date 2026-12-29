import { describe, expect, it } from "vitest";
import { afterJudgement, AWAY, awayFrom, canLiftHerself, isAway, judgeCall, judgeKeptOut, type HostCount } from "./rules";

const booked = { source: "customer", cancelled: false, recordComplete: true, hostSeconds: 0, customerSeconds: 600 };
const fresh: HostCount = { pausedAt: null, missedInARow: 0, onTrial: false, countFrom: null };
const at = (iso: string) => ({ startsAt: new Date(iso) });

describe("judging one call (plans/99)", () => {
  it("the other person waited and she was there for zero seconds: missed", () => {
    expect(judgeCall(booked)).toBe("missed");
    expect(judgeCall({ ...booked, source: "member" })).toBe("missed");
    expect(judgeCall({ ...booked, customerSeconds: 1 })).toBe("missed");
  });

  it("she was in the room at all, however late or short: she came", () => {
    expect(judgeCall({ ...booked, hostSeconds: 1 })).toBe("came");
    expect(judgeCall({ ...booked, hostSeconds: 30, customerSeconds: 0 })).toBe("came");
  });

  it("the customer shut her out (a block during the call, or his own End call now) and she has no time in it: neither way; she was in it: she came", () => {
    expect(judgeCall({ ...booked, customerSeconds: 20, customerShutHerOut: true })).toBe("neither");
    expect(judgeCall({ ...booked, hostSeconds: 5, customerShutHerOut: true })).toBe("came");
    // Not shut out (it ran to its end, or she ended it herself): a miss as always.
    expect(judgeCall({ ...booked, customerShutHerOut: false })).toBe("missed");
  });

  it("a call both missed counts neither way", () => {
    expect(judgeCall({ ...booked, customerSeconds: 0 })).toBe("neither");
  });

  it("a cancelled call, a record that is not complete, and a call from Available now count neither way", () => {
    expect(judgeCall({ ...booked, cancelled: true })).toBe("neither");
    expect(judgeCall({ ...booked, recordComplete: false })).toBe("neither");
    expect(judgeCall({ ...booked, hostSeconds: null, customerSeconds: null })).toBe("neither");
    expect(judgeCall({ ...booked, source: "now" })).toBe("neither");
    // Nor a call a check script made, or one with no booking: neither a miss nor "she came".
    expect(judgeCall({ ...booked, source: "admin" })).toBe("neither");
    expect(judgeCall({ ...booked, source: null })).toBe("neither");
    expect(judgeCall({ ...booked, source: null, hostSeconds: 600 })).toBe("neither");
    // A call Connect cancelled after her last failed face check: a booked one is a missed call, any other is not.
    expect([judgeKeptOut("customer"), judgeKeptOut("member"), judgeKeptOut("now"), judgeKeptOut("admin"), judgeKeptOut(null)]).toEqual(["missed", "missed", "neither", "neither", "neither"]);
  });
});

describe("what a judged call does to her count (plans/99)", () => {
  it("one missed call is counted and pauses nothing", () => {
    expect(afterJudgement(fresh, at("2027-03-05T15:00:00Z"), "missed")).toEqual({ missedInARow: 1, onTrial: false, pause: null });
  });

  it("the second missed call in a row pauses her, and she can lift it herself", () => {
    expect(afterJudgement({ ...fresh, missedInARow: 1 }, at("2027-03-08T10:00:00Z"), "missed")).toEqual({ missedInARow: 0, onTrial: false, pause: "host" });
  });

  it("a call she came to in between puts the count back to zero", () => {
    expect(afterJudgement({ ...fresh, missedInARow: 1 }, at("2027-03-06T10:00:00Z"), "came")).toEqual({ missedInARow: 0, onTrial: false, pause: null });
  });

  it("a call that counts neither way changes nothing, so two misses around it are still in a row", () => {
    expect(afterJudgement({ ...fresh, missedInARow: 1 }, at("2027-03-06T10:00:00Z"), "neither")).toBeNull();
  });

  it("after she lifted the pause herself, coming to her next booked call resets everything", () => {
    const lifted: HostCount = { pausedAt: null, missedInARow: 0, onTrial: true, countFrom: new Date("2027-03-09T08:00:00Z") };
    expect(afterJudgement(lifted, at("2027-03-10T10:00:00Z"), "came")).toEqual({ missedInARow: 0, onTrial: false, pause: null });
  });

  it("after she lifted the pause herself, missing her next booked call pauses her, and only an admin lifts it", () => {
    const lifted: HostCount = { pausedAt: null, missedInARow: 0, onTrial: true, countFrom: new Date("2027-03-09T08:00:00Z") };
    expect(afterJudgement(lifted, at("2027-03-10T10:00:00Z"), "missed")).toEqual({ missedInARow: 0, onTrial: false, pause: "admin" });
  });

  it("a call that was to start before the pause was lifted does not decide", () => {
    const lifted: HostCount = { pausedAt: null, missedInARow: 0, onTrial: true, countFrom: new Date("2027-03-09T08:00:00Z") };
    expect(afterJudgement(lifted, at("2027-03-08T10:00:00Z"), "missed")).toBeNull();
    expect(afterJudgement(lifted, at("2027-03-08T10:00:00Z"), "came")).toBeNull();
  });

  it("while she is paused, a judged call changes nothing", () => {
    const paused: HostCount = { ...fresh, pausedAt: new Date("2027-03-08T10:40:00Z") };
    expect(afterJudgement(paused, at("2027-03-08T11:00:00Z"), "missed")).toBeNull();
    expect(afterJudgement(paused, at("2027-03-08T11:00:00Z"), "came")).toBeNull();
  });
});

describe("who can lift a pause (plans/99)", () => {
  it("she herself only the first kind of pause", () => {
    expect(canLiftHerself({ callsPausedAt: new Date(), callsPauseLift: "host" })).toBe(true);
    expect(canLiftHerself({ callsPausedAt: new Date(), callsPauseLift: "admin" })).toBe(false);
    expect(canLiftHerself({ callsPausedAt: null, callsPauseLift: null })).toBe(false);
  });
});

describe("a host who is away (plans/155)", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, n, 12));

  it("14 whole days without a sign of life and three different customers: both, at the same moment", () => {
    expect(isAway(day(1), 3, day(15))).toBe(true);
    expect(isAway(day(1), 3, new Date(day(15).getTime() - 1))).toBe(false);
    expect(isAway(day(1), 2, day(20))).toBe(false);
    expect(isAway(null, 5, day(20))).toBe(false);
  });

  it("is counted from her last sign of life, or from the lift of a pause where that is later", () => {
    expect(awayFrom({ lastActiveAt: day(1), awayFrom: null })).toEqual(day(1));
    expect(awayFrom({ lastActiveAt: day(1), awayFrom: day(5) })).toEqual(day(5));
    expect(awayFrom({ lastActiveAt: day(9), awayFrom: day(5) })).toEqual(day(9));
    // A host with no date at all is left alone.
    expect(awayFrom({ lastActiveAt: null, awayFrom: day(5) })).toBeNull();
  });

  it("leaves the count of missed calls running: her booked calls stay booked, and are judged", () => {
    const away: HostCount = { pausedAt: day(15), pauseReason: AWAY, missedInARow: 1, onTrial: false, countFrom: null };
    // One miss before she went away and one while she is paused for it: two in a row, the pause for missed calls.
    expect(afterJudgement(away, { startsAt: day(16) }, "missed")).toEqual({ missedInARow: 0, onTrial: false, pause: "host" });
    expect(afterJudgement({ ...away, missedInARow: 0 }, { startsAt: day(16) }, "missed")).toEqual({ missedInARow: 1, onTrial: false, pause: null });
    expect(afterJudgement(away, { startsAt: day(16) }, "came")).toEqual({ missedInARow: 0, onTrial: false, pause: null });
    // "Her next call decides" stays as it was.
    expect(afterJudgement({ ...away, missedInARow: 0, onTrial: true }, { startsAt: day(16) }, "missed")).toEqual({ missedInARow: 0, onTrial: false, pause: "admin" });
    // The pause for missed calls itself still stops the counting.
    expect(afterJudgement({ ...away, pauseReason: null }, { startsAt: day(16) }, "missed")).toBeNull();
  });

  it("is always hers to lift", () => {
    expect(canLiftHerself({ callsPausedAt: new Date(), callsPauseLift: "host", callsPauseReason: AWAY })).toBe(true);
    expect(canLiftHerself({ callsPausedAt: new Date(), callsPauseLift: null, callsPauseReason: AWAY })).toBe(true);
    expect(canLiftHerself({ callsPausedAt: null, callsPauseLift: null, callsPauseReason: null })).toBe(false);
  });
});
