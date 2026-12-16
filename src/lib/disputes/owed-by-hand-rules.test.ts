import { describe, expect, it } from "vitest";
import { isClosedHow, stoppedPayBackOf } from "./owed-by-hand-rules";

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

  it("takes only the two choices the founder has", () => {
    expect(isClosedHow("paid")).toBe(true);
    expect(isClosedHow("not_owed")).toBe(true);
    for (const other of ["", "done", "PAID", null, undefined, 1]) expect(isClosedHow(other)).toBe(false);
  });
});
