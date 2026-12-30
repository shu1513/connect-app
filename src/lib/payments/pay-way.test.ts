import { feeLineAt } from "@/lib/home/fee-line";
import { describe, expect, it } from "vitest";
import { HOST_COUNTRIES, SIX_HOST_COUNTRIES } from "@/lib/profiles/countries";
import { feeExampleWords, feeParts, feeRuleWords } from "./fee-parts";
import { accountOf, canBePaidIn, cardFrom, homeCardsName, feeTermsOnCard, madeForHerPlaceNow, feeWordsViewFor, homeCardCountry, homeCardCountryName, HOST_WAY_COUNTRIES, hostWayFeeCents, ownCurrencyOf, paymentTermsFor, payWayOf, OWN_ACCOUNT_SEND_AFTER_DAYS, signUpFeeLines, smallestPayoutIn, smallestPayoutOf, waitedLongEnough } from "./pay-way";
import { DEFAULT_FEE_TERMS, splitCharge } from "./pricing";
import { APP_NAME } from "@/lib/home/app-name";

describe("which way a host is paid", () => {
  it("every country outside the United States and Hungary is paid the host's way (plans/189), and those two Connect's way", () => {
    const abroad = [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES].map((country) => country.code).filter((code) => code !== "US" && code !== "HU");
    expect([...HOST_WAY_COUNTRIES].sort()).toEqual([...abroad].sort());
    expect(abroad).toHaveLength(37);
    expect(payWayOf("HU")).toBe("connect");
    for (const country of HOST_WAY_COUNTRIES) expect(payWayOf(country)).toBe("host");
    expect(payWayOf("US")).toBe("connect");
    expect(payWayOf("XX")).toBe("connect");
  });

  it("every country that is paid the host's way stands under the name the sign-up list has for it", () => {
    for (const { code, name } of [...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES].filter((country) => country.code !== "US" && country.code !== "HU")) expect(homeCardCountryName({ sellerCountry: code }).replace(/^the /, ""), code).toBe(name.replace(/^the /, ""));
  });

  it("where a card is from, as Stripe's price list of the host's country sees it (plans/189)", () => {
    // Marie in Belgium: every card of the European Economic Area is a card from home, a UK card is near, the rest elsewhere.
    expect(cardFrom("BE", "BE")).toBe("home");
    expect(cardFrom("BE", "DE")).toBe("home");
    expect(cardFrom("BE", "NO")).toBe("home");
    expect(cardFrom("BE", "GB")).toBe("near");
    expect(cardFrom("BE", "US")).toBe("elsewhere");
    expect(cardFrom("BE", "CH")).toBe("elsewhere");
    // A host in London or Gibraltar: only her own country is home, the Area is near.
    expect(cardFrom("GB", "GB")).toBe("home");
    expect(cardFrom("GB", "FR")).toBe("near");
    expect(cardFrom("GB", "GI")).toBe("elsewhere");
    expect(cardFrom("GI", "ES")).toBe("near");
    // Everywhere else only her own country is home, and nothing is near: a German card costs a Swiss host what an American one does.
    expect(cardFrom("CH", "CH")).toBe("home");
    expect(cardFrom("CH", "DE")).toBe("elsewhere");
    expect(cardFrom("CA", "US")).toBe("elsewhere");
    expect(cardFrom("AU", "NZ")).toBe("elsewhere");
    expect(homeCardsName("BE")).toBe("the European Economic Area");
    expect(homeCardsName("NO")).toBe("the European Economic Area");
    expect(homeCardsName("GB")).toBe("the United Kingdom");
    expect(homeCardsName("CH")).toBe("Switzerland");
  });

  it("the fee on the card that paid, in the host's own money (plans/189): Stripe's price there, seen in its test mode on 28 December 2026", () => {
    const paid = (country: string, currency: "eur" | "gbp" | "chf" | "nok" | "pln" | "sek" | "cad", cardCountry: string, cents: number) => {
      const terms = paymentTermsFor(country, currency);
      const onCard = feeTermsOnCard({ ...terms, cardCountry, currency });
      // Stripe's part alone: the whole fee less Connect's 2%.
      return splitCharge(cents, onCard.terms, onCard.foreignCard).feeCents - Math.round(cents * 0.02);
    };
    // Marie in Belgium, €20.00: 55 cents with a German card, 75 with a UK card, 88 with an American one.
    expect(paid("BE", "eur", "DE", 2000)).toBe(55);
    expect(paid("BE", "eur", "GB", 2000)).toBe(75);
    expect(paid("BE", "eur", "US", 2000)).toBe(88);
    // London, £20.00: 50p, 70p with a card of the Area, 83p from elsewhere.
    expect(paid("GB", "gbp", "GB", 2000)).toBe(50);
    expect(paid("GB", "gbp", "DE", 2000)).toBe(70);
    expect(paid("GB", "gbp", "US", 2000)).toBe(83);
    // Zurich, CHF 20.00: 88 with a Swiss card, 95 with a German and an American one alike.
    expect(paid("CH", "chf", "CH", 2000)).toBe(88);
    expect(paid("CH", "chf", "DE", 2000)).toBe(95);
    expect(paid("CH", "chf", "US", 2000)).toBe(95);
    // Oslo, 200 kr: 6.80 with a Norwegian and a German card, 8.50 with a UK and an American one.
    expect(paid("NO", "nok", "NO", 20_000)).toBe(680);
    expect(paid("NO", "nok", "DE", 20_000)).toBe(680);
    expect(paid("NO", "nok", "GB", 20_000)).toBe(850);
    expect(paid("NO", "nok", "US", 20_000)).toBe(850);
    // Warsaw, 100 zł: 2.50, 3.50 (UK), 4.25. Stockholm, 200 kr: 4.80, 6.80, 8.10. Toronto, C$20: 88 and 104.
    expect([paid("PL", "pln", "PL", 10_000), paid("PL", "pln", "GB", 10_000), paid("PL", "pln", "US", 10_000)]).toEqual([250, 350, 425]);
    expect([paid("SE", "sek", "SE", 20_000), paid("SE", "sek", "GB", 20_000), paid("SE", "sek", "US", 20_000)]).toEqual([480, 680, 810]);
    expect([paid("CA", "cad", "CA", 2000), paid("CA", "cad", "US", 2000)]).toEqual([88, 104]);
  });

  it("the sign-up form tells someone in every country her country's fee, for the price she typed, before she applies", () => {
    const notes = signUpFeeLines();
    expect(Object.keys(notes).sort()).toEqual([...HOST_COUNTRIES, ...SIX_HOST_COUNTRIES].map((country) => country.code).sort());
    // Aiko in Japan: 5.6% for Stripe and 2% for Connect, with every card, and no fixed piece. Of $20.00 she gets $18.48.
    // ONE line says so, with both cuts and their amounts (the founder, 29 December 2026); every card costs the same there, so nothing more.
    expect(feeLineAt(notes.JP, 2000)).toBe("If a 15-minute call costs $20.00, you get $18.48: Creator Blvd's fee for hosting is 2% ($0.40) and Stripe's payment processing fee is 5.6% ($1.12).");
    // Tom in Australia: what he gets with an Australian card, and the most any other card adds.
    expect(feeLineAt(notes.AU, 2000)).toBe("If a 15-minute call costs $20.00, you get $18.67: Creator Blvd's fee for hosting is 2% ($0.40) and Stripe's payment processing fee is 3.65% plus 20 cents per call ($0.93). A card from another country can cost up to 1.85% more.");
    for (const { code } of SIX_HOST_COUNTRIES) expect(feeLineAt(notes[code], 2000)).toMatch(/^If a 15-minute call costs \$20\.00, you get \$/);
    // Maya in the United States reads the same line, with nothing to press (the founder, 30 December 2026). Of $25.00 she gets
    // $23.47, to the cent what a payment of hers is split into.
    expect(feeLineAt(notes.US, 2500)).toBe(`If a 15-minute call costs $25.00, you get $23.47: ${APP_NAME}'s fee for hosting is 2% ($0.50) and Stripe's payment processing fee is 2.9% plus 30 cents per call ($1.03). A card from another country can cost up to 1.5% more.`);
    expect(splitCharge(2500, DEFAULT_FEE_TERMS, false).hostShareCents).toBe(2347);
    // Ilona in Hungary is paid Connect's way: the cheap card is one from the United States, and a card from her own
    // country costs more too. So her last sentence names home, and never says "another country".
    expect(feeLineAt(notes.HU, 2500)).toBe(`If a 15-minute call costs $25.00, you get $23.47: ${APP_NAME}'s fee for hosting is 2% ($0.50) and Stripe's payment processing fee is 2.9% plus 30 cents per call ($1.03). A card from outside the United States costs another 1.5%.`);
  });

  it("a payment for a host in the United States is written exactly as it always was", () => {
    expect(paymentTermsFor("US")).toEqual({ sellerCountry: null, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, feeNearCardBps: null });
    expect(paymentTermsFor("US").feePercentBps).toBe(DEFAULT_FEE_TERMS.percentBps);
    // A US-dollar payment for a host in Germany (plans/189): in her own name, Stripe's price there with its 2% for the exchange.
    expect(paymentTermsFor("DE")).toEqual({ sellerCountry: "DE", feePercentBps: 550, feeFixedCents: 27, feeForeignCardBps: 165, feeNearCardBps: 100 });
  });

  it("the terms of the six: Connect's 2% and Stripe's stated part, as the plan lists them", () => {
    expect(paymentTermsFor("AU")).toEqual({ sellerCountry: "AU", feePercentBps: 565, feeFixedCents: 20, feeForeignCardBps: 185, feeNearCardBps: null });
    expect(paymentTermsFor("SG")).toEqual({ sellerCountry: "SG", feePercentBps: 740, feeFixedCents: 39, feeForeignCardBps: 50, feeNearCardBps: null });
    expect(paymentTermsFor("NZ")).toEqual({ sellerCountry: "NZ", feePercentBps: 665, feeFixedCents: 16, feeForeignCardBps: 85, feeNearCardBps: null });
    expect(paymentTermsFor("JP")).toEqual({ sellerCountry: "JP", feePercentBps: 760, feeFixedCents: 0, feeForeignCardBps: 0, feeNearCardBps: null });
    expect(paymentTermsFor("HK")).toEqual({ sellerCountry: "HK", feePercentBps: 740, feeFixedCents: 30, feeForeignCardBps: 50, feeNearCardBps: null });
    expect(paymentTermsFor("GI")).toEqual({ sellerCountry: "GI", feePercentBps: 550, feeFixedCents: 26, feeForeignCardBps: 175, feeNearCardBps: 100 });
  });
});

