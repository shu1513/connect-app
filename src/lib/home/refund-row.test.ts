import { describe, expect, it } from "vitest";
import { REFUND_ROW_WORDS, refundRowsInOrder, type RefundRow } from "./refund-row";

const row = (callId: string, askedAt: string, answerBy: string | null): RefundRow => ({ callId, name: "Sam", startsAt: "2026-12-24T17:00:00.000Z", askedAt, answerBy });

describe('the row "Sam asked for a refund"', () => {
  it("says who asked, as her email does, and never what happens when she waits", () => {
    expect(REFUND_ROW_WORDS.lead("Sam")).toBe("Sam asked for a refund");
    expect(REFUND_ROW_WORDS.call).toBe(" call");
    expect(REFUND_ROW_WORDS.answerBy).toBe("Answer by ");
  });

  it("puts the requests with a time to answer by first, the soonest first", () => {
    const rows = [row("late", "2026-12-24T18:00:00.000Z", "2026-12-25T20:00:00.000Z"), row("none", "2026-12-20T18:00:00.000Z", null), row("soon", "2026-12-24T19:00:00.000Z", "2026-12-25T19:00:00.000Z")];
    expect(refundRowsInOrder(rows).map((one) => one.callId)).toEqual(["soon", "late", "none"]);
  });

  it("then the ones without such a time, the one that has waited longest first", () => {
    const rows = [row("newer", "2026-12-23T18:00:00.000Z", null), row("older", "2026-12-21T18:00:00.000Z", null)];
    expect(refundRowsInOrder(rows).map((one) => one.callId)).toEqual(["older", "newer"]);
  });

  it("leaves the list it was given as it was", () => {
    const rows = [row("b", "2026-12-23T18:00:00.000Z", null), row("a", "2026-12-21T18:00:00.000Z", null)];
    refundRowsInOrder(rows);
    expect(rows.map((one) => one.callId)).toEqual(["b", "a"]);
  });
});
