/**
 * The steps that send an email about safety, a pause, a page's decision or a deleted account write it in the
 * language of the person who RECEIVES it (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j),
 * whoever pressed. The database is stood in for; German is a made-up translation, because no language has one yet.
 * What each email says, sentence by sentence, is held by the tests beside its words.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---- The database, stood in for. `rows` holds each table's rows; a read gives a table's rows whatever it asks for
// (a test puts in only the rows its step is to find), with the fields it names; a count gives nothing counted. A
// change to a row of `user` is really made, so that a test can see a row emptied. Every write of an email is kept.
const stood = vi.hoisted(() => {
  const rows = new Map<unknown, Array<Record<string, unknown>>>();
  const emails: Array<Record<string, unknown>> = [];
  const messages: Array<Record<string, unknown>> = [];
  const names = { user: null as unknown, emailOutbox: null as unknown, messages: null as unknown, reports: null as unknown };
  const picked = (table: unknown, fields: Record<string, unknown> | undefined, row: Record<string, unknown>) => {
    if (!fields) return { ...row };
    const columns = Object.entries(table as Record<string, unknown>);
    return Object.fromEntries(Object.entries(fields).map(([key, column]) => [key, row[columns.find(([, value]) => value === column)?.[0] ?? key] ?? null]));
  };
  /** Anything a query is built from: every further word of it gives the same thing, and waiting for it gives `answer()`. */
  const chain = (answer: () => unknown): unknown =>
    new Proxy(function () {}, {
      get: (_, word) => (word === "then" ? (done: (value: unknown) => unknown, failed: (error: unknown) => unknown) => Promise.resolve().then(answer).then(done, failed) : () => chain(answer)),
    });
  const db = {
    select: (fields?: Record<string, unknown>) => ({
      from: (table: unknown) =>
        chain(() => {
          const counted = fields && Object.values(fields).some((value) => (value as { constructor?: { name?: string } })?.constructor?.name === "SQL");
          if (counted) return [Object.fromEntries(Object.keys(fields).map((key) => [key, 0]))];
          return (rows.get(table) ?? []).map((row) => picked(table, fields, row));
        }),
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        const answer = (fields?: Record<string, unknown>) => () => {
          const changed = table === names.user || table === names.reports ? (rows.get(table) ?? []) : [];
          for (const row of changed) Object.assign(row, values);
          return changed.map((row) => picked(table, fields, row));
        };
        return { where: () => Object.assign(chain(answer()) as object, { returning: (fields?: Record<string, unknown>) => chain(answer(fields)) }) };
      },
    }),
    delete: () => chain(() => []),
    execute: () => chain(() => []),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => {
        if (table === names.emailOutbox) emails.push(values);
        if (table === names.messages) messages.push(values);
        const made = () => [{ id: "made" }];
        return Object.assign(chain(made) as object, { onConflictDoNothing: () => Object.assign(chain(made) as object, { returning: () => chain(made) }), returning: () => chain(made) });
      },
    }),
    transaction: async (step: (tx: unknown) => unknown) => step(db),
  };
  return { rows, emails, messages, names, db };
});

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => {
  const schema = await vi.importActual<Record<string, unknown>>("@/db/schema");
  Object.assign(stood.names, { user: schema.user, emailOutbox: schema.emailOutbox, messages: schema.messages, reports: schema.reports });
  return { db: stood.db, schema };
});

// The founder has German open; every other language is closed.
vi.mock("@/lib/safety/switches", async () => ({ ...(await vi.importActual<object>("@/lib/safety/switches")), switches: async () => ({ openLanguages: ["de"] }) }));