describe("the fee for the card that paid", () => {
  const today = { ...paymentTermsFor("US"), cardCountry: null as string | null, currency: "usd" };
  const tom = { ...paymentTermsFor("AU"), cardCountry: null as string | null, currency: "usd" };
  const gib = { ...paymentTermsFor("GI"), cardCountry: null as string | null, currency: "usd" };
  const fee = (payment: typeof today, cents = 2000) => {
    const onCard = feeTermsOnCard(payment);
    return splitCharge(cents, onCard.terms, onCard.foreignCard).feeCents;
  };

  it("Connect's way: a card from outside the United States costs 1.5% more, as always", () => {
    expect(homeCardCountry(today)).toBe("US");
    expect(homeCardCountryName(today)).toBe("the United States");
    expect(fee({ ...today, cardCountry: "US" })).toBe(128);
    expect(fee({ ...today, cardCountry: null })).toBe(128);
    expect(fee({ ...today, cardCountry: "AU" })).toBe(158);
    expect(feeTermsOnCard({ ...today, cardCountry: "DE" })).toEqual({ terms: DEFAULT_FEE_TERMS, foreignCard: true, nearCard: false });
  });

  it("Tom in Australia, a $20 call: $1.33 with an Australian card and $1.70 with any other, as the plan's example", () => {
    expect(homeCardCountry(tom)).toBe("AU");
    expect(homeCardCountryName(tom)).toBe("Australia");
    expect(fee({ ...tom, cardCountry: "AU" })).toBe(133);
    expect(fee({ ...tom, cardCountry: "US" })).toBe(170);
    expect(fee({ ...tom, cardCountry: "GB" })).toBe(170);
    // Connect's part of the $1.70 is 40 cents; Stripe's stated part is $1.30.
    expect(feeParts({ paidCents: 2000, feeCents: 170, percentBps: tom.feePercentBps })).toEqual({ stripeCents: 130, connectCents: 40 });
  });

  it("Gibraltar has three rates: its own cards, a card from the European Economic Area, and any other", () => {
    expect(fee({ ...gib, cardCountry: "GI" })).toBe(136); // 5.5% and 26 cents
    expect(fee({ ...gib, cardCountry: "ES" })).toBe(156); // 6.5% and 26 cents
    expect(fee({ ...gib, cardCountry: "NO" })).toBe(156);
    expect(fee({ ...gib, cardCountry: "GB" })).toBe(171); // 7.25% and 26 cents
    expect(fee({ ...gib, cardCountry: "US" })).toBe(171);
  });

  it("a card from the European Economic Area is an ordinary card from abroad wherever no nearer rate is written", () => {
    expect(fee({ ...tom, cardCountry: "ES" })).toBe(170);
    expect(fee({ ...today, cardCountry: "ES" })).toBe(158);
  });

  it("Japan has one rate for every card", () => {
    const yuki = { ...paymentTermsFor("JP"), cardCountry: "US" as string | null, currency: "usd" };
    expect(fee(yuki)).toBe(152);
    expect(fee({ ...yuki, cardCountry: "JP" })).toBe(152);
  });
});

