import { describe, expect, it } from "vitest";
import { currentVersion, textOf } from "@/legal/registry";
import { DOCUMENTS } from "@/legal/versions";
import { adultAt, ID_MARK_NOTICE, tooLateToRead, wantsMark } from "./identity-rules";
import { IDENTITY_WORDS, refusalWords } from "./identity-words";

// Born on 2 December 2008: the 18th birthday is 2 December 2026.
const born = { year: 2008, month: 12, day: 2 };
const at = (iso: string) => new Date(iso).getTime();

describe("adultAt: 18 or older, wherever on Earth the person is", () => {
  it("is plainly decided well away from the 18th birthday", () => {
    expect(adultAt(born, at("2026-11-20T12:00:00Z"))).toBe(false);
    expect(adultAt(born, at("2027-01-05T12:00:00Z"))).toBe(true);
    expect(adultAt({ year: 1990, month: 6, day: 15 }, at("2026-12-01T00:00:00Z"))).toBe(true);
  });

  it("says under 18 only while the birthday has begun nowhere (the first place is 14 hours ahead of UTC)", () => {
    expect(adultAt(born, at("2026-12-01T09:59:59Z"))).toBe(false);
    expect(adultAt(born, at("2026-12-01T10:00:00Z"))).toBeNull();
  });

  it("says adult only once the birthday has begun everywhere (the last place is 12 hours behind UTC)", () => {
    expect(adultAt(born, at("2026-12-02T11:59:59Z"))).toBeNull();
    expect(adultAt(born, at("2026-12-02T12:00:00Z"))).toBe(true);
  });

  it("leaves it open in between: a host in Sydney on her birthday morning is not paused, one in Los Angeles the evening before does not pass", () => {
    expect(adultAt(born, at("2026-12-01T22:00:00Z"))).toBeNull(); // 09:00 on 2 December in Sydney
    expect(adultAt(born, at("2026-12-02T00:00:00Z"))).toBeNull(); // 16:00 on 1 December in Los Angeles
  });
});

describe("one ID, one account (plans/86): which checks get a mark, and when a check is too old to read", () => {
  it("a check gets a mark only when it was started under the notice that names the ID's number, or a later one", () => {
    expect(wantsMark(ID_MARK_NOTICE)).toBe(true);
    expect(wantsMark("2027-01-01")).toBe(true);
    expect(wantsMark("2026-12-04")).toBe(false);
    expect(wantsMark(null)).toBe(false);
  });

  it("that notice exists, is the one shown from its day on, and says what happens to the number", () => {
    expect(DOCUMENTS["identity-check-notice"].versions.some((v) => v.version === ID_MARK_NOTICE && v.effectiveFrom === ID_MARK_NOTICE)).toBe(true);
    expect(currentVersion("identity-check-notice", new Date(`${ID_MARK_NOTICE}T12:00:00Z`)).version).toBe(ID_MARK_NOTICE);
    const text = textOf("identity-check-notice", ID_MARK_NOTICE)!.replace(/\s+/g, " ");
    for (const part of ["the number of your document", "**We do not keep the number of your document.**", "**One ID is linked to one account.**", "**The mark of your ID**", "for 5 years if the account was paused"]) expect(text).toContain(part);
    // The notice before it did not name the number: a check started under it must not be marked.
    expect(textOf("identity-check-notice", "2026-12-04")).not.toContain("number of your document");
  });

  it("Stripe hands out a check's sensitive results for 48 hours, and five minutes before that is already too late", () => {
    const now = Date.UTC(2026, 11, 10, 12);
    const hoursAgo = (hours: number) => new Date(now - hours * 3_600_000);
    expect(tooLateToRead(hoursAgo(1), now)).toBe(false);
    expect(tooLateToRead(hoursAgo(47.9), now)).toBe(false);
    expect(tooLateToRead(hoursAgo(47.95), now)).toBe(true);
    expect(tooLateToRead(hoursAgo(72), now)).toBe(true);
    expect(tooLateToRead(null, now)).toBe(false);
  });

  it("each refusal has its own sentence, and none names an account", () => {
    expect(refusalWords("same_id")).toBe(IDENTITY_WORDS.sameId);
    expect(refusalWords("same_id_gone")).toBe(IDENTITY_WORDS.sameIdGone);
    expect(refusalWords("unreadable")).toBe(IDENTITY_WORDS.unreadable);
    expect(refusalWords(null)).toBeNull();
    expect(IDENTITY_WORDS.sameIdGone).not.toContain("email");
    expect(IDENTITY_WORDS.holderEmail).not.toMatch(/@|name/i);
  });
});
