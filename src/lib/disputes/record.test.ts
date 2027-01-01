import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Who is told what about a bank dispute, and in whose language (plans/171, part 5, piece 5f): `tellAll`, with the
 * database step stood in for. Each write is kept in `written` with its table's name; the people's rows are `rows`.
 */
const written: Array<{ table: string; values: Record<string, unknown> }> = [];
const rows: { people: Array<Record<string, unknown>>; profile: Array<Record<string, unknown>>; founders: Array<Record<string, unknown>> } = { people: [], profile: [], founders: [] };

vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
// The founder's list of open languages, with the reader it was asked through.
const switches = vi.fn();
vi.mock("@/lib/safety/switches", () => ({ switches: (reader: unknown) => switches(reader) }));
// Her phones are another piece's: only that the event is handed on, as before.
const wrote = vi.fn();
vi.mock("@/lib/notifications/phone-notices", () => ({ mayWriteAbout: async () => true, queueConnectWrote: async (_tx: unknown, event: unknown) => wrote(event) }));
// A German receiver's words, made up (no language has a translation of them yet): what `disputeEmailsIn("de")` reads once there is one.
vi.mock("./email-said", async () => {
  const { DISPUTE_EMAIL_ENGLISH, disputeEmails } = await vi.importActual<typeof import("./email-lines")>("./email-lines");
  const { DISPUTE_EMAIL, DISPUTE_EMAIL_TERMS } = await vi.importActual<typeof import("./email-words")>("./email-words");
  const { DISPUTE_WORDS } = await vi.importActual<typeof import("./page-words")>("./page-words");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = {
    ...DISPUTE_EMAIL_ENGLISH,
    language: "de" as const,
    words: translated(DISPUTE_EMAIL, {
      "host.disputeSubject": [DISPUTE_EMAIL.host.disputeSubject, "Die Bank von {customer} bestreitet eine Zahlung"],
      "host.disputeOpening": [DISPUTE_EMAIL.host.disputeOpening, "Um <what></what> ({amount}) hat die Bank von {customer} einen Streit eröffnet."],
      "host.choiceSubject": [DISPUTE_EMAIL.host.choiceSubject, "Zum Streit von {customer}: du kannst jetzt wählen, was {app} tut"],
      "customer.disputeSubject": [DISPUTE_EMAIL.customer.disputeSubject, "Auf {app}: deine Bank hat einen Streit um eine Zahlung eröffnet"],
      "customer.lostSubject": [DISPUTE_EMAIL.customer.lostSubject, "Ein Bankstreit ist zu Ende: deine Bank entschied für dich"],
    }),
    terms: translated(DISPUTE_EMAIL_TERMS, { "host.choose": [DISPUTE_EMAIL_TERMS.host.choose, "Bis {when} wählst du auf der Seite des Streits, was {app} tut. Sonst kämpft {app}."] }),
    hostWhat: { ...DISPUTE_EMAIL_ENGLISH.hostWhat, said: translated(DISPUTE_WORDS, { "what.call": [DISPUTE_WORDS.what.call, "die Zahlung vom <when></when> für dein Gespräch mit {customer}"] }).what },
  };
  return { disputeEmailsIn: (language: string) => disputeEmails(language === "de" ? german : { ...DISPUTE_EMAIL_ENGLISH, language: language as "en" }) };
});

import { schema } from "@/db";
import type { Dispute } from "@/db/schema";
import { whenFor } from "@/lib/booking/emails";
import { APP_NAME } from "@/lib/home/app-name";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { DISPUTE_EMAIL_ENGLISH, disputeEmails } from "./email-lines";
import { tellAll } from "./record";
import { whenSaid } from "./when-said";

const UNTIL = new Date("2026-11-22T01:00:00.000Z");
const CALL = new Date("2026-11-16T20:00:00.000Z");

/** The step: a read answers with the rows of the table it asks; a write is kept. */
const stepRows = {
  select: () => ({
    from: (table: unknown) => {
      const found = table === schema.user ? rows.people : table === schema.hostProfiles ? rows.profile : table === schema.admins ? rows.founders : [];
      // (The founders are read with a join, then narrowed to the masters: plans/178, part 3.)
      return { where: async () => found, innerJoin: () => ({ where: async () => found }) };
    },
  }),
  insert: (table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      written.push({ table: table === schema.messages ? "messages" : table === schema.emailOutbox ? "email" : "?", values });
      return { onConflictDoNothing: () => ({ returning: async () => [{ id: "made" }] }) };
    },
  }),
} as never;
// A step is new for each test, as a real one is new for each request: the look-up of languages is kept for a step.
let tx = { ...(stepRows as object) } as never;
beforeEach(() => {
  tx = { ...(stepRows as object) } as never;
});

