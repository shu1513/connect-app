import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The steps that write a message about a kept time, proposed times or a moved call, run for real against a
 * database that is stood in for (plans/171, part 5, piece 5c): WHO is told, in WHICH language, and that the
 * language is the receiver's, never that of whoever pressed (or of nobody: the always-on helper).
 *
 * `rows`: what each read or write of the database gives back, in the order the step asks. `told`: what `tell` was
 * handed. `open`: the founder's list of open languages.
 */
const play = vi.hoisted(() => {
  const rows: unknown[][] = [];
  const told: Array<Record<string, unknown>> = [];
  const noticed: Array<Record<string, unknown>> = [];
  const state = { open: ["de"] as string[] };
  // Every chain of the database's calls ends in one answer: the next of `rows`. A step in the database is run at once.
  const chain: unknown = new Proxy(function () {}, {
    get(_target, name) {
      if (name === "then") return (done: (value: unknown) => unknown, failed: (error: unknown) => unknown) => Promise.resolve(rows.shift() ?? []).then(done, failed);
      if (name === "transaction") return async (step: (tx: unknown) => unknown) => step(chain);
      return () => chain;
    },
  });
  /** The calendar files asked for, each with the person it is for and how the other one is named in it. */
  const files: Array<Record<string, unknown>> = [];
  return { rows, told, noticed, files, state, db: chain };
});

vi.mock("server-only", () => ({}));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => ({ db: play.db, schema: await vi.importActual("@/db/schema") }));
vi.mock("@/lib/messages/messages", () => ({
  tell: async (_tx: unknown, telling: Record<string, unknown>) => {
    play.told.push(telling);
    return true;
  },
}));
vi.mock("@/lib/notifications/phone-notices", () => ({
  queueConnectWrote: async (_tx: unknown, notice: Record<string, unknown>) => {
    play.noticed.push(notice);
  },
}));
vi.mock("@/lib/safety/switches", () => ({ switches: async () => ({ openLanguages: play.state.open }) }));
vi.mock("@/lib/safety/may-act", () => ({ mayStillAct: async () => true, mayActWith: async () => new Set<string>() }));
// What a host is taken for, her calendar and the locks: none of it is what these tests are about.
vi.mock("./bookings", () => ({
  lockCalendars: async () => {},
  keptOpenAt: () => undefined,
  offerOf: async () => ({ timeZone: "America/New_York", horizonWeeks: 8 }),
  takenAsHost: async () => [],
  busyOf: async () => [],
  endRequestsInTheWay: async () => {},
  isOverlap: () => false,
}));
// A call with no payment of its own to move (a free call), and no member's month to lock.
vi.mock("@/lib/payments/own", () => ({ ownPaymentOf: async () => null }));
vi.mock("@/lib/membership/locks", () => ({ lockMonthsOfCall: async () => {} }));
vi.mock("@/lib/calendar/way", () => ({
  calendarFileFor: async (_tx: unknown, asked: Record<string, unknown>) => {
    play.files.push(asked);
    return null;
  },
}));
// A German receiver's words, made up (no language has a translation of these areas yet): the sentences these steps write.
vi.mock("@/words/areas", async () => {
  const actual = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const { TIMES_EMAIL } = await vi.importActual<typeof import("./times-email-words")>("./times-email-words");
  const { MOVE_TERMS_WORDS } = await vi.importActual<typeof import("./proposal-words")>("./proposal-words");
  const german = translated(TIMES_EMAIL, {
    removedSubject: [TIMES_EMAIL.removedSubject, "Die Zeit bei {host} ist nicht mehr für dich reserviert"],
    removed: [TIMES_EMAIL.removed, "Nichts wurde gebucht. {when} ({length}) hält {host} nicht mehr für dich frei."],
    noneSubject: [TIMES_EMAIL.noneSubject, "Keine der Zeiten passt für {other}"],
    none: [TIMES_EMAIL.none, "Nichts wurde gebucht: {other} passt keine deiner Zeiten."],
    ranOutSubject: [TIMES_EMAIL.ranOutSubject, "Keine neue Zeit von {other}"],
    ranOut: [TIMES_EMAIL.ranOut, "Dein Gespräch bleibt am {when}: {other} hat keine deiner Zeiten gewählt."],
    movedSubject: [TIMES_EMAIL.movedSubject, "Neu am {when}: dein Gespräch mit {other}"],
    movedWas: [TIMES_EMAIL.movedWas, "Vorher: {was}."],
  });
  const same = translated(MOVE_TERMS_WORDS, { same: [MOVE_TERMS_WORDS.same, "Alles andere bleibt gleich."] });
  return { ...actual, words: (language: string, area: string) => (language === "de" && area === "times-email" ? german : language === "de" && area === "move-terms" ? same : actual.words(language as never, area as never)) };
});

