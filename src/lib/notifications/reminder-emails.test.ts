import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The reminders before a call and before a request runs out, written by the real functions through a database
 * that is stood in for (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): for an English
 * receiver to the letter what they were, and for a German receiver put together from the German sentences (made
 * up: src/lib/booking/testing/email-kit.ts) while the other person of the call reads English.
 */
const set = vi.hoisted(() => ({ open: ["de"] as string[] }));

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => {
  const { fakeDb } = await import("@/lib/booking/testing/email-kit");
  return { db: fakeDb, schema: await vi.importActual("@/db/schema") };
});
vi.mock("@/words/areas", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/words/areas")>();
  const { wordsWithGerman } = await import("@/lib/booking/testing/email-kit");
  return { ...real, words: wordsWithGerman(real as never) };
});
vi.mock("@/lib/safety/switches", async (importOriginal) => ({ ...(await importOriginal<object>()), switches: async () => ({ openLanguages: set.open }) }));
vi.mock("@/lib/notifications/phone-notices", async () => {
  const { step } = await import("@/lib/booking/testing/email-kit");
  return { queueNotice: async (_tx: unknown, notice: Record<string, unknown>) => void step.notices.push(notice) };
});
vi.mock("@/lib/payments/own", () => ({ ownPaymentOn: () => undefined }));

import { schema } from "@/db";
import { whenFor } from "@/lib/booking/emails";
import { answers, freshStep, german, step, taken } from "@/lib/booking/testing/email-kit";
import { APP_NAME } from "@/lib/home/app-name";
import { momentWritten } from "@/lib/moment-written";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { writeCallReminders, writeRequestReminders } from "./reminders";
import { unsubscribeUrl } from "./unsubscribe";

const NOW = new Date("2026-12-19T18:15:00Z");
const SITE = "https://app.example.test";
// The site's address, before anything is written: the expected emails below are put together while this file is read.
process.env.BETTER_AUTH_URL = `${SITE}/`;
const JOIN = `${SITE}/calls/call1`;

type Kept = "en" | "de" | null;
const NEW_YORK = { timeZone: "America/New_York" };
const LOS_ANGELES = { timeZone: "America/Los_Angeles" };
const person = (id: string, name: string, email: string, zone: { timeZone: string }, language: Kept) => ({ id, name, email, ...zone, language, reminderEmails: true, closedAt: null, pausedAt: null, unsubscribeToken: `tokenOf_${id}_0123456789abcdef` });
/** Sam, the customer, reads New York time; Maya, the host, Los Angeles time. Her page says "Maya Lopez". */
const sam = (language: Kept) => person("c1", "Sam Reed", "sam@example.test", NEW_YORK, language);
const maya = (language: Kept) => person("h1", "Maya L", "maya@example.test", LOS_ANGELES, language);

const enEnd = (who: { id: string; unsubscribeToken: string }) => `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${unsubscribeUrl(who)}`;
const deEnd = (who: { id: string; unsubscribeToken: string }) => `—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}\n${unsubscribeUrl(who)} schaltet Erinnerungen ab.`;

/** The three reminders, by how long before the start they are written. */
const BEFORE = { day: 24 * 60 - 10, hour: 45, open: 3 } as const;
const startOf = (kind: keyof typeof BEFORE) => new Date(NOW.getTime() + BEFORE[kind] * 60_000);

type Setting = { payment?: { kind: string; status: string; bookedCents: number } | null; people?: "both" | "customer" | "host"; displayName?: string | null };
async function reminded(kind: keyof typeof BEFORE, languages: { customer: Kept; host: Kept }, setting: Setting = {}) {
  const startsAt = startOf(kind);
  const call = { id: "call1", hostId: "h1", customerId: "c1", startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60_000) };
  answers(schema.calls, [{ call, payment: setting.payment === undefined ? { kind: "card", status: "held", bookedCents: 5000 } : setting.payment, source: "customer", payBy: null, moves: 0 }]);
  answers(schema.emailOutbox, []);
  const both = [maya(languages.host), sam(languages.customer)];
  answers(schema.user, setting.people === "customer" ? [both[1]] : setting.people === "host" ? [both[0]] : both);
  answers(schema.hostProfiles, [{ displayName: setting.displayName === undefined ? "Maya Lopez" : setting.displayName }]);
  await writeCallReminders(NOW);
  const { emails } = taken();
  const of = (to: string) => emails.filter((email) => email.to === to).map((email) => [email.subject, email.body]);
  return { customer: of("sam@example.test"), host: of("maya@example.test") };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  freshStep();
  set.open = ["de"];
  german.terms = true;
});

const PAID_EN = "You pay for the time Maya Lopez is in the call during the booked time (up to $50.00), including time they spend waiting for you inside it; the 5 minutes before the start are not counted.";
const PAID_DE = "Du zahlst (bis zu $50.00) für die Zeit, in der Maya Lopez während der gebuchten Zeit im Anruf ist, auch wenn dort auf dich gewartet wird; die 5 Minuten vor dem Beginn zählen nicht.";

