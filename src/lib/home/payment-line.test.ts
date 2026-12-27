import { describe, expect, it } from "vitest";
import type { Payment } from "@/db/schema";
import { PAYMENT_LINE_WORDS, paymentLine, plainCharge } from "./payment-line";
import { translated } from "./translated";

/** One payment of a call, with only what the line reads. `added`: it pays for time added during the call. */
const payment = (fields: { status?: string; kind?: string; added?: boolean; booked?: number; charged?: number | null; refunded?: number; needsReview?: boolean; payAfter?: boolean; unpaid?: boolean }) =>
  ({
    payAfter: fields.payAfter ?? false,
    unpaidAt: fields.unpaid ? new Date("2026-12-06T10:00:00.000Z") : null,
    extensionId: fields.added ? "an-extension" : null,
    kind: fields.kind ?? "card",
    status: fields.status ?? "charged",
    bookedCents: fields.booked ?? 4000,
    chargedCents: fields.charged ?? null,
    refundedCents: fields.refunded ?? 0,
    needsReview: fields.needsReview ?? false,
  }) as Payment;

describe("what a list of calls says about a call's money", () => {
  it("a call without a payment is free, and one whose price is not held yet says so", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [], "en")).toBe("Free");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "awaiting_payment" })], "en")).toBe("$40.00, not held yet");
  });

  it("every amount of a call is written in the call's own money (plans/182, part 6)", () => {
    const aud = (fields: Parameters<typeof payment>[0]) => ({ ...payment(fields), currency: "aud" }) as Payment;
    expect(paymentLine(PAYMENT_LINE_WORDS, [aud({ status: "awaiting_payment" })], "en")).toBe("A$40.00, not held yet");
    expect(paymentLine(PAYMENT_LINE_WORDS, [aud({ status: "held" })], "en")).toBe(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "held" })], "en").replace("$", "A$"));
    expect(paymentLine(PAYMENT_LINE_WORDS, [aud({ status: "charged", charged: 4000 }), aud({ status: "charged", added: true, booked: 1333, charged: 1333 })], "en")).toBe(
      paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "charged", charged: 4000 }), payment({ status: "charged", added: true, booked: 1333, charged: 1333 })], "en").replace("$53.33", "A$53.33"),
    );
    // Said in US dollars, or not said at all, the line is the one it always was.
    expect(paymentLine(PAYMENT_LINE_WORDS, [{ ...payment({ status: "awaiting_payment" }), currency: "usd" } as Payment], "en")).toBe("$40.00, not held yet");
  });

  it("a call with member time and the rest by card (plans/169) says both parts, before and after the hold and after the call", () => {
    const aside = payment({ kind: "member_call", status: "held", added: true, booked: 1000 });
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "awaiting_payment", booked: 667 }), aside], "en")).toBe("$10.00 of membership time set aside, $6.67 not held yet");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "held", booked: 667 }), aside], "en")).toBe("$10.00 of membership time set aside, $6.67 held");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "charged", booked: 667, charged: 667 }), payment({ kind: "member_call", status: "charged", added: true, booked: 1000, charged: 1000 })], "en")).toBe("Paid from the membership: $10.00, Charged $6.67");
  });

  it("nothing charged: the card was never charged anything", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "closed_uncharged" })], "en")).toBe("Not charged");
    // Marked as charged with nothing taken: not "Charged $0.00", and never "Refunded".
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 0 })], "en")).toBe("Not charged");
  });

  it("charged and given back in full", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000, refunded: 4000 })], "en")).toBe("Refunded in full");
    // The call and the time added to it, both given back.
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000, refunded: 4000 }), payment({ added: true, charged: 1333, refunded: 1333 })], "en")).toBe("Refunded in full");
  });

  it("charged in part, or given back in part: what is left of the charge", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 2603 })], "en")).toBe("Charged $26.03");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000, refunded: 1500 })], "en")).toBe("Charged $25.00");
  });

  it("the call's own payment given back while time added during it was charged is not \"Refunded in full\"", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000, refunded: 4000 }), payment({ added: true, charged: 1333 })], "en")).toBe("Charged $13.33");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "closed_uncharged" }), payment({ added: true, charged: 1333 })], "en")).toBe("Charged $13.33");
  });

  it("money that is only held stays as it was", () => {
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "held" })], "en")).toBe("$40.00 held");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ status: "held", needsReview: true })], "en")).toBe("$40.00 held, needs review");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000, refunded: 4000 }), payment({ added: true, status: "held", booked: 1333 })], "en")).toBe("Refunded in full, $13.33 held");
  });

  it("a member's call: the time paid from the membership stays as it was", () => {
    const own = { kind: "member_call" };
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...own, charged: 2000 })], "en")).toBe("Paid from the membership: $20.00");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...own, charged: 2000, refunded: 2000 })], "en")).toBe("Paid from the membership: $0.00");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...own, status: "held", booked: 2000 })], "en")).toBe("$20.00 of membership time set aside");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...own, status: "closed_uncharged" })], "en")).toBe("Nothing used from the membership");
  });

  it("a member's call with time added by card: the words say that it is the card", () => {
    const own = payment({ kind: "member_call", charged: 2000 });
    expect(paymentLine(PAYMENT_LINE_WORDS, [own, payment({ added: true, charged: 1333 })], "en")).toBe("Paid from the membership: $20.00, Charged $13.33 by card");
    expect(paymentLine(PAYMENT_LINE_WORDS, [own, payment({ added: true, charged: 1333, refunded: 1333 })], "en")).toBe("Paid from the membership: $20.00, Card charge refunded in full");
    expect(paymentLine(PAYMENT_LINE_WORDS, [own, payment({ added: true, charged: 0 })], "en")).toBe("Paid from the membership: $20.00, Not charged by card");
  });

  it("a call now that is paid for after the call (plans/85): never \"not held yet\"; what is owed when a card payment did not go through", () => {
    const part = { payAfter: true, booked: 2000 };
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...part, status: "awaiting_payment" })], "en")).toBe("Paid for after the call");
    // The first part held, the next hour waiting for its turn: what is held is said.
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...part, status: "held" }), payment({ ...part, added: true, booked: 8000, status: "awaiting_payment" })], "en")).toBe("$20.00 held");
    // The bank said no for the second part: that is what is owed, whatever became of the first.
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...part, charged: 2000 }), payment({ ...part, added: true, booked: 1600, status: "awaiting_payment", unpaid: true })], "en")).toBe("$16.00 not paid: the card payment did not go through");
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ ...part, charged: 2000 }), payment({ ...part, added: true, charged: 1600 })], "en")).toBe("Charged $36.00");
  });

  it("another language says each part as one whole sentence, in its own order, and joins a row its own way (plans/171, piece 2a)", () => {
    // Made-up Japanese: the amount stands first, and a row is joined with "、".
    const japanese = translated(PAYMENT_LINE_WORDS, {
      charged: [PAYMENT_LINE_WORDS.charged, "{amount}を請求済み"],
      held: [PAYMENT_LINE_WORDS.held, "{amount}を確保中"],
      needsReview: [PAYMENT_LINE_WORDS.needsReview, "確認が必要"],
      notHeldYet: [PAYMENT_LINE_WORDS.notHeldYet, "{price}(未確保)"],
      list: [PAYMENT_LINE_WORDS.list, "{before}、{next}"],
    });
    expect(paymentLine(japanese, [payment({ charged: 4000 })], "ja")).toBe("$40.00を請求済み");
    expect(paymentLine(japanese, [payment({ status: "awaiting_payment" })], "ja")).toBe("$40.00(未確保)");
    expect(paymentLine(japanese, [payment({ charged: 4000 }), payment({ added: true, status: "held", booked: 1000, needsReview: true })], "ja")).toBe("$40.00を請求済み、$10.00を確保中、確認が必要");
    // The same call in English, as before.
    expect(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 4000 }), payment({ added: true, status: "held", booked: 1000, needsReview: true })], "en")).toBe("Charged $40.00, $10.00 held, needs review");
    // A sentence with no translation yet stands in English.
    expect(paymentLine(japanese, [], "ja")).toBe("Free");
  });
});

