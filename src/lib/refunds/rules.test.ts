import { describe, expect, it } from "vitest";
import { checkedAnswer, commaAsPoint, recordVisibleTo, RequestError, typedCents } from "./rules";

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
  const refusal = (answers: Parameters<typeof checkedAnswer>[1], payment = card) => {
    try {
      checkedAnswer(payment, answers);
      return null;
    } catch (error) {
      return error instanceof RequestError ? error.message : "another error";
    }
  };
  it("in full and nothing carry no amount", () => {
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "full", maxCents: 0 }])).toEqual({ choice: "full", maxCents: null });
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "nothing", maxCents: 900 }])).toEqual({ choice: "nothing", maxCents: null });
  });
  it("less: from 50 cents up to a cent under the price", () => {
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", maxCents: 50 }])).toEqual({ choice: "less", maxCents: 50 });
    expect(checkedAnswer(card, [{ paymentId: "p1", choice: "less", maxCents: 3999 }])).toEqual({ choice: "less", maxCents: 3999 });
    expect(refusal([{ paymentId: "p1", choice: "less", maxCents: 49 }])).toMatch(/less than 50 cents/);
    expect(refusal([{ paymentId: "p1", choice: "less", maxCents: null }])).toMatch(/less than 50 cents/);
    expect(refusal([{ paymentId: "p1", choice: "less", maxCents: 4000 }])).toMatch(/not less than the price/);
    expect(refusal([{ paymentId: "p1", choice: "less", maxCents: 10 }], { ...card, kind: "member_call" })).toMatch(/from a membership/);
  });
  it("a charge without an answer, or with one that is no choice, is refused", () => {
    expect(refusal([])).toBe("Choose an answer for each charge.");
    expect(refusal([{ paymentId: "another", choice: "full" }])).toBe("Choose an answer for each charge.");
    expect(refusal([{ paymentId: "p1", choice: "refund" }])).toBe("Choose an answer for each charge.");
  });
});