import { momentWritten } from "@/lib/moment-written";
import { whenFor } from "./emails";
import { removeKeptTime } from "./kept-times";
import { chooseMovedTime, closeUnansweredMoves } from "./move-call";
import { endProposal } from "./proposals";

const HOST = "account-of-maya-made-up";
const CUSTOMER = "account-of-sam-made-up";
const KEPT = "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70";
const PROPOSAL = "1b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71";
const CALL = "2b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72";
const now = new Date("2026-12-01T10:00:00.000Z");
const START = new Date("2026-12-04T01:00:00Z");
const BERLIN = { timeZone: "Europe/Berlin" };

beforeEach(() => {
  play.rows.length = 0;
  play.told.length = 0;
  play.noticed.length = 0;
  play.files.length = 0;
  play.state.open = ["de"];
});

describe("a host removes a kept time: the person it was kept for is told in THEIR language", () => {
  /** The rows the step reads: the kept time, the same once ended, the person it was kept for, and her page. */
  const rows = (person: { timeZone: string | null; language: string | null }) =>
    play.rows.push([{ id: KEPT, hostId: HOST, customerId: CUSTOMER }], [{ id: KEPT, customerId: CUSTOMER, startsAt: START, lengthMinutes: 60 }], [{ id: CUSTOMER, email: "sam@example.test", ...person }], [{ displayName: "Maya", handle: "maya" }]);

  it("a German receiver, an English host: the German sentence, a German day in his time zone, and the email's own lines asked for in German", async () => {
    rows({ ...BERLIN, language: "de" });
    await removeKeptTime({ hostId: HOST, keptTimeId: KEPT, now });
    expect(play.told).toHaveLength(1);
    const [told] = play.told;
    expect(told.to).toMatchObject({ id: CUSTOMER, language: "de" });
    expect(told.language).toBe("de");
    expect(told.key).toBe(`kept-time:${KEPT}:removed`);
    expect(told.subject).toBe("Die Zeit bei Maya ist nicht mehr für dich reserviert");
    // (German has its own words for a length since part 1: "1 Stunde".)
    expect(told.text).toBe(`Nichts wurde gebucht. ${momentWritten(BERLIN, "de", START)} (1 Stunde) hält Maya nicht mehr für dich frei.`);
    expect(String(told.text)).not.toMatch(/December|hour|no longer/);
    expect([told.path, told.emailExpiresAt]).toEqual(["/h/maya", START]);
    // The notification on his phone is handed the event, as before: its words are another piece's.
    expect(play.noticed).toEqual([{ to: CUSTOMER, key: `kept-time:${KEPT}:removed`, cause: "kept_removed", aboutId: KEPT, expiresAt: START }]);
  });

  it("an English receiver: to the letter what it was", async () => {
    rows({ timeZone: "America/New_York", language: "en" });
    await removeKeptTime({ hostId: HOST, keptTimeId: KEPT, now });
    expect(play.told[0]).toMatchObject({ language: "en", subject: "Maya is no longer keeping a time for you", text: "Maya is no longer keeping Thursday, December 3 at 8:00 PM EST (1 hour) for you. Nothing was booked." });
  });

  it("a language the founder has not opened, or none kept: English, still in the receiver's own time zone", async () => {
    play.state.open = [];
    rows({ ...BERLIN, language: "de" });
    await removeKeptTime({ hostId: HOST, keptTimeId: KEPT, now });
    rows({ ...BERLIN, language: null });
    await removeKeptTime({ hostId: HOST, keptTimeId: KEPT, now });
    for (const told of play.told) expect(told).toMatchObject({ language: "en", subject: "Maya is no longer keeping a time for you", text: `Maya is no longer keeping ${whenFor(BERLIN, START)} (1 hour) for you. Nothing was booked.` });
    expect(play.told).toHaveLength(2);
  });
});

