import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The emails about a refund as they are written into the outbox: each in the language of the person who RECEIVES
 * it, whoever pressed (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5e). The database step is
 * stood in for; the words themselves are tested in ./email-words.test.ts.
 */

// Nothing may be read through the database itself: every read goes through the step that is handed in.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
// The notices on a phone are another file's: only that one is asked for, and to whom, is looked at here.
const notices: Array<Record<string, unknown>> = [];
vi.mock("@/lib/notifications/phone-notices", () => ({ queueNotice: async (_tx: unknown, notice: Record<string, unknown>) => void notices.push(notice) }));
vi.mock("./requests", () => ({ isAnswered: async () => true }));
// A German receiver's words, made up (no language has a translation of them yet): what `refundEmailSaid("de")` will read once there is one.
vi.mock("./email-said", async () => {
  const { REFUND_EMAIL, REFUND_EMAIL_TERMS } = await vi.importActual<typeof import("./email-sentences")>("./email-sentences");
  const { ENGLISH_REFUND_EMAIL } = await vi.importActual<typeof import("./email-words")>("./email-words");
  const { REFUND_TERMS, REFUND_WORDS } = await vi.importActual<typeof import("@/lib/home/refund-words")>("@/lib/home/refund-words");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = {
    ...ENGLISH_REFUND_EMAIL,
    language: "de",
    email: translated(REFUND_EMAIL, {
      requestLead: [REFUND_EMAIL.requestLead, "Für dein Gespräch am {when} bittet {customer} um eine Rückerstattung."],
      reminderSubject: [REFUND_EMAIL.reminderSubject, "Eine Rückerstattungsanfrage wartet auf deine Antwort"],
      reminderLead: [REFUND_EMAIL.reminderLead, "Du hast noch nicht geantwortet: {customer} bittet für dein Gespräch am {when} um eine Rückerstattung."],
      answeredSubject: [REFUND_EMAIL.answeredSubject, "Antwort auf deine Rückerstattungsanfrage von {who}"],
      answeredLead: [REFUND_EMAIL.answeredLead, "Zum Gespräch am {when} hat {who} auf deine Rückerstattungsanfrage geantwortet."],
      autoAbout: [REFUND_EMAIL.autoAbout, "Zu deinem Gespräch am {when} mit {name}."],
      closedSubject: [REFUND_EMAIL.closedSubject, "Deine Rückerstattungsanfrage wurde geschlossen"],
      callsPage: [REFUND_EMAIL.callsPage, "Die Seite des Gesprächs:"],
    }),
    terms: translated(REFUND_EMAIL_TERMS, {
      answerBy: [REFUND_EMAIL_TERMS.answerBy, "Bis {when} antworten."],
      answerFull: [REFUND_EMAIL_TERMS.answerFull, "Antwort: volle Rückerstattung."],
      autoCustomerSubject: [REFUND_EMAIL_TERMS.autoCustomerSubject, "Deine Anfrage ist beantwortet: Dieses Gespräch wird nicht berechnet"],
      autoHostSubject: [REFUND_EMAIL_TERMS.autoHostSubject, "Dein Gespräch mit {customer} wird nicht berechnet: Die App von {app} hat entschieden"],
      closed: [REFUND_EMAIL_TERMS.closed, "Deine Anfrage zum Gespräch am {when} wurde von {app} geschlossen."],
      refundSubject: [REFUND_EMAIL_TERMS.refundSubject, "{amount} sind als Rückerstattung zu dir unterwegs"],
      refunded: [REFUND_EMAIL_TERMS.refunded, "Für dein Gespräch am {when} hat {who} {amount} erstattet."],
      timeBackSubject: [REFUND_EMAIL_TERMS.timeBackSubject, "Mitgliedszeit im Wert von {amount} ist zurück"],
      timeBack: [REFUND_EMAIL_TERMS.timeBack, "Dein Gespräch am {when}: {who} hat {amount} Mitgliedszeit zurückgegeben."],
    }),
    refund: {
      ...ENGLISH_REFUND_EMAIL.refund,
      language: "de",
      refund: translated(REFUND_WORDS, { rowLead: [REFUND_WORDS.rowLead, "Rückerstattungsanfrage von {name}"] }),
      terms: translated(REFUND_TERMS, { "auto.reasonHost": [REFUND_TERMS.auto.reasonHost, "Grund: Deine Verbindung war lange schlecht."] }),
    },
  };
  return { refundEmailSaid: (language: string) => (language === "de" ? german : ENGLISH_REFUND_EMAIL) };
});

import { schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";
import type { AutoAnswer } from "@/lib/quality-member/words";
import { receiverLanguages } from "@/lib/receiver-language";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { answerLabel } from "./email-words";
import { queueAnswerEmail, queueAutoAnswer, queueClosedEmail, queueRefundEmail, queueRequestEmail, queueRequestReminder, queueTimeBackEmail } from "./emails";

type Kept = { name: string; timeZone: string | null; language: string | null };
/** What the stand-in for the database holds: the two people, how the call was paid, and the founder's list of open languages. */
let world: { host: Kept | null; customer: Kept | null; displayName: string | null; paid: Array<{ kind: string; dispute: string | null }>; openLanguages: string; /** The money of the payment a refund is of (plans/182); a row read without one is US dollars. */ currency?: string };
const outbox: Array<Record<string, unknown>> = [];
let switchReads = 0;

const CALL = { id: "c1", hostId: "h1", customerId: "u1", startsAt: new Date("2026-12-01T07:15:00Z") };
const BY = new Date("2026-12-02T19:02:00Z");
const PAGE = "https://app.example.test/calls/c1/results";

/** One database step. Each read is answered by the table it asks; anything the refund emails never read before is an error. */
const stepRows = {
  select: () => ({
    from: (table: unknown) => {
      let joined: "left" | "inner" | null = null;
      const answer = (): unknown[] => {
        if (table === schema.user) return [world.host && { id: "h1", email: "Maya@Example.test", ...world.host }, world.customer && { id: "u1", email: "sam@example.test", ...world.customer }].filter(Boolean);
        if (table === schema.hostProfiles) return world.displayName === null ? [] : [{ displayName: world.displayName }];
        if (table === schema.payments) return joined === "inner" ? [world.currency ? { ...CALL, currency: world.currency } : CALL] : world.paid;
        if (table === schema.refundRequests) return [{ id: "r1" }];
        if (table === schema.siteSwitches) return switchReads++, [{ id: 1, openLanguages: world.openLanguages }];
        throw new Error("a table the refund emails do not read");
      };
      const chain = {
        leftJoin: () => ((joined = "left"), chain),
        innerJoin: () => ((joined = "inner"), chain),
        where: () => chain,
        then: (resolve: (rows: unknown[]) => unknown, reject: (error: unknown) => unknown) => Promise.resolve().then(answer).then(resolve, reject),
      };
      return chain;
    },
  }),
  insert: (table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      if (table !== schema.emailOutbox) throw new Error("only emails are written here");
      outbox.push(values);
      return { onConflictDoNothing: () => ({ returning: async () => [{ id: "made" }] }) };
    },
  }),
} as never;
// A step is new for each test, as a real one is new for each request: the look-up of languages is kept for a step.
let tx = { ...(stepRows as object) } as never;
beforeEach(() => {
  tx = { ...(stepRows as object) } as never;
});

const english = (name: string): Kept => ({ name, timeZone: "America/New_York", language: null });
const german = (name: string): Kept => ({ name, timeZone: "Europe/Berlin", language: "de" });
const WHEN = "Tuesday, December 1 at 2:15 AM EST";
const WANN = "Dienstag, 1. Dezember um 08:15 MEZ";

