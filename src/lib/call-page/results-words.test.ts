import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Payment } from "@/db/schema";
import { moneyLine, paidCents, receiptWords, RESULTS_WORDS, type ReceiptInput } from "./results-words";
import { APP_NAME } from "@/lib/home/app-name";

const charged = {
  id: "p1",
  kind: "card",
  status: "charged",
  needsReview: false,
  reviewReason: null,
  flaggedAfterCharge: false,
  disputeOpen: false,
  pricePer15Cents: 2000,
  bookedCents: 4000,
  chargedCents: 4000,
  chargeReason: "attendance",
  refundedCents: 0,
  recordCents: null,
  loweredBy: null,
  frozenHostSeconds: 1800,
  frozenTogetherSeconds: 1500,
  cardCountry: "US",
  feePercentBps: 490,
  feeFixedCents: 30,
  feeForeignCardBps: 150,
  sellerCountry: null,
  feeNearCardBps: null,
  transferStatus: "due",
  transferDueAt: new Date("2026-11-22T12:00:00.000Z"),
  transferCents: null,
  payoutFeeCents: null,
  // The 30 minutes it was booked for (plans/194, part 6: a receipt names what the payment was booked for).
  coversFrom: new Date("2026-11-21T16:00:00.000Z"),
  coversUntil: new Date("2026-11-21T16:30:00.000Z"),
} as unknown as Payment;

const input = (over: Partial<ReceiptInput> = {}, payment: Partial<Payment> = {}): ReceiptInput => ({
  payment: { ...charged, ...payment } as Payment,
  role: "host",
  refunds: [],
  toCard: [],
  monthFrozen: false,
  memberCall: false,
  billing: "host",
  addedMinutes: null,
  waiting: null,
  split: { feeCents: 196, hostShareCents: 3804 },
  ...over,
});
const labels = (words: ReturnType<typeof receiptWords>) => words.rows.map((row) => row.label);

describe("a receipt is written in the payment's own money (plans/182, part 6)", () => {
  /** Every word of a receipt, in one string. */
  const all = (words: ReturnType<typeof receiptWords>) => JSON.stringify(words);
  it("a payment in Australian dollars reads A$ in every amount, for the host and for the customer", () => {
    for (const role of ["host", "customer"] as const) {
      const dollars = all(receiptWords(input({ role })));
      const own = all(receiptWords(input({ role }, { currency: "aud" })));
      expect(dollars).toContain("$40.00");
      expect(dollars).not.toContain("A$");
      // The same receipt, with "A$" wherever the US dollar one has "$".
      expect(own).toBe(dollars.replaceAll("$", "A$"));
    }
    expect(receiptWords(input({}, { currency: "aud" })).headline).toBe("Charged A$40.00 of the A$40.00 booked.");
  });
  it("a card whose country is not known is counted at the dearer rate, and the label claims nothing about it", () => {
    const own = { currency: "aud", sellerCountry: "AU", feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, chargedCents: 4000, bookedCents: 4000 };
    const split = { feeCents: 250, hostShareCents: 3750 };
    const unknown = receiptWords(input({ split }, { ...own, cardCountry: null }));
    const foreign = receiptWords(input({ split }, { ...own, cardCountry: "US" }));
    expect(labels(foreign).some((label) => label.includes("outside Australia"))).toBe(true);
    expect(labels(unknown).some((label) => label.includes("outside"))).toBe(false);
    expect(labels(unknown)).toContain("Stripe's payment processing fee");
    // The amounts are the same: only the label differs.
    expect(unknown.rows.map((row) => row.value)).toEqual(foreign.rows.map((row) => row.value));
  });
  it("said in US dollars it is the receipt it always was", () => {
    expect(all(receiptWords(input({}, { currency: "usd" })))).toBe(all(receiptWords(input())));
  });
});

