import { describe, expect, it } from "vitest";
import { nextCallStand } from "./next-call-rules";

const open = { state: "open" as const, soon: false };
const base = { role: "customer" as const, bookAgain: true, cancelled: false, safetyEnded: false, booked: false, rated: false, rating: open };

describe('"Next call with …" after a call (plans/157)', () => {
  it("is for a customer whose call took place and whose host can be booked", () => {
    expect(nextCallStand(base)).toBe("show");
  });

  it("is never for the host or the founder", () => {
    expect(nextCallStand({ ...base, role: "host" })).toBe("no");
    expect(nextCallStand({ ...base, role: "admin" })).toBe("no");
  });

  it("is not shown when her page cannot be booked from (hidden, paused, a block either way)", () => {
    expect(nextCallStand({ ...base, bookAgain: false })).toBe("no");
  });

  it("is not shown after a cancelled call, or a booked call ended with its safety button", () => {
    expect(nextCallStand({ ...base, cancelled: true })).toBe("no");
    expect(nextCallStand({ ...base, safetyEnded: true })).toBe("no");
  });

  it("is not shown when he already has a call booked with her (the founder, 21 December 2026)", () => {
    expect(nextCallStand({ ...base, booked: true })).toBe("no");
  });

  it("is not shown once he has rated: he is past this step", () => {
    expect(nextCallStand({ ...base, rated: true })).toBe("no");
  });

  it("goes by the stars' own answer: no screen after a call that cannot be rated", () => {
    expect(nextCallStand({ ...base, rating: { state: "never", soon: false } })).toBe("no");
    expect(nextCallStand({ ...base, rating: { state: "too_late", soon: false } })).toBe("no");
    expect(nextCallStand({ ...base, rating: { state: "not_yet", soon: false } })).toBe("no");
    expect(nextCallStand({ ...base, rating: null })).toBe("no");
  });

  it("waits while the call's record is a second or two away, and shows nothing yet", () => {
    expect(nextCallStand({ ...base, rating: { state: "not_yet", soon: true } })).toBe("wait");
  });
});
