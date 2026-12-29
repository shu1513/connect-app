import { beforeEach, describe, expect, it, vi } from "vitest";

// Plan 171, part 5, piece 5h: where an email about money to a host is WRITTEN, the language is that of the host who
// receives it, read beside her address. The founder who lowered a price, Stripe's news and the always-on helper
// have no say in it. The database, Stripe and the outbox are stood in for; the words are made-up German.

// (Made before the stand-ins below, which are set up ahead of everything else in the file.)
const { rows, step } = vi.hoisted(() => {
  /** What each read of the database answers, in the order the code asks. */
  const rows: unknown[][] = [];
  /** A read or a write as the code chains it: whatever is called on it, awaiting it gives the next answer. */
  function asked() {
    const chain: Record<string, unknown> = {};
    for (const step of ["from", "where", "leftJoin", "innerJoin", "for", "values", "set", "onConflictDoNothing", "returning", "limit", "orderBy"]) chain[step] = () => chain;
    chain.then = (done: (found: unknown[]) => unknown, failed: (error: unknown) => unknown) => Promise.resolve(rows.shift() ?? []).then(done, failed);
    return chain;
  }
  return { rows, step: { select: () => asked(), insert: () => asked(), update: () => asked() } };
});
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => ({ db: { ...step, transaction: (work: (tx: typeof step) => unknown) => work({ ...step }) }, schema: await vi.importActual("@/db/schema") }));

// The founder's list of open languages, with the reader it was asked through.
const switches = vi.fn();
vi.mock("@/lib/safety/switches", () => ({ switches: (reader: unknown) => switches(reader) }));

// What is written: an email to the outbox, or a message with its email.
const queueEmail = vi.fn();
vi.mock("@/lib/email", () => ({ queueEmail: (...given: unknown[]) => queueEmail(...given), errorSummary: (error: unknown) => String(error) }));
const tell = vi.fn();
vi.mock("@/lib/messages/messages", () => ({ tell: (...given: unknown[]) => tell(...given) }));

// Stripe's answer about one payment to a bank.
const payout = vi.fn();
vi.mock("./stripe", () => ({ stripe: () => ({ payouts: { retrieve: (...given: unknown[]) => payout(...given) } }) }));

// What the helper's round asks the books for.
vi.mock("./collect", () => ({
  hostsWithDatedShares: async () => ["h1"],
  unsentEarnings: async () => [{ heldBack: null, shareCents: 4000, payment: { sellerCountry: null } }],
  wouldCollect: () => ({}),
}));

// Made-up German for a few sentences of each area these emails read; every other sentence still waits in English.
vi.mock("@/lib/words", async (actual) => {
  const real = await actual<typeof import("@/lib/words")>();
  const { translated } = await import("@/lib/home/translated");
  const german: Record<string, (english: never) => Record<string, readonly [string, string]>> = {
    "payout-email": (english: { cameBackSubject: string; waitingSubject: string; waiting: string; reasons: { account_closed: string } }) => ({
      cameBackSubject: [english.cameBackSubject, "Eine Zahlung an deine Bank kam zurück"],
      waitingSubject: [english.waitingSubject, "Bei {app} warten {amount} auf dich"],
      waiting: [english.waiting, "Bei {app} warten {amount} auf dich. Melde dich an und hole sie ab:"],
      "reasons.account_closed": [english.reasons.account_closed, "das Bankkonto ist geschlossen"],
    }),
    "payout-email-terms": (english: { topPriceSubject: string; cameBackWhy: string; writeToUs: string }) => ({
      topPriceSubject: [english.topPriceSubject, "{top} für 15 Minuten: dein neuer Preis bei {app}"],
      cameBackWhy: [english.cameBackWhy, "Stripe nennt als Grund: {reason}. Deine Bank hat die {amount} zurückgeschickt."],
      writeToUs: [english.writeToUs, "Schreib uns an {supportEmail}, wir helfen dir."],
    }),
    "email-frame": (english: { hi: string; footer: string; stopReminders: string }) => ({
      hi: [english.hi, "Hallo {name},"],
      footer: [english.footer, "Fragen an {supportEmail} · {app}"],
      stopReminders: [english.stopReminders, "{url} schaltet Erinnerungen ab."],
    }),
  };
  return { ...real, wordsIn: (language: string, area: string, english: unknown) => (language === "de" && german[area] ? translated(english, german[area](english as never)) : english) };
});