describe("a receipt, by who reads it", () => {
  it("the host reads Connect's fee, her share and its payout", () => {
    const words = receiptWords(input());
    expect(words.title).toBe("Payment");
    expect(words.headline).toBe("Charged $40.00 of the $40.00 booked.");
    expect(labels(words)).toEqual(["Price", "Time together", "Time the host waited", "Total", "Stripe's payment processing fee", `${APP_NAME}'s fee for hosting`, "The fee in total", "My share", "Payout"]);
    // The fee of $1.96 in its two parts (plans/78, part 1): Connect's 2% of the $40.00, and the rest is Stripe's.
    expect(words.rows.find((row) => row.label === "Stripe's payment processing fee")?.value).toEqual(["$1.16 (2.9% of the payment)"]);
    expect(words.rows.find((row) => row.label === `${APP_NAME}'s fee for hosting`)?.value).toEqual(["$0.80 (2%)"]);
    expect(words.rows.find((row) => row.label === "The fee in total")?.value).toEqual(["$1.96 (4.9%)"]);
    expect(words.rows.find((row) => row.label === "My share")?.value).toEqual(["$38.04 (95.1%)"]);
    expect(words.rows.find((row) => row.label === "Payout")?.value).toEqual(["Not collected yet. Ready to collect from ", { time: "2026-11-22T12:00:00.000Z" }]);
    // While a refund request waits for her answer, no date is promised: she cannot collect before she has answered.
    const payout = (role: "host" | "admin") => receiptWords(input({ role, awaitsAnswer: true })).rows.find((row) => row.label === "Payout")?.value;
    expect(payout("host")).toEqual(["Not collected yet. It waits for your answer to the refund request."]);
    expect(payout("admin")).toEqual(["Not collected yet. It waits for the host's answer to the refund request."]);
  });

  it("the two people read \"Total\", the founder \"Paid by the customer\"; a wait of the host's is said only when there was one (the founder, 21 December 2026)", () => {
    expect(labels(receiptWords(input({ role: "customer" })))).toContain("Total");
    expect(labels(receiptWords(input({ role: "admin" })))).toContain("Paid by the customer");
    const noWait = { frozenHostSeconds: 600, frozenTogetherSeconds: 600 } as Partial<Payment>;
    expect(labels(receiptWords(input({ role: "customer" }, noWait)))).toEqual(["Price", "Time together", "Total"]);
    expect(labels(receiptWords(input({ role: "admin" }, noWait)))).toContain("Time the host waited");
    // "Why this amount" for an ordinary call is the founder's to read; the two people read it when the charge is not the ordinary one.
    expect(labels(receiptWords(input({ role: "admin" }, noWait)))).toContain("Why this amount");
    expect(receiptWords(input({ role: "customer" }, { chargeReason: "late_cancel" })).rows.find((row) => row.label === "Why this amount")?.value).toEqual(["Cancelled after the free period: the booked price"]);
    // The record under the receipts: nothing while it is complete and a receipt says the time together.
    expect(RESULTS_WORDS.recordForTwo({ status: "complete", stillConnected: false, totals: { togetherSeconds: 600 } }, true)).toEqual({ label: null, note: null, together: null });
    expect(RESULTS_WORDS.recordForTwo({ status: "complete", stillConnected: false, totals: { togetherSeconds: 600 } }, false)).toEqual({ label: null, note: null, together: "10:00" });
    expect(RESULTS_WORDS.recordForTwo({ status: "needs_review", stillConnected: false }, false).label).toBe("Needs review");
  });

  it("the customer reads the same charge, and nothing of the fee, the share or the payout", () => {
    const words = receiptWords(input({ role: "customer" }));
    expect(labels(words)).toEqual(["Price", "Time together", "Time the host waited", "Total"]);
    const all = JSON.stringify(words);
    expect(all).not.toContain("1.96");
    expect(all).not.toContain("1.16");
    expect(all).not.toContain("38.04");
    expect(all).not.toMatch(new RegExp(`fee|share|payout|collect|Stripe|${APP_NAME}'s fee for hosting`, "i"));
  });

  it("a card from outside the US is said in the fee's label, to the host", () => {
    expect(labels(receiptWords(input({}, { cardCountry: "DE" })))).toContain("Stripe's payment processing fee (includes 1.5% for a card from outside the US)");
    // After a full refund nothing is left paid: the rows say $0.00, with no percentage and no "includes".
    const refunded = receiptWords(input({ split: { feeCents: 0, hostShareCents: 0 } }, { cardCountry: "DE", refundedCents: 4000 }));
    expect(refunded.rows.find((row) => row.label === "Stripe's payment processing fee")?.value).toEqual(["$0.00"]);
    expect(refunded.rows.find((row) => row.label === "My share")?.value).toEqual(["$0.00"]);
  });
});

