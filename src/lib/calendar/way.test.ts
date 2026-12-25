import { beforeEach, describe, expect, it, vi } from "vitest";

// plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5n: whose language an entry is written in.
//
// The database is stood in for. `people`: what each account keeps (its switch for files in emails, its language).
// `read`: every read, by what was asked for, so a test can say that a language was read, or was not.
vi.mock("server-only", () => ({}));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
const base = vi.hoisted(() => ({
  people: {} as Record<string, { byEmail: boolean; language: string | null }>,
  /** Whom the next read of a person's row is about: the stand-in does not read the question, so a test names them. */
  asked: [] as string[],
  invited: true,
  booking: null as unknown,
  open: [] as string[],
  read: [] as string[],
}));
vi.mock("@/db", async () => {
  const schema = await vi.importActual<typeof import("@/db/schema")>("@/db/schema");
  /** The rows of one read: what a query gives when it is waited for, with or without further steps. */
  const rowsOf = (rows: unknown[]) => Object.assign(Promise.resolve(rows), { where: () => rowsOf(rows), limit: () => rowsOf(rows) });
  const select = (columns?: Record<string, unknown>) => ({
    from: (table: unknown) => {
      if (table === schema.user) {
        const what = columns && "language" in columns ? "language" : "byEmail";
        base.read.push(what);
        const person = base.people[base.asked.shift() ?? ""];
        return rowsOf(person ? [what === "language" ? { language: person.language } : { byEmail: person.byEmail }] : []);
      }
      if (table === schema.emailOutbox) return rowsOf(base.invited ? [{ id: "an-email" }] : []);
      if (table === schema.bookings) return rowsOf(base.booking ? [base.booking] : []);
      // No connected calendar, and no move of the call.
      return rowsOf([]);
    },
  });
  return { db: { select }, schema };
});
vi.mock("@/lib/safety/switches", () => ({
  switches: async () => {
    base.read.push("open languages");
    return { openLanguages: base.open };
  },
}));
// Made-up German for the two sentences and the two stand-ins, each in another order than the English. No translation file is read.
vi.mock("@/words/areas", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/words/areas")>();
  const { translated } = await import("@/lib/home/translated");
  const made: Record<string, Record<string, string>> = {
    "calendar-entry": { title: "{app}: Gespräch mit {name}", sentence: "Öffne {app}, um dieses Gespräch zu verschieben oder abzusagen." },
    membership: { yourHost: "deiner Gastgeberin" },
    "delete-account": { yourCustomer: "deinem Kunden" },
  };
  const words = (language: string, area: string) => {
    const english = (real.AREAS as Record<string, Record<string, unknown>>)[area];
    if (language !== "de" || !made[area]) return real.words(language as never, area as never);
    return translated(english, Object.fromEntries(Object.entries(made[area]).map(([name, theirs]) => [name, [english[name] as string, theirs] as const])));
  };
  return { ...real, words };
});

import { db } from "@/db";
import type { Booking, Call } from "@/db/schema";
import { calendarEntryOf, calendarFileFor, entryWordsIn } from "./way";

const CALL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const startsAt = new Date("2026-12-23T22:00:00.000Z");
const endsAt = new Date("2026-12-23T22:30:00.000Z");
const booking = { id: "a-booking", callId: CALL, source: "customer", moves: 0, startsAt, endsAt } as unknown as Booking;
const sam = { id: "sam", name: "Sam Reed", email: "sam@example.test" };
const maya = { id: "maya", name: "Maya Lopez", email: "maya@example.test" };

const lines = (file: string | null) => (file ?? "").replace(/\r\n /g, "").split("\r\n");
const field = (file: string | null, name: string) => lines(file).find((line) => line.startsWith(`${name}:`) || line.startsWith(`${name};`));
/** The file for one person. The reads of their row are, in order: the switch for files, then (only where the caller handed no language) their language. */
const fileFor = (to: typeof sam & { language?: string | null }, role: "host" | "customer", otherName: string | ((inside: string) => string) | null, kind: "invitation" | "cancellation" = "invitation") => {
  base.asked = [to.id, to.id];
  return calendarFileFor(db, { booking, to, role, otherName, kind });
};

