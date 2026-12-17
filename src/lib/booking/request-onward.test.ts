import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { onwardFrom } from "./request-onward";
import { TIME_TAKEN } from "./rules";

const asked = { source: "customer", stage: "waiting", endedReason: null, keptTimeId: null, keptOver: false, callId: null, totalCents: 2000, lengthMinutes: 30 };

describe("where a request's old address sends a person (plans/141)", () => {
  it("a request that became a call: both people to the call's page, with a message that came along", () => {
    const booked = { ...asked, stage: "accepted", callId: "call-1" };
    expect(onwardFrom(booked, "customer", null)).toEqual({ path: "/calls/call-1", notice: null });
    expect(onwardFrom(booked, "host", "Accepted.")).toEqual({ path: "/calls/call-1", notice: "Accepted." });
  });

  it("the host of a request that is no call: her list of requests, told how it ended when it has", () => {
    expect(onwardFrom(asked, "host", null)).toEqual({ path: "/host/requests", notice: null });
    expect(onwardFrom({ ...asked, stage: "declined", endedReason: "declined by the host" }, "host", "Declined.")).toEqual({ path: "/host/requests", notice: "Declined." });
    expect(onwardFrom({ ...asked, stage: "taken_back" }, "host", null)).toEqual({ path: "/host/requests", notice: "The customer cancelled this request." });
    expect(onwardFrom({ ...asked, stage: "ran_out", endedReason: "not answered in time" }, "host", null).notice).toBe("This request ended because it was not answered in time.");
  });

  it("the customer of a request that waits: the home page, told that it was sent", () => {
    expect(onwardFrom(asked, "customer", null)).toEqual({ path: "/", notice: "Your request was sent." });
    expect(onwardFrom({ ...asked, source: "now" }, "customer", null)).toEqual({ path: "/", notice: "Your request was sent." });
  });

  it("a message that came with the visit goes along as it is", () => {
    expect(onwardFrom(asked, "customer", "Your card was saved.")).toEqual({ path: "/", notice: "Your card was saved." });
  });

  it("a member's month that is being paid: the home page with no message of its own", () => {
    expect(onwardFrom({ ...asked, source: "member", stage: "paying" }, "customer", null)).toEqual({ path: "/", notice: null });
  });

  it("the customer of a request that ended: the home page, told how it ended and why", () => {
    const declined = onwardFrom({ ...asked, stage: "declined", endedReason: "declined by the host" }, "customer", null);
    expect(declined.path).toBe("/");
    expect(declined.notice).toBeTruthy();
    const noCard = onwardFrom({ ...asked, stage: "ran_out", endedReason: "the card was not entered in time" }, "customer", null);
    expect(noCard.notice).toContain("Reason: the card was not entered in time.");
  });

  it("never says that someone else was chosen (plans/135)", () => {
    for (const ended of [{ stage: "passed_over", endedReason: "the host accepted another request" }, { stage: "declined", endedReason: TIME_TAKEN }, { stage: "ran_out", endedReason: TIME_TAKEN }]) {
      const notice = onwardFrom({ ...asked, ...ended }, "customer", null).notice ?? "";
      expect(notice).not.toMatch(/another request|someone else|other request/i);
    }
  });
});