describe("the reminders before a call", () => {
  for (const kind of ["day", "hour", "open"] as const) {
    const start = startOf(kind);
    const samEn = whenFor(NEW_YORK, start);
    const mayaEn = whenFor(LOS_ANGELES, start);
    const samDe = momentWritten(NEW_YORK, "de", start);
    const mayaDe = momentWritten(LOS_ANGELES, "de", start);
    const english = {
      day: { customer: ["Tomorrow: your call with Maya Lopez", `A reminder: your 30-minute call with Maya Lopez is at ${samEn}. ${PAID_EN}`], host: ["Tomorrow: your call with Sam Reed", `A reminder: your 30-minute call with Sam Reed is at ${mayaEn}.`] },
      hour: { customer: ["You have a call with Maya Lopez today at 2:00 PM EST", `A reminder: your 30-minute call with Maya Lopez is at ${samEn}. ${PAID_EN}`], host: ["You have a call with Sam Reed today at 11:00 AM PST", `A reminder: your 30-minute call with Sam Reed is at ${mayaEn}.`] },
      open: {
        customer: ["Your room is open: call with Maya Lopez", `The room for your 30-minute call with Maya Lopez is open now. The call starts at ${samEn}. ${PAID_EN}`],
        host: ["Your room is open: call with Sam Reed", `The room for your 30-minute call with Sam Reed is open now. The call starts at ${mayaEn}.`],
      },
    }[kind];
    const germanSaid = {
      day: { customer: ["Morgen: dein Anruf mit Maya Lopez", `Zur Erinnerung: Am ${samDe} ist dein Anruf mit Maya Lopez (30 Minuten). ${PAID_DE}`], host: ["Morgen: dein Anruf mit Sam Reed", `Zur Erinnerung: Am ${mayaDe} ist dein Anruf mit Sam Reed (30 Minuten).`] },
      hour: {
        customer: [`Heute um ${momentWritten(NEW_YORK, "de", start, { day: "none" })} hast du einen Anruf mit Maya Lopez`, `Zur Erinnerung: Am ${samDe} ist dein Anruf mit Maya Lopez (30 Minuten). ${PAID_DE}`],
        host: [`Heute um ${momentWritten(LOS_ANGELES, "de", start, { day: "none" })} hast du einen Anruf mit Sam Reed`, `Zur Erinnerung: Am ${mayaDe} ist dein Anruf mit Sam Reed (30 Minuten).`],
      },
      open: {
        customer: ["Dein Raum ist offen: Anruf mit Maya Lopez", `Der Anruf beginnt am ${samDe}. Der Raum für deinen Anruf mit Maya Lopez (30 Minuten) ist jetzt offen. ${PAID_DE}`],
        host: ["Dein Raum ist offen: Anruf mit Sam Reed", `Der Anruf beginnt am ${mayaDe}. Der Raum für deinen Anruf mit Sam Reed (30 Minuten) ist jetzt offen.`],
      },
    }[kind];
    const enBody = (name: string, lead: string, who: { id: string; unsubscribeToken: string }) => [`Hi ${name},`, "", lead, "", `Join here: ${JOIN}`, "", enEnd(who)].join("\n");
    const deBody = (name: string, lead: string, who: { id: string; unsubscribeToken: string }) => [`Hallo ${name},`, "", lead, "", `Hier geht es hinein: ${JOIN}`, "", deEnd(who)].join("\n");
    const EN = { customer: [[english.customer[0], enBody("Sam Reed", english.customer[1], sam(null))]], host: [[english.host[0], enBody("Maya L", english.host[1], maya(null))]] };
    const DE = { customer: [[germanSaid.customer[0], deBody("Sam Reed", germanSaid.customer[1], sam(null))]], host: [[germanSaid.host[0], deBody("Maya L", germanSaid.host[1], maya(null))]] };

    describe(`the "${kind}" reminder`, () => {
      it("two English receivers: to the letter what it was", async () => {
        for (const kept of [null, "en"] as const) expect(await reminded(kind, { customer: kept, host: kept })).toEqual(EN);
      });
      it("a German customer and an English host: each in their own language", async () => {
        expect(await reminded(kind, { customer: "de", host: null })).toEqual({ customer: DE.customer, host: EN.host });
      });
      it("an English customer and a German host: each in their own language", async () => {
        expect(await reminded(kind, { customer: "en", host: "de" })).toEqual({ customer: EN.customer, host: DE.host });
      });
    });
  }

  it("one reminder whole, as it has always been written", async () => {
    const { host } = await reminded("hour", { customer: null, host: null });
    expect(host).toEqual([
      [
        "You have a call with Sam Reed today at 11:00 AM PST",
        `Hi Maya L,\n\nA reminder: your 30-minute call with Sam Reed is at Saturday, December 19 at 11:00 AM PST.\n\nJoin here: https://app.example.test/calls/call1\n\n—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${unsubscribeUrl(maya(null))}`,
      ],
    ]);
  });

  it("a member's call says nothing about paying, in either language", async () => {
    for (const customer of [null, "de"] as const) {
      const written = await reminded("day", { customer, host: null }, { payment: { kind: "member", status: "held", bookedCents: 5000 } });
      expect(written.customer[0][1]).not.toContain(customer === "de" ? "Du zahlst" : "You pay");
    }
  });

  it("where the other person has no name to write, the stand-in follows the sentence's language", async () => {
    // Only the customer's row is found, and her page has no name: "your host".
    const english = await reminded("hour", { customer: null, host: null }, { people: "customer", displayName: null });
    expect(english.customer[0][0]).toBe("You have a call with your host today at 2:00 PM EST");
    expect(english.customer[0][1]).toContain("A reminder: your 30-minute call with your host is at Saturday, December 19 at 2:00 PM EST. You pay for the time your host is in the call during the booked time (up to $50.00)");
    const germanOne = await reminded("hour", { customer: "de", host: null }, { people: "customer", displayName: null });
    expect(germanOne.customer[0][0]).toBe(`Heute um ${momentWritten(NEW_YORK, "de", startOf("hour"), { day: "none" })} hast du einen Anruf mit deine Gastgeberin`);
    expect(germanOne.customer[0][1]).toContain("ist dein Anruf mit deine Gastgeberin (30 Minuten). Du zahlst (bis zu $50.00) für die Zeit, in der deine Gastgeberin während");
    // Only the host's row is found: "your customer".
    const toHost = await reminded("day", { customer: null, host: null }, { people: "host" });
    expect(toHost.host[0][0]).toBe("Tomorrow: your call with your customer");
    const toGermanHost = await reminded("day", { customer: null, host: "de" }, { people: "host" });
    expect(toGermanHost.host[0][0]).toBe("Morgen: dein Anruf mit dein Kunde");
  });

  it("a round of translating that left the \"-terms\" area out: what the call charges is English whole, beside the German reminder", async () => {
    german.terms = false;
    const written = await reminded("day", { customer: "de", host: null });
    expect(written.customer[0][1]).toContain(`(30 Minuten). ${PAID_EN}\n`);
  });

  it("a language the founder has not opened is not written in", async () => {
    set.open = [];
    const written = await reminded("open", { customer: "de", host: "de" });
    expect(written.customer[0][0]).toBe("Your room is open: call with Maya Lopez");
    expect(written.host[0][0]).toBe("Your room is open: call with Sam Reed");
  });

  it("the notifications for phones are asked for as before: the kind of reminder, never words", async () => {
    await reminded("hour", { customer: "de", host: null });
    expect(step.notices.map((notice) => [notice.to, notice.kind, notice.variant, notice.key])).toEqual([
      ["h1", "reminder", "hour", "reminder:call1:h1:hour"],
      ["c1", "reminder", "hour", "reminder:call1:c1:hour"],
    ]);
  });
});

