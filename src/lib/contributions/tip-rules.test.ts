import { describe, expect, it } from "vitest";
import { splitCharge } from "@/lib/payments/pricing";
import { CONTRIBUTION, ContributionError } from "./rules";
import { HOST_WAY_COUNTRIES, hostWayTipTerms } from "@/lib/payments/pay-way";
import { cardPaidCents, ENGLISH_TIP, feeFor, feeWords, MAX_TIP_CENTS, onCardWords, sureWords, mayTip, reachesHost, readTip, TIP, TIP_FEE_TERMS, TIP_WORDING_BY_CARD, TIP_WORDING_VERSION, tipChoices, tipReachesHost, tipShareKnown, tipSentences, tipWordingVersion, wholeMoney, whyNoTip, withCommas, type TipFacts } from "./tip-rules";
import { APP_NAME } from "@/lib/home/app-name";

describe("what reaches the host of a tip (plans/117: the payment fee comes out of the tip)", () => {
  it("is the plan's examples: the customer pays the tip, the host gets it less the fee", () => {
    expect([200, 500, 700, 1000].map((paid) => reachesHost(paid))).toEqual([164, 455, 650, 941]);
    expect(feeFor(500)).toBe(45);
    expect(feeFor(200)).toBe(36);
  });
  it("is, to the cent, the share the money is split into when it is taken, for every tip from $2.00 to $3,000.00", () => {
    for (let paid = TIP.minCents; paid <= 300_000; paid++) {
      const split = splitCharge(paid, TIP_FEE_TERMS, false);
      if (reachesHost(paid) !== split.hostShareCents || feeFor(paid) !== split.feeCents || reachesHost(paid) < 1 || reachesHost(paid) >= paid) throw new Error(`a tip of ${paid} cents: ${reachesHost(paid)} reaches the host`);
    }
  });
  it("takes nothing extra from the host for a card from outside the United States", () => {
    expect(splitCharge(500, TIP_FEE_TERMS, true).hostShareCents).toBe(455);
  });
  it("has $500.00 as its largest tip, far under the ceiling of every card payment", () => {
    expect(MAX_TIP_CENTS).toBe(50_000);
    expect(MAX_TIP_CENTS).toBeLessThan(CONTRIBUTION.maxCents);
    expect(reachesHost(MAX_TIP_CENTS)).toBe(48_520);
  });
  it("refuses what is not a whole number of cents", () => {
    for (const paid of [0, -5, 2.5]) expect(() => reachesHost(paid), String(paid)).toThrow();
  });
});

describe("the amounts the tip box offers (plans/118: 10%, 20%, 30% of the call's price)", () => {
  const cents = (callCents: number) => tipChoices(callCents).map((choice) => choice.cents);
  const percents = (callCents: number) => tipChoices(callCents).map((choice) => choice.percent);
  it("after a call of $120.00: $12.00, $24.00, $36.00, each with its percent", () => {
    expect(tipChoices(12_000)).toEqual([{ cents: 1200, percent: 10 }, { cents: 2400, percent: 20 }, { cents: 3600, percent: 30 }]);
  });
  it("from $50.00 on, percent; under it, the plain $5, $10, $20: the limit is the price itself, before rounding", () => {
    expect(tipChoices(5000)).toEqual([{ cents: 500, percent: 10 }, { cents: 1000, percent: 20 }, { cents: 1500, percent: 30 }]);
    for (const call of [4999, 4995, 2000, 100, 0]) {
      expect(cents(call), String(call)).toEqual([500, 1000, 2000]);
      expect(percents(call), String(call)).toEqual([null, null, null]);
    }
  });
  it("works a percent out to the cent, half a cent upward", () => {
    expect(cents(7350)).toEqual([735, 1470, 2205]);
    expect(cents(5005)).toEqual([501, 1001, 1502]);
    expect(cents(5004)).toEqual([500, 1001, 1501]);
  });
  it("always rises, never starts under $5.00 and never passes the largest tip, for every price up to $7,000.00", () => {
    for (let call = 0; call <= 700_000; call++) {
      const all = cents(call);
      const rises = all.every((amount, index) => index === 0 || all[index - 1] < amount);
      if (!(all.length >= 1 && all.length <= 3 && all[0] >= 500 && rises && all.at(-1)! <= MAX_TIP_CENTS)) throw new Error(`a call of ${call} cents offers ${all.join(", ")}`);
    }
  });
  it("leaves out a share that is more than the largest tip, so a very dear call offers fewer", () => {
    expect(tipChoices(166_667)).toEqual([{ cents: 16_667, percent: 10 }, { cents: 33_333, percent: 20 }, { cents: 50_000, percent: 30 }]);
    expect(tipChoices(170_000)).toEqual([{ cents: 17_000, percent: 10 }, { cents: 34_000, percent: 20 }]);
    expect(tipChoices(250_000)).toEqual([{ cents: 25_000, percent: 10 }, { cents: 50_000, percent: 20 }]);
    expect(tipChoices(500_000)).toEqual([{ cents: 50_000, percent: 10 }]);
  });
  it("offers the largest tip alone after a call so dear that even 10% is too much", () => {
    expect(tipChoices(500_010)).toEqual([{ cents: 50_000, percent: null }]);
    expect(tipChoices(6_000_000)).toEqual([{ cents: 50_000, percent: null }]);
  });
  it("takes what is not a whole number of cents as a call that cost nothing", () => {
    for (const call of [Number.NaN, -1, 12.5]) expect(cents(call), String(call)).toEqual([...TIP.suggestedCents]);
  });
});

