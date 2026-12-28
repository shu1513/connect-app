import { describe, expect, it, vi } from "vitest";

// A moment is written for the receiver's time zone by the emails' own writer, whose file opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { DISPUTE_EMAIL_ENGLISH, disputeEmails, type EmailFacts } from "./email-lines";
import { appealWords, beganWords, endedWords, lateWords, type Facts } from "./words";
import { APP_NAME } from "@/lib/home/app-name";

/** What the founder is told is written from words: English, as it always was (./words.ts). */
const facts: Facts = {
  stage: "chargeback",
  standing: "waiting",
  noAnswer: false,
  plan: "ask",
  compliance: false,
  askUntil: "Saturday, November 21 at 8:00 PM EST",
  what: "the payment for the call on Monday",
  amount: "$13.33",
  reason: "the cardholder says they did not make this payment",
  dueBy: "Friday, November 27 at 6:59 PM EST",
  duePassed: false,
  appealWaits: false,
  stopStays: false,
  hostName: "Ana",
  customerName: "Ben",
};
const question: Facts = { ...facts, stage: "question", plan: "answer", askUntil: null };

/**
 * What the host and the customer are told is written from the same dispute as the code knows it, for an English
 * receiver in New York (./email-lines.ts; plans/171, piece 5f): the moment she may choose until, the payment itself
 * (a call on Monday, November 16) and Stripe's word for the bank's reason, each put into words inside its sentence.
 */
const person: EmailFacts = {
  stage: "chargeback",
  standing: "waiting",
  noAnswer: false,
  plan: "ask",
  askUntil: new Date("2026-11-22T01:00:00.000Z"),
  thing: { kind: "call", startsAt: new Date("2026-11-16T20:00:00.000Z"), added: false },
  amount: "$13.33",
  reason: "fraudulent",
  stopStays: false,
  membership: false,
  hostName: "Ana",
  customerName: "Ben",
  supportEmail: "support@connect.example",
  receiver: { timeZone: "America/New_York" },
};
const personQuestion: EmailFacts = { ...person, stage: "question", plan: "answer", askUntil: null };
const said = disputeEmails(DISPUTE_EMAIL_ENGLISH);

const all = (told: { subject: string; text: string }) => `${told.subject}\n${told.text}`;

describe("what the host is told when a chargeback opens", () => {
  it("says they choose, by when, and that no choice means Connect fights", () => {
    const told = said.began("host", person).text;
    expect(told).toContain("Ben's bank has opened a dispute over the payment for your call with Ben on Monday, November 16 at 3:00 PM EST ($13.33)");
    expect(told).toContain(`You choose what ${APP_NAME} does: fight the dispute, or give the money back`);
    expect(told).toContain("Choose by Saturday, November 21 at 8:00 PM EST");
    expect(told).toContain(`If you do not choose by then, ${APP_NAME} fights it`);
  });

  it("says Connect fights at once when there is no time to ask", () => {
    const told = said.began("host", { ...person, askUntil: null }).text;
    expect(told).toContain("no time left to ask you");
    expect(told).not.toContain("You choose");
  });

  it("offers no choice where there is none: a bank that takes no answer, one already deciding, a dispute the app leaves alone", () => {
    for (const none of [{ ...person, noAnswer: true, plan: "leave" as const, askUntil: null }, { ...person, standing: "with_bank" as const, askUntil: null }, { ...person, plan: "leave" as const, askUntil: null }]) {
      expect(said.began("host", none).text).not.toMatch(/You choose|Choose by/);
    }
    expect(said.began("host", { ...person, plan: "leave", askUntil: null }).text).toContain(`costs ${APP_NAME} 500 dollars`);
  });

  it("calls a bank's question a question, and says Connect answers it", () => {
    const told = said.began("host", personQuestion);
    expect(told.text).toContain("not yet a dispute");
    expect(told.text).toContain(`${APP_NAME} is answering it now`);
    expect(all(told)).not.toMatch(/opened a dispute|You choose/);
  });
});

