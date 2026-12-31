import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Payment } from "@/db/schema";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { ENDED_WORDS } from "@/lib/home/ended-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { RECEIPT_WORDS } from "@/lib/home/receipt-words";
import { blanksOf } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { REPORT_TERMS } from "@/lib/safety/report-sentences";
import { HOST_RECEIPT_WORDS } from "./host-receipt-words";
import { AREAS } from "@/words/areas";
import { ENGLISH_MEMBER_TIME } from "@/lib/membership/time-words";
import { ENGLISH_RECEIPT, moneyLine, receiptWords, type ReceiptInput, type ReceiptSaid } from "./results-words";

const charged = {
  id: "p1",
  kind: "card",
  status: "charged",
  needsReview: false,
  reviewReason: null,
  flaggedAfterCharge: false,
  disputeOpen: false,
  pricePer15Cents: 2000,
  bookedCents: 4000,
  chargedCents: 4000,
  chargeReason: "attendance",
  refundedCents: 0,
  recordCents: null,
  loweredBy: null,
  frozenHostSeconds: 1800,
  frozenTogetherSeconds: 1500,
  cardCountry: "US",
  feePercentBps: 490,
  feeFixedCents: 30,
  feeForeignCardBps: 150,
  sellerCountry: null,
  feeNearCardBps: null,
  transferStatus: "due",
  transferDueAt: new Date("2026-11-22T12:00:00.000Z"),
  transferCents: null,
  payoutFeeCents: null,
  unpaidAt: null,
  originalFeeCents: 196,
  originalHostShareCents: 3804,
  // The 30 minutes it was booked for (plans/194, part 6: a receipt names what the payment was booked for).
  coversFrom: new Date("2026-11-21T16:00:00.000Z"),
  coversUntil: new Date("2026-11-21T16:30:00.000Z"),
} as unknown as Payment;

const input = (over: Partial<ReceiptInput> = {}, payment: Partial<Payment> = {}): ReceiptInput => ({
  payment: { ...charged, ...payment } as Payment,
  role: "customer",
  refunds: [],
  toCard: [],
  monthFrozen: false,
  memberCall: false,
  billing: "host",
  addedMinutes: null,
  waiting: null,
  split: { feeCents: 196, hostShareCents: 3804 },
  ...over,
});
const held = { status: "held", chargedCents: null, chargeReason: null } as Partial<Payment>;
const awaiting = { status: "awaiting_payment", chargedCents: null, chargeReason: null } as Partial<Payment>;
const takeAt = new Date("2026-11-21T17:03:00.000Z");
const time = { time: takeAt.toISOString() };

/**
 * A made-up language, to see that a receipt follows the words it is handed: every sentence turned round, the
 * amount and the moment in another order than English has them.
 */
