import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the writer of a moment is read from the booking emails' file (`whenFor`), which opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { whenFor } from "@/lib/booking/emails";
import { APP_NAME } from "@/lib/home/app-name";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import type { Language } from "@/lib/home/languages";
import { sentencesOf, translated, type Translations } from "@/lib/home/translated";
import { momentWritten } from "@/lib/moment-written";
import { AREAS, words, type Area } from "@/words/areas";
import { OWED_TERMS, OWED_WORDS } from "./owed-words";
import { DISPUTE_WORDS } from "./page-words";
import type { Thing } from "./said-parts";
import { TAKEBACK_EMAIL, TAKEBACK_EMAIL_TERMS } from "./takeback-email-words";
import { takebackSaidIn } from "./takeback-said";
import {
  amountsWritten,
  contributionRefundFailedWordsForFounder,
  handHeldWordsForFounder,
  handTwiceWordsForFounder,
  heldNotice,
  hostTakebackWords,
  leftoverWordsForFounder,
  noRoomWordsForFounder,
  notDeliveredWords,
  objectedWordsForFounder,
  objectionInTimeWordsForFounder,
  owedWordsForFounder,
  refundFellAwayWordsForFounder,
  refundNeverArrivedWordsForFounder,
  refundOwedWordsForFounder,
  refundRefusedWords,
  refundStoppedWordsForFounder,
  disputeOtherMoneyWordsForFounder,
  refundTotalsWordsForFounder,
  refundWaitingWordsForFounder,
  refusedWords,
  takebackToldEnglish,
  takenAtOnceWordsForFounder,
  typedMoneyName,
  type DebtFacts,
  type HostDebtFacts,
  type TakebackTold,
} from "./takeback-words";
import * as Old from "./testing/old-takeback-words";
import { DISPUTE_WEB_WORDS } from "./web-words";

/** When the call of these tests began, and from when the take-back is taken. */
const MONDAY = new Date("2026-11-30T20:00:00.000Z");
const DUE = new Date("2026-12-05T17:00:00.000Z");
/** What the host is told, as the tests below have always read it: the day and the call's day in a few words. */
const facts: HostDebtFacts = {
  what: { kind: "call", startsAt: MONDAY, added: false },
  amount: "$12.38",
  sent: "$12.38",
  part: null,
  capped: null,
  dueOn: DUE,
  hostName: "Ana",
  customerName: "Ben",
  supportEmail: "support@connect.example",
};
/** The same for the founder, who is handed everything written out. */
const forFounder: DebtFacts = { ...facts, what: "the payment for your call with Ben on Monday", dueOn: "Saturday, December 5" };
/** The words of a host who reads English, with the two moments written in the few words the tests below expect. */
const { answeredWords, cancelledWords, handCountedWords, handTwiceWords, leftoverWords, loweredWords, noticeAgainWords, objectedWords, owedWords, refundCancelledWords, refundFellAwayWords, refundOwedWords, refundSettledWords, refundTakenWords, refundWaitingWords, settledWords, shareRestoredWords, takenAtOnceWords, takenWords } =
  hostTakebackWords(takebackToldEnglish((moment) => (moment === DUE ? "Saturday, December 5" : "Monday")));
const all = (told: { subject: string; text: string }) => `${told.subject}\n${told.text}`;

describe("what a host is told when a share is owed back", () => {
  it("says which payment, why, how much, that nothing is taken before the date, and where to object", () => {
    const told = owedWords(facts).text;
    expect(told).toContain("Ben's bank had opened over the payment for your call with Ben on Monday is lost");
    expect(told).toContain("You had already collected your share");
    expect(told).toContain("the bank took the whole payment back, so $12.38 is owed");
    expect(told).toContain(`From Saturday, December 5, ${APP_NAME} will ask Stripe to take $12.38 back from your Stripe balance. Until then nothing is taken.`);
    expect(told).toContain('press "I think this is wrong" on this dispute\'s page in the app');
    expect(told).toContain(`From the moment you press it, nothing is taken until a person at ${APP_NAME} has looked at it and answered you.`);
    // Writing to support is not promised to stop it by itself: only once a person has read it.
    expect(told).toContain(`You can also write to us at support@connect.example. An email does not stop the taking by itself: it stops only when a person at ${APP_NAME} has put a hold on it, which can take a working day or longer. If the day is near, use the button.`);
  });

  it("names no day while the day is not known: it counts from the email really going out", () => {
    const told = owedWords({ ...facts, dueOn: null }).text;
    expect(told).toContain(`From 14 days after this message reached you by email, ${APP_NAME} will ask Stripe to take $12.38 back from your Stripe balance. Until then nothing is taken.`);
    expect(told).toContain('"My earnings" on your Hosting page shows the day.');
    expect(owedWordsForFounder({ ...forFounder, dueOn: null }).text).toContain("from 14 days after that notice arrived by email it asks Stripe");
  });

  it("says how a part is worked out", () => {
    const told = owedWords({ ...facts, amount: "$4.64", part: { disputed: "$5.00", of: "$13.33" } }).text;
    expect(told).toContain("The bank took back $5.00 of the $13.33 that was left of the charge");
    expect(told).toContain("the same part of the $12.38 you were sent is owed, rounded down to the cent: $4.64");
  });

  it("says so when less than that is asked for, because no more is left of the transfer", () => {
    expect(owedWords({ ...facts, amount: "$4.00", capped: "transfer" }).text).toContain("no more than this can be taken out of that transfer");
    expect(owedWords({ ...facts, amount: "$4.00", capped: "bank" }).text).toContain("no more is owed than the bank took back");
  });

  it("says the bank's fees are not charged to the host", () => {
    expect(owedWords(facts).text).toContain("The bank's own fees are not charged to you.");
  });
});

describe("what is never promised", () => {
  const everything = [owedWords(facts), owedWordsForFounder(forFounder), takenWords(facts), cancelledWords(facts, "founder"), cancelledWords(facts, "won"), refusedWords(forFounder, "Insufficient funds"), leftoverWords(facts), leftoverWordsForFounder(forFounder)].map(all).join("\n");
  it("is that Stripe will succeed, or where Stripe gets the money from beyond the host's Stripe balance", () => {
    expect(everything).not.toMatch(/bank account|will be debited|guarantee/i);
    expect(owedWords(facts).text).toContain("will ask Stripe");
    expect(owedWords(facts).subject).toContain("will ask Stripe to take back");
    // What is said to be settled is this take-back, never the whole payment: another dispute on the same charge can have one of its own.
    expect(everything).not.toMatch(/owed for this payment|taken for this payment/);
  });

  it("is that the app gives back by itself what it took and the bank later reversed", () => {
    expect(leftoverWordsForFounder(forFounder).text).toContain("The app does not give the amount back by itself");
    expect(leftoverWords(facts).text).toContain(`A person at ${APP_NAME} will look at this`);
  });
});

describe("the other messages", () => {
  it("tells the founder what the app will do and that it can be cancelled until then", () => {
    const told = owedWordsForFounder(forFounder).text;
    expect(told).toContain("Ana had already collected their share ($12.38)");
    expect(told).toContain("from Saturday, December 5 it asks Stripe");
    expect(told).toContain("The host can object with a button; you are then told, and nothing is taken until you have decided.");
    expect(told).toContain('If the host objects by email instead, press "Hold it: the host objected" on the dispute\'s page at once: an email alone stops nothing.');
    expect(told).toContain("You can also cancel the take-back on the dispute's page until the app starts it.");
  });

  it("a host paid in the host's own name, whose dispute was lost before collecting: taken at once, and said so", () => {
    const told = takenAtOnceWords(facts);
    expect(told.subject).toBe(`${APP_NAME} has taken back $12.38`);
    expect(told.text).toContain("Stripe has taken $12.38 back out of your Stripe account");
    expect(told.text).toContain("You had not collected your share of this payment yet, so it was still in your Stripe account.");
    expect(told.text).toContain("nothing is taken from your bank");
    // No notice and no days are promised for it: they are for money that already went to a bank.
    expect(told.text).not.toMatch(/14 days|object/);
    expect(takenAtOnceWordsForFounder(forFounder).text).toContain("without the notice and the 14 days");
    expect(takenAtOnceWordsForFounder(forFounder).text).toContain("There is nothing for you to do.");
  });

  it("tells the host when it is done, and when it is called off and why", () => {
    expect(takenWords(facts).text).toContain("Stripe has taken $12.38 back from your Stripe balance");
    expect(cancelledWords(facts, "won").text).toContain("let the payment stand");
    expect(cancelledWords(facts, "founder").text).toContain("decided not to take it");
    for (const why of ["won", "founder"] as const) expect(cancelledWords(facts, why).text).toContain("Nothing is taken for this take-back");
  });

  it("tells the founder after 30 days of refusals, with what Stripe last said", () => {
    const told = refusedWords(forFounder, "Insufficient funds").text;
    expect(told).toContain("For 30 days Stripe has refused to take $12.38 back from Ana");
    expect(told).toContain("What Stripe last said: Insufficient funds");
    expect(told).toContain("keeps trying once a day");
  });
});