import { queueTopPriceEmail } from "@/lib/profiles/emails";
import { APP_NAME } from "@/lib/home/app-name";
import { unsubscribeUrl } from "@/lib/notifications/unsubscribe";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { writeEarningsReminders } from "./earnings-reminders";
import { payoutCameBack } from "./payout-came-back";
import { payoutCameBackWords } from "./payout-came-back-words";
import { topPriceEmail } from "@/lib/profiles/top-price-email";
import { earningsReminderWords } from "./uncollected-words";

beforeEach(() => {
  rows.length = 0;
  switches.mockReset().mockResolvedValue({ openLanguages: ["de"] });
  queueEmail.mockReset().mockResolvedValue(true);
  tell.mockReset().mockResolvedValue(true);
  payout.mockReset().mockResolvedValue({ id: "po_1", status: "failed", amount: 3975, currency: "usd", original_payout: null, type: "bank_account", failure_code: "account_closed" });
});

describe("her price came down with her top price: the founder pressed, the host receives", () => {
  const change = { userId: "h1", topPricePer15Cents: 150_000, priceWas: 200_000 };

  it("a German host is written to in German, with the founder's list asked through the same database step", async () => {
    rows.push([{ name: "Hana", email: "hana@example.test", closedAt: null, language: "de" }]);
    expect(await queueTopPriceEmail(step as never, change)).toBe(true);
    const [reader, email] = queueEmail.mock.calls[0];
    // (The step of this one piece of work: a copy of the stand-in, new for each piece as a real step is.)
    expect(reader).toEqual(step);
    expect(switches).toHaveBeenCalledWith(step);
    expect(email.to).toBe("hana@example.test");
    expect(email.subject).toBe(`$1,500.00 für 15 Minuten: dein neuer Preis bei ${APP_NAME}`);
    expect(email.text.startsWith("Hallo Hana,\n\n")).toBe(true);
    expect(email.text.endsWith(`\n\n—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`)).toBe(true);
    // A sentence with no German yet is English whole, with its amounts.
    expect(email.text).toContain("Your price was $2,000.00 per 15 minutes, which is more than that, so we have set it to $1,500.00.");
  });

  it("an English host, one with no language kept, and one whose language is closed: English to the letter", async () => {
    const english = topPriceEmail({ name: "Hana" }, change, "http://localhost:3000");
    for (const language of ["en", null, "fr"]) {
      rows.push([{ name: "Hana", email: "hana@example.test", closedAt: null, language }]);
      await queueTopPriceEmail(step as never, change);
      const email = queueEmail.mock.calls.at(-1)![1];
      expect({ subject: email.subject, text: email.text }, String(language)).toEqual(english);
    }
    switches.mockResolvedValue({ openLanguages: [] });
    rows.push([{ name: "Hana", email: "hana@example.test", closedAt: null, language: "de" }]);
    // (Another step: one step asks the founder's list once, and keeps what it read.)
    await queueTopPriceEmail({ ...step } as never, change);
    expect(queueEmail.mock.calls.at(-1)![1].subject).toBe(english.subject);
  });
});