describe("the reminder to a host whose waiting request runs out soon", () => {
  const START = new Date("2026-12-21T19:00:00Z");
  const BY = new Date(NOW.getTime() + 90 * 60_000);
  const expiring = async (language: Kept) => {
    answers(schema.bookings, [{ booking: { id: "b1", lengthMinutes: 30, startsAt: START, respondBy: BY }, host: maya(language) }]);
    answers(schema.emailOutbox, []);
    await writeRequestReminders(NOW);
    return taken().emails.map((email) => [email.to, email.subject, email.body]);
  };

  it("an English host: to the letter what it was", async () => {
    for (const kept of [null, "en"] as const) {
      expect(await expiring(kept)).toEqual([
        [
          "maya@example.test",
          "A request for a call runs out soon",
          `Hi Maya L,\n\nA request for a 30-minute call on Monday, December 21 at 11:00 AM PST needs your answer by Saturday, December 19 at 11:45 AM PST. If you do not answer by then, it ends by itself.\n\nhttps://app.example.test/host/requests\n\n${enEnd(maya(null))}`,
        ],
      ]);
    }
  });

  it("a German host: her sentence, with both moments where it has them, written the German way", async () => {
    expect(await expiring("de")).toEqual([
      [
        "maya@example.test",
        "Eine Anfrage läuft bald ab",
        `Hallo Maya L,\n\nBis ${momentWritten(LOS_ANGELES, "de", BY)} braucht eine Anfrage für einen Anruf am ${momentWritten(LOS_ANGELES, "de", START)} (30 Minuten) deine Antwort. Antwortest du bis dahin nicht, endet sie von selbst.\n\nhttps://app.example.test/host/requests\n\n${deEnd(maya(null))}`,
      ],
    ]);
  });

  it("with the \"-terms\" area left out, the deadline's sentence is English whole: both moments too", async () => {
    german.terms = false;
    const [[, subject, body]] = await expiring("de");
    expect(subject).toBe("Eine Anfrage läuft bald ab");
    expect(body).toContain("\n\nA request for a 30-minute call on Monday, December 21 at 11:00 AM PST needs your answer by Saturday, December 19 at 11:45 AM PST. If you do not answer by then, it ends by itself.\n\n");
    expect(body.startsWith("Hallo Maya L,")).toBe(true);
  });
});