const person = (id: string, name: string, timeZone: string, language: string | null) => ({ id, name, email: `${id}@example.test`, timeZone, language });
const about = {
  intentId: "pi_1",
  hostId: "host",
  customerId: "customer",
  customerPath: "/calls/c1/results",
  currency: "usd",
  what: () => "the payment for the call of Ana (host) and Ben (customer) on Monday",
  thing: { kind: "call" as const, startsAt: CALL, added: false },
} as Parameters<typeof tellAll>[1];
/** A chargeback over $13.33 that waits for its host's choice. */
const dispute = (over: Record<string, unknown> = {}) =>
  ({ id: "du_1", stage: "chargeback", status: "needs_response", noAnswer: false, compliance: false, amountCents: 1333, currency: "usd", askUntil: UNTIL, dueBy: null, reason: "fraudulent", paymentId: "p1", monthId: null, choice: null, outcome: null, answer: "none", payingAllowedAt: null, ...over }) as unknown as Dispute;

const messageTo = (userId: string) => written.find((one) => one.table === "messages" && one.values.userId === userId)?.values;
const emailTo = (to: string) => written.find((one) => one.table === "email" && one.values.to === to)?.values;
const english = disputeEmails(DISPUTE_EMAIL_ENGLISH);

beforeEach(() => {
  written.length = 0;
  rows.people = [person("host", "Ana Host", "Europe/Berlin", "de"), person("customer", "Ben", "America/New_York", null)];
  rows.profile = [{ displayName: "Ana" }];
  rows.founders = [person("founder", "The Founder", "America/Los_Angeles", "de")];
  switches.mockReset().mockResolvedValue({ openLanguages: ["de"] });
  wrote.mockReset();
  process.env.BETTER_AUTH_URL = "https://app.example.test/";
});