describe("the fee sentences for a host paid the host's way", () => {
  it("a host of today has no view of their own: the sentences are those of part 1", () => {
    expect(feeWordsViewFor("US")).toBeUndefined();
    expect(feeExampleWords(2000, { view: feeWordsViewFor("US") })).toBe(feeExampleWords(2000));
  });

  it("Tom in Australia reads his own rates, and the plan's figures for a $20 call", () => {
    expect(feeRuleWords(feeWordsViewFor("AU"))).toBe(
      `The fee is 5.65% plus 20 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 3.65% plus 20 cents. Stripe's fee includes its 2% for turning dollars into your own money. A card from outside Australia costs another 1.85%. In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.`,
    );
    expect(feeExampleWords(2000, { view: feeWordsViewFor("AU") })).toBe(
      `Of a 15-minute call at $20.00, paid with a card from Australia, you get $18.67 (93.4%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the payment company, Stripe, has a payment processing fee of $0.93 (3.65% plus 20 cents): 6.7% in total. With a card from outside Australia, Stripe's fee is $1.30 (another 1.85% of the payment), so 8.5% in total, and you get $18.30.`,
    );
  });

  it("a host in Japan reads one rate, with no fixed amount and no dearer card", () => {
    expect(feeRuleWords(feeWordsViewFor("JP"))).toBe(
      `The fee is 7.6% per paid call, whatever card the customer pays with: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 5.6%. Stripe's fee includes its 2% for turning dollars into your own money. In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.`,
    );
    expect(feeExampleWords(2000, { view: feeWordsViewFor("JP") })).toBe(
      `Of a 15-minute call at $20.00, paid with a card from Japan, you get $18.48 (92.4%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the payment company, Stripe, has a payment processing fee of $1.12 (5.6%): 7.6% in total.`,
    );
  });

  it("a host in Gibraltar reads all three rates", () => {
    expect(feeRuleWords(feeWordsViewFor("GI"))).toContain(
      `${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 3.5% plus 26 cents. Stripe's fee includes its 2% for turning dollars into your own money. A card from the European Economic Area costs another 1%, and a card from anywhere else outside Gibraltar another 1.75%.`,
    );
    expect(feeExampleWords(2000, { view: feeWordsViewFor("GI") })).toBe(
      `Of a 15-minute call at $20.00, paid with a card from Gibraltar, you get $18.64 (93.2%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the payment company, Stripe, has a payment processing fee of $0.96 (3.5% plus 26 cents): 6.8% in total. With a card from the European Economic Area, Stripe's fee is $1.16 (another 1% of the payment), so 7.8% in total, and you get $18.44. With a card from anywhere else, Stripe's fee is $1.31 (another 1.75% of the payment), so 8.6% in total, and you get $18.29.`,
    );
  });
});