describe("what the customer is told", () => {
  it("is kind, says how to undo it, and says what they cannot do while it is open", () => {
    const told = said.began("customer", person).text;
    expect(told).toContain("you disputed the payment for your call with Ana on Monday, November 16 at 3:00 PM EST ($13.33)");
    expect(told).toContain("ask your bank to withdraw the dispute");
    expect(told).toContain("you cannot start anything new that costs money");
    expect(told).toContain("That changes nothing about calls you have already booked");
  });

  it("says that a disputed membership ends, and never that its booked calls stay", () => {
    const told = said.began("customer", { ...person, membership: true }).text;
    expect(told).toContain("This dispute also ends your membership with Ana, and calls booked from that membership are cancelled");
    expect(told).not.toContain("changes nothing about calls you have already booked");
  });

  it("says nothing about a stop for a bank's question, which stops nothing", () => {
    const told = said.began("customer", personQuestion).text;
    expect(told).toContain("do not need to do anything");
    expect(told).not.toMatch(/cannot start/);
  });

  it("says this dispute no longer stops them when a chargeback ends without a lasting stop, and promises nothing about any other", () => {
    for (const outcome of ["won", "closed", "lost"] as const) {
      const told = said.ended("customer", person, outcome).text;
      expect(told).toContain(`This dispute no longer keeps you from starting new bookings and payments on ${APP_NAME}`);
      expect(told).not.toMatch(/You can start new bookings/);
    }
  });

  it("says paying stays off, why, and where to write, after a loss that followed the app's own proof", () => {
    const told = said.ended("customer", { ...person, stopStays: true }, "lost").text;
    expect(told).toContain("your bank decided in your favour");
    expect(told).toContain("stays switched off for your account");
    expect(told).toContain("support@connect.example");
    expect(told).not.toContain("again.");
  });

  it("says nothing about paying at the end of a bank's question", () => {
    expect(said.ended("customer", personQuestion, "closed").text).toContain("Nothing changes for you");
    expect(said.ended("customer", personQuestion, "closed").text).not.toMatch(/new bookings/);
  });
});

describe("what the founder is told when a dispute opens", () => {
  it("says the host chooses, until when, and that nothing is needed from them", () => {
    const told = beganWords(facts).text;
    expect(told).toContain("The host can choose until Saturday, November 21 at 8:00 PM EST");
    expect(told).toContain("wants an answer by Friday, November 27");
    expect(told).toContain("Nothing is needed from you");
    expect(told).not.toContain("by hand");
  });

  it("says the app answers a bank's question by itself", () => {
    expect(beganWords(question).text).toContain("The app is answering the bank's question now");
  });

  it("leaves a compliance dispute under the line to them, with the bank's date, and says what happens otherwise", () => {
    const told = beganWords({ ...facts, plan: "leave", compliance: true, askUntil: null }).text;
    expect(told).toContain("costs 500 dollars");
    expect(told).toContain("the app sends nothing");
    expect(told).toContain("If you want to fight this one, do it in Stripe before then");
    expect(told).toContain("lost when that date passes");
    expect(told).not.toContain("Nothing is needed from you");
  });

  it("says of a compliance dispute in another money that the app fights these only in US dollars (plans/182, part 10)", () => {
    const told = beganWords({ ...facts, plan: "leave", compliance: true, askUntil: null, otherMoney: true }).text;
    expect(told).toContain("It is not in US dollars, and the app fights these only in US dollars, so the app sends nothing.");
    expect(told).not.toContain("under the amount");
    // In US dollars: the sentence as it was.
    expect(beganWords({ ...facts, plan: "leave", compliance: true, askUntil: null }).text).toContain("It is under the amount from which the app fights these, so the app sends nothing.");
  });

  it("says a compliance dispute at or above the line is fought, and what that costs", () => {
    const told = beganWords({ ...facts, compliance: true }).text;
    expect(told).toContain("at or above the amount from which the app fights these");
    expect(told).toContain("500 dollars");
  });

  it("never asks for an answer the bank does not take, or by a date that has passed, or when it is already with the bank", () => {
    expect(beganWords({ ...facts, noAnswer: true, plan: "leave", askUntil: null }).text).toContain("takes no answer");
    expect(beganWords({ ...facts, plan: "leave", compliance: true, askUntil: null, duePassed: true }).text).not.toMatch(/do it in Stripe/);
    const late = beganWords({ ...facts, standing: "with_bank", askUntil: null }).text;
    expect(late).toContain("nothing can be sent to the bank now");
    expect(late).not.toMatch(/can choose|by hand/);
  });
});

