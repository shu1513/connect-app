import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { percentIn } from "@/lib/home/percent";
import { sentencesOf, translated } from "@/lib/home/translated";
import { ownCurrencySaid, ownCurrencyWords, signUpCountryNotes, signUpCountryNotesSaid } from "@/lib/profiles/currency-words";
import { hostCountries } from "@/lib/profiles/countries";
import { AREAS } from "@/words/areas";
import { earningsRuleLines } from "./earnings-words";
import { feeExampleSaid, feeExampleWords, feeRuleLinesSaid, feeRuleWords, feeShortSaid, feeShortWords } from "./fee-parts";
import { FEE_TERMS, type FeeSentences } from "./fee-terms";
import { feeLineAt } from "@/lib/home/fee-line";
import { feeWordsViewFor, signUpFeeLines, signUpFeeLinesSaid } from "./pay-way";

/**
 * The fee wording a host reads (plans/171, part 3, piece 3h): whole sentences in the area "fee-terms", which read
 * in English to the letter as the Hosting page and the phone apps said them before (./fee-parts.test.ts,
 * ./pay-way.test.ts and src/lib/profiles/currency-words.test.ts pin the texts themselves).
 */
describe("the fee in words, one whole sentence a line", () => {
  it("in English as before, for a host in one of the 33 countries", () => {
    expect(feeRuleLinesSaid(FEE_TERMS)).toEqual([
      `The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents.`,
      "A card from outside the United States costs another 1.5%.",
      "In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.",
    ]);
    expect(feeShortSaid(FEE_TERMS, 2500)).toBe("At $25.00 per 15 minutes you get $23.47 with a card from the United States.");
    expect(feeExampleSaid(FEE_TERMS, 2000)).toBe(
      `Of a 15-minute call at $20.00 you get $18.72 (93.6%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the payment company, Stripe, has a payment processing fee of $0.88 (2.9% plus 30 cents): 6.4% in total. With a card from outside the United States, Stripe's fee is $1.18 (another 1.5% of the payment), so 7.9% in total, and you get $18.42.`,
    );
  });

  it("in English as before, for the six countries: every reading is a sentence of its own", () => {
    expect(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("AU"))).toEqual([
      `The fee is 5.65% plus 20 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 3.65% plus 20 cents.`,
      "Stripe's fee includes its 2% for turning dollars into your own money.",
      "A card from outside Australia costs another 1.85%.",
      "In addition, a 25¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.",
    ]);
    // Japan: no fixed amount, and every card costs the same.
    expect(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("JP"))[0]).toBe(
      `The fee is 7.6% per paid call, whatever card the customer pays with: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 5.6%.`,
    );
    // Gibraltar: two kinds of card cost more.
    expect(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("GI"))[2]).toBe("A card from the European Economic Area costs another 1%, and a card from anywhere else outside Gibraltar another 1.75%.");
    expect(feeExampleSaid(FEE_TERMS, 2000, { view: feeWordsViewFor("AU") })).toBe(
      `Of a 15-minute call at $20.00, paid with a card from Australia, you get $18.67 (93.4%). ${APP_NAME}'s fee for hosting is $0.40 (2%), and the payment company, Stripe, has a payment processing fee of $0.93 (3.65% plus 20 cents): 6.7% in total. With a card from outside Australia, Stripe's fee is $1.30 (another 1.85% of the payment), so 8.5% in total, and you get $18.30.`,
    );
    const gibraltar = feeExampleSaid(FEE_TERMS, 2000, { example: true, view: feeWordsViewFor("GI") });
    expect(gibraltar.startsWith("For example, of a 15-minute call at $20.00, paid with a card from Gibraltar, you get ")).toBe(true);
    expect(gibraltar).toContain("With a card from the European Economic Area, Stripe's fee is ");
    expect(gibraltar).toContain("With a card from anywhere else, Stripe's fee is ");
  });

  it("the old names give the same English, for every country: the tests, the check scripts and the rules above her earnings read them", () => {
    for (const { code } of hostCountries(true)) {
      const view = feeWordsViewFor(code);
      const lines = feeRuleLinesSaid(FEE_TERMS, view);
      expect(feeRuleWords(view), code).toBe(lines.join(" "));
      // The Hosting page shows the earnings piece's lines up to these, and then these in the reader's language: they must be that list's end.
      expect(earningsRuleLines(view).slice(-lines.length), code).toEqual(lines);
      for (const price of [100, 2000, 2500, 250_000]) {
        expect(feeShortWords(price, view), code).toBe(feeShortSaid(FEE_TERMS, price, view));
        expect(feeExampleWords(price, { view }), code).toBe(feeExampleSaid(FEE_TERMS, price, { view }));
        expect(feeExampleWords(price, { example: true, view }), code).toBe(feeExampleSaid(FEE_TERMS, price, { example: true, view }));
      }
      expect(ownCurrencyWords(code), code).toBe(ownCurrencySaid(FEE_TERMS, code));
    }
    expect(signUpFeeLines()).toEqual(signUpFeeLinesSaid(FEE_TERMS));
    expect(signUpCountryNotes(true)).toEqual(signUpCountryNotesSaid(FEE_TERMS, true));
    expect(signUpCountryNotes(false)).toEqual(signUpCountryNotesSaid(FEE_TERMS, false));
  });

  it("what a host paid in her own name reads under her price: ONE line for the price she typed, both cuts with their amounts, no kind of card named", () => {
    // (The founder, 29 December 2026: "If a call costs 20 … Creator blvd's fee for hosting is 2% {add actual money amount here} …", and 'should it be "plus €0.25 per call"?')
    const lines = signUpFeeLinesSaid(FEE_TERMS);
    expect(lines.JP).toEqual({ text: `If a 15-minute call costs {price}, you get {share}: ${APP_NAME}'s fee for hosting is 2% ({hostingFee}) and Stripe's payment processing fee is 5.6% ({stripeFee}).`, percentBps: 760, fixedCents: 0, hostingBps: 200, currency: "usd" });
    expect(feeLineAt(lines.JP, 2000)).toBe(`If a 15-minute call costs $20.00, you get $18.48: ${APP_NAME}'s fee for hosting is 2% ($0.40) and Stripe's payment processing fee is 5.6% ($1.12).`);
    expect(feeLineAt(lines.AU, 2000)).toBe(`If a 15-minute call costs $20.00, you get $18.67: ${APP_NAME}'s fee for hosting is 2% ($0.40) and Stripe's payment processing fee is 3.65% plus 20 cents per call ($0.93). A card from another country can cost up to 1.85% more.`);
    // Her own number, not an example: at $55.50 the amounts are those of $55.50.
    expect(feeLineAt(lines.JP, 5550)).toBe(`If a 15-minute call costs $55.50, you get $51.28: ${APP_NAME}'s fee for hosting is 2% ($1.11) and Stripe's payment processing fee is 5.6% ($3.11).`);
    for (const line of Object.values(lines)) expect(line.text).not.toMatch(/European Economic Area|fee is different|CONNECT\*|For example/);
    // (A host in Germany with a US-dollar price: paid in her own name since plans/189, so changed when a call is paid.)
    expect(ownCurrencySaid(FEE_TERMS, "DE")).toBe("You'll be paid in your own currency, the euro. Stripe converts it at the rate on the day a call is paid.");
    expect(ownCurrencySaid(FEE_TERMS, "JP")).toBe("You'll be paid in your own currency, the Japanese yen. Stripe converts it at the rate on the day a call is paid.");
    expect(ownCurrencySaid(FEE_TERMS, "US")).toBeNull();
    // A country whose money has no name here (none today) is told without one.
    expect(ownCurrencySaid(FEE_TERMS, "BR")).toBe("You'll be paid in your own currency. Stripe converts it at the rate on the day you collect.");
  });
});

