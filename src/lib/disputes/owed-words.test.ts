import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { byHandWords, disputeEntryWords, disputeOverpaidWords, fellAwayWords, leftoverWords, listEntryWords, lostAtFirstWords, overpaidWords, OWED_WORDS, refundedWords, refundSumWords, standingWords, titleWords, type OwedPart } from "./owed-words";
import { lostWords } from "./takeback-words";
import { APP_NAME } from "@/lib/home/app-name";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const DUE = new Date("2026-12-14T18:00:00.000Z");
const TAKEN = new Date("2026-12-15T09:30:00.000Z");
/** A sentence in parts, as one line: a moment reads as "[2026-12-14T18:00:00.000Z]". */
const flat = (parts: readonly OwedPart[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.day.toISOString()}]`)).join("");
/** A take-back of $12.38 after a refund that only has its notice, to be changed case by case. */
const debt = (over: Record<string, unknown> = {}) => ({
  status: "told",
  amountCents: 1238,
  byHandCents: 0,
  overpaidCents: 0,
  takenAt: null as Date | null,
  dueAt: null as Date | null,
  refundId: "a-refund" as string | null,
  noticeProblemToldAt: null as Date | null,
  leftoverToldAt: null as Date | null,
  repaidCents: null as number | null,
  costBookedCents: 0,
  ...over,
});

describe("money a host owes back, as the website and the app both say it", () => {
  it("the fixed sentences, to the letter", () => {
    expect(OWED_WORDS.listTitle).toBe("Money you owe back, or that was taken back");
    expect([OWED_WORDS.read, OWED_WORDS.readDispute]).toEqual(["Read about this", "Read about this dispute"]);
    expect(OWED_WORDS.fellAwayHead).toBe("This refund did not go through after all.");
    expect([OWED_WORDS.whyRefunded, OWED_WORDS.ourAnswer]).toEqual([`Why ${APP_NAME} decided this refund: `, "Our answer: "]);
    expect(OWED_WORDS.refused).toBe("Stripe could not take it back yet. It is tried again once a day.");
    expect(OWED_WORDS.handHold).toBe(`A person at ${APP_NAME} is checking something about this one. Nothing is taken until they have.`);
    expect(OWED_WORDS.objectLabel).toBe(`If you think this is wrong, tell us why. Nothing is taken until a person at ${APP_NAME} has answered you.`);
    expect(OWED_WORDS.objectButton).toBe("I think this is wrong");
    expect([OWED_WORDS.writeTo, OWED_WORDS.writeToStill]).toEqual(["If you think this is wrong, write to", "If you still think this is wrong, write to"]);
    expect(OWED_WORDS.objectionTaken).toBe(`We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.`);
    expect(OWED_WORDS.notDelivered).toBe("We could not reach you by email about this, so nothing is taken for now. Please check the email address of your account, or write to us.");
    expect([titleWords(true), titleWords(false)]).toEqual(["Money owed back after a refund", "Money owed back after a lost bank dispute"]);
  });

  it("an entry of the list in the earnings box, in every state", () => {
    const told = `$12.38 is owed back: you had collected your share of a payment that ${APP_NAME} then refunded. ${APP_NAME} asks Stripe to take it from your Stripe balance `;
    const object = " If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.";
    expect(flat(listEntryWords(debt({ dueAt: DUE }), money))).toBe(`${told}from [2026-12-14T18:00:00.000Z].${object}`);
    expect(flat(listEntryWords(debt(), money))).toBe(`${told}not before 14 days after our email about it reached you.${object}`);
    expect(flat(listEntryWords(debt({ noticeProblemToldAt: DUE }), money))).toBe(
      `${told}not before 14 days after our email about it reached you. We could not reach you by email about this, so nothing is taken for now; please check the email address of your account.${object}`,
    );
    // After a lost bank dispute, and after our answer to her objection (no way to object is named any more).
    expect(flat(listEntryWords(debt({ refundId: null, status: "answered" }), money))).toBe(
      `$12.38 is owed back: you had collected your share of a payment the customer's bank then took back. ${APP_NAME} asks Stripe to take it from your Stripe balance not before 3 days after our answer to your objection reached you by email.`,
    );
    expect(flat(listEntryWords(debt({ status: "answered", dueAt: DUE }), money))).toBe(`${told}from [2026-12-14T18:00:00.000Z].`);
    expect(flat(listEntryWords(debt({ status: "objected" }), money))).toBe("$12.38 is owed back, and you told us this is wrong. Nothing is taken until we have answered you.");
    expect(flat(listEntryWords(debt({ status: "waiting" }), money))).toBe(`$12.38 is owed back: ${APP_NAME} refunded a payment you had already collected. ${APP_NAME} does not take it by itself; a person at ${APP_NAME} will write to you about it.`);
    expect(flat(listEntryWords(debt({ status: "taking" }), money))).toBe("$12.38 is being taken back now.");
    expect(flat(listEntryWords(debt({ status: "settled" }), money))).toBe(`$12.38 was settled with ${APP_NAME} outside the app. Nothing more is owed for it.`);
  });

  it("an entry that was taken: all that was owed, the day only for what the app itself took, and what comes back to her", () => {
    expect(flat(listEntryWords(debt({ status: "taken", takenAt: TAKEN }), money))).toBe("$12.38 was taken back from your Stripe balance on [2026-12-15T09:30:00.000Z].");
    expect(flat(listEntryWords(debt({ status: "taken", takenAt: TAKEN, amountCents: 738, byHandCents: 500 }), money))).toBe("$12.38 was taken back from your Stripe balance, the last $7.38 on [2026-12-15T09:30:00.000Z].");
    // Paid in full by a reversal a person at Connect made by hand: no day of the app's own.
    expect(flat(listEntryWords(debt({ status: "taken", takenAt: TAKEN, amountCents: 0, byHandCents: 1238 }), money))).toBe("$12.38 was taken back from your Stripe balance.");
    expect(flat(listEntryWords(debt({ status: "taken", takenAt: TAKEN, leftoverToldAt: TAKEN, overpaidCents: 100 }), money))).toBe(
      `$12.38 was taken back from your Stripe balance on [2026-12-15T09:30:00.000Z]. It has since turned out not to be owed: a person at ${APP_NAME} gives it back to you. Another $1.00 was taken on top of it: a person at ${APP_NAME} gives that back to you.`,
    );
    // A moment is handed over as a moment, never as words.
    expect(listEntryWords(debt({ status: "taken", takenAt: TAKEN }), money)).toEqual(["$12.38 was taken back from your Stripe balance", " on ", { day: TAKEN }, "."]);
  });

  it("the page of one take-back after a refund: what was refunded, and the sum with its label for each state", () => {
    const what = "the payment for your call with Ben on Monday, November 23 at 3:00 PM EST";
    expect(refundedWords({ fellAway: false, customerName: "Ben", refunded: "$20.00", what })).toEqual([`${APP_NAME} has given Ben `, { bold: "$20.00" }, ` back for ${what}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`]);
    expect(flat(refundedWords({ fellAway: true, customerName: "Ben", refunded: "$20.00", what }))).toBe(`${APP_NAME} had wanted to give Ben $20.00 back for ${what}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`);

    const refund = { shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238 };
    const lead = "Your share of that payment was $24.76 before this refund and is $12.38 after it. ";
    expect(refundSumWords(debt(), refund, false, money)).toEqual([`${lead}What you owe back: `, { bold: "$12.38" }, "."]);
    expect(flat(refundSumWords(debt({ amountCents: 738, byHandCents: 500 }), refund, false, money))).toBe(`${lead}What you still owe back: $7.38.`);
    expect(flat(refundSumWords(debt({ status: "taken", amountCents: 738, byHandCents: 500 }), refund, false, money))).toBe(`${lead}What you owed back: $12.38.`);
    expect(flat(refundSumWords(debt({ status: "settled" }), refund, false, money))).toBe(`${lead}What you owed back: $12.38.`);
    expect(flat(refundSumWords(debt({ status: "cancelled" }), refund, false, money))).toBe(`${lead}What had been written as owed back: $12.38.`);
    expect(flat(refundSumWords(debt({ status: "taken" }), refund, true, money))).toBe(`${lead}What had been written as owed back: $12.38.`);
    // Less is asked for than her share lost: no more was left of what was really sent.
    expect(flat(refundSumWords(debt({ amountCents: 1000 }), refund, false, money))).toBe(`${lead}What you owe back: $10.00. (It is less than the difference: no more than that is left of what was really sent for this payment.)`);
  });

  it("the page of one take-back after a refund: the smaller paragraphs", () => {
    expect(byHandWords(debt({ byHandCents: 500 }), false, money)).toBe(`$5.00 more was owed and has been taken already, by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(byHandWords(debt({ status: "taken", byHandCents: 500 }), false, money)).toBe(`Of that, $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(byHandWords(debt({ status: "cancelled", byHandCents: 500 }), true, money)).toBe(`Of that, $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(overpaidWords("$1.00")).toBe(`$1.00 was taken from your Stripe balance on top of what you owed. That money is yours: a person at ${APP_NAME} gives it back to you.`);
    expect(fellAwayWords(null)).toBe("Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it.");
    expect(fellAwayWords("$12.38")).toBe(
      `Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it. You had already paid $12.38 back for it. That money is yours: a person at ${APP_NAME} gives it back to you.`,
    );
  });

  it("where a take-back after a refund stands, in every state", () => {
    const stands = (over: Record<string, unknown>, fellAway = false) => flat(standingWords(debt(over), fellAway, money));
    expect(stands({ status: "waiting" })).toBe(`${APP_NAME} does not take this amount by itself. A person at ${APP_NAME} will write to you about how it is settled. Until then nothing is taken.`);
    expect(stands({ dueAt: DUE })).toBe(`From [2026-12-14T18:00:00.000Z], ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`);
    expect(stands({ status: "answered", dueAt: DUE })).toBe(`From [2026-12-14T18:00:00.000Z], ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`);
    expect(stands({})).toBe(`${APP_NAME} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.`);
    expect(stands({ noticeProblemToldAt: DUE })).toBe("We could not confirm that our email about this reached you, so nothing is taken for now. Please check the email address of your account, or write to us.");
    expect(stands({ status: "answered" })).toBe(`We have answered your objection. ${APP_NAME} asks Stripe to take it back, not before 3 days after our answer reached you by email.`);
    expect(stands({ status: "objected" })).toBe("You told us this is wrong. Nothing is taken until we have answered you.");
    expect(stands({ status: "taking" })).toBe("Stripe is being asked to take it back now.");
    expect(stands({ status: "taken", takenAt: TAKEN })).toBe("Taken back from your Stripe balance on [2026-12-15T09:30:00.000Z]. Nothing more is owed for it.");
    expect(stands({ status: "taken", takenAt: TAKEN, amountCents: 738, byHandCents: 500 })).toBe("Taken back from your Stripe balance, the last $7.38 on [2026-12-15T09:30:00.000Z]. Nothing more is owed for it.");
    expect(stands({ status: "taken", takenAt: TAKEN, amountCents: 0, byHandCents: 1238 })).toBe("Paid in full. Nothing more is owed for it.");
    expect(stands({ status: "cancelled" })).toBe("Called off. Nothing is taken, and nothing is owed for it.");
    expect(stands({ status: "settled", repaidCents: 1000, costBookedCents: 238 })).toBe(`Settled outside the app: $10.00 was paid back, and ${APP_NAME} carries the remaining $2.38. Nothing more is owed for it.`);
    expect(stands({ status: "settled", repaidCents: 1238 })).toBe("Settled outside the app: $12.38 was paid back. Nothing more is owed for it.");
    // The refund failed at Stripe after all: the box above says so, and only a settlement still has a sentence here.
    expect(stands({ status: "settled", repaidCents: 1000 }, true)).toBe("It had been settled outside the app: $10.00 was paid back, and the rest was let go.");
    expect(standingWords(debt({ status: "taken", takenAt: TAKEN }), true, money)).toEqual([]);
    expect(standingWords(debt({ status: "cancelled" }), true, money)).toEqual([]);
  });

  it("a take-back on a bank dispute's page: what was first owed, what was taken by hand, and where it stands", () => {
    const entry = (over: Record<string, unknown>) => flat(disputeEntryWords(debt({ refundId: null, ...over }), money));
    expect(disputeEntryWords(debt({ refundId: null, dueAt: DUE }), money)).toEqual([{ bold: "$12.38" }, ": from ", { day: DUE }, `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`]);
    // $12.00 was owed, a person at Connect took $5.00 by hand, $7.00 is left: all three are said.
    expect(entry({ amountCents: 700, byHandCents: 500, dueAt: DUE })).toBe(
      `$12.00 (of which $5.00 was already taken by a person at ${APP_NAME}, and $7.00 is still owed): from [2026-12-14T18:00:00.000Z], ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`,
    );
    expect(entry({})).toBe(`$12.38: ${APP_NAME} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.`);
    expect(entry({ status: "answered" })).toBe(`$12.38: we have answered your objection. ${APP_NAME} asks Stripe to take it back, not before 3 days after our answer reached you by email.`);
    expect(entry({ status: "objected" })).toBe("$12.38: you told us this is wrong. Nothing is taken until we have answered you.");
    expect(entry({ status: "taking" })).toBe("$12.38: Stripe is being asked to take it back now.");
    expect(entry({ status: "taken", takenAt: TAKEN })).toBe("$12.38: taken back on [2026-12-15T09:30:00.000Z].");
    expect(entry({ status: "taken", takenAt: TAKEN, amountCents: 700, byHandCents: 500 })).toBe(`$12.00 (of which $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe): taken back, the last $7.00 on [2026-12-15T09:30:00.000Z].`);
    expect(entry({ status: "taken", takenAt: TAKEN, amountCents: 0, byHandCents: 1238 })).toBe(`$12.38 (of which $12.38 was taken by a reversal a person at ${APP_NAME} made at Stripe): taken back.`);
    expect(entry({ status: "cancelled" })).toBe("$12.38: called off. Nothing is taken.");
    expect(entry({ status: "settled", repaidCents: 1000, costBookedCents: 238 })).toBe(`$12.38: settled outside the app. $10.00 was paid back, and ${APP_NAME} carries the remaining $2.38. Nothing more is owed for it.`);
    expect(entry({ status: "settled", repaidCents: 1000, leftoverToldAt: TAKEN })).toBe("$12.38: it had been settled outside the app. $10.00 was paid back, and the rest was let go.");
    expect(disputeOverpaidWords("$1.00")).toBe(`$1.00 was taken from your Stripe balance on top of this. That money is yours: a person at ${APP_NAME} gives it back to you.`);
    expect(leftoverWords("$12.00")).toBe(`The bank has since let the payment stand. A person at ${APP_NAME} gives the $12.00 you paid back to you again.`);
  });

  it("what only the app says: the place of typed words, and a lost dispute told in the past once the bank decided the other way", () => {
    expect(OWED_WORDS.typedElsewhere).toBe("The reason is in the email we sent you, and on the website.");
    const what = "a payment for Ben's membership with you (month 2)";
    expect(lostWords("Ben", what)).toBe(`The dispute Ben's bank had opened over ${what} is lost: the bank decided for the customer and took the money back from ${APP_NAME}. You had already collected your share of that payment.`);
    expect(lostAtFirstWords("Ben", what)).toBe(`The dispute Ben's bank had opened over ${what} was lost at first: the bank had decided for the customer and taken the money back from ${APP_NAME}. You had already collected your share of that payment.`);
  });

  it("the website's own files read these sentences from here", () => {
    const box = readFileSync("src/app/host/earnings.tsx", "utf8");
    for (const read of ["OWED_WORDS.listTitle", "OWED_WORDS.read ", "OWED_WORDS.readDispute", "listEntryWords("]) expect(box, read).toContain(read);
    const page = readFileSync("src/app/debts/[id]/page.tsx", "utf8");
    for (const key of ["fellAwayHead", "whyRefunded", "ourAnswer", "refused", "handHold", "objectLabel", "objectButton", "writeTo"]) expect(page, key).toContain(`OWED_WORDS.${key}`);
    for (const made of ["titleWords(", "fellAwayWords(", "refundedWords(", "refundSumWords(", "byHandWords(", "overpaidWords(", "standingWords("]) expect(page, made).toContain(made);
    const dispute = readFileSync("src/app/disputes/[id]/page.tsx", "utf8");
    for (const key of ["ourAnswer", "notDelivered", "refused", "objectLabel", "objectButton", "writeToStill"]) expect(dispute, key).toContain(`OWED_WORDS.${key}`);
    for (const made of ["disputeEntryWords(", "disputeOverpaidWords(", "leftoverWords("]) expect(dispute, made).toContain(made);
    for (const actions of ["src/app/debts/[id]/actions.ts", "src/app/disputes/[id]/actions.ts"]) expect(readFileSync(actions, "utf8"), actions).toContain("OWED_WORDS.objectionTaken");
    // What only the app says is read by no page of the website.
    for (const source of [box, page, dispute]) {
      expect(source).not.toContain("OWED_WORDS.typedElsewhere");
      expect(source).not.toContain("lostAtFirstWords(");
    }
  });
});