describe("an objection", () => {
  it("tells the host that nothing is taken until they are answered, and the founder what the host wrote and what can be done", () => {
    expect(all(objectedWords(facts))).toContain("Until you have that answer, nothing is taken for this take-back.");
    const founder = all(objectedWordsForFounder(forFounder, "The call took place. I have the recording of my calendar."));
    expect(founder).toContain("A host objects to a take-back: Ana, $12.38");
    expect(founder).toContain("What the host wrote:\nThe call took place. I have the recording of my calendar.");
    expect(founder).toContain("On its page (linked below) you can call the take-back off, or answer the host in writing and have it taken after all");
  });

  it("gives the host the founder's answer in full, and from when it is taken after all", () => {
    const told = all(answeredWords(facts, "The bank's decision stands whatever happened in the call."));
    expect(told).toContain("Our answer:\n\nThe bank's decision stands whatever happened in the call.");
    expect(told).toContain("not before 3 days after this message reached you by email, and not before the day the first notice named");
    expect(told).toContain("If you still think this is wrong, write to us at support@connect.example.");
  });

  it("tells the founder when the notice or the answer did not reach the host, and that nothing is taken meanwhile", () => {
    const notice = all(notDeliveredWords(forFounder, "notice", "the address bounces (bounced (permanent))"));
    expect(notice).toContain("A take-back is waiting: its notice is not confirmed as delivered to Ana");
    expect(notice).toContain("is not confirmed as delivered by email: the address bounces (bounced (permanent))");
    expect(notice).toContain("nothing is taken while this is so");
    expect(notice).toContain("On its page (linked below) you can send it again");
    expect(all(notDeliveredWords(forFounder, "answer", "it could not be sent"))).toContain("The answer to the objection against taking $12.38 back from Ana");
  });
});

describe("a notice that is sent again", () => {
  it("is the notice itself, with a line saying why it comes again", () => {
    const again = noticeAgainWords({ ...facts, dueOn: null }, null);
    expect(again.subject).toBe(owedWords(facts).subject);
    expect(again.text.startsWith("We are sending this again because we could not confirm that our first message about it reached you by email.")).toBe(true);
    expect(again.text).toContain('press "I think this is wrong"');
    expect(again.text).toContain("From 14 days after this message reached you by email");
  });

  it("for a take-back whose objection was already answered, repeats the answer and does not point to a button that is gone", () => {
    const again = all(noticeAgainWords({ ...facts, dueOn: null }, "The bank's decision stands."));
    expect(again).toContain("You told us this is wrong, and we answered:\n\nThe bank's decision stands.");
    expect(again).toContain("not before 14 days after this message reached you by email");
    expect(again).toContain("If you still think this is wrong, write to us at support@connect.example.");
    expect(again).not.toContain("I think this is wrong\"");
    expect(again).not.toContain("press");
  });
});

describe("a take-back that comes from a refund given after the host had collected", () => {
  const owed: HostDebtFacts = {
    ...facts,
    amount: "$40.00",
    sent: "$80.00",
    dueOn: null,
    refund: { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: "The host did not join the call. Ben waited ten minutes.", cutShort: false },
  };
  const owedForFounder: DebtFacts = { ...owed, what: forFounder.what, dueOn: null };

  it("tells the host what was refunded and why, how the amount is worked out, the 14 days, and both ways to object", () => {
    const told = all(refundOwedWords(owed));
    expect(told).toContain(`${APP_NAME} will ask Stripe to take back $40.00: a payment you had collected was refunded`);
    expect(told).toContain(`${APP_NAME} has given Ben $50.00 back for the payment for your call with Ben on Monday. You had already collected your share of that payment, so the money came from ${APP_NAME}.`);
    expect(told).toContain(`Why ${APP_NAME} decided this refund: The host did not join the call. Ben waited ten minutes.`);
    expect(told).toContain("Your share of that payment was $80.00 before this refund and is $40.00 after it. The difference is what you owe back: $40.00.");
    expect(told).toContain(`From 14 days after this message reached you by email, ${APP_NAME} will ask Stripe to take $40.00 back from your Stripe balance. Until then nothing is taken.`);
    expect(told).toContain('press "I think this is wrong" on this take-back\'s page in the app');
    expect(told).toContain("An email does not stop the taking by itself");
    expect(told).not.toContain("bank");
  });

  it("says so when less than the difference is asked for, because no more is left of what was sent", () => {
    const told = refundOwedWords({ ...owed, amount: "$79.75", sent: "$79.75", refund: { ...owed.refund!, shareAfter: "$0.00", cutShort: true } }).text;
    // $80.00 before, $0.00 after: the notice never calls $79.75 "the difference".
    expect(told).toContain("Your share of that payment was $80.00 before this refund and is $0.00 after it. That difference is more than is left of the $79.75 that was really sent to you for this payment, so what you owe back is less than the difference: $79.75.");
    expect(told).not.toContain("The difference is what you owe back");
  });

  it("tells a host whose debt the app will not take by itself that she owes it, and promises no date and no taking", () => {
    const told = all(refundWaitingWords(owed));
    expect(told).toContain(`You owe ${APP_NAME} $40.00: a payment you had collected was refunded`);
    expect(told).toContain(`${APP_NAME} does not take this amount by itself. A person at ${APP_NAME} will write to you about how it is settled. Until then nothing is taken.`);
    expect(told).not.toContain("Stripe");
    expect(told).not.toContain("14 days");
    expect(told).not.toContain("I think this is wrong");
  });

  it("tells the founder what the app does, and when the debt is theirs to settle", () => {
    expect(all(refundOwedWordsForFounder(owedForFounder))).toContain("The app has told the host that $40.00 is owed (their share was $80.00 and is $40.00), and from 14 days after that notice arrived by email it asks Stripe");
    const waiting = all(refundWaitingWordsForFounder(owedForFounder));
    expect(waiting).toContain("To settle with a host: Ana owes $40.00 after your refund");
    expect(waiting).toContain("it takes money back only where the host had accepted a published Host Agreement before the customer's payment was held");
    expect(waiting).toContain('record what they paid back ("Settled outside the app") or call it off');
  });

  it("tells the host when it is taken, called off, or settled outside the app", () => {
    expect(all(refundTakenWords(owed))).toContain(`Stripe has taken $40.00 back from your Stripe balance, for the payment for your call with Ben on Monday: ${APP_NAME} had refunded Ben after you had collected your share.`);
    expect(all(refundCancelledWords(owed))).toContain(`That is called off: ${APP_NAME} looked at it and decided to carry it. Nothing is taken, and nothing is owed for it.`);
    expect(all(refundSettledWords(owed, "$25.00", "$15.00"))).toContain(`you paid back $25.00, and ${APP_NAME} carries the remaining $15.00`);
    expect(all(refundSettledWords(owed, "$40.00", null))).toContain("you paid back $40.00.");
    expect(all(refundRefusedWords(owedForFounder, "balance_insufficient"))).toContain("after your refund). What Stripe last said: balance_insufficient");
  });

  it("sent again, it is the refund's own notice; for an answered objection it repeats the answer and points to no button", () => {
    const again = noticeAgainWords(owed, null);
    expect(again.subject).toBe(refundOwedWords(owed).subject);
    expect(again.text).toContain(`${APP_NAME} has given Ben $50.00 back`);
    const answered = all(noticeAgainWords(owed, "The refund stands."));
    expect(answered).toContain("You told us this is wrong, and we answered:\n\nThe refund stands.");
    expect(answered).toContain("Your share of that payment was $80.00 before this refund and is $40.00 after it.");
    expect(answered).not.toContain("press");
    expect(answered).not.toContain("bank dispute");
  });
});

describe("a lost dispute on a share that had refunds after it was sent", () => {
  it("names what was really sent, what the refunds took, and starts the sum from what was left", () => {
    // $79.75 sent; refunds took $40.00; the bank took 25 of the 50 left of the charge: half of the $39.75 that was left.
    const told = owedWords({ ...facts, amount: "$19.87", sent: "$79.75", afterRefunds: { took: "$40.00", left: "$39.75" }, part: { disputed: "$25.00", of: "$50.00" } }).text;
    expect(told).toContain("You were sent $79.75 for this payment. Refunds given after that had already taken $40.00 off your share, which left $39.75.");
    expect(told).toContain("so the same part of the $39.75 that was left of your share is owed, rounded down to the cent: $19.87.");
    expect(told).not.toContain("the $79.75 you were sent is owed");
  });

  it("says it plainly when the bank took all that was left", () => {
    const told = owedWords({ ...facts, amount: "$39.75", sent: "$79.75", afterRefunds: { took: "$40.00", left: "$39.75" } }).text;
    expect(told).toContain("which left $39.75. The bank took back all that was left of the payment, so $39.75 is owed.");
  });

  it("is unchanged where no refund came first", () => {
    expect(owedWords(facts).text).toContain("You were sent $12.38 for this payment, and the bank took the whole payment back, so $12.38 is owed.");
  });
});