describe("a charge that is still to be taken", () => {
  const held = { status: "held", chargedCents: null, chargeReason: null } as Partial<Payment>;
  const takeAt = new Date("2026-11-21T17:03:00.000Z");

  it("says what the record gives now, and when it is taken", () => {
    const words = receiptWords(input({ waiting: { cents: 1333, takeAt, decided: false, askedFor: false } }, held));
    expect(words.headline).toBe("$40.00 is held on the customer's card. The charge is worked out after the call.");
    // The customer reads it about his own card (plans/61).
    expect(receiptWords({ ...input({ waiting: { cents: 1333, takeAt, decided: false, askedFor: false } }, held), role: "customer" }).headline).toBe("$40.00 is held on your card. The charge is worked out after the call.");
    expect(words.toBe).toEqual(["To be charged: ", { bold: "$13.33" }, ", on ", { time: takeAt.toISOString() }, ". Nothing is taken from the card before then."]);
    expect(words.rows).toEqual([]);
  });

  it("says nothing of an amount while the record is not final", () => {
    const words = receiptWords(input({ waiting: { cents: null, takeAt, decided: false, askedFor: false } }, held));
    expect(words.toBe).toBeNull();
    expect(words.amountLater).toBe("The amount is shown here a few minutes after the call, once its record is final.");
  });

  it("a member's time: used from the membership, and what is not used comes back", () => {
    const words = receiptWords(input({ memberCall: true, waiting: { cents: 0, takeAt, decided: false, askedFor: false } }, { ...held, kind: "member_call" }));
    expect(words.title).toBe("Paid from the membership");
    expect(words.toBe).toEqual(["To be used from the membership: ", { bold: "nothing" }, ", on ", { time: takeAt.toISOString() }, ". Nothing is used before then, and what is not used comes back."]);
  });

  it("money that waits because the customer reported that someone else took the call: each reads it in their own words (plan 62)", () => {
    const reviewReason = "A customer reported that someone else took this call (R-123).";
    const waits = (role: ReceiptInput["role"], payment: Partial<Payment> = {}) => receiptWords(input({ role, waiting: { cents: 1333, takeAt, decided: false, askedFor: false } }, { ...held, needsReview: true, reviewReason, ...payment }));
    expect(waits("customer").headline).toBe("$40.00 is held. You told us that someone else took this call. We will email you whether it is charged.");
    expect(waits("host").headline).toBe(`$40.00 is held. ${APP_NAME} is looking into this call. Nothing is charged or paid until that is decided.`);
    // The host is never told who reported, or why.
    expect(waits("host").headline).not.toMatch(/report|someone else|R-123/i);
    expect(waits("admin").headline).toContain("(R-123)");
    expect(waits("customer", { kind: "member_call" }).headline).toBe("$40.00 of membership time is set aside. You told us that someone else took this call. We will email you whether it is charged.");
    // Nothing is promised about when it is taken, as for every charge under review.
    expect(waits("customer").toBe).toBeNull();
    // A review for another reason reads as it always did.
    expect(receiptWords(input({ role: "customer" }, { ...held, needsReview: true, reviewReason: "The host has a \"connected\" message with no matching \"disconnected\"." })).headline).toBe("$40.00 is held. This call's record needs review, so nothing is charged until the review is decided.");
  });

  it("promises nothing while the charge is under review, or its month is frozen", () => {
    const waiting = { cents: 1333, takeAt, decided: false, askedFor: false };
    expect(receiptWords(input({ waiting }, { ...held, needsReview: true })).toBe).toBeNull();
    const frozen = receiptWords(input({ waiting, monthFrozen: true, memberCall: true }, { ...held, kind: "member_call" }));
    expect(frozen.toBe).toBeNull();
    expect(frozen.warnings).toHaveLength(1);
  });
});

describe("what a receipt says about the end of the call and about money given back", () => {
  it('a charge that includes the rest of the booking says who ended the call, by role, and never that anybody was reported', () => {
    const why = (role: "host" | "customer") => receiptWords(input({ role }, { chargeReason: "customer_ended" })).rows.find((row) => row.label === "Why this amount")?.value;
    expect(why("customer")).toEqual(["You ended the call: the time the host was in the call, and the rest of the booked time"]);
    expect(why("host")).toEqual(["The customer ended the call: the time the host was in the call, and the rest of the booked time"]);
    expect(JSON.stringify(receiptWords(input({ role: "host" }, { chargeReason: "customer_ended" })))).not.toMatch(/report/i);
  });

  it("time that was added has its own receipt", () => {
    const words = receiptWords(input({ addedMinutes: 10 }, { bookedCents: 1333, chargedCents: 1333 }));
    expect(words.title).toBe("Payment for 10 more minutes");
    expect(words.headline).toBe("Charged $13.33 of the $13.33 held.");
    expect(receiptWords(input({ addedMinutes: 10, memberCall: true })).title).toBe("Payment for 10 more minutes, by card");
  });

  it("what was given back is a figure, by whom, and where it stands: never a message", () => {
    const refunds = [{ id: "r1", amountCents: 500, status: "done", decidedAs: "host", reason: "Sorry about the noise" }];
    const words = receiptWords(input({ refunds }, { refundedCents: 500 }));
    expect(words.refunds).toEqual([{ id: "r1", words: "Refund of $5.00 by the host: sent" }]);
    expect(words.rows.find((row) => row.label === "Refunded")?.value).toEqual(["$5.00"]);
    expect(words.rows.find((row) => row.label === "Total")?.value).toEqual(["$35.00"]);
    expect(JSON.stringify(words)).not.toContain("noise");
    expect(paidCents({ chargedCents: 4000, refundedCents: 500 })).toBe(3500);
  });

  it("a payment closed without a charge says why, as it was written down", () => {
    const words = receiptWords(input({}, { status: "closed_uncharged", chargedCents: null, reviewReason: "The call was cancelled." }));
    expect(words.headline).toBe("Nothing was charged for this call.");
    expect(words.closedNote).toBe("The call was cancelled.");
    expect(words.rows).toEqual([]);
  });
});