describe("the fee Stripe is told to give Connect at a taking in the host's name", () => {
  const payment = (country: string, cardCountry: string | null) => ({ ...paymentTermsFor(country), cardCountry, currency: "usd" });
  it("is the whole fee by the payment's own terms: Stripe's part and Connect's together", () => {
    // Australia, a card from home: 3.65% + 2% of $13.33, plus 20 cents.
    expect(hostWayFeeCents(payment("AU", "AU"), 1333)).toBe(splitCharge(1333, { percentBps: 565, fixedCents: 20, foreignCardBps: 185 }, false).feeCents);
    expect(hostWayFeeCents(payment("AU", "AU"), 1333)).toBe(95);
    // The same call paid with a card from the United States: 1.85% more.
    expect(hostWayFeeCents(payment("AU", "US"), 1333)).toBe(120);
    // Japan has one rate for every card, and no fixed amount.
    expect(hostWayFeeCents(payment("JP", "JP"), 1333)).toBe(hostWayFeeCents(payment("JP", "US"), 1333));
    expect(hostWayFeeCents(payment("JP", "US"), 1333)).toBe(101);
  });
  it("in the host's own money, a card whose country is not known counts as a card from elsewhere (plans/182, part 6)", () => {
    const own = (cardCountry: string | null) => ({ ...paymentTermsFor("AU", "aud"), cardCountry, currency: "aud" });
    // A$40.00 with an Australian card: 1.65% + 2%, plus 30 Australian cents.
    expect(hostWayFeeCents(own("AU"), 4000)).toBe(176);
    // With any other card Stripe takes 3.5%: the fee is 5.5% plus 30 cents, of which 80 cents are Connect's.
    expect(hostWayFeeCents(own("US"), 4000)).toBe(250);
    // Not known: as a card from elsewhere, so that Connect is never left with 6 cents of its 80.
    expect(hostWayFeeCents(own(null), 4000)).toBe(250);
    expect(feeTermsOnCard(own(null))).toMatchObject({ foreignCard: true, nearCard: false });
    // A payment in US dollars for the same host is counted as it always was.
    expect(hostWayFeeCents(payment("AU", null), 1333)).toBe(hostWayFeeCents(payment("AU", "AU"), 1333));
    expect(hostWayFeeCents(payment("AU", null), 1333)).toBe(95);
    // And so is Connect's way, whatever is said of the money.
    expect(feeTermsOnCard({ ...paymentTermsFor("US"), cardCountry: null, currency: "aud" }).foreignCard).toBe(false);
  });
  it("counts a card whose country is not known as a card from home, and a European card in Gibraltar at its own rate", () => {
    expect(hostWayFeeCents(payment("AU", null), 1333)).toBe(hostWayFeeCents(payment("AU", "AU"), 1333));
    const home = hostWayFeeCents(payment("GI", "GI"), 10_000);
    const near = hostWayFeeCents(payment("GI", "DE"), 10_000);
    const far = hostWayFeeCents(payment("GI", "US"), 10_000);
    expect([home, near, far]).toEqual([576, 676, 751]);
  });

  it("the smallest amount Stripe pays to a bank: a whole pound in Gibraltar, a whole dollar in Singapore, one unit elsewhere", () => {
    expect(smallestPayoutOf("GI")).toBe(100);
    expect(smallestPayoutOf("SG")).toBe(100);
    // Every other country, from Stripe's list of 28 December 2026 (plans/189).
    expect([smallestPayoutOf("BE"), smallestPayoutOf("GB"), smallestPayoutOf("CH"), smallestPayoutOf("PL"), smallestPayoutOf("SE"), smallestPayoutOf("CZ"), smallestPayoutOf("CA")]).toEqual([100, 100, 500, 500, 2000, 3000, 1]);
    // The same by the money a bank is paid in, for every country whose hosts have a money of their own.
    for (const country of HOST_WAY_COUNTRIES) if (ownCurrencyOf(country)) expect(smallestPayoutIn(ownCurrencyOf(country)!), country).toBe(smallestPayoutOf(country));
    // Hungary is still paid Connect's way, in US dollars (plans/189, "What is not built").
    expect([payWayOf("HU"), ownCurrencyOf("HU")]).toEqual(["connect", null]);
    for (const country of ["AU", "NZ", "JP", "HK"]) expect(smallestPayoutOf(country)).toBe(1);
  });

  it("money has waited long enough in the host's own Stripe account after 75 days, well before Stripe's 90", () => {
    const paidAt = new Date("2026-12-04T10:00:00Z");
    const after = (days: number, ms = 0) => new Date(paidAt.getTime() + days * 24 * 3_600_000 + ms);
    expect(OWN_ACCOUNT_SEND_AFTER_DAYS).toBe(75);
    expect(waitedLongEnough(paidAt, after(75, -1))).toBe(false);
    expect(waitedLongEnough(paidAt, after(75))).toBe(true);
    expect(waitedLongEnough(null, after(400))).toBe(false);
  });
});

