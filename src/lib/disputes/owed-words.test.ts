import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only a kind of refusal is made here (the class, never its step): the file it is in opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { APP_NAME } from "@/lib/home/app-name";
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { moneyText } from "@/lib/home/money";
import { Refusal } from "@/lib/home/refusal";
import { sentencesOf, translated, type Translations } from "@/lib/home/translated";
import { COLLECT_REFUSALS, EARNINGS_REFUSALS } from "@/lib/payments/collect-refusals";
import { MoneyError } from "@/lib/payments/operations";
import { AREAS, words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { OWED_TOLD_ENGLISH, owedLines, type OwedTold } from "./owed-lines";
import { OWED_TERMS, OWED_WORDS } from "./owed-words";
import { owedSaidIn } from "./page-said";
import { DISPUTE_WORDS } from "./page-words";
import { OWED_REFUSALS } from "./refusal-words";
import type { OwedPart, Thing } from "./said-parts";
import * as Old from "./testing/old-owed-words";
import { lostWords } from "./testing/old-takeback-words";
import { DISPUTE_WEB_WORDS } from "./web-words";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const DUE = new Date("2026-12-14T18:00:00.000Z");
const TAKEN = new Date("2026-12-15T09:30:00.000Z");
const CALL = new Date("2026-11-23T20:00:00.000Z");
/** A sentence in parts, as one line: a moment reads as "[2026-12-14T18:00:00.000Z]". (The old parts and the new ones read the same way.) */
const flat = (parts: ReadonlyArray<OwedPart | { day: Date }>) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.day.toISOString()}]`)).join("");
/** What of a sentence is stressed, in its order. */
const stressed = (parts: ReadonlyArray<OwedPart | { day: Date }>) => parts.flatMap((part) => (typeof part !== "string" && "bold" in part ? [part.bold] : []));
/** The language each moment of a sentence is to be written in. */
const writtenIn = (parts: readonly OwedPart[]) => parts.flatMap((part) => (typeof part !== "string" && "day" in part ? [part.written] : []));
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

/** English, as the door of the phone apps reads it. */
const said = owedLines(OWED_TOLD_ENGLISH);
/** English with the website's own names for a payment, as the website's pages read it. */
const onWeb = owedLines({ ...OWED_TOLD_ENGLISH, what: { ...OWED_TOLD_ENGLISH.what, web: { said: DISPUTE_WEB_WORDS.what, english: DISPUTE_WEB_WORDS.what } } });

const THING: Thing = { kind: "call", startsAt: CALL, added: false };
const WHAT = "the payment for your call with Ben on [2026-11-23T20:00:00.000Z]";
/** What a payment was called before, as its host read it (src/lib/disputes/record.ts, which still writes it for the emails), with a moment as "[…]". */
const whatBefore = (thing: Thing, customer: string): string => {
  const at = (moment: Date) => `[${moment.toISOString()}]`;
  if (thing.kind === "call") return `the payment for your call with ${customer} on ${at(thing.startsAt)}${thing.added ? " (the time added during the call)" : ""}`;
  if (thing.kind === "month") return `a payment for ${customer}'s membership with you (month ${thing.number})`;
  const what = thing.tip ? `a tip${thing.callStartsAt ? ` for the call on ${at(thing.callStartsAt)}` : ""}` : `a contribution${thing.project ? ` to "${thing.project}"` : ""}`;
  return `${what} from ${customer}`;
};
const THINGS: Thing[] = [
  THING,
  { kind: "call", startsAt: CALL, added: true },
  { kind: "month", number: 2 },
  { kind: "gift", tip: true, callStartsAt: null, project: null },
  { kind: "gift", tip: true, callStartsAt: CALL, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: "Garden" },
];

/** Every state a take-back's row can be in that a sentence looks at: 6,912 rows. */
function everyDebt(): Array<ReturnType<typeof debt>> {
  const all: Array<ReturnType<typeof debt>> = [];
  for (const status of ["told", "answered", "objected", "waiting", "taking", "taken", "settled", "cancelled", "something_new"])
    for (const [amountCents, byHandCents] of [
      [1238, 0],
      [738, 500],
      [0, 1238],
    ])
      for (const dueAt of [null, DUE])
        for (const takenAt of [null, TAKEN])
          for (const refundId of [null, "a-refund"])
            for (const noticeProblemToldAt of [null, DUE])
              for (const leftoverToldAt of [null, TAKEN])
                for (const overpaidCents of [0, 100])
                  for (const repaidCents of [null, 1000])
                    for (const costBookedCents of [0, 238]) all.push(debt({ status, amountCents, byHandCents, dueAt, takenAt, refundId, noticeProblemToldAt, leftoverToldAt, overpaidCents, repaidCents, costBookedCents }));
  return all;
}