describe("her bank sent a payment back: Stripe's news, the host receives", () => {
  /** The account's host, the lock on her row, the new line, and her row with her language. */
  const found = (host: Record<string, unknown>) => rows.push([{ hostId: "h1", country: "US" }], [], [{ id: "line1" }], [{ id: "h1", email: "maya@example.test", closedAt: null, removedAt: null, ...host }]);

  it("a host in Hungary reads the forints her bank sent back, not a hundred times as many (plans/182, part 1)", async () => {
    // Stripe counts a forint payment in hundredths: 5,000 forints are 500000.
    payout.mockResolvedValue({ id: "po_1", status: "failed", amount: 500_000, currency: "huf", original_payout: null, type: "bank_account", failure_code: "account_closed" });
    // (The account stands as one of the United States here: an account in Hungary is paid in the host's own name
    // since plans/189, and a payment that comes back there is the collection's own watch's. The amount's writing is the point.)
    rows.push([{ hostId: "h1", country: "US" }], [], [{ id: "line1" }], [{ id: "h1", email: "maya@example.test", closedAt: null, removedAt: null, language: "en" }]);
    expect(await payoutCameBack("acct_1", "po_1")).toBe("written");
    const told = tell.mock.calls[0][1];
    expect(told.text).toContain("HUF 5,000.00");
    expect(told.text).not.toContain("500,000");
  });

  it("a German host gets the message and its email in German, and the message is told its language", async () => {
    found({ language: "de" });
    expect(await payoutCameBack("acct_1", "po_1")).toBe("written");
    const [reader, told] = tell.mock.calls[0];
    // (The step of this one piece of work: a copy of the stand-in, new for each piece as a real step is.)
    expect(reader).toEqual(step);
    expect(told).toMatchObject({ to: { id: "h1", email: "maya@example.test" }, key: "payout-came-back:line1", path: "/host", language: "de" });
    expect(told.subject).toBe("Eine Zahlung an deine Bank kam zurück");
    expect(told.text.startsWith("Stripe nennt als Grund: das Bankkonto ist geschlossen. Deine Bank hat die $39.75 zurückgeschickt.\n\n")).toBe(true);
    expect(queueEmail).not.toHaveBeenCalled();
  });

  it("a German host who can no longer sign in gets the email alone, with the last lines in German", async () => {
    found({ language: "de", closedAt: new Date("2026-12-01T00:00:00Z") });
    await payoutCameBack("acct_1", "po_1");
    expect(tell).not.toHaveBeenCalled();
    const email = queueEmail.mock.calls[0][1];
    expect(email.subject).toBe("Eine Zahlung an deine Bank kam zurück");
    expect(email.text).toBe(`Stripe nennt als Grund: das Bankkonto ist geschlossen. Deine Bank hat die $39.75 zurückgeschickt.\n\nSchreib uns an ${SUPPORT_EMAIL}, wir helfen dir.\n\n—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`);
  });

  it("an English host: the words and the last lines to the letter, and the message is told English", async () => {
    const english = payoutCameBackWords({ amount: "$39.75", failureCode: "account_closed", supportEmail: SUPPORT_EMAIL });
    found({ language: null });
    await payoutCameBack("acct_1", "po_1");
    expect(tell.mock.calls[0][1]).toMatchObject({ ...english, language: "en" });
    found({ language: "en", closedAt: new Date("2026-12-01T00:00:00Z") });
    await payoutCameBack("acct_1", "po_1");
    const gone = payoutCameBackWords({ amount: "$39.75", failureCode: "account_closed", cannotSignIn: true, supportEmail: SUPPORT_EMAIL });
    expect(queueEmail.mock.calls[0][1]).toMatchObject({ subject: gone.subject, text: `${gone.text}\n\n—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}` });
    // Nobody's language is English or none: the founder's list was never read.
    expect(switches).not.toHaveBeenCalled();
  });
});

describe("the reminder that earnings wait: the helper's round, each host in her own language", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  const host = (language: string | null) => ({ id: "h1", name: "Tom", email: "tom@example.test", hostLastActiveAt: new Date(now.getTime() - 31 * 24 * 3_600_000), unsubscribeToken: "tok_123456789012345678901234", reminderEmails: true, closedAt: null, language });

  it("a German host's reminder is German, with how to stop reminders in German under it", async () => {
    rows.push([host("de")], []);
    expect(await writeEarningsReminders(now)).toBe(1);
    const email = queueEmail.mock.calls[0][1];
    expect(email.to).toBe("tom@example.test");
    expect(email.subject).toBe(`Bei ${APP_NAME} warten $40.00 auf dich`);
    expect(email.text.startsWith(`Hallo Tom,\n\nBei ${APP_NAME} warten $40.00 auf dich. Melde dich an und hole sie ab:\nhttp://localhost:3000/host\n\n`)).toBe(true);
    expect(email.text.endsWith(`\n\n—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}\n${unsubscribeUrl(host("de"))} schaltet Erinnerungen ab.`)).toBe(true);
  });

  it("an English host's reminder is to the letter what it was", async () => {
    rows.push([host(null)], []);
    await writeEarningsReminders(now);
    const email = queueEmail.mock.calls[0][1];
    const english = earningsReminderWords({ name: "Tom", amount: "$40.00", link: "http://localhost:3000/host" });
    expect(email.subject).toBe(english.subject);
    expect(email.text).toBe(`${english.text}\n\n—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${unsubscribeUrl(host(null))}`);
  });
});
