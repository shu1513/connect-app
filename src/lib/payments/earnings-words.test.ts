import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { feeWordsViewFor } from "./pay-way";
import { callsPiece, cameBackWords, COLLECT_REFUSALS, collectWords, collectWordsOwnAccount, earningsRuleLines, earningsRules, earningsRulesAbroad, EARNINGS_WORDS, fromWords, lastCollectionWords, onePlaceWords, readyWords, waitingWords, type CollectionFacts } from "./earnings-words";
import { APP_NAME } from "@/lib/home/app-name";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/** A collection in which nothing happened, to be changed case by case. */
const collection = (over: Partial<CollectionFacts> = {}): CollectionFacts => ({ sentCents: 0, feeCents: 0, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host", ...over });

describe("a host's earnings, as the website and the app both say them", () => {
  it("the sentences the website's earnings box has always shown, to the letter", () => {
    expect(EARNINGS_WORDS.title).toBe("Your earnings");
    expect(EARNINGS_WORDS.rules).toBe(
      `Collect once every 24 hours. The money for a call is ready 24 hours after it ends, or later if the customer has not paid yet or asks for a refund. The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the card payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents. A card from outside the United States costs another 1.5%. Each collection costs 25 cents, which is Stripe's charge.`,
    );
    expect(EARNINGS_WORDS.rulesAbroad).toBe("Your earnings are counted in US dollars. When you collect, Stripe turns them into your own money at its exchange rate of that moment, and pays your bank. What that exchange costs is in Stripe's rate.");
    expect(EARNINGS_WORDS.tooLittle).toBe("That is not more than the 25-cent collection charge, so there is nothing to collect yet.");
    expect(EARNINGS_WORDS.payoutNotReady).toBe("Your payout account at Stripe is not ready yet (see above). Once it is, you can collect this.");
    expect([EARNINGS_WORDS.collectAgain, EARNINGS_WORDS.collectButton, EARNINGS_WORDS.lastHead]).toEqual(["You can collect again from", "Collect earnings", "Your last collection, on"]);
    expect([EARNINGS_WORDS.callOn, EARNINGS_WORDS.addedTime, EARNINGS_WORDS.expiredTime, EARNINGS_WORDS.monthTo, EARNINGS_WORDS.expiredPiece]).toEqual(["Call on", " (added time)", "Expired member time", ", month to", "expired member time"]);
    expect([EARNINGS_WORDS.readyOn, EARNINGS_WORDS.refundOnItsWay, EARNINGS_WORDS.request, EARNINGS_WORDS.answerApplying, EARNINGS_WORDS.beingSent, EARNINGS_WORDS.disputeOpen, EARNINGS_WORDS.disputeLost, EARNINGS_WORDS.notYet]).toEqual([
      "ready on",
      "a refund is on its way",
      "waiting for your answer to a refund request",
      "your answer to a refund request is being applied",
      "being checked with Stripe",
      "the customer's bank is disputing this charge",
      "the customer's bank decided for the customer on this charge",
      "not ready yet",
    ]);
    expect(EARNINGS_WORDS.afterHome).toBe("Stripe then pays your bank. A first payout typically takes 7 to 14 days.");
    expect(EARNINGS_WORDS.afterAbroad).toBe("The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank on its own schedule; your Stripe dashboard shows what arrived and when it is paid.");
  });

  it("what a press answers on the website, to the letter", () => {
    expect(EARNINGS_WORDS.accepted).toBe('Your collection was accepted. What was sent is shown under "Getting paid".');
    expect(`${COLLECT_REFUSALS.tooSoon}${EARNINGS_WORDS.nothingSent}`).toBe("Earnings were already collected in the last 24 hours. Nothing was sent and no charge was taken.");
    expect(EARNINGS_WORDS.notConfirmed).toBe('We could not confirm what happened. Look under "Getting paid": if a collection is shown there, it was made and you do not need to press again.');
    expect(COLLECT_REFUSALS).toEqual({
      payout: "The payout account at Stripe is not ready yet, so nothing can be collected.",
      tooSoon: "Earnings were already collected in the last 24 hours.",
      nothing: "Nothing is ready to collect right now.",
      tooLittle: "What is ready is not more than the 25-cent collection charge, so there is nothing to collect yet.",
      notAvailable: "Stripe has not made all of this money available yet. Please try again in a few hours.",
      belowBankMinimum: "What is ready is less than the smallest amount Stripe pays to a bank in your country, so there is nothing to collect yet.",
      notSettled: "A payment or a refund is still being written down. Please try again in a few minutes.",
      earlierUnfinished: "Your last collection is still being finished. Please try again later.",
    });
  });

  it("the sentences made around an amount", () => {
    expect(readyWords("$29.36")).toBe("Ready to collect: $29.36");
    expect(waitingWords("$31.16")).toBe("Not ready yet: $31.16");
    expect([callsPiece(1), callsPiece(2)]).toEqual(["1 call", "2 calls"]);
    expect(fromWords([])).toBe("");
    expect(fromWords(["1 call"])).toBe(" (from 1 call)");
    expect(fromWords(["2 calls", "expired member time"])).toBe(" (from 2 calls and expired member time)");
    expect(fromWords(["2 calls", "expired member time", "other earnings"])).toBe(" (from 2 calls, expired member time and other earnings)");
    expect(collectWords({ ready: "$29.36", charge: "$0.25", sent: "$29.11", abroad: false })).toBe("$29.11 to your Stripe account after the $0.25 collection charge.");
    expect(collectWords({ ready: "$29.36", charge: "$0.25", sent: "$29.11", abroad: true })).toBe("$29.11 to your Stripe account after the $0.25 collection charge. Stripe then pays your bank in your own money, at its exchange rate of that moment.");
  });

  it("the last collection, in every case", () => {
    expect(lastCollectionWords(collection({ sentCents: 2911, feeCents: 25 }), money)).toBe("$29.11 sent to your Stripe payout account, after the $0.25 collection charge.");
    expect(lastCollectionWords(collection({ sentCents: 10 }), money)).toBe("$0.10 sent to your Stripe payout account.");
    // The charge took the whole of a tiny share: nothing was sent for it, and the charge is still said.
    expect(lastCollectionWords(collection({ feeCents: 19 }), money)).toBe("$0.00 sent to your Stripe payout account, after the $0.19 collection charge.");
    expect(lastCollectionWords(collection({ unanswered: 1, checkingCents: 1213, checkingFeeCents: 25 }), money)).toBe("Nothing is confirmed as sent yet. $12.13 is being checked. You do not need to press again.");
    // One that Connect started: she did not press, so nothing is said about pressing.
    expect(lastCollectionWords(collection({ unanswered: 1, checkingCents: 1213, checkingFeeCents: 25, startedAs: "helper" }), money)).toBe("Nothing is confirmed as sent yet. $12.13 is being checked.");
    expect(lastCollectionWords(collection({ refusedCents: 1238 }), money)).toBe("Nothing was sent, and no collection charge was taken. $12.38 was not sent in this collection.");
    // Only the share that carries the charge has no answer yet.
    expect(lastCollectionWords(collection({ sentCents: 1238, unanswered: 1, checkingFeeCents: 19 }), money)).toBe("$12.38 sent to your Stripe payout account. The collection charge of $0.19 is still being checked.");
    expect(lastCollectionWords(collection({ unanswered: 1, checkingFeeCents: 19 }), money)).toBe("Nothing is confirmed as sent yet. The collection charge of $0.19 is still being checked.");
    expect(lastCollectionWords(collection({ sentCents: 1213, feeCents: 25, unanswered: 1, checkingCents: 500, refusedCents: 1238 }), money)).toBe(
      "$12.13 sent to your Stripe payout account, after the $0.25 collection charge. $5.00 is being checked. You do not need to press again. $12.38 was not sent in this collection.",
    );
  });

  it("the website's own files read these sentences from here", () => {
    // (The page writes the app's name as ${APP_NAME}; its pieces are compared with the name written out.)
    const box = readFileSync("src/app/host/earnings.tsx", "utf8").replaceAll("${APP_NAME}", APP_NAME);
    for (const key of ["title", "expiredPiece", "tooLittle", "payoutNotReady", "collectAgain", "collectButton", "callOn", "addedTime", "expiredTime", "monthTo", "readyOn", "refundOnItsWay", "request", "answerApplying", "beingSent", "disputeOpen", "disputeLost", "notYet", "lastHead", "afterAbroad"]) expect(box, key).toContain(`EARNINGS_WORDS.${key}`);
    for (const made of ["readyWords(", "fromWords(", "callsPiece(", "collectWords(", "waitingWords(", "lastCollectionWords("]) expect(box, made).toContain(made);
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    expect(page).toContain("{EARNINGS_WORDS.rulesAbroad}");
    // The paragraph of rules is made for the host's country (plans/78, piece 2a): the page and the app both ask for it.
    expect(page).toContain("earningsRuleLines(feeWordsViewFor(profile.country))");
    expect(readFileSync("src/lib/app-door/earnings.ts", "utf8")).toContain("earningsRuleLines(feeWordsViewFor(profile.country))");
    // Behind its button the rules are short lines, one sentence each, and nothing is left out of them.
    expect(earningsRuleLines()).toEqual([
      "Collect once every 24 hours.",
      "The money for a call is ready 24 hours after it ends, or later if the customer has not paid yet or asks for a refund.",
      `The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the card payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents.`,
      "A card from outside the United States costs another 1.5%.",
      "Each collection costs 25 cents, which is Stripe's charge.",
    ]);
    expect(earningsRuleLines(feeWordsViewFor("AU")).join(" ")).toBe(earningsRules(feeWordsViewFor("AU")));
    expect(earningsRules()).toBe(EARNINGS_WORDS.rules);
    expect(earningsRules(feeWordsViewFor("DE"))).toBe(EARNINGS_WORDS.rules);
    // A host who is paid in her own name (plans/78, piece 2d) reads that Stripe also has to make the money available,
    // and, in place of the paragraph for abroad, where her money is and why each amount is shown twice.
    expect(earningsRules(feeWordsViewFor("AU"))).toContain("and not before Stripe has made it available in your Stripe account. That takes Stripe some days; the day is shown beside each payment that waits for it.");
    // And when a member's month is ready (plans/78, piece 5e). A host of today does not read it: her months are paid call by call.
    expect(earningsRules(feeWordsViewFor("AU"))).toContain("The money for a member's month is ready one day after the month ends at the earliest; its fee is taken once, on the month's payment.");
    expect(EARNINGS_WORDS.rules).not.toContain("member's month");
    expect(earningsRulesAbroad(true, feeWordsViewFor("AU"))).toBe(EARNINGS_WORDS.rulesOwnAccount);
    expect(earningsRulesAbroad(true, feeWordsViewFor("DE"))).toBe(EARNINGS_WORDS.rulesAbroad);
    expect(earningsRulesAbroad(false)).toBeNull();
    expect(page).toContain("{EARNINGS_WORDS.rulesOwnAccount}");
    for (const key of ["atStripeFrom", "atStripe"]) expect(box, key).toContain(`EARNINGS_WORDS.${key}`);
    // The second half of piece 2d: the sentence beside her button, the one under the box, and her last collection.
    expect(collectWordsOwnAccount({ ready: "$56.16 (A$84.93)", charge: "$0.25", chargeOwn: "A$0.38", paidOwn: "A$84.55" })).toBe("$56.16 (A$84.93), less the $0.25 collection charge (about A$0.38): about A$84.55 will be paid to your bank from your own Stripe account.");
    expect(box).toContain("collectWordsOwnAccount(");
    expect(box).toContain("EARNINGS_WORDS.afterOwnAccount");
    expect(readFileSync("src/lib/app-door/earnings.ts", "utf8")).toContain("collectWordsOwnAccount(");
    const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
    const paid = { sentCents: 5591, feeCents: 25, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host" };
    expect(lastCollectionWords({ ...paid, paidOwn: "A$84.55" }, usd)).toBe("A$84.55 paid to your bank from your own Stripe account ($55.91, after the $0.25 collection charge).");
    expect(lastCollectionWords({ ...paid, paidOwn: null }, usd)).toBe("$55.91 sent to your Stripe payout account, after the $0.25 collection charge.");
    // Money had been taken back from her Stripe account before (plans/78, part 3a): these earnings covered it first.
    expect(lastCollectionWords({ ...paid, paidOwn: "A$56.54", keptOwn: "A$28.01" }, usd)).toBe(
      "A$56.54 paid to your bank from your own Stripe account, after the $0.25 collection charge. A further A$28.01 of these earnings covered money that had been taken back from your Stripe account. Together that is $55.91.",
    );
    // While a share of the collection has no answer yet, the dollars of both parts are not all counted: not said.
    expect(lastCollectionWords({ ...paid, paidOwn: "A$56.54", keptOwn: "A$28.01", checkingCents: 1200 }, usd)).toContain("taken back from your Stripe account. $12.00 is being checked.");
    // The bank sent the payment back: said so, with what to do, and no payment is claimed.
    expect(lastCollectionWords({ ...paid, paidOwn: "A$84.55", cameBack: true }, usd)).toBe(
      "Your bank sent the A$84.55 back: the payment could not be delivered, and the money is in your Stripe account again. Please check your bank details at Stripe. We try the payment again by ourselves, about once a day.",
    );
    expect(cameBackWords({ amount: "A$84.55" }).text).toContain("Your bank sent the payment back, so the money is in your Stripe account again. Nothing is lost.");
    expect(cameBackWords({ amount: "A$84.55" }).text).toContain('You do not need to press "Collect earnings" again.');
    // A host who deleted the account is not sent to a host page.
    const gone = cameBackWords({ amount: "A$84.55", deleted: true, supportEmail: "help@example.com" }).text;
    expect(gone).toContain("Please write to us at help@example.com, and we will help you put your bank details right.");
    expect(gone).not.toContain("host page");
    expect(gone).not.toContain("Collect earnings");
    // Everything filled what was missing: no payment to the bank is claimed.
    expect(lastCollectionWords({ ...paid, paidOwn: "A$0.00", keptOwn: "A$84.55", nothingToBank: true }, usd)).toBe(
      "Nothing went to your bank this time: A$84.55 of these earnings covered money that had been taken back from your Stripe account, after the $0.25 collection charge. That is $55.91.",
    );
    expect(COLLECT_REFUSALS.notAvailable).toBe("Stripe has not made all of this money available yet. Please try again in a few hours.");
    expect(earningsRules(feeWordsViewFor("AU"))).toContain(`on the month's payment. The fee is 5.65% plus 20 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the card payment company, Stripe, has a payment processing fee of 3.65% plus 20 cents.`);
    const actions = readFileSync("src/app/host/actions.ts", "utf8");
    for (const key of ["accepted", "nothingSent", "notConfirmed"]) expect(actions, key).toContain(`EARNINGS_WORDS.${key}`);
    const collect = readFileSync("src/lib/payments/collect.ts", "utf8");
    for (const key of Object.keys(COLLECT_REFUSALS)) expect(collect, key).toContain(`COLLECT_REFUSALS.${key}`);
    // What only the app says is read by no page of the website.
    for (const key of ["otherPiece", "otherLine", "payoutNotReadyApp", "notNow", "acceptedApp", "notConfirmedApp", "toPayouts", "statement"]) for (const source of [box, page, actions]) expect(source, key).not.toContain(`EARNINGS_WORDS.${key}`);
  });

  it("what only the app says", () => {
    expect([EARNINGS_WORDS.otherPiece, EARNINGS_WORDS.otherLine, EARNINGS_WORDS.no]).toEqual(["other earnings", "Other earnings", "Not now"]);
    expect(EARNINGS_WORDS.payoutNotReadyApp).toBe("Your payout account at Stripe is not ready yet. Once it is, you can collect this.");
    expect(EARNINGS_WORDS.notNow).toBe("Collecting is not possible right now. Please try again in a few minutes.");
    expect(EARNINGS_WORDS.statement).toBe("Your yearly statement is on the website.");
    expect(EARNINGS_WORDS.acceptedApp).toBe("Your collection was accepted. What was sent is shown below.");
    // An older collection on the screen proves nothing about this press: the sentence points at the moment, not at "a collection".
    expect(EARNINGS_WORDS.notConfirmedApp).toContain("We could not confirm what happened.");
    expect(EARNINGS_WORDS.notConfirmedApp).toContain("if it is from just now");
    expect(EARNINGS_WORDS.notConfirmedApp).not.toContain("if a collection is shown");
    // It does not say what the reason is about.
    expect(EARNINGS_WORDS.notNow.toLowerCase()).not.toMatch(/disput|bank|refund|owe/);
  });

  it("the one sentence for a host who changed her country and has earnings ready in two places (plan 83, part 3, piece 3b)", () => {
    // Tom moved from London to Sydney: his London earnings are with Connect, and this collection sends those.
    expect(onePlaceWords(null)).toBe(`Since you changed your country, your earnings are in more than one place. This collection takes only the earnings that ${APP_NAME} holds for you. You can collect the rest 24 hours later.`);
    // Mia moved from Sydney to London: her Sydney earnings are in her Australian Stripe account, and this collection pays those out.
    expect(onePlaceWords("Australia")).toBe("Since you changed your country, your earnings are in more than one place. This collection takes only the earnings in your own Stripe account in Australia. You can collect the rest 24 hours later.");
  });

  it("the file itself holds nothing about a project, a contribution, a diary or a tip: no sentence, no piece, no note", () => {
    const file = readFileSync("src/lib/payments/earnings-words.ts", "utf8").toLowerCase();
    for (const word of ["project", "contribut", "diary"]) expect(file).not.toContain(word);
    expect(file).not.toMatch(/\btip(s|ped|ping)?\b/);
    // Those pieces stay written in the website's own page.
    // (The page writes the app's name as ${APP_NAME}; its pieces are compared with the name written out.)
    const box = readFileSync("src/app/host/earnings.tsx", "utf8").replaceAll("${APP_NAME}", APP_NAME);
    for (const piece of ['"tip" : "tips"', '"contribution" : "contributions"', "Tip for the call", "Contribution{project", `held back by ${APP_NAME} for now`]) expect(box).toContain(piece);
  });
});
