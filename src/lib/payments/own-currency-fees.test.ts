import { describe, expect, it } from "vitest";
import { HOST_COUNTRIES, SIX_HOST_COUNTRIES } from "@/lib/profiles/countries";
import { ownCurrencyWords, ownCurrencySaid } from "@/lib/profiles/currency-words";
import { feeExampleWords, feeParts, feeRuleLinesSaid, feeRuleWords, feeShortWords } from "./fee-parts";
import { FEE_TERMS } from "./fee-terms";
import { exactTipTermsFor, feeTermsOnCard, feeWordsViewFor, hostWayFeeCents, hostWayTipTerms, ownCurrencyOf, paymentTermsFor, priceCurrenciesOf, signUpFeeNotes, signUpOwnMoneyNotesSaid } from "./pay-way";
import { DEFAULT_FEE_TERMS, splitCharge } from "./pricing";
import { APP_NAME } from "@/lib/home/app-name";

/** The fee of a payment written with these terms, for a card from this country. */
const fee = (terms: ReturnType<typeof paymentTermsFor>, cardCountry: string | null, amount: number) => hostWayFeeCents({ ...terms, cardCountry, currency: "aud" }, amount);

describe("the money a host may price in (plans/182, decision 3)", () => {
  it("a host in Australia: US dollars or Australian dollars; every country abroad has its own money (plans/189) but Japan; the United States: US dollars only", () => {
    expect(ownCurrencyOf("AU")).toBe("aud");
    expect(priceCurrenciesOf("AU")).toEqual(["usd", "aud"]);
    const own: Record<string, string> = { CA: "cad", CZ: "czk", DK: "dkk", LI: "chf", NO: "nok", PL: "pln", RO: "ron", SE: "sek", CH: "chf", GB: "gbp", AU: "aud", GI: "gbp", HK: "hkd", NZ: "nzd", SG: "sgd" };
    for (const { code } of [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES]) {
      // (The yen is counted whole and waits for its own part, and Hungary stays in US dollars: the plan, "What is not built".)
      const money = code === "US" || code === "JP" || code === "HU" ? null : (own[code] ?? "eur");
      expect(ownCurrencyOf(code), code).toBe(money);
      expect(priceCurrenciesOf(code), code).toEqual(money ? ["usd", money] : ["usd"]);
    }
    for (const none of [null, undefined, "", "XX", "constructor", "toString"]) expect(priceCurrenciesOf(none), String(none)).toEqual(["usd"]);
  });
});

