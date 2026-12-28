import { describe, expect, it } from "vitest";
import { checkedAnswer, commaAsPoint, partialMostCents, recordVisibleTo, RequestError, typedCents } from "./rules";

const nobody = { founder: false, requestReason: null, canStillAsk: false };

describe("who may open a call's quality record", () => {
  it("without a request: only the customer, and only while they can still ask", () => {
    expect(recordVisibleTo({ ...nobody, role: "customer", canStillAsk: true })).toBe(true);
    expect(recordVisibleTo({ ...nobody, role: "customer" })).toBe(false);
    expect(recordVisibleTo({ ...nobody, role: "host", canStillAsk: true })).toBe(false);
    expect(recordVisibleTo({ ...nobody, role: "admin", founder: true })).toBe(false);
    expect(recordVisibleTo({ ...nobody, role: "host", founder: true })).toBe(false);
  });
  it("a request about the connection: the customer and the host", () => {
    expect(recordVisibleTo({ ...nobody, role: "customer", requestReason: "connection" })).toBe(true);
    expect(recordVisibleTo({ ...nobody, role: "host", requestReason: "connection" })).toBe(true);
  });
  it("a request about something else: neither of them", () => {
    expect(recordVisibleTo({ ...nobody, role: "customer", requestReason: "other" })).toBe(false);
    expect(recordVisibleTo({ ...nobody, role: "host", requestReason: "other" })).toBe(false);
  });
  it("the founder, for any request", () => {
    expect(recordVisibleTo({ ...nobody, role: "admin", founder: true, requestReason: "other" })).toBe(true);
    expect(recordVisibleTo({ ...nobody, role: "admin", founder: true, requestReason: "connection" })).toBe(true);
    expect(recordVisibleTo({ ...nobody, role: "host", founder: true, requestReason: "other" })).toBe(true);
  });
});

describe("an amount somebody typed, in dollars", () => {
  it("is read as whole cents", () => {
    expect(typedCents("12.50")).toBe(1250);
    expect(typedCents("7")).toBe(700);
    expect(typedCents("0.5")).toBe(50);
  });
  it("an empty field, or none, is nothing; something that is no number is not read at all", () => {
    expect(typedCents("")).toBe(0);
    expect(typedCents(null)).toBe(0);
    expect(typedCents("a lot")).toBeNull();
  });
  it("a comma with one or two digits after it at the end is the decimal point of a phone that has no dot key", () => {
    expect(typedCents("12,50")).toBe(1250);
    expect(typedCents(" 7,5 ")).toBe(750);
    expect(commaAsPoint("12,50")).toBe("12.50");
    // Never a thousand read as one dollar, and nothing else is touched.
    expect(typedCents("1,000")).toBeNull();
    expect(typedCents("1,2,5")).toBeNull();
    expect(typedCents(",50")).toBeNull();
    expect(commaAsPoint("12.50")).toBe("12.50");
    expect(commaAsPoint(1250)).toBe(1250);
    expect(commaAsPoint(null)).toBeNull();
  });
});

describe("the answer given for one charge", () => {
  const card = { id: "p1", kind: "card", bookedCents: 4000 };
  // What the call's record gives for the charge right now: here the whole price, unless a test says otherwise.
  const refusal = (answers: Parameters<typeof checkedAnswer>[1], payment: Parameters<typeof checkedAnswer>[0] = card, recordCents: number | null = 4000) => {
    try {
      checkedAnswer(payment, answers, recordCents);
      return null;
    } catch (error) {
      return error instanceof RequestError ? error.message : "another error";
    }
  };
  it("no refund and a full refund carry no amount", () => {
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "full", refundCents: 0 }], 4000)).toEqual({ choice: "full", maxCents: null });
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "nothing", refundCents: 900 }], 4000)).toEqual({ choice: "nothing", maxCents: null });
  });
  it("a partial refund: she says how much goes back, and what is saved is the most that may be charged", () => {
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 1500 }], 4000)).toEqual({ choice: "less", maxCents: 2500 });
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 1 }], 4000)).toEqual({ choice: "less", maxCents: 3999 });
    // Off what the call's record gives now, not off the price: a call that comes to $30.00 with $10.00 back is $20.00.
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 1000 }], 3000)).toEqual({ choice: "less", maxCents: 2000 });
  });
  it("no partial refund while the record is not final: taken off the price, it could come to nothing", () => {
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 1000 }], card, null)).toBe("The amount for this call is not final yet. A partial refund can be given in a few minutes.");
    // The two other choices need no amount.
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "nothing" }], null)).toEqual({ choice: "nothing", maxCents: null });
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "full" }], null)).toEqual({ choice: "full", maxCents: null });
  });
  it("a partial refund is only taken off the amount her screen showed", () => {
    // Her screen showed $30.00 (the most: $29.50); a late message made it $40.00. $10.00 back would now charge $30.00, not the $20.00 she saw.
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 1000, mostCents: 2950 }], card, 4000)).toBe("The amount for this call changed while you were looking. Nothing was saved. Look again.");
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 1000, mostCents: 3950 }], 4000)).toEqual({ choice: "less", maxCents: 3000 });
    // An app built before it sends none: read as before.
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 1000, mostCents: null }], 4000)).toEqual({ choice: "less", maxCents: 3000 });
  });
  it("a partial refund leaves 50 cents or more to charge: the most is said, and only then", () => {
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", refundCents: 3950 }], 4000)).toEqual({ choice: "less", maxCents: 50 });
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 3951 }])).toBe('A partial refund can be $39.50 at most. For more, choose "Full refund".');
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 4000 }])).toBe('A partial refund can be $39.50 at most. For more, choose "Full refund".');
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 2951 }], card, 3000)).toBe('A partial refund can be $29.50 at most. For more, choose "Full refund".');
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 10 }], { ...card, kind: "member_call" }, 40)).toBe('This charge is too small for a partial refund. Choose "Full refund" or "No refund".');
    expect(partialMostCents(4000)).toBe(3950);
  });
  it("the most is said in the money of the payment (plans/182, part 10): US dollars as they always were", () => {
    const aud = { ...card, currency: "aud" };
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 3951 }], aud)).toBe('A partial refund can be A$39.50 at most. For more, choose "Full refund".');
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 2951 }], aud, 3000)).toBe('A partial refund can be A$29.50 at most. For more, choose "Full refund".');
    // The sum is the same in every money: what is saved is cents of the payment's own.
    expect(checkedAnswer(aud, [{ paymentId: "p1", choice: "less", refundCents: 1500 }], 4000)).toEqual({ choice: "less", maxCents: 2500 });
    // Named as US dollars, the refusal is the one a payment without a money gets.
    expect(refusal([{ paymentId: "p1", choice: "less", refundCents: 3951 }], { ...card, currency: "usd" })).toBe('A partial refund can be $39.50 at most. For more, choose "Full refund".');
  });
  it("a partial refund with no amount, none at all, or a part of a cent is refused", () => {
    for (const refundCents of [null, undefined, 0, -5, 12.5, Number.NaN]) expect(refusal([{ paymentId: "p1", choice: "less", refundCents }])).toBe("Type how much to refund.");
  });
  it("a charge without an answer, or with one that is no choice, is refused", () => {
    expect(refusal([])).toBe("Choose an answer for each charge.");
    expect(refusal([{ paymentId: "another", choice: "full" }])).toBe("Choose an answer for each charge.");
    expect(refusal([{ paymentId: "p1", choice: "refund" }])).toBe("Choose an answer for each charge.");
  });
});