describe("what the card paid for a call, for the tip box (plans/118, decision 3)", () => {
  const card = (status: string, chargedCents: number | null, waiting: number | null | undefined = undefined) => ({ payment: { kind: "card", status, chargedCents }, waiting: waiting === undefined ? null : { cents: waiting } });
  it("is what was taken, the call and its added time together", () => {
    expect(cardPaidCents([card("charged", 4000), card("charged", 2000)])).toBe(6000);
  });
  it("is, while a payment is only held, what the record says will be taken, not the hold", () => {
    expect(cardPaidCents([card("held", null, 4000)])).toBe(4000);
    expect(cardPaidCents([card("held", null, null)])).toBe(0);
    // Right after a call, before its record is final: what the charge will most likely come to (plans/126).
    expect(cardPaidCents([{ ...card("held", null, null), likelyCents: 8000 }])).toBe(8000);
    // A sum by the final record goes before it, and a charge that was taken before both.
    expect(cardPaidCents([{ ...card("held", null, 4000), likelyCents: 8000 }])).toBe(4000);
    expect(cardPaidCents([{ ...card("charged", 6000), likelyCents: 8000 }])).toBe(6000);
    expect(cardPaidCents([{ payment: { kind: "member_call", status: "held", chargedCents: null }, waiting: { cents: null }, likelyCents: 8000 }])).toBe(0);
  });
  it("counts nothing for time out of a member's month, for a payment not held yet and for one closed without a charge", () => {
    expect(cardPaidCents([{ payment: { kind: "member_call", status: "charged", chargedCents: 3000 }, waiting: null }, card("awaiting_payment", null), card("closed_uncharged", null)])).toBe(0);
    expect(cardPaidCents([])).toBe(0);
  });
});

describe("the box before the card step of a large tip (plans/118, decision 8: from $100.00)", () => {
  it("asks from $100.00, in one sentence with the host's name and the amount", () => {
    expect(sureWords(10_000, "Hana Host")).toBe("You are sending Hana Host a thank-you of $100.00.");
    expect(sureWords(50_000, "Hana Host")).toBe("You are sending Hana Host a thank-you of $500.00.");
  });
  it("does not ask for a smaller tip", () => {
    for (const tip of [200, 2400, 9999]) expect(sureWords(tip, "Hana Host"), String(tip)).toBeNull();
  });
});

