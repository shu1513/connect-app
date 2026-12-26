import { describe, expect, it } from "vitest";
import { STAND_IN_WINDOW, standInCount, standInGivesUp, standInInTime, standInOutcome, standInStep } from "./stand-in-rules";
import { STAND_IN_MINUTES, STAND_IN_REPORT_HOURS } from "./stand-in-numbers";

// plans/179-someone-else-took-my-call-without-staff.md, part 1. Maya is the host, Sam the customer.

describe("what the app does with the money of a reported call, by the call's record", () => {
  const record = { cancelled: false, final: true, addsUp: true, togetherSeconds: 60, pastCutOff: false };

  it("the founder's number is 3 minutes, and a report is taken for 24 hours", () => {
    expect([STAND_IN_MINUTES, STAND_IN_REPORT_HOURS]).toEqual([3, 24]);
  });

  it("together for 3 minutes or less: Sam is not charged, to the second", () => {
    expect(standInStep({ ...record, togetherSeconds: 1 })).toBe("give_back");
    expect(standInStep({ ...record, togetherSeconds: 180 })).toBe("give_back");
    // They met only in the minutes before the booked start: nothing of the booked time was spent together.
  });

  it("together for longer: charged as usual", () => {
    expect(standInStep({ ...record, togetherSeconds: 181 })).toBe("as_usual");
    expect(standInStep({ ...record, togetherSeconds: 1800 })).toBe("as_usual");
  });

  it("nothing is decided before the record is final, however short the call looks so far", () => {
    expect(standInStep({ ...record, final: false, togetherSeconds: 5 })).toBe("wait");
    expect(standInStep({ ...record, addsUp: false, togetherSeconds: 5 })).toBe("wait");
    expect(standInStep({ ...record, final: false, togetherSeconds: 0 })).toBe("wait");
  });

  it("a record that never becomes final, or does not add up, ends at the cut-off", () => {
    expect(standInStep({ ...record, final: false, pastCutOff: true })).toBe("cut_off");
    expect(standInStep({ ...record, addsUp: false, pastCutOff: true })).toBe("cut_off");
    // A finished record decides, also when it is read late.
    expect(standInStep({ ...record, pastCutOff: true })).toBe("give_back");
    expect(standInStep({ ...record, togetherSeconds: 600, pastCutOff: true })).toBe("as_usual");
  });

  it("a call that was cancelled (he reported from its room before the start, and his block cancelled it) costs what cancelling costs, at once", () => {
    expect(standInStep({ ...record, cancelled: true, final: false, addsUp: false, togetherSeconds: 0 })).toBe("as_usual");
    expect(standInStep({ ...record, cancelled: true, togetherSeconds: 0 })).toBe("as_usual");
  });

  it("the finished record shows the two never met: the report was let in on a guess, and the call is charged as usual", () => {
    expect(standInStep({ ...record, togetherSeconds: 0 })).toBe("never_met");
  });
});

describe("what is written on the report once the step is done", () => {
  const nothing = { moving: false, marked: false, taken: false, toCharge: false, withBank: false };

  it("nothing is written while money of the call is in between", () => {
    for (const step of ["give_back", "as_usual", "never_met", "cut_off"] as const) {
      expect(standInOutcome(step, { ...nothing, moving: true })).toBe("later");
      expect(standInOutcome(step, { ...nothing, marked: true })).toBe("later");
    }
  });

  it("3 minutes or less: not charged once nothing is taken and nothing is left to charge", () => {
    expect(standInOutcome("give_back", nothing)).toBe("not_charged");
    // A refund that Stripe answered with "failed" leaves the money taken: tried again, nothing written.
    expect(standInOutcome("give_back", { ...nothing, taken: true })).toBe("later");
    expect(standInOutcome("give_back", { ...nothing, toCharge: true })).toBe("later");
  });

  it("a charge Sam's bank has disputed is not given back as well: the bank decides it, once nothing else of the call is open", () => {
    // ("taken" does not count the disputed payment itself.)
    expect(standInOutcome("give_back", { ...nothing, withBank: true })).toBe("with_bank");
    // The bank's "no" to one payment says nothing while another is still on its way back, still taken, or still to charge:
    // a $30.00 card charge beside $10.00 of a disputed month is given back first.
    expect(standInOutcome("give_back", { ...nothing, withBank: true, moving: true })).toBe("later");
    expect(standInOutcome("give_back", { ...nothing, withBank: true, taken: true })).toBe("later");
    expect(standInOutcome("give_back", { ...nothing, withBank: true, toCharge: true })).toBe("later");
    expect(standInOutcome("give_back", { ...nothing, withBank: true, marked: true })).toBe("later");
  });

  it("the app stops trying by itself a week after the call's booked end", () => {
    const end = new Date("2027-01-10T20:00:00Z");
    expect(standInGivesUp(end, new Date("2027-01-17T19:59:59Z"))).toBe(false);
    expect(standInGivesUp(end, new Date("2027-01-17T20:00:00Z"))).toBe(true);
  });

  it("longer than 3 minutes: charged as usual, or nothing was left to charge", () => {
    expect(standInOutcome("as_usual", { ...nothing, taken: true })).toBe("charged");
    expect(standInOutcome("as_usual", { ...nothing, toCharge: true })).toBe("charged");
    expect(standInOutcome("as_usual", nothing)).toBe("nothing_left");
    expect(standInOutcome("never_met", { ...nothing, toCharge: true })).toBe("charged");
    expect(standInOutcome("never_met", nothing)).toBe("nothing_left");
  });

  it("at the cut-off: what was taken stays taken, and otherwise Sam is not charged", () => {
    expect(standInOutcome("cut_off", { ...nothing, taken: true })).toBe("charged");
    expect(standInOutcome("cut_off", nothing)).toBe("not_charged");
  });
});