describe("the two fee lists (plans/182, part 3 and rule 6)", () => {
  it("in US dollars every payment is written exactly as before, with or without the money said", () => {
    for (const { code } of [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES]) expect(paymentTermsFor(code, "usd"), code).toEqual(paymentTermsFor(code));
    expect(paymentTermsFor("US")).toEqual({ sellerCountry: null, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, feeNearCardBps: null });
    expect(paymentTermsFor("AU")).toEqual({ sellerCountry: "AU", feePercentBps: 565, feeFixedCents: 20, feeForeignCardBps: 185, feeNearCardBps: null });
  });

  it("Tom's price in Australian dollars: 3.65% and 30 Australian cents with an Australian card, 5.5% with any other", () => {
    const terms = paymentTermsFor("AU", "aud");
    expect(terms).toEqual({ sellerCountry: "AU", feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, feeNearCardBps: null });
    expect(feeTermsOnCard({ ...terms, cardCountry: "AU", currency: "aud" })).toMatchObject({ foreignCard: false });
    expect(feeTermsOnCard({ ...terms, cardCountry: "US", currency: "aud" })).toMatchObject({ foreignCard: true });
  });

  it("the fees are the ones tried in Stripe's test mode on 27 December 2026, to the cent", () => {
    const terms = paymentTermsFor("AU", "aud");
    // Mia's A$40.00 with her Australian card: fee A$1.76, of which Stripe A$0.96 and Connect A$0.80 (2%).
    expect(fee(terms, "AU", 4000)).toBe(176);
    expect(feeParts({ paidCents: 4000, feeCents: 176, percentBps: terms.feePercentBps })).toEqual({ stripeCents: 96, connectCents: 80 });
    // Sam's US card: A$15.00 costs A$1.13, A$80.00 costs A$4.70; Connect keeps 2% of each.
    expect(fee(terms, "US", 1500)).toBe(113);
    expect(fee(terms, "US", 8000)).toBe(470);
    expect(feeParts({ paidCents: 8000, feeCents: 470, percentBps: terms.feePercentBps })).toEqual({ stripeCents: 310, connectCents: 160 });
    // The largest and the smallest: A$1,000.00 and A$0.50 with an Australian card.
    expect(fee(terms, "AU", 100_000)).toBe(3680);
    expect(fee(terms, "AU", 50)).toBe(32);
    // A card whose country is not known counts as a card from elsewhere in her own money (part 6): 5.5% plus 30 cents.
    expect(fee(terms, null, 4000)).toBe(250);
  });

  it("the saving of the exchange goes to Tom: A$40.00 leaves him A$38.24, where the same number in US dollars leaves him $37.54", () => {
    expect(splitCharge(4000, { percentBps: 365, fixedCents: 30, foreignCardBps: 185 }, false).hostShareCents).toBe(3824);
    expect(4000 - fee(paymentTermsFor("AU"), "AU", 4000)).toBe(3754);
  });

  it("the fee is rounded once, as in US dollars: so what is left with Connect can be a cent beside its 2%, either way", () => {
    const terms = paymentTermsFor("AU", "aud");
    /** What Stripe itself takes: its own percentage rounded, and 30 cents. */
    const stripes = (amount: number, bps: number) => Math.round((amount * bps) / 10_000) + 30;
    // A$1.75, Australian card: the fee is 36 cents, Stripe takes 33, and 3 cents are left with Connect; 2% would be 4.
    expect(fee(terms, "AU", 175)).toBe(36);
    expect(fee(terms, "AU", 175) - stripes(175, 165)).toBe(3);
    // A$1.24, Australian card: 35 cents, Stripe 32, 3 cents left; 2% would be 2.
    expect(fee(terms, "AU", 124) - stripes(124, 165)).toBe(3);
    // A$1.29, US card: 37 cents, Stripe 35, 2 cents left; 2% would be 3.
    expect(fee(terms, "US", 129) - stripes(129, 350)).toBe(2);
    // Never more than a cent, and Stripe's own part is always covered: every amount from A$0.50 to A$2,500.00.
    for (let amount = 50; amount <= 250_000; amount++) {
      const two = Math.round((amount * 200) / 10_000);
      for (const [card, bps] of [["AU", 165], ["US", 350]] as const) {
        const left = fee(terms, card, amount) - stripes(amount, bps);
        if (left < 0 || Math.abs(left - two) > 1) throw new Error(`A$${amount / 100} with a card from ${card}: ${left} cents left, 2% is ${two}`);
      }
    }
  });

  it("a pair without a fee list is refused: a payment is never written with another pair's fee", () => {
    expect(() => paymentTermsFor("GB", "aud")).toThrow(/no fee list/);
    expect(() => paymentTermsFor("US", "aud")).toThrow(/no fee list/);
    expect(() => paymentTermsFor("NZ", "aud")).toThrow(/no fee list/);
    expect(() => paymentTermsFor("AU", "gbp" as never)).toThrow(/no fee list/);
    expect(() => paymentTermsFor("GB", null as never)).toThrow(/no fee list/);
    expect(() => paymentTermsFor("constructor", "aud")).toThrow(/no fee list/);
    expect(() => feeWordsViewFor("GB", "aud")).toThrow(/no fee list/);
    expect(() => exactTipTermsFor("GB", "aud")).toThrow(/no fee list/);
  });
});