const SAVED: AutoAnswer = {
  record: { togetherSeconds: 300, knownSeconds: 295, badSeconds: 120, periods: [{ from: 120, until: 240 }], hostGrades: ["poor"], customerGrades: ["good"] },
  bookedSeconds: 1800,
  endedNow: null,
};

beforeEach(() => {
  world = { host: english("Maya Lopez"), customer: english("Sam Park"), displayName: "Maya L.", paid: [{ kind: "call", dispute: null }], openLanguages: "de" };
  outbox.length = 0;
  notices.length = 0;
  switchReads = 0;
  process.env.BETTER_AUTH_URL = "https://app.example.test/";
});

describe("the request: written for the host, in HER language, while the customer is the one who pressed", () => {
  it("a German host, an English customer: her email is German, with the moment in German and in her time zone", async () => {
    world.host = german("Maya Lopez");
    await queueRequestEmail(tx, CALL, { id: "r1", reason: "other", note: "" }, { answerBy: BY });
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: "maya@example.test", dedupeKey: "refund-request:r1:host", subject: "Rückerstattungsanfrage von Sam Park", facts: null });
    // What is not translated in the made-up words stays English, sentence by sentence.
    expect(outbox[0].body).toBe(`Für dein Gespräch am ${WANN} bittet Sam Park um eine Rückerstattung.\n\nReason: Something else.\n\nBis Mittwoch, 2. Dezember um 20:02 MEZ antworten.\n\nYou can collect this call's money once you have answered.\n\nAnswer here:\n${PAGE}\n`);
    expect(notices).toEqual([{ to: "h1", kind: "refund_asked", key: "refund-request:r1:host", aboutId: "r1" }]);
    // The founder's list was read once, through the step that writes the email.
    expect(switchReads).toBe(1);
  });

  it("an English host, a German customer: her email is English to the letter, and the founder's list is not read at all", async () => {
    world.customer = german("Sam Park");
    await queueRequestEmail(tx, CALL, { id: "r1", reason: "connection", note: " Froze. " }, { answerBy: BY });
    expect(outbox[0].subject).toBe("Sam Park asked for a refund");
    expect(outbox[0].body).toBe(
      `Sam Park asked for a refund for your call on ${WHEN}.\n\nReason: Connection issue.\n\nWhat they wrote:\n"Froze."\n\nAnswer by Wednesday, December 2 at 2:02 PM EST.\n\nYou can collect this call's money once you have answered.\n\nAnswer here:\n${PAGE}\n`,
    );
    expect(switchReads).toBe(0);
  });

  it("a host whose language the founder has not opened is written to in English, in her own time zone", async () => {
    world.host = german("Maya Lopez");
    world.openLanguages = "";
    await queueRequestEmail(tx, CALL, { id: "r1", reason: "other", note: "" }, "taken");
    expect(outbox[0].subject).toBe("Sam Park asked for a refund");
    expect(outbox[0].body).toBe(
      `Sam Park asked for a refund for your call on Tuesday, December 1 at 8:15 AM GMT+1.\n\nReason: Something else.\n\nThe money for this call has already been taken. You can give a refund, or say no.\n\nYou can collect this call's money once you have answered.\n\nAnswer here:\n${PAGE}\n`,
    );
  });
});

