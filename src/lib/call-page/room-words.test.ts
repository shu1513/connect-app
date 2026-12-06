import { describe, expect, it } from "vitest";
import { PAY_AFTER_COUNTDOWN_SECONDS, PAY_AFTER_ROOM_WORDS } from "./room-words";

describe("the call screen of a call now that is paid for afterwards (plans/85-call-now-pay-after.md)", () => {
  const anna = { role: "customer" as const, other: "Anna" };
  const ben = { role: "host" as const, other: "Ben" };

  it("the countdown runs for 2 minutes", () => {
    expect(PAY_AFTER_COUNTDOWN_SECONDS).toBe(120);
  });

  it("says from the first second when the call ends and why, when a booked call is near (decision 14)", () => {
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "host_next", ...anna, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because Anna has another call at 2:00 PM.");
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "host_next", ...ben, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because you have another call at 2:00 PM.");
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "customer_next", ...anna, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because you have another call at 2:00 PM.");
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "customer_next", ...ben, at: "1:58 PM", nextAt: "2:00 PM" })).toBe("This call ends at 1:58 PM because Ben has another call at 2:00 PM.");
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "longest", ...anna, at: "7:42 PM", nextAt: null })).toBe("This call ends at 7:42 PM: 6 hours is the longest a call can run.");
    expect(PAY_AFTER_ROOM_WORDS.endsAt({ why: "bank_no", ...anna, at: "1:17 PM", nextAt: null })).toBe("This call ends at 1:17 PM: your card payment did not go through. You can pay after the call.");
  });

  it("a reason that only the last minutes have makes no line before them", () => {
    for (const why of ["alone", "waiting", "no_more"] as const) expect(PAY_AFTER_ROOM_WORDS.endsAt({ why, ...anna, at: "1:17 PM", nextAt: null })).toBeNull();
  });

  it("the countdown never runs without its reason, and each of the two reads their own (decision 7)", () => {
    expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why: "bank_no", ...anna, nextAt: null })).toBe("Your card payment did not go through. You can pay after the call.");
    expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why: "bank_no", ...ben, nextAt: null })).toBe("The customer's payment did not go through.");
    expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why: "host_next", ...anna, nextAt: "2:00 PM" })).toBe("Anna has another call at 2:00 PM.");
    expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why: "longest", ...ben, nextAt: null })).toBe("6 hours is the longest a call can run.");
    for (const why of ["alone", "waiting", "no_more"] as const) {
      for (const who of [anna, ben]) expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why, ...who, nextAt: null }).length).toBeGreaterThan(10);
    }
    // The host is never told what the customer's bank said beyond "did not go through", and the customer's own words are not shown to her.
    expect(PAY_AFTER_ROOM_WORDS.countdownReason({ why: "waiting", ...ben, nextAt: null })).toBe("The customer's bank has not answered yet.");
  });

  it("while nothing ends the call, the line says that it has no length and what is paid", () => {
    expect(PAY_AFTER_ROOM_WORDS.goesOn("customer", "$20.00", "$1.33")).toBe("No fixed length: the call goes on until one of you ends it. You pay $20.00 per 15 minutes ($1.33 a minute) for the time you are both in it.");
    expect(PAY_AFTER_ROOM_WORDS.goesOn("host", "$20.00", "$1.33")).toBe("No fixed length: the call goes on until one of you ends it. The customer pays $20.00 per 15 minutes for the time you are both in it.");
  });
});
