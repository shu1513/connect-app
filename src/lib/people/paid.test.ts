import { describe, expect, it, vi } from "vitest";

// The sums only: reading the payments is covered by scripts/call-notes-check.ts.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { moneysText } from "@/lib/home/money";
import { paidFrom, type PaidRows } from "./paid";

const none: PaidRows = { calls: [], months: [], tips: [], lost: [] };
const call = (id: string, takenCents: number | null, backCents = 0, currency = "usd") => ({ id, currency, takenCents, backCents });
const month = (id: string, takenCents: number, over: { paidBackCents?: number; toPayBackCents?: number; notOwedCents?: number; currency?: string } = {}) => ({ id, currency: over.currency ?? "usd", takenCents, paidBackCents: over.paidBackCents ?? 0, toPayBackCents: over.toPayBackCents ?? 0, notOwedCents: over.notOwedCents ?? 0 });
const lostOf = (on: { paymentId?: string; monthId?: string; tipId?: string }, amountCents: number, currency = "usd") => ({ paymentId: on.paymentId ?? null, monthId: on.monthId ?? null, tipId: on.tipId ?? null, amountCents, currency });

describe("what one customer has paid one host: \"Sam supported me with $420.00 in total\"", () => {
  it("US dollars alone: one sum, as it always was: calls, membership months and thank-yous, less what went back", () => {
    expect(paidFrom(none)).toEqual([]);
    // Two calls ($50.00, and $40.00 of which $7.00 went back), a month ($22.00) and a thank-you ($10.00).
    const rows: PaidRows = { calls: [call("p1", 5000), call("p2", 4000, 700)], months: [month("m1", 2200)], tips: [call("t1", 1000)], lost: [] };
    expect(paidFrom(rows)).toEqual([{ currency: "usd", cents: 11500 }]);
    expect(paidFrom(rows, "usd")).toEqual([{ currency: "usd", cents: 11500 }]);
    expect(moneysText(paidFrom(rows))).toBe("$115.00");
    // A charge his bank took back for good is no longer counted; never less than nothing for one charge.
    expect(paidFrom({ ...rows, lost: [lostOf({ paymentId: "p1" }, 5000)] })).toEqual([{ currency: "usd", cents: 6500 }]);
    expect(paidFrom({ ...rows, lost: [lostOf({ paymentId: "p2" }, 4000)] })).toEqual([{ currency: "usd", cents: 8200 }]);
    expect(paidFrom({ ...rows, lost: [lostOf({ tipId: "t1" }, 1000), lostOf({ monthId: "m1" }, 2200)] })).toEqual([{ currency: "usd", cents: 8300 }]);
    // All of it went back: nothing, and so no sentence.
    expect(paidFrom({ ...none, calls: [call("p1", 5000, 5000)] })).toEqual([]);
    expect(paidFrom({ ...none, calls: [call("p1", null)] })).toEqual([]);
  });

  it("a month: what was paid back, less what was closed as not owed; and the larger of what is owed back and what his bank took, not both", () => {
    expect(paidFrom({ ...none, months: [month("m1", 2200, { paidBackCents: 800, notOwedCents: 300 })] })).toEqual([{ currency: "usd", cents: 1700 }]);
    expect(paidFrom({ ...none, months: [month("m1", 2200, { toPayBackCents: 600 })], lost: [lostOf({ monthId: "m1" }, 2200)] })).toEqual([]);
    expect(paidFrom({ ...none, months: [month("m1", 2200, { toPayBackCents: 600 })], lost: [lostOf({ monthId: "m1" }, 400)] })).toEqual([{ currency: "usd", cents: 1600 }]);
  });

  // plans/182, rule 4; part 12. Tom's price was in Australian dollars and is in US dollars now: Sam paid him in both.
  it("two moneys: a sum in each, never one across the two, the money of the host's price today first", () => {
    const rows: PaidRows = {
      calls: [call("p1", 8000, 0, "aud"), call("p2", 30000), call("p3", 2000, 500, "aud")],
      months: [month("m1", 1500, { currency: "aud" })],
      tips: [call("t1", 1000, 0, "aud")],
      lost: [],
    };
    expect(paidFrom(rows, "usd")).toEqual([{ currency: "usd", cents: 30000 }, { currency: "aud", cents: 12000 }]);
    expect(moneysText(paidFrom(rows, "usd"))).toBe("$300.00 + A$120.00");
    // Before he moved his price was in Australian dollars, and they stood first.
    expect(moneysText(paidFrom(rows, "aud"))).toBe("A$120.00 + $300.00");
    // A money in which all of it went back is left out.
    expect(paidFrom({ ...none, calls: [call("p1", 8000, 8000, "aud"), call("p2", 30000)] }, "aud")).toEqual([{ currency: "usd", cents: 30000 }]);
  });

  it("a refund or a lost dispute is taken off only in the money of its own payment (part 10, Astra's point 4)", () => {
    const rows: PaidRows = { ...none, calls: [call("p1", 8000, 1000, "aud"), call("p2", 30000, 2000)] };
    // Each refund is on its own charge: the Australian one lowers Australian dollars, the other US dollars.
    expect(paidFrom(rows, "usd")).toEqual([{ currency: "usd", cents: 28000 }, { currency: "aud", cents: 7000 }]);
    // A lost dispute in the money of its charge is taken off that charge.
    expect(paidFrom({ ...rows, lost: [lostOf({ paymentId: "p1" }, 7000, "aud")] }, "usd")).toEqual([{ currency: "usd", cents: 28000 }]);
    // The bank's figure in ANOTHER money than its charge is not cents of that charge: it is taken off nothing.
    expect(paidFrom({ ...rows, lost: [lostOf({ paymentId: "p1" }, 4600, "usd")] }, "usd")).toEqual([{ currency: "usd", cents: 28000 }, { currency: "aud", cents: 7000 }]);
    expect(paidFrom({ ...rows, lost: [lostOf({ paymentId: "p2" }, 28000, "aud")] }, "usd")).toEqual([{ currency: "usd", cents: 28000 }, { currency: "aud", cents: 7000 }]);
    // The same for a month and a thank-you.
    const more: PaidRows = { ...none, months: [month("m1", 1500, { currency: "aud", toPayBackCents: 200 })], tips: [call("t1", 1000, 0, "aud")], lost: [lostOf({ monthId: "m1" }, 990, "usd"), lostOf({ tipId: "t1" }, 660, "usd")] };
    expect(paidFrom(more)).toEqual([{ currency: "aud", cents: 2300 }]);
    expect(paidFrom({ ...more, lost: [lostOf({ monthId: "m1" }, 1500, "aud"), lostOf({ tipId: "t1" }, 1000, "AUD")] })).toEqual([]);
  });
});