describe("the reminder the always-on helper writes: nobody pressed, the host's language decides", () => {
  it("a German host, with the round's one look-up of languages handed in", async () => {
    world.host = german("Maya Lopez");
    const languages = receiverLanguages(tx);
    await queueRequestReminder(tx, CALL, { id: "r1" }, BY, languages);
    await queueRequestReminder(tx, CALL, { id: "r2" }, BY, languages);
    expect(outbox.map((one) => [one.to, one.dedupeKey, one.subject, one.expiresAt])).toEqual([
      ["maya@example.test", "refund-request:r1:reminder", "Eine Rückerstattungsanfrage wartet auf deine Antwort", BY],
      ["maya@example.test", "refund-request:r2:reminder", "Eine Rückerstattungsanfrage wartet auf deine Antwort", BY],
    ]);
    expect(outbox[0].body).toBe(`Du hast noch nicht geantwortet: Sam Park bittet für dein Gespräch am ${WANN} um eine Rückerstattung.\n\nBis Mittwoch, 2. Dezember um 20:02 MEZ antworten.\n\nAnswer here:\n${PAGE}\n`);
    // One read of the founder's list for the whole round.
    expect(switchReads).toBe(1);
  });

  it("an English host: to the letter what it was; and none for a month that is disputed at the bank", async () => {
    await queueRequestReminder(tx, CALL, { id: "r1" }, BY);
    expect(outbox[0]).toMatchObject({ subject: "A refund request is waiting for your answer", body: `Sam Park asked for a refund for your call on ${WHEN}, and you have not answered yet.\n\nAnswer by Wednesday, December 2 at 2:02 PM EST.\n\nAnswer here:\n${PAGE}\n` });
    outbox.length = 0;
    world.paid = [{ kind: "member_call", dispute: "open" }];
    await queueRequestReminder(tx, CALL, { id: "r1" }, BY);
    expect(outbox).toEqual([]);
  });
});

describe("the answer: written for the customer, in HIS language, while the host is the one who pressed", () => {
  const lines = [{ label: answerLabel({ id: "p1", extensionId: null, coversFrom: CALL.startsAt, coversUntil: new Date(CALL.startsAt.getTime() + 30 * 60_000) }, null, 1), choice: "nothing" as const, maxCents: null }];

  it("a German customer, an English host: his email is German", async () => {
    world.customer = german("Sam Park");
    await queueAnswerEmail(tx, CALL, { id: "r1" }, { by: "host", lines, message: null });
    expect(outbox[0]).toMatchObject({ to: "sam@example.test", dedupeKey: "refund-request:r1:answer", subject: "Antwort auf deine Rückerstattungsanfrage von Maya L." });
    expect(outbox[0].body).toBe(`Zum Gespräch am ${WANN} hat Maya L. auf deine Rückerstattungsanfrage geantwortet.\n\nAntwort: volle Rückerstattung.\n\nThe exact amount is on the call's page:\n${PAGE}\n`);
    expect(notices).toEqual([{ to: "u1", kind: "refund_answered", key: "refund-answered:r1", aboutId: "r1" }]);
  });

  it("an English customer, a German host: his email is English to the letter", async () => {
    world.host = german("Maya Lopez");
    await queueAnswerEmail(tx, CALL, { id: "r1" }, { by: "admin", lines, message: " Sorry. " });
    expect(outbox[0].subject).toBe(`${APP_NAME} answered your refund request`);
    expect(outbox[0].body).toBe(`${APP_NAME} answered your refund request for the call on ${WHEN}.\n\nAnswer: full refund.\n\nMessage from ${APP_NAME}:\n"Sorry."\n\nThe exact amount is on the call's page:\n${PAGE}\n`);
    expect(switchReads).toBe(0);
  });
});