/** A made-up translation: other words, the blanks in another order, the sign "%" where that language puts it. */
const MADE_UP = {
  ...FEE_TERMS,
  rule: {
    ...FEE_TERMS.rule,
    fixed: "Stripe: {stripe} % + {cents, plural, one {# Cent} other {# Cent}}. {app}: {hosting} %. Zusammen {percent} % + {cents, plural, one {# Cent} other {# Cent}} je bezahltem Anruf.",
    cardOutside: "Plus {more} % für eine Karte von außerhalb von {home}.",
    collection: "Stripe nimmt {cents, plural, one {# Cent} other {# Cent}} je Auszahlung.",
  },
  example: {
    ...FEE_TERMS.example,
    of: "Du bekommst {share} ({percent} %) von einem Anruf von 15 Minuten zu {price}.",
    partsFixed: "Insgesamt {total} %: {hostingFee} ({hosting} %) für {app}, {stripeFee} ({stripe} % + {cents, plural, one {# Cent} other {# Cent}}) für Stripe.",
    cardOutside: "Du bekommst {share} mit einer Karte von außerhalb von {home}: Stripe nimmt {stripeFee} ({more} % mehr), zusammen {total} %.",
  },
  shortHomeCard: "Mit einer Karte aus {home} bekommst du {share} von {price} je 15 Minuten.",
  country: { ...FEE_TERMS.country, linePlain: "Von {price} bekommst du {share}: {hosting} % ({hostingFee}) für {app}, {stripe} % ({stripeFee}) für Stripe.", otherCards: "Bis zu {more} % mehr für eine Karte aus einem anderen Land." },
  currency: { ...FEE_TERMS.currency, collect: "Ausgezahlt wird in deiner Währung: {currency}.", callPaid: "Ausgezahlt wird in deiner Währung ({currency}), zum Kurs des Tages der Zahlung." },
} as unknown as FeeSentences;

