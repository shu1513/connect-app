import { describe, expect, it } from "vitest";
import { isClosedHow, owedByHandRow, stoppedPayBackOf } from "./owed-by-hand-rules";

const LINE = "0b0e6a52-6f0c-4a55-9d0e-2f3a7c1d9e11";
const PERSON = "Zk3vQ9pLm2";

describe("which lines of \"Owed by hand\" are a member's pay-back that could not go to the card", () => {
  it("knows such a line by its key, as the step that stops a pay-back writes it", () => {
    expect(stoppedPayBackOf({ reason: "refund_failed", key: `refund_failed:pay-back:${LINE}:${PERSON}` })).toBe(LINE);
  });

  it("leaves every other line a note and nothing more: a tip's or contribution's refund, a call's refund, a host's line", () => {
    expect(stoppedPayBackOf({ reason: "refund_failed", key: `refund_failed:contribution-refund:${LINE}:${PERSON}` })).toBeNull();
    expect(stoppedPayBackOf({ reason: "refund_failed", key: `refund_failed:refund:${LINE}:${PERSON}` })).toBeNull();
    // The host's own line of the same event (what Stripe took out of the host's own account) is not the member's pay-back.
    expect(stoppedPayBackOf({ reason: "taken_from_own_account", key: `taken_from_own_account:pay-back:${LINE}:${PERSON}` })).toBeNull();
    expect(stoppedPayBackOf({ reason: "refund_failed", key: `refund_failed:pay-back:not-an-id:${PERSON}` })).toBeNull();
    expect(stoppedPayBackOf({ reason: "refund_failed", key: `x:refund_failed:pay-back:${LINE}:${PERSON}` })).toBeNull();
  });

  // Plans/182, part 10: the founder pays these lines by hand, so each is stored with the money its amount is in.
  it("stores a line with the money its amount is in, never the column's US dollars by default", () => {
    const item = { personId: PERSON, reason: "fell_away", amountCents: 8000, event: `debt:${LINE}`, paymentId: "p1", debtId: LINE };
    expect(owedByHandRow({ ...item, currency: "aud" })).toEqual({ personId: PERSON, reason: "fell_away", amountCents: 8000, currency: "aud", paymentId: "p1", debtId: LINE, refundId: null, key: `fell_away:debt:${LINE}:${PERSON}` });
    expect(owedByHandRow({ ...item, currency: "usd" }).currency).toBe("usd");
    // Stripe's three letters in small letters, as every other row keeps them.
    expect(owedByHandRow({ ...item, currency: "AUD" }).currency).toBe("aud");
    // The key names the reason, the event and the person, and not the money: the same amount is on the list once.
    expect(owedByHandRow({ ...item, currency: "aud" }).key).toBe(owedByHandRow({ ...item, currency: "usd" }).key);
    // An objection's line is about looking: its amount is never below nothing.
    expect(owedByHandRow({ ...item, reason: "objection_in_time", amountCents: -5, currency: "aud" }).amountCents).toBe(0);
  });

  it("takes only the two choices the founder has", () => {
    expect(isClosedHow("paid")).toBe(true);
    expect(isClosedHow("not_owed")).toBe(true);
    for (const other of ["", "done", "PAID", null, undefined, 1]) expect(isClosedHow(other)).toBe(false);
  });
});