describe("the app's own answer: two emails in one step, each in its receiver's language", () => {
  it("a German customer and an English host", async () => {
    world.customer = german("Sam Park");
    await queueAutoAnswer(tx, CALL, { id: "r1" }, SAVED);
    const [toCustomer, toHost] = outbox;
    expect(toCustomer).toMatchObject({ to: "sam@example.test", dedupeKey: "refund-request:r1:answer", subject: "Deine Anfrage ist beantwortet: Dieses Gespräch wird nicht berechnet" });
    expect(String(toCustomer.body).split("\n\n")[0]).toBe(`Zu deinem Gespräch am ${WANN} mit Maya L..`);
    expect(String(toCustomer.body).endsWith(`\n\nDie Seite des Gesprächs:\n${PAGE}\n`)).toBe(true);
    expect(toHost).toMatchObject({ to: "maya@example.test", dedupeKey: "refund-request:r1:host", subject: `${APP_NAME}'s app decided a refund request: your call with Sam Park is not charged` });
    expect(toHost.body).toBe(
      [
        `About your call with Sam Park on ${WHEN}.`,
        `Sam Park asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from "Call connection", that this call is not charged.`,
        "Reason: your connection was bad for a large part of the call.",
        "The record: you were in the call together for 5 minutes. For 2 minutes of that, from minute 2 to minute 4, your connection was poor while Sam Park's was good.",
        "These grades were given by the video service itself during the call. They did not come from either person's phone or browser.",
        `If you think this is wrong, write to ${SUPPORT_EMAIL} within 14 days and tell us why. A person at ${APP_NAME} will look at the record and answer you.`,
        'You can test your connection before your next call on the page "Test my connection".',
        `The call's page:\n${PAGE}`,
        "Test your connection:\nhttps://app.example.test/connection-test\n",
      ].join("\n\n"),
    );
    expect(notices).toEqual([
      { to: "u1", kind: "refund_answered", key: "refund-answered:r1", aboutId: "r1" },
      { to: "h1", kind: "refund_decided", key: "refund-decided:r1:host", aboutId: "r1" },
    ]);
    expect(switchReads).toBe(1);
  });

  it("an English customer and a German host: the notice inside her email is in her words too", async () => {
    world.host = german("Maya Lopez");
    await queueAutoAnswer(tx, CALL, { id: "r1" }, SAVED);
    const [toCustomer, toHost] = outbox;
    expect(toCustomer.subject).toBe("Your refund request was answered: this call is not charged");
    expect(String(toCustomer.body).split("\n\n").slice(0, 3)).toEqual([
      `About your call with Maya L. on ${WHEN}.`,
      `You will not be charged for this call. ${APP_NAME}'s app decided this by itself, from "Call connection".`,
      "Reason: Maya L.'s connection was bad for a large part of the call.",
    ]);
    expect(toHost.subject).toBe(`Dein Gespräch mit Sam Park wird nicht berechnet: Die App von ${APP_NAME} hat entschieden`);
    expect(String(toHost.body).split("\n\n").slice(0, 3)).toEqual([`Zu deinem Gespräch am ${WANN} mit Sam Park.`, `Sam Park asked for a refund because of the connection, and ${APP_NAME}'s app has decided by itself, from "Call connection", that this call is not charged.`, "Grund: Deine Verbindung war lange schlecht."]);
  });
});