describe("the other messages", () => {
  it("tells a host whose dispute was already waiting that they can now choose", () => {
    const told = said.choice(person);
    expect(told.subject).toContain("You can now choose");
    expect(told.text).toContain("Choose by Saturday, November 21 at 8:00 PM EST");
  });

  it("never tells a host outright that the money can be collected: another dispute or reason may still hold it", () => {
    for (const outcome of ["won", "closed"] as const) {
      const told = said.ended("host", person, outcome).text;
      expect(told).toContain("no longer holds the money back");
      expect(told).toContain("My earnings");
      expect(told).not.toMatch(/can be collected again/);
    }
  });

  it("says what the bank decided when a dispute is lost, never that the customer already has the money", () => {
    const told = said.ended("host", person, "lost").text;
    expect(told).toContain("the bank decided for the customer, and the $13.33 does not come back");
    expect(told).toContain(`${APP_NAME} asks Stripe to take it back from your Stripe balance`);
    expect(told).toContain("nothing is taken for 14 days after that");
    for (const told of [said.ended("host", person, "lost"), said.ended("customer", person, "lost"), endedWords(facts, "lost")]) expect(all(told)).not.toMatch(/returned/);
  });

  it("tells the founder that a customer stays stopped, and where to change that", () => {
    expect(endedWords({ ...facts, stopStays: true }, "lost").text).toContain("cannot start new payments until you allow it again");
    expect(endedWords(facts, "lost").text).not.toContain("until you allow it");
  });

  it("does not call a dispute that was closed without a decision a question", () => {
    expect(all(said.ended("host", person, "closed"))).toContain("was closed without a decision by the bank");
    expect(all(said.ended("host", person, "closed"))).not.toMatch(/question/);
    expect(all(said.ended("host", personQuestion, "closed"))).toContain("did not become a dispute");
  });

  it("says in an appeal whether the bank waits for an answer or is already looking at one, and never asks for the impossible", () => {
    const waits = appealWords({ ...facts, appealWaits: true }).text;
    expect(waits).toContain("waits for an answer in this appeal, by Friday, November 27");
    expect(waits).toContain("by hand in Stripe");
    const looking = appealWords(facts).text;
    expect(looking).toContain("nothing more can be sent now");
    const late = appealWords({ ...facts, appealWaits: true, duePassed: true }).text;
    expect(late).toContain("has passed");
    const none = appealWords({ ...facts, appealWaits: true, noAnswer: true }).text;
    expect(none).toContain("takes no answer");
    for (const told of [looking, late, none]) expect(told).not.toContain("by hand");
    for (const told of [waits, looking, late, none]) expect(told).toContain("keeps the money for this payment where it is");
  });

  it("tells the founder plainly when no answer could be sent and the deadline is near", () => {
    const told = lateWords(facts, "No such dispute");
    expect(told.text).toContain("This one needs you");
    expect(told.text).toContain("What Stripe last said: No such dispute");
    expect(told.text).toContain("Friday, November 27");
  });
});

describe("what is said about taking a share back", () => {
  it("is said only at a loss: to the host that it is taken after a message and 14 days, to the founder that they can cancel it", () => {
    expect(said.ended("host", person, "lost").text).toContain("you get a message with the amount first");
    expect(endedWords(facts, "lost").text).toContain("asks Stripe to take it back out of the transfer");
    expect(endedWords(facts, "lost").text).toContain("can cancel it on the dispute's page");
    const others = [
      ...(["host", "customer"] as const).flatMap((role) => [said.began(role, person), said.began(role, personQuestion), said.ended(role, person, "won"), said.ended(role, person, "closed")]),
      ...[beganWords(facts), beganWords(question), endedWords(facts, "won"), endedWords(facts, "closed")],
      said.ended("customer", person, "lost"),
      appealWords(facts),
      said.choice(person),
      lateWords(facts, null),
    ]
      .map(all)
      .join("\n");
    expect(others).not.toMatch(/take it back|takes it back|taken back|reverse/i);
  });
});