describe("a customer answers \"None of these work\": the host who proposed is told in HER language", () => {
  it("a German host, an English customer", async () => {
    // The proposal, the same once ended, the kept time given up with it, the host's own account, the customer's name, her page.
    play.rows.push([{ id: PROPOSAL, proposedBy: "host", hostId: HOST, customerId: CUSTOMER, callId: null }], [{ id: PROPOSAL, hostId: HOST, customerId: CUSTOMER, callId: null }], [], [{ id: HOST, email: "maya@example.test", ...BERLIN, language: "de" }], [{ name: "Sam" }], [{ displayName: "Maya", handle: "maya" }]);
    expect(await endProposal({ proposalId: PROPOSAL, personId: CUSTOMER, how: "none", now })).toEqual({ about: "request" });
    expect(play.told).toHaveLength(1);
    expect(play.told[0]).toMatchObject({ to: { id: HOST }, language: "de", key: `proposal:${PROPOSAL}:none`, subject: "Keine der Zeiten passt für Sam", text: "Nichts wurde gebucht: Sam passt keine deiner Zeiten.", path: "/host/requests" });
  });

  it("an English host is told what she always was, and about a booked call that it stays as it is", async () => {
    play.rows.push([{ id: PROPOSAL, proposedBy: "host", hostId: HOST, customerId: CUSTOMER, callId: CALL }], [{ id: PROPOSAL, hostId: HOST, customerId: CUSTOMER, callId: CALL }], [], [{ id: HOST, email: "maya@example.test", timeZone: null, language: null }], [{ name: "Sam" }], [{ displayName: "Maya", handle: "maya" }]);
    expect(await endProposal({ proposalId: PROPOSAL, personId: CUSTOMER, how: "none", now })).toEqual({ about: "call" });
    expect(play.told[0]).toMatchObject({ language: "en", subject: "Sam: none of the proposed times work", text: "Sam answered that none of the times you proposed work. Your call stays as it is.", path: `/calls/${CALL}` });
  });
});

describe("the always-on helper closes a proposal nobody chose from: the one who proposed is told in THEIR language", () => {
  /** The late proposals, the one once closed, its call, the one who proposed, the customer's name, the host's. */
  const rows = (person: { timeZone: string | null; language: string | null }) =>
    play.rows.push([{ id: PROPOSAL }], [{ id: PROPOSAL, callId: CALL, hostId: HOST, customerId: CUSTOMER, proposedBy: "customer" }], [{ id: CALL, startsAt: START, cancelledAt: null, safetyEndedAt: null }], [{ id: CUSTOMER, email: "sam@example.test", ...person }], [{ name: "Sam" }], [{ displayName: "Maya" }]);

  it("a German customer: nobody is looking, and his own language and time zone are read from his account", async () => {
    rows({ ...BERLIN, language: "de" });
    await closeUnansweredMoves(now);
    expect(play.told).toHaveLength(1);
    expect(play.told[0]).toMatchObject({ to: { id: CUSTOMER }, language: "de", key: `proposal:${PROPOSAL}:ran_out`, subject: "Keine neue Zeit von Maya", text: `Dein Gespräch bleibt am ${momentWritten(BERLIN, "de", START)}: Maya hat keine deiner Zeiten gewählt.`, path: `/calls/${CALL}` });
  });

  it("an English customer: to the letter what it was", async () => {
    rows({ timeZone: "America/Los_Angeles", language: null });
    await closeUnansweredMoves(now);
    expect(play.told[0]).toMatchObject({ language: "en", subject: "Maya did not choose another time", text: "Maya did not choose one of the times you proposed. Your call stays at Thursday, December 3 at 5:00 PM PST." });
  });
});