describe("a tip's exact card fee (plans/182, decision 12): Stripe's price for the card, nothing of Connect's", () => {
  /** What reaches the host of a tip, by the card that pays it. */
  const reaches = (terms: ReturnType<typeof exactTipTermsFor>, cardCountry: string, tip: number) => tip - fee(terms, cardCountry, tip);

  it("Tom's A$10.00 tip: A$9.53 with Mia's Australian card, A$9.35 with Sam's American card", () => {
    const terms = exactTipTermsFor("AU", "aud");
    expect(terms).toEqual({ sellerCountry: "AU", feePercentBps: 165, feeFixedCents: 30, feeForeignCardBps: 185, feeNearCardBps: null });
    expect(reaches(terms, "AU", 1000)).toBe(953);
    expect(reaches(terms, "US", 1000)).toBe(935);
  });

  it("Maya's $10.00 tip in the United States: $9.41 with an American card, $9.26 with a card from abroad", () => {
    const terms = exactTipTermsFor("US");
    expect(terms).toEqual({ sellerCountry: null, feePercentBps: 290, feeFixedCents: 30, feeForeignCardBps: 150, feeNearCardBps: null });
    expect(reaches(terms, "US", 1000)).toBe(941);
    expect(reaches(terms, "GB", 1000)).toBe(926);
    // (Only a host in the United States is paid Connect's way since plans/189: every other host's tip is charged in her own name.)
    expect(exactTipTermsFor("DE").sellerCountry).toBe("DE");
    // Stripe's price there is the fee of a call less Connect's 2%, as the two stand today.
    expect(terms.feePercentBps + 200).toBe(DEFAULT_FEE_TERMS.percentBps);
    expect(terms.feeFixedCents).toBe(DEFAULT_FEE_TERMS.fixedCents);
    expect(terms.feeForeignCardBps).toBe(DEFAULT_FEE_TERMS.foreignCardBps);
  });

  it("a host of the six who prices in US dollars: Stripe's price in her country, with its exchange, by the card", () => {
    expect(exactTipTermsFor("AU")).toEqual({ sellerCountry: "AU", feePercentBps: 365, feeFixedCents: 20, feeForeignCardBps: 185, feeNearCardBps: null });
    expect(exactTipTermsFor("GI")).toEqual({ sellerCountry: "GI", feePercentBps: 350, feeFixedCents: 26, feeForeignCardBps: 175, feeNearCardBps: 100 });
    expect(exactTipTermsFor("JP")).toEqual({ sellerCountry: "JP", feePercentBps: 560, feeFixedCents: 0, feeForeignCardBps: 0, feeNearCardBps: null });
    // A $10.00 tip for a host in Gibraltar: $9.39 with a card from Gibraltar, $9.29 with one from France, $9.21 from the United States.
    const gibraltar = exactTipTermsFor("GI");
    expect([reaches(gibraltar, "GI", 1000), reaches(gibraltar, "FR", 1000), reaches(gibraltar, "US", 1000)]).toEqual([939, 929, 921]);
  });

  it("until the card step is built (part 8), a tip is still charged by the one rate of today", () => {
    expect(hostWayTipTerms("AU")).toEqual({ percentBps: 550, fixedCents: 20, foreignCardBps: 0 });
    expect(hostWayTipTerms("US")).toBeNull();
  });
});

describe("Tom's fee in his own words and money (plans/182, part 3)", () => {
  const view = feeWordsViewFor("AU", "aud")!;

  it("his example is worked out in Australian dollars, with no sentence about an exchange", () => {
    expect(view).toMatchObject({ currency: "aud", exchangeIncluded: false, home: "Australia", homeCode: "AU" });
    const example = feeExampleWords(4000, { view });
    expect(example).toBe(
      `Of a 15-minute call at A$40.00, paid with a card from Australia, you get A$38.24 (95.6%). ${APP_NAME}'s fee for hosting is A$0.80 (2%), and the payment company, Stripe, has a payment processing fee of A$0.96 (1.65% plus 30 cents): 4.4% in total. With a card from outside Australia, Stripe's fee is A$1.70 (another 1.85% of the payment), so 6.3% in total, and you get A$37.50.`,
    );
    expect(example).not.toMatch(/(^|[^A])\$\d/);
    const rules = feeRuleWords(view);
    expect(rules).toContain("The fee is 3.65% plus 30 cents per paid call");
    expect(rules).toContain("A card from outside Australia costs another 1.85%.");
    expect(rules).toContain("In addition, a payout fee of 0.25% plus 25¢ is taken");
    expect(rules).not.toContain(FEE_TERMS.rule.exchange);
    expect(feeShortWords(4000, view)).toBe("At A$40.00 per 15 minutes you get A$38.24 with a card from Australia.");
  });

  it("with his price in US dollars he reads what he reads today", () => {
    const today = feeWordsViewFor("AU")!;
    expect(feeWordsViewFor("AU", "usd")).toEqual(today);
    expect(today).toMatchObject({ exchangeIncluded: true, currency: "usd" });
    expect(feeRuleWords(today)).toContain(FEE_TERMS.rule.exchange);
    expect(feeExampleWords(2000, { view: today })).toContain("at $20.00, paid with a card from Australia, you get $18.67");
  });

  it("the line 'You'll be paid in your own currency… Stripe converts it' is not said to a host whose price is in her own money", () => {
    expect(ownCurrencyWords("AU")).toContain("the Australian dollar");
    expect(ownCurrencySaid(FEE_TERMS, "AU", "en", "usd")).toBe(ownCurrencyWords("AU"));
    expect(ownCurrencySaid(FEE_TERMS, "AU", "en", "aud")).toBeNull();
    // Another money than her country's own changes nothing: it cannot be hers.
    expect(ownCurrencySaid(FEE_TERMS, "GB", "en", "aud")).toBe(ownCurrencyWords("GB"));
  });
});

