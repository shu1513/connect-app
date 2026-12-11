import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { OwedPart } from "./owed-words";
import { answerWords, chooseByWords, chosenWords, DISPUTE_WORDS, giveBackWords, homeWords, meansWords, openingWords, titleWords, whereWords } from "./page-words";
import { APP_NAME } from "@/lib/home/app-name";

const UNTIL = new Date("2026-12-21T19:20:00.000Z");
const SENT = new Date("2026-12-21T19:25:00.000Z");
/** A sentence in parts, as one line: a moment reads as "[2026-12-21T19:20:00.000Z]". */
const flat = (parts: readonly OwedPart[] | null) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.day.toISOString()}]`)).join("");
/** Tom's bank disputes the $40.00 he paid for a call with Hana: a dispute that waits for an answer, to be changed case by case. */
const dispute = (over: Record<string, unknown> = {}) => ({ stage: "chargeback", status: "needs_response", noAnswer: false, choice: null as string | null, chosenAs: null as string | null, answer: "none", answeredAt: null as Date | null, ...over });
const WHAT = "the payment for your call with Tom on Thursday, December 3 at 2:00 PM EST";

describe("a bank dispute's page, as the website and the app both say it", () => {
  it("the two titles and the opening sentence", () => {
    expect([titleWords(true), titleWords(false)]).toEqual(["A bank's question about a payment", "A bank dispute"]);
    expect(openingWords(true, "Tom", WHAT)).toBe(`Tom's bank has asked about ${WHAT}.`);
    expect(openingWords(false, "Tom", WHAT)).toBe(`Tom's bank has opened a dispute over ${WHAT}.`);
    expect(openingWords(false, "the customer", "a payment for the customer's membership with you (month 2)")).toBe("the customer's bank has opened a dispute over a payment for the customer's membership with you (month 2).");
  });

  it("the four labels", () => {
    expect([DISPUTE_WORDS.amount, DISPUTE_WORDS.reason, DISPUTE_WORDS.opened, DISPUTE_WORDS.where]).toEqual(["Amount", "The bank's reason", "Opened", "Where it stands"]);
  });

  it("where it stands, all nine", () => {
    expect(whereWords(dispute({ stage: "question", status: "warning_needs_response" }))).toBe("The bank is waiting for an answer to its question.");
    expect(whereWords(dispute())).toBe("The bank is waiting for an answer.");
    expect(whereWords(dispute({ noAnswer: true }))).toBe("The bank is deciding by itself. It takes no answer to this one.");
    expect(whereWords(dispute({ stage: "question", status: "warning_needs_response", noAnswer: true }))).toBe("The bank is deciding by itself. It takes no answer to this one.");
    expect(whereWords(dispute({ status: "under_review" }))).toBe("The bank is deciding. That can take up to three months.");
    expect(whereWords(dispute({ stage: "question", status: "warning_under_review" }))).toBe("The bank is deciding. That can take up to three months.");
    expect(whereWords(dispute({ status: "appeal_under_review" }))).toBe("The bank is looking at it once more (an appeal).");
    expect(whereWords(dispute({ status: "won" }))).toBe("It has ended: the payment stands.");
    expect(whereWords(dispute({ status: "lost" }))).toBe("It has ended: the bank decided for the customer.");
    expect(whereWords(dispute({ stage: "question", status: "warning_closed" }))).toBe("The bank closed its question. It did not become a dispute.");
    expect(whereWords(dispute({ status: "prevented" }))).toBe("It was closed without a decision by the bank.");
    // A status this code does not know is with the bank: it must never read as an ending.
    expect(whereWords(dispute({ status: "something_new" }))).toBe("The bank is deciding. That can take up to three months.");
  });

  it("the choice: its heading, the moment as a moment, and the two buttons each with its paragraph", () => {
    expect(DISPUTE_WORDS.chooseHead).toBe(`What should ${APP_NAME} do?`);
    expect(chooseByWords(UNTIL)).toEqual(["Choose by ", { day: UNTIL }, `. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`]);
    expect([DISPUTE_WORDS.fight, DISPUTE_WORDS.giveBack]).toEqual(["Fight it", "Give the money back"]);
    expect(DISPUTE_WORDS.fightWords).toBe(
      `${APP_NAME} sends the bank its record of this payment: what was paid for, and what the record shows of it. The bank then decides. If it decides for you, this dispute no longer holds the money for this payment back. If it decides for the customer, your share of it is no longer yours.`,
    );
    expect(giveBackWords("$40.00")).toBe(
      `${APP_NAME} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the $40.00, and it stays with the customer. Your share of it is no longer yours. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance, after a message with the amount and 14 days.`,
    );
  });

  it("what was chosen: her own choice, or the one that stands when she made none in time", () => {
    expect(chosenWords(dispute({ choice: "fight", chosenAs: "host" }))).toBe("You chose: fight it.");
    expect(chosenWords(dispute({ choice: "give_back", chosenAs: "host" }))).toBe("You chose: give the money back.");
    expect(chosenWords(dispute({ choice: "fight", chosenAs: "silence" }))).toBe(`No choice was made in time (or there was no time to ask), so ${APP_NAME} fights it.`);
    // Nothing while nothing is chosen, and nothing for a bank's mere question.
    expect(chosenWords(dispute())).toBeNull();
    expect(chosenWords(dispute({ stage: "question", choice: "fight", chosenAs: "host" }))).toBeNull();
  });

  it("what became of the answer to the bank, the host's five", () => {
    expect(flat(answerWords(dispute({ answer: "proof", answeredAt: SENT })))).toBe(`${APP_NAME} sent the bank its record of this payment on [2026-12-21T19:25:00.000Z].`);
    expect(flat(answerWords(dispute({ answer: "proof" })))).toBe(`${APP_NAME} sent the bank its record of this payment.`);
    expect(flat(answerWords(dispute({ answer: "given_in", answeredAt: SENT })))).toBe(`${APP_NAME} told the bank that it does not contest this dispute on [2026-12-21T19:25:00.000Z].`);
    expect(flat(answerWords(dispute({ answer: "given_in" })))).toBe(`${APP_NAME} told the bank that it does not contest this dispute.`);
    expect(flat(answerWords(dispute({ answer: "sending", answeredAt: SENT })))).toBe(`${APP_NAME} is sending its answer to the bank now.`);
    expect(flat(answerWords(dispute({ answer: "not_ours" })))).toBe(`${APP_NAME}'s own answer was not sent: the bank stopped waiting before it was due.`);
    expect(flat(answerWords(dispute({ answer: "unknown" })))).toBe(`The bank has an answer or stopped waiting; whether it was ${APP_NAME}'s own could not be confirmed.`);
    expect(answerWords(dispute())).toBeNull();
    // A moment is handed over as a moment, never as words.
    expect(answerWords(dispute({ answer: "proof", answeredAt: SENT }))).toEqual([`${APP_NAME} sent the bank its record of this payment`, " on ", { day: SENT }, "."]);
  });

  it("what it means for her money, in each state", () => {
    const OPEN = { kind: "open", words: "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it." };
    const FREE = { kind: "free", before: "This dispute no longer holds the money for this payment back. Your ", earnings: "earnings", after: " show when it can be collected." };
    expect(meansWords(dispute(), "ask", "$40.00")).toEqual([OPEN]);
    expect(meansWords(dispute({ status: "under_review" }), "ask", "$40.00")).toEqual([OPEN]);
    expect(meansWords(dispute({ status: "appeal_under_review" }), "ask", "$40.00")).toEqual([OPEN]);
    // A dispute about the card network's own rules that Connect leaves alone: said first, and only while the bank waits and takes an answer.
    expect(meansWords(dispute(), "leave", "$40.00")).toEqual([
      { kind: "network", words: `This is a dispute about the card network's own rules. Fighting one costs ${APP_NAME} 500 dollars each time, so ${APP_NAME} does not fight one of this size by itself.` },
      OPEN,
    ]);
    expect(meansWords(dispute({ noAnswer: true }), "leave", "$40.00")).toEqual([OPEN]);
    expect(meansWords(dispute({ status: "under_review" }), "leave", "$40.00")).toEqual([OPEN]);
    expect(meansWords(dispute({ status: "won" }), "ask", "$40.00")).toEqual([FREE]);
    expect(meansWords(dispute({ stage: "question", status: "warning_closed" }), "answer", "$40.00")).toEqual([FREE]);
    expect(meansWords(dispute({ status: "lost" }), "ask", "$40.00")).toEqual([
      {
        kind: "lost",
        words:
          `Your share of the $40.00 the bank took back is no longer yours, and the money for this payment stays held back. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.`,
      },
    ]);
    expect(DISPUTE_WORDS.writeTo).toBe("If you think something here is wrong, write to");
  });

  it("the box of take-backs, and what a press answers", () => {
    expect(DISPUTE_WORDS.takeBacksHead).toBe(`Money ${APP_NAME} takes back`);
    expect(DISPUTE_WORDS.takeBacksWords).toBe("You had collected your share of this payment before the bank decided for the customer.");
    expect(DISPUTE_WORDS.savedFight).toBe(`Saved. ${APP_NAME} sends the bank its record of this payment.`);
    expect(DISPUTE_WORDS.savedGiveBack).toBe(`Saved. ${APP_NAME} tells the bank that it does not contest this dispute.`);
    expect(DISPUTE_WORDS.wrong).toBe("Something went wrong. Nothing was changed. Please try again.");
  });

  it("what only the app says", () => {
    expect([DISPUTE_WORDS.no, DISPUTE_WORDS.listTitle]).toEqual(["Not now", "Bank disputes"]);
    expect(homeWords(UNTIL)).toEqual(["A bank dispute waits for your answer until ", { day: UNTIL }, "."]);
  });

  it("the website's own files read these sentences from here", () => {
    const page = readFileSync("src/app/disputes/[id]/page.tsx", "utf8");
    for (const key of ["amount", "reason", "opened", "where", "chooseHead", "fight", "fightWords", "giveBack", "writeTo", "takeBacksHead", "takeBacksWords"]) expect(page, key).toContain(`DISPUTE_WORDS.${key}`);
    for (const made of ["titleWords(", "openingWords(", "whereWords(", "chooseByWords(", "giveBackWords(", "chosenWords(", "answerWords(", "meansWords("]) expect(page, made).toContain(made);
    const actions = readFileSync("src/app/disputes/[id]/actions.ts", "utf8");
    for (const key of ["savedFight", "savedGiveBack", "wrong"]) expect(actions, key).toContain(`DISPUTE_WORDS.${key}`);
    // The sentences are written once: none of them still stands in the page beside the shared words.
    for (const sentence of ["You chose: fight it.", "The bank is waiting for an answer.", `${APP_NAME} sent the bank its record`, `What should ${APP_NAME} do?`, "While this is open, the money"]) expect(page, sentence).not.toContain(sentence);
    // What only the app says is read by no page of the website.
    for (const source of [page, actions]) {
      for (const key of ["no", "listTitle"]) expect(source, key).not.toMatch(new RegExp(`DISPUTE_WORDS\\.${key}\\b`));
      expect(source).not.toContain("homeWords(");
    }
    // The founder's own sentences stay written in the page.
    for (const piece of ["The host chose: fight it.", "The app sent the bank its record of this payment", "Taken back from the host", "At Stripe:"]) expect(page, piece).toContain(piece);
  });

  it("the file itself holds nothing about a project, a contribution, a diary or a tip: no sentence, no piece, no note", () => {
    const file = readFileSync("src/lib/disputes/page-words.ts", "utf8").toLowerCase();
    for (const word of ["project", "contribut", "diary"]) expect(file).not.toContain(word);
    expect(file).not.toMatch(/\btip(s|ped|ping)?\b/);
  });
});
