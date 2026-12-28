import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only a kind of refusal is made here (the class, never its step): the file it is in opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { CALL_WORDS } from "@/lib/home/call-words";
import { DISPUTE_TITLES } from "@/lib/home/dispute-titles";
import { Refusal } from "@/lib/home/refusal";
import { sentencesOf, translated, type Translations } from "@/lib/home/translated";
import { whenFor } from "@/lib/booking/emails";
import { REQUEST_REFUSALS } from "@/lib/booking/request-refusals";
import { STATEMENT_WORDS } from "@/lib/payments/statement-words";
import { AREAS, words, type Area } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { ChoiceError } from "./choose";
import { cutAtEarnings, DISPUTE_TOLD_ENGLISH, disputeLines, type DisputeTold } from "./page-lines";
import { disputeSaidIn } from "./page-said";
import { DISPUTE_TERMS, DISPUTE_WORDS } from "./page-words";
import { DISPUTE_REFUSALS, OWED_REFUSALS } from "./refusal-words";
import type { Plan } from "./rules";
import { textOf, type OwedPart, type Thing } from "./said-parts";
import { reasonSaid, reasonWords } from "./status";
import * as Old from "./testing/old-page-words";
import { DISPUTE_WEB_WORDS } from "./web-words";
import { whenSaid } from "./when-said";

const UNTIL = new Date("2026-12-21T19:20:00.000Z");
const SENT = new Date("2026-12-21T19:25:00.000Z");
const CALL = new Date("2026-12-03T19:00:00.000Z");
/** A sentence in parts, as one line: a moment reads as "[2026-12-21T19:20:00.000Z]". (The old parts and the new ones read the same way.) */
const flat = (parts: ReadonlyArray<OwedPart | { day: Date }> | null) => (parts ?? []).map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : `[${part.day.toISOString()}]`)).join("");
/** The language each moment of a sentence is to be written in. */
const writtenIn = (parts: readonly OwedPart[] | null) => (parts ?? []).flatMap((part) => (typeof part !== "string" && "day" in part ? [part.written] : []));
/** Tom's bank disputes the $40.00 he paid for a call with Hana: a dispute that waits for an answer, to be changed case by case. */
const dispute = (over: Record<string, unknown> = {}) => ({ stage: "chargeback", status: "needs_response", noAnswer: false, currency: "usd", choice: null as string | null, chosenAs: null as string | null, answer: "none", answeredAt: null as Date | null, ...over });
const WHAT = "the payment for your call with Tom on [2026-12-03T19:00:00.000Z]";
const THING: Thing = { kind: "call", startsAt: CALL, added: false };

/** English, as the door of the phone apps reads it. */
const said = disputeLines(DISPUTE_TOLD_ENGLISH);
/** English with the website's own names for a payment, as the website's page reads it. */
const WEB = { said: DISPUTE_WEB_WORDS.what, english: DISPUTE_WEB_WORDS.what };
const onWeb = disputeLines({ ...DISPUTE_TOLD_ENGLISH, web: WEB });

/**
 * What a payment was called before, as its host read it, with a moment as "[…]": the words src/lib/disputes/record.ts
 * still writes for the messages about a take-back and for the founder. The check at the end of this file holds that
 * record.ts still writes them. (The messages about a dispute itself name the payment from these areas now, in the
 * receiver's language: ./email-lines.test.ts holds their English to the letter.)
 */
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

const STATUSES = ["warning_needs_response", "warning_under_review", "warning_closed", "needs_response", "under_review", "appeal_under_review", "won", "lost", "prevented", "charge_refunded", "something_new"];