// ---- A German reader's words, made up: a few sentences of each area, by name. Every other sentence waits in English.
const GERMAN = vi.hoisted(
  (): Record<string, Record<string, string>> => ({
    "email-frame": { hi: "Hallo {name},", hello: "Guten Tag,", footer: "Fragen an {supportEmail} · {app}" },
    "safety-email": { reportClosedSubject: "Deine Meldung R-{reference} wurde geprüft", warningSubject: "Die Regeln von {app}: eine Erinnerung" },
    "safety-email-terms": { pausedSubject: "Dein Konto bei {app} ist pausiert", pausedRule: "Wegen dieser Regel ist dein Konto pausiert:", faceSubject: "Ein Gesichtscheck vor deinen Anrufen", idSubject: "Deine ID sollte für ein weiteres {app}-Konto benutzt werden" },
    "paused-account-terms": { "reasons.rules.scam": "Kein Betrug." },
    "profile-email": { approvedSubject: "Deine Seite bei {app} ist freigegeben", takenOffProfileSubject: "Ein Konto wurde von deinem {app}-Profil genommen", movedSubject: "Dein Land bei {app} hat sich geändert" },
    country: { switched: "{country} ist jetzt dein Land. Deine Einnahmen gehen ab jetzt auf dein neues Auszahlungskonto." },
    "profile-email-terms": {
      declinedSubject: "Dein Gastgeberprofil bei {app} wurde nicht freigegeben",
      theReason: "Der Grund:",
      closedSubject: "Dein Konto bei {app} wurde geschlossen",
      "deleting.deletedSubject": "Du hast dein Konto bei {app} gelöscht",
      "deleting.removedSubject": "Deine Angaben sind bei {app} entfernt",
      "deleting.removedReference": "Nenne die Nummer {reference}, wenn du uns dazu schreibst.",
    },
  }),
);
vi.mock("@/words/areas", async () => {
  const actual = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { sentencesOf, translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = (area: keyof typeof actual.AREAS) => {
    const english = new Map(sentencesOf(actual.AREAS[area]).map((one) => [one.name, one.english]));
    for (const name of Object.keys(GERMAN[area] ?? {})) if (!english.has(name)) throw new Error(`The area "${area}" has no sentence "${name}".`);
    return translated(actual.AREAS[area], Object.fromEntries(Object.entries(GERMAN[area] ?? {}).map(([name, said]) => [name, [english.get(name)!, said] as const])));
  };
  return { ...actual, words: (language: string, area: keyof typeof actual.AREAS) => (language === "de" ? german(area) : actual.AREAS[area]) };
});

import { schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";
import { closeAccount } from "@/lib/profiles/closing";
import { moveSwitched } from "@/lib/profiles/hosting-words";
import { switchedSaid } from "@/lib/profiles/move";
import { queueAccountTakenOffEmail, queueProfileDecisionEmail } from "@/lib/profiles/emails";
import { DELETED_NAME } from "@/lib/profiles/wiped-names";
import { LAST_EMAIL_KEY, wipe } from "@/lib/profiles/wiping";
import { tellHostOfFaceChecks } from "@/lib/safety/face-check";
import { tellHolderIn } from "@/lib/safety/id-claims";
import { closeReport, pauseAccount, warn } from "@/lib/safety/reports";
import { SUPPORT_EMAIL } from "@/lib/terms";

const tx = stood.db as never;
const person = (more: Record<string, unknown> = {}) => ({ id: "u1", name: "Hana", email: "hana@example.test", language: "de", languageChosen: true, timeZone: "Europe/Berlin", pausedAt: null, closedAt: null, deletedByOwnerAt: null, wipedAt: null, wipeFinishedAt: null, ...more });
const put = (table: unknown, ...rows: Array<Record<string, unknown>>) => stood.rows.set(table, rows);
/** The emails written to one address, as [subject, text]. */
const sentTo = (address: string) => stood.emails.filter((one) => one.to === address).map((one) => [one.subject, one.body] as [string, string]);

beforeEach(() => {
  stood.rows.clear();
  stood.emails.length = 0;
  stood.messages.length = 0;
  process.env.BETTER_AUTH_URL = "https://app.example.test";
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the last email of a deleted account (THE CATCH: the row's language is emptied before the email is written)", () => {
  const due = { deletedByOwnerAt: new Date("2026-01-01T00:00:00Z") };
  const now = new Date("2026-03-01T00:00:00Z");
  const noStripe = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };

  it("a German person's last email is written in German, although their row holds no language any more when it is written", async () => {
    put(schema.user, person(due));
    expect(await wipe("u1", now, noStripe)).toBe("finished");
    // The row is wiped: no language, no time zone, no name, no address.
    const [row] = stood.rows.get(schema.user)!;
    expect([row.language, row.languageChosen, row.timeZone, row.name]).toEqual([null, false, null, DELETED_NAME]);
    expect(String(row.email)).toMatch(/^deleted-.+@deleted\.invalid$/);
    // The one email, to the address as it was.
    const [[subject, text], ...more] = sentTo("hana@example.test");
    expect(more).toEqual([]);
    expect(stood.emails[0].dedupeKey).toBe(`${LAST_EMAIL_KEY}u1`);
    expect(subject).toBe(`Deine Angaben sind bei ${APP_NAME} entfernt`);
    expect(text.startsWith("Guten Tag,\n\n")).toBe(true);
    expect(text).toContain("\n\nNenne die Nummer u1, wenn du uns dazu schreibst.\n\n");
    expect(text.endsWith(`—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`)).toBe(true);
    expect(text).not.toMatch(/Hello,|name this reference/);
  });

  it("an English person's, and one whose language the founder has closed: English, to the letter as it was", async () => {
    const texts: string[] = [];
    for (const language of ["en", "fr", null]) {
      stood.rows.clear();
      stood.emails.length = 0;
      put(schema.user, person({ ...due, language }));
      expect(await wipe("u1", now, noStripe)).toBe("finished");
      const [[subject, text]] = sentTo("hana@example.test");
      expect(subject).toBe(`Your details have been removed from ${APP_NAME}`);
      texts.push(text);
    }
    expect(new Set(texts).size).toBe(1);
    expect(texts[0].startsWith(`Hello,\n\nYou deleted your ${APP_NAME} account. We have now removed your details:`)).toBe(true);
    expect(texts[0].endsWith(`If you write to us about this, name this reference: u1\n\n—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`)).toBe(true);
  });

  it("a row emptied in an earlier round (a case kept the account open) has no language left: English", async () => {
    put(schema.user, person({ ...due, language: null, languageChosen: false, timeZone: null, wipedAt: new Date("2026-02-01T00:00:00Z") }));
    expect(await wipe("u1", now, noStripe)).toBe("finished");
    expect(sentTo("hana@example.test")[0][0]).toBe(`Your details have been removed from ${APP_NAME}`);
  });
});

describe("an account closed or deleted: in the language of the person whose account it is", () => {
  it("the founder closes a German person's account: the email is German, with the rule's title in German and the typed words as typed", async () => {
    put(schema.user, person());
    await closeAccount({ userId: "u1", by: "admin-1", reason: "No scams. He asked two customers for gift cards." });
    const [[subject, text]] = sentTo("hana@example.test");
    expect(subject).toBe(`Dein Konto bei ${APP_NAME} wurde geschlossen`);
    expect(text.startsWith("Hallo Hana,\n\n")).toBe(true);
    expect(text).toContain("\n\nDer Grund:\n\nKein Betrug. He asked two customers for gift cards.\n\n");
    // What is saved on the account stays English, as written.
    expect(stood.rows.get(schema.user)![0].closedReason).toBe("No scams. He asked two customers for gift cards.");
  });

  it("a German person deletes their own account: the email at the lock is German", async () => {
    put(schema.user, person());
    await closeAccount({ userId: "u1", by: "u1", byOwner: true });
    const [[subject, text]] = sentTo("hana@example.test");
    expect(subject).toBe(`Du hast dein Konto bei ${APP_NAME} gelöscht`);
    expect(text.startsWith("Hallo Hana,\n\n")).toBe(true);
  });

  it("an English person: the closing's email is English", async () => {
    put(schema.user, person({ language: "en" }));
    await closeAccount({ userId: "u1", by: "admin-1", reason: "No scams. He asked two customers for gift cards." });
    const [[subject, text]] = sentTo("hana@example.test");
    expect(subject).toBe(`Your ${APP_NAME} account has been closed`);
    expect(text).toContain("\n\nThe reason:\n\nNo scams. He asked two customers for gift cards.\n\n");
  });
});

describe("a page's decision and an account taken off: in the host's language, not staff's", () => {
  it("declined, with a reason: German subject and heading, the rule's title in German", async () => {
    put(schema.hostProfiles, person({ handle: "hana_host", hidden: false }));
    await queueProfileDecisionEmail(tx, { userId: "u1", decision: "declined", reason: "No scams. Typed by staff." });
    const [[subject, text]] = sentTo("hana@example.test");
    expect(subject).toBe(`Dein Gastgeberprofil bei ${APP_NAME} wurde nicht freigegeben`);
    expect(text).toContain("\nDer Grund:\n\nKein Betrug. Typed by staff.\n");
  });

  it("approved, and an account taken off: German for her, English for an English host", async () => {
    put(schema.hostProfiles, person({ handle: "hana_host", hidden: false }));
    put(schema.user, person());
    await queueProfileDecisionEmail(tx, { userId: "u1", decision: "approved" });
    expect(await queueAccountTakenOffEmail(tx, { userId: "u1", accountId: "a1", account: "Instagram @hana", hidden: false })).toBe(true);
    expect(sentTo("hana@example.test").map(([subject]) => subject)).toEqual([`Deine Seite bei ${APP_NAME} ist freigegeben`, `Ein Konto wurde von deinem ${APP_NAME}-Profil genommen`]);
    stood.emails.length = 0;
    put(schema.hostProfiles, person({ handle: "hana_host", hidden: false, language: "en" }));
    put(schema.user, person({ language: "en" }));
    await queueProfileDecisionEmail(tx, { userId: "u1", decision: "approved" });
    await queueAccountTakenOffEmail(tx, { userId: "u1", accountId: "a1", account: "Instagram @hana", hidden: false });
    expect(sentTo("hana@example.test").map(([subject]) => subject)).toEqual([`Your ${APP_NAME} page is approved`, `An account was taken off your ${APP_NAME} profile`]);
  });
});

describe("a host's country has changed after a move: the message and its email, written once in her language", () => {
  it("German: the subject from this piece's area, the words her Hosting page says, with the country named in German", () => {
    expect(switchedSaid("GB", "DE", "de").subject).toBe(`Dein Land bei ${APP_NAME} hat sich geändert`);
    // Between two countries where she is paid in her own name (every country abroad since plans/189) the sentence is
    // another one, which waits for its translation: English whole, the country too.
    expect(switchedSaid("GB", "DE", "de").text).toBe(moveSwitched("Germany", { from: "United Kingdom", fromWay: "host", toWay: "host" }));
    expect(switchedSaid("US", "AU", "de").text).toBe(moveSwitched("Australia", { from: "United States", fromWay: "connect", toWay: "host" }));
  });

  it("English: to the letter what the message always said", () => {
    expect(switchedSaid("GB", "DE", "en")).toEqual({ subject: `Your country on ${APP_NAME} has changed`, text: moveSwitched("Germany", { from: "United Kingdom", fromWay: "host", toWay: "host" }) });
    expect(switchedSaid("AU", "NZ", "en").text).toBe(moveSwitched("New Zealand", { from: "Australia", fromWay: "host", toWay: "host" }));
  });
});

describe("safety: in the language of the person it is about, or who reported", () => {
  it("a reminder of the rules and a pause by an admin: German subjects, the rule's title in German, the admin's note as typed", async () => {
    put(schema.user, person());
    await warn({ adminId: "admin-1", userId: "u1", ruleKey: "scam", note: "Typed by staff.", requestId: "r1" });
    const [[subject, text]] = sentTo("hana@example.test");
    expect(subject).toBe(`Die Regeln von ${APP_NAME}: eine Erinnerung`);
    expect(text.startsWith("Hallo Hana,\n\n")).toBe(true);
    expect(text).toContain("\n\nTyped by staff.\n\n");

    stood.emails.length = 0;
    await pauseAccount({ adminId: "admin-1", userId: "u1", ruleKey: "scam", note: "Typed by staff.", requestId: "r2" });
    const [[pausedSubject, pausedText]] = sentTo("hana@example.test");
    expect(pausedSubject).toBe(`Dein Konto bei ${APP_NAME} ist pausiert`);
    expect(pausedText.startsWith("Hallo Hana,\n\nWegen dieser Regel ist dein Konto pausiert:\n\nKein Betrug. Typed by staff.\n\n")).toBe(true);
    // What the paused page reads from the database stays English.
    expect(stood.rows.get(schema.user)![0].pausedReason).toBe("No scams. Typed by staff.");
  });

  it("a report closed by staff: the reporter's language", async () => {
    put(schema.reports, { id: "rep1", reference: 1042, reporterId: "u1", reportedId: "u2", status: "open", reason: "harassment", context: "call", contextId: "c1" });
    put(schema.user, person());
    await closeReport({ reportId: "rep1", adminId: "admin-1", note: "Looked at." });
    expect(sentTo("hana@example.test")[0][0]).toBe("Deine Meldung R-1042 wurde geprüft");
  });

  it("the face check and the ID that belongs to another account: the receiver's language, read in the same step", async () => {
    put(schema.user, person());
    await tellHostOfFaceChecks(tx, "u1", "rep1");
    await tellHolderIn(tx, { id: "u1", name: "Hana", email: "hana@example.test", closed: false }, "check-1");
    expect(sentTo("hana@example.test").map(([subject]) => subject)).toEqual(["Ein Gesichtscheck vor deinen Anrufen", `Deine ID sollte für ein weiteres ${APP_NAME}-Konto benutzt werden`]);
    stood.emails.length = 0;
    put(schema.user, person({ language: "en" }));
    await tellHostOfFaceChecks(tx, "u1", "rep1");
    await tellHolderIn(tx, { id: "u1", name: "Hana", email: "hana@example.test", closed: false }, "check-1");
    expect(sentTo("hana@example.test").map(([subject]) => subject)).toEqual(["A face check before your next call", `Someone tried to use your ID for another ${APP_NAME} account`]);
  });
});
