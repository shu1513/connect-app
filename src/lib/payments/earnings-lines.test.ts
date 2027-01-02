import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { LIST_WORDS } from "@/lib/home/list-words";
import { Refusal } from "@/lib/home/refusal";
import { translated } from "@/lib/home/translated";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { AREAS, words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { COLLECT_REFUSALS, EARNINGS_REFUSALS } from "./collect-refusals";
import { EARNINGS_BOX_WORDS, EARNINGS_TERMS, type EarningsBoxWords, type EarningsTerms } from "./earnings-box-words";
import { EARNINGS_IN_ENGLISH as ENGLISH_SAID, earningsLines, moneysShown, onePlaceSaid, withSlots, type CollectionFacts } from "./earnings-lines";
import { earningsSaidIn } from "./earnings-said";
import { EARNINGS_WEB_WORDS } from "./earnings-web-words";
import { feeRuleLinesSaid } from "./fee-parts";
import { FEE_TERMS } from "./fee-terms";
import { feeWordsViewFor } from "./pay-way";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/** Parts as a reader sees them: the stressed words between square brackets. */
const drawn = (parts: SentencePart[]): string => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `[${part.bold}]` : "<t>")).join("");

/**
 * What a host's last collection did, to the letter as it was glued together before its sentences were moved
 * (plans/171, piece 3i). Kept here only to hold the moved sentences against: every case must read the same.
 */
function lastAsItWas(last: CollectionFacts): string {
  const charge = last.feeCents > 0 ? `, after the ${money(last.feeCents)} payout fee` : "";
  const settled = last.checkingCents === 0 && last.checkingFeeCents === 0 && last.unanswered === 0;
  const cameBack = (amount: string) => `Your bank sent the ${amount} back: the payment could not be delivered, and the money is in your Stripe account again. Please check your bank details at Stripe. We try the payment again by ourselves, about once a day.`;
  let said =
    last.paidOwn && (last.sentCents > 0 || last.feeCents > 0)
      ? last.cameBack && !last.nothingToBank
        ? `${cameBack(last.paidOwn)}${last.keptOwn ? ` A further ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account.` : ""}`
        : last.keptOwn && last.nothingToBank
          ? `Nothing went to your bank this time: ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account${charge}.${settled ? ` That is ${money(last.sentCents)}.` : ""}`
          : last.keptOwn
            ? `${last.paidOwn} paid to your bank from your own Stripe account${charge}. A further ${last.keptOwn} of these earnings covered money that had been taken back from your Stripe account.${settled ? ` Together that is ${money(last.sentCents)}.` : ""}`
            : `${last.paidOwn} paid to your bank from your own Stripe account (${money(last.sentCents)}${charge}).`
      : last.sentCents > 0 || last.feeCents > 0
        ? `${money(last.sentCents)} sent to your Stripe payout account${last.feeCents > 0 ? `, after the ${money(last.feeCents)} payout fee` : ""}.`
        : last.unanswered > 0
          ? "Nothing is confirmed as sent yet."
          : "Nothing was sent, and no payout fee was taken.";
  if (last.checkingCents > 0) said += ` ${money(last.checkingCents)} is being checked.${last.startedAs === "helper" ? "" : " You do not need to press again."}`;
  if (last.checkingCents === 0 && last.checkingFeeCents > 0) said += ` The payout fee of ${money(last.checkingFeeCents)} is still being checked.`;
  if (last.refusedCents > 0) said += ` ${money(last.refusedCents)} was not sent in this collection.`;
  return said;
}

