/**
 * What the FOUNDER is told about a bank dispute (plans/47-bank-disputes.md, parts 1 and 2). Words
 * only: no database, no network.
 *
 * These stay English for good, written here as they always were: what the founder receives is not
 * said in another language (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 3).
 * What the host and the customer are told is written in THEIR language, from whole sentences:
 * ./email-words.ts (the areas "dispute-email" and "dispute-email-terms") and ./email-lines.ts.
 *
 * Every sentence here must be true of the app as it is. The app records a dispute, keeps the money
 * where it is, asks the host what to do about a chargeback, answers the bank by itself, and keeps a
 * customer with an open chargeback from making a new agreement to pay. The words speak only of
 * THIS dispute and of the amount it is about.
 */
import type { Plan } from "./rules";
import type { Outcome, Stage, Standing } from "./status";
import { APP_NAME } from "@/lib/home/app-name";

export type Role = "host" | "customer" | "founder";

export type Facts = {
  stage: Stage;
  /** Where it stood when this was written. A dispute can be first seen when the bank is already deciding. */
  standing: Standing;
  /** The bank takes no answer to this dispute at all. */
  noAnswer: boolean;
  /** What the app does about this stage (see planFor in rules.ts). */
  plan: Plan;
  /** A dispute about a card network's own rules, which costs 500 dollars to fight. */
  compliance: boolean;
  /** The dispute is in another money than US dollars: a compliance dispute is then left alone for that reason (plans/182, part 10). Not said: US dollars. */
  otherMoney?: boolean;
  /** The bank's figure is in another money than the payment's: the app takes nothing back by itself (plans/182, parts 10 and 14). */
  bankOtherMoney?: boolean;
  /** Until when the host can choose, written for the founder. Empty when nobody is asked. */
  askUntil: string | null;
  /** What the dispute is about, worded for the founder: "the payment for the call of Ana (host) and Ben (customer) on Monday, ...". */
  what: string;
  /** The disputed amount, written out: "$13.33". */
  amount: string;
  /** The bank's reason, in words (see reasonWords). */
  reason: string;
  /** The bank's deadline for an answer, written for the founder, when Stripe gives one. */
  dueBy: string | null;
  /** That deadline is behind us, although Stripe still shows the dispute as waiting. */
  duePassed: boolean;
  /** In an appeal: the bank waits for an answer (true), or is already looking at one (false). */
  appealWaits: boolean;
  /** At the end: this dispute keeps its customer from new payments also from now on (lost after the app's own proof). */
  stopStays: boolean;
  hostName: string;
  customerName: string;
};

export type Told = { subject: string; text: string };

/** What the app does about it, and whether anything is needed from the founder. */
function founderNext(facts: Facts): string {
  if (facts.standing !== "waiting") return "Stripe shows it as with the bank already, so nothing can be sent to the bank now.";
  if (facts.noAnswer) return "The bank takes no answer to this one, so there is nothing to send. It decides by itself.";
  // Never an instruction that cannot be followed.
  const until = facts.dueBy ? (facts.duePassed ? `The bank's date for an answer, ${facts.dueBy}, has passed.` : `The bank wants an answer by ${facts.dueBy}.`) : "Stripe gives no date for an answer.";
  if (facts.plan === "leave") {
    return (
      // (The founder's line is an amount of US dollars: a compliance dispute in another money is never fought by the app, whatever its amount. rules.ts, planFor.)
      `This is a compliance dispute: fighting it costs 500 dollars, returned only on a win. ${facts.otherMoney ? "It is not in US dollars, and the app fights these only in US dollars" : "It is under the amount from which the app fights these"}, so the app sends nothing. ${until} ` +
      (facts.dueBy && facts.duePassed ? "It will be lost." : "If you want to fight this one, do it in Stripe before then. Otherwise it is lost when that date passes.")
    );
  }
  if (facts.plan === "answer") return `The app is answering the bank's question now, with its record of this payment. ${until} Nothing is needed from you.`;
  const fee = facts.compliance ? " This is a compliance dispute at or above the amount from which the app fights these: fighting it costs 500 dollars, returned only on a win." : "";
  return (
    (facts.askUntil ? `The host can choose until ${facts.askUntil}: fight it, or give the money back. Then the app answers the bank; with no choice it fights.` : "Nobody is asked: the app is sending its record of this payment to the bank now.") +
    ` ${until}${fee} Nothing is needed from you.`
  );
}

