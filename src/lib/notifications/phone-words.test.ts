import { describe, expect, it } from "vitest";
import { isNoticeKind, NOTICE_CHANNELS, NOTICE_KINDS, NOTICE_OVER, noticeWords, REMINDER_VARIANTS, WROTE_OPENED } from "./phone-words";
import { APP_NAME } from "@/lib/home/app-name";

/** Every sentence there is: each kind's, and each of a reminder's three. */
const everySentence = () => [...NOTICE_KINDS.map((kind) => noticeWords(kind)), ...REMINDER_VARIANTS.map((variant) => noticeWords("reminder", variant))].map((words) => `${words.title} ${words.body}`);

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
    const all = [...everySentence(), NOTICE_OVER, WROTE_OPENED].join(" ").toLowerCase();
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