describe("a reversal somebody made by hand at Stripe", () => {
  it("tells the founder why the app stops taking from that transfer, and what to do", () => {
    const told = all(handHeldWordsForFounder(forFounder, "$10.00"));
    expect(told).toContain("on hold");
    expect(told).toContain("$10.00 of the transfer to Ana");
    expect(told).toContain("the same money could be taken twice");
    expect(told).toContain("say for each such reversal whether it paid this take-back or had nothing to do with it");
  });

  it("tells the host what was counted, and whether anything is still owed", () => {
    expect(handCountedWords(facts, "$10.00", "$2.38").text).toContain("$2.38 of it is still owed.");
    expect(handCountedWords(facts, "$12.38", null).text).toContain("Nothing more is owed for it.");
    expect(handCountedWords(facts, "$12.38", null).subject).toBe("$12.38 was taken back from your Stripe balance");
  });
});

describe("a refund that failed after Stripe had confirmed it", () => {
  it("tells a host who had paid nothing that nothing is owed", () => {
    const told = all(refundFellAwayWords(facts, null));
    expect(told).toContain("Nothing is owed after all: $12.38");
    expect(told).toContain("That refund did not go through after all");
    expect(told).toContain("Nothing is taken for it.");
  });

  it("tells a host who had already paid that the money is hers and that a person gives it back", () => {
    const told = all(refundFellAwayWords(facts, "$12.38"));
    expect(told).toContain(`${APP_NAME} owes you $12.38 back`);
    expect(told).toContain(`A person at ${APP_NAME} will look at this and give the $12.38 back to you.`);
  });

  it("always tells the founder that the customer got nothing, and what became of the take-back", () => {
    const base = { what: "the call of Ana (host) and Ben (customer) on Monday", customerName: "Ben", hostName: "Ana", refunded: "$50.00", reason: "lost_or_stolen_card" };
    const none = all(refundFellAwayWordsForFounder({ ...base, debt: null }));
    expect(none).toContain("A refund failed after Stripe had confirmed it: Ben, $50.00");
    expect(none).toContain("The customer did not get the money");
    expect(none).toContain("What Stripe says: lost_or_stolen_card");
    expect(none).not.toContain("owed back");
    expect(all(refundFellAwayWordsForFounder({ ...base, debt: { amount: "$40.00", paidBack: null } }))).toContain("That is called off, and nothing was taken.");
    expect(all(refundFellAwayWordsForFounder({ ...base, debt: { amount: "$40.00", paidBack: "$40.00" } }))).toContain("send $40.00 to the host in Stripe");
  });

  it("tells the founder what is missing in the own Stripe account of a host paid in her own name, in each of the three emails, and only then", () => {
    const base = { what: "the call of Ana (host) and Ben (customer) on Monday", customerName: "Ben", hostName: "Ana", refunded: "$10.00", reason: "expired_or_canceled_card" };
    for (const told of [
      all(refundFellAwayWordsForFounder({ ...base, debt: null, fromOwnAccount: "$8.00" })),
      all(refundNeverArrivedWordsForFounder({ ...base, fromOwnAccount: "$8.00" })),
      all(contributionRefundFailedWordsForFounder({ ...base, connectsOwn: false, underpaid: null, fromOwnAccount: "$8.00" })),
    ]) {
      expect(told).toContain("Ana is paid in their own name.");
      expect(told).toContain("Stripe did not put it back when the refund failed");
      expect(told).toContain("$8.00 is missing in their account.");
      expect(told).toContain("send $8.00 to the host in Stripe");
      expect(told).toContain('It is on the list "Owed by hand".');
    }
    for (const told of [
      all(refundFellAwayWordsForFounder({ ...base, debt: null })),
      all(refundNeverArrivedWordsForFounder(base)),
      all(contributionRefundFailedWordsForFounder({ ...base, connectsOwn: false, underpaid: null })),
    ]) {
      expect(told).not.toContain("own name");
    }
  });

  it("tells the founder about a refund that failed before it was ever confirmed, and that nothing else changed", () => {
    const told = all(refundNeverArrivedWordsForFounder({ what: "the call of Ana (host) and Ben (customer) on Monday", customerName: "Ben", refunded: "$50.00", reason: "lost_or_stolen_card" }));
    expect(told).toContain("A refund did not go through: Ben, $50.00");
    expect(told).toContain("The customer did not get the money.");
    expect(told).toContain("What Stripe says: lost_or_stolen_card");
    expect(told).toContain("pay it by hand: after a refund has failed, Stripe says to pay the customer another way.");
    expect(told).not.toContain("refund them again");
    expect(told).not.toContain("undone");
  });

  it("does not tell the founder to pay by hand when the refund failed because of a bank dispute, in each of the three emails", () => {
    const base = { what: "the call of Ana (host) and Ben (customer) on Monday", customerName: "Ben", hostName: "Ana", refunded: "$50.00", reason: "charge_for_pending_refund_disputed", byDispute: true };
    for (const told of [
      all(refundNeverArrivedWordsForFounder(base)),
      all(refundFellAwayWordsForFounder({ ...base, debt: null })),
      all(contributionRefundFailedWordsForFounder({ ...base, connectsOwn: false, underpaid: null })),
    ]) {
      expect(told).toContain("charge_for_pending_refund_disputed");
      expect(told).toContain("Stripe says this refund failed because Ben disputed the payment at their bank. The dispute now decides who gets the money. Do not pay Ben another way as well: they could get the money twice.");
      expect(told).not.toContain("pay it by hand");
      expect(told).not.toContain("Owed by hand");
    }
  });
});

describe("settled outside the app, and a dispute won afterwards", () => {
  it("uses one sentence for a refund's and a dispute's take-back", () => {
    expect(settledWords(facts, "$10.00", "$2.38").text).toContain(`you paid back $10.00, and ${APP_NAME} carries the remaining $2.38`);
  });

  it("says that she paid it back herself when that is how it was", () => {
    expect(leftoverWords(facts, "paid").text).toContain(`You had paid $12.38 back to ${APP_NAME}`);
    expect(leftoverWordsForFounder(forFounder, "paid").subject).toContain("was paid back by Ana");
    expect(leftoverWords(facts).text).toContain(`${APP_NAME} had taken $12.38 back from you`);
  });
});

describe("what was first owed, and what a reversal made by hand has already paid of it", () => {
  it("gives the sum for what was first owed, then the part already taken and what is still owed", () => {
    const told = owedWords({ ...facts, amount: "$10.38", byHand: { assessed: "$12.38", taken: "$2.00" } }).text;
    expect(told).toContain(`the bank took the whole payment back, so $12.38 is owed. Of that, $2.00 has already been taken from your Stripe balance by a person at ${APP_NAME}, so $10.38 is still owed.`);
    // What is taken from now on is what is still owed.
    expect(told).toContain(`${APP_NAME} will ask Stripe to take $10.38 back`);
  });

  it("does the same for a refund's take-back", () => {
    const owed: HostDebtFacts = { ...facts, amount: "$40.00", sent: "$80.00", dueOn: null, refund: { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: "The host did not join the call.", cutShort: false } };
    const told = refundOwedWords({ ...owed, amount: "$38.00", byHand: { assessed: "$40.00", taken: "$2.00" } }).text;
    expect(told).toContain(`The difference is what you owe back: $40.00. Of that, $2.00 has already been taken from your Stripe balance by a person at ${APP_NAME}, so $38.00 is still owed.`);
  });
});

describe("a reversal by hand on a take-back that had ended, and a share that was sent too small", () => {
  it("tells the founder that the host may have paid twice", () => {
    const told = all(handHeldWordsForFounder(forFounder, "$1.00", true));
    expect(told).toContain("whose take-back had ended");
    expect(told).toContain("the host has paid twice");
    expect(told).not.toContain("is on hold");
  });

  it("tells the founder, for an open one, to hold before reversing by hand another time", () => {
    expect(handHeldWordsForFounder(forFounder, "$1.00").text).toContain("hold the take-back on its page BEFORE you reverse anything by hand");
  });

  it("an objection entered by the founder: what the founder reads for each way it can come out", () => {
    expect(heldNotice("held")).toContain("Nothing is taken until you have decided");
    expect(heldNotice("recorded")).toContain("nothing is sent to Stripe again");
    expect(heldNotice("in_time")).toContain('on the list "Owed by hand"');
    expect(heldNotice("late")).toBe("Written down. Her email arrived after the money was taken, so nothing changes.");
    expect(heldNotice(false)).toContain("cannot be entered here any more");
    const told = all(objectionInTimeWordsForFounder(forFounder));
    expect(told).toContain("To look at: $12.38 was taken from Ana after an objection made in time");
    expect(told).toContain("The app gives nothing back by itself.");
    expect(told).toContain('the list "Owed by hand"');
  });

  it("tells the host that the money is hers, and the founder to send it", () => {
    expect(all(handTwiceWords(facts, "$1.00"))).toContain(`${APP_NAME} owes you $1.00 back`);
    expect(all(handTwiceWordsForFounder(forFounder, "$1.00"))).toContain("send $1.00 to the host in Stripe");
  });

  it("tells a host whose share was sent smaller because of a refund that then failed", () => {
    const told = all(shareRestoredWords({ what: facts.what, customerName: "Ben", underpaid: "$20.00", supportEmail: "support@connect.example" }));
    expect(told).toContain(`${APP_NAME} owes you $20.00`);
    expect(told).toContain("So $20.00 of your share was never sent to you.");
  });

  it("adds what was never sent, and what a later take-back asked too much, to the founder's email", () => {
    const base = { what: "the call", customerName: "Ben", hostName: "Ana", refunded: "$25.00", reason: "expired_or_canceled_card", debt: null };
    const told = all(refundFellAwayWordsForFounder({ ...base, underpaid: "$20.00", excess: "$0.01" }));
    expect(told).toContain("so $20.00 of their share was never sent to them");
    expect(told).toContain("send $0.01 more to the host in Stripe");
    expect(all(refundFellAwayWordsForFounder(base))).not.toContain("never sent");
  });
});

