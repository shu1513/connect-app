import { describe, expect, it, vi } from "vitest";

// The words and the sums only: what asks the database is covered by scripts/owed-check.ts.
vi.mock("@/db", () => ({ db: {}, schema: {} }));
vi.mock("@/lib/refunds/emails", () => ({ queueRefundEmail: async () => undefined }));

import { refundAnswer, refundEstimate, refundReason, type RefundAnswerSaid, type RefundOutcome } from "./founder-refund";
import { APP_NAME } from "@/lib/home/app-name";
import { REFUND_WORDS } from "@/lib/home/refund-words";
import { translated } from "@/lib/home/translated";
import { REFUND_REFUSALS } from "@/lib/refunds/refusal-words";

const done: RefundOutcome = { paymentId: "p", amountCents: 500, status: "done", stripeRefundId: "re_1", failure: null, failedAfterAll: false, afterCollection: true, hostOwesCents: 464, sentCents: 1238, takeBack: "not_yet", memberTime: null, memberPaidBack: false };

describe("what the founder is told about a refund (plans/46-part-3-money-owed.md, decision 11)", () => {
  it("says the amount that was written down, never the one a form sent", () => {
    expect(refundAnswer(done, "founder")).toContain(`$5.00 was given back to the customer from ${APP_NAME}'s money. The host's share shrank by $4.64.`);
  });

  it("says nothing was started when there is no line, or the refusal the request came back with", () => {
    expect(refundAnswer(null, "founder")).toContain("No refund was started");
    expect(refundAnswer(null, "founder", "That is more than what is left to refund.")).toBe("That is more than what is left to refund.");
  });

  it("tells a refund Stripe has accepted from one it has not answered about", () => {
    expect(refundAnswer({ ...done, status: "in_progress" }, "founder")).toContain("Stripe has accepted it and has not confirmed it yet");
    const unknown = refundAnswer({ ...done, status: "in_progress", stripeRefundId: null }, "founder");
    // Nothing is said that is not known: neither that Stripe was asked, nor that an answer comes in minutes.
    expect(unknown).toContain("what came of it at Stripe is not confirmed yet: it may have gone through, or it may not have reached Stripe");
    expect(unknown).toContain("at the longest a day");
    expect(unknown).toContain("do not refund it a second time before that");
    expect(unknown).not.toContain("the app asked Stripe");
    expect(unknown).not.toContain("accepted");
  });

  it("does not say \"given back\" for a refund Stripe has failed after all, while the app is still undoing it", () => {
    const told = refundAnswer({ ...done, failedAfterAll: true, failure: "expired_or_canceled_card" }, "founder");
    expect(told).toContain("failed at Stripe after it had first gone through (expired_or_canceled_card): the guest did not get the money");
    expect(told).not.toContain("was given back");
  });

  it("gives Stripe's reason for a refusal", () => {
    expect(refundAnswer({ ...done, status: "failed", failure: "insufficient_funds" }, "founder")).toBe("Stripe refused the refund of $5.00 (insufficient_funds). Nothing was given back. You can try again.");
    expect(refundAnswer({ ...done, status: "failed" }, "founder")).toBe("Stripe refused the refund of $5.00. Nothing was given back. You can try again.");
  });

  it("promises a notice only where something can be owed, and nothing it does not know yet", () => {
    const early = refundAnswer(done, "founder");
    expect(early).toContain("works out whether the host owes anything for it (never more than is left of the $12.38 that was sent to them)");
    expect(early).toContain("If they do, they are told");
    expect(early).not.toContain("and tells them");
    const none = refundAnswer({ ...done, sentCents: 0 }, "founder");
    expect(none).toContain("Nothing can be taken back for it");
    expect(none).not.toContain("tells them");
    expect(refundAnswer({ ...done, takeBack: "nothing" }, "founder")).toContain("Nothing can be taken back for it");
    expect(refundAnswer({ ...done, takeBack: { status: "told", amountCents: 464 } }, "founder")).toContain("The host owes $4.64 and has been told.");
    expect(refundAnswer({ ...done, takeBack: { status: "waiting", amountCents: 464 } }, "founder")).toContain("The app does not take it by itself");
  });

  it("says where the take-back stands now, also when the same form is sent again later", () => {
    const at = (status: string, amountCents = 464) => refundAnswer({ ...done, takeBack: { status, amountCents } }, "founder");
    expect(at("objected")).toContain("has objected: nothing is taken until you have decided");
    expect(at("answered")).toContain("their objection was answered");
    expect(at("taking")).toContain("Stripe is being asked right now");
    expect(at("taken", 0)).toContain("What the host owed for it has been taken back.");
    expect(at("settled")).toContain("was settled outside the app");
    expect(at("cancelled")).toContain("was called off: the host owes nothing for it");
    // Never "owes ... and has been told" once it is over.
    for (const status of ["taken", "settled", "cancelled", "taking"]) expect(at(status)).not.toContain("and has been told");
  });

  it("before collection nobody owes anything, and a host is told only that it was sent", () => {
    expect(refundAnswer({ ...done, afterCollection: false, hostOwesCents: 0 }, "founder")).toBe("$5.00 was given back to the customer. The host had not collected this share, so nobody owes anything.");
    expect(refundAnswer({ ...done, afterCollection: false, hostOwesCents: 0 }, "host")).toBe("The refund of $5.00 was sent to the guest.");
  });

  it("every amount is in the money of the payment (plans/182, part 10): none is left a plain dollar", () => {
    const aud: RefundOutcome = { ...done, currency: "aud" };
    expect(refundAnswer(aud, "founder")).toBe(
      `A$5.00 was given back to the customer from ${APP_NAME}'s money. The host's share shrank by A$4.64. The app now works out whether the host owes anything for it (never more than is left of the A$12.38 that was sent to them), usually within a minute. If they do, they are told, and it is listed under "Money hosts owe back".`,
    );
    expect(refundAnswer({ ...aud, takeBack: { status: "told", amountCents: 464 } }, "founder")).toContain("The host's share shrank by A$4.64. The host owes A$4.64 and has been told.");
    expect(refundAnswer({ ...aud, status: "failed", failure: "insufficient_funds" }, "founder")).toBe("Stripe refused the refund of A$5.00 (insufficient_funds). Nothing was given back. You can try again.");
    expect(refundAnswer({ ...aud, status: "in_progress" }, "founder")).toBe("The refund of A$5.00 is on its way: Stripe has accepted it and has not confirmed it yet. The app finishes it by itself. What the host owes is worked out once it is confirmed.");
    expect(refundAnswer({ ...aud, afterCollection: false, hostOwesCents: 0 }, "founder")).toBe("A$5.00 was given back to the customer. The host had not collected this share, so nobody owes anything.");
    expect(refundAnswer({ ...aud, afterCollection: false, hostOwesCents: 0 }, "host")).toBe("The refund of A$5.00 was sent to the guest.");
    expect(refundAnswer({ ...aud, memberTime: "card", takeBack: { status: "told", amountCents: 464 } }, "founder")).toContain(`A$5.00 of the member's time was given back: its money is owed to the member's card, and is sent there by itself, from ${APP_NAME}'s money.`);
    // Every reading, where the take-back stands and what kind of call it was: no "$" without its "A".
    const takeBacks: RefundOutcome["takeBack"][] = ["not_yet", "nothing", ...["waiting", "told", "objected", "answered", "taking", "taken", "settled", "cancelled"].map((status) => ({ status, amountCents: 464 }))];
    for (const takeBack of takeBacks)
      for (const memberTime of [null, "free", "card"] as const)
        for (const status of ["done", "in_progress", "failed"] as const)
          for (const afterCollection of [true, false]) {
            const one: RefundOutcome = { ...aud, takeBack, memberTime, status, afterCollection };
            for (const as of ["founder", "host"] as const) expect(refundAnswer(one, as), JSON.stringify(one)).not.toMatch(/(^|[^A])\$/);
            // Named as US dollars, it is what a refund without a money reads.
            expect(refundAnswer({ ...one, currency: "usd" }, "founder")).toBe(refundAnswer({ ...one, currency: undefined }, "founder"));
          }
  });
});