// plans/188: a krona or a forint is worth far less than a dollar, so the same numbers would be a tip of 20 cents.
describe("a tip in a money whose unit is worth far less than a dollar (plans/188)", () => {
  it("offers 50, 100 and 200 kronor after a short call, and 2,000, 4,000 and 8,000 forints", () => {
    expect(tipChoices(0, "sek").map((choice) => choice.cents)).toEqual([5000, 10_000, 20_000]);
    expect(tipChoices(0, "huf").map((choice) => choice.cents)).toEqual([200_000, 400_000, 800_000]);
    // In euros and pounds the numbers are the dollar ones.
    expect(tipChoices(0, "eur")).toEqual(tipChoices(0));
    expect(tipChoices(0, "gbp")).toEqual(tipChoices(0, "usd"));
  });
  it("offers percentages from a call of 500 kronor, as from $50, and never more than 5,000 kronor", () => {
    expect(tipChoices(49_999, "sek").every((choice) => choice.percent === null)).toBe(true);
    expect(tipChoices(50_000, "sek")).toEqual([{ cents: 5000, percent: 10 }, { cents: 10_000, percent: 20 }, { cents: 15_000, percent: 30 }]);
    expect(tipChoices(60_000_000, "sek")).toEqual([{ cents: 500_000, percent: null }]);
  });
  it("reads a typed tip between 20 and 5,000 kronor, and asks once more from 1,000 kronor", () => {
    expect(readTip("20", "sek")).toBe(2000);
    expect(readTip("5000", "sek")).toBe(500_000);
    expect(() => readTip("19", "sek")).toThrow(/smallest amount is SEK 20/);
    expect(() => readTip("5001", "sek")).toThrow(/largest amount is SEK 5,000/);
    expect(sureWords(99_999, "Hana Host", undefined, "sek")).toBeNull();
    expect(sureWords(100_000, "Hana Host", undefined, "sek")).toBe("You are sending Hana Host a thank-you of SEK 1,000.00.");
    // 100 euros is asked about, as $100 is.
    expect(sureWords(10_000, "Hana Host", undefined, "eur")).toBe("You are sending Hana Host a thank-you of €100.00.");
  });
});

describe("reading a typed tip", () => {
  it("takes dollars, with or without cents", () => {
    expect(readTip("2")).toBe(200);
    expect(readTip(" 7.5 ")).toBe(750);
    expect(readTip("$100.00")).toBe(10_000);
    expect(readTip("500")).toBe(MAX_TIP_CENTS);
    expect(readTip("500.00")).toBe(MAX_TIP_CENTS);
  });
  it("refuses less than $2 and more than the largest, in words for the person", () => {
    expect(() => readTip("1.99")).toThrow(/smallest amount is \$2/);
    expect(() => readTip("0")).toThrow(ContributionError);
    expect(() => readTip("500.01")).toThrow(/^The largest amount is \$500\.$/);
    expect(() => readTip("5000")).toThrow(/largest amount is \$500\./);
    expect(() => readTip("1,000.00")).toThrow(/largest amount is \$500\./);
    expect(() => readTip("99999999999")).toThrow(/largest amount/);
  });
  it("refuses what is not an amount", () => {
    for (const typed of ["", "ten", "5.555", "-5", "5,00", "5 dollars", "1e3", "5.", ".50", "$"]) expect(() => readTip(typed), typed).toThrow(ContributionError);
  });
});

describe("who may give a tip", () => {
  const good: TipFacts = { role: "customer", rating: "open", reported: false, blocked: false, refundAsked: false, stars: null, tipThere: false, hostCanReceive: true, customerActive: true, tipsOn: true, stripeReady: true, projectBoxShown: false };
  it("the customer of a call that took place, with no rating yet", () => {
    expect(mayTip(good)).toBe(true);
  });
  it("also after 4 or 5 stars, and not after 1, 2 or 3", () => {
    expect(mayTip({ ...good, stars: 5 })).toBe(true);
    expect(mayTip({ ...good, stars: 4 })).toBe(true);
    for (const stars of [1, 2, 3]) expect(whyNoTip({ ...good, stars }), String(stars)).toBe("stars");
  });
  it("never the host, the founder looking on, or someone who was not on the call", () => {
    for (const role of ["host", "admin", null] as const) expect(whyNoTip({ ...good, role }), String(role)).toBe("not_the_customer");
  });
  it("only for a call that can be rated: not before its record is final, not after its 7 days, never a call that did not take place", () => {
    for (const rating of ["not_yet", "too_late", "never"] as const) expect(whyNoTip({ ...good, rating }), rating).toBe("call");
  });
  it("not after a report, a block or a refund request", () => {
    expect(whyNoTip({ ...good, reported: true })).toBe("trouble");
    expect(whyNoTip({ ...good, blocked: true })).toBe("trouble");
    expect(whyNoTip({ ...good, refundAsked: true })).toBe("trouble");
  });
  it("not while there is a tip for the call", () => {
    expect(whyNoTip({ ...good, tipThere: true })).toBe("tip_there");
  });
  it("not while tips are off, Stripe is not set up, the host cannot receive one, or the customer is paused", () => {
    expect(whyNoTip({ ...good, tipsOn: false })).toBe("off");
    expect(whyNoTip({ ...good, stripeReady: false })).toBe("off");
    expect(whyNoTip({ ...good, hostCanReceive: false })).toBe("host");
    expect(whyNoTip({ ...good, customerActive: false })).toBe("paused");
  });
  it("not when the box about the host's project is shown", () => {
    expect(whyNoTip({ ...good, projectBoxShown: true })).toBe("project");
  });
});