describe("the other sentences of the page after a call", () => {
  it("the booked times, and time that was added", () => {
    const call = { startsAt: new Date("2026-11-20T17:00:00.000Z"), endsAt: new Date("2026-11-20T17:30:00.000Z") };
    expect(RESULTS_WORDS.booked(call, 0)).toEqual(["Booked ", { time: "2026-11-20T17:00:00.000Z" }, " to ", { time: "2026-11-20T17:30:00.000Z" }, " (30 minutes)."]);
    expect(RESULTS_WORDS.booked(call, 10).at(-1)).toBe(" That includes 10 minutes added during the call.");
  });

  it("the rating, with the question the app asks before it sends one", () => {
    expect(RESULTS_WORDS.rated("Maya", 1)).toContain("You gave Maya 1 star.");
    expect(RESULTS_WORDS.rated("Maya", 5)).toContain("You gave Maya 5 stars.");
    expect(RESULTS_WORDS.rateHint("Maya")).toBe("Maya never sees what you gave, and you never see what they gave. You have 7 days from the call.");
    expect(RESULTS_WORDS.rateSure("Maya", 4)).toBe("Give Maya 4 stars?");
    expect(RESULTS_WORDS.rateSure("Maya", 1)).toBe("Give Maya 1 star?");
  });

  it('"Next call with …", the screen before the stars (plans/157)', () => {
    expect(RESULTS_WORDS.nextTitle("Maya Chen")).toBe("Next call with Maya Chen");
    expect(RESULTS_WORDS.nextSkip).toBe("Skip");
    expect(RESULTS_WORDS.nextSent("Maya Chen")).toBe("Your request was sent to Maya Chen.");
  });

  it('who ended a call with "End call now", and a cancelled call', () => {
    const at = new Date("2026-11-20T17:10:00.000Z");
    expect(RESULTS_WORDS.endedNow("You", at, "Only your time in the call up to that moment is charged.")).toEqual(["You ended this call on ", { time: at.toISOString() }, ', with "End call now". Only your time in the call up to that moment is charged.']);
    expect(RESULTS_WORDS.endedNow("Maya", at, null).at(-1)).toBe(', with "End call now".');
    expect(RESULTS_WORDS.cancelled({ cancelledAt: at, cancelledBy: "admin", cancelledLate: false })).toEqual([`This call was cancelled by ${APP_NAME} on `, { time: at.toISOString() }, "."]);
    expect(RESULTS_WORDS.cancelled({ cancelledAt: at, cancelledBy: "customer", cancelledLate: true })).toEqual(["This call was cancelled by the customer on ", { time: at.toISOString() }, ", after the free cancelling period."]);
  });

  it("where the record stands, and a stretch of connected time", () => {
    expect(RESULTS_WORDS.record({ status: "complete", stillConnected: false }).label).toBe("Complete");
    expect(RESULTS_WORDS.record({ status: "in_progress", stillConnected: true }).note).toContain("Someone is still connected.");
    expect(RESULTS_WORDS.record({ status: "needs_review", stillConnected: false }).label).toBe("Needs review");
    expect(RESULTS_WORDS.total(undefined)).toBe("Not known yet");
    expect(RESULTS_WORDS.total(75)).toBe("1:15");
    expect(RESULTS_WORDS.period({ start: 1_795_000_000, end: 1_795_000_075 })).toEqual([{ time: new Date(1_795_000_000_000).toISOString() }, " → ", { time: new Date(1_795_000_075_000).toISOString() }, " (1:15)"]);
  });
});