describe("what a host is told about her own card refund, in her language (plans/171, part 4, piece 4f)", () => {
  // Her refund is never one after collection: she cannot give back what she has collected.
  const hers: RefundOutcome = { ...done, afterCollection: false, hostOwesCents: 0, sentCents: 0 };
  // Every reading a host can get, with the sentence it had before it was moved into the areas.
  const readings: Array<[RefundOutcome | null, string | null, string]> = [
    [null, null, "No refund was started: another money action on this payment is still being confirmed with Stripe, or something went wrong before anything was sent. Nothing was given back. Look at the payment again in a minute."],
    [null, "That is more than what is left to refund.", "That is more than what is left to refund."],
    [{ ...hers, status: "failed" }, null, "Stripe refused the refund of $5.00. Nothing was given back. You can try again."],
    [{ ...hers, status: "failed", failure: "insufficient_funds" }, null, "Stripe refused the refund of $5.00 (insufficient_funds). Nothing was given back. You can try again."],
    [{ ...hers, status: "failed" }, "This payment has nothing to refund from.", "Stripe refused the refund of $5.00 (This payment has nothing to refund from.). Nothing was given back. You can try again."],
    [{ ...hers, status: "in_progress" }, null, "The refund of $5.00 is on its way: Stripe has accepted it and has not confirmed it yet. The app finishes it by itself."],
    [
      { ...hers, status: "in_progress", stripeRefundId: null },
      null,
      "The refund of $5.00 was recorded, and what came of it at Stripe is not confirmed yet: it may have gone through, or it may not have reached Stripe. The app finds out by itself; mostly that takes a few minutes, at the longest a day. Wait until the payment's page shows what happened, and do not refund it a second time before that.",
    ],
    [{ ...hers, failedAfterAll: true }, null, "The refund of $5.00 failed at Stripe after it had first gone through: the guest did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it."],
    [
      { ...hers, failedAfterAll: true, failure: "expired_or_canceled_card" },
      null,
      "The refund of $5.00 failed at Stripe after it had first gone through (expired_or_canceled_card): the guest did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it.",
    ],
    [hers, null, "The refund of $5.00 was sent to the guest."],
  ];
  // A made-up German translation of some of them, the amount at another place than English has it. No translation file is read.
  const german: RefundAnswerSaid = {
    refund: translated(REFUND_WORDS, {
      refundSent: [REFUND_WORDS.refundSent, "Der Kunde hat die Erstattung bekommen: {amount}."],
      refundAccepted: [REFUND_WORDS.refundAccepted, "Stripe hat die Erstattung angenommen und noch nicht bestätigt: {amount}."],
      refundFailedAfterWhy: [REFUND_WORDS.refundFailedAfterWhy, "Bei Stripe gescheitert ({why}): die Erstattung von {amount} kam nicht an."],
    }),
    refusals: translated(REFUND_REFUSALS, {
      notStarted: [REFUND_REFUSALS.notStarted, "Es wurde keine Erstattung begonnen."],
      stripeRefusedWhy: [REFUND_REFUSALS.stripeRefusedWhy, "Nichts wurde erstattet ({why}): Stripe hat die Erstattung von {amount} abgelehnt."],
    }),
    language: "de",
  };

  it("in English every reading is word for word what it was", () => {
    for (const [outcome, refused, was] of readings) expect(refundAnswer(outcome, "host", refused)).toBe(was);
  });

  it("each sentence stands once: in the area \"refund\", or among the refusals where nothing was given back", () => {
    expect([REFUND_WORDS.refundSent, REFUND_WORDS.refundAccepted, REFUND_WORDS.refundRecorded, REFUND_WORDS.refundFailedAfter, REFUND_WORDS.refundFailedAfterWhy]).toEqual([
      "The refund of {amount} was sent to the guest.",
      "The refund of {amount} is on its way: Stripe has accepted it and has not confirmed it yet. The app finishes it by itself.",
      "The refund of {amount} was recorded, and what came of it at Stripe is not confirmed yet: it may have gone through, or it may not have reached Stripe. The app finds out by itself; mostly that takes a few minutes, at the longest a day. Wait until the payment's page shows what happened, and do not refund it a second time before that.",
      "The refund of {amount} failed at Stripe after it had first gone through: the guest did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it.",
      "The refund of {amount} failed at Stripe after it had first gone through ({why}): the guest did not get the money. The app is undoing its record of it, which takes a few minutes; nobody owes anything for it.",
    ]);
    const refusals = Object.values(REFUND_REFUSALS) as string[];
    for (const sentence of [REFUND_WORDS.refundSent, REFUND_WORDS.refundAccepted, REFUND_WORDS.refundRecorded, REFUND_WORDS.refundFailedAfter, REFUND_WORDS.refundFailedAfterWhy]) expect(refusals).not.toContain(sentence);
  });

  it("a host reads it in her language, the amount and Stripe's reason where that language puts them", () => {
    expect(refundAnswer(hers, "host", null, german)).toBe("Der Kunde hat die Erstattung bekommen: $5.00.");
    expect(refundAnswer({ ...hers, status: "in_progress" }, "host", null, german)).toBe("Stripe hat die Erstattung angenommen und noch nicht bestätigt: $5.00.");
    expect(refundAnswer({ ...hers, failedAfterAll: true, failure: "expired_or_canceled_card" }, "host", null, german)).toBe("Bei Stripe gescheitert (expired_or_canceled_card): die Erstattung von $5.00 kam nicht an.");
    expect(refundAnswer(null, "host", null, german)).toBe("Es wurde keine Erstattung begonnen.");
    expect(refundAnswer({ ...hers, status: "failed", failure: "insufficient_funds" }, "host", null, german)).toBe("Nichts wurde erstattet (insufficient_funds): Stripe hat die Erstattung von $5.00 abgelehnt.");
    // A refusal the request came back with was said in her language already: it is handed on as it is.
    expect(refundAnswer(null, "host", "Das ist mehr, als noch zu erstatten ist.", german)).toBe("Das ist mehr, als noch zu erstatten ist.");
    // A sentence that still waits for its translation reads in English, whole.
    expect(refundAnswer({ ...hers, status: "failed" }, "host", null, german)).toBe("Stripe refused the refund of $5.00. Nothing was given back. You can try again.");
    expect(refundAnswer({ ...hers, failedAfterAll: true }, "host", null, german)).toBe(readings[7][2]);
  });

  it("the founder reads the same sentences in English, whatever words are handed", () => {
    for (const [outcome, refused, was] of readings.slice(0, 9)) expect(refundAnswer(outcome, "founder", refused, german)).toBe(was);
    // What only she is told is added to the shared sentence, in English.
    expect(refundAnswer({ ...done, status: "in_progress" }, "founder", null, german)).toBe("The refund of $5.00 is on its way: Stripe has accepted it and has not confirmed it yet. The app finishes it by itself. What the host owes is worked out once it is confirmed.");
    expect(refundAnswer(hers, "founder", null, german)).toBe("$5.00 was given back to the customer. The host had not collected this share, so nobody owes anything.");
  });
});

