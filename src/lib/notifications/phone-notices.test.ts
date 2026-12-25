import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A notification is written in the language of the ACCOUNT it goes to, at the moment it is handed over
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 11, piece 5l). The database is stood in for:
 * each table answers with the rows put into `rows`, and the rows that are due are handed out one at a time.
 */
const stood = vi.hoisted(() => {
  const rows = new Map<unknown, unknown[]>();
  const due: Array<Record<string, unknown>> = [];
  const state = { open: [] as string[], listRead: 0, tables: null as null | { notices: unknown } };
  /** One chain of a read or a write: every step answers with the chain, and waiting for it gives the rows of its table. */
  const chain = (table: unknown, write: boolean) => {
    let from = table;
    let returning = false;
    const steps: Record<string, unknown> = {
      from: (named: unknown) => ((from = named), link),
      returning: () => ((returning = true), link),
      then: (done: (found: unknown[]) => unknown, failed: (error: unknown) => unknown) => {
        // The row that is due: looked for, then claimed (the one write that asks for the row back).
        if (from === state.tables?.notices && !write) return Promise.resolve(due.length > 0 ? [{ id: due[0].id }] : []).then(done, failed);
        if (write) return Promise.resolve(returning ? due.splice(0, 1) : []).then(done, failed);
        return Promise.resolve(rows.get(from) ?? []).then(done, failed);
      },
    };
    const link: unknown = new Proxy(steps, { get: (target, name) => (typeof name === "string" && name in target ? target[name] : () => link) });
    return link;
  };
  const db: Record<string, unknown> = { select: () => chain(null, false), update: (table: unknown) => chain(table, true), insert: (table: unknown) => chain(table, true) };
  db.transaction = (step: (tx: unknown) => unknown) => step(db);
  return { rows, due, state, db };
});

vi.mock("@/db", async () => ({ db: stood.db, schema: await vi.importActual("@/db/schema") }));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
// The founder's list of open languages.
vi.mock("@/lib/safety/switches", () => ({ switches: async () => (stood.state.listRead++, { openLanguages: stood.state.open }) }));
// Her reminder to check in is still due, whoever asks.
vi.mock("@/lib/people/check-ins", () => ({ dueCheckInAbout: async () => ["someone"] }));
// A German account's words, made up (no language has a translation yet): another order, and the blank moved.
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const { PHONE_NOTICE } = await vi.importActual<typeof import("./phone-words")>("./phone-words");
  const german = translated(PHONE_NOTICE, {
    checkIn: [PHONE_NOTICE.checkIn, "Du hast eine Erinnerung."],
    refundDecided: [PHONE_NOTICE.refundDecided, "Die App von {app} hat über eine Erstattung für eines deiner Gespräche entschieden."],
    wroteOpened: [PHONE_NOTICE.wroteOpened, "Die Nachricht von {app} steht in deiner E-Mail und auf der Website unter „Nachrichten“."],
  });
  return { ...real, words: (language: string, area: string) => (language === "de" && area === "phone-notice" ? german : real.words(language as never, area as never)) };
});

import { schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";
import type { Outgoing, Transport } from "./expo";
import { deliverPhoneNotices, noticeFor } from "./phone-notices";

const NOW = new Date("2026-12-25T10:00:00Z");
const PHONE = "0b6f7a52-1c3d-4e5f-8a9b-0c1d2e3f4a5b";
const NOTICE = "9c8b7a65-4d3c-4b2a-9f1e-0d9c8b7a6f5e";
const phone = { id: PHONE, userId: "maria", sessionId: "s1", address: "ExponentPushToken[made-up]", endedAt: null };
const notice = (kind: string, more: Record<string, unknown> = {}) => ({ id: NOTICE, phoneId: PHONE, userId: "maria", kind, variant: null, aboutId: "about-1", eventKey: "key-1", attempts: 0, expiresAt: null, leaseUntil: new Date(NOW.getTime() + 20_000), ...more });

/** Hands over what is due, and gives back what the outside service was handed. */
async function handedOver(kept: string | null, ...due: Array<Record<string, unknown>>): Promise<Outgoing[]> {
  stood.rows.set(schema.appPhones, [phone]);
  // The sign-in still stands; the person's account keeps this language.
  stood.rows.set(schema.session, [{ id: "s1", language: kept }]);
  stood.due.push(...due);
  const handed: Outgoing[] = [];
  const service: Transport = { send: async (messages) => (handed.push(...messages), messages.map(() => ({ kind: "taken" as const, ticketId: "t-1" }))), receipts: async () => new Map() };
  await deliverPhoneNotices(NOW, service);
  return handed;
}

beforeEach(() => {
  stood.rows.clear();
  stood.due.length = 0;
  stood.state.open = [];
  stood.state.listRead = 0;
  stood.state.tables = { notices: schema.phoneNotices };
  // A refund request on one of her calls that the app answered by itself.
  stood.rows.set(schema.refundRequests, [{ request: { callId: "c1", customerId: "sam", autoRecord: "{}" }, hostId: "maria" }]);
});

describe("handing a notification over, in the language of the account it goes to", () => {
  it("a German account, with German open: its own sentences, the app's name where that sentence puts it, and nothing else changed", async () => {
    stood.state.open = ["de"];
    const handed = await handedOver("de", notice("check_in"), notice("refund_decided"));
    expect(handed.map((message) => message.body)).toEqual(["Du hast eine Erinnerung.", `Die App von ${APP_NAME} hat über eine Erstattung für eines deiner Gespräche entschieden.`]);
    expect(handed[0]).toEqual({ to: phone.address, title: APP_NAME, body: "Du hast eine Erinnerung.", data: { notice: NOTICE }, urgent: false, expiresAt: null, sound: "default", channelId: "your-calls" });
    // The founder's list is read once for the round, however many rows there are.
    expect(stood.state.listRead).toBe(1);
  });

  it("an English account, and one that keeps no language: English to the letter, and the founder's list is not read", async () => {
    stood.state.open = ["de"];
    for (const kept of ["en", null]) {
      const handed = await handedOver(kept, notice("check_in"), notice("refund_decided"));
      expect(handed.map((message) => message.body)).toEqual(["You have a reminder.", `A refund request on one of your calls was decided by ${APP_NAME}'s app.`]);
      expect(handed[0]).toEqual({ to: phone.address, title: APP_NAME, body: "You have a reminder.", data: { notice: NOTICE }, urgent: false, expiresAt: null, sound: "default", channelId: "your-calls" });
    }
    expect(stood.state.listRead).toBe(0);
  });

  it("a German account while German is closed: English to the letter", async () => {
    const handed = await handedOver("de", notice("check_in"), notice("refund_decided"));
    expect(handed.map((message) => message.body)).toEqual(["You have a reminder.", `A refund request on one of your calls was decided by ${APP_NAME}'s app.`]);
  });

  it("a sentence that has no translation yet is English for a German account too", async () => {
    stood.state.open = ["de"];
    // Her refund request has an answer: a request of her own, answered. The made-up words hold no translation of it.
    stood.rows.set(schema.refundRequests, [{ request: { callId: "c1", customerId: "maria", status: "answered", decidedAs: "host", autoRecord: null }, hostId: "hana" }]);
    const handed = await handedOver("de", notice("check_in"), notice("refund_answered"));
    expect(handed.map((message) => message.body)).toEqual(["Du hast eine Erinnerung.", "Your refund request has an answer."]);
  });
});

describe("a touched \"… has written to you\": the one answer that carries a sentence", () => {
  const touched = (language?: "de" | "en") => {
    // (No row is handed out here: the notice is read by its id, as a row like any other.)
    stood.state.tables = null;
    // A message about a collection of hers that held a call's share: the apps have no screen for it.
    stood.rows.set(schema.phoneNotices, [{ notice: notice("connect_wrote", { variant: "collection" }), phone }]);
    stood.rows.set(schema.collections, [{ hostId: "maria" }]);
    stood.rows.set(schema.collectionItems, [{ kind: "card" }]);
    return language ? noticeFor({ id: "maria", sessionId: "s1" }, PHONE, NOTICE, NOW, language) : noticeFor({ id: "maria", sessionId: "s1" }, PHONE, NOTICE, NOW);
  };

  it("is said in the asker's language", async () => {
    expect(await touched("de")).toEqual({ screen: "wrote", words: `Die Nachricht von ${APP_NAME} steht in deiner E-Mail und auf der Website unter „Nachrichten“.` });
  });

  it("English to the letter, for an English asker and for a caller that names no language", async () => {
    const english = { screen: "wrote", words: `${APP_NAME} has written to you. The message is in your email, and on your Messages page on the website.` };
    expect(await touched("en")).toEqual(english);
    expect(await touched()).toEqual(english);
  });
});