describe("more is owed than can still be taken, a take-back that comes out lower, and money taken after a waiver", () => {
  it("tells the founder what is left to take, how that is worked out, and that the app does not try again", () => {
    const told = all(noRoomWordsForFounder(forFounder, "$6.38"));
    expect(told).toContain("more is owed than can still be taken");
    expect(told).toContain("only $6.38 can still be taken out of that transfer");
    expect(told).toContain("less what the host paid back outside the app");
    // It does look again: the founder is not told that the app has stopped for good.
    expect(told).toContain("So nothing is taken now. The app looks again on every pass and takes it by itself as soon as it fits");
    expect(told).not.toContain("does not try again");
  });

  it("tells the host the new, lower amount, and that everything else stays", () => {
    const told = all(loweredWords({ ...facts, amount: "$40.02" }, "$40.03", "lower"));
    expect(told).toContain("Less is owed than we wrote: $40.02 instead of $40.03");
    expect(told).toContain("did not go through after all");
    expect(told).toContain("Everything else stays as it was");
  });

  it("names what a reversal by hand already took of the lowered amount", () => {
    const told = loweredWords({ ...facts, amount: "$38.02", byHand: { assessed: "$40.02", taken: "$2.00" } }, "$40.03", "lower").text;
    expect(told).toContain("What you owe for it is now $40.02, of which $2.00 has already been taken.");
  });

  it("tells the host when nothing is left of it", () => {
    const told = all(loweredWords(facts, "$0.01", "nothing"));
    expect(told).toContain("Nothing is owed after all: $0.01");
    expect(told).toContain("nothing is taken");
  });

  it("says that what was already taken covers it, and promises no day any more", () => {
    const told = all(loweredWords(facts, "$0.83", "covered"));
    expect(told).toContain("Nothing more is owed: $0.83");
    expect(told).toContain("What has already been taken from your Stripe balance for it covers all that is owed now.");
    expect(told).not.toContain("the day");
  });

  it("says that money was taken after the take-back was called off, not that it was paid twice", () => {
    const host = all(handTwiceWords(facts, "$1.00", "called_off"));
    expect(host).toContain(`although ${APP_NAME} had called that take-back off`);
    expect(host).not.toContain("already been settled");
    const founder = all(handTwiceWordsForFounder(forFounder, "$1.00", "called_off"));
    expect(founder).toContain("after the take-back was called off");
    expect(founder).toContain("although nothing was owed for it any more");
    expect(founder).not.toContain("twice");
  });
});

describe("Stripe's refunds and the app's do not agree", () => {
  it("tells the founder both totals, what it mostly means, and that no take-back is worked out meanwhile", () => {
    const told = all(refundTotalsWordsForFounder({ what: "the call of Ana (host) and Ben (customer) on Monday", hostName: "Ana", atStripe: "$30.00", inApp: "$20.00" }));
    expect(told).toContain("Stripe shows $30.00 refunded on the charge, and the app has $20.00");
    expect(told).toContain("a refund was made at Stripe itself and not through the app");
    expect(told).toContain("the app works out no take-back from Ana for this payment");
  });
});

describe("a lost dispute in another money than its charge (plans/182, part 10)", () => {
  it("tells the founder both amounts, each in its own money, and that nothing is taken", () => {
    const told = all(disputeOtherMoneyWordsForFounder({ what: "the call of Tom (host) and Ben (customer) on Monday", hostName: "Tom", bank: "€60.00", charged: "A$100.00" }));
    expect(told).toContain("the bank took back €60.00, and the charge was A$100.00");
    expect(told).toContain("works out no take-back from Tom for this dispute and takes nothing");
  });
});

describe("a refund of a tip, a contribution or a member's time that can never be paid", () => {
  const facts = { what: "a tip from Ben to Ana", customerName: "Ben", hostName: "Ana", refunded: "$10.00", reason: "expired_or_canceled_card" };

  it("tells the founder that it failed at the bank, that the app has stopped trying, and to pay it by hand", () => {
    const told = all(refundStoppedWordsForFounder({ ...facts, how: "failed", of: "contribution" }));
    expect(told).toContain("A refund could not be paid: Ben, $10.00");
    expect(told).toContain("was taken by Stripe and then failed. What Stripe says: expired_or_canceled_card");
    expect(told).toContain("Ben did not get the money.");
    expect(told).toContain("Stripe says to pay the customer another way, so the app has stopped trying");
    expect(told).toContain("The app never counted this refund as given: the payment and Ana's share are as they were.");
    expect(told).toContain('ask Ben how they want the money, and pay it by hand. It is on the list "Owed by hand".');
    expect(told).not.toContain("is missing in their account");
    // Closing a tip's or a contribution's line stays a note: only a member's pay-back is closed in books of its own.
    expect(told).not.toContain("I paid it by hand");
  });

  it("tells the founder of a member's pay-back how to close it, so that the membership learns of the payment (plan 127)", () => {
    const told = all(refundStoppedWordsForFounder({ ...facts, what: "Ben's membership with Ana", how: "failed", of: "membership" }));
    expect(told).toContain('When it is paid, close the line there with "I paid it by hand": the membership then shows it as paid back, and the month can be finished.');
  });

  it("says so when Stripe refused it because an earlier refund of the payment had failed", () => {
    const told = all(refundStoppedWordsForFounder({ ...facts, reason: "A previous attempt to refund charge ch_1 to card card_1 failed", how: "refused", of: "contribution" }));
    expect(told).toContain("was refused by Stripe, because an earlier refund of the same payment had failed at the customer's bank.");
    expect(told).not.toContain("was taken by Stripe");
  });

  it("says of a member's pay-back that it still counts as owed, and nothing about a host's share", () => {
    const told = all(refundStoppedWordsForFounder({ ...facts, what: "a payment for Ben's membership with Ana (month 2)", how: "failed", of: "membership" }));
    expect(told).toContain("It still counts as owed to the member");
    expect(told).not.toContain("share are as they were");
  });

  it("adds what is missing in the own Stripe account of a host paid in her own name", () => {
    const told = all(refundStoppedWordsForFounder({ ...facts, how: "failed", of: "contribution", fromOwnAccount: "$9.10" }));
    expect(told).toContain("Ana is paid in their own name.");
    expect(told).toContain("$9.10 is missing in their account.");
  });
});


// ---------------------------------------------------------------------------
// plans/171, part 5, piece 5g: what a host is told is written in HER language
// ---------------------------------------------------------------------------

