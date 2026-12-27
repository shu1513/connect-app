import { describe, expect, it } from "vitest";
import { knownFrom, knownNeedsCents, type EarlierPart } from "./known-card-rules";

/** One charged part of an earlier call now, paid with the card that is asked about. */
const part = (more: Partial<EarlierPart> = {}): EarlierPart => ({ callId: "a", sameCard: true, currency: "usd", status: "charged", chargedCents: 2000, refundedCents: 0, lowered: false, needsReview: false, owed: false, disputed: false, byStaff: false, bankSaidNo: false, ...more });
/** At $20.00 for 15 minutes, 75 minutes cost $100.00. */
const needs = { currency: "usd", neededCents: knownNeedsCents(2000) };

describe("a known card (plans/152, part 3)", () => {
  it("needs to have paid the price of the 75 minutes it is trusted for", () => {
    expect(knownNeedsCents(2000)).toBe(10000);
    expect(knownNeedsCents(100)).toBe(500);
  });

  it("is known once what it paid adds up to that much: several calls, or one that alone comes to it", () => {
    expect(knownFrom([], needs)).toBe(false);
    expect(knownFrom([part({ chargedCents: 9999 })], needs)).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000 })], needs)).toBe(true);
    // Two parts of one call, and a call with another host: all of it counts.
    expect(knownFrom([part({ chargedCents: 2000 }), part({ chargedCents: 5000 }), part({ callId: "b", chargedCents: 3000 })], needs)).toBe(true);
    // Two cheap calls do not buy an expensive first part.
    expect(knownFrom([part({ chargedCents: 500 }), part({ callId: "b", chargedCents: 500 })], needs)).toBe(false);
    // A call that costs nothing is never one with a known card.
    expect(knownFrom([part({ chargedCents: 10000 })], { currency: "usd", neededCents: 0 })).toBe(false);
  });

  it("counts only what this very card paid, in the money of this call", () => {
    expect(knownFrom([part({ chargedCents: 10000, sameCard: false })], needs)).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000, currency: "eur" })], needs)).toBe(false);
    // Sam's calls in US dollars do not make his card known for a call in Australian dollars, nor the other way round (plans/182, part 6).
    expect(knownFrom([part({ chargedCents: 10000 })], { ...needs, currency: "aud" })).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000, currency: "aud" })], { ...needs, currency: "aud" })).toBe(true);
    expect(knownFrom([part({ chargedCents: 6000, currency: "aud" }), part({ callId: "b", chargedCents: 6000 })], { ...needs, currency: "aud" })).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000 }), part({ callId: "b", sameCard: false, chargedCents: 300 })], needs)).toBe(true);
  });

  it("does not count a call of which anything was given back, lowered or held back for staff, whichever of its parts", () => {
    const second = { callId: "a", chargedCents: 100 };
    expect(knownFrom([part({ chargedCents: 10000 }), part({ ...second, refundedCents: 1 })], needs)).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000 }), part({ ...second, lowered: true })], needs)).toBe(false);
    expect(knownFrom([part({ chargedCents: 10000 }), part({ ...second, needsReview: true })], needs)).toBe(false);
    // Nor one whose charge a person at Connect set after a review: the review's mark is gone by then.
    expect(knownFrom([part({ chargedCents: 10000, byStaff: true })], needs)).toBe(false);
    // Another call of the same card still counts.
    expect(knownFrom([part({ chargedCents: 10000, refundedCents: 500 }), part({ callId: "b", chargedCents: 10000 })], needs)).toBe(true);
    // A part that was closed without a charge takes nothing away.
    expect(knownFrom([part({ chargedCents: 10000 }), part({ status: "closed_uncharged", chargedCents: null })], needs)).toBe(true);
  });

  it("is never known once the card or the customer owed, also when it was paid afterwards, or a bank said no during a call", () => {
    const paid = part({ chargedCents: 20000 });
    expect(knownFrom([paid, part({ callId: "b", owed: true })], needs)).toBe(false);
    expect(knownFrom([paid, part({ callId: "b", sameCard: false, owed: true })], needs)).toBe(false);
    expect(knownFrom([paid, part({ callId: "b", sameCard: false, bankSaidNo: true })], needs)).toBe(false);
    // Nor while a bank disputes a payment of either.
    expect(knownFrom([paid, part({ callId: "b", sameCard: false, disputed: true })], needs)).toBe(false);
  });

  it("is not known while a call now of the card or of the customer still waits to be charged", () => {
    const paid = part({ chargedCents: 20000 });
    expect(knownFrom([paid, part({ callId: "b", status: "held", chargedCents: null })], needs)).toBe(false);
    expect(knownFrom([paid, part({ callId: "b", sameCard: false, status: "awaiting_payment", chargedCents: null })], needs)).toBe(false);
  });
});