describe("a call moves: both of its people are told, each in their own language and their own time zone", () => {
  const NEW = new Date("2026-12-05T15:00:00Z");
  const call = { id: CALL, hostId: HOST, customerId: CUSTOMER, startsAt: START, endsAt: new Date(START.getTime() + 30 * 60_000), cancelledAt: null, safetyEndedAt: null, closedAt: null, payAfter: false };
  const booking = { id: "3b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a73", callId: CALL, stage: "accepted", source: "customer", partMonthId: null, breakMinutes: 0, moves: 0, payBy: null };
  const proposal = { id: PROPOSAL, callId: CALL, proposedBy: "customer", hostId: HOST, customerId: CUSTOMER, lengthMinutes: 30 };
  /**
   * The rows of the whole step, in the order it asks: the proposal; under the locks the call, its booking and the
   * proposal again; the call with its booking and the marked time, for the starts that can be chosen; six writes
   * (the call, the booking, both people's taken times, the two proposals); then the two people and her page.
   */
  const rows = (host: { timeZone: string | null; language: string | null; name?: string }, customer: { timeZone: string | null; language: string | null }, page: Array<{ displayName: string }> = [{ displayName: "Maya" }]) =>
    play.rows.push(
      [proposal],
      [call],
      [booking],
      [proposal],
      [{ call, booking }],
      [{ startsAt: NEW, endsAt: new Date(NEW.getTime() + 2 * 3_600_000) }],
      [],
      [{ ...booking, startsAt: NEW, moves: 1 }],
      [],
      [],
      [],
      [],
      [{ id: HOST, name: "Maya Lopez", email: "maya@example.test", ...host }],
      [{ id: CUSTOMER, name: "Sam", email: "sam@example.test", ...customer }],
      page,
    );

  it("the English host who chose reads English in New York; the German customer reads German in Berlin", async () => {
    rows({ timeZone: "America/New_York", language: "en" }, { ...BERLIN, language: "de" });
    expect(await chooseMovedTime({ proposalId: PROPOSAL, personId: HOST, startsAt: NEW, now })).toEqual({ callId: CALL, from: START, to: NEW, holdLetGo: false });
    expect(play.rows).toHaveLength(0);
    expect(play.told).toHaveLength(2);
    const [toHost, toCustomer] = play.told;
    expect(toHost).toMatchObject({
      to: { id: HOST },
      language: "en",
      key: `proposal:${PROPOSAL}:moved:host`,
      subject: "Your call with Sam moved to Saturday, December 5 at 10:00 AM EST",
      text: "It was at Thursday, December 3 at 8:00 PM EST. Everything else stays the same.",
      path: `/calls/${CALL}`,
    });
    expect(toCustomer).toMatchObject({
      to: { id: CUSTOMER },
      language: "de",
      key: `proposal:${PROPOSAL}:moved:customer`,
      subject: `Neu am ${momentWritten(BERLIN, "de", NEW)}: dein Gespräch mit Maya`,
      text: `Vorher: ${momentWritten(BERLIN, "de", START)}. Alles andere bleibt gleich.`,
      path: `/calls/${CALL}`,
    });
    expect(`${toCustomer.subject} ${toCustomer.text}`).not.toMatch(/December|EST|moved|It was/);
    // The calendar entry is asked for each of them with their own row, language included, and the other one's name as before.
    expect(play.files.map((asked) => [asked.role, (asked.to as { language: string | null }).language, asked.otherName, asked.kind])).toEqual([
      ["host", "en", "Sam", "invitation"],
      ["customer", "de", "Maya", "invitation"],
    ]);
  });

  it("both English: to the letter what it was, each in their own time zone", async () => {
    rows({ timeZone: "America/Los_Angeles", language: null }, { timeZone: null, language: "en" });
    await chooseMovedTime({ proposalId: PROPOSAL, personId: HOST, startsAt: NEW, now });
    expect(play.told.map((told) => [told.language, told.subject, told.text])).toEqual([
      ["en", "Your call with Sam moved to Saturday, December 5 at 7:00 AM PST", "It was at Thursday, December 3 at 5:00 PM PST. Everything else stays the same."],
      ["en", "Your call with Maya moved to Saturday, December 5 at 10:00 AM EST", "It was at Thursday, December 3 at 8:00 PM EST. Everything else stays the same."],
    ]);
  });

  it("a host whose page cannot be read is \"your host\" in the message; the calendar entry gets the name as missing and says it itself", async () => {
    rows({ timeZone: "America/New_York", language: null }, { timeZone: "America/New_York", language: null }, []);
    await chooseMovedTime({ proposalId: PROPOSAL, personId: HOST, startsAt: NEW, now });
    expect(play.told[1].subject).toBe("Your call with your host moved to Saturday, December 5 at 10:00 AM EST");
    // The calendar piece writes "your host" itself, in the receiver's language (src/lib/calendar/way.ts).
    expect(play.files[1].otherName).toBeNull();
  });
});
