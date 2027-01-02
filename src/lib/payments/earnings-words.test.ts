import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { feeWordsViewFor } from "./pay-way";
import { EARNINGS_REFUSALS } from "./collect-refusals";
import { EARNINGS_BOX_WORDS as BOX, EARNINGS_TERMS as TERMS } from "./earnings-box-words";
import { EARNINGS_IN_ENGLISH, withSlots } from "./earnings-lines";
import { EARNINGS_WEB_WORDS as WEB } from "./earnings-web-words";
import { callsPiece, cameBackWords, COLLECT_REFUSALS, collectWords, collectWordsOwnAccount, earningsRuleLines, earningsRules, earningsRulesAbroad, EARNINGS_WORDS, fromWords, lastCollectionWords, onePlaceWords, readyWords, waitingWords, type CollectionFacts } from "./earnings-words";
import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/**
 * A sentence as a reader sees it, with "[t]" where the moment is written (plans/171, piece 3i: a sentence with a
 * moment in it is one whole sentence now, so what was once pinned as its first words is pinned whole).
 */
const drawn = (sentence: string, values: Record<string, string | number> = {}): string =>
  sentenceParts(sentence, values, { when: "2026-12-01T07:15:00.000Z" }, "en")
    .map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[t]"))
    .join("");
/** A collection in which nothing happened, to be changed case by case. */
const collection = (over: Partial<CollectionFacts> = {}): CollectionFacts => ({ sentCents: 0, feeCents: 0, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host", ...over });

describe("a host's earnings, as the website and the app both say them", () => {
  it("the sentences the website's earnings box has always shown, to the letter", () => {
    // (The heading is the Hosting screen's row in the apps: the sentence stands once.)
    expect(HOSTING_FRAME_WORDS.app.earnings).toBe("Earnings");
    expect(EARNINGS_WORDS.rules).toBe(
      `The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request. The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents. A card from outside the United States costs another 1.5%. In addition, a 25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank.`,
    );
    expect(EARNINGS_WORDS.rulesAbroad).toBe("Your earnings are counted in US dollars. When you collect, Stripe turns them into your own money at its exchange rate of that moment, and pays your bank. What that exchange costs is in Stripe's rate.");
    expect(TERMS.tooLittle).toBe("That is not more than the 25-cent payout fee, so there is nothing to collect yet.");
    expect(TERMS.payoutNotReady).toBe("Your payout account at Stripe is not ready yet (see above). Once it is, you can collect this.");
    expect([TERMS.collectButton, drawn(BOX.lastHead)]).toEqual(["Collect earnings", "My last collection, on [t]:"]);
    expect([drawn(BOX.call), drawn(BOX.callAdded), BOX.expired, drawn(BOX.expiredTo), BOX.from.expired]).toEqual(["Call on [t]", "Call on [t] (added time)", "Expired member time", "Expired member time, month to [t]", "expired member time"]);
    expect([BOX.month, drawn(BOX.monthTo), BOX.from.months]).toEqual(["A member's month", "A member's month, month to [t]", "member months"]);
    // A whole line of what is not ready, as the box and the app both write it.
    expect(withSlots(say(BOX.line, { amount: "$12.38" }, "en"), { what: [drawn(BOX.call)], why: [drawn(TERMS.reasons.readyOn)] }).join("")).toBe("Call on [t], $12.38: ready on [t]");
    expect(drawn(BOX.waitingFrom, { amount: "$31.16", payments: 1 })).toBe("Not ready yet: $31.16 (from 1 payment; the reason is beside each)");
    expect(drawn(BOX.waitingFrom, { amount: "$31.16", payments: 3 })).toBe("Not ready yet: $31.16 (from 3 payments; the reason is beside each)");
    const R = TERMS.reasons;
    expect([drawn(R.atStripeFrom), R.atStripe, drawn(R.heldByApp, { app: APP_NAME })]).toEqual(["Stripe makes this money available on [t]", "waiting for Stripe to make this money available", `held back by ${APP_NAME} for now`]);
    expect([drawn(R.readyOn), R.refundOnItsWay, R.request, R.answerApplying, R.beingSent, R.disputeOpen, R.disputeLost, R.notYet]).toEqual([
      "ready on [t]",
      "a refund is on its way",
      "waiting for your answer to a refund request",
      "your answer to a refund request is being applied",
      "being checked with Stripe",
      "the guest's bank is disputing this charge",
      "the guest's bank decided for the guest on this charge",
      "not ready yet",
    ]);
    // How long until the money is in her bank (plans/209, part A): two sentences each, to the letter. The first until
    // her first payment is 14 days old, the second after that.
    expect(EARNINGS_WORDS.afterHome).toEqual({
      first: "Stripe then pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days.",
      later: "Stripe then pays your bank, typically in 1 to 4 business days.",
    });
    expect(TERMS.afterHome).toBe(EARNINGS_WORDS.afterHome);
    expect(TERMS.afterOwnAccount).toEqual({
      first: "Stripe pays your bank from your own Stripe account, in your own money. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days.",
      later: "Stripe pays your bank from your own Stripe account, in your own money, typically in 1 to 4 business days.",
    });
    expect(TERMS.afterAbroad).toEqual({
      first: "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days. Your Stripe dashboard shows what arrived and when it is paid.",
      later: "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank, typically in 1 to 4 business days; your Stripe dashboard shows what arrived and when it is paid.",
    });
    // No sentence about the bank is left without a time (the founder, 1 January 2027).
    for (const sentence of [TERMS.afterHome, TERMS.afterOwnAccount, TERMS.afterAbroad].flatMap((two) => [two.first, two.later])) {
      expect(sentence).toContain("1 to 4 business days");
      expect(sentence).not.toMatch(/own schedule|can take longer|few working days/);
    }
  });

  it("what a press answers on the website, to the letter", () => {
    expect(TERMS.accepted).toBe('Your collection was accepted. What was sent is shown under "Earnings".');
    expect(EARNINGS_IN_ENGLISH.refused(COLLECT_REFUSALS.nothing)).toBe("Nothing is ready to collect right now. Nothing was sent and no payout fee was taken.");
    // No 24 hours between two collections (the founder, 28 December 2026): no sentence refuses a press for coming too soon.
    expect(JSON.stringify([COLLECT_REFUSALS, TERMS])).not.toMatch(/24 hours later|once every 24|in the last 24 hours|collect again/i);
    expect(TERMS.notConfirmed).toBe('We could not confirm what happened. Look under "Earnings": if a collection is shown there, it was made and you do not need to press again.');
    expect(COLLECT_REFUSALS).toEqual({
      payout: "The payout account at Stripe is not ready yet, so nothing can be collected.",
      nothing: "Nothing is ready to collect right now.",
      tooLittle: "What is ready is not more than the 25-cent payout fee, so there is nothing to collect yet.",
      tooLittleForCharge: "What is ready is not more than the payout fee, so there is nothing to collect yet.",
      changed: "What is ready has changed since this page was opened. Please look at the new amounts and press again.",
      notAvailable: "Stripe has not made all of this money available yet. Please try again in a few hours.",
      belowBankMinimum: "What is ready is less than the smallest amount Stripe pays to a bank in your country, so there is nothing to collect yet.",
      notSettled: "A payment or a refund is still being written down. Please try again in a few minutes.",
      earlierUnfinished: "Your last collection is still being finished. Please try again later.",
    });
  });

  it("a host whose payments are in her own money reads each amount once, and the exact charge (plans/182, part 9)", () => {
    // Beside the button: nothing is "about", and no amount stands a second time in another money.
    expect(EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: "A$76.78", charge: "A$0.45", paid: "A$76.33" })).toBe("A$76.78, less the A$0.45 payout fee: A$76.33 will be paid to your bank from your own Stripe account.");
    // Money is missing in her Stripe account after a take-back: what her bank is paid is less by it, and that is said.
    expect(EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: "A$100.00", charge: "A$0.50", paid: "A$79.50", kept: "A$20.00" })).toBe(
      "A$100.00, less the A$0.50 payout fee: A$79.50 will be paid to your bank from your own Stripe account. A further A$20.00 of these earnings covers money that was taken back from your Stripe account.",
    );
    expect(EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: "A$76.78", charge: "A$0.45", paid: "A$76.33", kept: null })).toBe(EARNINGS_IN_ENGLISH.collectOwnMoney({ ready: "A$76.78", charge: "A$0.45", paid: "A$76.33" }));
    // Too little to collect: the 25 cents are named for US dollars only, since her charge grows with the amount.
    expect(EARNINGS_IN_ENGLISH.tooLittle("usd")).toBe("That is not more than the 25-cent payout fee, so there is nothing to collect yet.");
    expect(EARNINGS_IN_ENGLISH.tooLittle("aud")).toBe("That is not more than the payout fee, so there is nothing to collect yet.");
    // The paragraph about her own money: nothing is exchanged.
    expect(EARNINGS_IN_ENGLISH.rulesAbroad(true, true, true)).toBe(TERMS.rulesOwnMoney);
    expect(EARNINGS_IN_ENGLISH.rulesAbroad(true, true, false)).toBe(TERMS.rulesOwnAccount);
    expect(EARNINGS_IN_ENGLISH.rulesAbroad(true, true)).toBe(TERMS.rulesOwnAccount);
    expect(TERMS.rulesOwnMoney).not.toContain("US dollars");
    expect(TERMS.rulesOwnMoney).not.toContain("exchange");
    // Her last collection: what her bank was paid, once.
    const money = (cents: number) => `A$${(cents / 100).toFixed(2)}`;
    const last = { sentCents: 7633, feeCents: 45, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host", paidOwn: "A$76.33", oneMoney: true };
    expect(EARNINGS_IN_ENGLISH.last(last, money)).toBe("A$76.33 paid to your bank from your own Stripe account, after the A$0.45 payout fee.");
    // With a part kept for money that was taken back, the two amounts are not added up a second time.
    expect(EARNINGS_IN_ENGLISH.last({ ...last, paidOwn: "A$50.00", keptOwn: "A$26.33" }, money)).toBe("A$50.00 paid to your bank from your own Stripe account, after the A$0.45 payout fee. A further A$26.33 of these earnings covered money that had been taken back from your Stripe account.");
    // A US-dollar payment for a host in Sydney still says both moneys, as it always did.
    expect(EARNINGS_IN_ENGLISH.last({ ...last, sentCents: 5591, feeCents: 25, paidOwn: "A$84.55", oneMoney: false }, (cents) => `$${(cents / 100).toFixed(2)}`)).toBe("A$84.55 paid to your bank from your own Stripe account ($55.91, after the $0.25 payout fee).");
  });

  it("the sentences made around an amount", () => {
    expect(readyWords("$29.36")).toBe("Ready to collect: $29.36");
    expect(waitingWords("$31.16")).toBe("Not ready yet: $31.16");
    expect([callsPiece(1), callsPiece(2)]).toEqual(["1 call", "2 calls"]);
    expect(fromWords([])).toBe("");
    expect(fromWords(["1 call"])).toBe(" (from 1 call)");
    expect(fromWords(["2 calls", "expired member time"])).toBe(" (from 2 calls and expired member time)");
    expect(fromWords(["2 calls", "expired member time", "other earnings"])).toBe(" (from 2 calls, expired member time and other earnings)");
    expect(collectWords({ ready: "$29.36", charge: "$0.25", sent: "$29.11", abroad: false })).toBe("$29.11 to your Stripe account after the $0.25 payout fee.");
    expect(collectWords({ ready: "$29.36", charge: "$0.25", sent: "$29.11", abroad: true })).toBe("$29.11 to your Stripe account after the $0.25 payout fee. Stripe then pays your bank in your own money, at its exchange rate of that moment.");
  });

  it("the last collection, in every case", () => {
    expect(lastCollectionWords(collection({ sentCents: 2911, feeCents: 25 }), money)).toBe("$29.11 sent to your Stripe payout account, after the $0.25 payout fee.");
    expect(lastCollectionWords(collection({ sentCents: 10 }), money)).toBe("$0.10 sent to your Stripe payout account.");
    // The charge took the whole of a tiny share: nothing was sent for it, and the charge is still said.
    expect(lastCollectionWords(collection({ feeCents: 19 }), money)).toBe("$0.00 sent to your Stripe payout account, after the $0.19 payout fee.");
    expect(lastCollectionWords(collection({ unanswered: 1, checkingCents: 1213, checkingFeeCents: 25 }), money)).toBe("Nothing is confirmed as sent yet. $12.13 is being checked. You do not need to press again.");
    // One that Connect started: she did not press, so nothing is said about pressing.
    expect(lastCollectionWords(collection({ unanswered: 1, checkingCents: 1213, checkingFeeCents: 25, startedAs: "helper" }), money)).toBe("Nothing is confirmed as sent yet. $12.13 is being checked.");
    expect(lastCollectionWords(collection({ refusedCents: 1238 }), money)).toBe("Nothing was sent, and no payout fee was taken. $12.38 was not sent in this collection.");
    // Only the share that carries the charge has no answer yet.
    expect(lastCollectionWords(collection({ sentCents: 1238, unanswered: 1, checkingFeeCents: 19 }), money)).toBe("$12.38 sent to your Stripe payout account. The payout fee of $0.19 is still being checked.");
    expect(lastCollectionWords(collection({ unanswered: 1, checkingFeeCents: 19 }), money)).toBe("Nothing is confirmed as sent yet. The payout fee of $0.19 is still being checked.");
    expect(lastCollectionWords(collection({ sentCents: 1213, feeCents: 25, unanswered: 1, checkingCents: 500, refusedCents: 1238 }), money)).toBe(
      "$12.13 sent to your Stripe payout account, after the $0.25 payout fee. $5.00 is being checked. You do not need to press again. $12.38 was not sent in this collection.",
    );
  });

  it("the website's own files read these sentences from here", () => {
    // (The page writes the app's name as ${APP_NAME}; its pieces are compared with the name written out.)
    // The box reads every sentence in the reader's language (plans/171, piece 3i): none is typed into it any more.
    // The box and the pieces it shares with her Home page and the page of what is ready (plans/186): the form with
    // the button, the name of a line, and what the ready amount is made of.
    const box = ["earnings.tsx", "collect-form.tsx", "earning-what.tsx", "ready-from.ts"].map((file) => readFileSync(`src/app/host/${file}`, "utf8")).join("\n");
    expect(box).toContain('earningsSaidIn(language, { said: words(language, "earnings-web"), english: EARNINGS_WEB_WORDS })');
    // No heading of its own since 1 January 2027: the row the box stands in is named "Earnings" (the founder). A
    // screen reader hears the box's name, which is the apps' word for the same thing.
    expect(box).toContain('role="group" aria-label={words(language, "hosting").app.earnings}');
    expect(box).not.toContain("<h3");
    for (const key of ["payoutNotReady", "collectButton"]) expect(box, key).toContain(`terms.${key}`);
    // (How her bank is paid, under the box, is chosen in one place for the website and the apps: plans/182, part 14.)
    // (And by whether her first payment to that payout account is 14 days old: plans/209, part A.)
    expect(box).toContain("said.after(abroad, ownAccount, moneysShown(earnings, collection?.last), await firstPaymentStill(hostId, accountId ?? linked.accountId, new Date()))");
    const door = readFileSync("src/lib/app-door/earnings.ts", "utf8");
    expect(door).toContain("said.after(abroad, ownAccount, moneysShown(earnings, collection?.last), firstToPlace)");
    expect(door).toContain("said.afterHome(firstToLinked)");
    expect(readFileSync("src/app/host/page.tsx", "utf8")).toContain("earned.afterHome(await firstPaymentStill(user.id, settings.stripeAccountId, now))");
    for (const key of ["call", "callAdded", "expired", "expiredTo", "month", "monthTo"]) expect(box, key).toContain(`line.names.${key}`);
    for (const key of ["readyOn", "refundOnItsWay", "request", "answerApplying", "beingSent", "disputeOpen", "disputeLost", "notYet", "atStripeFrom", "atStripe", "heldByApp"]) expect(box, key).toContain(`line.reasons.${key}`);
    expect(box).toContain("box.lastHead");
    for (const made of ["said.ready(", "said.from.calls(", "said.collect(", "said.collectOwnAccount(", "said.collectOwnMoney(", "said.tooLittle(", "said.waiting(", "said.last(", "said.startedByApp(", "line.frame("]) expect(box, made).toContain(made);
    expect(box).not.toContain("EARNINGS_WORDS");
    const page = readFileSync("src/app/host/page.tsx", "utf8");
    // The paragraph about her own money is asked for once, with the moneys of the shares on the page (plans/182, part 14); the apps' door asks the same.
    expect(page).toContain('earned.rulesAbroad(abroad, payWayOf(profile.country) === "host", profile.priceCurrency !== "usd", moneysShown(uncollected))');
    expect(readFileSync("src/lib/app-door/earnings.ts", "utf8")).toContain('said.rulesAbroad(linkedAbroad, linkedOwnAccount, priceMoney !== "usd", moneysShown(earnings))');
    // The paragraph of rules is made for the host's country (plans/78, piece 2a): the page and the app both ask for it.
    expect(page).toContain("earned.rules(feeWordsViewFor(profile.country, asPriceCurrency(profile.priceCurrency)))");
    expect(readFileSync("src/lib/app-door/earnings.ts", "utf8")).toContain("said.rules(feeWordsViewFor(profile.country, asPriceCurrency(profile.priceCurrency)))");
    // Neither reads an English copy any more: the fold's name and what stands in place of the box are the area "payouts"'s, in the reader's language.
    for (const source of [page, readFileSync("src/lib/app-door/earnings.ts", "utf8")]) expect(source).not.toMatch(/EARNINGS_WORDS|PAYOUT_WORDS|earningsRuleLines/);
    for (const read of ["paid.off", "paid.notStarted", "paid.needsProfileApp", "paid.lastKnown", "rulesFold: paid.feesFold"]) expect(readFileSync("src/lib/app-door/earnings.ts", "utf8"), read).toContain(read);
    // Behind its button the rules are short lines, one sentence each, and nothing is left out of them.
    expect(earningsRuleLines()).toEqual([
      "The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request.",
      `The fee is 4.9% plus 30 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 2.9% plus 30 cents.`,
      "A card from outside the United States costs another 1.5%.",
      "In addition, a 25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank.",
    ]);
    expect(earningsRuleLines(feeWordsViewFor("AU")).join(" ")).toBe(earningsRules(feeWordsViewFor("AU")));
    expect(earningsRules()).toBe(EARNINGS_WORDS.rules);
    expect(earningsRules(feeWordsViewFor("US"))).toBe(EARNINGS_WORDS.rules);
    // A host who is paid in her own name (plans/78, piece 2d) reads that Stripe also has to make the money available,
    // and, in place of the paragraph for abroad, where her money is and why each amount is shown twice.
    expect(earningsRules(feeWordsViewFor("AU"))).toContain("and not before Stripe has made it available in your Stripe account. That takes Stripe some days; the day is shown beside each payment that waits for it.");
    // And when a member's month is ready (plans/78, piece 5e). A host of today does not read it: her months are paid call by call.
    expect(earningsRules(feeWordsViewFor("AU"))).toContain("The money for a member's month is ready one day after the month ends at the earliest; its fee is taken once, on the month's payment.");
    expect(EARNINGS_WORDS.rules).not.toContain("member's month");
    expect(earningsRulesAbroad(true, feeWordsViewFor("AU"))).toBe(EARNINGS_WORDS.rulesOwnAccount);
    // (A host in Germany is paid in her own name too since plans/189; the paragraph for abroad is said where there is no such view.)
    expect(earningsRulesAbroad(true, feeWordsViewFor("DE"))).toBe(EARNINGS_WORDS.rulesOwnAccount);
    expect(earningsRulesAbroad(true, undefined)).toBe(EARNINGS_WORDS.rulesAbroad);
    expect(earningsRulesAbroad(false)).toBeNull();
    // (The page asks for it by her price's money, plans/182, part 9: her own money gets the paragraph without an exchange.)
    expect(page).toContain('profile.priceCurrency !== "usd", moneysShown(uncollected))');
    // The second half of piece 2d: the sentence beside her button, the one under the box, and her last collection.
    expect(collectWordsOwnAccount({ ready: "$56.16 (A$84.93)", charge: "$0.25", chargeOwn: "A$0.38", paidOwn: "A$84.55" })).toBe("$56.16 (A$84.93), less the $0.25 payout fee (about A$0.38): about A$84.55 will be paid to your bank from your own Stripe account.");
    expect(readFileSync("src/lib/app-door/earnings.ts", "utf8")).toContain("said.collectOwnAccount(");
    const usd = (cents: number) => "$" + (cents / 100).toFixed(2);
    const paid = { sentCents: 5591, feeCents: 25, checkingCents: 0, checkingFeeCents: 0, unanswered: 0, refusedCents: 0, startedAs: "host" };
    expect(lastCollectionWords({ ...paid, paidOwn: "A$84.55" }, usd)).toBe("A$84.55 paid to your bank from your own Stripe account ($55.91, after the $0.25 payout fee).");
    expect(lastCollectionWords({ ...paid, paidOwn: null }, usd)).toBe("$55.91 sent to your Stripe payout account, after the $0.25 payout fee.");
    // Money had been taken back from her Stripe account before (plans/78, part 3a): these earnings covered it first.
    expect(lastCollectionWords({ ...paid, paidOwn: "A$56.54", keptOwn: "A$28.01" }, usd)).toBe(
      "A$56.54 paid to your bank from your own Stripe account, after the $0.25 payout fee. A further A$28.01 of these earnings covered money that had been taken back from your Stripe account. Together that is $55.91.",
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
      "Nothing went to your bank this time: A$84.55 of these earnings covered money that had been taken back from your Stripe account, after the $0.25 payout fee. That is $55.91.",
    );
    expect(COLLECT_REFUSALS.notAvailable).toBe("Stripe has not made all of this money available yet. Please try again in a few hours.");
    expect(earningsRules(feeWordsViewFor("AU"))).toContain(`on the month's payment. The fee is 5.65% plus 20 cents per paid call: ${APP_NAME}'s fee for hosting is 2%, and the payment company, Stripe, has a payment processing fee of 3.65% plus 20 cents.`);
    const actions = readFileSync("src/app/host/actions.ts", "utf8");
    for (const read of ["said.terms.accepted", "said.refused(refusalSaid(error, language))", "said.terms.notConfirmed"]) expect(actions, read).toContain(read);
    const collect = readFileSync("src/lib/payments/collect.ts", "utf8");
    for (const key of Object.keys(COLLECT_REFUSALS)) expect(collect, key).toContain(`COLLECT_REFUSALS.${key}`);
    // What only the app says is read by no page of the website.
    // (The page's link "My yearly statement" is another sentence, the area "payouts"'s: it is set aside before the page is looked through.)
    // ("Are you sure?" is the apps' question. The website asks "Collect $29.11?" and falls back on it only where the amount is not known to the cent: plans/186.)
    expect(readFileSync("src/app/host/collect-form.tsx", "utf8")).toContain("gets ? say(said.terms.ask, { amount: gets }, language) : said.terms.sure");
    for (const key of ["payoutNotReadyApp", "acceptedApp", "notConfirmedApp", "statement", "showAll", "hideList"]) for (const source of [box, page.replaceAll("paidSaid.statement", ""), actions]) expect(source, key).not.toMatch(new RegExp(`\\.${key}\\b`));
  });

  it("what only the app says", () => {
    // ("Not now" is the app's own small word, and the way to the payout screen is the Hosting screen's row: each stands once.)
    expect([BOX.from.other, BOX.other, APP_WORDS.notNow, HOSTING_FRAME_WORDS.app.payouts]).toEqual(["other earnings", "Other earnings", "Not now", "My payout account"]);
    expect(TERMS.payoutNotReadyApp).toBe("Your payout account at Stripe is not ready yet. Once it is, you can collect this.");
    expect(EARNINGS_REFUSALS.notNow).toBe("Collecting is not possible right now. Please try again in a few minutes.");
    expect(BOX.statement).toBe("Your yearly statement is on the website.");
    expect(TERMS.acceptedApp).toBe("Your collection was accepted. What was sent is shown below.");
    // An older collection on the screen proves nothing about this press: the sentence points at the moment, not at "a collection".
    expect(TERMS.notConfirmedApp).toContain("We could not confirm what happened.");
    expect(TERMS.notConfirmedApp).toContain("if it is from just now");
    expect(TERMS.notConfirmedApp).not.toContain("if a collection is shown");
    // It does not say what the reason is about.
    expect(EARNINGS_REFUSALS.notNow.toLowerCase()).not.toMatch(/disput|bank|refund|owe/);
    // What the app's own screen once typed itself, the server says now.
    expect([TERMS.sure, TERMS.yes]).toEqual(["Are you sure?", "Yes: Collect earnings"]);
    expect([say(BOX.showAll, { lines: 7 }, "en"), say(BOX.showAll, { lines: 1 }, "en"), BOX.hideList]).toEqual(["Show all 7 lines", "Show all 1 line", "Hide the list"]);
  });

  it("the one sentence for a host who changed her country and has earnings ready in two places (plan 83, part 3, piece 3b)", () => {
    // Tom moved from London to Sydney: his London earnings are with Connect, and this collection sends those.
    expect(onePlaceWords(null)).toBe(`Since you changed your country, your earnings are in more than one place. This collection takes only the earnings that ${APP_NAME} holds for you. You can collect the rest separately.`);
    // Mia moved from Sydney to London: her Sydney earnings are in her Australian Stripe account, and this collection pays those out.
    expect(onePlaceWords("Australia")).toBe("Since you changed your country, your earnings are in more than one place. This collection takes only the earnings in your own Stripe account in Australia. You can collect the rest separately.");
  });

  it("the files of sentences the app's door reads hold nothing about a project, a contribution, a diary or a tip: no sentence, no piece, no note", () => {
    for (const path of ["src/lib/payments/earnings-words.ts", "src/lib/payments/earnings-box-words.ts", "src/lib/payments/collect-refusals.ts", "src/lib/payments/earnings-said.ts"]) {
      const file = readFileSync(path, "utf8").toLowerCase();
      for (const word of ["project", "contribut", "diary"]) expect(file, path).not.toContain(word);
      expect(file, path).not.toMatch(/\btip(s|ped|ping)?\b/);
    }
    // Those pieces are the website's alone (the area "earnings-web"), to the letter as its page once typed them.
    expect([1, 2].map((tips) => say(WEB.from.tips, { tips }, "en"))).toEqual(["1 tip", "2 tips"]);
    expect([1, 2].map((contributions) => say(WEB.from.contributions, { contributions }, "en"))).toEqual(["1 contribution", "2 contributions"]);
    expect([WEB.tip, drawn(WEB.tipOn), WEB.contribution, drawn(WEB.contributionTaken), drawn(WEB.contributionTo, { project: "Garden" }), drawn(WEB.contributionToTaken, { project: "Garden" })]).toEqual([
      "Tip for the call",
      "Tip for the call on [t]",
      "Contribution",
      "Contribution, taken [t]",
      "Contribution to “Garden”",
      "Contribution to “Garden”, taken [t]",
    ]);
    // No file of the app's door reads that area, and the apps do not carry it.
    for (const path of ["src/lib/app-door/earnings.ts", "src/lib/app-door/earnings-shown.ts", "src/app/api/app/hosting/earnings/route.ts", "src/app/api/app/hosting/earnings/collect/route.ts", "src/lib/payments/earnings-said.ts", "mobile/src/lib/words.ts"]) {
      const file = readFileSync(path, "utf8");
      expect(file, path).not.toContain("earnings-web");
      expect(file, path).not.toContain("EARNINGS_WEB_WORDS");
    }
    // (The file of functions the door does read takes only the TYPE of those words, which is gone once it is built.)
    expect(readFileSync("src/lib/payments/earnings-lines.ts", "utf8")).toMatch(/import type \{ EarningsWebWords \} from "\.\/earnings-web-words";/);
  });
});
