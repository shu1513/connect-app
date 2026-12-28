import { describe, expect, it } from "vitest";
import { CONNECT_PART_BPS, feeExampleWords, feeParts, feeRuleWords, percentText } from "./fee-parts";
import { DEFAULT_FEE_TERMS, splitCharge } from "./pricing";
import { APP_NAME } from "@/lib/home/app-name";

describe("the fee as its two parts", () => {
  it("Stripe's part and Connect's part are today's fee: 2.9% and 2% make the 4.9% the code takes", () => {
    expect(CONNECT_PART_BPS).toBe(200);
    expect(DEFAULT_FEE_TERMS).toEqual({ percentBps: 290 + CONNECT_PART_BPS, fixedCents: 30, foreignCardBps: 150 });
  });

  it("a $20 call: Connect's part is 40 cents and Stripe's is the rest, with a card from the US and from abroad", () => {
    const home = splitCharge(2000, DEFAULT_FEE_TERMS, false);
    expect(home).toEqual({ feeCents: 128, hostShareCents: 1872 });
    expect(feeParts({ paidCents: 2000, feeCents: home.feeCents, percentBps: 490 })).toEqual({ stripeCents: 88, connectCents: 40 });
    const abroad = splitCharge(2000, DEFAULT_FEE_TERMS, true);
    expect(feeParts({ paidCents: 2000, feeCents: abroad.feeCents, percentBps: 490 })).toEqual({ stripeCents: 118, connectCents: 40 });
  });

  it("the two parts always add up to the fee that was taken, whatever the amount", () => {
    for (const paid of [50, 51, 125, 500, 1499, 1500, 2025, 99_999, 6_000_000]) {
      for (const foreign of [false, true]) {
        const { feeCents } = splitCharge(paid, DEFAULT_FEE_TERMS, foreign);
        const parts = feeParts({ paidCents: paid, feeCents, percentBps: 490 });
        expect(parts.stripeCents + parts.connectCents).toBe(feeCents);
        expect(parts.stripeCents).toBeGreaterThanOrEqual(0);
        expect(parts.connectCents).toBe(Math.floor((paid * 2 + 50) / 100));
      }
    }
  });

  it("Connect's part is never more than the whole fee, and a fee of nothing has no parts", () => {
    expect(feeParts({ paidCents: 2000, feeCents: 25, percentBps: 490 })).toEqual({ stripeCents: 0, connectCents: 25 });
    expect(feeParts({ paidCents: 0, feeCents: 0, percentBps: 490 })).toEqual({ stripeCents: 0, connectCents: 0 });
  });

  it("a member's month without the fixed 30 cents: Stripe's part is the 2.9% alone", () => {
    const { feeCents } = splitCharge(2000, { ...DEFAULT_FEE_TERMS, fixedCents: 0 }, false);
    expect(feeParts({ paidCents: 2000, feeCents, percentBps: 490 })).toEqual({ stripeCents: 58, connectCents: 40 });
  });

  it("a payment written with less than 2% has all of its percentage as Connect's part", () => {
    expect(feeParts({ paidCents: 2000, feeCents: 50, percentBps: 100 })).toEqual({ stripeCents: 30, connectCents: 20 });
  });

  it("a percentage is written to one place, without a needless .0", () => {
    expect(percentText(1872, 2000)).toBe("93.6%");
    expect(percentText(40, 2000)).toBe("2%");
    expect(percentText(88, 2000)).toBe("4.4%");
    expect(percentText(0, 0)).toBe("");
  });
});

describe("the fee in words", () => {
  it("the paragraph under Getting paid, to the letter", () => {
    expect(feeRuleWords()).toBe(
      `The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the card payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents. A card from outside the United States costs another 1.5%. In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.`,
    );
  });

  it("the line under the price field, for a saved price and as the sign-up form's example", () => {
    expect(feeExampleWords(2000)).toBe(
      `Of a 15-minute call at $20.00 you get $18.72 (93.6%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the card payment company, Stripe, has a payment processing fee of $0.88 (2.9% plus 30 cents): 6.4% in total. With a card from outside the United States, Stripe's fee is $1.18 (another 1.5% of the payment), so 7.9% in total, and you get $18.42.`,
    );
    expect(feeExampleWords(2000, { example: true }).startsWith("For example, of a 15-minute call at $20.00 you get $18.72 (93.6%).")).toBe(true);
    expect(feeExampleWords(500)).toBe(
      `Of a 15-minute call at $5.00 you get $4.45 (89%). ${APP_NAME}'s fee for hosting is $0.10 (2%), and the card payment company, Stripe, has a payment processing fee of $0.45 (2.9% plus 30 cents): 11% in total. With a card from outside the United States, Stripe's fee is $0.52 (another 1.5% of the payment), so 12.4% in total, and you get $4.38.`,
    );
  });
});