describe("the estimate before the button is pressed", () => {
  const payment = { chargedCents: 10000, refundedCents: 0, originalHostShareCents: 8000, transferStatus: "sent", transferCents: 7975, refundCarriedCents: 0 };

  it("counts what the share carried for a refund she gave out of her earnings as sent to her", () => {
    // $79.75 of her $80.00 share: $39.75 was transferred, $40.00 went to a refund she gave, 25 cents was the payout fee.
    const carried = { ...payment, transferCents: 3975, refundCarriedCents: 4000 };
    expect(refundEstimate(carried).sentCents).toBe(7975);
    expect(refundEstimate(carried).hostOwesCents).toBe(7975);
    // A share that went whole to such a refund: nothing was transferred, and all of it counts.
    expect(refundEstimate({ ...payment, transferCents: 0, refundCarriedCents: 8000 }).hostOwesCents).toBe(8000);
  });

  it("is what her share would lose, and never more than was really sent", () => {
    expect(refundEstimate(payment, 5000)).toEqual({ leftCents: 10000, hostOwesCents: 4000, sentCents: 7975 });
    expect(refundEstimate(payment)).toEqual({ leftCents: 10000, hostOwesCents: 7975, sentCents: 7975 });
  });

  it("counts what earlier refunds already took: once they have used up all that was sent, a further refund adds nothing", () => {
    // 99.75 of 100 was refunded after the sending and took 79.80 off her share; the last 25 cents take 20 cents more.
    const late = { ...payment, refundedCents: 9975 };
    expect(refundEstimate(late, undefined, 7980).hostOwesCents).toBe(0);
    // Half was refunded and took 40.00: the other half can still cost her 39.75, not 40.00.
    expect(refundEstimate({ ...payment, refundedCents: 5000 }, undefined, 4000).hostOwesCents).toBe(3975);
  });

  it("is nothing when nothing was sent, or the host has not collected", () => {
    expect(refundEstimate({ ...payment, transferCents: 0 }).hostOwesCents).toBe(0);
    expect(refundEstimate({ ...payment, transferStatus: "due" }).hostOwesCents).toBe(0);
  });

  it("joins the ground and the founder's sentence", () => {
    expect(refundReason("host_absent", "  They never came.  ")).toBe("The host did not join the call. They never came.");
  });
});