describe("the fee in a reader's language", () => {
  it("a translated sentence: its own word order, the number and the country as that language writes them", () => {
    expect(feeRuleLinesSaid(MADE_UP, undefined, "de")).toEqual([
      `Stripe: 2,9 % + 30 Cent. ${APP_NAME}: 2 %. Zusammen 4,9 % + 30 Cent je bezahltem Anruf.`,
      "Plus 1,5 % für eine Karte von außerhalb von Vereinigte Staaten.",
      "Stripe nimmt 25 Cent je Auszahlung.",
    ]);
    expect(feeShortSaid(MADE_UP, 2500, undefined, "de")).toBe("Mit einer Karte aus Vereinigte Staaten bekommst du $23.47 von $25.00 je 15 Minuten.");
    expect(feeExampleSaid(MADE_UP, 2000, {}, "de")).toBe(
      `Du bekommst $18.72 (93,6 %) von einem Anruf von 15 Minuten zu $20.00. Insgesamt 6,4 %: $0.40 (2 %) für ${APP_NAME}, $0.88 (2,9 % + 30 Cent) für Stripe. Du bekommst $18.42 mit einer Karte von außerhalb von Vereinigte Staaten: Stripe nimmt $1.18 (1,5 % mehr), zusammen 7,9 %.`,
    );
    expect(feeRuleLinesSaid(MADE_UP, feeWordsViewFor("AU"), "de")[2]).toBe("Plus 1,85 % für eine Karte von außerhalb von Australien.");
    // A translated sentence writes its numbers as its language does; one that still waits (New Zealand's has cents) stays English through and through.
    expect(feeLineAt(signUpFeeLinesSaid(MADE_UP, "de").JP, 2000)).toBe(`Von $20.00 bekommst du $18.48: 2 % ($0.40) für ${APP_NAME}, 5,6 % ($1.12) für Stripe.`);
    expect(feeLineAt(signUpFeeLinesSaid(MADE_UP, "de").NZ, 2000)).toMatch(/^If a 15-minute call costs \$20\.00, you get \$\d+\.\d\d: .* plus \d+ cents per call \(\$\d+\.\d\d\)\. Bis zu \d+(,\d+)? % mehr für eine Karte aus einem anderen Land\.$/);
    // The name of a money comes from the server's own knowledge of them: nobody translates it.
    const money = (code: string) => new Intl.DisplayNames("de", { type: "currency" }).of(code);
    expect(ownCurrencySaid(MADE_UP, "DE", "de")).toBe(`Ausgezahlt wird in deiner Währung (${money("EUR")}), zum Kurs des Tages der Zahlung.`);
    expect(ownCurrencySaid(MADE_UP, "JP", "de")).toBe(`Ausgezahlt wird in deiner Währung (${money("JPY")}), zum Kurs des Tages der Zahlung.`);
    expect(money("JPY")).toMatch(/Yen/);
    expect(money("JPY")).not.toBe("the Japanese yen");
    // Under the country stands the currency sentence alone: her fee is the line under her price.
    expect(signUpCountryNotesSaid(MADE_UP, true, "de").NZ).toBe(`Ausgezahlt wird in deiner Währung (${money("NZD")}), zum Kurs des Tages der Zahlung.`);
  });

  it("a sentence that still waits for its translation stays English through and through: number, country and money", () => {
    const waiting = translated(FEE_TERMS, {});
    expect(feeRuleLinesSaid(waiting, undefined, "de")).toEqual(feeRuleLinesSaid(FEE_TERMS));
    expect(feeRuleLinesSaid(waiting, feeWordsViewFor("GI"), "fr")).toEqual(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("GI")));
    expect(feeExampleSaid(waiting, 2000, { example: true, view: feeWordsViewFor("AU") }, "de")).toBe(feeExampleSaid(FEE_TERMS, 2000, { example: true, view: feeWordsViewFor("AU") }));
    expect(feeShortSaid(waiting, 2500, undefined, "de")).toBe(feeShortSaid(FEE_TERMS, 2500));
    expect(signUpCountryNotesSaid(waiting, true, "de")).toEqual(signUpCountryNotesSaid(FEE_TERMS, true));
    // On a test server each such sentence stands between its marks, whole.
    expect(feeShortSaid(translated(FEE_TERMS, {}, true), 2500, undefined, "de")).toBe("‹At $25.00 per 15 minutes you get $23.47 with a card from the United States.›");
  });

  it("a percentage's number: English as it always was, another language's own comma", () => {
    expect([percentIn(490, "en"), percentIn(200, "en"), percentIn(565, "en"), percentIn(9360, "en")]).toEqual(["4.9", "2", "5.65", "93.6"]);
    expect([percentIn(490, "de"), percentIn(200, "de"), percentIn(565, "fr")]).toEqual(["4,9", "2", "5,65"]);
  });
});