type Message = { subject: string; text: string };
const CALL = new Date("2026-11-23T20:00:00.000Z");
const THINGS: Thing[] = [
  { kind: "call", startsAt: CALL, added: false },
  { kind: "call", startsAt: CALL, added: true },
  { kind: "month", number: 2 },
  { kind: "gift", tip: true, callStartsAt: null, project: null },
  { kind: "gift", tip: true, callStartsAt: CALL, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: null },
  { kind: "gift", tip: false, callStartsAt: null, project: "Garden" },
];
/** What a payment was called for its host before (src/lib/disputes/record.ts, which still writes it so for the founder), with its moment in her time zone. */
const whatBefore = (thing: Thing, customer: string, host: { timeZone: string | null }): string => {
  if (thing.kind === "call") return `the payment for your call with ${customer} on ${whenFor(host, thing.startsAt)}${thing.added ? " (the time added during the call)" : ""}`;
  if (thing.kind === "month") return `a payment for ${customer}'s membership with you (month ${thing.number})`;
  const what = thing.tip ? `a tip${thing.callStartsAt ? ` for the call on ${whenFor(host, thing.callStartsAt)}` : ""}` : `a contribution${thing.project ? ` to "${thing.project}"` : ""}`;
  return `${what} from ${customer}`;
};
/** Typed by a person at the app: it is written into a message as it was typed, braces and marks too. */
const ANSWER = "The bank's decision stands.\n\nSee {amount}, <when></when> and <b>this</b>.";
/** Every message a host can get about one take-back, as it is written now and as it was written before, each under a name. */
function everyMessage(said: ReturnType<typeof hostTakebackWords>, now: HostDebtFacts, before: Old.DebtFacts | null): Array<[string, Message, Message | null]> {
  const old = <T,>(make: (facts: Old.DebtFacts) => T): T | null => (before ? make(before) : null);
  return [
    ["owed", said.owedWords(now), old((facts) => Old.owedWords(facts))],
    ["taken at once", said.takenAtOnceWords(now), old((facts) => Old.takenAtOnceWords(facts))],
    ["taken", said.takenWords(now), old((facts) => Old.takenWords(facts))],
    ["called off: won", said.cancelledWords(now, "won"), old((facts) => Old.cancelledWords(facts, "won"))],
    ["called off: by us", said.cancelledWords(now, "founder"), old((facts) => Old.cancelledWords(facts, "founder"))],
    ["leftover: taken", said.leftoverWords(now), old((facts) => Old.leftoverWords("host", facts))],
    ["leftover: paid", said.leftoverWords(now, "paid"), old((facts) => Old.leftoverWords("host", facts, "paid"))],
    ["objected", said.objectedWords(now), old((facts) => Old.objectedWords(facts))],
    ["answered", said.answeredWords(now, ANSWER), old((facts) => Old.answeredWords(facts, ANSWER))],
    ["notice again", said.noticeAgainWords(now, null), old((facts) => Old.noticeAgainWords(facts, null))],
    ["notice again, answered", said.noticeAgainWords(now, ANSWER), old((facts) => Old.noticeAgainWords(facts, ANSWER))],
    ...(now.refund
      ? ([
          ["refund: owed", said.refundOwedWords(now), old((facts) => Old.refundOwedWords(facts))],
          ["refund: waiting", said.refundWaitingWords(now), old((facts) => Old.refundWaitingWords(facts))],
        ] as Array<[string, Message, Message | null]>)
      : []),
    ["refund: taken", said.refundTakenWords(now), old((facts) => Old.refundTakenWords(facts))],
    ["refund: called off", said.refundCancelledWords(now), old((facts) => Old.refundCancelledWords(facts))],
    ["settled", said.settledWords(now, "$10.00", null), old((facts) => Old.settledWords(facts, "$10.00", null))],
    ["settled, the rest carried", said.settledWords(now, "$10.00", "$2.38"), old((facts) => Old.settledWords(facts, "$10.00", "$2.38"))],
    ["refund: settled", said.refundSettledWords(now, "$10.00", "$2.38"), old((facts) => Old.refundSettledWords(facts, "$10.00", "$2.38"))],
    ["counted by hand, some left", said.handCountedWords(now, "$10.00", "$2.38"), old((facts) => Old.handCountedWords(facts, "$10.00", "$2.38"))],
    ["counted by hand, nothing left", said.handCountedWords(now, "$12.38", null), old((facts) => Old.handCountedWords(facts, "$12.38", null))],
    ["refund fell away", said.refundFellAwayWords(now, null), old((facts) => Old.refundFellAwayWords(facts, null))],
    ["refund fell away, paid", said.refundFellAwayWords(now, "$12.38"), old((facts) => Old.refundFellAwayWords(facts, "$12.38"))],
    ["taken twice", said.handTwiceWords(now, "$1.00"), old((facts) => Old.handTwiceWords("host", facts, "$1.00"))],
    ["taken after it was called off", said.handTwiceWords(now, "$1.00", "called_off"), old((facts) => Old.handTwiceWords("host", facts, "$1.00", "called_off"))],
    ["lowered", said.loweredWords(now, "$40.03", "lower"), old((facts) => Old.loweredWords(facts, "$40.03", "lower"))],
    ["lowered to nothing", said.loweredWords(now, "$0.01", "nothing"), old((facts) => Old.loweredWords(facts, "$0.01", "nothing"))],
    ["lowered, covered", said.loweredWords(now, "$0.83", "covered"), old((facts) => Old.loweredWords(facts, "$0.83", "covered"))],
    [
      "share restored",
      said.shareRestoredWords({ what: now.what, customerName: now.customerName, underpaid: "$20.00", supportEmail: now.supportEmail }),
      old((facts) => Old.shareRestoredWords({ what: facts.what, customerName: facts.customerName, underpaid: "$20.00", supportEmail: facts.supportEmail })),
    ],
  ];
}
/** The 18 messages a host can get, by the function that writes each. */
const MESSAGES = 18;

