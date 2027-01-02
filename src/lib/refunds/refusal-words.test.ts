import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Only the refusals are tried here: the steps that throw them ask the database, and the check scripts cover those.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

// A made-up German translation of a few of the refusals, laid over the real area: no translation file is read for
// it. One of them puts the amount at the other end of its sentence.
const made = vi.hoisted(() => ({
  german: {
    partialAtMost: ['A partial refund can be {amount} at most. For more, choose "Full refund".', "Für mehr „Volle Rückerstattung“ wählen: eine Teilrückerstattung kann höchstens {amount} sein."],
    beingDecided: [
      "The charge for this call is being decided right now (its record is under review at {app}, or the money is just being taken), so it cannot be answered here at the moment.",
      "{app} prüft gerade, was für dieses Gespräch berechnet wird.",
    ],
    collectedCard: ["The host has already been paid for this call. A refund now has to go through support.", "Die Gastgeberin wurde für dieses Gespräch schon bezahlt."],
    moreThanLeftRefund: ["That is more than what is left to refund.", "Das ist mehr, als noch zu erstatten ist."],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = translated(real.AREAS["refund-refusals"], made.german);
  return { ...real, words: (language: string, area: string) => (area === "refund-refusals" && language === "de" ? german : real.words(language as never, area as never)) };
});

import type { Payment } from "@/db/schema";
import { isRefusal } from "@/lib/home/refusal";
import { MoneyError } from "@/lib/payments/operations";
import { COLLECTED_WORDS } from "@/lib/payments/rules";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { REFUND_REFUSALS } from "./refusal-words";
import { AMOUNT_CHANGED, checkedAnswer, PARTIAL_NOT_YET, partialTooMuch, partialTooMuchRefusal, RequestError } from "./rules";

const payment = { id: "p1", kind: "card", bookedCents: 2000 } as Pick<Payment, "id" | "kind" | "bookedCents">;
const thrown = (run: () => unknown): RequestError => {
  try {
    run();
  } catch (error) {
    if (error instanceof RequestError) return error;
  }
  throw new Error("nothing was refused");
};

describe('what a refund is refused with (the area "refund-refusals"; plans/171, part 4, piece 4f)', () => {
  it("every sentence, word for word as it always was", () => {
    expect(REFUND_REFUSALS).toEqual({
      chooseReason: "Choose a reason.",
      writeSentence: "Please write a sentence about what went wrong.",
      tooLate: "A refund can no longer be asked for on this call.",
      onlyHostAnswers: "Only the host of this call can answer.",
      noRequest: "There is no refund request on this call.",
      alreadyAnswered: "This request has already been answered.",
      stillWorkedOut: "The charge for this call is still being worked out. Please answer in a few minutes.",
      beingDecided: "The charge for this call is being decided right now (its record is under review at {app}, or the money is just being taken), so it cannot be answered here at the moment.",
      alreadyTaken: "The money for this call has already been taken, so it can no longer be lowered. You can still give a refund, or say no.",
      chooseEach: "Choose an answer for each charge.",
      partialNotYet: "The amount for this call is not final yet. A partial refund can be given in a few minutes.",
      amountChanged: "The amount for this call changed while you were looking. Nothing was saved. Look again.",
      typeAmount: "Type how much to refund.",
      partialAtMost: 'A partial refund can be {amount} at most. For more, choose "Full refund".',
      partialTooSmall: 'This charge is too small for a partial refund. Choose "Full refund" or "No refund".',
      noLongerSo: "This is no longer as the screen showed it. Nothing was changed. Look again.",
      notTakenYet: "The money for this call has not been taken yet. Answer for each charge instead.",
      nothingToDecline: "The charge for this call is still being decided, so there is nothing to say no to yet.",
      onItsWay: "A refund for this call is on its way. Look again in a minute.",
      onlyHostRefunds: "Only the host of this call can refund it.",
      paymentNotFound: "Payment not found.",
      enterAmount: "Enter an amount to refund.",
      formStale: "That form is no longer valid. Reload the page and try again.",
      needEarnings: "You need {need} in earnings that are ready. You have {have}.",
      collectedCard: "The host has already been paid for this call. A refund now has to go through support.",
      collectedMember: "The host has already been paid for this call. Giving time back now has to go through support.",
      moreThanLeftRefund: "That is more than what is left to refund.",
      moreThanLeftGiveBack: "That is more than what is left to give back.",
      notStarted: "No refund was started: another money action on this payment is still being confirmed with Stripe, or something went wrong before anything was sent. Nothing was given back. Look at the payment again in a minute.",
      stripeRefused: "Stripe refused the refund of {amount}. Nothing was given back. You can try again.",
      stripeRefusedWhy: "Stripe refused the refund of {amount} ({why}). Nothing was given back. You can try again.",
    });
  });

  it("is an area of refusals, and none of its sentences stands in another such area", () => {
    expect(AREAS["refund-refusals"]).toBe(REFUND_REFUSALS);
    expect(refusalAreas()).toContain("refund-refusals");
    const mine = new Set<string>(Object.values(REFUND_REFUSALS));
    for (const area of refusalAreas().filter((one) => one !== "refund-refusals")) {
      const theirs = JSON.stringify(AREAS[area]);
      for (const sentence of mine) expect(theirs.includes(JSON.stringify(sentence)), `${area}: ${sentence}`).toBe(false);
    }
  });

  it("the check of one charge's answer throws refusals that know their sentence, and read as before", () => {
    const none = thrown(() => checkedAnswer(payment, [], 2000));
    expect([none.message, isRefusal(none, REFUND_REFUSALS.chooseEach)]).toEqual(["Choose an answer for each charge.", true]);
    const early = thrown(() => checkedAnswer(payment, [{ paymentId: "p1", choice: "less", refundCents: 500 }], null));
    expect([early.message, isRefusal(early, PARTIAL_NOT_YET)]).toEqual(["The amount for this call is not final yet. A partial refund can be given in a few minutes.", true]);
    const changed = thrown(() => checkedAnswer(payment, [{ paymentId: "p1", choice: "less", refundCents: 500, mostCents: 1 }], 2000));
    expect([changed.message, isRefusal(changed, AMOUNT_CHANGED)]).toEqual(["The amount for this call changed while you were looking. Nothing was saved. Look again.", true]);
    const untyped = thrown(() => checkedAnswer(payment, [{ paymentId: "p1", choice: "less", refundCents: null }], 2000));
    expect([untyped.message, isRefusal(untyped, REFUND_REFUSALS.typeAmount)]).toEqual(["Type how much to refund.", true]);
    const over = thrown(() => checkedAnswer(payment, [{ paymentId: "p1", choice: "less", refundCents: 1960 }], 2000));
    expect([over.message, isRefusal(over, REFUND_REFUSALS.partialAtMost), over.values]).toEqual(['A partial refund can be $19.50 at most. For more, choose "Full refund".', true, { amount: "$19.50" }]);
  });

  it("a partial refund that is too large: the red line and the refusal are the one sentence", () => {
    expect(partialTooMuch(1950)).toBe('A partial refund can be $19.50 at most. For more, choose "Full refund".');
    expect(partialTooMuchRefusal(1950).message).toBe(partialTooMuch(1950));
    expect(partialTooMuch(0)).toBe('This charge is too small for a partial refund. Choose "Full refund" or "No refund".');
    expect(partialTooMuchRefusal(0).message).toBe(partialTooMuch(0));
    expect(isRefusal(partialTooMuchRefusal(-10), REFUND_REFUSALS.partialTooSmall)).toBe(true);
  });

  it("the amount of that sentence is in the money of the payment (plans/182, part 10); US dollars as they always were", () => {
    expect(partialTooMuch(1950, REFUND_REFUSALS, "en", "aud")).toBe('A partial refund can be A$19.50 at most. For more, choose "Full refund".');
    const refusal = partialTooMuchRefusal(1950, "aud");
    expect([refusal.message, isRefusal(refusal, REFUND_REFUSALS.partialAtMost), refusal.values]).toEqual([partialTooMuch(1950, REFUND_REFUSALS, "en", "aud"), true, { amount: "A$19.50" }]);
    // Whoever catches it says it in the reader's language, the amount as it is.
    expect(refusalSaid(refusal, "de")).toBe("Für mehr „Volle Rückerstattung“ wählen: eine Teilrückerstattung kann höchstens A$19.50 sein.");
    // Too small for a partial refund names no amount, in any money.
    expect(partialTooMuch(0, REFUND_REFUSALS, "en", "aud")).toBe(partialTooMuch(0));
    // Named as US dollars it is the sentence it always was, with no mark at the thousand, as before.
    expect(partialTooMuch(1950, REFUND_REFUSALS, "en", "usd")).toBe(partialTooMuch(1950));
    expect(partialTooMuch(249950, REFUND_REFUSALS, "en", "usd")).toBe('A partial refund can be $2499.50 at most. For more, choose "Full refund".');
    expect(partialTooMuchRefusal(249950).values).toEqual({ amount: "$2499.50" });
  });

  it("after the host has collected: the money step's own sentences are these", () => {
    expect(COLLECTED_WORDS).toEqual({ card: REFUND_REFUSALS.collectedCard, member: REFUND_REFUSALS.collectedMember });
  });

  it("more than is left of a payment: both money steps refuse with a sentence of the area, so a host reads it in her language", () => {
    const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
    expect(source("src/lib/payments/actions.ts")).toContain("if (input.amountCents > available) throw new MoneyError(REFUND_REFUSALS.moreThanLeftRefund);");
    expect(source("src/lib/membership/give-back.ts")).toContain("throw new MoneyError(REFUND_REFUSALS.moreThanLeftGiveBack);");
    for (const path of ["src/lib/payments/actions.ts", "src/lib/membership/give-back.ts"]) expect(source(path), path).not.toContain('"That is more than what is left');
    const card = new MoneyError(REFUND_REFUSALS.moreThanLeftRefund);
    expect([card.message, isRefusal(card, REFUND_REFUSALS.moreThanLeftRefund)]).toEqual(["That is more than what is left to refund.", true]);
    expect(refusalSaid(card, "de")).toBe("Das ist mehr, als noch zu erstatten ist.");
    // The member's one has no translation yet: as it always read.
    expect(refusalSaid(new MoneyError(REFUND_REFUSALS.moreThanLeftGiveBack), "de")).toBe("That is more than what is left to give back.");
    // The step behind the refund form hands what came of a card refund the words of the language it was handed.
    expect(source("src/lib/refunds/give-back.ts")).toContain('refundAnswer(outcome, decidedAs === "admin" ? "founder" : "host", refused, { refund: said, refusals, language })');
  });

  it("the founder, deciding in a host's place, is answered in English (as closing a request always was)", () => {
    const actions = readFileSync(join(process.cwd(), "src/app/calls/[id]/actions.ts"), "utf8");
    // Answering and declining: the notice and a refusal alike follow the one language.
    expect(actions.split('const language = who?.as === "admin" ? ENGLISH : await viewerLanguage();')).toHaveLength(3);
    // A payment's own refund form is the host's only (plans/178, part 2): never with an admin's login, so in her language.
    expect(actions).toContain("adminLogin: false,");
    expect(actions).toContain("language: await viewerLanguage(),");
    expect(actions).toContain("notice = requestProblem(error, ENGLISH);");
  });

  it("whoever catches one says it in the reader's language, with its values, in that language's own order", () => {
    expect(refusalSaid(partialTooMuchRefusal(1950), "de")).toBe("Für mehr „Volle Rückerstattung“ wählen: eine Teilrückerstattung kann höchstens $19.50 sein.");
    expect(refusalSaid(new RequestError(REFUND_REFUSALS.beingDecided, { app: "Creator Blvd" }), "de")).toBe("Creator Blvd prüft gerade, was für dieses Gespräch berechnet wird.");
    // The money step's refusal, thrown under its own kind of error.
    expect(refusalSaid(new MoneyError(COLLECTED_WORDS.card), "de")).toBe("Die Gastgeberin wurde für dieses Gespräch schon bezahlt.");
    // One with no translation yet, and every one in English, reads as it always did.
    expect(refusalSaid(new RequestError(REFUND_REFUSALS.chooseReason), "de")).toBe("Choose a reason.");
    expect(refusalSaid(partialTooMuchRefusal(1950), "en")).toBe('A partial refund can be $19.50 at most. For more, choose "Full refund".');
  });
});