describe("the sentences before paying", () => {
  it("say what is paid, the fee that comes out of it, and what the host receives", () => {
    const [first, second] = tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" });
    expect(first).toBe("You pay $5.00, once: a tip for your call with Hana on 3 November.");
    expect(second).toBe(`A payment fee of 45 cents comes out of it, and Hana receives $4.55. ${APP_NAME} keeps nothing of your tip.`);
  });
  it("write a fee of a dollar or more as dollars", () => {
    expect(tipSentences({ tipCents: 5000, hostName: "Hana", callOn: "3 November" })[1]).toContain("A payment fee of $1.75 comes out of it, and Hana receives $48.25.");
  });
  it("say nothing of a fee on top, or of the whole tip", () => {
    const all = tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" }).join(" ");
    expect(all).not.toMatch(/on top|whole tip|whole \$/);
  });
});

describe("a tip for a host in one of the six countries (plans/78, part 4)", () => {
  const terms = (country: string) => hostWayTipTerms(country)!;
  it("leaves what the card payment in the host's country leaves: of $5 for a host in Australia, $4.52", () => {
    expect(hostWayTipTerms("US")).toBeNull();
    // (Germany is paid in the host's own name since plans/188: Stripe's price there, with the exchange, and nothing of Connect's.)
    expect(hostWayTipTerms("DE")).toEqual({ percentBps: 515, fixedCents: 27, foreignCardBps: 0 });
    expect([200, 500, 1000].map((paid) => reachesHost(paid, terms("AU")))).toEqual([169, 452, 925]);
    expect([200, 500, 1000].map((paid) => reachesHost(paid, terms("JP")))).toEqual([189, 472, 944]);
    expect([200, 500, 1000].map((paid) => reachesHost(paid, terms("SG")))).toEqual([149, 431, 902]);
    expect(feeFor(500, terms("AU"))).toBe(48);
  });
  it("is the share the money is split into, in every one of the six countries, and never nothing", () => {
    for (const country of HOST_WAY_COUNTRIES) {
      for (let paid = TIP.minCents; paid <= 30_000; paid++) {
        const reaches = reachesHost(paid, terms(country));
        if (reaches !== splitCharge(paid, terms(country), false).hostShareCents || reaches < 1 || reaches >= paid) throw new Error(`${country}, a tip of ${paid} cents: ${reaches} reaches the host`);
      }
    }
  });
  it("reads a typed tip the same for every country, and does not say that nothing is kept: with a card from her own country a few cents are (plans/78)", () => {
    expect(readTip("5")).toBe(500);
    const sentences = tipSentences({ tipCents: 500, hostName: "Tom", callOn: "3 November", terms: terms("AU") });
    expect(sentences[0]).toBe("You pay $5.00, once: a tip for your call with Tom on 3 November.");
    expect(sentences[1]).toBe("A payment fee of 48 cents comes out of it, and Tom receives $4.52. The payment fee is Stripe's price in the host's country for a card from another country.");
    expect(feeWords(terms("AU"))).not.toContain("keeps nothing");
    expect(feeWords(TIP_FEE_TERMS)).toBe(`${APP_NAME} keeps nothing of your tip.`);
    expect(feeWords(undefined)).toBe(feeWords(TIP_FEE_TERMS));
  });
});