describe("every message to a host, for a host who reads English: to the letter what it was before there were languages", () => {
  const REFUNDS: Array<HostDebtFacts["refund"]> = [
    undefined,
    { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: "The host did not join the call. {customer} waited <b>ten</b> minutes.", cutShort: false },
    { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$0.00", reason: "Too late.", cutShort: true },
    // No reason was typed: the sentence that stands for it.
    { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: null, cutShort: false },
  ];

  const SUMS = [null, { disputed: "$25.00", of: "$50.00" }].flatMap((part) =>
    [null, { took: "$40.00", left: "$39.75" }].flatMap((afterRefunds) => ([null, "bank", "transfer"] as const).flatMap((capped) => [null, { assessed: "$12.38", taken: "$2.00" }].map((byHand) => ({ part, afterRefunds, capped, byHand })))),
  );
  /** One case, written now and as it was written before: every message of it must be the same text. Gives back how many were compared. */
  function compare(host: { timeZone: string | null }, thing: Thing, customerName: string, dueOn: Date | null, sum: (typeof SUMS)[number], refund: HostDebtFacts["refund"]): number {
    const said = hostTakebackWords(takebackToldEnglish((moment, written) => momentWritten(host, written, moment)));
    // (An amount in the host's own money is part of the amount, as it is written today.)
    const amounts = { ...sum, amount: sum.byHand ? "$10.38 (about €9.60)" : "$12.38", sent: "$79.75", hostName: "Ana", customerName, supportEmail: "support@connect.example" };
    const now: HostDebtFacts = { ...amounts, what: thing, dueOn, ...(refund ? { refund } : {}) };
    const before: Old.DebtFacts = {
      ...amounts,
      what: whatBefore(thing, customerName, host),
      dueOn: dueOn ? whenFor(host, dueOn) : null,
      ...(refund ? { refund: { ...refund, reason: refund.reason ?? `${APP_NAME} decided it in the host's place.` } } : {}),
    };
    const all = everyMessage(said, now, before);
    // (Compared as plain text first: the whole comparison is only written out for one that differs.)
    for (const [name, told, old] of all) if (told.subject !== old!.subject || told.text !== old!.text) expect(told, `${name} ${JSON.stringify(now)}`).toEqual(old);
    return all.length;
  }

  it("for every kind of payment and every customer's name, in each time zone, with and without a day, after a dispute and after a refund", () => {
    let compared = 0;
    // (No zone saved: New York's, as the emails have always taken it. A name with braces and marks in it stays the letters it is.)
    for (const timeZone of [null, "America/Los_Angeles", "Europe/Berlin"])
      for (const thing of THINGS)
        for (const customerName of ["Ben", "Zoë <b>{amount}</b> O'Neil"])
          for (const dueOn of [null, DUE]) for (const refund of REFUNDS) compared += compare({ timeZone }, thing, customerName, dueOn, SUMS[SUMS.length - 1], refund);
    // 26 messages for each case, and the two notices after a refund where there is one (three cases of four).
    const cases = 3 * 7 * 2 * 2 * 4;
    expect(compared).toBe(cases * 26 + (cases / 4) * 3 * 2);
    expect(compared).toBe(9_240);
  });

  it("for every case of the sum: a part or the whole, refunds before it, less than that and why, a part already taken by hand, each kind of refund", () => {
    let compared = 0;
    for (const sum of SUMS) for (const refund of REFUNDS) for (const dueOn of [null, DUE]) for (const thing of [THINGS[0], THINGS[6]]) compared += compare({ timeZone: "Europe/Berlin" }, thing, "Ben", dueOn, sum, refund);
    const cases = 24 * 4 * 2 * 2;
    expect(compared).toBe(cases * 26 + (cases / 4) * 3 * 2);
    // With the test above: 19,800 messages, each the same text as before. (Every case of the sum crossed with every
    // payment, name, zone and day, 147,840 messages, was compared once while this was built.)
    expect(compared).toBe(10_560);
  });

  it("the server's reader hands a host her words: English for English, and English while her language has no translation yet", () => {
    const host = { timeZone: "America/New_York" };
    const before = Old.owedWords({ ...forFounder, refund: undefined, what: whatBefore(facts.what, "Ben", host), dueOn: whenFor(host, DUE) });
    expect(takebackSaidIn("en", host).owedWords(facts)).toEqual(before);
    expect(before.text).toContain("From Saturday, December 5 at 12:00 PM EST, ");
    const waiting = takebackSaidIn("de", host).owedWords(facts);
    expect({ subject: waiting.subject.replace(/[‹›]/g, ""), text: waiting.text.replace(/[‹›]/g, "") }).toEqual(before);
    // A tip and a contribution are named in a message, as on the website.
    expect(takebackSaidIn("en", host).takenWords({ ...facts, what: { kind: "gift", tip: false, callStartsAt: null, project: "Garden" } }).text).toContain('for a contribution to "Garden" from Ben: the dispute');
  });

  it("no blank is left open, and nothing typed is read as a blank or a mark", () => {
    const host = { timeZone: null };
    const said = hostTakebackWords(takebackToldEnglish((moment, written) => momentWritten(host, written, moment)));
    const refund = { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: null, cutShort: false };
    for (const [name, told] of everyMessage(said, { ...facts, byHand: { assessed: "$12.38", taken: "$2.00" }, afterRefunds: { took: "$40.00", left: "$39.75" }, part: { disputed: "$25.00", of: "$50.00" }, capped: "bank", refund }, null)) {
      const whole = `${told.subject}\n${told.text}`.replaceAll(ANSWER, "");
      expect(whole, name).not.toMatch(/[{}<>]/);
    }
  });
});

describe("what a host is told, written for a host who reads German (made-up translations)", () => {
  const pairs = (english: unknown, made: Record<string, string>): Translations => Object.fromEntries(sentencesOf(english).flatMap((one) => (made[one.name] ? [[one.name, [one.english, made[one.name]] as const]] : [])));
  /** A made-up translation of one sentence: its blanks and marks in the opposite order, between made-up words. */
  const turned = (english: string, name: string): string => `Satz ${name}: ${(english.match(/\{[^{}]+\}|<([a-z]+)>.*?<\/\1>/g) ?? []).reverse().join(" und ")}.`;
  const everySentence = <T,>(english: T): T => translated(english, Object.fromEntries(sentencesOf(english).map((one) => [one.name, [one.english, turned(one.english, one.name)] as const])), false);
  const host = { timeZone: "Europe/Berlin" };
  const when = (moment: Date, written: Language) => momentWritten(host, written, moment);
  /** Every sentence a message can be made of, translated. */
  const allGerman: TakebackTold = {
    language: "de",
    words: everySentence(TAKEBACK_EMAIL),
    terms: everySentence(TAKEBACK_EMAIL_TERMS),
    owed: everySentence(OWED_WORDS),
    owedTerms: everySentence(OWED_TERMS),
    what: { said: everySentence(DISPUTE_WORDS).what, english: DISPUTE_WORDS.what, web: { said: everySentence(DISPUTE_WEB_WORDS).what, english: DISPUTE_WEB_WORDS.what } },
    earnings: "Meine Einnahmen",
    hosting: "Gastgeben",
    writeIfWrong: "Satz writeIfWrong: {supportEmail}.",
    when,
  };
  const refund = { refunded: "$50.00", shareBefore: "$80.00", shareAfter: "$40.00", reason: null, cutShort: false };

  it("an amount taken in her own money is written beside the dollars as one sentence, in her language; the founder's notice glues the two in English as before", () => {
    const english = hostTakebackWords(takebackToldEnglish((moment, written) => momentWritten({ timeZone: null }, written, moment)));
    // English to the letter: what the code glued before.
    expect(english.withOwn({ ...facts, amount: "$12.38", own: "€11.20" }).amount).toBe("$12.38 (about €11.20)");
    // No own money: the facts as they are.
    const plain = { ...facts, amount: "$12.38" };
    expect(english.withOwn(plain)).toBe(plain);
    expect(english.withOwn({ ...plain, own: null }).amount).toBe("$12.38");
    // In her words: the sentence is hers, the two amounts stand in it as written.
    const hers = hostTakebackWords(allGerman).withOwn({ ...facts, amount: "$12.38", own: "€11.20" });
    expect(hers.amount).toMatch(/^Satz /);
    expect(hers.amount).toContain("$12.38");
    expect(hers.amount).toContain("€11.20");
    expect(hers.amount).not.toContain("about");
    // The step that writes: her facts carry the two apart, the founder's the two glued.
    const file = readFileSync("src/lib/disputes/takeback.ts", "utf8");
    expect(file).toContain("const hostFacts: HostDebtFacts = { ...amounts, own, what: about.thing, dueOn: debt.dueAt };");
    expect(file).toContain("amount: own ? `${amounts.amount} (about ${own})` : amounts.amount,");
  });

  it("each of the 18 messages is written in her words from its first line to its last, with its day in German and in her time zone, whoever caused it", () => {
    const said = hostTakebackWords(allGerman);
    const all = everyMessage(said, { ...facts, byHand: { assessed: "$12.38", taken: "$2.00" }, afterRefunds: { took: "$40.00", left: "$39.75" }, part: { disputed: "$25.00", of: "$50.00" }, capped: "transfer", refund }, null);
    // Every function that writes a message was asked: the 18, one of them under a second name ("settled").
    expect(Object.keys(said).filter((key) => key !== "language" && key !== "withOwn").length).toBe(MESSAGES + 1);
    expect(all.length).toBe(28);
    const english = [...sentencesOf(TAKEBACK_EMAIL), ...sentencesOf(TAKEBACK_EMAIL_TERMS)];
    for (const [name, told] of all) {
      const whole = `${told.subject}\n${told.text}`.replaceAll(ANSWER, "");
      // No English word of a sentence is left: each paragraph is one or more of her sentences.
      expect(whole, name).not.toMatch(/\b(the|you|your|is|was|has|had|for|from|of|to)\b/);
      for (const line of whole.split("\n")) if (line !== "") expect(line, name).toMatch(/^Satz /);
      // No blank is left open.
      expect(whole, name).not.toMatch(/[{}<>]/);
      // And none of it is an English sentence that was merely filled in.
      for (const one of english) expect(whole.includes(one.english.split("{")[0]) && one.english.split("{")[0].length > 12, `${name}: ${one.name}`).toBe(false);
    }
    // The day from which it is taken, and the day of the call inside the payment's name: German, in Berlin's time.
    const notice = said.owedWords({ ...facts, dueOn: DUE });
    expect(when(DUE, "de")).toContain("Samstag, 5. Dezember");
    expect(when(MONDAY, "de")).toContain("Montag, 30. November");
    expect(notice.text).toContain(when(DUE, "de"));
    expect(notice.text).toContain(when(MONDAY, "de"));
    expect(notice.text).not.toContain("Saturday");
    expect(notice.text).not.toContain("Monday");
    // The names of the things on her screens stand in their blanks, in her words.
    expect(notice.text).toContain("Meine Einnahmen");
    expect(notice.text).toContain("Gastgeben");
    expect(notice.text).toContain(turned(OWED_TERMS.objectButton, "objectButton"));
    // What a person at the app typed stays as it was typed.
    expect(said.answeredWords(facts, ANSWER).text).toContain(`\n\n${ANSWER}\n\n`);
    expect(said.refundOwedWords({ ...facts, refund: { ...refund, reason: "Too late, {customer}." } }).text).toContain("Too late, {customer}.");
  });

  // Sentences as a translator would write them: in another order, a blank moved.
  const WORDS_DE = translated(
    TAKEBACK_EMAIL,
    pairs(TAKEBACK_EMAIL, {
      takenSubject: "{amount} zurückgeholt ({app})",
      taken: "Für <what></what> hat Stripe {amount} von Ihrem Stripe-Guthaben zurückgeholt: Der Streit, den die Bank von {customer} darüber eröffnet hatte, ging verloren, und Sie hatten Ihren Anteil schon abgeholt.",
      noReason: "An Stelle der Gastgeberin hat {app} entschieden.",
      again: "Wir senden dies noch einmal.",
    }),
    false,
  );
  const TERMS_DE = translated(
    TAKEBACK_EMAIL_TERMS,
    pairs(TAKEBACK_EMAIL_TERMS, {
      owedSubject: "Verlorener Bankstreit: {app} bittet Stripe, {amount} zurückzuholen",
      "sum.whole": "Die Bank hat die ganze Zahlung zurückgeholt; geschuldet sind {owed}, denn {sent} wurden Ihnen dafür gesendet.",
      "sum.bankFees": "Die Gebühren der Bank tragen Sie nicht.",
      takeFrom: "{app} bittet Stripe ab <when></when>, {amount} von Ihrem Stripe-Guthaben zurückzuholen. Den Tag zeigt „{earnings}“ auf Ihrer Seite „{hosting}“. Bis dahin wird nichts genommen.",
      objectOnDisputePage: "Halten Sie das für falsch? Dann drücken Sie vor diesem Tag „{button}“ auf der Seite dieses Streits (verlinkt hier und unter „{earnings}“). Danach wird nichts genommen, bis jemand bei {app} geantwortet hat.",
      emailStopsNothing: "Eine E-Mail an {supportEmail} hält das Zurückholen nicht von selbst auf, erst wenn jemand bei {app} es angehalten hat.",
      nothingMoreForTakeBack: "Schreiben Sie uns an {supportEmail}, wenn Sie das für falsch halten. Für diese Rückholung ist nichts mehr geschuldet.",
    }),
    false,
  );
  const OWED_DE = translated(OWED_WORDS, pairs(OWED_WORDS, { lost: "Verloren ({app}): der Streit der Bank von {customer} über <what></what>.", whyRefunded: "Der Grund ({app}): {reason}" }), false);
  const OWED_TERMS_DE = translated(OWED_TERMS, pairs(OWED_TERMS, { objectButton: "Ich halte das für falsch" }), false);
  const WHAT_DE = translated(DISPUTE_WORDS, pairs(DISPUTE_WORDS, { "what.call": "die Zahlung vom <when></when> für Ihren Anruf mit {customer}" }), false).what;
  const german: TakebackTold = { language: "de", words: WORDS_DE, terms: TERMS_DE, owed: OWED_DE, owedTerms: OWED_TERMS_DE, what: { said: WHAT_DE, english: DISPUTE_WORDS.what }, earnings: "Meine Einnahmen", hosting: "Gastgeben", writeIfWrong: "Halten Sie das für falsch, schreiben Sie uns an {supportEmail}.", when };
  const said = hostTakebackWords(german);

  it("the notice after a lost dispute, whole: each sentence in its own order, each blank where the translation put it", () => {
    expect(said.owedWords(facts)).toEqual({
      subject: `Verlorener Bankstreit: ${APP_NAME} bittet Stripe, $12.38 zurückzuholen`,
      text: [
        `Verloren (${APP_NAME}): der Streit der Bank von Ben über die Zahlung vom ${when(MONDAY, "de")} für Ihren Anruf mit Ben.`,
        "Die Bank hat die ganze Zahlung zurückgeholt; geschuldet sind $12.38, denn $12.38 wurden Ihnen dafür gesendet. Die Gebühren der Bank tragen Sie nicht.",
        `${APP_NAME} bittet Stripe ab ${when(DUE, "de")}, $12.38 von Ihrem Stripe-Guthaben zurückzuholen. Den Tag zeigt „Meine Einnahmen“ auf Ihrer Seite „Gastgeben“. Bis dahin wird nichts genommen.`,
        `Halten Sie das für falsch? Dann drücken Sie vor diesem Tag „Ich halte das für falsch“ auf der Seite dieses Streits (verlinkt hier und unter „Meine Einnahmen“). Danach wird nichts genommen, bis jemand bei ${APP_NAME} geantwortet hat.`,
        `Eine E-Mail an support@connect.example hält das Zurückholen nicht von selbst auf, erst wenn jemand bei ${APP_NAME} es angehalten hat.`,
      ].join("\n\n"),
    });
    expect(said.takenWords(facts)).toEqual({
      subject: `$12.38 zurückgeholt (${APP_NAME})`,
      text: `Für die Zahlung vom ${when(MONDAY, "de")} für Ihren Anruf mit Ben hat Stripe $12.38 von Ihrem Stripe-Guthaben zurückgeholt: Der Streit, den die Bank von Ben darüber eröffnet hatte, ging verloren, und Sie hatten Ihren Anteil schon abgeholt.\n\nSchreiben Sie uns an support@connect.example, wenn Sie das für falsch halten. Für diese Rückholung ist nichts mehr geschuldet.`,
    });
  });

  it("a sentence that waits for its translation is English, with everything inside it: a message is never half one language inside one sentence", () => {
    // The notice sent again: its first line is translated, the notice under it as before.
    expect(said.noticeAgainWords(facts, null).text.startsWith("Wir senden dies noch einmal.\n\nVerloren (")).toBe(true);
    // A sentence that waits, with a day and two names of her screens inside it: all English, the day too.
    const noDay = said.owedWords({ ...facts, dueOn: null }).text;
    expect(noDay).toContain(`From 14 days after this message reached you by email, ${APP_NAME} will ask Stripe to take $12.38 back from your Stripe balance. Until then nothing is taken. "My earnings" on your Hosting page shows the day.`);
    // A translated sentence whose inside waits (the heading "My earnings" has no translation yet): English for both, the day too.
    const waitsInside = hostTakebackWords({ ...german, earnings: HOSTING_FRAME_WORDS.app.earnings }).owedWords(facts).text;
    expect(waitsInside).toContain(`From ${whenFor(host, DUE)}, ${APP_NAME} will ask Stripe to take $12.38 back from your Stripe balance. Until then nothing is taken. "My earnings" on your Hosting page shows the day.`);
    expect(waitsInside).toContain('press "I think this is wrong" on this dispute\'s page in the app (it is linked from this message and from "My earnings")');
    // The other sentences of the same message stay hers.
    expect(waitsInside).toContain("Die Gebühren der Bank tragen Sie nicht.");
    // A payment's name that waits, inside a translated sentence: English for both, and the call's day in English.
    const added = said.takenWords({ ...facts, what: { kind: "call", startsAt: MONDAY, added: true } }).text;
    expect(added).toContain(`Stripe has taken $12.38 back from your Stripe balance, for the payment for your call with Ben on ${whenFor(host, MONDAY)} (the time added during the call): the dispute Ben's bank had opened over it was lost`);
    // A tip is named only by the website's own words, which this reader was not handed: "a payment", in one language.
    expect(said.takenWords({ ...facts, what: { kind: "gift", tip: true, callStartsAt: null, project: null } }).text).toContain("for a payment: the dispute");
  });

  it("where no reason for a refund was typed, the sentence that stands for it is written in the language of its line", () => {
    const owed: HostDebtFacts = { ...facts, dueOn: null, refund };
    expect(said.refundOwedWords(owed).text).toContain(`Der Grund (${APP_NAME}): An Stelle der Gastgeberin hat ${APP_NAME} entschieden.`);
    // The label is translated and the sentence waits, or the other way round: English for both.
    const english = `Why ${APP_NAME} decided this refund: ${APP_NAME} decided it in the host's place.`;
    expect(hostTakebackWords({ ...german, words: TAKEBACK_EMAIL }).refundOwedWords(owed).text).toContain(english);
    expect(hostTakebackWords({ ...german, owed: OWED_WORDS }).refundOwedWords(owed).text).toContain(english);
    // A typed reason stands after the label in her words, as it was typed.
    expect(said.refundOwedWords({ ...owed, refund: { ...refund, reason: "Too late." } }).text).toContain(`Der Grund (${APP_NAME}): Too late.`);
  });

  it("a test server that marks what waits shows each sentence whole between its marks", () => {
    const marked = hostTakebackWords({
      ...german,
      words: translated(TAKEBACK_EMAIL, {}, true),
      terms: translated(TAKEBACK_EMAIL_TERMS, {}, true),
      owed: translated(OWED_WORDS, {}, true),
      owedTerms: translated(OWED_TERMS, {}, true),
      what: { said: translated(DISPUTE_WORDS, {}, true).what, english: DISPUTE_WORDS.what },
      earnings: translated(HOSTING_FRAME_WORDS, {}, true).app.earnings,
      hosting: translated(FRAME_WORDS, {}, true).hosting,
    });
    const taken = marked.takenWords(facts);
    expect(taken.subject).toBe(`‹${APP_NAME} has taken back $12.38›`);
    expect(taken.text).toBe(
      `‹Stripe has taken $12.38 back from your Stripe balance, for ‹the payment for your call with Ben on ${whenFor(host, MONDAY)}›: the dispute Ben's bank had opened over it was lost, and you had already collected your share.›\n\n‹Nothing more is owed for this take-back. If you think this is wrong, write to us at support@connect.example.›`,
    );
    expect(marked.owedWords({ ...facts, dueOn: null }).text).toContain('Until then nothing is taken. "‹My earnings›" on your ‹Hosting› page shows the day.›');
  });
});

describe("the two areas of these messages", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const mine: Area[] = ["takeback-email", "takeback-email-terms"];

  it("are listed, hold sentences only, and stand at the end of the list", () => {
    expect(AREAS["takeback-email"]).toBe(TAKEBACK_EMAIL);
    expect(AREAS["takeback-email-terms"]).toBe(TAKEBACK_EMAIL_TERMS);
    expect(words("en", "takeback-email")).toEqual(TAKEBACK_EMAIL);
    expect([sentencesOf(TAKEBACK_EMAIL).length, sentencesOf(TAKEBACK_EMAIL_TERMS).length]).toEqual([18, 54]);
    // No plural and no mark but the two a message fills.
    for (const area of mine) for (const { english, name } of sentencesOf(AREAS[area])) {
      expect(english, name).not.toContain("plural");
      expect(english.replaceAll("<what></what>", "").replaceAll("<when></when>", ""), name).not.toMatch(/[<>]/);
    }
  });

  it("a sentence stands once: none of them is written in another area too", () => {
    for (const area of mine)
      for (const { english, name } of sentencesOf(AREAS[area])) {
        const where = Object.entries(AREAS).flatMap(([other, sentences]) => (sentencesOf(sentences).some((one) => one.english === english) ? [other] : []));
        expect(where, `${area}: ${name}`).toEqual([area]);
      }
    // What a screen says too is read from the screen's area, in English to the letter what the message always said.
    expect(OWED_WORDS.shares).toBe("Your share of that payment was {before} before this refund and is {after} after it.");
    expect(OWED_WORDS.whyRefunded).toBe("Why {app} decided this refund: {reason}");
    expect(OWED_TERMS.stands.waiting).toBe("{app} does not take this amount by itself. A person at {app} will write to you about how it is settled. Until then nothing is taken.");
    expect([OWED_TERMS.objectButton, HOSTING_FRAME_WORDS.app.earnings, FRAME_WORDS.hosting]).toEqual(["I think this is wrong", "My earnings", "Hosting"]);
  });

  it("are the server's alone: the phone apps do not carry them, and no file of the apps' door reads them", () => {
    expect(source("mobile/src/lib/words.ts")).not.toMatch(/takeback/i);
    for (const door of ["src/lib/app-door/disputes.ts", "src/lib/app-door/owed.ts", "src/lib/app-door/disputes-shown.ts", "src/lib/app-door/earnings.ts"]) {
      const file = source(door);
      expect(file, door).not.toContain("takeback-said");
      expect(file, door).not.toContain("takeback-email");
      expect(file, door).not.toContain("takeback-words");
    }
  });

  it("a message is written in the language of the host who receives it, never in the language of whoever pressed", () => {
    const file = source("src/lib/disputes/takeback.ts");
    expect(file).not.toContain("viewerLanguage");
    // Her language is read with her row, asked inside the step that writes the message, and handed on with the words.
    expect(file).toContain("const language = await receiverLanguages(tx).of(telling.people.host);");
    expect(file).toContain("const said = takebackSaidIn(language, telling.people.host);");
    expect(file).toContain("const told = words(said, said.withOwn(telling.hostFacts));");
    expect(file).toContain("const language = await receiverLanguages(tx).of(people.host);");
    const tells = file.match(/await tell\(tx, \{.*\}\);/g) ?? [];
    expect(tells.length).toBe(2);
    for (const tell of tells) expect(tell).toMatch(/, language \}\);$/);
    // What the founder is told is written out in English, from the founder's own facts.
    expect(file).toContain("const told = words(telling.founderFacts(founder));");
  });
});