beforeEach(() => {
  base.people = { sam: { byEmail: true, language: "de" }, maya: { byEmail: true, language: "en" } };
  base.invited = true;
  base.booking = null;
  base.open = ["de"];
  base.read = [];
});

describe("the calendar file of an email is written in the RECEIVER's language", () => {
  it("a German customer of an English host: his file is German, hers is English, for the same call", async () => {
    const his = await fileFor({ ...sam, language: "de" }, "customer", "Maya Lopez");
    const hers = await fileFor({ ...maya, language: "en" }, "host", "Sam Reed");
    expect(field(his, "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit Maya Lopez");
    expect(field(his, "DESCRIPTION")).toBe(`DESCRIPTION:Öffne Creator Blvd\\, um dieses Gespräch zu verschieben oder abzusagen.\\nhttp://localhost:3000/calls/${CALL}`);
    expect(field(hers, "SUMMARY")).toBe("SUMMARY:Call with Sam Reed (Creator Blvd)");
    expect(field(hers, "DESCRIPTION")).toBe(`DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\nhttp://localhost:3000/calls/${CALL}`);
    expect([field(his, "UID"), field(hers, "UID")]).toEqual([`UID:call-${CALL}-customer`, `UID:call-${CALL}-host`]);
    // The language came with the row the caller read: no read of anybody's language here.
    expect(base.read.filter((what) => what === "language")).toEqual([]);
  });

  it("a caller that hands no language: it is read here, once, from the receiver's account", async () => {
    const his = await fileFor(sam, "customer", "Maya Lopez");
    expect(field(his, "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit Maya Lopez");
    expect(base.read.filter((what) => what === "language")).toEqual(["language"]);
    base.read = [];
    const hers = await fileFor(maya, "host", "Sam Reed");
    expect(field(hers, "SUMMARY")).toBe("SUMMARY:Call with Sam Reed (Creator Blvd)");
  });

  it("while German is closed, or nothing is kept, the file is English to the letter, and the founder's list is not read for an English person", async () => {
    base.open = [];
    const closed = await fileFor({ ...sam, language: "de" }, "customer", "Maya Lopez");
    expect(field(closed, "SUMMARY")).toBe("SUMMARY:Call with Maya Lopez (Creator Blvd)");
    expect(field(closed, "DESCRIPTION")).toBe(`DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\nhttp://localhost:3000/calls/${CALL}`);
    base.read = [];
    for (const language of [null, "en", "not a language"]) expect(field(await fileFor({ ...sam, language }, "customer", "Maya Lopez"), "SUMMARY")).toBe("SUMMARY:Call with Maya Lopez (Creator Blvd)");
    expect(base.read).not.toContain("open languages");
  });

  it("the other person's name is never an address: the stand-in, in the receiver's language", async () => {
    expect(field(await fileFor({ ...sam, language: "de" }, "customer", "maya@example.test"), "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit deiner Gastgeberin");
    expect(field(await fileFor({ ...maya, language: "en" }, "host", "sam@example.test"), "SUMMARY")).toBe("SUMMARY:Call with your customer (Creator Blvd)");
    expect(field(await fileFor({ ...maya, language: "de" }, "host", "sam@example.test"), "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit deinem Kunden");
    // No name at all: the same stand-in.
    expect(field(await fileFor({ ...maya, language: "de" }, "host", null), "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit deinem Kunden");
    expect(field(await fileFor({ ...sam, language: "en" }, "customer", null), "SUMMARY")).toBe("SUMMARY:Call with your host (Creator Blvd)");
    // A name handed as a function is asked in the title's language.
    expect(field(await fileFor({ ...sam, language: "de" }, "customer", (inside) => (inside === "de" ? "Frau Lopez" : "Ms Lopez")), "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit Frau Lopez");
  });

  it("a cancellation written after he chose English still names the entry his German invitation made", async () => {
    const invited = await fileFor({ ...sam, language: "de" }, "customer", "Maya Lopez");
    const cancelled = await fileFor({ ...sam, language: "en" }, "customer", "Maya Lopez", "cancellation");
    expect(field(cancelled, "METHOD")).toBe("METHOD:CANCEL");
    expect(field(cancelled, "UID")).toBe(field(invited, "UID"));
    expect([field(invited, "SEQUENCE"), field(cancelled, "SEQUENCE")]).toEqual(["SEQUENCE:0", "SEQUENCE:1"]);
    expect(field(cancelled, "SUMMARY")).toBe("SUMMARY:Call with Maya Lopez (Creator Blvd)");
    // Whether there is an invitation to take out is read from the outbox by the email's key, not by any word.
    base.invited = false;
    expect(await fileFor({ ...sam, language: "en" }, "customer", "Maya Lopez", "cancellation")).toBeNull();
  });

  it("no file, no question about a language: a switch that is off, a call that was not booked for a time", async () => {
    base.people.sam.byEmail = false;
    expect(await fileFor(sam, "customer", "Maya Lopez")).toBeNull();
    base.asked = ["sam", "sam"];
    expect(await calendarFileFor(db, { booking: { ...booking, source: "now" } as unknown as Booking, to: sam, role: "customer", otherName: "Maya Lopez", kind: "invitation" })).toBeNull();
    expect(base.read).not.toContain("language");
  });
});

describe('the "Add to calendar" button is written in the language of the person who asks', () => {
  const call = { id: CALL, hostId: "maya", customerId: "sam", cancelledAt: null, safetyEndedAt: null, startsAt } as unknown as Call;
  const now = new Date("2026-12-20T12:00:00.000Z");
  const entryFor = (role: "host" | "customer", otherName: string | null) => {
    base.booking = { callId: CALL, source: "customer", moves: 2, startsAt, endsAt };
    base.asked = [role === "host" ? "maya" : "sam"];
    return calendarEntryOf(call, role, otherName, now);
  };

  it("a German customer's entry is German, his English host's is English, with the same number as their emails' files", async () => {
    expect(await entryFor("customer", "Maya Lopez")).toEqual({ uid: `call-${CALL}-customer`, count: 2, title: "Creator Blvd: Gespräch mit Maya Lopez", sentence: "Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen.", startsAt, endsAt, page: `http://localhost:3000/calls/${CALL}` });
    expect(await entryFor("host", "Sam Reed")).toEqual({ uid: `call-${CALL}-host`, count: 2, title: "Call with Sam Reed (Creator Blvd)", sentence: "To move or cancel this call, open it on Creator Blvd.", startsAt, endsAt, page: `http://localhost:3000/calls/${CALL}` });
    expect((await entryFor("customer", null))?.title).toBe("Creator Blvd: Gespräch mit deiner Gastgeberin");
    expect((await entryFor("host", null))?.title).toBe("Call with your customer (Creator Blvd)");
  });

  it("a call with no button asks nothing about a language", async () => {
    base.asked = ["sam"];
    expect(await calendarEntryOf({ ...call, cancelledAt: now } as unknown as Call, "customer", "Maya Lopez", now)).toBeNull();
    expect(await calendarEntryOf(call, "customer", "Maya Lopez", new Date(startsAt.getTime() + 1))).toBeNull();
    expect(base.read).toEqual([]);
  });
});

describe("the words of an entry, as every way asks for them", () => {
  it("English is to the letter what it was; German is read from the three areas", () => {
    expect(entryWordsIn("en", "customer", "Maya Lopez")).toEqual({ title: "Call with Maya Lopez (Creator Blvd)", sentence: "To move or cancel this call, open it on Creator Blvd." });
    expect(entryWordsIn("en", "customer", null).title).toBe("Call with your host (Creator Blvd)");
    expect(entryWordsIn("en", "host", "  ").title).toBe("Call with your customer (Creator Blvd)");
    expect(entryWordsIn("de", "host", "Sam Reed")).toEqual({ title: "Creator Blvd: Gespräch mit Sam Reed", sentence: "Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen." });
    // A language with no translation of the area yet: English whole, the stand-in too.
    expect(entryWordsIn("fr", "host", null)).toEqual({ title: "Call with your customer (Creator Blvd)", sentence: "To move or cancel this call, open it on Creator Blvd." });
  });
});
