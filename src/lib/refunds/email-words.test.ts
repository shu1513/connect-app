import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file `whenFor` lives in opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { APP_NAME } from "@/lib/home/app-name";
import { REFUND_TERMS, REFUND_WORDS } from "@/lib/home/refund-words";
import { sentencesOf, shownWaiting, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { ENGLISH_MEMBER_TIME } from "@/lib/membership/time-words";
import type { AutoAnswer } from "@/lib/quality-member/words";
import { AREAS, words, type Area } from "@/words/areas";
import { refundEmailSaid } from "./email-said";
import { REFUND_EMAIL, REFUND_EMAIL_TERMS } from "./email-sentences";
import { answerEmail, answerLabel, autoCustomerEmail, autoHostEmail, closedEmail, ENGLISH_REFUND_EMAIL, refundEmail, reminderEmail, requestEmail, timeBackEmail, type AnswerLine, type RefundEmailSaid } from "./email-words";
import { ENGLISH_REFUND } from "./said";

const E = ENGLISH_REFUND_EMAIL;
const PAGE = "https://app.example.test/calls/c1/results";
const STARTS = new Date("2026-12-01T07:15:00Z");
const BY = new Date("2026-12-02T19:02:00Z");
/** Whoever receives the English emails below: New York, as an account with no zone saved. */
const NY = { timeZone: "America/New_York" };
const WHEN = "Tuesday, December 1 at 2:15 AM EST";
const BY_WHEN = "Wednesday, December 2 at 2:02 PM EST";

const SAVED: AutoAnswer = {
  record: { togetherSeconds: 300, knownSeconds: 295, badSeconds: 120, periods: [{ from: 120, until: 240 }], hostGrades: ["poor"], customerGrades: ["good"] },
  bookedSeconds: 1800,
  endedNow: { by: "customer", afterSeconds: 300 },
};

/** The charges of a call, as the answering step hands them over: by what they are. */
const charge = (id: string, extensionId: string | null, minutes: number) => ({ id, extensionId, coversFrom: STARTS, coversUntil: new Date(STARTS.getTime() + minutes * 60_000) });
const line = (label: AnswerLine["label"], choice: AnswerLine["choice"], maxCents: number | null = null): AnswerLine => ({ label, choice, maxCents });
const CALL_ITSELF = answerLabel(charge("p1", null, 30), null, 1);
const ADDED = answerLabel(charge("p2", "e1", 10), null, 2);

describe("the emails about a refund, for an English receiver: to the letter what they were before there were languages", () => {
  const request = (over: Partial<Parameters<typeof requestEmail>[1]> = {}) => requestEmail(E, { host: NY, customerName: "Sam Park", startsAt: STARTS, reason: "connection", note: "", paid: "card", money: { answerBy: BY }, page: PAGE, ...over });

  it("a customer asked, to the host: the whole email, with and without what the customer wrote", () => {
    expect(request({ note: "  The picture froze.\nTwice.  " })).toEqual({
      subject: "Sam Park asked for a refund",
      text: `Sam Park asked for a refund for your call on ${WHEN}.\n\nReason: Connection issue.\n\nWhat they wrote:\n"The picture froze.\nTwice."\n\nAnswer by ${BY_WHEN}.\n\nYou can collect this call's money once you have answered.\n\nAnswer here:\n${PAGE}\n`,
    });
    for (const note of ["", "   ", null])
      expect(request({ reason: "other", note }).text).toBe(`Sam Park asked for a refund for your call on ${WHEN}.\n\nReason: Something else.\n\nAnswer by ${BY_WHEN}.\n\nYou can collect this call's money once you have answered.\n\nAnswer here:\n${PAGE}\n`);
    // Any reason that is not "connection" reads "Something else.", as before.
    expect(request({ reason: "anything" }).text).toContain("\n\nReason: Something else.\n\n");
  });

  it("where the money stands, in its seven forms", () => {
    const deadline = (over: Partial<Parameters<typeof requestEmail>[1]>) => request(over).text.split("\n\n")[2];
    expect(deadline({ paid: "card" })).toBe(`Answer by ${BY_WHEN}.`);
    expect(deadline({ paid: "card", money: "taken" })).toBe("The money for this call has already been taken. You can give a refund, or say no.");
    expect(deadline({ paid: "card", money: "being_decided" })).toBe(
      `The charge for this call is still being decided (its record is under review at ${APP_NAME}, or the money is just being taken), so there is nothing for you to answer yet. The call's page shows when there is.`,
    );
    expect(deadline({ paid: "membership" })).toBe(
      `This call was paid from the customer's membership, and nothing has been used for it yet. If you answer by ${BY_WHEN}, you can give a full refund, a partial refund, or no refund; what you refund goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used, and you can still give time back.`,
    );
    expect(deadline({ paid: "membership", money: "taken" })).toBe("This call was paid from the customer's membership, and its time has already been used. You can give time back, or say no.");
    expect(deadline({ paid: "membership", money: "being_decided" })).toBe(
      `This call was paid from the customer's membership. What it uses is still being decided (its record is under review at ${APP_NAME}), so there is nothing for you to answer yet. The call's page shows when there is.`,
    );
    for (const money of [{ answerBy: BY }, "being_decided", "taken"] as const)
      expect(deadline({ paid: "frozen", money })).toBe(
        `This call was paid from the customer's membership, and that month's payment is frozen because of a dispute at their bank. While it is frozen, nothing of that month moves. You can answer on the call's page; your answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.`,
      );
  });

  it("the reminder to the host, for a call paid by card and for a member's call", () => {
    const reminder = (paid: "card" | "membership") => reminderEmail(E, { host: NY, customerName: "Sam Park", startsAt: STARTS, paid, answerBy: BY, page: PAGE });
    expect(reminder("card")).toEqual({
      subject: "A refund request is waiting for your answer",
      text: `Sam Park asked for a refund for your call on ${WHEN}, and you have not answered yet.\n\nAnswer by ${BY_WHEN}.\n\nAnswer here:\n${PAGE}\n`,
    });
    expect(reminder("membership").text).toBe(
      `Sam Park asked for a refund for your call on ${WHEN}, and you have not answered yet.\n\nIf you answer by ${BY_WHEN}, you can still give a full or partial refund, and what you refund goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used.\n\nAnswer here:\n${PAGE}\n`,
    );
  });

  const answer = (over: Partial<Parameters<typeof answerEmail>[1]> = {}) => answerEmail(E, { customer: NY, who: "Maya L.", startsAt: STARTS, lines: [line(CALL_ITSELF, "nothing")], paid: "card", message: null, page: PAGE, ...over });

  it("the answer, to the customer: one charge, in each of the three answers", () => {
    expect(answer()).toEqual({ subject: "Maya L. answered your refund request", text: `Maya L. answered your refund request for the call on ${WHEN}.\n\nAnswer: full refund.\n\nThe exact amount is on the call's page:\n${PAGE}\n` });
    expect(answer({ lines: [line(CALL_ITSELF, "less", 700)] }).text).toContain("\n\nAnswer: partial refund: no more than $7.00 is charged.\n\n");
    expect(answer({ lines: [line(CALL_ITSELF, "less")] }).text).toContain("\n\nAnswer: partial refund: no more than $0.00 is charged.\n\n");
    expect(answer({ lines: [line(CALL_ITSELF, "full")] }).text).toContain("\n\nAnswer: no refund.\n\n");
    // Answered by a person at the app: the app is named.
    expect(answer({ who: APP_NAME }).subject).toBe(`${APP_NAME} answered your refund request`);
  });

  it("the answer for a call with several charges: one line for each, named by what it is", () => {
    expect(answer({ lines: [line(CALL_ITSELF, "nothing"), line(ADDED, "less", 700), line(answerLabel(charge("p3", "e2", 5), null, 3), "full")], message: "  Sorry about that.  " }).text).toBe(
      `Maya L. answered your refund request for the call on ${WHEN}.\n\n- The call itself: full refund.\n- The time added during the call (2): partial refund: no more than $7.00 is charged.\n- The time added during the call (3): no refund.\n\nMessage from Maya L.:\n"Sorry about that."\n\nThe exact amount is on the call's page:\n${PAGE}\n`,
    );
    // A call paid with member time and the rest by card: each part by its minutes; time added during it by its place.
    const parts = [line(answerLabel(charge("p1", null, 5), "p2", 1), "full"), line(answerLabel(charge("p2", "e1", 10), "p2", 2), "nothing"), line(answerLabel(charge("p3", "e2", 1), "p2", 3), "less", 150)];
    expect(answer({ lines: parts }).text).toContain("\n\n- The 5 minutes paid by card: no refund.\n- The 10 minutes of member time: full refund.\n- The time added during the call (3): partial refund: no more than $1.50 is charged.\n\n");
    expect(answerLabel(charge("p2", "e1", 1), "p2", 1)(E)).toBe("The 1 minute of member time");
  });

  it("the answer for a call paid from a membership says where what is not charged goes", () => {
    expect(answer({ paid: "membership" }).text).toBe(
      `Maya L. answered your refund request for the call on ${WHEN}.\n\nAnswer: full refund.\n\nThis call was paid from your membership. What is refunded goes back to your membership as time, or to your card once that month can no longer be booked from.\n\nThe exact amount is on the call's page:\n${PAGE}\n`,
    );
    expect(answer({ paid: "frozen", message: "Hello." }).text).toBe(
      `Maya L. answered your refund request for the call on ${WHEN}.\n\nAnswer: full refund.\n\nThis call was paid from your membership, and that month's payment is frozen because of a dispute at your bank. While it is frozen, nothing of that month moves. The answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.\n\nMessage from Maya L.:\n"Hello."\n\nThe exact amount is on the call's page:\n${PAGE}\n`,
    );
  });

  it("the app's own answer: to the customer and to the host, with the notice of the call's page between", () => {
    const shared = { startsAt: STARTS, saved: SAVED, membership: false, writeTo: "help@example.test", page: PAGE, customerName: "Sam Park" };
    expect(autoCustomerEmail(E, { ...shared, customer: NY, hostName: "Maya L." })).toEqual({
      subject: "Your refund request was answered: this call is not charged",
      text: [
        `About your call with Maya L. on ${WHEN}.`,
        `You will not be charged for this call. ${APP_NAME}'s app decided this by itself, from "Call connection".`,
        "Reason: Maya L.'s connection was bad for a large part of the call.",
        "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, Maya L.'s connection was poor while yours was good.",
        "You ended the call before the booked 30 minutes were over. Because of Maya L.'s connection you are not charged for the rest either.",
        "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
        `If you think something about this is wrong, write to help@example.test. A person at ${APP_NAME} will look at it.`,
        `The call's page:\n${PAGE}\n`,
      ].join("\n\n"),
    });
    expect(autoHostEmail(E, { ...shared, membership: true, host: NY, hostName: "Maya Lopez", testPage: "https://app.example.test/connection-test" })).toEqual({
      subject: `${APP_NAME}'s app decided a refund request: your call with Sam Park is not charged`,
      text: [
        `About your call with Sam Park on ${WHEN}.`,
        `Sam Park asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from "Call connection", that this call is not charged.`,
        "Reason: your connection was bad for a large part of the call.",
        "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, your connection was poor while Sam Park's was good.",
        "Sam Park ended the call after 5 minutes. It was booked for 30 minutes.",
        "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
        `If you think this is wrong, write to help@example.test within 14 days and tell us why. A person at ${APP_NAME} will look at the record and answer you.`,
        'You can test your connection before your next call on the page "Test my connection".',
        `The call's page:\n${PAGE}`,
        "Test your connection:\nhttps://app.example.test/connection-test\n",
      ].join("\n\n"),
    });
    // A member's call speaks of membership time to the customer.
    expect(autoCustomerEmail(E, { ...shared, membership: true, customer: NY, hostName: "Maya L." }).text).toContain(`\n\nNo membership time is used for this call. ${APP_NAME}'s app decided this by itself, from "Call connection".\n\n`);
  });

  it("a \"no\" after the money was taken, and a request the app closed", () => {
    const closed = (over: Partial<Parameters<typeof closedEmail>[1]> = {}) => closedEmail(E, { customer: NY, how: "declined", who: "Maya L.", startsAt: STARTS, message: null, page: PAGE, ...over });
    expect(closed()).toEqual({ subject: "Maya L. answered your refund request", text: `Maya L. answered your refund request for the call on ${WHEN}: no refund is given.\n\nThe call's page:\n${PAGE}\n` });
    expect(closed({ message: " Sorry. " }).text).toBe(`Maya L. answered your refund request for the call on ${WHEN}: no refund is given.\n\nMessage from Maya L.:\n"Sorry."\n\nThe call's page:\n${PAGE}\n`);
    expect(closed({ how: "closed", who: APP_NAME })).toEqual({ subject: "Your refund request was closed", text: `${APP_NAME} closed your refund request for the call on ${WHEN}. No refund is given through this request.\n\nThe call's page:\n${PAGE}\n` });
  });

  it("a refund on its way", () => {
    const refund = (over: Partial<Parameters<typeof refundEmail>[1]> = {}) => refundEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, startsAt: STARTS, message: null, page: PAGE, ...over });
    expect(refund()).toEqual({ subject: "A refund of $15.50 is on its way to you", text: `Maya L. refunded $15.50 for your call on ${WHEN}. Your bank usually shows it within 5 to 10 days.\n\nThe call's page:\n${PAGE}\n` });
    expect(refund({ who: APP_NAME, amountCents: 250000, message: "As agreed." }).text).toBe(`${APP_NAME} refunded $2,500.00 for your call on ${WHEN}. Your bank usually shows it within 5 to 10 days.\n\nMessage from ${APP_NAME}:\n"As agreed."\n\nThe call's page:\n${PAGE}\n`);
  });

  it("member time given back: into the membership, or its money to the card", () => {
    const back = (over: Partial<Parameters<typeof timeBackEmail>[1]> = {}) => timeBackEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, startsAt: STARTS, to: "free", afterCollection: false, message: null, page: PAGE, ...over });
    expect(back()).toEqual({
      subject: "$15.50 of membership time is back in your membership",
      text: `Maya L. gave back $15.50 of the membership time your call on ${WHEN} used. It is back in your membership and can be booked again until your month ends.\n\nThe call's page:\n${PAGE}\n`,
    });
    // Back into the membership says the same whether or not she had collected.
    expect(back({ afterCollection: true })).toEqual(back());
    expect(back({ to: "card" })).toEqual({
      subject: "$15.50 of your membership will be paid back to your card",
      text: `Maya L. gave back $15.50 of the membership time your call on ${WHEN} used. That month can no longer be booked from, so the money is paid back to your card. Your bank usually shows it within 5 to 10 days.\n\nThe call's page:\n${PAGE}\n`,
    });
    expect(back({ to: "card", afterCollection: true, message: "Here you go." }).text).toBe(
      `Maya L. gave back $15.50 of the membership time your call on ${WHEN} used. The money for it is paid back to your card (it does not go back into your membership). Once it is sent, your bank usually shows it within 5 to 10 days.\n\nMessage from Maya L.:\n"Here you go."\n\nThe call's page:\n${PAGE}\n`,
    );
  });

  it("each amount is in the money of its payment (plans/182, part 10): the answer, the refund, and member time given back", () => {
    // The answer before the money is taken: one charge, and several.
    expect(answer({ lines: [{ ...line(CALL_ITSELF, "less", 700), currency: "aud" }] }).text).toContain("\n\nAnswer: partial refund: no more than A$7.00 is charged.\n\n");
    expect(answer({ lines: [{ ...line(CALL_ITSELF, "nothing"), currency: "aud" }, { ...line(ADDED, "less", 700), currency: "aud" }] }).text).toContain("\n\n- The call itself: full refund.\n- The time added during the call (2): partial refund: no more than A$7.00 is charged.\n\n");
    // A refund on its way.
    expect(refundEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, currency: "aud", startsAt: STARTS, message: null, page: PAGE })).toEqual({
      subject: "A refund of A$15.50 is on its way to you",
      text: `Maya L. refunded A$15.50 for your call on ${WHEN}. Your bank usually shows it within 5 to 10 days.\n\nThe call's page:\n${PAGE}\n`,
    });
    // Member time given back, into the membership and to the card.
    const back = (over: Partial<Parameters<typeof timeBackEmail>[1]> = {}) => timeBackEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, currency: "aud", startsAt: STARTS, to: "free", afterCollection: false, message: null, page: PAGE, ...over });
    expect(back()).toEqual({
      subject: "A$15.50 of membership time is back in your membership",
      text: `Maya L. gave back A$15.50 of the membership time your call on ${WHEN} used. It is back in your membership and can be booked again until your month ends.\n\nThe call's page:\n${PAGE}\n`,
    });
    expect(back({ to: "card" }).subject).toBe("A$15.50 of your membership will be paid back to your card");
    expect(back({ to: "card", afterCollection: true }).text).toContain(`Maya L. gave back A$15.50 of the membership time your call on ${WHEN} used.`);
    // Named as US dollars, each is the email a payment without a money gets.
    expect(answer({ lines: [{ ...line(CALL_ITSELF, "less", 700), currency: "usd" }] })).toEqual(answer({ lines: [line(CALL_ITSELF, "less", 700)] }));
    expect(refundEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, currency: "usd", startsAt: STARTS, message: null, page: PAGE })).toEqual(refundEmail(E, { customer: NY, who: "Maya L.", amountCents: 1550, startsAt: STARTS, message: null, page: PAGE }));
    expect(back({ currency: "usd" })).toEqual(back({ currency: undefined }));
  });

  it("a name or a typed text with braces or marks in it is written as it is", () => {
    const odd = request({ customerName: "Maria {x} <b>", note: "{when} </b>" });
    expect(odd.subject).toBe("Maria {x} <b> asked for a refund");
    expect(odd.text).toContain(`Maria {x} <b> asked for a refund for your call on ${WHEN}.`);
    expect(odd.text).toContain('\nWhat they wrote:\n"{when} </b>"\n');
  });

  it("each receiver reads the call's time in their own time zone", () => {
    expect(request({ host: { timeZone: "America/Los_Angeles" } }).text).toContain("for your call on Monday, November 30 at 11:15 PM PST.");
    expect(request({ host: { timeZone: null } }).text).toContain(`for your call on ${WHEN}.`);
  });
});

