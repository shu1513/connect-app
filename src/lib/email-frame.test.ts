import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file `reminderFooter` lives in opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { APP_NAME } from "./home/app-name";
import { FRAME_WORDS } from "./home/frame-words";
import { sentencesOf, shownWaiting, translated } from "./home/translated";
import { faultsOfEnglish } from "./home/translation-rules";
import { reminderFooter, unsubscribeUrl } from "./notifications/unsubscribe";
import { SUPPORT_EMAIL } from "./terms";
import { EMAIL_FRAME, emailFrameIn } from "./email-frame-words";
import { emailFrame } from "./email-frame";
import { AREAS, words } from "@/words/areas";

const english = emailFrameIn(EMAIL_FRAME, "en");
const FOLLOW = { address: "1 Main St, Springfield, IL 62701", hostName: "Maya Lopez", choosePage: "https://app.example.test/following", stopUrl: "https://app.example.test/unsubscribe?token=tok&what=follows" };

describe("the frame of an email, in English: to the letter what each email wrote by itself", () => {
  it("the greeting", () => {
    // `Hi ${name},` in about 70 places; "Hello," in the last email after an account was deleted.
    expect(english.hi("Sam Park")).toBe("Hi Sam Park,");
    expect(english.hello()).toBe("Hello,");
  });

  it("the plain end: a dash, the app's name and where to write", () => {
    // `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}` (bookings, contributions, earnings, profile decisions, deleting, …).
    expect(english.footer()).toBe(`—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`);
    expect(english.footer("help@example.test")).toBe(`—\n${APP_NAME} · questions: help@example.test`);
    expect(emailFrameIn(EMAIL_FRAME, "en").footer()).toBe("—\nCreator Blvd · questions: " + SUPPORT_EMAIL);
  });

  it("a reminder's end: the same, and how to stop reminder emails", () => {
    // `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${unsubscribeUrl(person)}`
    const person = { id: "u1", unsubscribeToken: "tok_123456789012345678901234" };
    const url = unsubscribeUrl(person);
    expect(english.reminderFooter(url)).toBe(`—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${url}`);
    // The function every reminder calls: unchanged for a caller that names no language, and for English.
    expect(reminderFooter(person)).toBe(`—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${url}`);
    expect(reminderFooter(person, "en")).toBe(reminderFooter(person));
    expect(reminderFooter({ id: "u1", unsubscribeToken: null })).toBe(`—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}\nTo stop reminder emails: ${unsubscribeUrl({ id: "u1", unsubscribeToken: null })}`);
    expect(url.endsWith("/unsubscribe?token=tok_123456789012345678901234")).toBe(true);
  });

  it("the end of an email about a host someone follows: four lines, with the postal address as it is set", () => {
    // What `footer` in src/lib/follows/emails.ts writes.
    expect(english.followFooter(FOLLOW)).toBe(
      [
        "—",
        `${APP_NAME} · 1 Main St, Springfield, IL 62701 · questions: ${SUPPORT_EMAIL}`,
        "You get this email because you follow Maya Lopez and asked for it. To choose your emails for each host: https://app.example.test/following",
        "To stop all emails about hosts you follow: https://app.example.test/unsubscribe?token=tok&what=follows",
      ].join("\n"),
    );
  });

  it("the two lines an email adds under a message from the app", () => {
    // `${emailLinkWords ?? "Read it in the app"}:` and `You can read every message from ${APP_NAME} under "Messages" in the app:`
    expect(english.linkLine()).toBe("Read it in the app:");
    expect(english.linkLine(undefined)).toBe("Read it in the app:");
    expect(english.linkLine("See Maya's calendar")).toBe("See Maya's calendar:");
    expect(english.everyMessage()).toBe(`You can read every message from ${APP_NAME} under "Messages" in the app:`);
  });

  it("the server's own reader gives the same lines for English, and for a language with nothing translated yet", () => {
    for (const language of ["en", "de"] as const) {
      const frame = emailFrame(language);
      expect([frame.hi("Sam"), frame.hello(), frame.footer(), frame.reminderFooter("https://x.test/u"), frame.followFooter(FOLLOW), frame.linkLine(), frame.linkLine("See Maya's calendar"), frame.everyMessage()]).toEqual([
        english.hi("Sam"),
        english.hello(),
        english.footer(),
        english.reminderFooter("https://x.test/u"),
        english.followFooter(FOLLOW),
        english.linkLine(),
        english.linkLine("See Maya's calendar"),
        english.everyMessage(),
      ]);
    }
  });

  it("is one area of the server's list, and every English sentence is sound", () => {
    expect(AREAS["email-frame"]).toBe(EMAIL_FRAME);
    expect(words("en", "email-frame")).toBe(EMAIL_FRAME);
    expect(sentencesOf(EMAIL_FRAME)).toHaveLength(10);
    for (const { name, english: sentence } of sentencesOf(EMAIL_FRAME)) expect(faultsOfEnglish(sentence), name).toEqual([]);
  });
});