describe("\"Earnings\", said for one reader (plans/171, piece 3i)", () => {
  it("her last collection reads to the letter as before, in every case there is", () => {
    let cases = 0;
    for (const sentCents of [0, 5591])
      for (const feeCents of [0, 25])
        for (const checkingCents of [0, 1200])
          for (const checkingFeeCents of [0, 19])
            for (const unanswered of [0, 1])
              for (const refusedCents of [0, 1238])
                for (const startedAs of ["host", "helper"])
                  for (const paidOwn of [null, "A$84.55"])
                    for (const keptOwn of [null, "A$28.01"])
                      for (const nothingToBank of [false, true])
                        for (const cameBack of [false, true]) {
                          const facts: CollectionFacts = { sentCents, feeCents, checkingCents, checkingFeeCents, unanswered, refusedCents, startedAs, paidOwn, keptOwn, nothingToBank, cameBack };
                          expect(ENGLISH_SAID.last(facts, money), JSON.stringify(facts)).toBe(lastAsItWas(facts));
                          cases += 1;
                        }
    expect(cases).toBe(2048);
  });

  it("what is ready and what is not, with the first words stressed", () => {
    expect(drawn(ENGLISH_SAID.ready("$29.36", []))).toBe("[Ready to collect: $29.36]");
    expect(drawn(ENGLISH_SAID.ready("$29.36", [ENGLISH_SAID.from.calls(2), ENGLISH_SAID.from.expired, ENGLISH_SAID.from.months, ENGLISH_SAID.from.other]))).toBe("[Ready to collect: $29.36] (from 2 calls, expired member time, member months and other earnings)");
    expect(drawn(ENGLISH_SAID.ready("$5.00", [ENGLISH_SAID.from.calls(1)]))).toBe("[Ready to collect: $5.00] (from 1 call)");
    // The app's door has always sent these as two parts: the stressed amount, and what it is made of.
    expect(ENGLISH_SAID.ready("$5.00", ["1 call"])).toEqual([{ bold: "Ready to collect: $5.00" }, " (from 1 call)"]);
    expect(ENGLISH_SAID.ready("$5.00", [])).toEqual([{ bold: "Ready to collect: $5.00" }]);
    expect(ENGLISH_SAID.waiting("$31.16")).toEqual([{ bold: "Not ready yet: $31.16" }]);
    expect(drawn(ENGLISH_SAID.waiting("$31.16", 3))).toBe("[Not ready yet: $31.16] (from 3 payments; the reason is beside each)");
    // The website also names two kinds of money the apps never name.
    const web = earningsLines({ box: EARNINGS_BOX_WORDS, terms: EARNINGS_TERMS, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee: FEE_TERMS, web: { said: EARNINGS_WEB_WORDS, english: EARNINGS_WEB_WORDS } }, "en");
    expect(drawn(web.ready("$40.00", [web.from.calls(2), web.from.tips(1), web.from.contributions(3), web.from.expired]))).toBe("[Ready to collect: $40.00] (from 2 calls, 1 tip, 3 contributions and expired member time)");
    expect(web.line.reasons.heldByApp).toBe(`held back by ${APP_NAME} for now`);
    // Without them, the door's reading has no such names at all.
    expect(ENGLISH_SAID.line.webNames).toBeNull();
    expect([ENGLISH_SAID.from.tips(2), ENGLISH_SAID.from.contributions(2)]).toEqual(["", ""]);
  });

  it("beside the button, under it, and what a press answers", () => {
    expect(ENGLISH_SAID.collect({ charge: "$0.25", sent: "$29.11", abroad: false })).toBe("$29.11 to your Stripe account after the $0.25 payout fee.");
    expect(ENGLISH_SAID.collect({ charge: "$0.25", sent: "$29.11", abroad: true })).toBe("$29.11 to your Stripe account after the $0.25 payout fee. Stripe then pays your bank in your own money, at its exchange rate of that moment.");
    expect(ENGLISH_SAID.startedByApp(false)).toBe(`${APP_NAME} started this one by itself, because you had not used your account for 90 days.`);
    expect(ENGLISH_SAID.startedByApp(true)).toBe(`${APP_NAME} started this one by itself, because earnings had waited in your Stripe account for 75 days.`);
    expect(ENGLISH_SAID.refused(COLLECT_REFUSALS.nothing)).toBe("Nothing is ready to collect right now. Nothing was sent and no payout fee was taken.");
    expect(ENGLISH_SAID.rulesAbroad(false, false)).toBeNull();
    expect(ENGLISH_SAID.rulesAbroad(true, false)).toBe(EARNINGS_TERMS.rulesAbroad);
    expect(ENGLISH_SAID.rulesAbroad(true, true)).toBe(EARNINGS_TERMS.rulesOwnAccount);
    // The rules as lines: when her money is ready first, then the fee's own sentences (the area "fee-terms").
    expect(ENGLISH_SAID.rules().slice(0, 1)).toEqual(["The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request."]);
    expect(ENGLISH_SAID.rules(feeWordsViewFor("AU")).slice(0, 3)).toEqual([
      "The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request, and not before Stripe has made it available in your Stripe account.",
      "That takes Stripe some days; the day is shown beside each payment that waits for it.",
      "The money for a member's month is ready one day after the month ends at the earliest; its fee is taken once, on the month's payment.",
    ]);
    expect(ENGLISH_SAID.rules().slice(1)).toEqual(feeRuleLinesSaid(FEE_TERMS));
    expect(ENGLISH_SAID.rules(feeWordsViewFor("AU")).slice(3)).toEqual(feeRuleLinesSaid(FEE_TERMS, feeWordsViewFor("AU")));
  });

  it("a sentence that names a money is said only above amounts in that money (plans/182, part 14)", () => {
    const T = EARNINGS_TERMS;
    const usd = ["usd", "USD", "usd"];
    const aud = ["aud", "AUD"];
    const both = ["usd", "aud"];
    // Someone with US dollars alone, or with nothing on the screen, reads what she always read: every host of today.
    for (const shown of [undefined, [], usd]) {
      expect(ENGLISH_SAID.rulesAbroad(true, false, false, shown)).toBe(T.rulesAbroad);
      expect(ENGLISH_SAID.rulesAbroad(true, true, false, shown)).toBe(T.rulesOwnAccount);
      expect(ENGLISH_SAID.rulesAbroad(false, false, false, shown)).toBeNull();
      // (Each in two sentences since plans/209, part A: for a very first payment, and after that.)
      expect(ENGLISH_SAID.after(true, false, shown)).toBe(T.afterAbroad.first);
      expect(ENGLISH_SAID.after(true, false, shown, true)).toBe(T.afterAbroad.first);
      expect(ENGLISH_SAID.after(true, false, shown, false)).toBe(T.afterAbroad.later);
      expect(ENGLISH_SAID.after(true, true, shown, true)).toBe(T.afterOwnAccount.first);
      expect(ENGLISH_SAID.after(true, true, shown, false)).toBe(T.afterOwnAccount.later);
      for (const first of [true, false]) expect(ENGLISH_SAID.after(false, false, shown, first)).toBeNull();
    }
    // Tom moved from Sydney to London: Australian dollars wait in his Australian account, and the page is for a
    // host abroad who is paid through the site. "Your earnings are counted in US dollars" is not said above them,
    // alone or beside new US dollars; nor "The amounts here are in US dollars".
    for (const shown of [aud, both]) {
      expect(ENGLISH_SAID.rulesAbroad(true, false, false, shown), String(shown)).toBeNull();
      expect(ENGLISH_SAID.after(true, false, shown), String(shown)).toBeNull();
    }
    // A host in Australia who went back to a price in US dollars: "each amount here is in US dollars and, in brackets, …" is not said above Australian dollars.
    for (const shown of [aud, both]) expect(ENGLISH_SAID.rulesAbroad(true, true, false, shown), String(shown)).toBeNull();
    // A host in Australia with a price in Australian dollars: "The customer pays in your own money" above Australian dollars, and not above US dollars from before.
    expect(ENGLISH_SAID.rulesAbroad(true, true, true)).toBe(T.rulesOwnMoney);
    expect(ENGLISH_SAID.rulesAbroad(true, true, true, aud)).toBe(T.rulesOwnMoney);
    for (const shown of [usd, both]) expect(ENGLISH_SAID.rulesAbroad(true, true, true, shown), String(shown)).toBeNull();
    // Paid from her own Stripe account: that sentence names no amount's money, and stays.
    for (const shown of [usd, aud, both]) expect(ENGLISH_SAID.after(true, true, shown, false), String(shown)).toBe(T.afterOwnAccount.later);
    // A host in the United States reads hers with the rules.
    expect([ENGLISH_SAID.afterHome(true), ENGLISH_SAID.afterHome(false)]).toEqual([T.afterHome.first, T.afterHome.later]);
    // The moneys on the screen: of each share, and of her last collection where the box is meant.
    const share = (currency: string) => ({ payment: { currency } });
    expect(moneysShown([])).toEqual([]);
    expect(moneysShown([share("usd"), share("aud")])).toEqual(["usd", "aud"]);
    expect(moneysShown([share("usd")], { currency: "aud" })).toEqual(["usd", "aud"]);
    expect(moneysShown([share("usd")], null)).toEqual(["usd"]);
    // Tom has collected his Australian dollars and has nothing waiting: the last collection is still written in them.
    expect(ENGLISH_SAID.after(true, false, moneysShown([], { currency: "aud" }))).toBeNull();
    expect(ENGLISH_SAID.after(true, false, moneysShown([], { currency: "usd" }), false)).toBe(T.afterAbroad.later);
  });

  it("a made-up language, with its words in another order", () => {
    // (A translation is the same object with other sentences in it: the casts say only that.)
    const terms = {
      ...EARNINGS_TERMS,
      collect: "NACH {charge} GEBUEHR: {sent}.",
      refused: "NICHTS GESENDET. {refusal}",
      onePlaceOwnAccount: "NUR AUS {country}.",
      last: { ...EARNINGS_TERMS.last, sentAfterCharge: "NACH {charge} GEBUEHR GESENDET: {sent}.", checkingNoPress: "IN PRUEFUNG: {amount}.", notSent: "NICHT GESENDET: {amount}.", startedByAppOwnAccount: "NACH {days, plural, one {# TAG} other {# TAGEN}} VON {app} BEGONNEN." },
    } as unknown as EarningsTerms;
    // The fee's own sentences are another area's: one of them translated, the others still waiting (handed out as a waiting sentence is).
    const fee = translated(FEE_TERMS, { "rule.collection": [FEE_TERMS.rule.collection, "GEBUEHR JE ABHOLUNG: {cents, plural, one {# CENT} other {# CENTS}}."] });
    const box = { ...EARNINGS_BOX_WORDS, ready: "<b>{amount} BEREIT</b>", readyFrom: "(AUS {things}) <b>{amount} BEREIT</b>", waiting: "<b>{amount}: NOCH NICHT</b>" } as unknown as EarningsBoxWords;
    const said = earningsLines({ box, terms, lists: LIST_WORDS, listsEnglish: LIST_WORDS, fee }, "de");
    expect(said.collect({ charge: "$0.25", sent: "$29.11", abroad: false })).toBe("NACH $0.25 GEBUEHR: $29.11.");
    expect(said.refused("WARTEN.")).toBe("NICHTS GESENDET. WARTEN.");
    expect(said.last({ sentCents: 1213, feeCents: 25, unanswered: 1, checkingCents: 500, checkingFeeCents: 0, refusedCents: 1238, startedAs: "host" }, money)).toBe("NACH $0.25 GEBUEHR GESENDET: $12.13. IN PRUEFUNG: $5.00. NICHT GESENDET: $12.38.");
    expect(said.startedByApp(true)).toBe(`NACH 75 TAGEN VON ${APP_NAME} BEGONNEN.`);
    // The rules: each line is one sentence in one language, hers where it is translated, English where it waits.
    expect(said.rules()).toEqual([...ENGLISH_SAID.rules().slice(0, -1), "GEBUEHR JE ABHOLUNG: 25 CENTS."]);
    expect(drawn(said.ready("$5.00", []))).toBe("[$5.00 BEREIT]");
    expect(drawn(said.waiting("$5.00"))).toBe("[$5.00: NOCH NICHT]");
    // What the ready amount is made of is one line: its pieces and the words a list is joined with still wait, so the whole line is English.
    expect(drawn(said.ready("$5.00", [said.from.calls(2), said.from.other]))).toBe("[Ready to collect: $5.00] (from 2 calls and other earnings)");
    // Once every sentence of that line is translated, it is hers, in her order.
    const lists = { two: "{second} UND {first}", start: "{first}; {rest}", middle: "{first}; {rest}", end: "{last} UND {first}" };
    const whole = earningsLines({ box: { ...box, from: { calls: "{calls, plural, one {# RUF} other {# RUFE}}", expired: "ABGELAUFENES", months: "MONATE", other: "ANDERES" } } as unknown as EarningsBoxWords, terms, lists, listsEnglish: LIST_WORDS, fee }, "de");
    expect(whole.from.calls(1)).toBe("1 RUF");
    expect(drawn(whole.ready("$5.00", [whole.from.calls(2), whole.from.other]))).toBe("(AUS ANDERES UND 2 RUFE) [$5.00 BEREIT]");
    // The country in a sentence is written in the sentence's own language: English while the sentence waits.
    expect(onePlaceSaid(EARNINGS_TERMS, { code: "AU", name: "Australia" }, "de")).toBe("Since you changed your country, your earnings are in more than one place. This collection takes only the earnings in your own Stripe account in Australia. You can collect the rest separately.");
    expect(onePlaceSaid(terms, { code: "AU", name: "Australia" }, "de")).toBe("NUR AUS Australien.");
    expect(onePlaceSaid(EARNINGS_TERMS, null, "de")).toBe(`Since you changed your country, your earnings are in more than one place. This collection takes only the earnings that ${APP_NAME} holds for you. You can collect the rest separately.`);
  });

  it("a sentence with places for other sentences is filled where the language puts them", () => {
    expect(withSlots("<what></what>, $1.00: <why></why>", { what: ["A", { time: "t" }], why: ["B"] })).toEqual(["A", { time: "t" }, ", $1.00: ", "B"]);
    expect(withSlots("<why></why> | $1.00 | <what></what>", { what: ["A"], why: ["B"] })).toEqual(["B", " | $1.00 | ", "A"]);
    // A mark nobody filled is shown as the words it holds.
    expect(withSlots("x <c>y</c> z", {})).toEqual(["x ", "y", " z"]);
  });

  it("the four areas are in the list, and a language that has no translation yet reads the same English", () => {
    expect(AREAS.earnings).toBe(EARNINGS_BOX_WORDS);
    expect(AREAS["earnings-web"]).toBe(EARNINGS_WEB_WORDS);
    expect(AREAS["earnings-terms"]).toBe(EARNINGS_TERMS);
    expect(AREAS["earnings-refusals"]).toBe(EARNINGS_REFUSALS);
    // A piece's areas stand together, in the order it added them, wherever later pieces joined theirs.
    expect(Object.keys(AREAS).slice(Object.keys(AREAS).indexOf("earnings"), Object.keys(AREAS).indexOf("earnings") + 4)).toEqual(["earnings", "earnings-web", "earnings-terms", "earnings-refusals"]);
    const german = earningsSaidIn("de");
    const facts: CollectionFacts = { sentCents: 2911, feeCents: 25, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host" };
    expect(german.last(facts, money)).toBe("$29.11 sent to your Stripe payout account, after the $0.25 payout fee.");
    expect(drawn(german.ready("$29.36", [german.from.calls(2), german.from.other]))).toBe("[Ready to collect: $29.36] (from 2 calls and other earnings)");
    expect(german.line.written).toBe("en");
    // The rules with the fee's own lines read the same English while both areas wait, whatever her country.
    for (const code of ["US", "DE", "AU", "JP", "GI"]) expect(german.rules(feeWordsViewFor(code)), code).toEqual(ENGLISH_SAID.rules(feeWordsViewFor(code)));
    expect(earningsSaidIn("en").rules()).toEqual(ENGLISH_SAID.rules());
    // Every refusal of a collection is found by its sentence, in the area for refusals.
    for (const refusal of Object.values(EARNINGS_REFUSALS)) expect(refusalSaid(new Refusal<string>(refusal), "de")).toBe(refusal);
    expect(words("de", "earnings-refusals").notNow).toBe("Collecting is not possible right now. Please try again in a few minutes.");
    // The ones the apps are told as they are stand in the area once, not twice.
    for (const [key, refusal] of Object.entries(COLLECT_REFUSALS)) expect(EARNINGS_REFUSALS[key as keyof typeof COLLECT_REFUSALS]).toBe(refusal);
    expect([EARNINGS_REFUSALS.disputeWaiting, EARNINGS_REFUSALS.notValid]).toEqual(["Stripe has told us about a disputed charge and we are still checking which one. Please try again in a few minutes.", "This request is not valid. Reload the page and try again."]);
  });
});