/** A stage began: the bank asked its question, or opened a chargeback (also when a question became one). */
export function beganWords(facts: Facts): Told {
  const question = facts.stage === "question";
  return {
    subject: question ? `A bank is asking about a payment: ${facts.customerName} and ${facts.hostName}` : `A bank dispute was opened: ${facts.customerName} and ${facts.hostName}`,
    text:
      `${question ? "A bank has asked about" : "A bank has opened a dispute over"} ${facts.what} (${facts.amount}).\n\n` +
      `The bank's reason: ${facts.reason}.\n` +
      `${founderNext(facts)}\n\n` +
      `The app has recorded it, keeps the money for this payment where it is, and has told the host and the customer.`,
  };
}

/** The bank has decided, or the dispute ended with no decision. */
export function endedWords(facts: Facts, outcome: Outcome): Told {
  if (outcome === "closed") {
    // A question that stayed quiet, or a dispute that was stopped before the bank decided anything.
    const thing = facts.stage === "question" ? "question" : "dispute";
    const closed = facts.stage === "question" ? "is closed, and it did not become a dispute" : "was closed without a decision by the bank";
    return { subject: `A bank's ${thing} is closed: ${facts.customerName} and ${facts.hostName}`, text: `The bank's ${thing} about ${facts.what} (${facts.amount}) ${closed}. It no longer holds the money for this payment back.` };
  }
  if (outcome === "won") {
    return {
      subject: `A bank dispute was won: ${facts.customerName} and ${facts.hostName}`,
      text: `The dispute over ${facts.what} (${facts.amount}) has ended in ${APP_NAME}'s favour: the bank let the payment stand. This dispute no longer holds the money for it back.`,
    };
  }
  return {
    subject: `A bank dispute was lost: ${facts.customerName} and ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} is lost: the bank decided for the customer, and the ${facts.amount} it had taken from ${APP_NAME} does not come back.\n\n` +
      (facts.bankOtherMoney
        ? `The host's share of this payment stays held back. The bank's figure is in another currency than the payment, so the app takes nothing back from the host by itself: that is settled by hand.`
        : `The host's share of this payment stays held back. If the host had already collected it, the app tells them the amount and, 14 days later, asks Stripe to take it back out of the transfer. ` +
          `You get an email when that is so, and can cancel it on the dispute's page until the app starts it.`) +
      (facts.stopStays ? `\n\nThe customer cannot start new payments until you allow it again, on the dispute's page.` : ""),
  };
}

/** A dispute that was lost is being looked at by the bank once more. */
export function appealWords(facts: Facts): Told {
  return {
    subject: `A bank is looking at a lost dispute again: ${facts.customerName} and ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} (${facts.amount}) is in an appeal at the bank.\n\n` +
      (!facts.appealWaits
        ? `The bank is already looking at what was sent, so nothing more can be sent now.`
        : facts.noAnswer
          ? `The bank takes no answer in this appeal, so there is nothing to send.`
          : facts.dueBy && facts.duePassed
            ? `The bank's date for an answer in this appeal, ${facts.dueBy}, has passed, so an answer may no longer be taken.`
            : `The bank waits for an answer in this appeal${facts.dueBy ? `, by ${facts.dueBy}` : ""}. The app sends nothing to the bank in an appeal: if you want to answer, that is done by hand in Stripe.`) +
      ` The app keeps the money for this payment where it is until the bank has decided.`,
  };
}

/** A fault. A dispute still waits for the app's answer a day before the bank's deadline. */
export function lateWords(facts: Facts, error: string | null): Told {
  return {
    subject: `A bank dispute has no answer yet and its deadline is near: ${facts.customerName} and ${facts.hostName}`,
    text:
      `The dispute over ${facts.what} (${facts.amount}) still waits for an answer, and the app has not been able to send one.` +
      `${facts.dueBy ? ` The bank's deadline is ${facts.dueBy}.` : ""}\n\n` +
      `${error ? `What Stripe last said: ${error}\n\n` : ""}` +
      `This one needs you: please answer it by hand in Stripe before the deadline. The app keeps trying.`,
  };
}