describe("where the fee wording stands", () => {
  const source = (path: string) => readFileSync(path, "utf8");

  it("the area \"fee-terms\" is these sentences, and only the server says it", () => {
    expect(AREAS["fee-terms"]).toBe(FEE_TERMS);
    for (const file of ["mobile/src/lib/words.ts", "mobile/src/lib/bundled-words.ts"]) expect(source(file), file).not.toMatch(/fee-terms|FEE_TERMS|COUNTRY_TERMS|COUNTRY_REFUSALS|PAYOUT_REFUSALS/);
  });

  it("the two fees keep the founder's names, and nothing is called free or paid before a call", () => {
    const all = sentencesOf(FEE_TERMS).map((one) => one.english).join(" ");
    expect(all).toContain("{app}'s fee for hosting");
    expect(all).toContain("payment processing fee");
    expect(all).not.toMatch(/Stripe's part|\bfree\b/i);
  });

  it("the page and the door ask for the sentences in the reader's language, and no longer for the English", () => {
    for (const file of ["src/app/host/page.tsx", "src/lib/app-door/hosting.ts"]) {
      expect(source(file), file).toContain("feeSaidIn(language)");
      expect(source(file), file).not.toMatch(/feeExampleWords|feeShortWords|ownCurrencyWords|signUpCountryNotes\(/);
    }
  });
});