describe("a bank dispute began: a German host, an English customer, and the founder", () => {
  it("the host's message and email are written in German, for Berlin's time, with the email's own lines in her language", async () => {
    await tellAll(tx, about, dispute(), { began: true });
    const message = messageTo("host");
    expect(message?.subject).toBe("Die Bank von Ben bestreitet eine Zahlung");
    const paragraphs = String(message?.body).split("\n\n");
    expect(paragraphs[0]).toBe(`Um die Zahlung vom ${whenSaid({ timeZone: "Europe/Berlin" }, CALL, "de")} für dein Gespräch mit Ben ($13.33) hat die Bank von Ben einen Streit eröffnet. This means the customer asked their bank to take the payment back.`);
    expect(paragraphs[2]).toBe(`Bis ${whenSaid({ timeZone: "Europe/Berlin" }, UNTIL, "de")} wählst du auf der Seite des Streits, was ${APP_NAME} tut. Sonst kämpft ${APP_NAME}.`);
    const email = emailTo("host@example.test");
    expect(email?.subject).toBe(message?.subject);
    // The email carries the message's words, and then the two lines every such email has.
    expect(String(email?.body).startsWith(`${message?.body}\n\n`)).toBe(true);
    expect(email?.body).toContain("https://app.example.test/disputes/du_1");
    expect(email?.expiresAt).toEqual(UNTIL);
    // Her phones are told as before: the event, never words.
    expect(wrote).toHaveBeenCalledWith({ to: "host", key: "dispute:du_1:chargeback:began:host:host", cause: "dispute_choice", aboutId: "du_1", expiresAt: UNTIL });
    // The open languages were asked through this very step, once.
    expect(switches).toHaveBeenCalledTimes(1);
    expect(switches).toHaveBeenCalledWith(tx);
  });

  it("the customer's are English to the letter, for New York's time: the host's language decides nothing for him", async () => {
    await tellAll(tx, about, dispute(), { began: true });
    const facts = { stage: "chargeback" as const, standing: "waiting" as const, noAnswer: false, plan: "ask" as const, askUntil: UNTIL, thing: about.thing, amount: "$13.33", reason: "fraudulent", stopStays: false, membership: false, hostName: "Ana", customerName: "Ben", supportEmail: SUPPORT_EMAIL, receiver: { timeZone: "America/New_York" } };
    const told = english.began("customer", facts);
    expect(messageTo("customer")).toEqual({ userId: "customer", subject: told.subject, body: told.text, path: "/calls/c1/results", key: "dispute:du_1:chargeback:began:customer:customer" });
    expect(told.subject).toBe(`Your bank opened a dispute about a payment on ${APP_NAME}`);
    expect(told.text).toContain(`Your bank told us that you disputed the payment for your call with Ana on ${whenFor({ timeZone: "America/New_York" }, CALL)} ($13.33).`);
    expect(emailTo("customer@example.test")?.body).toBe(`${told.text}\n\nRead it in the app:\nhttps://app.example.test/calls/c1/results\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n`);
  });

  // Plans/182, part 10: the disputed amount is written in the dispute's own money, for all three.
  it("a dispute in Australian dollars is told in Australian dollars, to the host, the customer and the founder", async () => {
    await tellAll(tx, { ...about, currency: "aud" }, dispute({ currency: "aud" }), { began: true });
    expect(String(messageTo("host")?.body)).toContain("für dein Gespräch mit Ben (A$13.33) hat die Bank von Ben einen Streit eröffnet.");
    expect(String(messageTo("customer")?.body)).toContain(`on ${whenFor({ timeZone: "America/New_York" }, CALL)} (A$13.33).`);
    expect(String(emailTo("founder@example.test")?.body)).toContain("A$13.33");
    for (const one of written) expect(String(one.values.body).replaceAll("A$13.33", ""), one.table).not.toContain("$13.33");
  });

  it("the founder's notice stays English, whatever language the founder's own account keeps", async () => {
    await tellAll(tx, about, dispute(), { began: true });
    const email = emailTo("founder@example.test");
    expect(email?.subject).toBe("A bank dispute was opened: Ben and Ana");
    expect(email?.body).toBe(
      "A bank has opened a dispute over the payment for the call of Ana (host) and Ben (customer) on Monday ($13.33).\n\n" +
        "The bank's reason: the cardholder says they did not make this payment.\n" +
        `The host can choose until ${whenFor({ timeZone: "America/Los_Angeles" }, UNTIL)}: fight it, or give the money back. Then the app answers the bank; with no choice it fights. Stripe gives no date for an answer. Nothing is needed from you.\n\n` +
        "The app has recorded it, keeps the money for this payment where it is, and has told the host and the customer.\n\n" +
        "The dispute's page (admin login):\nhttps://app.example.test/disputes/du_1\n",
    );
    // The founder gets no message in the app, only the email.
    expect(messageTo("founder")).toBeUndefined();
  });

  it("the other way round: an English host and a German customer", async () => {
    rows.people = [person("host", "Ana Host", "America/New_York", "en"), person("customer", "Ben", "Europe/Berlin", "de")];
    await tellAll(tx, about, dispute(), { began: true });
    expect(messageTo("host")?.subject).toBe("Ben's bank is disputing a payment");
    expect(String(messageTo("host")?.body)).toContain(`on ${whenFor({ timeZone: "America/New_York" }, CALL)} ($13.33). This means the customer asked their bank to take the payment back.`);
    expect(messageTo("customer")?.subject).toBe(`Auf ${APP_NAME}: deine Bank hat einen Streit um eine Zahlung eröffnet`);
  });

  it("a language the founder has not opened, or none kept: English for both, and nothing more is read for someone with none", async () => {
    switches.mockResolvedValue({ openLanguages: [] });
    await tellAll(tx, about, dispute(), { began: true });
    expect(messageTo("host")?.subject).toBe("Ben's bank is disputing a payment");
    expect(messageTo("customer")?.subject).toBe(`Your bank opened a dispute about a payment on ${APP_NAME}`);
    written.length = 0;
    switches.mockClear();
    rows.people = [person("host", "Ana Host", "America/New_York", null), person("customer", "Ben", "America/New_York", null)];
    await tellAll(tx, about, dispute(), { began: true });
    expect(messageTo("host")?.subject).toBe("Ben's bank is disputing a payment");
    expect(switches).not.toHaveBeenCalled();
  });
});