describe("a bank dispute's page, as the website and the app both say it", () => {
  it("the two titles and the opening sentence", () => {
    expect([said.title(true), said.title(false)]).toEqual(["A bank's question about a payment", "A bank dispute"]);
    expect(flat(said.opening(true, "Tom", THING))).toBe(`Tom's bank has asked about ${WHAT}.`);
    expect(flat(said.opening(false, "Tom", THING))).toBe(`Tom's bank has opened a dispute over ${WHAT}.`);
    expect(flat(said.opening(false, null, { kind: "month", number: 2 }))).toBe("the customer's bank has opened a dispute over a payment for the customer's membership with you (month 2).");
    // The call's time is handed over as a moment, with the language of its sentence.
    expect(said.opening(false, "Tom", THING)).toEqual(["Tom's bank has opened a dispute over ", "the payment for your call with Tom on ", { day: CALL, written: "en" }, "."]);
    // What the founder reads names the payment in the founder's own words, which are handed in written.
    expect(flat(said.opening(false, "Tom", { written: "the payment for the call of Hana (host) and Tom (customer) on Thursday, December 3 at 2:00 PM EST" }))).toBe(
      "Tom's bank has opened a dispute over the payment for the call of Hana (host) and Tom (customer) on Thursday, December 3 at 2:00 PM EST.",
    );
    // A payment the code cannot name.
    expect(flat(said.opening(true, "Tom", null))).toBe("Tom's bank has asked about a payment.");
  });

  it("the opening sentence reads as it did before, for every kind of payment, with a name and without one", () => {
    for (const thing of THINGS) {
      for (const question of [true, false]) {
        for (const customer of ["Tom", null]) {
          const name = customer ?? "the customer";
          expect(flat(onWeb.opening(question, customer, thing)), JSON.stringify({ thing, question, customer })).toBe(Old.openingWords(question, name, whatBefore(thing, name)));
        }
      }
    }
    // A name that looks like a mark or a blank stays the letters it is.
    expect(flat(said.opening(false, "<b>{app}</b>", THING))).toBe("<b>{app}</b>'s bank has opened a dispute over the payment for your call with <b>{app}</b> on [2026-12-03T19:00:00.000Z].");
    expect(flat(onWeb.opening(false, "Tom", { kind: "gift", tip: false, callStartsAt: null, project: "{customer} <when></when>" }))).toBe('Tom\'s bank has opened a dispute over a contribution to "{customer} <when></when>" from Tom.');
  });

  it("the four labels", () => {
    expect(said.labels).toEqual({ amount: "Amount", reason: "The bank's reason", opened: "Opened", where: "Where it stands" });
    expect(said.openedWritten).toBe("en");
  });

  it("the bank's reason: nine, and plain words for anything else", () => {
    const reasons = {
      fraudulent: "the cardholder says they did not make this payment",
      unrecognized: "the cardholder does not recognise this payment",
      product_not_received: "the cardholder says they did not get what they paid for",
      product_unacceptable: "the cardholder says it was not what was promised",
      subscription_canceled: "the cardholder says they had cancelled",
      duplicate: "the cardholder says they were charged twice",
      credit_not_processed: "the cardholder says a refund they were promised did not arrive",
      noncompliant: "the bank says the payment did not follow the card network's rules",
      general: 'a reason Stripe only files under "general"',
    };
    for (const [reason, words] of Object.entries(reasons)) {
      expect(said.reason(reason), reason).toBe(words);
      // The emails and the founder's pages read the same English.
      expect(reasonWords(reason), reason).toBe(words);
    }
    expect(said.reason("something_new")).toBe('a reason this app has no words for (Stripe calls it "something_new")');
    expect(reasonWords("something_new")).toBe('a reason this app has no words for (Stripe calls it "something_new")');
    // A name of the object's own that is no reason of Stripe's is not read as one.
    expect(said.reason("other")).toBe('a reason this app has no words for (Stripe calls it "other")');
    expect(reasonSaid("toString", DISPUTE_WORDS.reasons, "en")).toBe('a reason this app has no words for (Stripe calls it "toString")');
  });

  it("where it stands, all nine", () => {
    expect(said.where(dispute({ stage: "question", status: "warning_needs_response" }))).toBe("The bank is waiting for an answer to its question.");
    expect(said.where(dispute())).toBe("The bank is waiting for an answer.");
    expect(said.where(dispute({ noAnswer: true }))).toBe("The bank is deciding by itself. It takes no answer to this one.");
    expect(said.where(dispute({ stage: "question", status: "warning_needs_response", noAnswer: true }))).toBe("The bank is deciding by itself. It takes no answer to this one.");
    expect(said.where(dispute({ status: "under_review" }))).toBe("The bank is deciding. That can take up to three months.");
    expect(said.where(dispute({ stage: "question", status: "warning_under_review" }))).toBe("The bank is deciding. That can take up to three months.");
    expect(said.where(dispute({ status: "appeal_under_review" }))).toBe("The bank is looking at it once more (an appeal).");
    expect(said.where(dispute({ status: "won" }))).toBe("It has ended: the payment stands.");
    expect(said.where(dispute({ status: "lost" }))).toBe("It has ended: the bank decided for the customer.");
    expect(said.where(dispute({ stage: "question", status: "warning_closed" }))).toBe("The bank closed its question. It did not become a dispute.");
    expect(said.where(dispute({ status: "prevented" }))).toBe("It was closed without a decision by the bank.");
    // A status this code does not know is with the bank: it must never read as an ending.
    expect(said.where(dispute({ status: "something_new" }))).toBe("The bank is deciding. That can take up to three months.");
    // And in every state as before.
    for (const status of STATUSES) for (const stage of ["question", "chargeback"]) for (const noAnswer of [true, false]) expect(said.where({ stage, status, noAnswer }), `${status} ${stage} ${noAnswer}`).toBe(Old.whereWords({ stage, status, noAnswer }));
  });

  it("the choice: its heading, the moment as a moment, and the two buttons each with its paragraph", () => {
    expect(said.chooseHead).toBe(`What should ${APP_NAME} do?`);
    expect(flat(said.chooseBy(UNTIL))).toBe(`Choose by [2026-12-21T19:20:00.000Z]. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`);
    expect(said.chooseBy(UNTIL)).toEqual(["Choose by ", { day: UNTIL, written: "en" }, `. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`]);
    expect([said.fight, said.giveBack]).toEqual(["Fight it", "Give the money back"]);
    expect(said.fightWords).toBe(
      `${APP_NAME} sends the bank its record of this payment: what was paid for, and what the record shows of it. The bank then decides. If it decides for you, this dispute no longer holds the money for this payment back. If it decides for the customer, your share of it is no longer yours.`,
    );
    expect(said.giveBackWords("$40.00")).toBe(
      `${APP_NAME} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the $40.00, and it stays with the customer. Your share of it is no longer yours. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance, after a message with the amount and 14 days.`,
    );
    // As before, to the letter.
    expect([said.chooseHead, said.fight, said.fightWords, said.giveBack]).toEqual([Old.DISPUTE_WORDS.chooseHead, Old.DISPUTE_WORDS.fight, Old.DISPUTE_WORDS.fightWords, Old.DISPUTE_WORDS.giveBack]);
    expect(flat(said.chooseBy(UNTIL))).toBe(flat(Old.chooseByWords(UNTIL)));
    for (const amount of ["$40.00", "$1,250.00"]) expect(said.giveBackWords(amount)).toBe(Old.giveBackWords(amount));
  });

  it("what was chosen: her own choice, or the one that stands when she made none in time", () => {
    expect(said.chosen(dispute({ choice: "fight", chosenAs: "host" }))).toBe("You chose: fight it.");
    expect(said.chosen(dispute({ choice: "give_back", chosenAs: "host" }))).toBe("You chose: give the money back.");
    expect(said.chosen(dispute({ choice: "fight", chosenAs: "silence" }))).toBe(`No choice was made in time (or there was no time to ask), so ${APP_NAME} fights it.`);
    // Nothing while nothing is chosen, and nothing for a bank's mere question.
    expect(said.chosen(dispute())).toBeNull();
    expect(said.chosen(dispute({ stage: "question", choice: "fight", chosenAs: "host" }))).toBeNull();
    for (const stage of ["question", "chargeback"]) for (const choice of [null, "fight", "give_back"]) for (const chosenAs of [null, "host", "silence"]) expect(said.chosen({ stage, choice, chosenAs }), `${stage} ${choice} ${chosenAs}`).toBe(Old.chosenWords({ stage, choice, chosenAs }));
  });

  it("what became of the answer to the bank, the host's five", () => {
    expect(flat(said.answer(dispute({ answer: "proof", answeredAt: SENT })))).toBe(`${APP_NAME} sent the bank its record of this payment on [2026-12-21T19:25:00.000Z].`);
    expect(flat(said.answer(dispute({ answer: "proof" })))).toBe(`${APP_NAME} sent the bank its record of this payment.`);
    expect(flat(said.answer(dispute({ answer: "given_in", answeredAt: SENT })))).toBe(`${APP_NAME} told the bank that it does not contest this dispute on [2026-12-21T19:25:00.000Z].`);
    expect(flat(said.answer(dispute({ answer: "given_in" })))).toBe(`${APP_NAME} told the bank that it does not contest this dispute.`);
    expect(flat(said.answer(dispute({ answer: "sending", answeredAt: SENT })))).toBe(`${APP_NAME} is sending its answer to the bank now.`);
    expect(flat(said.answer(dispute({ answer: "not_ours" })))).toBe(`${APP_NAME}'s own answer was not sent: the bank stopped waiting before it was due.`);
    expect(flat(said.answer(dispute({ answer: "unknown" })))).toBe(`The bank has an answer or stopped waiting; whether it was ${APP_NAME}'s own could not be confirmed.`);
    expect(said.answer(dispute())).toBeNull();
    // A moment is handed over as a moment, never as words.
    expect(said.answer(dispute({ answer: "proof", answeredAt: SENT }))).toEqual([`${APP_NAME} sent the bank its record of this payment on `, { day: SENT, written: "en" }, "."]);
    for (const answer of ["none", "proof", "given_in", "sending", "not_ours", "unknown", "something_new"]) {
      for (const answeredAt of [null, SENT]) {
        const before = Old.answerWords({ answer, answeredAt });
        const now = said.answer({ answer, answeredAt });
        expect(now === null, `${answer} ${answeredAt}`).toBe(before === null);
        expect(flat(now), `${answer} ${answeredAt}`).toBe(flat(before));
      }
    }
  });

  it("what it means for her money, in each state", () => {
    const OPEN = { kind: "open", sentence: "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it." };
    const FREE = { kind: "free", sentence: "This dispute no longer holds the money for this payment back. Your <earnings>earnings</earnings> show when it can be collected." };
    expect(said.means(dispute(), "ask", "$40.00")).toEqual([OPEN]);
    expect(said.means(dispute({ status: "under_review" }), "ask", "$40.00")).toEqual([OPEN]);
    expect(said.means(dispute({ status: "appeal_under_review" }), "ask", "$40.00")).toEqual([OPEN]);
    // A dispute about the card network's own rules that Connect leaves alone: said first, and only while the bank waits and takes an answer.
    expect(said.means(dispute(), "leave", "$40.00")).toEqual([
      { kind: "network", sentence: `This is a dispute about the card network's own rules. Fighting one costs ${APP_NAME} 500 dollars each time, so ${APP_NAME} does not fight one of this size by itself.` },
      OPEN,
    ]);
    expect(said.means(dispute({ noAnswer: true }), "leave", "$40.00")).toEqual([OPEN]);
    expect(said.means(dispute({ status: "under_review" }), "leave", "$40.00")).toEqual([OPEN]);
    expect(said.means(dispute({ status: "won" }), "ask", "$40.00")).toEqual([FREE]);
    expect(said.means(dispute({ stage: "question", status: "warning_closed" }), "answer", "$40.00")).toEqual([FREE]);
    expect(said.means(dispute({ status: "lost" }), "ask", "$40.00")).toEqual([
      {
        kind: "lost",
        sentence: `Your share of the $40.00 the bank took back is no longer yours, and the money for this payment stays held back. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.`,
      },
    ]);
    // The paragraph with the word that leads to her earnings, cut at that word: what the app is sent, as before.
    expect(cutAtEarnings(FREE.sentence)).toEqual({ before: "This dispute no longer holds the money for this payment back. Your ", earnings: "earnings", after: " show when it can be collected." });
    expect(cutAtEarnings(OPEN.sentence)).toBeNull();
    // In every state as before: the same paragraphs, in the same order, with the same words.
    for (const status of STATUSES) {
      for (const noAnswer of [true, false]) {
        for (const plan of ["leave", "answer", "ask"] as Plan[]) {
          const now = said.means({ status, noAnswer, currency: "usd" }, plan, "$40.00").map((line) => ({ kind: line.kind, ...(cutAtEarnings(line.sentence) ?? { words: line.sentence }) }));
          expect(now, `${status} ${noAnswer} ${plan}`).toEqual(Old.meansWords({ status, noAnswer }, plan, "$40.00"));
        }
      }
    }
    // The line with the support address: the address stands inside the sentence, where the website makes it a link.
    expect(said.writeTo("help@example.com")).toBe("If you think something here is wrong, write to <mail>help@example.com</mail>.");
  });

  it("what is true for another money (plans/182, part 14): why a dispute about the network's rules is left alone, and a loss a person settles", () => {
    const OPEN = { kind: "open", sentence: "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it." };
    // Tom's payment was in Australian dollars: such a dispute is left alone whatever its size, so the reason he reads is the money.
    expect(said.means(dispute({ currency: "aud" }), "leave", "A$40.00")).toEqual([{ kind: "network", sentence: `This is a dispute about the card network's own rules. ${APP_NAME} fights one by itself only when the payment is in US dollars.` }, OPEN]);
    expect(said.means(dispute({ currency: "AUD" }), "leave", "A$40.00")).toEqual(said.means(dispute({ currency: "aud" }), "leave", "A$40.00"));
    expect(said.means(dispute({ currency: "aud" }), "leave", "A$40.00")[0].sentence).not.toMatch(/of this size/);
    // Lost, and the bank's figure is in another money than the payment: a person settles it, so no message and no 14 days are promised.
    const lost = said.means(dispute({ status: "lost", currency: "eur" }), "ask", "€26.00", true);
    expect(lost).toEqual([{ kind: "lost", sentence: "Your share of the €26.00 the bank took back is no longer yours, and the money for this payment stays held back." }]);
    expect(said.giveBackWords("€26.00", true)).toBe(`${APP_NAME} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the €26.00, and it stays with the customer. Your share of it is no longer yours.`);
    for (const sentence of [lost[0].sentence, said.giveBackWords("€26.00", true)]) expect(sentence).not.toMatch(/14 days|message|asks Stripe/);
    // Each of the two is the usual sentence up to where it stops being true: nothing was added.
    expect(said.means(dispute({ status: "lost" }), "ask", "€26.00")[0].sentence.startsWith(lost[0].sentence)).toBe(true);
    expect(said.giveBackWords("€26.00").startsWith(said.giveBackWords("€26.00", true))).toBe(true);
    // A payment in Australian dollars whose figure from the bank is in Australian dollars too: the usual sentences, with its money.
    expect(said.means(dispute({ status: "lost", currency: "aud" }), "ask", "A$40.00")).toEqual(said.means(dispute({ status: "lost" }), "ask", "A$40.00"));
    expect(said.means(dispute({ status: "lost", currency: "aud" }), "ask", "A$40.00", false)[0].sentence).toContain("nothing is taken for 14 days after that");
    expect(said.giveBackWords("A$40.00", false)).toBe(said.giveBackWords("A$40.00"));
    // Nothing else changes with the money: every other state reads as in US dollars.
    for (const status of STATUSES) {
      for (const plan of ["answer", "ask"] as Plan[]) expect(said.means({ status, noAnswer: false, currency: "aud" }, plan, "$40.00"), `${status} ${plan}`).toEqual(said.means({ status, noAnswer: false, currency: "usd" }, plan, "$40.00"));
    }
    // The website's page and the apps' door both ask, from the payment's own money.
    for (const file of ["src/app/disputes/[id]/page.tsx", "src/lib/app-door/disputes.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("bankInOtherMoney(dispute, about)");
      expect(source, file).toMatch(/\.means\(dispute, (plan|planFor\(dispute\)), [^)]+\)?, bankOtherMoney\)/);
      expect(source, file).toMatch(/giveBackWords\([^;]*bankOtherMoney\)/);
    }
    expect(said.writeTo("help@example.com").replace(/<\/?mail>/g, "")).toBe(`${Old.DISPUTE_WORDS.writeTo} help@example.com.`);
  });

  it("the box of take-backs, and what a press answers", () => {
    expect(said.takeBacksHead).toBe(`Money ${APP_NAME} takes back`);
    expect(said.takeBacksWords).toBe("You had collected your share of this payment before the bank decided for the customer.");
    expect(said.takeBacksWordsAtOnce).toBe("You had not collected your share of this payment yet when the bank decided for the customer. It was still in your Stripe account, and was taken back out of it.");
    expect(said.savedFight).toBe(`Saved. ${APP_NAME} sends the bank its record of this payment.`);
    expect(said.savedGiveBack).toBe(`Saved. ${APP_NAME} tells the bank that it does not contest this dispute.`);
    expect([said.takeBacksHead, said.takeBacksWords, said.takeBacksWordsAtOnce, said.savedFight, said.savedGiveBack]).toEqual([
      Old.DISPUTE_WORDS.takeBacksHead,
      Old.DISPUTE_WORDS.takeBacksWords,
      Old.DISPUTE_WORDS.takeBacksWordsAtOnce,
      Old.DISPUTE_WORDS.savedFight,
      Old.DISPUTE_WORDS.savedGiveBack,
    ]);
    // "Something went wrong. …" and "Not now" stand once, each in the area that had it first.
    expect(REQUEST_REFUSALS.wentWrong).toBe(Old.DISPUTE_WORDS.wrong);
    expect(APP_WORDS.notNow).toBe(Old.DISPUTE_WORDS.no);
    for (const { english } of [...sentencesOf(DISPUTE_WORDS), ...sentencesOf(DISPUTE_TERMS)]) expect([Old.DISPUTE_WORDS.wrong, Old.DISPUTE_WORDS.no, STATEMENT_WORDS.back]).not.toContain(english);
  });

  it("what only the app says", () => {
    expect(said.listTitle).toBe("Bank disputes");
    expect(flat(said.home(UNTIL))).toBe("A bank dispute waits for your answer until [2026-12-21T19:20:00.000Z].");
    expect(flat(said.home(UNTIL))).toBe(flat(Old.homeWords(UNTIL)));
    // One entry of the short list: the amount and where it stands, as the app used to put the two together.
    expect(said.listLine("$40.00", dispute())).toBe("$40.00: The bank is waiting for an answer.");
    for (const status of STATUSES) for (const stage of ["question", "chargeback"]) expect(said.listLine("$40.00", { stage, status, noAnswer: false })).toBe(`$40.00: ${Old.whereWords({ stage, status, noAnswer: false })}`);
    // The names of the two screens, which the apps carry.
    expect(DISPUTE_TITLES).toEqual({ dispute: "A bank dispute", owed: "Money owed back" });
  });
});