describe("for how long the report can be made", () => {
  const end = new Date("2026-12-26T18:30:00Z");
  it("for 24 hours after the call's booked end, to the second", () => {
    expect(standInInTime(end, new Date("2026-12-26T18:00:00Z"))).toBe(true);
    expect(standInInTime(end, new Date("2026-12-27T18:30:00Z"))).toBe(true);
    expect(standInInTime(end, new Date("2026-12-27T18:30:01Z"))).toBe(false);
    expect(standInInTime(end, new Date("2027-01-20T12:00:00Z"))).toBe(false);
  });
});

describe("the window after a first report: the host's next 10 calls or 90 days", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 86_400_000);
  /** A report made the day after its call. */
  const report = (reporterId: string, callDay: number) => ({ reporterId, createdAt: day(callDay + 1), callStartsAt: day(callDay) });
  const callsOn = (...days: number[]) => days.map(day);

  it("no report, one report, and the same customer twice: never two", () => {
    expect(standInCount([], [])).toBe(0);
    expect(standInCount([report("sam", 0)], callsOn(0))).toBe(1);
    expect(standInCount([report("sam", 0), report("sam", 3)], callsOn(0, 3))).toBe(1);
  });

  it("a different customer within the window makes two, in whatever order the reports are handed in", () => {
    expect(standInCount([report("sam", 0), report("ben", 5)], callsOn(0, 2, 5))).toBe(2);
    expect(standInCount([report("ben", 5), report("sam", 0)], callsOn(0, 2, 5))).toBe(2);
  });

  it("the second report's own call is one of her next 10 calls: the 10th counts, the 11th does not", () => {
    const tenth = callsOn(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
    expect(standInCount([report("sam", 0), report("ben", 10)], tenth)).toBe(2);
    expect(standInCount([report("sam", 0), report("ben", 11)], [...tenth, day(11)])).toBe(1);
  });

  it("only calls the two people were in are counted: they are the ones handed in", () => {
    // Eleven days with a call booked, but she and her customer were in only three of them.
    expect(standInCount([report("sam", 0), report("ben", 11)], callsOn(0, 4, 11))).toBe(2);
  });

  it("after 90 days the count is back at one, with few calls in between", () => {
    // (Counted from the first report to the second: 90 days are still inside, 91 are not.)
    expect(standInCount([report("sam", 0), report("ben", 90)], callsOn(0, 90))).toBe(2);
    expect(standInCount([report("sam", 0), report("ben", 91)], callsOn(0, 91))).toBe(1);
  });

  it("a report after the window opens a new one: a third customer inside that one makes two", () => {
    const calls = callsOn(0, 100, 105);
    expect(standInCount([report("sam", 0), report("ben", 100)], calls)).toBe(1);
    expect(standInCount([report("sam", 0), report("ben", 100), report("ann", 105)], calls)).toBe(2);
  });

  it("two customers who report calls of the same afternoon, the earlier call reported last", () => {
    const early = { reporterId: "ben", createdAt: day(2), callStartsAt: day(0) };
    const late = { reporterId: "sam", createdAt: day(1), callStartsAt: new Date(day(0).getTime() + 3_600_000) };
    expect(standInCount([late, early], [early.callStartsAt, late.callStartsAt])).toBe(2);
  });

  it("twelve calls in one day, the first and the twelfth reported: outside the window, whichever is reported first", () => {
    const hour = (n: number) => new Date(day(0).getTime() + n * 3_600_000);
    const calls = Array.from({ length: 12 }, (_, n) => hour(n));
    const sam = { reporterId: "sam", createdAt: day(1), callStartsAt: hour(0) };
    const lena = { reporterId: "lena", createdAt: new Date(day(1).getTime() + 60_000), callStartsAt: hour(11) };
    expect(standInCount([sam, lena], calls)).toBe(1);
    expect(standInCount([{ ...lena, createdAt: day(1) }, { ...sam, createdAt: lena.createdAt }], calls)).toBe(1);
  });

  it("a customer's own earlier report does not hide his later one: Sam reports calls 1 and 10, Lena call 12", () => {
    const calls = callsOn(...Array.from({ length: 12 }, (_, n) => n + 1));
    expect(standInCount([report("sam", 1), report("sam", 10), report("lena", 12)], calls)).toBe(2);
    expect(standInCount([report("sam", 1), report("lena", 12)], calls)).toBe(1);
  });

  it("the numbers", () => {
    expect(STAND_IN_WINDOW).toEqual({ calls: 10, days: 90 });
  });
});