describe("a line that says nothing but what was charged (\"Past calls\" leaves it out)", () => {
  it("in English: \"Charged $50.00\" and nothing else", () => {
    const plain = plainCharge(PAYMENT_LINE_WORDS);
    expect(plain.test(paymentLine(PAYMENT_LINE_WORDS, [payment({ charged: 5000 })], "en"))).toBe(true);
    expect(plain.test("Charged $1,234.50")).toBe(true);
    expect(plain.test("Charged $40.00, $10.00 held")).toBe(false);
    expect(plain.test("Charged $40.00 by card")).toBe(false);
    expect(plain.test("Refunded in full")).toBe(false);
    expect(plain.test("")).toBe(false);
  });

  it("in a language that puts the amount first, and while the sentence waits between its marks", () => {
    const german = translated(PAYMENT_LINE_WORDS, { charged: [PAYMENT_LINE_WORDS.charged, "{amount} (abgebucht)"] });
    expect(plainCharge(german).test(paymentLine(german, [payment({ charged: 5000 })], "de"))).toBe(true);
    expect(plainCharge(german).test("Charged $50.00")).toBe(false);
    // A call in Australian dollars is left out the same way (plans/182, part 6).
    const inAud = (words: typeof PAYMENT_LINE_WORDS, language: string, fields: Parameters<typeof payment>[0]) => paymentLine(words, [{ ...payment(fields), currency: "aud" } as Payment], language as never);
    expect(inAud(PAYMENT_LINE_WORDS, "en", { charged: 5000 })).toBe("Charged A$50.00");
    expect(plainCharge(PAYMENT_LINE_WORDS).test(inAud(PAYMENT_LINE_WORDS, "en", { charged: 5000 }))).toBe(true);
    expect(plainCharge(german).test(inAud(german, "de", { charged: 5000 }))).toBe(true);
    expect(plainCharge(PAYMENT_LINE_WORDS).test(inAud(PAYMENT_LINE_WORDS, "en", { status: "held" }))).toBe(false);
    const waiting = translated(PAYMENT_LINE_WORDS, {}, true);
    expect(plainCharge(waiting).test(paymentLine(waiting, [payment({ charged: 5000 })], "de"))).toBe(true);
  });

  it("in a language written from the right: translated (the amount kept together) and while the sentence waits (plans/171, part 6)", () => {
    const arabic = translated(PAYMENT_LINE_WORDS, { charged: [PAYMENT_LINE_WORDS.charged, "تم خصم {amount}"] }, false, true);
    const said = paymentLine(arabic, [payment({ charged: 5000 })], "ar");
    expect(said).toBe("تم خصم \u2068$50.00\u2069");
    expect(plainCharge(arabic).test(said)).toBe(true);
    const waiting = translated(PAYMENT_LINE_WORDS, {}, false, true);
    expect(paymentLine(waiting, [payment({ charged: 5000 })], "ar")).toBe("\u2066Charged $50.00\u2069");
    expect(plainCharge(waiting).test(paymentLine(waiting, [payment({ charged: 5000 })], "ar"))).toBe(true);
  });
});