describe("a payment made in the host's name (plans/78, piece 2a)", () => {
  // Tom in Australia: $20.00 at 5.65% plus 20 cents with an Australian card, 7.5% plus 20 cents with any other.
  const toms = { sellerCountry: "AU", feePercentBps: 565, feeFixedCents: 20, feeForeignCardBps: 185, bookedCents: 2000, chargedCents: 2000 } as Partial<Payment>;

  it("an Australian card is a card from home: no word about a dearer card", () => {
    const words = receiptWords(input({ split: { feeCents: 133, hostShareCents: 1867 } }, { ...toms, cardCountry: "AU" }));
    expect(labels(words)).toContain("Stripe's payment processing fee");
    expect(words.rows.find((row) => row.label === "Stripe's payment processing fee")?.value).toEqual(["$0.93 (3.65% plus 20 cents)"]);
    expect(words.rows.find((row) => row.label === "The fee in total")?.value).toEqual(["$1.33 (5.65% plus 20 cents)"]);
  });

  it("the fee rows say the rate she was told, not the fee as a part of the payment (the founder, 30 December 2026)", () => {
    const value = (words: ReturnType<typeof receiptWords>, label: string) => words.rows.find((row) => row.label === label)?.value;
    // Maya in the United States, a call of $100.00: "2.9% plus 30 cents", never "3.2% of the payment".
    const mayas = { feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, bookedCents: 10_000, chargedCents: 10_000, cardCountry: "US" } as Partial<Payment>;
    const whole = receiptWords(input({ split: { feeCents: 520, hostShareCents: 9480 } }, mayas));
    expect(value(whole, "Stripe's payment processing fee")).toEqual(["$3.20 (2.9% plus 30 cents)"]);
    expect(value(whole, `${APP_NAME}'s fee for hosting`)).toEqual(["$2.00 (2%)"]);
    expect(value(whole, "The fee in total")).toEqual(["$5.20 (4.9% plus 30 cents)"]);
    expect(value(whole, "My share")).toEqual(["$94.80 (94.8%)"]);
    // Marie in Germany, in euros: the fixed amount is written out.
    const maries = { sellerCountry: "DE", currency: "eur", feePercentBps: 350, feeFixedCents: 25, feeForeignCardBps: 165, feeNearCardBps: 100, bookedCents: 2000, chargedCents: 2000, cardCountry: "DE" } as Partial<Payment>;
    const euros = receiptWords(input({ split: { feeCents: 95, hostShareCents: 1905 } }, maries));
    expect(value(euros, "Stripe's payment processing fee")).toEqual(["€0.55 (1.5% plus €0.25)"]);
    expect(value(euros, "The fee in total")).toEqual(["€0.95 (3.5% plus €0.25)"]);
    // Half of Maya's call was given back: the fee shrank with the payment, the 30 cents too, so it is no longer that
    // rate of what is paid, and the rows say what part of the payment each is.
    const half = receiptWords(input({ split: { feeCents: 260, hostShareCents: 4740 } }, { ...mayas, refundedCents: 5000 }));
    expect(value(half, "Stripe's payment processing fee")).toEqual(["$1.60 (3.2% of the payment)"]);
    expect(value(half, "The fee in total")).toEqual(["$2.60 (5.2%)"]);
    // So does a small refund whose fee happens to be what a fresh charge of the rest would cost: $1.00 back of $100.00.
    const little = receiptWords(input({ split: { feeCents: 515, hostShareCents: 9385 } }, { ...mayas, refundedCents: 100 }));
    expect(value(little, "Stripe's payment processing fee")).toEqual(["$3.17 (3.2% of the payment)"]);
    expect(value(little, "The fee in total")).toEqual(["$5.15 (5.2%)"]);
    // One cent is left of a 50-cent charge, and the fee is all of it: cut down to the payment, so no rate is said.
    const cent = receiptWords(input({ split: { feeCents: 1, hostShareCents: 0 } }, { ...mayas, bookedCents: 50, chargedCents: 50, refundedCents: 49 }));
    expect(value(cent, "Stripe's payment processing fee")).toEqual(["$0.01 (100% of the payment)"]);
    expect(value(cent, "The fee in total")).toEqual(["$0.01 (100%)"]);
  });

  it("a member call of a month charged in Tom's name shows no fee and no payout of its own: the month is one earning", () => {
    // The call's payment carries the month's percentages and the member's card, and no money of its own (plans/78, part 5).
    const call = { kind: "member_call", feePercentBps: 565, feeFixedCents: 0, feeForeignCardBps: 185, cardCountry: "US", bookedCents: 1500, chargedCents: 1500, originalFeeCents: 0, originalHostShareCents: 0, transferStatus: "not_owed" } as Partial<Payment>;
    const words = receiptWords(input({ split: { feeCents: 0, hostShareCents: 0 } }, call));
    expect(labels(words)).toEqual(["Price", "Time together", "Time the host waited", "Paid from the membership", "My share"]);
    expect(words.rows.find((row) => row.label === "My share")?.value).toEqual([RESULTS_WORDS.partOfOwnMonth]);
    // Also once all of its time was given back afterwards: it never gets a fee, a share or a payout of its own.
    expect(labels(receiptWords(input({ split: { feeCents: 0, hostShareCents: 0 } }, { ...call, refundedCents: 1500 })))).toEqual(["Price", "Time together", "Time the host waited", "Given back afterwards", "Paid from the membership", "My share"]);
    // The member reads what she always reads.
    expect(labels(receiptWords(input({ role: "customer", split: { feeCents: 0, hostShareCents: 0 } }, call)))).toEqual(["Price", "Time together", "Time the host waited", "Paid from the membership"]);
  });

  it("a card from the United States is the dearer one, and the label says from outside where", () => {
    const words = receiptWords(input({ split: { feeCents: 170, hostShareCents: 1830 } }, { ...toms, cardCountry: "US" }));
    expect(words.rows.find((row) => row.label === "Stripe's payment processing fee (includes 1.85% for a card from outside Australia)")?.value).toEqual(["$1.30 (5.5% plus 20 cents)"]);
    expect(words.rows.find((row) => row.label === "The fee in total")?.value).toEqual(["$1.70 (7.5% plus 20 cents)"]);
  });

  it("a host in Gibraltar: the label names the rate that applied, a European card's or any other's", () => {
    const gib = { sellerCountry: "GI", feePercentBps: 550, feeFixedCents: 26, feeForeignCardBps: 175, feeNearCardBps: 100, bookedCents: 2000, chargedCents: 2000 } as Partial<Payment>;
    expect(labels(receiptWords(input({ split: { feeCents: 156, hostShareCents: 1844 } }, { ...gib, cardCountry: "ES" })))).toContain("Stripe's payment processing fee (includes 1% for a card from the European Economic Area)");
    expect(labels(receiptWords(input({ split: { feeCents: 171, hostShareCents: 1829 } }, { ...gib, cardCountry: "GB" })))).toContain("Stripe's payment processing fee (includes 1.75% for a card from outside Gibraltar)");
  });
});