describe("the other events", () => {
  it("a host who can now choose is told in her language; the customer and the founder are not told", async () => {
    await tellAll(tx, about, dispute(), { choice: true });
    expect(messageTo("host")?.subject).toBe(`Zum Streit von Ben: du kannst jetzt wählen, was ${APP_NAME} tut`);
    expect(written.map((one) => `${one.table}:${one.values.userId ?? one.values.to}`)).toEqual(["messages:host", "email:host@example.test"]);
  });

  it("what the app does has changed: the host gets the words that ask her, in her language, and the founder the opening words again, in English", async () => {
    await tellAll(tx, about, dispute(), { plan: true });
    expect(messageTo("host")?.subject).toBe(`Zum Streit von Ben: du kannst jetzt wählen, was ${APP_NAME} tut`);
    expect(messageTo("customer")).toBeUndefined();
    expect(emailTo("founder@example.test")?.subject).toBe("A bank dispute was opened: Ben and Ana");
  });

  it("it ended: each of the two in their own language, the founder in English; an email that asks nothing does not run out", async () => {
    rows.people = [person("host", "Ana Host", "America/New_York", null), person("customer", "Ben", "Europe/Berlin", "de")];
    await tellAll(tx, about, dispute({ status: "lost", outcome: "lost", askUntil: null }), { ended: "lost" });
    expect(messageTo("host")?.subject).toBe("A bank dispute has ended: the bank decided for the customer");
    expect(messageTo("customer")?.subject).toBe("Ein Bankstreit ist zu Ende: deine Bank entschied für dich");
    // A sentence of his that still waits for its translation is English, whole.
    expect(String(messageTo("customer")?.body)).toContain(`The dispute your bank had opened over the payment for your call with Ana on ${whenFor({ timeZone: "Europe/Berlin" }, CALL)} has ended: your bank decided in your favour.`);
    expect(emailTo("founder@example.test")?.subject).toBe("A bank dispute was lost: Ben and Ana");
    expect(emailTo("host@example.test")?.expiresAt).toBeNull();
    expect(wrote).not.toHaveBeenCalled();
  });

  // Plans/182, part 14: what the host is told follows the money of the dispute and of the payment.
  it("a compliance dispute over a payment in Australian dollars: the host reads that the reason is the money", async () => {
    rows.people = [person("host", "Ana Host", "America/New_York", null), person("customer", "Ben", "America/New_York", null)];
    const usual = "does not fight one of this size by itself.";
    await tellAll(tx, about, dispute({ compliance: true, askUntil: null }), { began: true });
    expect(String(messageTo("host")?.body)).toContain(usual);
    written.length = 0;
    await tellAll(tx, { ...about, currency: "aud" }, dispute({ compliance: true, askUntil: null, currency: "aud", amountCents: 900000 }), { began: true });
    expect(String(messageTo("host")?.body)).toContain(`This is a dispute about the card network's own rules. ${APP_NAME} fights one by itself only when it is in US dollars.`);
    expect(String(messageTo("host")?.body)).not.toContain(usual);
  });

  it("lost: the message and the 14 days are promised only when the bank's figure is in the payment's own money", async () => {
    rows.people = [person("host", "Ana Host", "America/New_York", null), person("customer", "Ben", "America/New_York", null)];
    const lost = { status: "lost", outcome: "lost", askUntil: null };
    const promise = "you get a message with the amount first, and nothing is taken for 14 days after that.";
    // US dollars on both sides, and Australian dollars on both sides: as it always was.
    await tellAll(tx, about, dispute(lost), { ended: "lost" });
    const usual = String(messageTo("host")?.body);
    expect(usual).toContain(promise);
    written.length = 0;
    await tellAll(tx, { ...about, currency: "aud" }, dispute({ ...lost, currency: "AUD" }), { ended: "lost" });
    expect(String(messageTo("host")?.body)).toBe(usual.replace("$13.33", "A$13.33"));
    // The bank's figure in euros for a payment in Australian dollars: a person settles it, and nothing of that is promised.
    written.length = 0;
    await tellAll(tx, { ...about, currency: "aud" }, dispute({ ...lost, currency: "eur" }), { ended: "lost" });
    const byHand = String(messageTo("host")?.body);
    expect(byHand).toContain("Your share of that money is no longer yours, and the money for this payment stays held back.\n\n");
    expect(byHand).not.toMatch(/14 days|message with the amount|asks Stripe/);
    // The customer's words do not follow it.
    expect(String(messageTo("customer")?.body)).not.toMatch(/14 days/);
  });

  it("a fault and an appeal go to the founder alone, in English", async () => {
    await tellAll(tx, about, dispute(), { late: "No such dispute" });
    await tellAll(tx, about, dispute({ status: "appeal_needs_response" }), { appeal: true });
    expect(written.map((one) => one.table)).toEqual(["email", "email"]);
    expect(written.map((one) => one.values.subject)).toEqual(["A bank dispute has no answer yet and its deadline is near: Ben and Ana", "A bank is looking at a lost dispute again: Ben and Ana"]);
    expect(switches).not.toHaveBeenCalled();
  });
});
