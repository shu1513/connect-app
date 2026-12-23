import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { onwardFrom, openedFromHome, openRequestPath } from "./request-onward";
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
    // A later time: the email about her "Accept" is promised. A call asked for right now gets no email (plans/140), so none is promised.
    expect(onwardFrom(asked, "customer", null)).toEqual({ path: "/", notice: "Your request was sent. You will get an email when the host accepts." });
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

describe("a waiting request opened from the home page (plans/143, rule C1)", () => {
  it("is shown only to its customer, only while it waits, and only when \"Open\" led there", () => {
    expect(openRequestPath("b-1")).toBe("/bookings/b-1?open=1");
    expect(openedFromHome(asked, "customer", "1")).toBe(true);
    // Right after sending, and after the card step, the address comes without "open": it leads on as before.
    expect(openedFromHome(asked, "customer", undefined)).toBe(false);
    expect(openedFromHome(asked, "customer", ["1", "1"])).toBe(false);
    expect(openedFromHome(asked, "host", "1")).toBe(false);
    for (const stage of ["card", "paying", "accepted", "declined", "passed_over", "ran_out", "taken_back"]) expect(openedFromHome({ ...asked, stage }, "customer", "1")).toBe(false);
  });

  it("never a call asked for right now: its row keeps \"Cancel request\", and its address leads to the countdown", () => {
    expect(openedFromHome({ ...asked, source: "now" }, "customer", "1")).toBe(false);
  });
});
