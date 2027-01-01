import { describe, expect, it } from "vitest";
import { currentVersion, textOf } from "@/legal/registry";
import { DOCUMENTS } from "@/legal/versions";
import { adultAt, afterCheck, AGE_CODE, CONFIRMED_MARK, hostIdStand, ID_MARK_NOTICE, idBoxStand, noReason, notPassedAs, tooLateToRead, wantsMark, withConfirmedMark } from "./identity-rules";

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

  // (That each refusal has its own sentence, and that none names an account, is held with the sentences: ./identity-words.test.ts.)
});

describe("the box where a customer confirms their ID, and where a person goes after the check (plans/200, rules 5 and 6)", () => {
  const fresh = { passed: false, checking: false, triesLeft: 3, ageRefused: false, failedId: null, refused: null };
  it("the box: the button that opens Stripe, the waiting lines, or the way to the page that says what happened", () => {
    expect(idBoxStand(fresh)).toBe("start");
    expect(idBoxStand({ ...fresh, checking: true })).toBe("checking");
    // While Stripe is checking, nothing else is said: the check that is running may be the one that passes.
    expect(idBoxStand({ ...fresh, checking: true, triesLeft: 0 })).toBe("checking");
    expect(idBoxStand({ ...fresh, triesLeft: 2, failedId: "a" })).toBe("see");
    expect(idBoxStand({ ...fresh, triesLeft: 0 })).toBe("see");
    expect(idBoxStand({ ...fresh, triesLeft: 0, ageRefused: true })).toBe("see");
    expect(idBoxStand({ ...fresh, refused: "same_id" })).toBe("see");
    // A try was used earlier, and the newest check was only opened: nothing new to read, so the button stands there.
    expect(idBoxStand({ ...fresh, triesLeft: 2 })).toBe("start");
  });
  it("after the check: back with the green line, the waiting screen, back to the box, or the page \"Verify who I am\"", () => {
    expect(afterCheck({ ...fresh, passed: true }, true)).toBe("back_confirmed");
    expect(afterCheck({ ...fresh, passed: true }, false)).toBe("id_page");
    expect(afterCheck({ ...fresh, checking: true }, true)).toBe("wait");
    expect(afterCheck({ ...fresh, checking: true }, false)).toBe("wait");
    // Opened and not sent in: the box as before, with no sentence about it.
    expect(afterCheck(fresh, true)).toBe("back");
    expect(afterCheck(fresh, false)).toBe("id_page");
    // A "no" is said on the page "Verify who I am", wherever the person came from.
    expect(afterCheck({ ...fresh, triesLeft: 2, failedId: "a" }, true)).toBe("id_page");
    expect(afterCheck({ ...fresh, triesLeft: 0 }, true)).toBe("id_page");
    expect(afterCheck({ ...fresh, triesLeft: 0, ageRefused: true }, true)).toBe("id_page");
    expect(afterCheck({ ...fresh, refused: "unreadable" }, true)).toBe("id_page");
  });
  it("the mark goes into the address before the place on the page", () => {
    expect(withConfirmedMark("/@maya?length=30&start=2027-01-02T10%3A00%3A00.000Z#request")).toBe("/@maya?length=30&start=2027-01-02T10%3A00%3A00.000Z&confirmed=1#request");
    expect(withConfirmedMark("/@maya/book?kept=1")).toBe("/@maya/book?kept=1&confirmed=1");
    expect(withConfirmedMark("/@maya#call-now")).toBe("/@maya?confirmed=1#call-now");
    // An address that carries the mark already (someone who came back once before) gets it once.
    expect(withConfirmedMark("/@maya?confirmed=1#request")).toBe("/@maya?confirmed=1#request");
    expect(withConfirmedMark("/@maya?confirmed=1&length=30&confirmed=0")).toBe("/@maya?length=30&confirmed=1");
    expect(CONFIRMED_MARK).toBe("confirmed");
  });
});

describe("a check that has not passed: what Stripe's answer is written down as (plans/200, rules 1, 2 and 4)", () => {
  const seen = (status: string, errorCode: string | null, ran: boolean) => ({ status, errorCode, ran });

  it("a try is a check Stripe ran: an error with a report is failed, an error without one is not sent in", () => {
    expect(notPassedAs(seen("requires_input", "document_expired", true), "processing")).toBe("failed");
    // "I do not agree" on Stripe's first page: Stripe made no report and bills nothing.
    expect(notPassedAs(seen("requires_input", "consent_declined", false), "started")).toBe("started");
    // One written down as failed before this rule is sorted again at the next look.
    expect(notPassedAs(seen("requires_input", "consent_declined", false), "failed")).toBe("started");
  });

  it("opened and not sent in is \"started\", and Stripe looking at it is \"processing\"", () => {
    expect(notPassedAs(seen("requires_input", null, false), "started")).toBe("started");
    expect(notPassedAs(seen("processing", null, false), "started")).toBe("processing");
    expect(notPassedAs(seen("processing", null, true), "failed")).toBe("processing");
  });

  it("an answer with no error may be an older one that arrives late: it never writes over processing or failed", () => {
    expect(notPassedAs(seen("requires_input", null, false), "processing")).toBe("processing");
    expect(notPassedAs(seen("requires_input", null, true), "failed")).toBe("failed");
  });

  it("cancelled before Stripe ran it is cancelled; cancelled after Stripe ran it stays a used try", () => {
    expect(notPassedAs(seen("canceled", null, false), "started")).toBe("canceled");
    expect(notPassedAs(seen("canceled", "consent_declined", false), "started")).toBe("canceled");
    expect(notPassedAs(seen("canceled", "selfie_face_mismatch", true), "started")).toBe("failed");
  });

  it("refused for the age is looked for first, with or without a report, whatever else Stripe says", () => {
    expect(AGE_CODE).toBe("under_supported_age");
    for (const status of ["requires_input", "canceled", "processing"]) for (const ran of [true, false]) expect(notPassedAs(seen(status, AGE_CODE, ran), "started")).toBe("age");
  });

  it("the reason is said only where the person can do something about it", () => {
    expect(noReason("document_expired")).toBe("expired");
    expect(noReason("selfie_face_mismatch")).toBe("selfie");
    for (const code of ["document_type_not_supported", "country_not_supported", "selfie_document_missing_photo"]) expect(noReason(code)).toBe("kind");
    // Nothing that would help a cheat, and nothing for Stripe's two "could not be verified".
    for (const code of ["selfie_manipulated", "document_unverified_other", "selfie_unverified_other", "consent_declined", AGE_CODE, "unknown", null]) expect(noReason(code)).toBeNull();
  });
});

describe("where a host stands with the check (plans/82; plans/200)", () => {
  const state = (over: Partial<Parameters<typeof hostIdStand>[0]>) => hostIdStand({ passed: false, checking: false, triesLeft: 3, ageRefused: false, ...over });

  it("passed, being checked, refused for the age, out of tries, or still to do, in that order", () => {
    expect(state({})).toBe("to_do");
    expect(state({ triesLeft: 0 })).toBe("no_tries");
    expect(state({ triesLeft: 0, ageRefused: true })).toBe("age_refused");
    // Her third check is running: she waits, and is not told that she has no tries.
    expect(state({ triesLeft: 0, checking: true })).toBe("pending");
    expect(state({ passed: true, checking: true, triesLeft: 0 })).toBe("passed");
  });
});
