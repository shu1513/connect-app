import { beforeEach, describe, expect, it, vi } from "vitest";

/** The database step is stood in for: each write is kept in `written` with its table's name; `conflict` makes a write find its key taken. */
const written: Array<{ table: string; values: Record<string, unknown> }> = [];
let conflict: string[] = [];

vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

// A German receiver's frame, made up (no language has a translation of it yet): what `emailFrame("de")` will read once there is one.
vi.mock("@/lib/email-frame", async () => {
  const { EMAIL_FRAME, emailFrameIn } = await vi.importActual<typeof import("@/lib/email-frame-words")>("@/lib/email-frame-words");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = translated(EMAIL_FRAME, {
    readInApp: [EMAIL_FRAME.readInApp, "In der App lesen:"],
    linkWords: [EMAIL_FRAME.linkWords, "{words} →"],
    everyMessage: [EMAIL_FRAME.everyMessage, "Unter „{messages}“ stehen alle Nachrichten von {app}:"],
  });
  return { emailFrame: (language: string) => (language === "de" ? emailFrameIn(german, "de", { said: "Nachrichten", english: "Messages" }) : emailFrameIn(EMAIL_FRAME, "en")) };
});

import { schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";
import { tell, type Telling } from "./messages";

const tx = {
  insert: (table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      const name = table === schema.messages ? "messages" : table === schema.emailOutbox ? "email" : "?";
      const taken = conflict.includes(name);
      if (!taken) written.push({ table: name, values });
      return { onConflictDoNothing: () => ({ returning: async () => (taken ? [] : [{ id: "made" }]) }) };
    },
  }),
} as never;

const TO = { id: "u1", email: "Sam@Example.test " };
const told = async (more: Partial<Telling> = {}) => {
  const now = await tell(tx, { to: TO, key: "kept-time:k1:kept", subject: "Maya Lopez kept a time for you", text: "The words of the message.", ...more });
  return { now, message: written.find((one) => one.table === "messages")?.values, email: written.find((one) => one.table === "email")?.values };
};

beforeEach(() => {
  written.length = 0;
  conflict = [];
  process.env.BETTER_AUTH_URL = "https://app.example.test/";
});

describe("a message from the app and its email, for a caller that names no language: English to the letter, as before", () => {
  it("with a page: the words, \"Read it in the app:\" over the link, and where every message can be read", async () => {
    const { now, message, email } = await told({ path: "/calls/c1" });
    expect(now).toBe(true);
    expect(message).toEqual({ userId: "u1", subject: "Maya Lopez kept a time for you", body: "The words of the message.", path: "/calls/c1", key: "kept-time:k1:kept" });
    expect(email?.subject).toBe("Maya Lopez kept a time for you");
    expect(email?.body).toBe(`The words of the message.\n\nRead it in the app:\nhttps://app.example.test/calls/c1\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n`);
    expect([email?.to, email?.dedupeKey, email?.facts]).toEqual(["sam@example.test", "kept-time:k1:kept", null]);
  });

  it("without a page: only where every message can be read", async () => {
    for (const more of [{}, { path: null }]) {
      written.length = 0;
      const { email, message } = await told(more);
      expect(email?.body).toBe(`The words of the message.\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n`);
      expect(message?.path).toBeNull();
    }
  });

  it("the email's own words for the link, and its own last lines", async () => {
    const { email, message } = await told({ path: "/@maya", emailLinkWords: "See Maya's calendar", emailEnd: `Stop telling me about Maya:\nhttps://stop.example/x\n\n${APP_NAME} · 1 Main St, Springfield` });
    expect(email?.body).toBe(
      `The words of the message.\n\nSee Maya's calendar:\nhttps://app.example.test/@maya\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n\nStop telling me about Maya:\nhttps://stop.example/x\n\n${APP_NAME} · 1 Main St, Springfield\n`,
    );
    // The message in the app carries none of the email's own lines.
    expect(message?.body).toBe("The words of the message.");
    written.length = 0;
    expect((await told({ emailEnd: "The last line." })).email?.body).toBe(`The words of the message.\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n\nThe last line.\n`);
  });

  it("naming English is the same as naming nothing", async () => {
    const plain = (await told({ path: "/calls/c1", emailLinkWords: "Open the call" })).email?.body;
    written.length = 0;
    expect((await told({ path: "/calls/c1", emailLinkWords: "Open the call", language: "en" })).email?.body).toBe(plain);
  });

  it("what goes with the email is handed on, and \"no email\" writes the message alone", async () => {
    const until = new Date("2026-12-01T10:00:00Z");
    const { email } = await told({ path: "/calls/c1", calendarFile: "BEGIN:VCALENDAR", emailHeaders: { "List-Unsubscribe": "<x>" }, emailExpiresAt: until });
    expect([email?.calendarFile, email?.headers, email?.expiresAt]).toEqual(["BEGIN:VCALENDAR", '{"List-Unsubscribe":"<x>"}', until]);
    written.length = 0;
    const alone = await told({ path: "/calls/c1", noEmail: true });
    expect([alone.now, alone.email, alone.message?.body]).toEqual([true, undefined, "The words of the message."]);
  });

  it("a key written before writes nothing; a message without its email is a fault", async () => {
    conflict = ["messages", "email"];
    expect((await told({ path: "/calls/c1" })).now).toBe(false);
    conflict = ["email"];
    await expect(told({ path: "/calls/c1" })).rejects.toThrow('The message and the email under the key "kept-time:k1:kept" are not a pair.');
    await expect(told({ path: "calls/c1" })).rejects.toThrow('A message\'s link must be a page of the app, not "calls/c1".');
  });
});

describe("a message for a German receiver, caused by an English sender", () => {
  const german = { language: "de" as const, subject: "Maya Lopez hat eine Zeit für dich freigehalten", text: "Die Worte der Nachricht." };

  it("the email's own two lines are in the receiver's language, around the words the caller wrote in it", async () => {
    const { email, message } = await told({ ...german, path: "/calls/c1" });
    expect(email?.subject).toBe("Maya Lopez hat eine Zeit für dich freigehalten");
    expect(email?.body).toBe(`Die Worte der Nachricht.\n\nIn der App lesen:\nhttps://app.example.test/calls/c1\n\nUnter „Nachrichten“ stehen alle Nachrichten von ${APP_NAME}:\nhttps://app.example.test/messages?with=app\n`);
    expect(email?.body).not.toMatch(/Read it in the app|You can read every message/);
    // The message kept in the app is the caller's words, as written: nothing is added to it and nothing rewritten.
    expect(message).toEqual({ userId: "u1", subject: german.subject, body: german.text, path: "/calls/c1", key: "kept-time:k1:kept" });
  });

  it("the email's own words for the link stand where the translator put them, and its last lines stay as handed over", async () => {
    const { email } = await told({ ...german, path: "/@maya", emailLinkWords: "Mayas Kalender ansehen", emailEnd: `Nichts mehr über Maya:\nhttps://stop.example/x\n\n${APP_NAME} · 1 Main St, Springfield` });
    expect(email?.body).toBe(
      `Die Worte der Nachricht.\n\nMayas Kalender ansehen →\nhttps://app.example.test/@maya\n\nUnter „Nachrichten“ stehen alle Nachrichten von ${APP_NAME}:\nhttps://app.example.test/messages?with=app\n\nNichts mehr über Maya:\nhttps://stop.example/x\n\n${APP_NAME} · 1 Main St, Springfield\n`,
    );
  });
});