describe("a tip in the money of its call (plans/182, part 8)", () => {
  it("writes an amount with its money, and a limit in whole units", () => {
    expect([withCommas(125_000), withCommas(125_000, "usd"), withCommas(125_000, "aud")]).toEqual(["$1,250.00", "$1,250.00", "A$1,250.00"]);
    expect([wholeMoney(TIP.minCents), wholeMoney(MAX_TIP_CENTS), wholeMoney(100_000)]).toEqual(["$2", "$500", "$1,000"]);
    expect([wholeMoney(TIP.minCents, "aud"), wholeMoney(MAX_TIP_CENTS, "aud"), wholeMoney(100_000, "aud")]).toEqual(["A$2", "A$500", "A$1,000"]);
    // Only whole units lose their cents.
    expect(wholeMoney(250, "aud")).toBe("A$2.50");
  });
  it("reads a typed tip by the same numbers in every money: from 2 to 500", () => {
    expect([readTip("2", "aud"), readTip(" 7.5 ", "aud"), readTip("500.00", "aud")]).toEqual([200, 750, MAX_TIP_CENTS]);
    expect(() => readTip("1", "aud")).toThrow(/^The smallest amount is A\$2\.$/);
    expect(() => readTip("1.99", "aud")).toThrow(/A\$2/);
    expect(() => readTip("500.01", "aud")).toThrow(/^The largest amount is A\$500\.$/);
    expect(() => readTip("99999999999", "aud")).toThrow(/^The largest amount is A\$500\.$/);
    // In US dollars, named or not, as it always was.
    expect(() => readTip("1", "usd")).toThrow(/^The smallest amount is \$2\.$/);
    expect(() => readTip("1")).toThrow(/^The smallest amount is \$2\.$/);
  });
  it("asks once more before a large one, with the amount in its money", () => {
    expect(sureWords(10_000, "Tom", ENGLISH_TIP, "aud")).toBe("You are sending Tom a thank-you of A$100.00.");
    expect(sureWords(10_000, "Tom", ENGLISH_TIP, "usd")).toBe(sureWords(10_000, "Tom"));
    expect(sureWords(9999, "Tom", ENGLISH_TIP, "aud")).toBeNull();
  });
  it("says the sentences before paying in that money", () => {
    const [first, second] = tipSentences({ tipCents: 500, hostName: "Tom", callOn: "3 November", currency: "aud" });
    expect(first).toBe("You pay A$5.00, once: a tip for your call with Tom on 3 November.");
    expect(second).toBe(`A payment fee of 45 cents comes out of it, and Tom receives A$4.55. ${APP_NAME} keeps nothing of your tip.`);
    expect(tipSentences({ tipCents: 500, hostName: "Tom", callOn: "3 November", currency: "usd" })).toEqual(tipSentences({ tipCents: 500, hostName: "Tom", callOn: "3 November" }));
  });
});

