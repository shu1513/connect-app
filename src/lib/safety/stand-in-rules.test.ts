import { describe, expect, it } from "vitest";
import { standInInTime, standInOutcome, standInStep } from "./stand-in-rules";
import { STAND_IN_MINUTES, STAND_IN_REPORT_HOURS } from "./stand-in-numbers";

// plans/179-someone-else-took-my-call-without-staff.md, part 1. Maya is the host, Sam the customer.

describe("what the app does with the money of a reported call, by the call's record", () => {
  const record = { cancelled: false, final: true, addsUp: true, everTogether: true, togetherSeconds: 60, pastCutOff: false };

  it("the founder's number is 3 minutes, and a report is taken for 24 hours", () => {
    expect([STAND_IN_MINUTES, STAND_IN_REPORT_HOURS]).toEqual([3, 24]);
  });

  it("together for 3 minutes or less: Sam is not charged, to the second", () => {
    expect(standInStep({ ...record, togetherSeconds: 1 })).toBe("give_back");
    expect(standInStep({ ...record, togetherSeconds: 180 })).toBe("give_back");
    // They met only in the minutes before the booked start: nothing of the booked time was spent together.
    expect(standInStep({ ...record, togetherSeconds: 0 })).toBe("give_back");
  });

  it("together for longer: charged as usual", () => {
    expect(standInStep({ ...record, togetherSeconds: 181 })).toBe("as_usual");
    expect(standInStep({ ...record, togetherSeconds: 1800 })).toBe("as_usual");
  });

  it("nothing is decided before the record is final, however short the call looks so far", () => {
    expect(standInStep({ ...record, final: false, togetherSeconds: 5 })).toBe("wait");
    expect(standInStep({ ...record, addsUp: false, togetherSeconds: 5 })).toBe("wait");
    expect(standInStep({ ...record, final: false, everTogether: false })).toBe("wait");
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
    expect(standInStep({ ...record, cancelled: true, everTogether: false })).toBe("as_usual");
  });

  it("the finished record shows the two never met: the report was let in on a guess, and the call is charged as usual", () => {
    expect(standInStep({ ...record, everTogether: false, togetherSeconds: 0 })).toBe("never_met");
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

  it("a charge Sam's bank has disputed is not given back as well: the bank decides it", () => {
    expect(standInOutcome("give_back", { ...nothing, taken: true, withBank: true })).toBe("with_bank");
    // The bank's "no" to one charge says nothing while another is still on its way back.
    expect(standInOutcome("give_back", { ...nothing, taken: true, withBank: true, moving: true })).toBe("later");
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
