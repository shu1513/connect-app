import { describe, expect, it } from "vitest";
import { REFUND_STATUS, refundStatusWord, type RefundStatusFacts } from "./status-words";

const facts = (over: Partial<RefundStatusFacts> = {}): RefundStatusFacts => ({ status: "asked", answers: [], refundedSince: false, leftCents: 0, stillHeld: false, atStake: true, ...over });

describe('a refund request\'s status in "Past calls"', () => {
  it("a call with several charges: \"Full refund\" only when nothing stays paid and nothing can still be taken", () => {
    // One charge was taken before the answer, and the answer let the other go.
    expect(refundStatusWord(facts({ status: "answered", answers: ["nothing"], leftCents: 2500 }))).toBe("Partial refund");
    // One charge was refunded whole, and another is still on hold.
    expect(refundStatusWord(facts({ refundedSince: true, leftCents: 0, stillHeld: true }))).toBe("Partial refund");
  });

  it("while it waits for an answer", () => {
    expect(refundStatusWord(facts())).toBe("Refund requested");
  });

  it("answered before the money was taken: by what was chosen for the charges", () => {
    expect(refundStatusWord(facts({ status: "answered", answers: ["nothing"] }))).toBe("Full refund");
    expect(refundStatusWord(facts({ status: "answered", answers: ["less"] }))).toBe("Partial refund");
    expect(refundStatusWord(facts({ status: "answered", answers: ["full"] }))).toBe("No refund");
    // A call with time added: one answer for each charge.
    expect(refundStatusWord(facts({ status: "answered", answers: ["nothing", "nothing"] }))).toBe("Full refund");
    expect(refundStatusWord(facts({ status: "answered", answers: ["full", "nothing"] }))).toBe("Partial refund");
    expect(refundStatusWord(facts({ status: "answered", answers: ["full", "full"] }))).toBe("No refund");
  });

  it('a "no" after the money was taken, and a request the founder closed', () => {
    expect(refundStatusWord(facts({ status: "declined" }))).toBe("No refund");
    expect(refundStatusWord(facts({ status: "closed" }))).toBe("Refund request closed");
  });

  it("what was really given back since the request counts first, whatever the request's own state", () => {
    for (const status of ["asked", "declined", "closed", "answered"]) {
      expect(refundStatusWord(facts({ status, answers: status === "answered" ? ["full"] : [], refundedSince: true, leftCents: 3000 }))).toBe("Partial refund");
      expect(refundStatusWord(facts({ status, answers: status === "answered" ? ["less"] : [], refundedSince: true, leftCents: 0 }))).toBe("Full refund");
    }
  });

  it("nothing is said where nothing was charged in the end and nobody answered", () => {
    expect(refundStatusWord(facts({ atStake: false }))).toBeNull();
    expect(refundStatusWord(facts({ status: "answered", answers: [] }))).toBeNull();
  });

  it("said in the words it is handed: another language's, where there are any (plans/171, part 4, piece 4f)", () => {
    const german = { ...REFUND_STATUS, none: "Keine Rückerstattung", asked: "Rückerstattung erbeten" };
    expect(refundStatusWord(facts({ status: "declined" }), german)).toBe("Keine Rückerstattung");
    expect(refundStatusWord(facts(), german)).toBe("Rückerstattung erbeten");
    expect(refundStatusWord(facts({ status: "closed" }), german)).toBe("Refund request closed");
  });
});