describe("the receipts of a call now that is paid for afterwards (plans/85-call-now-pay-after.md)", () => {
  const first = { payAfter: true, bookedCents: 2000, chargedCents: 1333, coversFrom: new Date("2026-12-06T10:00:00.000Z"), coversUntil: new Date("2026-12-06T10:15:00.000Z"), unpaidAt: null } as Partial<Payment>;

  it("each part of the call has a payment of its own, named by its place in the call", () => {
    const own = receiptWords(input({ billing: "together", role: "admin" }, first));
    expect(own.title).toBe("Payment for the first part of the call");
    expect(own.headline).toBe("Charged $13.33 of the $20.00 held.");
    expect(own.rows.find((row) => row.label === "Why this amount")?.value).toEqual(["The time both people were in the call, during this part of the call"]);
    expect(receiptWords(input({ billing: "together", addedMinutes: 60 }, { ...first, bookedCents: 8000, chargedCents: 8000 })).title).toBe("Payment for the next part of the call");
  });

  it("a part that waits is not \"waiting for the customer to confirm and pay\"; a part that is owed says so to each of the two", () => {
    const waiting = { ...first, status: "awaiting_payment", chargedCents: null } as Partial<Payment>;
    expect(receiptWords(input({ role: "customer" }, waiting)).headline).toBe("Not charged yet. Your card is charged for the time you were both in this part of the call.");
    const owed = { ...waiting, bookedCents: 1600, unpaidAt: new Date("2026-12-06T10:20:00.000Z") } as Partial<Payment>;
    expect(receiptWords(input({ role: "customer" }, owed)).headline).toBe("You owe $16.00 for this part of the call: the card payment did not go through. You can pay it on the call's page.");
    expect(receiptWords(input({ role: "host" }, owed)).headline).toBe("The customer's payment of $16.00 for this part of the call did not go through. You are paid for it when they pay.");
    expect(receiptWords(input({}, { ...first, status: "closed_uncharged" })).headline).toBe("Nothing was charged for this part of the call.");
  });

  it("the line about the call's time does not speak of a booking or of minutes added", () => {
    const call = { startsAt: new Date("2026-12-06T10:00:00.000Z"), endsAt: new Date("2026-12-06T11:15:00.000Z"), payAfter: true };
    const words = RESULTS_WORDS.booked(call, 60);
    expect(words[0]).toBe("A call now, from ");
    expect(words.join("")).not.toContain("added during the call");
  });

  it("while a call now still runs, the line gives no end and no length: its end is only where its present part ends (plans/152, part 3)", () => {
    const call = { startsAt: new Date("2026-12-06T10:00:00.000Z"), endsAt: new Date("2026-12-06T11:15:00.000Z"), payAfter: true };
    expect(RESULTS_WORDS.booked(call, 0, new Date("2026-12-06T10:05:00.000Z"))).toEqual(["A call now, started ", { time: "2026-12-06T10:00:00.000Z" }, ". No fixed length."]);
    // Once it is over, or was ended with a report, its real times stand.
    expect(RESULTS_WORDS.booked(call, 0, new Date("2026-12-06T11:15:00.000Z"))[0]).toBe("A call now, from ");
    expect(RESULTS_WORDS.booked({ ...call, safetyEndedAt: new Date("2026-12-06T10:04:00.000Z") }, 0, new Date("2026-12-06T10:05:00.000Z"))[0]).toBe("A call now, from ");
    // A booked call is never without its length.
    expect(RESULTS_WORDS.booked({ ...call, payAfter: false }, 0, new Date("2026-12-06T10:05:00.000Z"))[0]).toBe("Booked ");
  });
});

describe("membership money that came back from a call and could not go to the card (plan 127)", () => {
  const back = (byHand: string | null, role: "customer" | "host" = "customer") =>
    receiptWords(input({ role, memberCall: true, toCard: [{ sourceKey: "callreturn:x", amountCents: 1000, status: "done", byHand }] }, { kind: "member_call", bookedCents: 4000, chargedCents: 3000 }));
  const notUsed = (words: ReturnType<typeof receiptWords>) => [words.rows.find((row) => row.label === "Not used")?.value].flat().join("");

  it("says 'to your card' only of a pay-back Stripe paid", () => {
    expect(notUsed(back(null))).toBe("$10.00: it was paid back to your card");
    expect(notUsed(back("paid"))).toBe("$10.00: it was paid back to you another way, because it could not go to your card");
    expect(notUsed(back("paid", "host"))).toBe("$10.00: it was paid back to the member another way, because it could not go to the member's card");
    expect(notUsed(back("not_owed"))).toBe("$10.00: it was closed with nothing paid, because it is not owed any more");
  });
});

