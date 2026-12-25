import { describe, expect, it } from "vitest";
import { ENGLISH_NOTICE, isNoticeKind, NOTICE_CHANNELS, NOTICE_KINDS, NOTICE_OVER, noticeWords, PHONE_NOTICE, REMINDER_VARIANTS, wroteOpened, type NoticeSaid } from "./phone-words";
import { APP_NAME } from "@/lib/home/app-name";
import { PHONE_NOTICE_APP_WORDS } from "@/lib/home/phone-notice-app-words";
import { blanksOf } from "@/lib/home/say";
import { translated } from "@/lib/home/translated";
import { AREAS, words as wordsOf } from "@/words/areas";

/** Every sentence there is: each kind's, each of a reminder's three, and a time that opened. */
const everySentence = () =>
  [...NOTICE_KINDS.map((kind) => noticeWords(kind)), ...REMINDER_VARIANTS.map((variant) => noticeWords("reminder", variant)), noticeWords("connect_wrote", "time_opened")].map((words) => `${words.title} ${words.body}`);

describe("what a notification on a phone says", () => {
  it("has a title and one sentence for every kind", () => {
    for (const kind of NOTICE_KINDS) {
      const words = noticeWords(kind);
      expect(words.title).toBe(APP_NAME);
      expect(words.body.trim().length).toBeGreaterThan(10);
      expect(words.body.endsWith(".")).toBe(true);
    }
  });

  it("gives nothing away on a locked screen: no amount, no email address, no length of a call, no name", () => {
    for (const said of everySentence()) {
      expect(said).not.toMatch(/[$@]/);
      expect(said).not.toMatch(/\d+ ?(minutes|hours|dollars)/i);
      // Nothing that could only come from the event itself: a sentence is the same for everyone.
      expect(said).not.toMatch(/\{|\}|undefined|null/);
    }
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    // What is written, and the two areas themselves (the apps carry one of them).
    const all = [...everySentence(), NOTICE_OVER, wroteOpened(), ...Object.values(PHONE_NOTICE), ...Object.values(PHONE_NOTICE_APP_WORDS)].join(" ").toLowerCase();
    for (const word of ["project", "contribution", "contribute", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });

  it("a reminder to check in says only that there is one: with whom is said in the app (plans/158)", () => {
    expect(noticeWords("check_in").body).toBe("You have a reminder.");
    expect(noticeWords("check_in").channel).toBeUndefined();
    // "She is available now" for someone who marked hours (plans/160): no name on a locked screen, and not urgent.
    expect(noticeWords("host_available").body).toBe("A host you asked about is available now.");
    expect(noticeWords("host_available").urgent).toBe(false);
  });

  it("only someone asking for a call now is urgent", () => {
    expect(NOTICE_KINDS.filter((kind) => noticeWords(kind).urgent)).toEqual(["now_request"]);
  });

  it("a new message says only that there is one, on a channel of its own; every other kind keeps the channels it had", () => {
    const words = noticeWords("new_message");
    expect(words.body).toBe("You have a new message.");
    expect(words.urgent).toBe(false);
    expect(words.channel).toBe("messages");
    expect(NOTICE_CHANNELS).toEqual({ urgent: "calls-now", ordinary: "your-calls", messages: "messages" });
    expect(NOTICE_KINDS.filter((kind) => noticeWords(kind).channel !== undefined)).toEqual(["new_message"]);
  });

  it("knows its own kinds, and nothing else passes for one", () => {
    expect(isNoticeKind("now_request")).toBe(true);
    for (const other of ["", "tip", "NOW_REQUEST", null, 1, undefined]) expect(isNoticeKind(other)).toBe(false);
  });

  it("a reminder says which it is, and an unknown one falls back to the plain sentence", () => {
    expect(REMINDER_VARIANTS.map((variant) => noticeWords("reminder", variant).body)).toEqual(["You have a call tomorrow.", "You have a call soon.", "The room for your call is open."]);
    expect(noticeWords("reminder", "something else").body).toBe("You have a call coming up.");
    expect(noticeWords("reminder").body).toBe("You have a call coming up.");
  });
});

/** What every notification said before there were languages (plans/171, part 5, piece 5l), written out here by hand. */
const BEFORE: Array<[kind: (typeof NOTICE_KINDS)[number], variant: string | null, body: string]> = [
  ["now_request", null, "Someone is asking for a call now."],
  ["requests_waiting", null, "You have a new request for a call."],
  ["request_expiring", null, "A request for a call runs out soon."],
  ["request_answered", null, "Your request for a call has an answer."],
  ["request_answered", "accepted", "Your request for a call has an answer."],
  ["reminder", null, "You have a call coming up."],
  ["reminder", "day", "You have a call tomorrow."],
  ["reminder", "hour", "You have a call soon."],
  ["reminder", "open", "The room for your call is open."],
  ["card_failed", null, "Your card needs your attention for one of your calls."],
  ["refund_asked", null, "A refund was asked for after one of your calls."],
  ["refund_answered", null, "Your refund request has an answer."],
  ["refund_decided", null, `A refund request on one of your calls was decided by ${APP_NAME}'s app.`],
  ["membership_needs_you", null, "A membership of yours needs your attention."],
  ["membership_needs_you", "pay", "A membership of yours needs your attention."],
  ["connect_wrote", null, `${APP_NAME} has written to you.`],
  ["connect_wrote", "kept", `${APP_NAME} has written to you.`],
  ["connect_wrote", "time_opened", "A time you asked about has opened."],
  ["kept_booked", null, "A time you kept was booked."],
  ["new_message", null, "You have a new message."],
  ["new_message", "7", "You have a new message."],
  ["check_in", null, "You have a reminder."],
  ["host_available", null, "A host you asked about is available now."],
  // A reminder's own variants mean nothing to another kind.
  ["host_available", "day", "A host you asked about is available now."],
  ["reminder", "time_opened", "You have a call coming up."],
];

describe("a notification in the language of the account it goes to (plans/171, part 5, piece 5l)", () => {
  it("English is to the letter what it was: handed no words, handed the English words, and from the area itself", () => {
    const fromArea: NoticeSaid = { notice: wordsOf("en", "phone-notice"), app: wordsOf("en", "phone-notice-app"), language: "en" };
    for (const [kind, variant, body] of BEFORE) {
      const how = { title: APP_NAME, body, urgent: kind === "now_request", ...(kind === "new_message" ? { channel: "messages" } : {}) };
      expect(noticeWords(kind, variant), `${kind} ${variant}`).toEqual(how);
      expect(noticeWords(kind, variant, ENGLISH_NOTICE), `${kind} ${variant}`).toEqual(how);
      expect(noticeWords(kind, variant, fromArea), `${kind} ${variant}`).toEqual(how);
    }
    expect(wroteOpened()).toBe(`${APP_NAME} has written to you. The message is in your email, and on your Messages page on the website.`);
    expect(NOTICE_OVER).toBe("That notification is no longer open.");
    // Every kind is in that list at least once.
    expect([...new Set(BEFORE.map(([kind]) => kind))].sort()).toEqual([...NOTICE_KINDS].sort());
  });

  it("the sentences are the areas' own, each standing once: the one the apps say too is read from their area", () => {
    expect(AREAS["phone-notice"]).toBe(PHONE_NOTICE);
    expect(AREAS["phone-notice-app"]).toBe(PHONE_NOTICE_APP_WORDS);
    expect(Object.values(PHONE_NOTICE)).not.toContain(PHONE_NOTICE_APP_WORDS.askingNow);
    expect(Object.values(PHONE_NOTICE)).not.toContain(PHONE_NOTICE_APP_WORDS.over);
    expect(new Set(Object.values(PHONE_NOTICE)).size).toBe(Object.values(PHONE_NOTICE).length);
    // 19 here and the two in the apps' area: the 21 sentences there were.
    expect(Object.keys(PHONE_NOTICE)).toHaveLength(19);
    // The only blank is the app's name.
    for (const sentence of Object.values(PHONE_NOTICE)) expect(blanksOf(sentence).filter((blank) => blank !== "app")).toEqual([]);
  });

  // A German account's words, made up (no language has a translation yet): another order, and the blank moved.
  const german: NoticeSaid = {
    notice: translated(PHONE_NOTICE, {
      requestsWaiting: [PHONE_NOTICE.requestsWaiting, "Eine neue Anfrage für ein Gespräch ist da."],
      reminderDay: [PHONE_NOTICE.reminderDay, "Morgen hast du ein Gespräch."],
      reminderOpen: [PHONE_NOTICE.reminderOpen, "Der Raum für dein Gespräch ist offen."],
      refundDecided: [PHONE_NOTICE.refundDecided, "Die App von {app} hat über eine Erstattung für eines deiner Gespräche entschieden."],
      connectWrote: [PHONE_NOTICE.connectWrote, "Du hast eine Nachricht von {app}."],
      timeOpened: [PHONE_NOTICE.timeOpened, "Eine Zeit, nach der du gefragt hast, ist frei geworden."],
      newMessage: [PHONE_NOTICE.newMessage, "Du hast eine neue Nachricht."],
      wroteOpened: [PHONE_NOTICE.wroteOpened, "Die Nachricht von {app} steht in deiner E-Mail und auf der Website unter „Nachrichten“."],
    }),
    app: translated(PHONE_NOTICE_APP_WORDS, { askingNow: [PHONE_NOTICE_APP_WORDS.askingNow, "Jemand möchte jetzt ein Gespräch."] }),
    language: "de",
  };

  it("a German account reads its own sentences, with the app's name where that sentence puts it", () => {
    expect(noticeWords("now_request", null, german)).toEqual({ title: APP_NAME, body: "Jemand möchte jetzt ein Gespräch.", urgent: true });
    expect(noticeWords("requests_waiting", "2026-12-25T10:00:00.000Z", german).body).toBe("Eine neue Anfrage für ein Gespräch ist da.");
    expect(noticeWords("reminder", "day", german).body).toBe("Morgen hast du ein Gespräch.");
    expect(noticeWords("reminder", "open", german).body).toBe("Der Raum für dein Gespräch ist offen.");
    expect(noticeWords("refund_decided", null, german).body).toBe(`Die App von ${APP_NAME} hat über eine Erstattung für eines deiner Gespräche entschieden.`);
    expect(noticeWords("connect_wrote", "kept", german).body).toBe(`Du hast eine Nachricht von ${APP_NAME}.`);
    expect(noticeWords("connect_wrote", "time_opened", german).body).toBe("Eine Zeit, nach der du gefragt hast, ist frei geworden.");
    expect(noticeWords("new_message", "3", german)).toEqual({ title: APP_NAME, body: "Du hast eine neue Nachricht.", urgent: false, channel: "messages" });
    expect(wroteOpened(german)).toBe(`Die Nachricht von ${APP_NAME} steht in deiner E-Mail und auf der Website unter „Nachrichten“.`);
  });

  it("a sentence that still waits for its translation is said whole in English, and what is not words never changes", () => {
    // Not in the made-up translation above: English, to the letter.
    expect(noticeWords("reminder", "hour", german).body).toBe("You have a call soon.");
    expect(noticeWords("check_in", null, german).body).toBe("You have a reminder.");
    for (const kind of NOTICE_KINDS) {
      const { title, urgent, channel } = noticeWords(kind, null, german);
      expect({ title, urgent, channel }).toEqual({ title: APP_NAME, urgent: noticeWords(kind).urgent, channel: noticeWords(kind).channel });
    }
    // Every language is closed and nothing is translated yet: the areas answer in English for a German account today.
    expect(wordsOf("de", "phone-notice")).toEqual(PHONE_NOTICE);
  });
});