describe("closed, refunded, time given back: written for the customer", () => {
  it("a German customer", async () => {
    world.customer = german("Sam Park");
    await queueClosedEmail(tx, CALL, { id: "r1" }, { how: "closed", by: "admin", message: null });
    await queueRefundEmail(tx, { id: "f1", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: null });
    await queueTimeBackEmail(tx, { id: "f2", paymentId: "p1", amountCents: 1550, decidedAs: "admin", reason: null }, "free");
    expect(outbox.map((one) => [one.dedupeKey, one.subject, one.body])).toEqual([
      ["refund-request:r1:closed", "Deine Rückerstattungsanfrage wurde geschlossen", `Deine Anfrage zum Gespräch am ${WANN} wurde von ${APP_NAME} geschlossen.\n\nDie Seite des Gesprächs:\n${PAGE}\n`],
      ["refund:f1", "$15.50 sind als Rückerstattung zu dir unterwegs", `Für dein Gespräch am ${WANN} hat Maya L. $15.50 erstattet.\n\nDie Seite des Gesprächs:\n${PAGE}\n`],
      ["refund:f2", "Mitgliedszeit im Wert von $15.50 ist zurück", `Dein Gespräch am ${WANN}: ${APP_NAME} hat $15.50 Mitgliedszeit zurückgegeben.\n\nDie Seite des Gesprächs:\n${PAGE}\n`],
    ]);
    expect(outbox.every((one) => one.to === "sam@example.test")).toBe(true);
  });

  it("an English customer, while the host who gave back is German: English to the letter", async () => {
    world.host = german("Maya Lopez");
    world.displayName = null;
    await queueClosedEmail(tx, CALL, { id: "r1" }, { how: "declined", by: "host", message: "No." });
    await queueRefundEmail(tx, { id: "f1", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: " As agreed. " });
    await queueTimeBackEmail(tx, { id: "f2", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: null, afterCollection: true }, "card");
    expect(outbox.map((one) => [one.subject, one.body])).toEqual([
      ["Maya Lopez answered your refund request", `Maya Lopez answered your refund request for the call on ${WHEN}: no refund is given.\n\nMessage from Maya Lopez:\n"No."\n\nThe call's page:\n${PAGE}\n`],
      ["A refund of $15.50 is on its way to you", `Maya Lopez refunded $15.50 for your call on ${WHEN}. Your bank usually shows it within 5 to 10 days.\n\nMessage from Maya Lopez:\n"As agreed."\n\nThe call's page:\n${PAGE}\n`],
      [
        "$15.50 of your membership will be paid back to your card",
        `Maya Lopez gave back $15.50 of the membership time your call on ${WHEN} used. The money for it is paid back to your card (it does not go back into your membership). Once it is sent, your bank usually shows it within 5 to 10 days.\n\nThe call's page:\n${PAGE}\n`,
      ],
    ]);
    expect(switchReads).toBe(0);
  });

  it("a payment in Australian dollars: the amount is written in the payment's money (plans/182, part 10), in English and in German", async () => {
    world.currency = "aud";
    await queueRefundEmail(tx, { id: "f1", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: null });
    await queueTimeBackEmail(tx, { id: "f2", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: null }, "free");
    world.customer = german("Sam Park");
    await queueRefundEmail(tx, { id: "f3", paymentId: "p1", amountCents: 1550, decidedAs: "host", reason: null });
    expect(outbox.map((one) => [one.dedupeKey, one.subject, String(one.body).split("\n\n")[0]])).toEqual([
      ["refund:f1", "A refund of A$15.50 is on its way to you", `Maya L. refunded A$15.50 for your call on ${WHEN}. Your bank usually shows it within 5 to 10 days.`],
      ["refund:f2", "A$15.50 of membership time is back in your membership", `Maya L. gave back A$15.50 of the membership time your call on ${WHEN} used. It is back in your membership and can be booked again until your month ends.`],
      ["refund:f3", "A$15.50 sind als Rückerstattung zu dir unterwegs", `Für dein Gespräch am ${WANN} hat Maya L. A$15.50 erstattet.`],
    ]);
  });
});

describe("when one of the two people is gone", () => {
  it("nothing is written, and nobody's language is asked", async () => {
    world.customer = null;
    await queueRequestEmail(tx, CALL, { id: "r1", reason: "other", note: "" }, "taken");
    await queueRequestReminder(tx, CALL, { id: "r1" }, BY);
    await queueAnswerEmail(tx, CALL, { id: "r1" }, { by: "host", lines: [], message: null });
    await queueAutoAnswer(tx, CALL, { id: "r1" }, SAVED);
    await queueClosedEmail(tx, CALL, { id: "r1" }, { how: "closed", by: "admin", message: null });
    await queueRefundEmail(tx, { id: "f1", paymentId: "p1", amountCents: 100, decidedAs: "host", reason: null });
    await queueTimeBackEmail(tx, { id: "f2", paymentId: "p1", amountCents: 100, decidedAs: "host", reason: null }, "free");
    expect(outbox).toEqual([]);
    expect(notices).toEqual([]);
    expect(switchReads).toBe(0);
  });
});
