import { describe, expect, it, vi } from "vitest";

// Only the two plain rules are tested here; the rest of the file talks to the database and to Stripe.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/email", () => ({ queueEmail: vi.fn() }));
vi.mock("./stripe", () => ({ stripe: vi.fn(), lookUp: vi.fn() }));
vi.mock("./actions", () => ({ REFUND_SEND_TIMEOUT_MS: 10_000 }));
vi.mock("./operations", () => ({ SEARCH_WITHIN_MS: 10_000 }));

import { failedForGood, takesNoMoreRefunds } from "./refund-tries";

describe("a refund that can never be paid", () => {
  // Stripe's own words, as its test mode gave them on 15 December 2026 (the charge's and the card's numbers shortened).
  const STRIPES_NO = "A previous attempt to refund charge ch_3Un0KK to card card_1Un0KK failed";

  it("knows Stripe's 'no' to a charge one of whose refunds failed, and no other 'no'", () => {
    expect(takesNoMoreRefunds(STRIPES_NO)).toBe(true);
    expect(takesNoMoreRefunds("Insufficient funds in your Stripe balance to refund this amount.")).toBe(false);
    expect(takesNoMoreRefunds("Charge ch_3Un0KK has already been refunded.")).toBe(false);
    expect(takesNoMoreRefunds("The refund was not sent to Stripe in time, so this one did not send it.")).toBe(false);
    expect(takesNoMoreRefunds(null)).toBe(false);
    expect(takesNoMoreRefunds(undefined)).toBe(false);
  });

  it("ends a line for good when Stripe took the refund and it failed, or when Stripe gives that 'no'", () => {
    expect(failedForGood({ stripeRefundId: "re_1", why: "expired_or_canceled_card" })).toBe("failed");
    expect(failedForGood({ stripeRefundId: "re_1" })).toBe("failed");
    expect(failedForGood({ stripeRefundId: null, why: STRIPES_NO })).toBe("refused");
  });

  it("does not end a line whose refund failed because the customer disputed the charge: the dispute decides, and nothing is paid by hand", () => {
    expect(failedForGood({ stripeRefundId: "re_1", why: "charge_for_pending_refund_disputed" })).toBeNull();
  });

  it("leaves a line owed, to be tried again, after any other 'no' and after a request that was never sent", () => {
    expect(failedForGood({ stripeRefundId: null, why: "Insufficient funds in your Stripe balance to refund this amount." })).toBeNull();
    expect(failedForGood({ stripeRefundId: null, why: "Stripe shows this refund was never made." })).toBeNull();
    expect(failedForGood({ stripeRefundId: null })).toBeNull();
  });
});
