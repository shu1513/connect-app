import { describe, expect, it } from "vitest";
import type { Payment } from "@/db/schema";
import { paymentLine } from "./payment-line";

/** One payment of a call, with only what the line reads. `added`: it pays for time added during the call. */
const payment = (fields: { status?: string; kind?: string; added?: boolean; booked?: number; charged?: number | null; refunded?: number; needsReview?: boolean; payAfter?: boolean; unpaid?: boolean }) =>
  ({
    payAfter: fields.payAfter ?? false,
    unpaidAt: fields.unpaid ? new Date("2026-12-06T10:00:00.000Z") : null,
    extensionId: fields.added ? "an-extension" : null,
    kind: fields.kind ?? "card",
    status: fields.status ?? "charged",
    bookedCents: fields.booked ?? 4000,
    chargedCents: fields.charged ?? null,
    refundedCents: fields.refunded ?? 0,
    needsReview: fields.needsReview ?? false,
  }) as Payment;

describe("what a list of calls says about a call's money", () => {
  it("a call without a payment is free, and one whose price is not held yet says so", () => {
    expect(paymentLine([])).toBe("Free");
    expect(paymentLine([payment({ status: "awaiting_payment" })])).toBe("$40.00, not held yet");
  });

  it("a call with member time and the rest by card (plans/169) says both parts, before and after the hold and after the call", () => {
    const aside = payment({ kind: "member_call", status: "held", added: true, booked: 1000 });
    expect(paymentLine([payment({ status: "awaiting_payment", booked: 667 }), aside])).toBe("$10.00 of membership time set aside, $6.67 not held yet");
    expect(paymentLine([payment({ status: "held", booked: 667 }), aside])).toBe("$10.00 of membership time set aside, $6.67 held");
    expect(paymentLine([payment({ status: "charged", booked: 667, charged: 667 }), payment({ kind: "member_call", status: "charged", added: true, booked: 1000, charged: 1000 })])).toBe("Paid from the membership: $10.00, Charged $6.67");
  });

  it("nothing charged: the card was never charged anything", () => {
    expect(paymentLine([payment({ status: "closed_uncharged" })])).toBe("Not charged");
    // Marked as charged with nothing taken: not "Charged $0.00", and never "Refunded".
    expect(paymentLine([payment({ charged: 0 })])).toBe("Not charged");
  });

  it("charged and given back in full", () => {
    expect(paymentLine([payment({ charged: 4000, refunded: 4000 })])).toBe("Refunded in full");
    // The call and the time added to it, both given back.
    expect(paymentLine([payment({ charged: 4000, refunded: 4000 }), payment({ added: true, charged: 1333, refunded: 1333 })])).toBe("Refunded in full");
  });

  it("charged in part, or given back in part: what is left of the charge", () => {
    expect(paymentLine([payment({ charged: 2603 })])).toBe("Charged $26.03");
    expect(paymentLine([payment({ charged: 4000, refunded: 1500 })])).toBe("Charged $25.00");
  });

  it("the call's own payment given back while time added during it was charged is not \"Refunded in full\"", () => {
    expect(paymentLine([payment({ charged: 4000, refunded: 4000 }), payment({ added: true, charged: 1333 })])).toBe("Charged $13.33");
    expect(paymentLine([payment({ status: "closed_uncharged" }), payment({ added: true, charged: 1333 })])).toBe("Charged $13.33");
  });

  it("money that is only held stays as it was", () => {
    expect(paymentLine([payment({ status: "held" })])).toBe("$40.00 held");
    expect(paymentLine([payment({ status: "held", needsReview: true })])).toBe("$40.00 held, needs review");
    expect(paymentLine([payment({ charged: 4000, refunded: 4000 }), payment({ added: true, status: "held", booked: 1333 })])).toBe("Refunded in full, $13.33 held");
  });

  it("a member's call: the time paid from the membership stays as it was", () => {
    const own = { kind: "member_call" };
    expect(paymentLine([payment({ ...own, charged: 2000 })])).toBe("Paid from the membership: $20.00");
    expect(paymentLine([payment({ ...own, charged: 2000, refunded: 2000 })])).toBe("Paid from the membership: $0.00");
    expect(paymentLine([payment({ ...own, status: "held", booked: 2000 })])).toBe("$20.00 of membership time set aside");
    expect(paymentLine([payment({ ...own, status: "closed_uncharged" })])).toBe("Nothing used from the membership");
  });

  it("a member's call with time added by card: the words say that it is the card", () => {
    const own = payment({ kind: "member_call", charged: 2000 });
    expect(paymentLine([own, payment({ added: true, charged: 1333 })])).toBe("Paid from the membership: $20.00, Charged $13.33 by card");
    expect(paymentLine([own, payment({ added: true, charged: 1333, refunded: 1333 })])).toBe("Paid from the membership: $20.00, Card charge refunded in full");
    expect(paymentLine([own, payment({ added: true, charged: 0 })])).toBe("Paid from the membership: $20.00, Not charged by card");
  });

  it("a call now that is paid for after the call (plans/85): never \"not held yet\"; what is owed when a card payment did not go through", () => {
    const part = { payAfter: true, booked: 2000 };
    expect(paymentLine([payment({ ...part, status: "awaiting_payment" })])).toBe("Paid for after the call");
    // The first part held, the next hour waiting for its turn: what is held is said.
    expect(paymentLine([payment({ ...part, status: "held" }), payment({ ...part, added: true, booked: 8000, status: "awaiting_payment" })])).toBe("$20.00 held");
    // The bank said no for the second part: that is what is owed, whatever became of the first.
    expect(paymentLine([payment({ ...part, charged: 2000 }), payment({ ...part, added: true, booked: 1600, status: "awaiting_payment", unpaid: true })])).toBe("$16.00 not paid: the card payment did not go through");
    expect(paymentLine([payment({ ...part, charged: 2000 }), payment({ ...part, added: true, charged: 1600 })])).toBe("Charged $36.00");
  });
});