describe("a member's call on the founder's refund page", () => {
  const time: RefundOutcome = { ...done, memberTime: "card", takeBack: { status: "told", amountCents: 464 } };

  it("says that time was given back and where its money goes, never that a card was refunded", () => {
    const said = refundAnswer(time, "founder");
    expect(said).toContain(`$5.00 of the member's time was given back: its money is owed to the member's card, and is sent there by itself, from ${APP_NAME}'s money.`);
    expect(said).toContain("The host's share shrank by $4.64. The host owes $4.64 and has been told.");
    expect(said).not.toContain("was given back to the guest");
  });

  it("once the month has really paid it back, says so; and before that, that nothing is asked of the host yet", () => {
    expect(refundAnswer({ ...time, memberPaidBack: true }, "founder")).toContain(`$5.00 of the member's time was given back: its money was paid back to the member's card, from ${APP_NAME}'s money.`);
    const waiting = refundAnswer({ ...time, takeBack: "not_yet" }, "founder");
    expect(waiting).toContain("What the host owes for it is worked out once that money has really reached the member's card, not before.");
    expect(waiting).not.toContain("usually within a minute");
  });

  it("before collection: the time is in the membership again, and nobody owes anything", () => {
    expect(refundAnswer({ ...time, afterCollection: false, hostOwesCents: 0, memberTime: "free" }, "founder")).toBe("$5.00 of the member's time was given back: it is in the member's membership again. The host had not collected this share, so nobody owes anything.");
  });
});