describe("a bank dispute's page in another language", () => {
  /** A made-up translation: the words stand in another order, and the customer's name comes last. */
  const pairs = (english: unknown, made: Record<string, string>): Translations => Object.fromEntries(sentencesOf(english).flatMap((one) => (made[one.name] ? [[one.name, [one.english, made[one.name]] as const]] : [])));
  const WORDS_XX = translated(
    DISPUTE_WORDS,
    pairs(DISPUTE_WORDS, {
      openingDispute: "Über <what></what> hat die Bank von {customer} einen Streit eröffnet.",
      "what.call": "die Zahlung vom <when></when> für Ihren Anruf mit {customer}",
      "what.month": "eine Zahlung (Monat {number}) für die Mitgliedschaft von {customer}",
      "answer.proofOn": "Am <when></when> hat {app} der Bank die Unterlagen geschickt.",
      "stands.waiting": "Die Bank wartet auf eine Antwort.",
      listLine: "<where></where> ({amount})",
      home: "Bis <when></when> wartet ein Streit auf Ihre Antwort.",
      opened: "Eröffnet",
      "reasons.other": "ein Grund ohne Worte ({reason})",
    }),
    false,
  );
  const TERMS_XX = translated(DISPUTE_TERMS, pairs(DISPUTE_TERMS, { chooseBy: "Bis <when></when> wählen. Danach kämpft {app}.", "means.free": "Ihre <earnings>Einnahmen</earnings> zeigen, wann es geht.", "means.lost": "Die {amount} gehören nicht mehr Ihnen ({app})." }), false);
  const told: DisputeTold = { language: "de", words: WORDS_XX, terms: TERMS_XX, titles: DISPUTE_TITLES, theCustomer: "der Kunde" };
  const xx = disputeLines(told);

  it("a translated sentence stands in its own order, and its moment is written in its language", () => {
    const opening = xx.opening(false, "Tom", THING);
    expect(flat(opening)).toBe("Über die Zahlung vom [2026-12-03T19:00:00.000Z] für Ihren Anruf mit Tom hat die Bank von Tom einen Streit eröffnet.");
    expect(writtenIn(opening)).toEqual(["de"]);
    expect(flat(xx.opening(false, null, { kind: "month", number: 2 }))).toBe("Über eine Zahlung (Monat 2) für die Mitgliedschaft von der Kunde hat die Bank von der Kunde einen Streit eröffnet.");
    expect(xx.answer(dispute({ answer: "proof", answeredAt: SENT }))).toEqual(["Am ", { day: SENT, written: "de" }, ` hat ${APP_NAME} der Bank die Unterlagen geschickt.`]);
    expect(xx.chooseBy(UNTIL)).toEqual(["Bis ", { day: UNTIL, written: "de" }, ` wählen. Danach kämpft ${APP_NAME}.`]);
    expect(xx.home(UNTIL)).toEqual(["Bis ", { day: UNTIL, written: "de" }, " wartet ein Streit auf Ihre Antwort."]);
    expect(xx.listLine("$40.00", dispute())).toBe("Die Bank wartet auf eine Antwort. ($40.00)");
    expect(xx.reason("something_new")).toBe("ein Grund ohne Worte (something_new)");
    expect(xx.openedWritten).toBe("de");
    expect(xx.means(dispute({ status: "won" }), "ask", "$40.00")).toEqual([{ kind: "free", sentence: "Ihre <earnings>Einnahmen</earnings> zeigen, wann es geht." }]);
    expect(cutAtEarnings("Ihre <earnings>Einnahmen</earnings> zeigen, wann es geht.")).toEqual({ before: "Ihre ", earnings: "Einnahmen", after: " zeigen, wann es geht." });
    expect(xx.means(dispute({ status: "lost" }), "ask", "$40.00")[0].sentence).toBe(`Die $40.00 gehören nicht mehr Ihnen (${APP_NAME}).`);
  });

  it("a line made of two sentences is written in one language: English while either of them waits", () => {
    // The opening sentence is translated, the name of a payment for added time is not: the whole line is English, and so is its moment.
    const added = xx.opening(false, "Tom", { kind: "call", startsAt: CALL, added: true });
    expect(flat(added)).toBe("Tom's bank has opened a dispute over the payment for your call with Tom on [2026-12-03T19:00:00.000Z] (the time added during the call).");
    expect(writtenIn(added)).toEqual(["en"]);
    // The same for a question, whose sentence waits while the payment's name is translated.
    expect(flat(xx.opening(true, "Tom", THING))).toBe(`Tom's bank has asked about ${WHAT}.`);
    // "the customer" follows the line: English in an English line, even where the reader has a word for it.
    expect(flat(xx.opening(true, null, THING))).toBe("the customer's bank has asked about the payment for your call with the customer on [2026-12-03T19:00:00.000Z].");
    // The website's own names wait too: the line is English.
    const web = disputeLines({ ...told, web: WEB });
    expect(flat(web.opening(false, "Tom", { kind: "gift", tip: true, callStartsAt: CALL, project: null }))).toBe("Tom's bank has opened a dispute over a tip for the call on [2026-12-03T19:00:00.000Z] from Tom.");
    // An entry of the list whose state has no translation yet.
    expect(xx.listLine("$40.00", dispute({ status: "won" }))).toBe("$40.00: It has ended: the payment stands.");
    // A sentence that waits alone is English, with an English day.
    expect(xx.answer(dispute({ answer: "given_in", answeredAt: SENT }))).toEqual([`${APP_NAME} told the bank that it does not contest this dispute on `, { day: SENT, written: "en" }, "."]);
  });

  it("a test server that marks what waits shows each sentence whole between its marks, in English", () => {
    const marked = disputeLines({ language: "de", words: translated(DISPUTE_WORDS, {}, true), terms: translated(DISPUTE_TERMS, {}, true), titles: translated(DISPUTE_TITLES, {}, true), theCustomer: translated(CALL_WORDS, {}, true).theCustomer });
    expect(flat(marked.chooseBy(UNTIL))).toBe(`‹Choose by [2026-12-21T19:20:00.000Z]. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.›`);
    expect(writtenIn(marked.chooseBy(UNTIL))).toEqual(["en"]);
    expect(flat(marked.opening(false, "Tom", THING))).toBe("‹Tom's bank has opened a dispute over ‹the payment for your call with Tom on [2026-12-03T19:00:00.000Z]›.›");
    expect(marked.title(false)).toBe("‹A bank dispute›");
    expect(marked.openedWritten).toBe("en");
  });

  it("the server's reader hands the reader's words: English for English, and English while nothing is translated", () => {
    expect(flat(disputeSaidIn("en").opening(false, "Tom", THING))).toBe(`Tom's bank has opened a dispute over ${WHAT}.`);
    expect(flat(disputeSaidIn("de").chooseBy(UNTIL)).replace(/[‹›]/g, "")).toBe(flat(said.chooseBy(UNTIL)));
    // Only the website asks for the website's own names; the door reads "a payment" for money it never shows.
    const gift: Thing = { kind: "gift", tip: true, callStartsAt: null, project: null };
    expect(flat(disputeSaidIn("en", true).opening(false, "Tom", gift))).toBe("Tom's bank has opened a dispute over a tip from Tom.");
    expect(flat(disputeSaidIn("en").opening(false, "Tom", gift))).toBe("Tom's bank has opened a dispute over a payment.");
  });
});