describe("the one line about a call's money (plans/153)", () => {
  const one = (payment: Partial<Payment> = {}, hostShareCents = 3804, monthFrozen = false) => ({ payment: { ...charged, unpaidAt: null, originalFeeCents: 196, originalHostShareCents: 3804, ...payment } as Payment, hostShareCents, monthFrozen });
  const line = (role: "host" | "customer", ...payments: ReturnType<typeof one>[]) => moneyLine({ role, payments });

  it("a call with no payment has no line", () => {
    expect(line("host")).toBeNull();
    expect(line("customer")).toBeNull();
  });

  it("the host reads her share, the customer what he paid", () => {
    expect(line("host", one())).toEqual({ words: "You earned $38.04", open: false });
    // (Worked out, and not drawn: a customer is not reminded of what the call cost. The founder, 21 December 2026.)
    expect(line("customer", one())).toEqual({ words: "You paid $40.00", open: false, quiet: true });
    expect(line("customer", one({ status: "awaiting_payment", chargedCents: null }, 0))?.quiet).toBe(true);
    expect(line("host", one())?.quiet).toBeUndefined();
  });

  it("the line is in the call's own money (plans/182, part 6)", () => {
    expect(line("host", one({ currency: "aud" }))).toEqual({ words: "You earned A$38.04", open: false });
    expect(line("customer", one({ currency: "aud" }))?.words).toBe("You paid A$40.00");
    expect(line("customer", one({ currency: "aud", status: "awaiting_payment", unpaidAt: new Date(), chargedCents: null }, 0))?.words).toBe(line("customer", one({ status: "awaiting_payment", unpaidAt: new Date(), chargedCents: null }, 0))?.words.replace("$", "A$"));
    expect(line("host", one({ currency: "usd" }))).toEqual({ words: "You earned $38.04", open: false });
  });

  it("every payment of the call is added up: its own, and each stretch of time added", () => {
    expect(line("host", one(), one({ bookedCents: 8000, chargedCents: 8000 }, 7608))?.words).toBe("You earned $114.12");
    expect(line("customer", one(), one({ bookedCents: 8000, chargedCents: 8000 }, 7608))?.words).toBe("You paid $120.00");
  });

  it("while the money is not taken yet: pending, and with a part already charged, that part", () => {
    expect(line("host", one({ status: "held", chargedCents: null }, 0))?.words).toBe("Payment pending");
    expect(line("customer", one({ status: "awaiting_payment", chargedCents: null }, 0))?.words).toBe("Payment pending");
    expect(line("customer", one(), one({ status: "held", chargedCents: null }, 0))?.words).toBe("You paid $40.00 · More pending");
    expect(line("host", one(), one({ status: "held", chargedCents: null }, 0))?.words).toBe("You earned $38.04 · More pending");
  });

  it("a payment that did not go through is said as what it is, never as pending", () => {
    const unpaid = one({ status: "awaiting_payment", chargedCents: null, unpaidAt: new Date("2026-12-20T12:00:00Z") }, 0);
    expect(line("customer", unpaid)).toEqual({ words: "You owe $40.00", open: false });
    expect(line("host", unpaid)).toEqual({ words: "Not paid yet", open: false });
    // Also beside a part that was charged.
    expect(line("customer", one(), unpaid)?.words).toBe("You owe $40.00");
  });

  it("a dispute or a review is said before any figure, and opens the details", () => {
    expect(line("host", one({ disputeOpen: true }))).toEqual({ words: "Payment disputed", open: true });
    expect(line("customer", one({}, 3804, true))).toEqual({ words: "Payment disputed", open: true });
    expect(line("host", one({ status: "held", chargedCents: null, needsReview: true }, 0))).toEqual({ words: "Under review", open: true });
    // A record that changed after the charge: the figure stands, and the details are open.
    expect(line("host", one({ flaggedAfterCharge: true }))).toEqual({ words: "You earned $38.04", open: true });
  });

  it("nothing taken, and everything given back", () => {
    expect(line("customer", one({ status: "closed_uncharged", chargedCents: null }, 0))?.words).toBe("Nothing was charged");
    expect(line("host", one({ status: "closed_uncharged", chargedCents: null }, 0))?.words).toBe("Nothing was charged");
    expect(line("customer", one({ refundedCents: 4000 }, 0))?.words).toBe("Refunded");
    expect(line("host", one({ refundedCents: 4000 }, 0))?.words).toBe("Refunded");
    // A part given back: what is left.
    expect(line("customer", one({ refundedCents: 1000 }, 2853))?.words).toBe("You paid $30.00");
    expect(line("host", one({ refundedCents: 1000 }, 2853))?.words).toBe("You earned $28.53");
  });

  it("a call from a membership", () => {
    const member = (over: Partial<Payment> = {}, share = 3804) => one({ kind: "member_call", ...over }, share);
    expect(line("customer", member())?.words).toBe("Used from your membership: $40.00");
    expect(line("customer", member({ status: "closed_uncharged", chargedCents: null }, 0))?.words).toBe("No membership time used");
    expect(line("customer", member({ refundedCents: 4000 }, 0))?.words).toBe("Membership time returned");
    // With time added by card.
    expect(line("customer", member(), one({ bookedCents: 2000, chargedCents: 2000 }, 1902))?.words).toBe("You paid $20.00 · $40.00 from your membership");
    // Her share of a member's call, where the call has one.
    expect(line("host", member())?.words).toBe("You earned $38.04");
    // A month that was one earning: the call has no share of its own.
    const ownMonth = member({ originalFeeCents: 0, originalHostShareCents: 0 }, 0);
    expect(line("host", ownMonth)?.words).toBe("Part of the member's month");
    expect(line("host", ownMonth, one({ bookedCents: 2000, chargedCents: 2000 }, 1902))?.words).toBe("You earned $19.02 · Part of the member's month");
  });

  it("what Astra found in the code: edges of the line", () => {
    // A part given back so far that her rounded share is nothing, while the customer still paid a cent: not "Refunded".
    expect(line("host", one({ bookedCents: 50, chargedCents: 50, refundedCents: 49 }, 0))?.words).toBe("No earnings after fees");
    expect(line("customer", one({ bookedCents: 50, chargedCents: 50, refundedCents: 49 }, 0))?.words).toBe("You paid $0.01");
    // A charged part whose record changed, beside a part that did not go through: the details still open.
    const unpaid = one({ status: "awaiting_payment", chargedCents: null, unpaidAt: new Date("2026-12-20T12:00:00Z") }, 0);
    expect(line("host", one({ flaggedAfterCharge: true }), unpaid)).toEqual({ words: "Not paid yet", open: true });
    // Money of a membership that is over goes back to the card.
    const back = { ...one({ kind: "member_call", refundedCents: 4000 }, 0), toCard: true };
    expect(line("customer", back)?.words).toBe("Refunded");
  });

  it("never says $0.00", () => {
    const cases = [one({ refundedCents: 4000 }, 0), one({ status: "closed_uncharged", chargedCents: null }, 0), one({ status: "held", chargedCents: null }, 0), one({ kind: "member_call", originalFeeCents: 0, originalHostShareCents: 0 }, 0)];
    for (const role of ["host", "customer"] as const) for (const payment of cases) expect(line(role, payment)?.words).not.toContain("$0.00");
  });
});

