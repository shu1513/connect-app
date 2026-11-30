import { describe, expect, it } from "vitest";
import { disputeInApp } from "./disputes-shown";

const about = (over: Partial<{ paymentId: string | null; monthId: string | null; contributionPaymentId: string | null }>) => ({ paymentId: null, monthId: null, contributionPaymentId: null, ...over });

describe("which bank disputes the app is shown", () => {
  it("one over a call's payment, and one over a membership's month", () => {
    expect(disputeInApp(about({ paymentId: "a-call's-payment" }))).toBe(true);
    expect(disputeInApp(about({ monthId: "a-month" }))).toBe(true);
  });

  it("never one over a contribution's payment, which is also what a tip is", () => {
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment" }))).toBe(false);
    // Whatever else the record should ever name beside it.
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment", paymentId: "a-call's-payment" }))).toBe(false);
    expect(disputeInApp(about({ contributionPaymentId: "a-tip's-payment", monthId: "a-month" }))).toBe(false);
  });

  it("nor a record that does not name exactly one thing", () => {
    expect(disputeInApp(about({}))).toBe(false);
    expect(disputeInApp(about({ paymentId: "a-call's-payment", monthId: "a-month" }))).toBe(false);
    expect(disputeInApp(about({ paymentId: "", monthId: "" }))).toBe(false);
  });
});
