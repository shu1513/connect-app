import { describe, expect, it } from "vitest";
import { splitCharge } from "@/lib/payments/pricing";
import { CONTRIBUTION, ContributionError } from "./rules";
import { HOST_WAY_COUNTRIES, hostWayTipTerms } from "@/lib/payments/pay-way";
import { feeFor, feeWords, MAX_TIP_CENTS, mayTip, reachesHost, readTip, TIP, TIP_FEE_TERMS, tipSentences, whyNoTip, type TipFacts } from "./tip-rules";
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
  it("has the ceiling of every card payment as its largest tip", () => {
    expect(MAX_TIP_CENTS).toBe(CONTRIBUTION.maxCents);
    expect(reachesHost(MAX_TIP_CENTS)).toBe(9_709_970);
  });
  it("refuses what is not a whole number of cents", () => {
    for (const paid of [0, -5, 2.5]) expect(() => reachesHost(paid), String(paid)).toThrow();
  });
});

describe("reading a typed tip", () => {
  it("takes dollars, with or without cents", () => {
    expect(readTip("2")).toBe(200);
    expect(readTip(" 7.5 ")).toBe(750);
    expect(readTip("$1,000.00")).toBe(100_000);
    expect(readTip("100,000.00")).toBe(MAX_TIP_CENTS);
  });
  it("refuses less than $2 and more than the largest, in words for the person", () => {
    expect(() => readTip("1.99")).toThrow(/smallest tip is \$2/);
    expect(() => readTip("0")).toThrow(ContributionError);
    expect(() => readTip("100000.01")).toThrow(/largest tip is \$100,000\.00/);
    expect(() => readTip("99999999999")).toThrow(/largest tip/);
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
    expect(hostWayTipTerms("DE")).toBeNull();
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