describe("the frame of an email for a German receiver (made-up translations, blanks in another order)", () => {
  const GERMAN = translated(EMAIL_FRAME, {
    hi: [EMAIL_FRAME.hi, "Hallo {name},"],
    hello: [EMAIL_FRAME.hello, "Guten Tag,"],
    footer: [EMAIL_FRAME.footer, "Fragen an {supportEmail} · {app}"],
    stopReminders: [EMAIL_FRAME.stopReminders, "{url} schaltet Erinnerungen ab."],
    followFooter: [EMAIL_FRAME.followFooter, "Fragen: {supportEmail} · {app} · {address}"],
    followWhy: [EMAIL_FRAME.followWhy, "Unter {url} wählst du deine E-Mails. Du bekommst diese, weil du {host} folgst."],
    followStop: [EMAIL_FRAME.followStop, "Alle E-Mails über Hosts abbestellen: {url}"],
    readInApp: [EMAIL_FRAME.readInApp, "In der App lesen:"],
    linkWords: [EMAIL_FRAME.linkWords, "{words} →"],
    everyMessage: [EMAIL_FRAME.everyMessage, "Unter „{messages}“ stehen alle Nachrichten von {app}:"],
  });
  const german = emailFrameIn(GERMAN, "de", { said: "Nachrichten", english: FRAME_WORDS.messages });

  it("every line is the German sentence, with what is put in where the translator placed it", () => {
    expect(german.hi("Sam Park")).toBe("Hallo Sam Park,");
    expect(german.hello()).toBe("Guten Tag,");
    expect(german.footer()).toBe(`—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`);
    expect(german.reminderFooter("https://x.test/u")).toBe(`—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}\nhttps://x.test/u schaltet Erinnerungen ab.`);
    expect(german.followFooter(FOLLOW)).toBe(
      ["—", `Fragen: ${SUPPORT_EMAIL} · ${APP_NAME} · 1 Main St, Springfield, IL 62701`, "Unter https://app.example.test/following wählst du deine E-Mails. Du bekommst diese, weil du Maya Lopez folgst.", "Alle E-Mails über Hosts abbestellen: https://app.example.test/unsubscribe?token=tok&what=follows"].join("\n"),
    );
    expect(german.linkLine()).toBe("In der App lesen:");
    expect(german.linkLine("Mayas Kalender ansehen")).toBe("Mayas Kalender ansehen →");
    expect(german.everyMessage()).toBe(`Unter „Nachrichten“ stehen alle Nachrichten von ${APP_NAME}:`);
  });

  it("the postal address is written as it is set, in every language", () => {
    expect(german.followFooter(FOLLOW)).toContain("1 Main St, Springfield, IL 62701");
  });

  it("a sentence that still waits for its translation is English whole: the page's name inside it too", () => {
    const half = translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"] });
    const frame = emailFrameIn(half, "de", { said: "Nachrichten", english: FRAME_WORDS.messages });
    expect(frame.hi("Sam")).toBe("Hallo Sam,");
    expect(frame.footer()).toBe(english.footer());
    expect(frame.everyMessage()).toBe(english.everyMessage());
    // A test server that marks what waits shows the mark, and the page's name stays English inside it.
    const marked = emailFrameIn(translated(EMAIL_FRAME, {}, true), "de", { said: "Nachrichten", english: FRAME_WORDS.messages });
    expect(marked.everyMessage()).toBe(shownWaiting(english.everyMessage()));
    expect(marked.hi("Sam")).toBe("‹Hi Sam,›");
  });

  it("a translation made from an older English sentence is not used", () => {
    const stale = translated(EMAIL_FRAME, { hi: ["Hello {name},", "Hallo {name},"] });
    expect(emailFrameIn(stale, "de").hi("Sam")).toBe("Hi Sam,");
  });
});