describe("a tip whose payment processing fee follows the card (plans/182, decision 12)", () => {
  it("is agreed to in a wording of its own", () => {
    expect([tipWordingVersion(false), tipWordingVersion(true)]).toEqual([TIP_WORDING_VERSION, TIP_WORDING_BY_CARD]);
    expect([TIP_WORDING_VERSION, TIP_WORDING_BY_CARD]).toEqual(["2026-12-11", "2026-12-27"]);
  });
  it("says before the card step that the card step shows the fee, and no amount for the host", () => {
    const usual = tipSentences({ tipCents: 1000, hostName: "Maya", callOn: "3 November" });
    const byCard = tipSentences({ tipCents: 1000, hostName: "Maya", callOn: "3 November", byCard: true });
    expect(byCard).toHaveLength(usual.length);
    expect(byCard[1]).toBe(`The payment processing fee of your card comes out of it. The card step shows the fee and what Maya receives before you confirm. ${APP_NAME} takes no fee.`);
    // Every other sentence is the usual one.
    expect(byCard.filter((_, place) => place !== 1)).toEqual(usual.filter((_, place) => place !== 1));
    // What she receives with a card from her own country ($9.41) and the fee (59 cents) are not said: only what is paid.
    const all = byCard.join(" ");
    expect(all).not.toMatch(/9\.41|59 cents|\$0\.59|keeps nothing/);
    expect(all.match(/\$\d[\d,.]*\d/g)).toEqual(["$10.00"]);
    // The same for a host in one of the six countries, and in her own money.
    const own = tipSentences({ tipCents: 1000, hostName: "Tom", callOn: "3 November", terms: hostWayTipTerms("AU")!, byCard: true, currency: "aud" });
    expect(own[0]).toBe("You pay A$10.00, once: a tip for your call with Tom on 3 November.");
    expect(own[1]).toBe(`The payment processing fee of your card comes out of it. The card step shows the fee and what Tom receives before you confirm. ${APP_NAME} takes no fee.`);
    expect(own.join(" ")).not.toMatch(/Stripe's price|receives A?\$/);
  });
  it("says at the card step what the host receives of it, and that the whole difference is the card's fee (the plan's four examples)", () => {
    expect(onCardWords({ paidCents: 1000, feeCents: 59, currency: "usd", hostName: "Maya" })).toBe(`Maya receives $9.41. ${APP_NAME} takes no fee: the $0.59 is the payment processing fee.`);
    expect(onCardWords({ paidCents: 1000, feeCents: 74, currency: "usd", hostName: "Maya" })).toBe(`Maya receives $9.26. ${APP_NAME} takes no fee: the $0.74 is the payment processing fee.`);
    expect(onCardWords({ paidCents: 1000, feeCents: 47, currency: "aud", hostName: "Tom" })).toBe(`Tom receives A$9.53. ${APP_NAME} takes no fee: the A$0.47 is the payment processing fee.`);
    expect(onCardWords({ paidCents: 1000, feeCents: 65, currency: "aud", hostName: "Tom" })).toBe(`Tom receives A$9.35. ${APP_NAME} takes no fee: the A$0.65 is the payment processing fee.`);
    // With an American card for a host in the United States, it is what the usual terms leave, to the cent.
    expect(1000 - 59).toBe(reachesHost(1000));
    // What she receives and the fee are always the whole tip together.
    for (const [paidCents, feeCents] of [[200, 36], [50_000, 1480], [1234, 66]]) {
      const [reaches, fee] = onCardWords({ paidCents, feeCents, currency: "usd", hostName: "Maya" }).match(/\$[\d,]+\.\d\d/g)!.map((amount) => Math.round(Number(amount.replace(/[$,]/g, "")) * 100));
      expect(reaches + fee).toBe(paidCents);
    }
  });
});

describe("when a page may say what reaches the host (plans/182, decision 12)", () => {
  const at = new Date("2026-12-27T10:00:00Z");

  it("a tip with one rate: always, as it was written when the tip started", () => {
    expect(tipShareKnown({ holdExpiresAt: null }, false)).toBe(true);
    expect(tipShareKnown({ holdExpiresAt: at }, false)).toBe(true);
  });

  it("a tip whose fee follows the card: only once a hold was accepted, which is when the card's fee is written", () => {
    expect(tipShareKnown({ holdExpiresAt: null }, true)).toBe(false);
    expect(tipShareKnown({ holdExpiresAt: at }, true)).toBe(true);
  });
});

describe("what reaches the host is read from the payment alone (plans/182, decision 12)", () => {
  const at = new Date("2026-12-27T10:00:00Z");
  // A$10.00 for Tom in Sydney: Stripe's 1.65% and 30 cents with a card from Australia, 1.85% more with one from elsewhere.
  const byCard = { sellerCountry: "AU", feePercentBps: 165, feeFixedCents: 30, feeForeignCardBps: 185, feeNearCardBps: null, currency: "aud", amountCents: 1000 };

  it("a tip whose fee follows the card: nothing before a hold was accepted, then the card's own fee, whatever the tip's own line still says", () => {
    // The tip's own line holds the amount from before the card was known: A$9.53, as for a card from Australia.
    const tip = { tipCents: 953, amountCents: 1000 };
    expect(tipReachesHost(tip, { ...byCard, cardCountry: null, holdExpiresAt: null })).toBeNull();
    // A hold that was refused wrote the card's country and no end of a hold: still nothing.
    expect(tipReachesHost(tip, { ...byCard, cardCountry: "US", holdExpiresAt: null })).toBeNull();
    // A hold accepted with a card from the United States: A$9.35, also while the tip's own line was read before it.
    expect(tipReachesHost(tip, { ...byCard, cardCountry: "US", holdExpiresAt: at })).toBe(935);
    expect(tipReachesHost(tip, { ...byCard, cardCountry: "AU", holdExpiresAt: at })).toBe(953);
  });

  it("a tip with one rate: what was written when it started", () => {
    const oneRate = { sellerCountry: null, feePercentBps: 290, feeFixedCents: 30, feeForeignCardBps: 0, feeNearCardBps: null, currency: "usd", amountCents: 1000, cardCountry: null };
    expect(tipReachesHost({ tipCents: 941, amountCents: 1000 }, { ...oneRate, holdExpiresAt: null })).toBe(941);
    expect(tipReachesHost({ tipCents: null, amountCents: 1000 }, { ...oneRate, holdExpiresAt: at })).toBe(1000);
  });
});