describe("a payment keeps the account it was made for (plan 83, part 3)", () => {
  const inSydney = { sellerCountry: "AU", sellerAccountId: "acct_sydney" };
  const connectWay = { sellerCountry: null, sellerAccountId: null };

  it("a payment in the host's name is paid where she is while her country and her account are the ones written on it", () => {
    expect(madeForHerPlaceNow(inSydney, { country: "AU", accountId: "acct_sydney" })).toBe(true);
    expect(madeForHerPlaceNow(inSydney, { country: "GB", accountId: "acct_london" })).toBe(false);
    expect(madeForHerPlaceNow(inSydney, { country: "AU", accountId: "acct_another" })).toBe(false);
    expect(madeForHerPlaceNow(inSydney, { country: "SG", accountId: "acct_singapore" })).toBe(false);
  });

  it("a payment made Connect's way is paid where she is while she is in the United States (the one country paid that way since plans/189)", () => {
    expect(madeForHerPlaceNow(connectWay, { country: "US", accountId: "acct_home" })).toBe(true);
    expect(madeForHerPlaceNow(connectWay, { country: "GB", accountId: "acct_london" })).toBe(false);
    expect(madeForHerPlaceNow(connectWay, { country: null, accountId: null })).toBe(true);
    expect(madeForHerPlaceNow(connectWay, { country: "AU", accountId: "acct_sydney" })).toBe(false);
  });

  it("the account of a payment in the host's name is the one written on it, wherever she is now", () => {
    expect(accountOf(inSydney, { country: "GB", accountId: "acct_london" })).toBe("acct_sydney");
    expect(accountOf(inSydney, { country: "AU", accountId: "acct_sydney" })).toBe("acct_sydney");
  });

  it("a payment from before the account was written down has the linked account, only while that is in the payment's country", () => {
    const old = { sellerCountry: "AU", sellerAccountId: null };
    expect(accountOf(old, { country: "AU", accountId: "acct_sydney" })).toBe("acct_sydney");
    expect(accountOf(old, { country: "GB", accountId: "acct_london" })).toBeNull();
    expect(accountOf(old, { country: "AU", accountId: null })).toBeNull();
    expect(madeForHerPlaceNow(old, { country: "AU", accountId: "acct_sydney" })).toBe(true);
  });

  it("a payment made Connect's way has no account of its own", () => {
    expect(accountOf(connectWay, { country: "GB", accountId: "acct_london" })).toBeNull();
  });
});

describe("which money a payment for a host can be in (plans/182, part 8)", () => {
  it("US dollars everywhere, and another money only where it is the country's own", () => {
    expect(canBePaidIn("US", "usd")).toBe(true);
    expect(canBePaidIn("GB", "usd")).toBe(true);
    expect(canBePaidIn("AU", "usd")).toBe(true);
    expect(canBePaidIn("AU", "aud")).toBe(true);
    // Tom's call was in Australian dollars and he has moved to London since: no payment in that money for him there.
    expect(canBePaidIn("GB", "aud")).toBe(false);
    expect(canBePaidIn("US", "aud")).toBe(false);
    expect(canBePaidIn(null, "aud")).toBe(false);
    expect(canBePaidIn(null, "usd")).toBe(true);
  });
});