describe("a moment in a sentence, written out for the reader's account", () => {
  const reader = { timeZone: "America/New_York" };

  it("in English as the emails write it; in another language the same parts, as that language writes them", () => {
    expect(whenSaid(reader, CALL, "en")).toBe("Thursday, December 3 at 2:00 PM EST");
    expect(whenSaid({ timeZone: null }, CALL, "en")).toBe(whenFor({ timeZone: null }, CALL));
    const german = whenSaid(reader, CALL, "de");
    expect(german).toContain("Donnerstag, 3. Dezember");
    expect(german).toContain("14:00");
    expect(german).not.toContain("December");
  });

  it("a sentence in parts becomes one text with each moment written in the language of its sentence", () => {
    const text = (parts: readonly OwedPart[]) => textOf(parts, (moment, written) => whenSaid(reader, moment, written));
    expect(text(said.opening(false, "Tom", THING))).toBe("Tom's bank has opened a dispute over the payment for your call with Tom on Thursday, December 3 at 2:00 PM EST.");
    expect(text([{ bold: "$12.38" }, ": from ", { day: CALL, written: "en" }, "."])).toBe("$12.38: from Thursday, December 3 at 2:00 PM EST.");
    expect(text(["Am ", { day: CALL, written: "de" }, "."])).toBe(`Am ${whenSaid(reader, CALL, "de")}.`);
  });
});