const made: ReceiptSaid = {
  receipt: {
    ...RECEIPT_WORDS,
    line: { ...RECEIPT_WORDS.line, disputed: "Zahlung angefochten", youOwe: "{amount} sind offen", notPaidYet: "Noch nicht bezahlt", pending: "Zahlung steht aus", refunded: "Erstattet", nothingCharged: "Nichts berechnet" },
    titleMore: "{minutes, plural, one {Zahlung für # weitere Minute} other {Zahlung für # weitere Minuten}}",
    heldYou: "Auf Ihrer Karte sind {amount} vorgemerkt. Berechnet wird nach dem Anruf.",
    heldHost: "Auf der Karte des Kunden sind {amount} vorgemerkt. Berechnet wird nach dem Anruf.",
    chargedOfBooked: "Von den gebuchten {booked} wurden {charged} berechnet.",
    loweredByApp: "{app} hat gesenkt: {charged} statt {record}.",
    toBe: "Am <when></when> werden <b>{amount}</b> berechnet. Vorher wird nichts von der Karte genommen.",
    toBeNothing: "Am <when></when> wird <b>nichts</b> berechnet.",
    timeTogether: "Zeit zusammen",
    total: "Gesamt",
    refundedLabel: "Erstattet",
    refundByHostSent: "Die Gastgeberin hat {amount} erstattet: gesendet",
    closed: { ...RECEIPT_WORDS.closed, cancelled: "Der Anruf wurde abgesagt.", answeredByApp: "Die Anfrage auf Erstattung hat {app} beantwortet: es wird nichts berechnet." },
  } as unknown as ReceiptSaid["receipt"],
  // What only a host reads: turned round too, the figure after its percentage and the country before the rate.
  host: {
    ...HOST_RECEIPT_WORDS,
    earned: "{amount} verdient",
    earnedMore: "{amount} verdient · mehr steht aus",
    noEarnings: "Kein Verdienst nach Gebühren",
    feeStripe: "Stripes Gebühr für die Zahlungsabwicklung",
    feeStripeOutside: "Stripes Gebühr für die Zahlungsabwicklung (Karte nicht aus {country}: darin {percent} %)",
    feeHosting: "Gebühr von {app} für das Hosten",
    myShare: "Mein Anteil",
    payout: "Auszahlung",
    partOfPayment: "{percent} % der Zahlung: {amount}",
    part: "{percent} %: {amount}",
    payoutSentAfterCharge: "Nach {charge} Einzugsgebühr gesendet: {amount}",
    payoutReadyFrom: "Ab <when></when> abholbereit",
  } as unknown as ReceiptSaid["host"],
  title: "Zahlung",
  price: "Preis",
  per15: "{price} je 15 Minuten",
  // "{price} for {length}" turned round, with the length in the same language (plans/194, part 6).
  priceFor: { card: HOST_CARD_WORDS, book: translated(BOOKING_WORDS, { price: [BOOKING_WORDS.price, "{length} für {price}"] }), lengths: translated(LENGTH_WORDS, { minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"] }) },
  // (What a receipt says of a report "Someone else took my call" has its own test: src/lib/safety/safety-words.test.ts.)
  standIn: REPORT_TERMS.standIn,
  ended: { whyWholeYou: "Sie haben den Anruf beendet: die Zeit des Gastgebers im Anruf und der Rest der gebuchten Zeit" as typeof ENDED_WORDS.whyWholeYou, whyWholeCustomer: ENDED_WORDS.whyWholeCustomer },
  language: "de",
};

describe("the words of a receipt (plans/171, piece 2o)", () => {
  it("is sentences only, none of them empty, and an amount of money is always a blank", () => {
    const all = sentencesOf(RECEIPT_WORDS);
    expect(all).toHaveLength(Object.keys(RECEIPT_WORDS).length - 2 + Object.keys(RECEIPT_WORDS.line).length + Object.keys(RECEIPT_WORDS.closed).length);
    for (const one of all) {
      expect(one.english.trim(), one.name).not.toBe("");
      expect(one.english, one.name).not.toMatch(/\$\d/);
      // A date or a clock time is never written into a sentence either: a moment is a mark.
      expect(one.english, one.name).not.toMatch(/\d{4}|\d:\d\d|[AP]M\b/);
    }
  });

  it("is the area \"receipt\", and reads three sentences from where they already stand", () => {
    expect(AREAS.receipt).toBe(RECEIPT_WORDS);
    // (`member`: the receipt of member time, the area "member-receipt": plans/171, part 4, piece 4c.)
    expect(ENGLISH_RECEIPT).toEqual({ receipt: RECEIPT_WORDS, host: HOST_RECEIPT_WORDS, title: "Payment", price: "Price", per15: "{price} per 15 minutes", priceFor: { card: HOST_CARD_WORDS, book: BOOKING_WORDS, lengths: LENGTH_WORDS }, ended: ENDED_WORDS, member: ENGLISH_MEMBER_TIME, standIn: REPORT_TERMS.standIn, language: "en" });
    expect([CALL_WORDS.headPayment, BOOKING_WORDS.priceLabel, HOST_CARD_WORDS.pricePer15]).toEqual(["Payment", "Price", "{price} per 15 minutes"]);
    // Nothing a store forbids in the apps, and nothing about member time (part 4), stands in it.
    for (const one of sentencesOf(RECEIPT_WORDS)) expect(one.english, one.name).not.toMatch(/tip|thank-you|project|diary|contribut|member/i);
  });

  it("each sentence reads in English as the receipt always said it", () => {
    expect(RECEIPT_WORDS).toEqual({
      line: {
        disputed: "Payment disputed",
        underReview: "Under review",
        youOwe: "You owe {amount}",
        notPaidYet: "Not paid yet",
        pending: "Payment pending",
        refunded: "Refunded",
        nothingCharged: "Nothing was charged",
      },
      titleFirstPart: "Payment for the first part of the call",
      titleNextPart: "Payment for the next part of the call",
      titleMore: "{minutes, plural, one {Payment for # more minute} other {Payment for # more minutes}}",
      owedYou: "You owe {amount} for this part of the call: the card payment did not go through. You can pay it on the call's page.",
      owedHost: "The customer's payment of {amount} for this part of the call did not go through. You are paid for it when they pay.",
      partNotChargedYou: "Not charged yet. Your card is charged for the time you were both in this part of the call.",
      partNotChargedHost: "Not charged yet. The customer's card is charged for the time you were both in this part of the call.",
      cardCheckedYou: "Your card is being checked.",
      cardCheckedHost: "The customer's card is being checked.",
      confirmYou: "Waiting for you to confirm your card.",
      confirmHost: "Waiting for the customer to confirm their card.",
      heldReview: "{amount} is held. This call's record needs review, so nothing is charged until the review is decided.",
      heldYou: "{amount} is held on your card. The charge is worked out after the call.",
      heldHost: "{amount} is held on the customer's card. The charge is worked out after the call.",
      nothingCall: "Nothing was charged for this call.",
      nothingExtra: "Nothing was charged for this extra time.",
      nothingPart: "Nothing was charged for this part of the call.",
      loweredByApp: "Charged {charged} of {record}, lowered by {app}.",
      loweredByHost: "Charged {charged} of {record}, lowered by the host.",
      chargedOfHeld: "Charged {charged} of the {booked} held.",
      chargedOfBooked: "Charged {charged} of the {booked} booked.",
      toBe: "To be charged: <b>{amount}</b>, on <when></when>. Nothing is taken from the card before then.",
      toBeAsked: "To be charged: <b>{amount}</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
      toBeDecided: "To be charged: <b>{amount}</b>. The answer to the refund request is being applied.",
      toBeNoDay: "To be charged: <b>{amount}</b>.",
      toBeNothing: "To be charged: <b>nothing</b>, on <when></when>. Nothing is taken from the card before then.",
      toBeNothingAsked: "To be charged: <b>nothing</b>, at the latest on <when></when>, or sooner when the host answers the refund request (the amount can then be lower).",
      toBeNothingDecided: "To be charged: <b>nothing</b>. The answer to the refund request is being applied.",
      toBeNothingNoDay: "To be charged: <b>nothing</b>.",
      amountLater: "The amount is shown here a few minutes after the call, once its record is final.",
      priceByMinute: "{perMinute} a minute",
      why: "Why this amount",
      whyLateCancel: "Cancelled after the free period: the booked price",
      whyReview: "Decided after a review",
      whyForExtra: "{why}, for these extra minutes",
      timeTogether: "Time together",
      hostWaited: "Time the host waited",
      refundedLabel: "Refunded",
      total: "Total",
      recordChanged: "The call's record changed after it was charged. The charge was not changed; it has been flagged for a check.",
      bankDispute: "The customer's bank is disputing this charge.",
      refundByAppSent: "Refund of {amount} by {app}: sent",
      refundByAppFailed: "Refund of {amount} by {app}: did not go through",
      refundByAppProgress: "Refund of {amount} by {app}: in progress",
      refundByHostSent: "Refund of {amount} by the host: sent",
      refundByHostFailed: "Refund of {amount} by the host: did not go through",
      refundByHostProgress: "Refund of {amount} by the host: in progress",
      closed: {
        cancelled: "The call was cancelled.",
        noPayment: "The call ended without a payment.",
        holdRanOut: "The hold ran out before a charge could be made.",
        holdEnded: "The hold ended at Stripe before a charge was made.",
        holdReleased: "The hold was released.",
        noDecision: "No decision was made in time, so the hold was released.",
        notFinal: "The call's record was not final in time, so the hold was released.",
        nothingOwed: "Nothing was owed for this call.",
        nothingOwedPart: "Nothing was owed for this part of the call.",
        moreTimeNotAccepted: "The request for more time was not accepted, so nothing was charged for it.",
        moved: "The call moved to another time.",
        afterReview: "Released after a review. Nothing was charged.",
        answeredByHost: "Nothing is charged: the host answered the refund request.",
        answeredByApp: "Nothing is charged: {app} answered the refund request.",
      },
    });
  });

  it("the twins a customer and a host read differ only in whose card it is, and take the same blanks", () => {
    const W = RECEIPT_WORDS;
    for (const [you, host] of [[W.owedYou, W.owedHost], [W.partNotChargedYou, W.partNotChargedHost], [W.cardCheckedYou, W.cardCheckedHost], [W.confirmYou, W.confirmHost], [W.heldYou, W.heldHost]]) expect(blanksOf(you)).toEqual(blanksOf(host));
    // What is to be charged reads the same with an amount and with "nothing".
    for (const [amount, nothing] of [[W.toBe, W.toBeNothing], [W.toBeAsked, W.toBeNothingAsked], [W.toBeDecided, W.toBeNothingDecided], [W.toBeNoDay, W.toBeNothingNoDay]]) expect(amount.replace("{amount}", "nothing")).toBe(nothing);
  });

  it("a stored reason of a closed payment is one that the code writes down, to the letter", () => {
    const written = ["src/lib/payments/cancel.ts", "src/lib/payments/hold.ts", "src/lib/payments/jobs.ts", "src/lib/payments/pay-after.ts", "src/lib/payments/actions.ts", "src/lib/extend/extend.ts", "src/app/admin/actions.ts"].map((file) => readFileSync(join(process.cwd(), file), "utf8")).join("\n");
    const { answeredByHost, answeredByApp, ...plain } = RECEIPT_WORDS.closed;
    for (const [name, sentence] of Object.entries(plain)) expect(written.includes(`note: ${JSON.stringify(sentence)}`) || written.includes(`, ${JSON.stringify(sentence)}, tx`) || written.includes(`?? ${JSON.stringify(sentence)}`), name).toBe(true);
    // The two about an answered refund request are written down as one line with the name of who answered put in.
    const take = readFileSync(join(process.cwd(), "src/lib/payments/take.ts"), "utf8");
    expect(take).toContain('`Nothing is charged: ${lowered.by === "admin" ? APP_NAME : "the host"} answered the refund request.`');
    expect([answeredByHost, answeredByApp]).toEqual(["Nothing is charged: the host answered the refund request.", "Nothing is charged: {app} answered the refund request."]);
  });
});

describe("a receipt in English, sentence by sentence (plans/171, piece 2o)", () => {
  const headline = (over: Partial<ReceiptInput>, payment: Partial<Payment>) => receiptWords(input(over, payment)).headline;

  it("what waits: a card still to confirm, a card being checked, a call under review", () => {
    expect(headline({}, awaiting)).toBe("Waiting for you to confirm your card.");
    expect(headline({ role: "host" }, awaiting)).toBe("Waiting for the customer to confirm their card.");
    expect(headline({ addedMinutes: 10 }, awaiting)).toBe("Your card is being checked.");
    expect(headline({ addedMinutes: 10, role: "host" }, awaiting)).toBe("The customer's card is being checked.");
    expect(headline({ role: "host" }, { ...awaiting, payAfter: true })).toBe("Not charged yet. The customer's card is charged for the time you were both in this part of the call.");
    expect(headline({}, { ...held, needsReview: true })).toBe("$40.00 is held. This call's record needs review, so nothing is charged until the review is decided.");
  });

  it("what was charged, lowered, or not charged", () => {
    expect(headline({ addedMinutes: 10 }, { status: "closed_uncharged", chargedCents: null })).toBe("Nothing was charged for this extra time.");
    expect(headline({}, { chargedCents: 1000, recordCents: 3000, loweredBy: "admin" })).toBe(`Charged $10.00 of $30.00, lowered by ${APP_NAME}.`);
    expect(headline({ role: "host" }, { chargedCents: 1000, recordCents: 3000, loweredBy: "host" })).toBe("Charged $10.00 of $30.00, lowered by the host.");
    expect(receiptWords(input({ addedMinutes: 5 })).title).toBe("Payment for 5 more minutes");
    expect(receiptWords(input({ addedMinutes: 15 })).title).toBe("Payment for 15 more minutes");
  });

  it("what is still to be taken, in each of its eight readings", () => {
    const toBe = (cents: number, waits: { takeAt: Date | null; decided: boolean; askedFor: boolean }) => receiptWords(input({ waiting: { cents, ...waits } }, held)).toBe;
    const plain = { takeAt, decided: false, askedFor: false };
    expect(toBe(1333, plain)).toEqual(["To be charged: ", { bold: "$13.33" }, ", on ", time, ". Nothing is taken from the card before then."]);
    expect(toBe(0, plain)).toEqual(["To be charged: ", { bold: "nothing" }, ", on ", time, ". Nothing is taken from the card before then."]);
    expect(toBe(1333, { ...plain, askedFor: true })).toEqual(["To be charged: ", { bold: "$13.33" }, ", at the latest on ", time, ", or sooner when the host answers the refund request (the amount can then be lower)."]);
    expect(toBe(0, { ...plain, askedFor: true })).toEqual(["To be charged: ", { bold: "nothing" }, ", at the latest on ", time, ", or sooner when the host answers the refund request (the amount can then be lower)."]);
    expect(toBe(1333, { ...plain, decided: true, askedFor: true })).toEqual(["To be charged: ", { bold: "$13.33" }, ". The answer to the refund request is being applied."]);
    expect(toBe(0, { ...plain, decided: true, askedFor: true })).toEqual(["To be charged: ", { bold: "nothing" }, ". The answer to the refund request is being applied."]);
    expect(toBe(1333, { takeAt: null, decided: false, askedFor: false })).toEqual(["To be charged: ", { bold: "$13.33" }, "."]);
    expect(toBe(0, { takeAt: null, decided: false, askedFor: true })).toEqual(["To be charged: ", { bold: "nothing" }, "."]);
  });

  it("the warnings under the rows, and each way a refund can stand", () => {
    expect(receiptWords(input({}, { flaggedAfterCharge: true, disputeOpen: true })).warnings).toEqual(["The call's record changed after it was charged. The charge was not changed; it has been flagged for a check.", "The customer's bank is disputing this charge."]);
    const refund = (decidedAs: string, status: string) => receiptWords(input({ refunds: [{ id: "r1", amountCents: 500, status, decidedAs }] }, { refundedCents: 500 })).refunds[0].words;
    expect(refund("admin", "done")).toBe(`Refund of $5.00 by ${APP_NAME}: sent`);
    expect(refund("admin", "failed")).toBe(`Refund of $5.00 by ${APP_NAME}: did not go through`);
    expect(refund("admin", "pending")).toBe(`Refund of $5.00 by ${APP_NAME}: in progress`);
    expect(refund("host", "failed")).toBe("Refund of $5.00 by the host: did not go through");
    expect(refund("host", "pending")).toBe("Refund of $5.00 by the host: in progress");
  });

  it("why nothing was charged: each stored reason is said as it was stored", () => {
    for (const reason of [...Object.values(RECEIPT_WORDS.closed).filter((one) => !one.includes("{app}")), `Nothing is charged: ${APP_NAME} answered the refund request.`]) expect(receiptWords(input({}, { status: "closed_uncharged", chargedCents: null, reviewReason: reason })).closedNote).toBe(reason);
  });
});

describe("a receipt in another language (plans/171, piece 2o)", () => {
  it("follows the words it is handed: the amount and the moment stand where that language puts them", () => {
    const waits = receiptWords(input({ waiting: { cents: 1333, takeAt, decided: false, askedFor: false } }, held), made);
    expect(waits.title).toBe("Zahlung");
    expect(waits.headline).toBe("Auf Ihrer Karte sind $40.00 vorgemerkt. Berechnet wird nach dem Anruf.");
    expect(waits.toBe).toEqual(["Am ", time, " werden ", { bold: "$13.33" }, " berechnet. Vorher wird nichts von der Karte genommen."]);
    expect(receiptWords(input({ waiting: { cents: 0, takeAt, decided: false, askedFor: false } }, held), made).toBe).toEqual(["Am ", time, " wird ", { bold: "nichts" }, " berechnet."]);
    const paid = receiptWords(input({ refunds: [{ id: "r1", amountCents: 500, status: "done", decidedAs: "host" }] }, { refundedCents: 500 }), made);
    expect(paid.headline).toBe("Von den gebuchten $40.00 wurden $40.00 berechnet.");
    expect(paid.rows.map((row) => [row.label, row.value])).toEqual([["Preis", ["30 Minuten für $40.00"]], ["Zeit zusammen", ["25:00"]], ["Time the host waited", ["5:00"]], ["Erstattet", ["$5.00"]], ["Gesamt", ["$35.00"]]]);
    expect(paid.refunds).toEqual([{ id: "r1", words: "Die Gastgeberin hat $5.00 erstattet: gesendet" }]);
    expect(receiptWords(input({}, { chargedCents: 1000, recordCents: 3000, loweredBy: "admin" }), made).headline).toBe(`${APP_NAME} hat gesenkt: $10.00 statt $30.00.`);
    // A counted thing takes the form its number has in that language.
    expect(receiptWords(input({ addedMinutes: 1 }), made).title).toBe("Zahlung für 1 weitere Minute");
    expect(receiptWords(input({ addedMinutes: 10 }), made).title).toBe("Zahlung für 10 weitere Minuten");
  });

  it("a stored reason it knows is said in that language; any other is shown as it was stored", () => {
    const closed = (reviewReason: string) => receiptWords(input({}, { status: "closed_uncharged", chargedCents: null, reviewReason }), made).closedNote;
    expect(closed("The call was cancelled.")).toBe("Der Anruf wurde abgesagt.");
    // An answered refund request (part 4): the app's own answer is said in that language, with the app's name where
    // that language puts it; the host's has no translation here, and reads as it was stored.
    expect(closed(`Nothing is charged: ${APP_NAME} answered the refund request.`)).toBe(`Die Anfrage auf Erstattung hat ${APP_NAME} beantwortet: es wird nichts berechnet.`);
    expect(closed("Nothing is charged: the host answered the refund request.")).toBe("Nothing is charged: the host answered the refund request.");
    expect(closed("A reason no sentence knows.")).toBe("A reason no sentence knows.");
  });

  it("what only a host reads follows the words handed too (part 3, piece 3k): the fee, her share, her payout", () => {
    const hers = receiptWords(input({ role: "host" }), made);
    expect(hers.headline).toBe("Von den gebuchten $40.00 wurden $40.00 berechnet.");
    expect(hers.rows.map((row) => [row.label, row.value])).toEqual([
      ["Preis", ["30 Minuten für $40.00"]],
      ["Zeit zusammen", ["25:00"]],
      ["Time the host waited", ["5:00"]],
      ["Gesamt", ["$40.00"]],
      // A number is written as the sentence's language writes it: "2,9" in a German sentence.
      ["Stripes Gebühr für die Zahlungsabwicklung", ["2,9 % der Zahlung: $1.16"]],
      [`Gebühr von ${APP_NAME} für das Hosten`, ["2 %: $0.80"]],
      // A sentence the made-up language did not turn round is the English one.
      ["The fee in total", ["4,9 %: $1.96"]],
      ["Mein Anteil", ["95,1 %: $38.04"]],
      ["Auszahlung", ["Ab ", { time: "2026-11-22T12:00:00.000Z" }, " abholbereit"]],
    ]);
    // A card from outside her home: her home by the name her language has for it, and the rate as it writes numbers.
    const abroad = receiptWords(input({ role: "host" }, { sellerCountry: "AU", cardCountry: "US", feePercentBps: 365, feeForeignCardBps: 185 }), made);
    expect(abroad.rows.map((row) => row.label)).toContain("Stripes Gebühr für die Zahlungsabwicklung (Karte nicht aus Australien: darin 1,85 %)");
    // Her payout, sent: with and without a payout fee.
    expect(receiptWords(input({ role: "host" }, { transferStatus: "sent", transferCents: 3779, payoutFeeCents: 25 }), made).rows.at(-1)?.value).toEqual(["Nach $0.25 Einzugsgebühr gesendet: $37.79"]);
    expect(receiptWords(input({ role: "host" }, { transferStatus: "sent", transferCents: 3804 }), made).rows.at(-1)?.value).toEqual(["Sent $38.04"]);
    // The founder reads the same rows in English, whatever is handed.
    expect(receiptWords(input({ role: "admin" }), made).rows.map((row) => row.label).slice(-5)).toEqual(["Stripe's payment processing fee", `${APP_NAME}'s fee for hosting`, "The fee in total", "Host's share", "Payout"]);
  });

  it("while a host's sentence waits for its translation it is English whole: its number and its country too", () => {
    const waiting: ReceiptSaid = { ...made, host: translated(HOST_RECEIPT_WORDS, {}) };
    const english = (over: Partial<Payment> = {}) => receiptWords(input({ role: "host" }, over)).rows.map((row) => [row.label, row.value]);
    const shown = (over: Partial<Payment> = {}) => receiptWords(input({ role: "host" }, over), waiting).rows.map((row) => [row.label, row.value]);
    for (const over of [{}, { sellerCountry: "AU", cardCountry: "US", feePercentBps: 365, feeForeignCardBps: 185 }, { cardCountry: "FR" }, { transferStatus: "sent", transferCents: 3779, payoutFeeCents: 25 }] as Partial<Payment>[]) {
      expect(shown(over).slice(-5)).toEqual(english(over).slice(-5));
    }
  });

  it("why extra minutes cost what they did after the customer ended the call: the reason follows the sentence it stands in", () => {
    const ended = { chargeReason: "customer_ended" } as Partial<Payment>;
    const why = (given: ReceiptSaid, over: Partial<ReceiptInput> = {}, payment: Partial<Payment> = {}) => receiptWords(input(over, { ...ended, ...payment }), given).rows.find((row) => row.label === "Why this amount")?.value;
    const german = "Sie haben den Anruf beendet: die Zeit des Gastgebers im Anruf und der Rest der gebuchten Zeit";
    const english = "You ended the call: the time the host was in the call, and the rest of the booked time";
    // Drawn alone, the reason is the reader's at once.
    expect(why(made)).toEqual([german]);
    // "{why}, for these extra minutes" still waits (the made-up German has the reason, not this sentence): English, whole.
    expect(why(made, { addedMinutes: 10 })).toEqual([`${english}, for these extra minutes`]);
    // The same on a test server that marks what waits: the marks stand around the whole sentence.
    expect(receiptWords(input({ addedMinutes: 10 }, ended), { ...made, receipt: translated(RECEIPT_WORDS, {}, true) }).rows.map((row) => row.value)).toContainEqual([`‹${english}, for these extra minutes›`]);
    // Once it is translated, the reason inside it is the reader's.
    const done: ReceiptSaid = { ...made, receipt: { ...made.receipt, whyForExtra: "Für diese zusätzlichen Minuten: {why}" } as unknown as ReceiptSaid["receipt"] };
    expect(why(done, { addedMinutes: 10 })).toEqual([`Für diese zusätzlichen Minuten: ${german}`]);
    // A receipt of member time comes by the same line: the same for it, with the member's sentences handed.
    const member = { kind: "member_call" } as Partial<Payment>;
    expect(why({ ...made, member: ENGLISH_MEMBER_TIME }, { memberCall: true, addedMinutes: 10 }, member)).toEqual([`${english}, for these extra minutes`]);
    expect(why({ ...done, member: ENGLISH_MEMBER_TIME }, { memberCall: true, addedMinutes: 10 }, member)).toEqual([`Für diese zusätzlichen Minuten: ${german}`]);
  });

  it("a receipt of member time, every receipt of a member's call, and the founder's own view are English, whole", () => {
    const member = { kind: "member_call" } as Partial<Payment>;
    expect(receiptWords(input({ memberCall: true }, member), made)).toEqual(receiptWords(input({ memberCall: true }, member)));
    expect(receiptWords(input({ memberCall: true, waiting: { cents: 0, takeAt, decided: false, askedFor: false } }, { ...held, ...member }), made).toBe).toEqual(["To be used from the membership: ", { bold: "nothing" }, ", on ", time, ". Nothing is used before then, and what is not used comes back."]);
    // Time added by card to a member's call.
    expect(receiptWords(input({ memberCall: true, addedMinutes: 10 }), made)).toEqual(receiptWords(input({ memberCall: true, addedMinutes: 10 })));
    expect(receiptWords(input({ memberCall: true, addedMinutes: 10 }), made).title).toBe("Payment for 10 more minutes, by card");
    expect(receiptWords(input({ role: "admin" }), made)).toEqual(receiptWords(input({ role: "admin" })));
    expect(receiptWords(input({ role: "admin" }), made).rows.map((row) => row.label)).toContain("Paid by the customer");
  });
});

describe("the one line about a call's money in another language (plans/171, piece 2o)", () => {
  const one = (payment: Partial<Payment> = {}, hostShareCents = 3804, monthFrozen = false) => ({ payment: { ...charged, ...payment } as Payment, hostShareCents, monthFrozen });
  const line = (role: "host" | "customer", ...payments: ReturnType<typeof one>[]) => moneyLine({ role, payments }, made)?.words;
  const unpaid = one({ status: "awaiting_payment", chargedCents: null, unpaidAt: new Date("2026-12-20T12:00:00Z") }, 0);

  it("what both read, and the customer's own, follow the words handed", () => {
    expect(line("customer", one({ disputeOpen: true }))).toBe("Zahlung angefochten");
    expect(line("customer", unpaid)).toBe("$40.00 sind offen");
    expect(line("host", unpaid)).toBe("Noch nicht bezahlt");
    expect(line("host", one({ status: "held", chargedCents: null }, 0))).toBe("Zahlung steht aus");
    expect(line("customer", one({ refundedCents: 4000 }, 0))).toBe("Erstattet");
    expect(line("host", one({ status: "closed_uncharged", chargedCents: null }, 0))).toBe("Nichts berechnet");
    // A sentence the made-up language did not turn round is the English one.
    expect(line("host", one({ status: "held", chargedCents: null, needsReview: true }, 0))).toBe("Under review");
  });

  it("what a host earned follows the words handed (part 3, piece 3k); a call with member time in it is English until part 4", () => {
    expect(line("host", one())).toBe("$38.04 verdient");
    expect(line("host", one(), one({ status: "held", chargedCents: null }, 0))).toBe("$38.04 verdient · mehr steht aus");
    expect(line("host", one({ bookedCents: 50, chargedCents: 50, refundedCents: 49 }, 0))).toBe("Kein Verdienst nach Gebühren");
    // In English, as the line always said it.
    const english = (...payments: ReturnType<typeof one>[]) => moneyLine({ role: "host", payments })?.words;
    expect(english(one())).toBe("You earned $38.04");
    expect(english(one(), one({ status: "held", chargedCents: null }, 0))).toBe("You earned $38.04 · More pending");
    expect(english(one({ bookedCents: 50, chargedCents: 50, refundedCents: 49 }, 0))).toBe("No earnings after fees");
    const member = one({ kind: "member_call" });
    expect(line("customer", one({ kind: "member_call", refundedCents: 4000 }, 0))).toBe("Membership time returned");
    expect(line("customer", { ...member, payment: { ...member.payment, disputeOpen: true } as Payment })).toBe("Payment disputed");
  });
});

describe("what only a host reads of her money (plans/171, part 3, piece 3k)", () => {
  it('is the area "host-receipt": sentences only, an amount of money, a percentage\'s number and a moment always a blank or a mark', () => {
    expect(AREAS["host-receipt"]).toBe(HOST_RECEIPT_WORDS);
    const all = sentencesOf(HOST_RECEIPT_WORDS);
    expect(all).toHaveLength(Object.keys(HOST_RECEIPT_WORDS).length);
    for (const one of all) {
      expect(one.english.trim(), one.name).not.toBe("");
      expect(one.english, one.name).not.toMatch(/\$\d|\d/);
      // Nothing a store forbids in the apps, nothing about a member's month (part 4), and never the founder's "Host's share".
      expect(one.english, one.name).not.toMatch(/tip|thank-you|project|diary|contribut|member|month|Host's|the host/i);
    }
  });

  it("each sentence reads in English as the page after a call always said it", () => {
    expect(HOST_RECEIPT_WORDS).toEqual({
      earned: "You earned {amount}",
      earnedMore: "You earned {amount} · More pending",
      noEarnings: "No earnings after fees",
      feeStripe: "Stripe's payment processing fee",
      feeStripeOutside: "Stripe's payment processing fee (includes {percent}% for a card from outside {country})",
      feeStripeOutsideUs: "Stripe's payment processing fee (includes {percent}% for a card from outside the US)",
      feeStripeEea: "Stripe's payment processing fee (includes {percent}% for a card from the European Economic Area)",
      feeStripeUk: "Stripe's payment processing fee (includes {percent}% for a card from the United Kingdom)",
      feeStripeOutsideEea: "Stripe's payment processing fee (includes {percent}% for a card from outside the European Economic Area)",
      feeHosting: "{app}'s fee for hosting",
      feeTotal: "The fee in total",
      myShare: "My share",
      payout: "Payout",
      rateCents: "{amount} ({percent}% plus {cents, plural, one {# cent} other {# cents}})",
      rateAmount: "{amount} ({percent}% plus {fixed})",
      partOfPayment: "{amount} ({percent}% of the payment)",
      part: "{amount} ({percent}%)",
      payoutSent: "Sent {amount}",
      payoutSentAfterCharge: "Sent {amount} after a {charge} payout fee",
      payoutNothing: "Nothing to pay out",
      payoutWaitsAnswer: "Not collected yet. It waits for your answer to the refund request.",
      payoutReadyFrom: "Not collected yet. Ready to collect from <when></when>",
      payoutNotScheduled: "Not scheduled yet",
    });
  });

  it("no sentence of it stands in another area that is no refusal's", () => {
    const elsewhere = new Set((Object.keys(AREAS) as (keyof typeof AREAS)[]).filter((area) => area !== "host-receipt" && !area.endsWith("-refusals")).flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    // But one: "My share" is also the heading of a column of her yearly statement (piece 3j), which stands there beside
    // the statement's own line that explains it ("My share: what you earned, after refunds…"), so that area keeps its own.
    expect(sentencesOf(HOST_RECEIPT_WORDS).map((one) => one.english).filter((english) => elsewhere.has(english))).toEqual(["My share"]);
    expect(AREAS.statement.columns.shareCents).toBe("My share");
  });

  it("a host's receipt in English, row by row, as it always read", () => {
    const rows = (over: Partial<ReceiptInput> = {}, payment: Partial<Payment> = {}) => receiptWords(input({ role: "host", ...over }, payment)).rows.map((row) => [row.label, row.value]);
    expect(rows().slice(-5)).toEqual([
      ["Stripe's payment processing fee", ["$1.16 (2.9% of the payment)"]],
      [`${APP_NAME}'s fee for hosting`, ["$0.80 (2%)"]],
      ["The fee in total", ["$1.96 (4.9%)"]],
      ["My share", ["$38.04 (95.1%)"]],
      ["Payout", ["Not collected yet. Ready to collect from ", { time: "2026-11-22T12:00:00.000Z" }]],
    ]);
    const label = (payment: Partial<Payment>) => rows({}, payment).at(-5)?.[0];
    expect(label({ cardCountry: "FR" })).toBe("Stripe's payment processing fee (includes 1.5% for a card from outside the US)");
    expect(label({ sellerCountry: "AU", cardCountry: "US", feePercentBps: 365, feeForeignCardBps: 185 })).toBe("Stripe's payment processing fee (includes 1.85% for a card from outside Australia)");
    expect(label({ sellerCountry: "GI", cardCountry: "FR", feePercentBps: 350, feeForeignCardBps: 175, feeNearCardBps: 100 })).toBe("Stripe's payment processing fee (includes 1% for a card from the European Economic Area)");
    // A host in the European Economic Area (plans/189): a card of the Area is a card from home, a UK card has a rate of its own, any other names the Area.
    const belgian = { sellerCountry: "BE", feePercentBps: 350, feeForeignCardBps: 165, feeNearCardBps: 100 };
    expect(label({ ...belgian, cardCountry: "DE" })).toBe("Stripe's payment processing fee");
    expect(label({ ...belgian, cardCountry: "GB" })).toBe("Stripe's payment processing fee (includes 1% for a card from the United Kingdom)");
    expect(label({ ...belgian, cardCountry: "US" })).toBe("Stripe's payment processing fee (includes 1.65% for a card from outside the European Economic Area)");
    // A host in the United Kingdom: only her own country is home, and a card of the Area has the smaller rate.
    expect(label({ sellerCountry: "GB", cardCountry: "FR", feePercentBps: 350, feeForeignCardBps: 165, feeNearCardBps: 100 })).toBe("Stripe's payment processing fee (includes 1% for a card from the European Economic Area)");
    expect(label({ sellerCountry: "GB", cardCountry: "US", feePercentBps: 350, feeForeignCardBps: 165, feeNearCardBps: 100 })).toBe("Stripe's payment processing fee (includes 1.65% for a card from outside the United Kingdom)");
    const payout = (over: Partial<ReceiptInput>, payment: Partial<Payment>) => rows(over, payment).at(-1)?.[1];
    expect(payout({}, { transferStatus: "sent", transferCents: 3804 })).toEqual(["Sent $38.04"]);
    expect(payout({}, { transferStatus: "sent", transferCents: 3779, payoutFeeCents: 25 })).toEqual(["Sent $37.79 after a $0.25 payout fee"]);
    expect(payout({}, { transferStatus: "not_owed" })).toEqual(["Nothing to pay out"]);
    expect(payout({ awaitsAnswer: true }, {})).toEqual(["Not collected yet. It waits for your answer to the refund request."]);
    expect(payout({}, { transferDueAt: null })).toEqual(["Not scheduled yet"]);
    // The founder's view of the same two rows is his own English.
    const founder = receiptWords(input({ role: "admin", awaitsAnswer: true })).rows;
    expect(founder.at(-2)?.label).toBe("Host's share");
    expect(founder.at(-1)?.value).toEqual(["Not collected yet. It waits for the host's answer to the refund request."]);
    // After a full refund nothing was paid: a figure stands without a percentage.
    expect(rows({ split: { feeCents: 0, hostShareCents: 0 } }, { refundedCents: 4000 }).at(-2)).toEqual(["My share", ["$0.00"]]);
  });
});