describe("money a host owes back, as the website and the app both say it", () => {
  it("the fixed sentences, to the letter", () => {
    expect(said.listTitle).toBe("Money I owe back, or that was taken back");
    expect([said.read, said.readDispute]).toEqual(["Read about this", "Read about this dispute"]);
    expect(said.fellAwayHead).toBe("This refund did not go through after all.");
    expect(said.refused).toBe("Stripe could not take it back yet. It is tried again once a day.");
    expect(said.handHold).toBe(`A person at ${APP_NAME} is checking something about this one. Nothing is taken until they have.`);
    expect(said.objectLabel).toBe(`If you think this is wrong, tell us why. Nothing is taken until a person at ${APP_NAME} has answered you.`);
    expect(said.objectButton).toBe("I think this is wrong");
    expect(said.objectionTaken).toBe(`We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.`);
    expect(said.notDelivered).toBe("We could not reach you by email about this, so nothing is taken for now. Please check the email address of your account, or write to us.");
    expect([said.title(true), said.title(false)]).toEqual(["Money owed back after a refund", "Money owed back after a lost bank dispute"]);
    // As before, to the letter.
    const before = Old.OWED_WORDS;
    expect([said.listTitle, said.read, said.readDispute, said.fellAwayHead, said.refused, said.handHold, said.objectLabel, said.objectButton, said.objectionTaken, said.notDelivered]).toEqual([
      before.listTitle,
      before.read,
      before.readDispute,
      before.fellAwayHead,
      before.refused,
      before.handHold,
      before.objectLabel,
      before.objectButton,
      before.objectionTaken,
      before.notDelivered,
    ]);
    expect([said.title(true), said.title(false)]).toEqual([Old.titleWords(true), Old.titleWords(false)]);
  });

  it("the lines that end in what a person typed, and the two with the support address", () => {
    // The reason, the answer and her own objection stand in the blank of their sentence, as they were typed.
    expect([said.whyRefunded("The call never began."), said.ourAnswer("We looked again."), said.whatIWrote("I was there.")]).toEqual([`Why ${APP_NAME} decided this refund: The call never began.`, "Our answer: We looked again.", "What I wrote: I was there."]);
    expect(said.whyRefunded("x")).toBe(`${Old.OWED_WORDS.whyRefunded}x`);
    expect(said.ourAnswer("x")).toBe(`${Old.OWED_WORDS.ourAnswer}x`);
    // What a person typed is never read as a sentence: a brace or a mark in it stays the letters it is.
    expect(said.whatIWrote("{app} <b>no</b> {count, plural, one {x} other {y}}")).toBe("What I wrote: {app} <b>no</b> {count, plural, one {x} other {y}}");
    expect(said.whyRefunded("{reason} {app}")).toBe(`Why ${APP_NAME} decided this refund: {reason} {app}`);
    // In the phone app the sentence that stands in the place of what was typed.
    expect([said.whyRefundedElsewhere(), said.ourAnswerElsewhere()]).toEqual([`Why ${APP_NAME} decided this refund: The reason is in the email we sent you, and on the website.`, "Our answer: The reason is in the email we sent you, and on the website."]);
    expect([said.whyRefundedElsewhere(), said.ourAnswerElsewhere()]).toEqual([`${Old.OWED_WORDS.whyRefunded}${Old.OWED_WORDS.typedElsewhere}`, `${Old.OWED_WORDS.ourAnswer}${Old.OWED_WORDS.typedElsewhere}`]);
    // On the website a reason that is gone (cleared when an account was cleaned up) leaves the label alone, as it always did: never the app's sentence, never the word "null".
    expect(said.whyRefunded(null)).toBe(`Why ${APP_NAME} decided this refund: `);
    expect(said.whyRefunded(null)).toBe(Old.OWED_WORDS.whyRefunded);
    expect(said.whyRefunded("")).toBe(Old.OWED_WORDS.whyRefunded);
    // The address stands inside the sentence, where the website makes it a link.
    expect([said.writeTo("help@example.com"), said.writeToStill("help@example.com")]).toEqual(["If you think this is wrong, write to <mail>help@example.com</mail>.", "If you still think this is wrong, write to <mail>help@example.com</mail>."]);
    expect(said.writeTo("help@example.com").replace(/<\/?mail>/g, "")).toBe(`${Old.OWED_WORDS.writeTo} help@example.com.`);
    expect(said.writeToStill("help@example.com").replace(/<\/?mail>/g, "")).toBe(`${Old.OWED_WORDS.writeToStill} help@example.com.`);
  });

  it("an entry of the list in the earnings box, in every state", () => {
    const told = `$12.38 is owed back: you had collected your share of a payment that ${APP_NAME} then refunded. ${APP_NAME} asks Stripe to take it from your Stripe balance `;
    const object = " If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.";
    expect(flat(said.listEntry(debt({ dueAt: DUE }), money))).toBe(`${told}from [2026-12-14T18:00:00.000Z].${object}`);
    expect(flat(said.listEntry(debt(), money))).toBe(`${told}not before 14 days after our email about it reached you.${object}`);
    expect(flat(said.listEntry(debt({ noticeProblemToldAt: DUE }), money))).toBe(
      `${told}not before 14 days after our email about it reached you. We could not reach you by email about this, so nothing is taken for now; please check the email address of your account.${object}`,
    );
    // After a lost bank dispute, and after our answer to her objection (no way to object is named any more).
    expect(flat(said.listEntry(debt({ refundId: null, status: "answered" }), money))).toBe(
      `$12.38 is owed back: you had collected your share of a payment the customer's bank then took back. ${APP_NAME} asks Stripe to take it from your Stripe balance not before 3 days after our answer to your objection reached you by email.`,
    );
    expect(flat(said.listEntry(debt({ status: "answered", dueAt: DUE }), money))).toBe(`${told}from [2026-12-14T18:00:00.000Z].`);
    expect(flat(said.listEntry(debt({ status: "objected" }), money))).toBe("$12.38 is owed back, and you told us this is wrong. Nothing is taken until we have answered you.");
    expect(flat(said.listEntry(debt({ status: "waiting" }), money))).toBe(`$12.38 is owed back: ${APP_NAME} refunded a payment you had already collected. ${APP_NAME} does not take it by itself; a person at ${APP_NAME} will write to you about it.`);
    expect(flat(said.listEntry(debt({ status: "taking" }), money))).toBe("$12.38 is being taken back now.");
    expect(flat(said.listEntry(debt({ status: "settled" }), money))).toBe(`$12.38 was settled with ${APP_NAME} outside the app. Nothing more is owed for it.`);
  });

  it("an entry that was taken: all that was owed, the day only for what the app itself took, and what comes back to her", () => {
    expect(flat(said.listEntry(debt({ status: "taken", takenAt: TAKEN }), money))).toBe("$12.38 was taken back from your Stripe balance on [2026-12-15T09:30:00.000Z].");
    expect(flat(said.listEntry(debt({ status: "taken", takenAt: TAKEN, amountCents: 738, byHandCents: 500 }), money))).toBe("$12.38 was taken back from your Stripe balance, the last $7.38 on [2026-12-15T09:30:00.000Z].");
    // Paid in full by a reversal a person at Connect made by hand: no day of the app's own.
    expect(flat(said.listEntry(debt({ status: "taken", takenAt: TAKEN, amountCents: 0, byHandCents: 1238 }), money))).toBe("$12.38 was taken back from your Stripe balance.");
    expect(flat(said.listEntry(debt({ status: "taken", takenAt: TAKEN, leftoverToldAt: TAKEN, overpaidCents: 100 }), money))).toBe(
      `$12.38 was taken back from your Stripe balance on [2026-12-15T09:30:00.000Z]. It has since turned out not to be owed: a person at ${APP_NAME} gives it back to you. Another $1.00 was taken on top of it: a person at ${APP_NAME} gives that back to you.`,
    );
    // A moment is handed over as a moment, never as words, with the language of its sentence.
    expect(said.listEntry(debt({ status: "taken", takenAt: TAKEN }), money)).toEqual(["$12.38 was taken back from your Stripe balance on ", { day: TAKEN, written: "en" }, "."]);
  });

  it("the page of one take-back after a refund: what was refunded, and the sum with its label for each state", () => {
    expect(said.refunded({ fellAway: false, customer: "Ben", refunded: "$20.00", what: THING })).toEqual([
      `${APP_NAME} has given Ben `,
      { bold: "$20.00" },
      " back for ",
      "the payment for your call with Ben on ",
      { day: CALL, written: "en" },
      `. You had already collected your share of that payment, so the money came from ${APP_NAME}.`,
    ]);
    expect(flat(said.refunded({ fellAway: true, customer: "Ben", refunded: "$20.00", what: THING }))).toBe(`${APP_NAME} had wanted to give Ben $20.00 back for ${WHAT}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`);

    const refund = { shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238 };
    const lead = "Your share of that payment was $24.76 before this refund and is $12.38 after it. ";
    expect(said.refundSum(debt(), refund, false, money)).toEqual(["Your share of that payment was $24.76 before this refund and is $12.38 after it.", " ", "What I owe back: ", { bold: "$12.38" }, "."]);
    expect(flat(said.refundSum(debt({ amountCents: 738, byHandCents: 500 }), refund, false, money))).toBe(`${lead}What I still owe back: $7.38.`);
    expect(flat(said.refundSum(debt({ status: "taken", amountCents: 738, byHandCents: 500 }), refund, false, money))).toBe(`${lead}What I owed back: $12.38.`);
    expect(flat(said.refundSum(debt({ status: "settled" }), refund, false, money))).toBe(`${lead}What I owed back: $12.38.`);
    expect(flat(said.refundSum(debt({ status: "cancelled" }), refund, false, money))).toBe(`${lead}What had been written as owed back: $12.38.`);
    expect(flat(said.refundSum(debt({ status: "taken" }), refund, true, money))).toBe(`${lead}What had been written as owed back: $12.38.`);
    // Less is asked for than her share lost: no more was left of what was really sent.
    expect(flat(said.refundSum(debt({ amountCents: 1000 }), refund, false, money))).toBe(`${lead}What I owe back: $10.00. (It is less than the difference: no more than that is left of what was really sent for this payment.)`);
  });

  it("what was refunded reads as it did before, for every kind of payment, with a name and without one", () => {
    for (const thing of THINGS) {
      for (const fellAway of [true, false]) {
        for (const customer of ["Ben", null]) {
          const name = customer ?? "the customer";
          const before = Old.refundedWords({ fellAway, customerName: name, refunded: "$20.00", what: whatBefore(thing, name) });
          const now = onWeb.refunded({ fellAway, customer, refunded: "$20.00", what: thing });
          expect(flat(now), JSON.stringify({ thing, fellAway, customer })).toBe(flat(before));
          expect(stressed(now)).toEqual(stressed(before));
        }
      }
    }
    // The door hands no names of the website's own: money the apps never show would read "a payment" there.
    expect(flat(said.refunded({ fellAway: false, customer: "Ben", refunded: "$20.00", what: THINGS[3] }))).toBe(`${APP_NAME} has given Ben $20.00 back for a payment. You had already collected your share of that payment, so the money came from ${APP_NAME}.`);
  });

  it("the page of one take-back after a refund: the smaller paragraphs", () => {
    expect(said.byHand(debt({ byHandCents: 500 }), false, money)).toBe(`$5.00 more was owed and has been taken already, by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(said.byHand(debt({ status: "taken", byHandCents: 500 }), false, money)).toBe(`Of that, $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(said.byHand(debt({ status: "cancelled", byHandCents: 500 }), true, money)).toBe(`Of that, $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(said.overpaid("$1.00")).toBe(`$1.00 was taken from your Stripe balance on top of what you owed. That money is yours: a person at ${APP_NAME} gives it back to you.`);
    expect(said.fellAway(null)).toBe("Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it.");
    expect(said.fellAway("$12.38")).toBe(
      `Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it. You had already paid $12.38 back for it. That money is yours: a person at ${APP_NAME} gives it back to you.`,
    );
    expect([said.overpaid("$1.00"), said.fellAway(null), said.fellAway("$12.38")]).toEqual([Old.overpaidWords("$1.00"), Old.fellAwayWords(null), Old.fellAwayWords("$12.38")]);
  });

  it("where a take-back after a refund stands, in every state", () => {
    const stands = (over: Record<string, unknown>, fellAway = false) => flat(said.standing(debt(over), fellAway, money));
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
    expect(said.standing(debt({ status: "taken", takenAt: TAKEN }), true, money)).toEqual([]);
    expect(said.standing(debt({ status: "cancelled" }), true, money)).toEqual([]);
  });

  it("a take-back on a bank dispute's page: what was first owed, what was taken by hand, and where it stands", () => {
    const entry = (over: Record<string, unknown>) => flat(said.disputeEntry(debt({ refundId: null, ...over }), money));
    expect(said.disputeEntry(debt({ refundId: null, dueAt: DUE }), money)).toEqual([{ bold: "$12.38" }, ": from ", { day: DUE, written: "en" }, `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`]);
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
    expect(said.disputeOverpaid("$1.00")).toBe(`$1.00 was taken from your Stripe balance on top of this. That money is yours: a person at ${APP_NAME} gives it back to you.`);
    expect(said.leftover("$12.00")).toBe(`The bank has since let the payment stand. A person at ${APP_NAME} gives the $12.00 you paid back to you again.`);
    expect([said.disputeOverpaid("$1.00"), said.leftover("$12.00")]).toEqual([Old.disputeOverpaidWords("$1.00"), Old.leftoverWords("$12.00")]);
  });

  it("every line reads as it did before it was made of whole sentences: each state of a take-back, to the letter", () => {
    const refunds = [
      { shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238 },
      { shareBeforeCents: null, shareAfterCents: null, hostOwesCents: 2000 },
    ];
    let compared = 0;
    for (const one of everyDebt()) {
      const about = JSON.stringify(one);
      const list = [said.listEntry(one, money), Old.listEntryWords(one, money)];
      const entry = [said.disputeEntry(one, money), Old.disputeEntryWords(one, money)];
      for (const [now, before] of [list, entry]) {
        if (flat(now) !== flat(before)) expect(flat(now), about).toBe(flat(before));
        // The same words are stressed, and the same moments are handed over, in the same order.
        if (stressed(now).join("|") !== stressed(before).join("|")) expect(stressed(now), about).toEqual(stressed(before));
        compared++;
      }
      for (const fellAway of [true, false]) {
        const standing = [said.standing(one, fellAway, money), Old.standingWords(one, fellAway, money)];
        if (flat(standing[0]) !== flat(standing[1])) expect(flat(standing[0]), `${about} ${fellAway}`).toBe(flat(standing[1]));
        if (said.byHand(one, fellAway, money) !== Old.byHandWords(one, fellAway, money)) expect(said.byHand(one, fellAway, money), `${about} ${fellAway}`).toBe(Old.byHandWords(one, fellAway, money));
        for (const refund of refunds) {
          const sum = [said.refundSum(one, refund, fellAway, money), Old.refundSumWords(one, refund, fellAway, money)];
          if (flat(sum[0]) !== flat(sum[1])) expect(flat(sum[0]), `${about} ${fellAway}`).toBe(flat(sum[1]));
          if (stressed(sum[0]).join("|") !== stressed(sum[1]).join("|")) expect(stressed(sum[0]), `${about} ${fellAway}`).toEqual(stressed(sum[1]));
          compared++;
        }
        compared += 2;
      }
    }
    expect(compared).toBe(6_912 * (2 + 2 * (2 + 2)));
  });

  it("what only the app says: the place of typed words, and a lost dispute told in the past once the bank decided the other way", () => {
    // The sentence in the place of typed words stands once, in the area "host-profile", and is read from there.
    const elsewhere = "The reason is in the email we sent you, and on the website.";
    expect([OWED_TOLD_ENGLISH.typedElsewhere, HOST_PROFILE_WORDS.reasonElsewhere]).toEqual([elsewhere, elsewhere]);
    expect(OWED_WORDS).not.toHaveProperty("typedElsewhere");
    expect(Object.entries(AREAS).flatMap(([area, sentences]) => (sentencesOf(sentences).some((one) => one.english === elsewhere) ? [area] : []))).toEqual(["host-profile"]);
    const month: Thing = { kind: "month", number: 2 };
    const what = "a payment for Ben's membership with you (month 2)";
    expect(flat(said.lost("Ben", month))).toBe(`The dispute Ben's bank had opened over ${what} is lost: the bank decided for the customer and took the money back from ${APP_NAME}. You had already collected your share of that payment.`);
    expect(flat(said.lostAtFirst("Ben", month))).toBe(`The dispute Ben's bank had opened over ${what} was lost at first: the bank had decided for the customer and taken the money back from ${APP_NAME}. You had already collected your share of that payment.`);
    // The first is the opening of the notice she was sent, which reads this very sentence since part 5 (./takeback-words.ts): it is the English the notice had before, for every payment.
    for (const thing of THINGS) {
      for (const customer of ["Ben", null]) {
        const name = customer ?? "the customer";
        expect(flat(onWeb.lost(customer, thing)), JSON.stringify(thing)).toBe(lostWords(name, whatBefore(thing, name)));
        expect(flat(onWeb.lostAtFirst(customer, thing)), JSON.stringify(thing)).toBe(Old.lostAtFirstWords(name, whatBefore(thing, name)));
      }
    }
  });
});

describe("money a host owes back in another language", () => {
  /** A made-up translation: the words stand in another order. */
  const pairs = (english: unknown, made: Record<string, string>): Translations => Object.fromEntries(sentencesOf(english).flatMap((one) => (made[one.name] ? [[one.name, [one.english, made[one.name]] as const]] : [])));
  const WORDS_XX = translated(
    OWED_WORDS,
    pairs(OWED_WORDS, {
      "list.takenLastOn": "Am <when></when> wurden die letzten {last} von {amount} zurückgenommen.",
      "list.owedAfterRefund": "{amount} sind zurückzuzahlen ({app}).",
      refunded: "Für <what></what> hat {app} <b>{amount}</b> an {customer} zurückgegeben.",
      oweNow: "<b>{amount}</b>: das schulde ich.",
      shares: "Vorher {before}, nachher {after}.",
      "first.byHand": "<b>{amount}</b> (davon {byHand} von Hand, {app})",
      "entry.takenLastOn": "Am <when></when> die letzten {last}: <first></first>.",
      "entry.taking": "Wird jetzt geholt: <first></first>.",
      ourAnswer: "Unsere Antwort: {answer}",
      lost: "Verloren ({app}): der Streit der Bank von {customer} über <what></what>.",
    }),
    false,
  );
  const TERMS_XX = translated(OWED_TERMS, pairs(OWED_TERMS, { "list.takeFrom": "Ab <when></when> bittet {app} Stripe darum.", "entry.takeFrom": "Ab <when></when>: <first></first> ({app})." }), false);
  const WHAT_XX = translated(DISPUTE_WORDS, pairs(DISPUTE_WORDS, { "what.call": "die Zahlung vom <when></when> für Ihren Anruf mit {customer}" }), false).what;
  const told: OwedTold = { language: "de", words: WORDS_XX, terms: TERMS_XX, what: { said: WHAT_XX, english: DISPUTE_WORDS.what }, theCustomer: "der Kunde", typedElsewhere: "Der Grund steht in der E-Mail." };
  const xx = owedLines(told);
  const refund = { shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238 };

  it("a translated sentence stands in its own order, and its moment is written in its language", () => {
    expect(xx.listEntry(debt({ status: "taken", takenAt: TAKEN, amountCents: 738, byHandCents: 500 }), money)).toEqual(["Am ", { day: TAKEN, written: "de" }, " wurden die letzten $7.38 von $12.38 zurückgenommen."]);
    const refunded = xx.refunded({ fellAway: false, customer: "Ben", refunded: "$20.00", what: THING });
    expect(flat(refunded)).toBe(`Für die Zahlung vom [2026-11-23T20:00:00.000Z] für Ihren Anruf mit Ben hat ${APP_NAME} $20.00 an Ben zurückgegeben.`);
    expect([stressed(refunded), writtenIn(refunded)]).toEqual([["$20.00"], ["de"]]);
    expect(xx.refundSum(debt(), refund, false, money)).toEqual(["Vorher $24.76, nachher $12.38.", " ", { bold: "$12.38" }, ": das schulde ich."]);
    // What was first owed stands where the entry's sentence puts it.
    expect(flat(xx.disputeEntry(debt({ refundId: null, status: "taking" }), money))).toBe("Wird jetzt geholt: $12.38.");
    expect(flat(xx.disputeEntry(debt({ refundId: null, status: "taken", takenAt: TAKEN, amountCents: 700, byHandCents: 500 }), money))).toBe(`Am [2026-12-15T09:30:00.000Z] die letzten $7.00: $12.00 (davon $5.00 von Hand, ${APP_NAME}).`);
    expect(xx.disputeEntry(debt({ refundId: null, dueAt: DUE }), money)).toEqual(["Ab ", { day: DUE, written: "de" }, ": ", { bold: "$12.38" }, ` (${APP_NAME}).`]);
    expect(flat(xx.lost("Ben", THING))).toBe(`Verloren (${APP_NAME}): der Streit der Bank von Ben über die Zahlung vom [2026-11-23T20:00:00.000Z] für Ihren Anruf mit Ben.`);
    expect(xx.ourAnswerElsewhere()).toBe("Unsere Antwort: Der Grund steht in der E-Mail.");
    expect(xx.ourAnswer("We looked again.")).toBe("Unsere Antwort: We looked again.");
  });

  it("each sentence of a line follows its own translation; a sentence and what stands inside it are written in one language", () => {
    // Two whole sentences one after the other: the first is translated, the second waits. Each moment follows its own sentence.
    const entry = xx.listEntry(debt({ dueAt: DUE }), money);
    expect(flat(entry)).toBe(`$12.38 sind zurückzuzahlen (${APP_NAME}). Ab [2026-12-14T18:00:00.000Z] bittet ${APP_NAME} Stripe darum. If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.`);
    expect(writtenIn(entry)).toEqual(["de"]);
    const waits = xx.listEntry(debt({ status: "taken", takenAt: TAKEN }), money);
    expect([flat(waits), writtenIn(waits)]).toEqual(["$12.38 was taken back from your Stripe balance on [2026-12-15T09:30:00.000Z].", ["en"]]);
    // A sentence with a payment's name inside it: English for both while either waits.
    const added = xx.refunded({ fellAway: false, customer: "Ben", refunded: "$20.00", what: { kind: "call", startsAt: CALL, added: true } });
    expect(flat(added)).toBe(`${APP_NAME} has given Ben $20.00 back for the payment for your call with Ben on [2026-11-23T20:00:00.000Z] (the time added during the call). You had already collected your share of that payment, so the money came from ${APP_NAME}.`);
    expect(writtenIn(added)).toEqual(["en"]);
    expect(flat(xx.refunded({ fellAway: true, customer: null, refunded: "$20.00", what: THING }))).toBe(
      `${APP_NAME} had wanted to give the customer $20.00 back for the payment for your call with the customer on [2026-11-23T20:00:00.000Z]. You had already collected your share of that payment, so the money came from ${APP_NAME}.`,
    );
    // An entry whose sentence is translated while what was first owed is not (and the other way round): English for both.
    expect(flat(xx.disputeEntry(debt({ refundId: null, dueAt: DUE, amountCents: 700, byHandCents: 500 }), money))).toBe(
      `$12.00 (of which $5.00 was already taken by a person at ${APP_NAME}, and $7.00 is still owed): from [2026-12-14T18:00:00.000Z], ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`,
    );
    expect(flat(xx.disputeEntry(debt({ refundId: null, status: "cancelled", amountCents: 700, byHandCents: 500 }), money))).toBe(`$12.00 (of which $5.00 was taken by a reversal a person at ${APP_NAME} made at Stripe): called off. Nothing is taken.`);
    // The line that ends in the sentence standing for typed words: English for both while its frame waits.
    expect(xx.whyRefundedElsewhere()).toBe(`Why ${APP_NAME} decided this refund: The reason is in the email we sent you, and on the website.`);
    // The other way round (the frame is translated, the sentence standing for typed words waits): English for both as well.
    expect(owedLines({ ...told, typedElsewhere: HOST_PROFILE_WORDS.reasonElsewhere }).ourAnswerElsewhere()).toBe("Our answer: The reason is in the email we sent you, and on the website.");
    // On the website a reason that is gone leaves the label alone, in whatever language the label stands.
    expect([xx.whyRefunded(null), xx.ourAnswer("")]).toEqual([`Why ${APP_NAME} decided this refund: `, "Unsere Antwort: "]);
  });

  it("a test server that marks what waits shows each sentence whole between its marks", () => {
    const marked = owedLines({ language: "de", words: translated(OWED_WORDS, {}, true), terms: translated(OWED_TERMS, {}, true), what: { said: translated(DISPUTE_WORDS, {}, true).what, english: DISPUTE_WORDS.what }, theCustomer: translated(CALL_WORDS, {}, true).theCustomer, typedElsewhere: translated(HOST_PROFILE_WORDS, {}, true).reasonElsewhere });
    // Both wait: the reader's words are read, so each sentence shows its own marks.
    expect(marked.ourAnswerElsewhere()).toBe("‹Our answer: ‹The reason is in the email we sent you, and on the website.››");
    expect(flat(marked.listEntry(debt({ dueAt: DUE }), money))).toBe(
      `‹$12.38 is owed back: you had collected your share of a payment that ${APP_NAME} then refunded.› ‹${APP_NAME} asks Stripe to take it from your Stripe balance from [2026-12-14T18:00:00.000Z].› ‹If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you.›`,
    );
    expect(writtenIn(marked.listEntry(debt({ dueAt: DUE }), money))).toEqual(["en"]);
    expect(flat(marked.disputeEntry(debt({ refundId: null, status: "taking" }), money))).toBe("‹$12.38: Stripe is being asked to take it back now.›");
  });

  it("the server's reader hands the reader's words", () => {
    expect(flat(owedSaidIn("en").listEntry(debt({ status: "taking" }), money))).toBe("$12.38 is being taken back now.");
    expect(flat(owedSaidIn("de").listEntry(debt({ status: "taking" }), money)).replace(/[‹›]/g, "")).toBe("$12.38 is being taken back now.");
    const gift: Thing = { kind: "gift", tip: false, callStartsAt: null, project: "Garden" };
    expect(flat(owedSaidIn("en", true).lost("Ben", gift))).toContain('opened over a contribution to "Garden" from Ben is lost');
    expect(flat(owedSaidIn("en").lost("Ben", gift))).toContain("opened over a payment is lost");
  });
});

describe("where the sentences about money owed back stand", () => {
  const source = (path: string) => readFileSync(path, "utf8");

  it("what is taken, from when, and the way to object stand in an area of their own, for the lawyer", () => {
    expect(AREAS.owed).toBe(OWED_WORDS);
    expect(AREAS["owed-terms"]).toBe(OWED_TERMS);
    expect(Object.keys(OWED_TERMS)).toEqual(["list", "stands", "entry", "notDelivered", "handHold", "objectLabel", "objectButton", "objectionTaken", "writeTo", "writeToStill"]);
    // Every sentence that says when something is taken, or that nothing is taken, is one of them.
    for (const { name, english } of sentencesOf(OWED_WORDS)) expect(english, name).not.toMatch(/asks Stripe to take|[Nn]othing is taken (until|for now|then)|Until then nothing is taken|not before \d+ days/);
    const plain = sentencesOf(OWED_WORDS).map((one) => one.english);
    for (const { english } of sentencesOf(OWED_TERMS)) expect(plain).not.toContain(english);
  });

  it("the website's own files read these sentences from here", () => {
    const box = source("src/app/host/earnings.tsx");
    for (const read of ["owedSaidIn(language)", "owed.listTitle", "owed.read ", "owed.readDispute", "owed.listEntry("]) expect(box, read).toContain(read);
    const page = source("src/app/debts/[id]/page.tsx");
    for (const read of ["owed.fellAwayHead", "owed.whyRefunded(", "owed.ourAnswer(", "owed.whatIWrote(", "owed.refused", "owed.handHold", "owed.objectLabel", "owed.objectButton", "owed.writeTo("]) expect(page, read).toContain(read);
    for (const made of ["owed.title(", "owed.fellAway(", "owed.refunded(", "owed.refundSum(", "owed.byHand(", "owed.overpaid(", "owed.standing("]) expect(page, made).toContain(made);
    const dispute = source("src/app/disputes/[id]/page.tsx");
    for (const read of ["owed.ourAnswer(", "owed.whatIWrote(", "owed.notDelivered", "owed.refused", "owed.objectLabel", "owed.objectButton", "owed.writeToStill("]) expect(dispute, read).toContain(read);
    for (const made of ["owed.disputeEntry(", "owed.disputeOverpaid(", "owed.leftover("]) expect(dispute, made).toContain(made);
    for (const actions of ["src/app/debts/[id]/actions.ts", "src/app/disputes/[id]/actions.ts"]) expect(source(actions), actions).toContain("owedSaidIn(language).objectionTaken");
    // What only the app says is read by no page of the website.
    for (const file of [box, page, dispute]) for (const only of ["typedElsewhere", "reasonElsewhere", ".lostAtFirst(", ".lost(", "whyRefundedElsewhere", "ourAnswerElsewhere"]) expect(file, only).not.toContain(only);
    // The app's door asks for the lines with the sentence that stands for typed words, and never hands the typed words over.
    const door = source("src/lib/app-door/owed.ts");
    for (const read of ["W.whyRefundedElsewhere()", "W.ourAnswerElsewhere()"]) expect(door, read).toContain(read);
    for (const never of ["W.whyRefunded(", "W.ourAnswer(", "refund.reason", "debt.answer)"]) expect(door, never).not.toContain(never);
    // A reason that was cleared with an account: the founder's line ends after its label, and never reads "null".
    expect(page).toContain('`The reason I gave: ${refund.reason ?? ""}`');
    // The founder's own sentences stay written in the pages.
    for (const piece of ["The reason I gave: ", "What the host wrote: ", "My answer: ", "← Money hosts owe back", "What the host owes back: "]) expect(page, piece).toContain(piece);
  });

  it("an objection that is refused knows its sentence; what only the founder is refused with stays a plain English text", async () => {
    expect(OWED_REFUSALS).toEqual({
      tooShort: "Please say in a sentence or two why you think this is wrong.",
      tooLong: "Please keep it under 2,000 characters.",
      notYours: "This is not one of your take-backs.",
      alreadyObjected: "We already have your objection. Nothing is taken until we have answered you.",
      alreadyAnswered: "We have answered your objection. If you still think this is wrong, please write to us.",
      noLonger: "This can no longer be objected to here. Please write to us.",
    });
    for (const sentence of Object.values(OWED_REFUSALS)) {
      const refusal = new Refusal(sentence);
      expect(refusalSaid(refusal, "en")).toBe(sentence);
      expect(refusalSaid(refusal, "de")).toBe(sentence);
    }
    expect(words("de", "owed-refusals").tooShort).toBe("Please say in a sentence or two why you think this is wrong.");
    const takeback = source("src/lib/disputes/takeback.ts");
    expect(takeback).toContain("export class DebtError<T extends string = string> extends Refusal<T> {}");
    for (const key of ["tooShort", "tooLong", "notYours"]) expect(takeback, key).toContain(`throw new DebtError(OWED_REFUSALS.${key})`);
    expect(takeback).toContain('throw new DebtError(debt.status === "objected" ? OWED_REFUSALS.alreadyObjected : debt.status === "answered" ? OWED_REFUSALS.alreadyAnswered : OWED_REFUSALS.noLonger);');
    // The founder's own refusals are written where they are thrown.
    for (const founders of ['throw new DebtError("Please keep the answer under 2,000 characters.")', 'throw new DebtError("Note how it was settled: when, and how the host paid.")', 'throw new DebtError("This take-back has not ended. If the reversal was for it, count it as having paid it.")']) expect(takeback).toContain(founders);
    expect(source("src/app/disputes/[id]/actions.ts")).toContain("throw new DebtError(OWED_REFUSALS.notYours)");
  });

  it("a press of \"Collect earnings\" that arrives after the account was closed or deleted is refused with a sentence of the collection's own area", () => {
    expect([EARNINGS_REFUSALS.closedAccount, EARNINGS_REFUSALS.deletedAccount]).toEqual(["This account is closed. The founder's final collection is for it.", "This account was deleted by its owner. What is left is sent by {app} by itself."]);
    const deleted = new MoneyError(EARNINGS_REFUSALS.deletedAccount, { app: APP_NAME });
    expect(deleted.message).toBe(`This account was deleted by its owner. What is left is sent by ${APP_NAME} by itself.`);
    expect(refusalSaid(deleted, "de")).toBe(deleted.message);
    expect(new MoneyError(EARNINGS_REFUSALS.closedAccount).message).toBe("This account is closed. The founder's final collection is for it.");
    // The apps are still told only the eight they were told before.
    expect(Object.values(COLLECT_REFUSALS)).not.toContain(EARNINGS_REFUSALS.closedAccount);
    expect(Object.values(COLLECT_REFUSALS)).not.toContain(EARNINGS_REFUSALS.deletedAccount);
    const collect = source("src/lib/payments/collect.ts");
    expect(collect).toContain("export const CLOSED_ACCOUNT = EARNINGS_REFUSALS.closedAccount;");
    expect(collect).toContain("export const DELETED_ACCOUNT = EARNINGS_REFUSALS.deletedAccount;");
    expect(collect.match(/new MoneyError\(DELETED_ACCOUNT, \{ app: APP_NAME \}\)/g)).toHaveLength(2);
    expect(collect).toContain("new MoneyError(CLOSED_ACCOUNT)");
    expect(collect).not.toContain("plans/171, part 4");
  });
});

// Plans/182, part 10: these lines take the writer of an amount from whoever asks. Every page and the apps' door hand
// one that is bound to the take-back's own money, so a take-back of a payment in Australian dollars reads "A$…".
describe("money a host owes back for a payment in Australian dollars", () => {
  const inAud = (cents: number) => moneyText(cents, "aud");
  const refund = { shareBeforeCents: 2476, shareAfterCents: 1238, hostOwesCents: 1238 };
  const STATUSES = ["told", "waiting", "objected", "answered", "taking", "taken", "settled", "cancelled"];

  it("the line on her earnings page, the line on a dispute's page and the lines of the take-back's own page say it in that money", () => {
    expect(flat(said.listEntry(debt({ status: "taking" }), inAud))).toBe("A$12.38 is being taken back now.");
    expect(flat(said.listEntry(debt({ status: "taken", takenAt: TAKEN, amountCents: 738, byHandCents: 500 }), inAud))).toContain("A$12.38 was taken back from your Stripe balance, the last A$7.38 on ");
    expect(said.disputeEntry(debt({ refundId: null, dueAt: DUE }), inAud)[0]).toEqual({ bold: "A$12.38" });
    expect(said.refundSum(debt(), refund, false, inAud)).toEqual(["Your share of that payment was A$24.76 before this refund and is A$12.38 after it.", " ", "What I owe back: ", { bold: "A$12.38" }, "."]);
    expect(said.byHand(debt({ byHandCents: 500 }), false, inAud)).toBe(`A$5.00 more was owed and has been taken already, by a reversal a person at ${APP_NAME} made at Stripe.`);
    expect(flat(said.standing(debt({ status: "settled", repaidCents: 1000, costBookedCents: 238 }), false, inAud))).toContain("A$10.00");
  });

  it("no amount of any line is left in US dollars, whatever the take-back's state", () => {
    for (const status of STATUSES)
      for (const over of [{}, { amountCents: 738, byHandCents: 500 }, { takenAt: TAKEN, dueAt: DUE, repaidCents: 1000, costBookedCents: 238, overpaidCents: 100, leftoverToldAt: TAKEN }]) {
        const one = debt({ status, ...over });
        const afterDispute = debt({ status, ...over, refundId: null });
        const lines = [flat(said.listEntry(one, inAud)), flat(said.listEntry(afterDispute, inAud)), flat(said.disputeEntry(afterDispute, inAud)), flat(said.refundSum(one, refund, false, inAud)), flat(said.refundSum(one, refund, true, inAud)), said.byHand(one, false, inAud), flat(said.standing(one, false, inAud))];
        for (const line of lines) expect(line.replaceAll("A$", ""), `${status}: ${line}`).not.toContain("$");
      }
  });

  it("with the writer of US dollars every line is what it always was", () => {
    const inUsd = (cents: number) => moneyText(cents, "usd");
    for (const status of STATUSES) {
      const one = debt({ status, takenAt: TAKEN, amountCents: 738, byHandCents: 500 });
      expect(said.listEntry(one, inUsd)).toEqual(said.listEntry(one, money));
      expect(said.disputeEntry(one, inUsd)).toEqual(said.disputeEntry(one, money));
      expect(said.standing(one, false, inUsd)).toEqual(said.standing(one, false, money));
    }
  });
});