describe("where a bank dispute's sentences stand", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const mine: Area[] = ["dispute-titles", "dispute", "dispute-terms", "dispute-web", "dispute-refusals", "owed", "owed-terms", "owed-refusals"];

  it("in eight areas, side by side in the list in this order", () => {
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf(mine[0]), names.indexOf(mine[0]) + mine.length)).toEqual(mine);
    expect(AREAS.dispute).toBe(DISPUTE_WORDS);
    expect(AREAS["dispute-terms"]).toBe(DISPUTE_TERMS);
    expect(AREAS["dispute-web"]).toBe(DISPUTE_WEB_WORDS);
    expect(AREAS["dispute-titles"]).toBe(DISPUTE_TITLES);
    expect(AREAS["dispute-refusals"]).toBe(DISPUTE_REFUSALS);
    expect(AREAS["owed-refusals"]).toBe(OWED_REFUSALS);
    // Sentences only: nothing in an area is a function or a number.
    for (const area of mine) {
      const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
      expect(count(AREAS[area]), area).toBe(sentencesOf(AREAS[area]).length);
    }
  });

  it("the choice and what each means stand in an area of their own, for the lawyer", () => {
    expect(Object.keys(DISPUTE_TERMS)).toEqual(["chooseHead", "chooseBy", "fight", "fightWords", "giveBack", "giveBackWords", "giveBackWordsBankOtherMoney", "means"]);
    expect(Object.keys(DISPUTE_TERMS.means)).toEqual(["network", "networkOtherMoney", "open", "free", "lost", "lostBankOtherMoney"]);
    // Nothing of it stands in the plain area too.
    const plain = sentencesOf(DISPUTE_WORDS).map((one) => one.english);
    for (const { english } of sentencesOf(DISPUTE_TERMS)) expect(plain).not.toContain(english);
  });

  it("the phone apps carry only the two screens' names, and the door never reads the website's own names", () => {
    const apps = source("mobile/src/lib/words.ts");
    expect(apps).toContain('"dispute-titles": DISPUTE_TITLES');
    for (const area of mine.filter((one) => one !== "dispute-titles")) expect(apps, area).not.toContain(`"${area}"`);
    expect(apps).not.toMatch(/\n {2}(dispute|owed): /);
    for (const screen of ["mobile/src/app/hosting/disputes/[id].tsx", "mobile/src/app/hosting/owed/[id].tsx"]) {
      expect(source(screen), screen).toContain('useWords("dispute-titles")');
      // No title is written in the screen itself any more.
      expect(source(screen), screen).not.toMatch(/\?\? "/);
    }
    for (const door of ["src/lib/app-door/disputes.ts", "src/lib/app-door/owed.ts", "src/lib/app-door/disputes-shown.ts", "src/lib/app-door/account-time.ts", "src/lib/app-door/earnings.ts"]) {
      const file = source(door);
      expect(file, door).not.toContain("web-words");
      expect(file, door).not.toMatch(/SaidIn\([^()]*,\s*true\)/);
      expect(file, door).not.toContain('"dispute-web")');
    }
    // The website's pages are the ones that ask for them.
    for (const page of ["src/app/disputes/[id]/page.tsx", "src/app/debts/[id]/page.tsx"]) expect(source(page), page).toMatch(/SaidIn\(language, true\)/);
    // The name on the browser's tab is English for the founder's view, as the page under it is; a host's is in her language.
    for (const page of ["src/app/disputes/[id]/page.tsx", "src/app/debts/[id]/page.tsx"]) expect(source(page), page).toContain('words(asFounder ? ENGLISH : await viewerLanguage(), "dispute-titles")');
    // Nothing the apps are sent from the plain areas names such money.
    for (const area of ["dispute-titles", "dispute", "dispute-terms", "owed", "owed-terms"] as Area[]) for (const { english } of sentencesOf(AREAS[area])) expect(english, area).not.toMatch(/project|contribut|diary|\btip(s|ped|ping)?\b|gift/i);
    expect(sentencesOf(DISPUTE_WEB_WORDS).map((one) => one.english)).toEqual(["a tip from {customer}", "a tip for the call on <when></when> from {customer}", "a contribution from {customer}", 'a contribution to "{project}" from {customer}']);
  });

  it("the files the door reads hold nothing about a project, a contribution, a diary or a tip: no sentence, no piece, no note", () => {
    for (const path of ["src/lib/disputes/page-words.ts", "src/lib/disputes/owed-words.ts", "src/lib/disputes/page-lines.ts", "src/lib/disputes/owed-lines.ts", "src/lib/disputes/refusal-words.ts", "src/lib/home/dispute-titles.ts"]) {
      const file = source(path).toLowerCase();
      for (const word of ["project", "contribut", "diary"]) expect(file, path).not.toContain(word);
      expect(file, path).not.toMatch(/\btip(s|ped|ping)?\b/);
    }
  });

  it("the website's own files read these sentences from here", () => {
    const page = source("src/app/disputes/[id]/page.tsx");
    for (const read of ["said.labels.amount", "said.labels.reason", "said.labels.opened", "said.labels.where", "said.chooseHead", "said.fight", "said.fightWords", "said.giveBack", "said.writeTo(", "said.takeBacksHead", "said.takeBacksWords"]) expect(page, read).toContain(read);
    for (const made of ["said.title(", "said.opening(", "said.where(", "said.reason(", "said.chooseBy(", "said.giveBackWords(", "said.chosen(", "said.answer(", "said.means("]) expect(page, made).toContain(made);
    expect(page).toContain("disputeSaidIn(language, true)");
    expect(page).toContain('words(language, "statement").back');
    const actions = source("src/app/disputes/[id]/actions.ts");
    for (const read of ["said.savedFight", "said.savedGiveBack", 'words(language, "request-refusals").wentWrong', "refusalSaid(error, language)"]) expect(actions, read).toContain(read);
    // The sentences are written once: none of them still stands in the page beside the shared words.
    for (const sentence of ["You chose: fight it.", "The bank is waiting for an answer.", `${APP_NAME} sent the bank its record`, `What should ${APP_NAME} do?`, "While this is open, the money", "What I wrote", '"Hosting"']) expect(page, sentence).not.toContain(sentence);
    // What only the app says is read by no page of the website.
    for (const file of [page, actions]) for (const only of ["listTitle", "listLine(", ".home(", "notNow"]) expect(file, only).not.toContain(only);
    // The founder's own sentences stay written in the page.
    for (const piece of ["The host chose: fight it.", "The app sent the bank its record of this payment", "Taken back from the host", "At Stripe:", "← Payments", "What the host wrote: "]) expect(page, piece).toContain(piece);
    // The door's addresses answer in the asker's language.
    for (const address of ["src/app/api/app/hosting/disputes/[id]/route.ts", "src/app/api/app/hosting/disputes/[id]/choose/route.ts", "src/app/api/app/hosting/owed/[id]/route.ts", "src/app/api/app/hosting/owed/[id]/object/route.ts"]) expect(source(address), address).toContain("asked.language");
  });

  it("a press that is refused knows its sentence, and is found in the area for refusals", () => {
    expect(DISPUTE_REFUSALS).toEqual({
      chooseOne: "Choose one of the two.",
      notFound: "Dispute not found.",
      alreadyChosen: "This has already been chosen. The first choice stands.",
      nothingToChoose: "There is nothing to choose here any more: the time to choose is over, or the bank is no longer waiting for an answer.",
    });
    for (const sentence of Object.values(DISPUTE_REFUSALS)) {
      const refusal = new ChoiceError(sentence);
      expect(refusal).toBeInstanceOf(Refusal);
      expect([refusal.message, refusal.sentence]).toEqual([sentence, sentence]);
      expect(refusalSaid(refusal, "en")).toBe(sentence);
      expect(refusalSaid(refusal, "de")).toBe(sentence);
    }
    const choose = source("src/lib/disputes/choose.ts");
    for (const key of Object.keys(DISPUTE_REFUSALS)) expect(choose, key).toContain(`new ChoiceError(DISPUTE_REFUSALS.${key})`);
    expect(choose).not.toMatch(/new ChoiceError\("/);
    expect(words("de", "dispute-refusals").notFound).toBe("Dispute not found.");
  });

  it("what the messages about a take-back and the founder's notices call a payment is still written where it was, in the same words; a dispute's own messages read these areas", () => {
    const record = source("src/lib/disputes/record.ts");
    // A dispute's messages to its host and its customer are written from the payment as the code knows it, never from these English words.
    expect(record).toContain("thing: about.thing,");
    expect(record.match(/about\.what\(/g)).toEqual(["about.what("]);
    expect(record).toContain('what: about.what("founder", founder, names),');
    for (const piece of [
      "? `the payment for your call with ${names.customer} on ${whenFor(person, row.call.startsAt)}${added}`",
      'const added = row.extensionId ? " (the time added during the call)" : "";',
      "? `a payment for ${names.customer}'s membership with you (month ${row.number})`",
      'const thing = tip ? `a tip${tipCallStartsAt ? ` for the call on ${whenFor(person, tipCallStartsAt)}` : ""}` : `a contribution${project ? ` to "${project}"` : ""}`;',
      'return role === "host" ? `${thing} from ${names.customer}`',
    ])
      expect(record, piece).toContain(piece);
  });
});