describe("the receipt's price row names what the payment was booked for (plans/194, part 6; the founder, 30 December 2026)", () => {
  const priceOf = (words: ReturnType<typeof receiptWords>) => words.rows.find((row) => row.label === "Price")?.value;

  it("the call's own payment: its booked price and its length, never a price for 15 minutes", () => {
    expect(priceOf(receiptWords(input({}, {})))).toEqual(["$40.00 for 30 minutes"]);
    expect(priceOf(receiptWords(input({ role: "host" }, {})))).toEqual(["$40.00 for 30 minutes"]);
    // An hour is said as an hour, as on the booking page; and in the payment's own money.
    const hour = { bookedCents: 10_000, chargedCents: 10_000, pricePer15Cents: 2500, currency: "aud", coversFrom: new Date("2026-11-21T16:00:00.000Z"), coversUntil: new Date("2026-11-21T17:00:00.000Z") } as Partial<Payment>;
    expect(priceOf(receiptWords(input({}, hour)))).toEqual(["A$100.00 for 1 hour"]);
  });

  it("time added during the call: what that time was booked for", () => {
    const added = { bookedCents: 2000, chargedCents: 2000, coversFrom: new Date("2026-11-21T16:30:00.000Z"), coversUntil: new Date("2026-11-21T16:45:00.000Z") } as Partial<Payment>;
    expect(priceOf(receiptWords(input({ addedMinutes: 15 }, added)))).toEqual(["$20.00 for 15 minutes"]);
  });

  it("a call that started right now has no length: its price by the minute", () => {
    const part = { payAfter: true, bookedCents: 2000, chargedCents: 1333, coversFrom: new Date("2026-12-06T10:00:00.000Z"), coversUntil: new Date("2026-12-06T10:15:00.000Z"), unpaidAt: null } as Partial<Payment>;
    expect(priceOf(receiptWords(input({ billing: "together" }, part)))).toEqual(["$1.33 a minute"]);
  });

  it("a payment that covers no time keeps the price as it is stored", () => {
    const at = new Date("2026-11-21T16:00:00.000Z");
    expect(priceOf(receiptWords(input({}, { coversFrom: at, coversUntil: at })))).toEqual(["$20.00 per 15 minutes"]);
  });
});
