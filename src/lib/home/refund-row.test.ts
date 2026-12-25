import { describe, expect, it } from "vitest";
import { REFUND_ROW_HALVES, refundRowAnswerBy, refundRowCall, refundRowLead, refundRowsInOrder, type RefundRow } from "./refund-row";
import { REFUND_WORDS } from "./refund-words";

const row = (callId: string, askedAt: string, answerBy: string | null): RefundRow => ({ callId, name: "Sam", startsAt: "2026-12-24T17:00:00.000Z", askedAt, answerBy });

describe('the row "Sam asked for a refund"', () => {
  it("says who asked, as her email does, and never what happens when she waits", () => {
    expect(refundRowLead("Sam")).toBe("Sam asked for a refund");
    expect(REFUND_ROW_HALVES.call).toBe(" call");
    expect(REFUND_ROW_HALVES.answerBy).toBe("Answer by ");
    // Each sentence whole, with the day or the time for the reader's own device to write.
    expect(refundRowCall("2026-12-24T17:00:00.000Z")).toEqual([{ time: "2026-12-24T17:00:00.000Z" }, " call"]);
    expect(refundRowAnswerBy("2026-12-25T19:02:00.000Z")).toEqual(["Answer by ", { time: "2026-12-25T19:02:00.000Z" }]);
  });

  it("puts the requests with a time to answer by first, the soonest first", () => {
    const rows = [row("late", "2026-12-24T18:00:00.000Z", "2026-12-25T20:00:00.000Z"), row("none", "2026-12-20T18:00:00.000Z", null), row("soon", "2026-12-24T19:00:00.000Z", "2026-12-25T19:00:00.000Z")];
    expect(refundRowsInOrder(rows).map((one) => one.callId)).toEqual(["soon", "late", "none"]);
  });

  it("then the ones without such a time, the one that has waited longest first", () => {
    const rows = [row("newer", "2026-12-23T18:00:00.000Z", null), row("older", "2026-12-21T18:00:00.000Z", null)];
    expect(refundRowsInOrder(rows).map((one) => one.callId)).toEqual(["older", "newer"]);
  });

  it("a language that puts the day or the time elsewhere has them there (a made-up translation)", () => {
    const made = { rowLead: "Rückerstattung erbeten von {name}", rowCall: "Gespräch vom <when></when>" } as never;
    expect(refundRowLead("Sam", made, "de")).toBe("Rückerstattung erbeten von Sam");
    expect(refundRowCall("2026-12-24T17:00:00.000Z", made, "de")).toEqual(["Gespräch vom ", { time: "2026-12-24T17:00:00.000Z" }]);
    expect(refundRowAnswerBy("2026-12-25T19:02:00.000Z", { answerBy: "Bis <when></when> antworten" } as never, "de")).toEqual(["Bis ", { time: "2026-12-25T19:02:00.000Z" }, " antworten"]);
    // What an app built before reads stays the English halves, in English order.
    expect(REFUND_ROW_HALVES).toEqual({ call: " call", answerBy: "Answer by " });
  });

  it("a customer whose name may not be shown: the stand-in of the sentence's own language, the English one while the sentence waits", () => {
    const standIn = { said: "Dieser Kunde", english: "This customer" };
    // The stand-in is translated (the area "person"), the row's sentence waits: English through and through.
    expect(refundRowLead(standIn, REFUND_WORDS, "de")).toBe("This customer asked for a refund");
    expect(refundRowLead(standIn, { ...REFUND_WORDS, rowLead: "‹{name} asked for a refund›" } as never, "de")).toBe("‹This customer asked for a refund›");
    // The sentence is translated: the reader's stand-in.
    expect(refundRowLead(standIn, { rowLead: "Rückerstattung erbeten von {name}", rowCall: "Gespräch vom <when></when>" } as never, "de")).toBe("Rückerstattung erbeten von Dieser Kunde");
    // In English, as always.
    expect(refundRowLead({ said: "This customer", english: "This customer" })).toBe("This customer asked for a refund");
  });

  it("leaves the list it was given as it was", () => {
    const rows = [row("b", "2026-12-23T18:00:00.000Z", null), row("a", "2026-12-21T18:00:00.000Z", null)];
    refundRowsInOrder(rows);
    expect(rows.map((one) => one.callId)).toEqual(["b", "a"]);
  });
});