describe("the two areas of the refund emails", () => {
  it("are on the server's list, and every English sentence is sound", () => {
    expect(AREAS["refund-email"]).toBe(REFUND_EMAIL);
    expect(AREAS["refund-email-terms"]).toBe(REFUND_EMAIL_TERMS);
    expect(words("en", "refund-email")).toBe(REFUND_EMAIL);
    expect(sentencesOf(REFUND_EMAIL)).toHaveLength(16);
    expect(sentencesOf(REFUND_EMAIL_TERMS)).toHaveLength(24);
    for (const { name, english } of [...sentencesOf(REFUND_EMAIL), ...sentencesOf(REFUND_EMAIL_TERMS)]) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("each sentence stands once: none is said twice here, and none by another area", () => {
    const own = [...sentencesOf(REFUND_EMAIL), ...sentencesOf(REFUND_EMAIL_TERMS)].map((one) => one.english);
    expect(new Set(own).size).toBe(own.length);
    const elsewhere = new Set((Object.keys(AREAS) as Area[]).filter((area) => area !== "refund-email" && area !== "refund-email-terms").flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(own.filter((sentence) => elsewhere.has(sentence))).toEqual([]);
  });

  it("the server's own reader gives the same emails for English, and for a language with nothing translated yet", () => {
    for (const language of ["en", "de"] as const) {
      const said = refundEmailSaid(language);
      expect(said.language).toBe(language);
      expect(requestEmail(said, { host: NY, customerName: "Sam", startsAt: STARTS, reason: "connection", note: "Froze.", paid: "membership", money: { answerBy: BY }, page: PAGE })).toEqual(
        requestEmail(E, { host: NY, customerName: "Sam", startsAt: STARTS, reason: "connection", note: "Froze.", paid: "membership", money: { answerBy: BY }, page: PAGE }),
      );
      const lines = [line(CALL_ITSELF, "nothing"), line(ADDED, "less", 700)];
      expect(answerEmail(said, { customer: NY, who: "Maya", startsAt: STARTS, lines, paid: "card", message: "Hi.", page: PAGE })).toEqual(answerEmail(E, { customer: NY, who: "Maya", startsAt: STARTS, lines, paid: "card", message: "Hi.", page: PAGE }));
      const auto = { startsAt: STARTS, saved: SAVED, membership: false, writeTo: "help@example.test", page: PAGE, customerName: "Sam", hostName: "Maya" };
      expect(autoHostEmail(said, { ...auto, host: NY, testPage: "t" })).toEqual(autoHostEmail(E, { ...auto, host: NY, testPage: "t" }));
      expect(autoCustomerEmail(said, { ...auto, customer: NY })).toEqual(autoCustomerEmail(E, { ...auto, customer: NY }));
    }
  });
});

describe("the emails about a refund for a German receiver (made-up translations: sentences in another order, blanks moved)", () => {
  const GERMAN: RefundEmailSaid = {
    language: "de",
    email: translated(REFUND_EMAIL, {
      requestLead: [REFUND_EMAIL.requestLead, "Für dein Gespräch am {when} bittet {customer} um eine Rückerstattung."],
      reasonConnection: [REFUND_EMAIL.reasonConnection, "Grund: Verbindungsproblem."],
      reasonOther: [REFUND_EMAIL.reasonOther, "Grund: Etwas anderes."],
      theyWrote: [REFUND_EMAIL.theyWrote, "Das wurde dazu geschrieben:"],
      answerHere: [REFUND_EMAIL.answerHere, "Hier antworten:"],
      reminderSubject: [REFUND_EMAIL.reminderSubject, "Eine Rückerstattungsanfrage wartet auf deine Antwort"],
      reminderLead: [REFUND_EMAIL.reminderLead, "Du hast noch nicht geantwortet: {customer} bittet für dein Gespräch am {when} um eine Rückerstattung."],
      answeredSubject: [REFUND_EMAIL.answeredSubject, "Antwort auf deine Rückerstattungsanfrage von {who}"],
      answeredLead: [REFUND_EMAIL.answeredLead, "Zum Gespräch am {when} hat {who} auf deine Rückerstattungsanfrage geantwortet."],
      addedTime: [REFUND_EMAIL.addedTime, "Die im Gespräch hinzugefügte Zeit ({n})"],
      messageFrom: [REFUND_EMAIL.messageFrom, "Nachricht von {who}:"],
      exactAmount: [REFUND_EMAIL.exactAmount, "Der genaue Betrag steht auf der Seite des Gesprächs:"],
      autoAbout: [REFUND_EMAIL.autoAbout, "Zu deinem Gespräch am {when} mit {name}."],
      testConnection: [REFUND_EMAIL.testConnection, "Verbindung testen:"],
      closedSubject: [REFUND_EMAIL.closedSubject, "Deine Rückerstattungsanfrage wurde geschlossen"],
      callsPage: [REFUND_EMAIL.callsPage, "Die Seite des Gesprächs:"],
    }),
    terms: translated(REFUND_EMAIL_TERMS, {
      requestMemberBy: [REFUND_EMAIL_TERMS.requestMemberBy, "Bis {when} kannst du voll, teilweise oder gar nicht erstatten; danach wird alles verbraucht."],
      requestCardDeciding: [REFUND_EMAIL_TERMS.requestCardDeciding, "Bei {app} wird die Abbuchung noch geprüft. Es gibt noch nichts zu beantworten."],
      answerBy: [REFUND_EMAIL_TERMS.answerBy, "Bis {when} antworten."],
      reminderMemberBy: [REFUND_EMAIL_TERMS.reminderMemberBy, "Bis {when} kannst du noch voll oder teilweise erstatten."],
      answerFull: [REFUND_EMAIL_TERMS.answerFull, "Antwort: volle Rückerstattung."],
      answerPartial: [REFUND_EMAIL_TERMS.answerPartial, "Antwort: Höchstens {amount} werden abgebucht (Teilrückerstattung)."],
      answerNone: [REFUND_EMAIL_TERMS.answerNone, "Antwort: keine Rückerstattung."],
      answerMemberFrozen: [REFUND_EMAIL_TERMS.answerMemberFrozen, "Fällt der Streit bei deiner Bank für {app} aus, wird die Antwort ausgeführt."],
      answerMember: [REFUND_EMAIL_TERMS.answerMember, "Dieses Gespräch wurde aus deiner Mitgliedschaft bezahlt."],
      autoCustomerSubject: [REFUND_EMAIL_TERMS.autoCustomerSubject, "Deine Anfrage ist beantwortet: Dieses Gespräch wird nicht berechnet"],
      autoHostSubject: [REFUND_EMAIL_TERMS.autoHostSubject, "Dein Gespräch mit {customer} wird nicht berechnet: Die App von {app} hat entschieden"],
      declined: [REFUND_EMAIL_TERMS.declined, "Keine Rückerstattung: Das ist die Antwort von {who} zum Gespräch am {when}."],
      closed: [REFUND_EMAIL_TERMS.closed, "Deine Anfrage zum Gespräch am {when} wurde von {app} geschlossen. Über diese Anfrage gibt es keine Rückerstattung."],
      refundSubject: [REFUND_EMAIL_TERMS.refundSubject, "{amount} sind als Rückerstattung zu dir unterwegs"],
      refunded: [REFUND_EMAIL_TERMS.refunded, "Für dein Gespräch am {when} hat {who} {amount} erstattet. Deine Bank zeigt es meist in 5 bis 10 Tagen."],
      timeBackSubject: [REFUND_EMAIL_TERMS.timeBackSubject, "Mitgliedszeit im Wert von {amount} ist zurück"],
      timeBack: [REFUND_EMAIL_TERMS.timeBack, "Dein Gespräch am {when}: {who} hat {amount} Mitgliedszeit zurückgegeben."],
      timeToCardSubject: [REFUND_EMAIL_TERMS.timeToCardSubject, "Auf deine Karte kommen {amount} deiner Mitgliedschaft zurück"],
      timeToCardAfterCollecting: [REFUND_EMAIL_TERMS.timeToCardAfterCollecting, "Dein Gespräch am {when}: {who} hat {amount} zurückgegeben, auf deine Karte."],
      timeToCardMonthOver: [REFUND_EMAIL_TERMS.timeToCardMonthOver, "Dein Gespräch am {when}: {who} hat {amount} zurückgegeben. Der Monat ist vorbei, also auf deine Karte."],
    }),
    refund: {
      ...ENGLISH_REFUND,
      language: "de",
      refund: translated(REFUND_WORDS, {
        rowLead: [REFUND_WORDS.rowLead, "Rückerstattungsanfrage von {name}"],
        quoted: [REFUND_WORDS.quoted, "„{text}“"],
        chargeCall: [REFUND_WORDS.chargeCall, "Das Gespräch selbst"],
      }),
      terms: translated(REFUND_TERMS, {
        collectAfter: [REFUND_TERMS.collectAfter, "Sobald du geantwortet hast, kannst du das Geld dieses Gesprächs abholen."],
        sureFull: [REFUND_TERMS.sureFull, "Volle Rückerstattung: {label}."],
        surePartialMost: [REFUND_TERMS.surePartialMost, "Höchstens {amount} werden abgebucht: {label}."],
        "auto.decidedCard": [REFUND_TERMS.auto.decidedCard, "Die App von {app} hat selbst entschieden: Dieses Gespräch wird dir nicht berechnet."],
        "auto.reasonHost": [REFUND_TERMS.auto.reasonHost, "Grund: Deine Verbindung war lange schlecht."],
      }),
    },
    memberTime: { ...ENGLISH_MEMBER_TIME, language: "de", words: translated(MEMBER_TIME_WORDS, { partChargeMember: [MEMBER_TIME_WORDS.partChargeMember, "Die {minutes, plural, one {# Minute} other {# Minuten}} Mitgliedszeit"] }) },
  };
  /** A German receiver in Berlin. Whoever pressed (the sender) is English: nothing of theirs is read. */
  const BERLIN = { timeZone: "Europe/Berlin" };
  const WANN = "Dienstag, 1. Dezember um 08:15 MEZ";
  const BIS = "Mittwoch, 2. Dezember um 20:02 MEZ";

  it("the request to a German host: every line is hers, the moment in German and in her time zone, the reason and the quotation marks too", () => {
    expect(requestEmail(GERMAN, { host: BERLIN, customerName: "Sam Park", startsAt: STARTS, reason: "connection", note: " Das Bild fror ein. ", paid: "card", money: { answerBy: BY }, page: PAGE })).toEqual({
      subject: "Rückerstattungsanfrage von Sam Park",
      text: `Für dein Gespräch am ${WANN} bittet Sam Park um eine Rückerstattung.\n\nGrund: Verbindungsproblem.\n\nDas wurde dazu geschrieben:\n„Das Bild fror ein.“\n\nBis ${BIS} antworten.\n\nSobald du geantwortet hast, kannst du das Geld dieses Gesprächs abholen.\n\nHier antworten:\n${PAGE}\n`,
    });
    const member = requestEmail(GERMAN, { host: BERLIN, customerName: "Sam Park", startsAt: STARTS, reason: "other", note: "", paid: "membership", money: { answerBy: BY }, page: PAGE }).text;
    expect(member).toContain(`\n\nGrund: Etwas anderes.\n\nBis ${BIS} kannst du voll, teilweise oder gar nicht erstatten; danach wird alles verbraucht.\n\n`);
    expect(requestEmail(GERMAN, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "other", note: "", paid: "card", money: "being_decided", page: PAGE }).text).toContain(`\n\nBei ${APP_NAME} wird die Abbuchung noch geprüft. Es gibt noch nichts zu beantworten.\n\n`);
  });

  it("a sentence that still waits for its translation is English whole: the moment inside it too", () => {
    // "This call was paid from the customer's membership, and its time has already been used. …" has no translation above.
    const taken = requestEmail(GERMAN, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "other", note: "", paid: "membership", money: "taken", page: PAGE }).text;
    expect(taken).toContain("\n\nThis call was paid from the customer's membership, and its time has already been used. You can give time back, or say no.\n\n");
    // Only the first line is translated: the deadline waits, and its moment is written the English way, in HER time zone.
    const half: RefundEmailSaid = { ...GERMAN, terms: translated(REFUND_EMAIL_TERMS, {}) };
    const text = requestEmail(half, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "other", note: "", paid: "card", money: { answerBy: BY }, page: PAGE }).text;
    expect(text).toContain(`Für dein Gespräch am ${WANN} bittet Sam um eine Rückerstattung.`);
    expect(text).toContain("\n\nAnswer by Wednesday, December 2 at 8:02 PM GMT+1.\n\n");
    // The reason is a whole line of its own: one that waits is English, beside a first line that is translated.
    const noReasonLine: RefundEmailSaid = { ...GERMAN, email: translated(REFUND_EMAIL, { requestLead: [REFUND_EMAIL.requestLead, "Für dein Gespräch am {when} bittet {customer} um eine Rückerstattung."] }) };
    expect(requestEmail(noReasonLine, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "connection", note: "", paid: "card", money: "taken", page: PAGE }).text).toContain(`bittet Sam um eine Rückerstattung.\n\nReason: Connection issue.\n\n`);
    // A translation made from an older English sentence is not used.
    const stale: RefundEmailSaid = { ...GERMAN, email: translated(REFUND_EMAIL, { answerHere: ["Answer on this page:", "Hier antworten:"] }) };
    expect(requestEmail(stale, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "other", note: "", paid: "card", money: "taken", page: PAGE }).text).toContain("\n\nAnswer here:\n");
  });

  it("the reminder to a German host", () => {
    expect(reminderEmail(GERMAN, { host: BERLIN, customerName: "Sam Park", startsAt: STARTS, paid: "card", answerBy: BY, page: PAGE })).toEqual({
      subject: "Eine Rückerstattungsanfrage wartet auf deine Antwort",
      text: `Du hast noch nicht geantwortet: Sam Park bittet für dein Gespräch am ${WANN} um eine Rückerstattung.\n\nBis ${BIS} antworten.\n\nHier antworten:\n${PAGE}\n`,
    });
    expect(reminderEmail(GERMAN, { host: BERLIN, customerName: "Sam Park", startsAt: STARTS, paid: "membership", answerBy: BY, page: PAGE }).text).toContain(`\n\nBis ${BIS} kannst du noch voll oder teilweise erstatten.\n\n`);
  });

  it("the answer to a German customer: one charge, and several with each label in the language of its own line", () => {
    const answer = (over: Partial<Parameters<typeof answerEmail>[1]> = {}) => answerEmail(GERMAN, { customer: BERLIN, who: "Maya L.", startsAt: STARTS, lines: [line(CALL_ITSELF, "less", 700)], paid: "membership", message: " Tut mir leid. ", page: PAGE, ...over });
    expect(answer()).toEqual({
      subject: "Antwort auf deine Rückerstattungsanfrage von Maya L.",
      text: `Zum Gespräch am ${WANN} hat Maya L. auf deine Rückerstattungsanfrage geantwortet.\n\nAntwort: Höchstens $7.00 werden abgebucht (Teilrückerstattung).\n\nDieses Gespräch wurde aus deiner Mitgliedschaft bezahlt.\n\nNachricht von Maya L.:\n„Tut mir leid.“\n\nDer genaue Betrag steht auf der Seite des Gesprächs:\n${PAGE}\n`,
    });
    expect(answer({ lines: [line(CALL_ITSELF, "nothing")], paid: "frozen", message: null }).text).toContain(`\n\nAntwort: volle Rückerstattung.\n\nFällt der Streit bei deiner Bank für ${APP_NAME} aus, wird die Antwort ausgeführt.\n\n`);
    expect(answer({ lines: [line(CALL_ITSELF, "full")] }).text).toContain("\n\nAntwort: keine Rückerstattung.\n\n");
    // Several charges. "{label}: full refund." and "… no more than {amount} is charged." are translated, with the label moved to the end;
    // "{label}: no refund." waits, so the whole line is English, its label too: never "Das Gespräch selbst: no refund."
    const several = [line(CALL_ITSELF, "nothing"), line(ADDED, "less", 700), line(CALL_ITSELF, "full"), line(answerLabel(charge("p2", "e1", 10), "p2", 2), "nothing"), line(answerLabel(charge("p1", null, 5), "p2", 1), "nothing")];
    expect(answer({ lines: several, paid: "card", message: null }).text).toBe(
      `Zum Gespräch am ${WANN} hat Maya L. auf deine Rückerstattungsanfrage geantwortet.\n\n- Volle Rückerstattung: Das Gespräch selbst.\n- Höchstens $7.00 werden abgebucht: Die im Gespräch hinzugefügte Zeit (2).\n- The call itself: no refund.\n- Volle Rückerstattung: Die 10 Minuten Mitgliedszeit.\n- Volle Rückerstattung: The 5 minutes paid by card.\n\nDer genaue Betrag steht auf der Seite des Gesprächs:\n${PAGE}\n`,
    );
  });

  it("the app's own answer, to a German customer and to a German host: the notice sentence by sentence in their words, English where one waits", () => {
    const shared = { startsAt: STARTS, saved: SAVED, membership: false, writeTo: "help@example.test", page: PAGE, customerName: "Sam Park" };
    const customer = autoCustomerEmail(GERMAN, { ...shared, customer: BERLIN, hostName: "Maya L." });
    expect(customer.subject).toBe("Deine Anfrage ist beantwortet: Dieses Gespräch wird nicht berechnet");
    expect(customer.text.split("\n\n").slice(0, 3)).toEqual([`Zu deinem Gespräch am ${WANN} mit Maya L..`, `Die App von ${APP_NAME} hat selbst entschieden: Dieses Gespräch wird dir nicht berechnet.`, "Reason: Maya L.'s connection was bad for a large part of the call."]);
    expect(customer.text.endsWith(`\n\nDie Seite des Gesprächs:\n${PAGE}\n`)).toBe(true);
    const host = autoHostEmail(GERMAN, { ...shared, host: BERLIN, hostName: "Maya Lopez", testPage: "https://app.example.test/connection-test" });
    expect(host.subject).toBe(`Dein Gespräch mit Sam Park wird nicht berechnet: Die App von ${APP_NAME} hat entschieden`);
    expect(host.text.split("\n\n").slice(0, 3)).toEqual([`Zu deinem Gespräch am ${WANN} mit Sam Park.`, `Sam Park asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from "Call connection", that this call is not charged.`, "Grund: Deine Verbindung war lange schlecht."]);
    expect(host.text.endsWith(`\n\nDie Seite des Gesprächs:\n${PAGE}\n\nVerbindung testen:\nhttps://app.example.test/connection-test\n`)).toBe(true);
  });

  it("closed, refunded, and member time given back, to a German customer", () => {
    expect(closedEmail(GERMAN, { customer: BERLIN, how: "declined", who: "Maya L.", startsAt: STARTS, message: "Nein.", page: PAGE })).toEqual({
      subject: "Antwort auf deine Rückerstattungsanfrage von Maya L.",
      text: `Keine Rückerstattung: Das ist die Antwort von Maya L. zum Gespräch am ${WANN}.\n\nNachricht von Maya L.:\n„Nein.“\n\nDie Seite des Gesprächs:\n${PAGE}\n`,
    });
    expect(closedEmail(GERMAN, { customer: BERLIN, how: "closed", who: APP_NAME, startsAt: STARTS, message: null, page: PAGE })).toEqual({
      subject: "Deine Rückerstattungsanfrage wurde geschlossen",
      text: `Deine Anfrage zum Gespräch am ${WANN} wurde von ${APP_NAME} geschlossen. Über diese Anfrage gibt es keine Rückerstattung.\n\nDie Seite des Gesprächs:\n${PAGE}\n`,
    });
    expect(refundEmail(GERMAN, { customer: BERLIN, who: "Maya L.", amountCents: 1550, startsAt: STARTS, message: null, page: PAGE })).toEqual({
      subject: "$15.50 sind als Rückerstattung zu dir unterwegs",
      text: `Für dein Gespräch am ${WANN} hat Maya L. $15.50 erstattet. Deine Bank zeigt es meist in 5 bis 10 Tagen.\n\nDie Seite des Gesprächs:\n${PAGE}\n`,
    });
    const back = (to: "free" | "card", afterCollection: boolean) => timeBackEmail(GERMAN, { customer: BERLIN, who: "Maya L.", amountCents: 1550, startsAt: STARTS, to, afterCollection, message: null, page: PAGE });
    expect(back("free", false)).toEqual({ subject: "Mitgliedszeit im Wert von $15.50 ist zurück", text: `Dein Gespräch am ${WANN}: Maya L. hat $15.50 Mitgliedszeit zurückgegeben.\n\nDie Seite des Gesprächs:\n${PAGE}\n` });
    expect(back("card", true)).toEqual({ subject: "Auf deine Karte kommen $15.50 deiner Mitgliedschaft zurück", text: `Dein Gespräch am ${WANN}: Maya L. hat $15.50 zurückgegeben, auf deine Karte.\n\nDie Seite des Gesprächs:\n${PAGE}\n` });
    expect(back("card", false).text).toBe(`Dein Gespräch am ${WANN}: Maya L. hat $15.50 zurückgegeben. Der Monat ist vorbei, also auf deine Karte.\n\nDie Seite des Gesprächs:\n${PAGE}\n`);
  });

  it("a test server that marks what waits shows every line of an email between the marks, and what is inside stays English", () => {
    const marked: RefundEmailSaid = {
      language: "de",
      email: translated(REFUND_EMAIL, {}, true),
      terms: translated(REFUND_EMAIL_TERMS, {}, true),
      refund: { ...ENGLISH_REFUND, language: "de", refund: translated(REFUND_WORDS, {}, true), terms: translated(REFUND_TERMS, {}, true) },
      memberTime: { ...ENGLISH_MEMBER_TIME, language: "de", words: translated(MEMBER_TIME_WORDS, {}, true) },
    };
    const written = requestEmail(marked, { host: BERLIN, customerName: "Sam", startsAt: STARTS, reason: "connection", note: "Froze.", paid: "card", money: { answerBy: BY }, page: PAGE });
    expect(written.subject).toBe(shownWaiting("Sam asked for a refund"));
    expect(written.text).toBe(
      `‹Sam asked for a refund for your call on Tuesday, December 1 at 8:15 AM GMT+1.›\n\n‹Reason: Connection issue.›\n\n‹What they wrote:›\n‹"Froze."›\n\n‹Answer by Wednesday, December 2 at 8:02 PM GMT+1.›\n\n‹You can collect this call's money once you have answered.›\n\n‹Answer here:›\n${PAGE}\n`,
    );
    const answered = answerEmail(marked, { customer: BERLIN, who: "Maya", startsAt: STARTS, lines: [line(CALL_ITSELF, "nothing"), line(ADDED, "full")], paid: "card", message: null, page: PAGE }).text;
    expect(answered).toContain("\n\n- ‹The call itself: full refund.›\n- ‹The time added during the call (2): no refund.›\n\n");
  });
});
