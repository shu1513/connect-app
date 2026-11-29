import { describe, expect, it } from "vitest";
import { isNoticeKind, NOTICE_KINDS, NOTICE_OVER, noticeWords } from "./phone-words";

describe("what a notification on a phone says", () => {
  it("has a title and one sentence for every kind", () => {
    for (const kind of NOTICE_KINDS) {
      const words = noticeWords(kind);
      expect(words.title).toBe("Connect");
      expect(words.body.trim().length).toBeGreaterThan(10);
      expect(words.body.endsWith(".")).toBe(true);
    }
  });

  it("gives nothing away on a locked screen: no amount, no email address, no length of a call, no name", () => {
    for (const kind of NOTICE_KINDS) {
      const said = `${noticeWords(kind).title} ${noticeWords(kind).body}`;
      expect(said).not.toMatch(/[$@]/);
      expect(said).not.toMatch(/\d+ ?(minutes|hours|dollars)/i);
      // Nothing that could only come from the event itself: a sentence is the same for everyone.
      expect(said).not.toMatch(/\{|\}|undefined|null/);
    }
  });

  it("says nothing about a project, a contribution, a diary or a tip", () => {
    const all = [...NOTICE_KINDS.map((kind) => `${noticeWords(kind).title} ${noticeWords(kind).body}`), NOTICE_OVER].join(" ").toLowerCase();
    for (const word of ["project", "contribution", "contribute", "diary", " tip", "donat"]) expect(all).not.toContain(word);
  });

  it("only someone asking for a call now is urgent", () => {
    expect(NOTICE_KINDS.filter((kind) => noticeWords(kind).urgent)).toEqual(["now_request"]);
  });

  it("knows its own kinds, and nothing else passes for one", () => {
    expect(isNoticeKind("now_request")).toBe(true);
    for (const other of ["", "tip", "NOW_REQUEST", null, 1, undefined]) expect(isNoticeKind(other)).toBe(false);
  });
});