describe("what a host is told ahead of time about a collection (the founder, 27 December 2026)", () => {
  it("among her fee lines: each money's own charge, and never Australia's numbers for a US dollar price", () => {
    const last = (lines: string[]) => lines[lines.length - 1];
    expect(last(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("AU", "aud")))).toBe("In addition, a payout fee of 0.25% plus 25¢ is taken each time you collect to cover Stripe's charges to send money to your bank.");
    expect(last(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("AU")))).toBe("In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.");
    expect(last(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("US")))).toBe("In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.");
    expect(last(feeRuleLinesSaid(FEE_TERMS))).toBe("In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.");
    for (const { code } of [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES]) expect(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor(code)).join(" "), code).not.toContain("0.25%");
  });

  it("under her country when she starts, once she chose its own money: her fee in that money, and the payout fee", () => {
    const notes = signUpOwnMoneyNotesSaid(FEE_TERMS);
    // Every country with a money of its own (plans/189): all abroad but Japan and Hungary.
    expect(Object.keys(notes).sort()).toEqual([...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES].map((country) => country.code).filter((code) => code !== "US" && code !== "JP" && code !== "HU").sort());
    // Marie in Belgium: one short line at €20.00, and no long paragraph (the founder, 29 December 2026: "way to long").
    expect(notes.BE.line).toBe("At €20.00 per 15 minutes you get €19.05 with a card from the European Economic Area.");
    expect(notes.BE.label).toBe("Fees and how I am paid");
    // Behind the fold, a line each: charged in her own name, her fee with the fixed amount written out, the cards
    // that cost more, the payout fee, her name on the card statement, and her earnings waiting at Stripe.
    expect(notes.BE.more).toHaveLength(6);
    expect(notes.BE.more[0]).toBe("For hosts in Belgium the fee is different. The customer's card is charged in your own name, through your own Stripe account, so Stripe's payment processing fee is Stripe's price in Belgium.");
    expect(notes.BE.more.slice(1, 4)).toEqual(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("BE", "eur")));
    expect(notes.BE.more[1]).toContain("a payment processing fee of 1.5% plus €0.25.");
    expect(notes.BE.more[2]).toBe("A card from the United Kingdom costs another 1%, and a card from anywhere else outside the European Economic Area another 1.65%.");
    expect(notes.BE.more[3]).toBe("In addition, a payout fee of 0.25% plus €0.10 is taken each time you collect to cover Stripe's charges to send money to your bank.");
    expect(JSON.stringify(notes.BE)).not.toMatch(/¢|cents|convert/);
    // Stockholm: the example is 200 kronor, not 20. London: pounds, the Area's cards near. Hungary has no note: it is
    // still paid Connect's way and in US dollars (the plan, "What is not built").
    expect(notes.SE.line).toBe("At SEK 200.00 per 15 minutes you get SEK 191.20 with a card from the European Economic Area.");
    expect(notes.HU).toBeUndefined();
    expect(notes.GB.line).toBe("At £20.00 per 15 minutes you get £19.10 with a card from the United Kingdom.");
    expect(notes.GB.more[2]).toBe("A card from the European Economic Area costs another 1%, and a card from anywhere else outside the United Kingdom another 1.65%.");
    expect(notes.CH.more[2]).toMatch(/^A card from outside Switzerland costs another /);
    expect(notes.AU.line).toBe("At A$20.00 per 15 minutes you get A$18.97 with a card from Australia.");
    expect(notes.AU.more[3]).toBe("In addition, a payout fee of 0.25% plus 25¢ is taken each time you collect to cover Stripe's charges to send money to your bank.");
    // Nothing is exchanged, so nothing says so; the US dollar note of the same country has the US dollar payout fee.
    expect(JSON.stringify(notes.AU)).not.toMatch(/convert|turning dollars|US dollars/i);
    expect(JSON.stringify(signUpFeeNotes().AU)).not.toContain("0.25%");
  });
});
