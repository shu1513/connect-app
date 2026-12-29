import { describe, expect, it } from "vitest";
import { isOwn, roleOf, SUPPORT_REFUND_LIMIT_CENTS, supportRefundLeftCents, supportRefundLimitCents, supportRefundRefusal } from "./levels";

describe("the two levels of an admin (plans/178, part 3)", () => {
  it("only the word \"master\" is a master: anything else has the smaller level", () => {
    expect(roleOf("master")).toBe("master");
    for (const kept of ["support", "", "Master", "admin", null, undefined]) expect(roleOf(kept)).toBe("support");
  });

  it("a master's refund is never refused here", () => {
    expect(supportRefundRefusal({ role: "master", collected: true, alreadyRefundedCents: 50_000, amountCents: 250_000 })).toBeNull();
  });

  it("a support person refunds up to $100 of a payment the host has not collected", () => {
    expect(SUPPORT_REFUND_LIMIT_CENTS).toBe(10_000);
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 0, amountCents: 10_000 })).toBeNull();
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 0, amountCents: 1 })).toBeNull();
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 0, amountCents: 10_001 })).toContain("goes to a master");
  });

  it("what was given back of the payment before counts: a larger refund cannot be made in pieces", () => {
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 6_000, amountCents: 4_000 })).toBeNull();
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 6_000, amountCents: 4_001 })).toBe(
      "Up to $100.00 of one payment can be given back here, and $40.00 of that is left. A larger refund goes to a master. Nothing was given back.",
    );
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 10_000, amountCents: 1 })).toBe("$100.00 of this payment has been given back already. A larger refund goes to a master. Nothing was given back.");
    expect(supportRefundLeftCents(6_000)).toBe(4_000);
    expect(supportRefundLeftCents(25_000)).toBe(0);
    // In the money of the payment (plans/188): 100 euros, 1,000 kronor, 40,000 forints.
    expect([supportRefundLimitCents("eur"), supportRefundLimitCents("sek"), supportRefundLimitCents("huf"), supportRefundLimitCents()]).toEqual([10_000, 100_000, 4_000_000, 10_000]);
    expect(supportRefundLeftCents(60_000, "sek")).toBe(40_000);
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 0, amountCents: 100_000, currency: "sek" })).toBeNull();
    expect(supportRefundRefusal({ role: "support", collected: false, alreadyRefundedCents: 60_000, amountCents: 40_001, currency: "sek" })).toBe(
      "Up to SEK 1,000.00 of one payment can be given back here, and SEK 400.00 of that is left. A larger refund goes to a master. Nothing was given back.",
    );
  });

  it("the limit is the same number in the payment's own money, and the sentences say that money (plans/182, part 10)", () => {
    const aud = { role: "support" as const, collected: false, currency: "aud" };
    // 100.00 Australian dollars of a payment in Australian dollars, all refunds of it together.
    expect(supportRefundRefusal({ ...aud, alreadyRefundedCents: 0, amountCents: 10_000 })).toBeNull();
    expect(supportRefundRefusal({ ...aud, alreadyRefundedCents: 6_000, amountCents: 4_000 })).toBeNull();
    expect(supportRefundRefusal({ ...aud, alreadyRefundedCents: 6_000, amountCents: 4_001 })).toBe(
      "Up to A$100.00 of one payment can be given back here, and A$40.00 of that is left. A larger refund goes to a master. Nothing was given back.",
    );
    expect(supportRefundRefusal({ ...aud, alreadyRefundedCents: 10_000, amountCents: 1 })).toBe("A$100.00 of this payment has been given back already. A larger refund goes to a master. Nothing was given back.");
    // After she has collected, and for a master, the money changes nothing.
    expect(supportRefundRefusal({ ...aud, collected: true, alreadyRefundedCents: 0, amountCents: 100 })).toBe("The host has collected this money, so only a master can refund it. Nothing was given back.");
    expect(supportRefundRefusal({ ...aud, role: "master", alreadyRefundedCents: 50_000, amountCents: 250_000 })).toBeNull();
    // Named as US dollars, every answer is the one a payment without a money gets.
    for (const [alreadyRefundedCents, amountCents] of [[0, 10_001], [6_000, 4_001], [10_000, 1], [0, 500]]) {
      const input = { role: "support" as const, collected: false, alreadyRefundedCents, amountCents };
      expect(supportRefundRefusal({ ...input, currency: "usd" })).toBe(supportRefundRefusal(input));
    }
  });

  it("after the host has collected, the refund is a master's, however small", () => {
    expect(supportRefundRefusal({ role: "support", collected: true, alreadyRefundedCents: 0, amountCents: 100 })).toBe("The host has collected this money, so only a master can refund it. Nothing was given back.");
  });

  it("nobody acts on themselves", () => {
    expect(isOwn("anna", "sam", "maya")).toBe(false);
    expect(isOwn("anna", "sam", "anna")).toBe(true);
    expect(isOwn("anna", null, undefined)).toBe(false);
  });
});