// Plans/182-a-hosts-own-currency.md, part 10: a take-back's amounts are in the money of its payment.
describe("a take-back of a payment in Australian dollars", () => {
  const english = hostTakebackWords(takebackToldEnglish((moment, written) => momentWritten({ timeZone: null }, written, moment)));
  // A call of A$50.00 with a host in Sydney, who had collected her A$37.50 of it; then the dispute was lost.
  const debt = { amountCents: 3750, byHandCents: 0, currency: "aud" };
  const written = amountsWritten({ debt, basis: { sentCents: 3750, disputedCents: 5000, chargeLeftCents: 5000 }, refund: null });
  const whole = (told: { subject: string; text: string }) => `${told.subject}\n${told.text}`;

  it("every amount is written in that money: what is owed, what was sent, the bank's part, what a person already took, a refund's sums", () => {
    expect(written).toEqual({ amount: "A$37.50", sent: "A$37.50", afterRefunds: null, part: null, capped: null, byHand: null });
    const part = amountsWritten({ debt: { amountCents: 1000, byHandCents: 500, currency: "aud" }, basis: { sentCents: 3000, transferCents: 3750, disputedCents: 2500, chargeLeftCents: 5000 }, refund: null });
    expect(part).toEqual({ amount: "A$10.00", sent: "A$37.50", afterRefunds: { took: "A$7.50", left: "A$30.00" }, part: { disputed: "A$25.00", of: "A$50.00" }, capped: null, byHand: { assessed: "A$15.00", taken: "A$5.00" } });
    const fromRefund = amountsWritten({ debt, basis: {}, refund: { amountCents: 5000, shareBeforeCents: 7500, shareAfterCents: 3750, reason: " Too late. ", hostOwesCents: 3750 } });
    expect(fromRefund.refund).toEqual({ refunded: "A$50.00", shareBefore: "A$75.00", shareAfter: "A$37.50", reason: "Too late.", cutShort: false });
  });

  it("a take-back in US dollars is written as it always was", () => {
    expect(amountsWritten({ debt: { amountCents: 1238, currency: "usd" }, basis: {}, refund: null })).toEqual({ amount: "$12.38", sent: "$12.38", afterRefunds: null, part: null, capped: null, byHand: null });
    const part = amountsWritten({ debt: { amountCents: 1000, byHandCents: 500, currency: "usd" }, basis: { sentCents: 3000, transferCents: 3750, disputedCents: 2500, chargeLeftCents: 5000 }, refund: null });
    expect(part).toEqual({ amount: "$10.00", sent: "$37.50", afterRefunds: { took: "$7.50", left: "$30.00" }, part: { disputed: "$25.00", of: "$50.00" }, capped: null, byHand: { assessed: "$15.00", taken: "$5.00" } });
  });

  it("the host's notice says the amount once, in her money: no second amount stands beside it, and no \"about\"", () => {
    // The step that writes hands no second amount for a payment in the host's own money (takeback-rules.ts, ownBeside).
    const hers: HostDebtFacts = { ...facts, ...written, own: null };
    expect(english.withOwn(hers)).toBe(hers);
    expect(english.withOwn(hers).amount).toBe("A$37.50");
    for (const told of [english.owedWords(english.withOwn(hers)), english.takenWords(english.withOwn(hers)), english.noticeAgainWords(english.withOwn(hers), null)]) {
      expect(whole(told)).toContain("A$37.50");
      expect(whole(told)).not.toContain("(about");
      expect(whole(told).replaceAll("A$", "")).not.toContain("$");
    }
    expect(english.owedWords(hers).text).toContain(`${APP_NAME} will ask Stripe to take A$37.50 back from your Stripe balance.`);
    expect(english.takenWords(hers).subject).toBe(`${APP_NAME} has taken back A$37.50`);
    // A payment in US dollars to the same host still says both: the dollars, and about how much that is in her money.
    expect(english.withOwn({ ...facts, amount: "$12.38", own: "A$18.82" }).amount).toBe("$12.38 (about A$18.82)");
    // And the step that writes asks that one rule, for her and for the founder alike.
    const file = readFileSync("src/lib/disputes/takeback.ts", "utf8");
    expect(file).toContain("const beside = ownBeside(debt.amountCents, paid);");
    expect(file).toContain("const own = beside ? ownMoneyText(beside) : null;");
    expect(file).toContain("...amountsWritten({ debt, basis, refund: isRefund(cause) ? cause : null }),");
  });

  it("the founder's notices say it once too, in that money", () => {
    const founder: DebtFacts = { ...written, hostName: "Ana", customerName: "Ben", supportEmail: "support@connect.example", what: "the payment for the call of Ana (host) and Ben (customer) on Monday", dueOn: "Saturday" };
    const owed = owedWordsForFounder(founder);
    expect(owed.subject).toBe("A host owes A$37.50 back after a lost dispute: Ana");
    expect(owed.text).toContain("Ana had already collected their share (A$37.50).");
    expect(owed.text).toContain("The app has told the host that A$37.50 is owed, and from Saturday it asks Stripe");
    expect(takenAtOnceWordsForFounder(founder).subject).toBe("Taken back at once after a lost dispute: A$37.50 from Ana");
    expect(refusedWords(founder, null).subject).toBe("A take-back has been refused for 30 days: Ana, A$37.50");
    for (const told of [owed, takenAtOnceWordsForFounder(founder), refusedWords(founder, null), leftoverWordsForFounder(founder)]) {
      expect(whole(told)).not.toContain("(about");
      expect(whole(told).replaceAll("A$", "")).not.toContain("$");
    }
  });

  it("a form that asks the founder to type an amount names the money: \"dollars\" for US dollars, as it always said", () => {
    expect(typedMoneyName("usd")).toBe("dollars");
    expect(typedMoneyName("USD")).toBe("dollars");
    expect(typedMoneyName("aud")).toBe("Australian dollars");
    expect(typedMoneyName("eur")).toBe("euros");
    expect(typedMoneyName("xyz")).toBe("XYZ");
    // The two forms of a take-back's page and the two refusals of what was typed read it; a US-dollar one is to the letter what it was.
    const page = readFileSync("src/app/debts/[id]/page.tsx", "utf8");
    expect(page).toContain("{`The part of it, in ${typedMoneyName(debt.currency)}`}");
    expect(page).toContain("outside Stripe, in ${typedMoneyName(debt.currency)} (0 if nothing).");
    const actions = readFileSync("src/app/debts/[id]/actions.ts", "utf8");
    expect(actions).toContain("`Type what the host paid back in ${typedMoneyName(await debtCurrency(id))}, like 12.50 (or 0 if nothing).`");
    expect(actions).toContain("`Type the part of the reversal in ${typedMoneyName(await debtCurrency(id))}, like 12.50.`");
  });
});
