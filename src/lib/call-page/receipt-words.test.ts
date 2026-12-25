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
import { RECEIPT_WORDS } from "@/lib/home/receipt-words";
import { blanksOf } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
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
    closed: { ...RECEIPT_WORDS.closed, cancelled: "Der Anruf wurde abgesagt." },
  } as unknown as ReceiptSaid["receipt"],
  title: "Zahlung",
  price: "Preis",
  per15: "{price} je 15 Minuten",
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
    expect(ENGLISH_RECEIPT).toEqual({ receipt: RECEIPT_WORDS, title: "Payment", price: "Price", per15: "{price} per 15 minutes", ended: ENDED_WORDS, language: "en" });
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
    for (const [name, sentence] of Object.entries(RECEIPT_WORDS.closed)) expect(written.includes(`note: ${JSON.stringify(sentence)}`) || written.includes(`, ${JSON.stringify(sentence)}, tx`) || written.includes(`?? ${JSON.stringify(sentence)}`), name).toBe(true);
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
    for (const reason of [...Object.values(RECEIPT_WORDS.closed), "Nothing is charged: the host answered the refund request."]) expect(receiptWords(input({}, { status: "closed_uncharged", chargedCents: null, reviewReason: reason })).closedNote).toBe(reason);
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
    expect(paid.rows.map((row) => [row.label, row.value])).toEqual([["Preis", ["$20.00 je 15 Minuten"]], ["Zeit zusammen", ["25:00"]], ["Time the host waited", ["5:00"]], ["Erstattet", ["$5.00"]], ["Gesamt", ["$35.00"]]]);
    expect(paid.refunds).toEqual([{ id: "r1", words: "Die Gastgeberin hat $5.00 erstattet: gesendet" }]);
    expect(receiptWords(input({}, { chargedCents: 1000, recordCents: 3000, loweredBy: "admin" }), made).headline).toBe(`${APP_NAME} hat gesenkt: $10.00 statt $30.00.`);
    // A counted thing takes the form its number has in that language.
    expect(receiptWords(input({ addedMinutes: 1 }), made).title).toBe("Zahlung für 1 weitere Minute");
    expect(receiptWords(input({ addedMinutes: 10 }), made).title).toBe("Zahlung für 10 weitere Minuten");
  });

  it("a stored reason it knows is said in that language; any other is shown as it was stored", () => {
    const closed = (reviewReason: string) => receiptWords(input({}, { status: "closed_uncharged", chargedCents: null, reviewReason }), made).closedNote;
    expect(closed("The call was cancelled.")).toBe("Der Anruf wurde abgesagt.");
    expect(closed("Nothing is charged: the host answered the refund request.")).toBe("Nothing is charged: the host answered the refund request.");
  });

  it("what only a host reads stays English until part 3: the fee, her share, her payout", () => {
    const hers = receiptWords(input({ role: "host" }), made);
    expect(hers.headline).toBe("Von den gebuchten $40.00 wurden $40.00 berechnet.");
    expect(hers.rows.map((row) => row.label)).toEqual(["Preis", "Zeit zusammen", "Time the host waited", "Gesamt", "Stripe's payment processing fee", `${APP_NAME}'s fee for hosting`, "The fee in total", "My share", "Payout"]);
    expect(hers.rows.at(-1)?.value).toEqual(["Not collected yet. Ready to collect from ", { time: "2026-11-22T12:00:00.000Z" }]);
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

  it("what a host earned stays English until part 3, and a call with member time in it until part 4", () => {
    expect(line("host", one())).toBe("You earned $38.04");
    expect(line("host", one(), one({ status: "held", chargedCents: null }, 0))).toBe("You earned $38.04 · More pending");
    expect(line("host", one({ bookedCents: 50, chargedCents: 50, refundedCents: 49 }, 0))).toBe("No earnings after fees");
    const member = one({ kind: "member_call" });
    expect(line("customer", one({ kind: "member_call", refundedCents: 4000 }, 0))).toBe("Membership time returned");
    expect(line("customer", { ...member, payment: { ...member.payment, disputeOpen: true } as Payment })).toBe("Payment disputed");
  });
});
