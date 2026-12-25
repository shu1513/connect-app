import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABOUT_A_POST, isAboutAPost, NO_PICTURE_REASONS, REPORT_PICTURE_MONTHS, REPORT_PICTURE_WORDS, reportedBackWords, reportNotice, takesPicture } from "./report-words";
import { isLiveKey, STAND_IN_WORDS, standInReferenceOf, standInReviewReason, stripeIdentityUrl } from "./stand-in-words";
import { APP_NAME } from "@/lib/home/app-name";
import { TEXT_POST_PLACE } from "@/lib/posts/text-rules";

// plans/144-text-posts-by-hosts.md, F7: this list also decides which reports never count toward the automatic pause.
describe("a report about a post of a host", () => {
  it("is one about a post of her diary, one of her videos or a text post she wrote; a call, a request, a page and a message are about a person", () => {
    expect(ABOUT_A_POST).toEqual(["post", "video", "textpost"]);
    // The name the text posts' own code gives the place is the name in this list.
    expect(ABOUT_A_POST).toContain(TEXT_POST_PLACE);
    for (const context of ABOUT_A_POST) expect(isAboutAPost(context)).toBe(true);
    for (const context of ["call", "booking", "profile", "message"]) expect(isAboutAPost(context)).toBe(false);
  });
});

// plans/62-stand-in-hosts.md, part 2.
describe("the one picture a reporter may add", () => {
  it("is for a report about a person, and never for the two reasons whose picture must not be made", () => {
    expect(NO_PICTURE_REASONS).toEqual(["under18", "sexual"]);
    for (const context of ["call", "booking", "profile", "message"]) {
      expect(takesPicture({ context, reason: "stand_in" })).toBe(true);
      expect(takesPicture({ context, reason: "impersonation" })).toBe(true);
      expect(takesPicture({ context, reason: "under18" })).toBe(false);
      expect(takesPicture({ context, reason: "sexual" })).toBe(false);
    }
    expect(takesPicture({ context: "post", reason: "other" })).toBe(false);
    expect(takesPicture({ context: "textpost", reason: "other" })).toBe(false);
  });

  it("is kept 6 months after the report is closed, and the page says so, and that only Connect's team sees it", () => {
    expect(REPORT_PICTURE_MONTHS).toBe(6);
    // plans/81-do-not-delete-yet.md: the timer waits while a case is open, and both sentences say so.
    expect(REPORT_PICTURE_WORDS.words).toContain(`Only ${APP_NAME}'s team sees it. It is deleted 6 months after we close the report, unless it is still needed for an open case.`);
    expect(REPORT_PICTURE_WORDS.has).toBe(`This report has a picture. Only ${APP_NAME}'s team sees it, and it is deleted 6 months after we close the report, unless it is still needed for an open case.`);
    expect(REPORT_PICTURE_WORDS.onWebsite).toBe("Add a picture on the website");
  });

  it("staff's link to an identity check leads to Stripe's own dashboard: its test area unless the key is a live one", () => {
    expect(stripeIdentityUrl("vs_1Abc", false)).toBe("https://dashboard.stripe.com/test/identity/verification-sessions/vs_1Abc");
    expect(stripeIdentityUrl("vs_1Abc", true)).toBe("https://dashboard.stripe.com/identity/verification-sessions/vs_1Abc");
    // A restricted live key is a live key too; no key at all, and a restricted test key, are not.
    expect([isLiveKey("sk_live_1"), isLiveKey("rk_live_1"), isLiveKey("sk_test_1"), isLiveKey("rk_test_1"), isLiveKey(undefined), isLiveKey("")]).toEqual([true, true, false, false, false, false]);
  });
});

describe("what a reporter reads after a report was saved", () => {
  it("a report about a post, and a report whose block went through: the usual thank-you, no receipt", () => {
    expect(reportNotice({ reference: 7, block: "none", callsNotCancelled: 0 })).toEqual({ notice: "Thank you. Your report is R-7. We will look at it.", needsReceipt: false });
    const done = reportNotice({ reference: 7, block: "done", callsNotCancelled: 0 });
    expect(done.needsReceipt).toBe(false);
    expect(done.notice).toContain("R-7");
    expect(done.notice).toContain("you will not hear from this person");
  });

  it("blocked, but a future call could not be cancelled: said so, on the receipt with its Block button", () => {
    const one = reportNotice({ reference: 12, block: "done", callsNotCancelled: 1 });
    expect(one.needsReceipt).toBe(true);
    expect(one.notice).toContain("R-12");
    expect(one.notice).toContain("1 future call between you could not be cancelled");
    expect(reportNotice({ reference: 12, block: "done", callsNotCancelled: 2 }).notice).toContain("2 future calls");
  });

  it("the block is not there, or nobody could find out: the report's number, the truth, and the receipt", () => {
    const not = reportNotice({ reference: 31, block: "not_done", callsNotCancelled: 0 });
    expect(not).toEqual({ notice: "Your report was saved: R-31. This person is not blocked yet. Please block them.", needsReceipt: true });
    const unknown = reportNotice({ reference: 31, block: "unknown", callsNotCancelled: 0 });
    expect(unknown.needsReceipt).toBe(true);
    expect(unknown.notice).toContain("R-31");
    expect(unknown.notice).toContain("could not confirm the block");
    // Never the promise that only a block that stands can keep.
    for (const told of [not.notice, unknown.notice]) expect(told).not.toContain("will not hear from this person");
  });

  it("blocked, but the step stumbled after saving the block: the calls still to come are not called cancelled", () => {
    const unsure = reportNotice({ reference: 40, block: "done_unsure", callsNotCancelled: 0 });
    expect(unsure.needsReceipt).toBe(true);
    expect(unsure.notice).toContain("R-40");
    expect(unsure.notice).toContain("could not confirm that the future calls between you were cancelled");
  });

  it("no sentence names a button: the phone app shows the same sentence and has none there", () => {
    for (const block of ["none", "done", "done_unsure", "not_done", "unknown"] as const) {
      for (const callsNotCancelled of [0, 2]) expect(reportNotice({ reference: 1, block, callsNotCancelled }).notice).not.toMatch(/below|button|press/i);
    }
  });
});

describe("the report that someone else took the call (plan 62)", () => {
  const base = { reference: 123, block: "done" as const, callsNotCancelled: 0 };
  it("the thank-you says that the money waits, after the usual thank-you with the report's number", () => {
    const said = reportNotice(base, STAND_IN_WORDS.thanks({ waits: true, taken: false }));
    expect(said.notice).toBe(`${reportNotice(base).notice} You are not charged for this call while we look into it. We will email you what we found.`);
    expect(said.notice).toContain("R-123");
    expect(said.needsReceipt).toBe(false);
  });
  it("money that was already taken stays taken until staff decide, and the thank-you says so", () => {
    const taken = STAND_IN_WORDS.thanks({ waits: false, taken: true });
    expect(taken).toBe("This call was already charged. If we find that someone else took it, you get the money back. We will email you what we found.");
    // Part taken, part on hold: what was taken is what is said. Nothing claims "you are not charged".
    expect(STAND_IN_WORDS.thanks({ waits: true, taken: true })).toBe(taken);
    expect(taken).not.toContain("You are not charged");
  });
  it("a call with no money on hold and none taken promises nothing about money", () => {
    expect(STAND_IN_WORDS.thanks({ waits: false, taken: false })).toBe("We will email you what we found.");
  });
  it("the receipt with its Block button is still decided by the block alone", () => {
    expect(reportNotice({ ...base, block: "not_done" }, STAND_IN_WORDS.thanks({ waits: true, taken: false })).needsReceipt).toBe(true);
  });
  it("the sentence on a payment that waits names the report, and is read back to its number", () => {
    expect(standInReviewReason(123)).toBe("A customer reported that someone else took this call (R-123).");
    expect(standInReferenceOf(standInReviewReason(123))).toBe(123);
    // A payment that was under review already keeps its own reason after the sentence, and is still found.
    expect(standInReferenceOf(`${standInReviewReason(123)} The host has a "connected" message with no matching "disconnected".`)).toBe(123);
    for (const other of [null, undefined, "", "check", "The call's record changed after it was charged.", "A customer reported that someone else took this call (R-x)."]) expect(standInReferenceOf(other)).toBeNull();
  });
  it("the sentence is written and read with one beginning, and every text is read as before (plans/171, part 4, piece 4a)", () => {
    // What the reading was before it shared the writer's beginning: every text below must come out the same.
    const before = (reason: string | null | undefined) => {
      const found = /^A customer reported that someone else took this call \(R-(\d+)\)\./.exec(reason ?? "");
      return found ? Number(found[1]) : null;
    };
    const texts = [
      null,
      undefined,
      "",
      standInReviewReason(1),
      standInReviewReason(987654),
      `${standInReviewReason(42)} The call's record changed after it was charged.`,
      `${standInReviewReason(42)}The call's record changed after it was charged.`,
      // Only at the very beginning, to the letter, with a number and its closing bracket and full stop.
      ` ${standInReviewReason(42)}`,
      `Note: ${standInReviewReason(42)}`,
      standInReviewReason(42).toLowerCase(),
      "A customer reported that someone else took this call (R-42)",
      "A customer reported that someone else took this call (R-42",
      "A customer reported that someone else took this call (R-).",
      "A customer reported that someone else took this call (R-4 2).",
      "A customer reported that someone else took this call (R--42).",
      "A customer reported that someone else took this call (R-42.5).",
      "A customer reported that someone else took this call (R-042).",
      "A customer reported that someone else took this call.",
      "A customer reported that someone else took this call (R-",
    ];
    for (const text of texts) expect(standInReferenceOf(text), String(text)).toBe(before(text));
    expect(texts.map((text) => standInReferenceOf(text))).toEqual([null, null, null, 1, 987654, 42, 42, null, null, null, null, null, null, null, null, null, 42, null, null]);
    // One beginning, which the writer and the reader both use: the reading has no copy of the sentence of its own.
    const file = readFileSync("src/lib/safety/stand-in-words.ts", "utf8");
    expect(file).toContain("standInReviewReason = (reference: number) => `${STAND_IN_REVIEW_START}${reference}).`");
    expect(file).toContain("reviewReason?.startsWith(STAND_IN_REVIEW_START)");
    expect(file).not.toContain("/^A customer reported");
  });
  it("the call's page: the customer reads what he told us, the host only that Connect is looking, never who or why", () => {
    expect(STAND_IN_WORDS.waiting("customer", 5)).toBe(`You told us that someone else took this call. Nothing is charged while ${APP_NAME} looks into it.`);
    expect(STAND_IN_WORDS.waiting("host", 5)).toBe(`${APP_NAME} is looking into this call. Nothing is charged or paid until that is decided.`);
    expect(STAND_IN_WORDS.waiting("host", 5)).not.toMatch(/report|customer|someone else|R-5/i);
    expect(STAND_IN_WORDS.waiting("admin", 5)).toContain("R-5");
  });
  it("who may not choose the reason is told why, in one sentence", () => {
    expect(STAND_IN_WORDS.notForYou).toBe("This reason is for a call you were in together with the host.");
    expect(STAND_IN_WORDS.already(7)).toContain("R-7");
  });
});

describe("what the founder's list says when the two reported each other", () => {
  const names = { reporter: "Cory", reported: "Hana" };
  it("nothing when the reported person has made no report about the reporter", () => {
    expect(reportedBackWords({ count: 0, same: null }, names)).toBeNull();
  });
  it("both from one call or one request: said so, with any further reports counted apart", () => {
    expect(reportedBackWords({ count: 1, same: "call" }, names)).toBe("Both reported each other from this call: Hana has also reported Cory.");
    expect(reportedBackWords({ count: 1, same: "request" }, names)).toBe("Both reported each other from this request: Hana has also reported Cory.");
    expect(reportedBackWords({ count: 3, same: "call" }, names)).toBe("Both reported each other from this call: Hana has also reported Cory. Hana has made 2 other reports about Cory.");
    expect(reportedBackWords({ count: 2, same: "call" }, names)).toContain("1 other report about Cory.");
  });
  it("a report the other way from somewhere else: said, with how many", () => {
    expect(reportedBackWords({ count: 1, same: null }, names)).toBe("Both have reported each other: Hana has made 1 report about Cory, from somewhere else than this report.");
    expect(reportedBackWords({ count: 2, same: null }, names)).toContain("2 reports about Cory");
  });
});

describe("the two plain facts on staff's card of \"Someone else took my call\" (plans/62-stand-in-hosts.md, decision 28b)", () => {
  it("how many different people paid the host in the last 90 days", () => {
    expect(STAND_IN_WORDS.recordPaidBy("Mia", 14)).toBe("Mia was paid by 14 different people in the last 90 days.");
    expect(STAND_IN_WORDS.recordPaidBy("Mia", 1)).toBe("Mia was paid by 1 different person in the last 90 days.");
    expect(STAND_IN_WORDS.recordPaidBy("Mia", 0)).toBe("Mia was paid by 0 different people in the last 90 days.");
  });
  it("the customer's earlier reports of this kind, and about how many hosts", () => {
    expect(STAND_IN_WORDS.recordEarlier(2, 2)).toBe("This customer has made 2 earlier reports of this kind, about 2 hosts.");
    expect(STAND_IN_WORDS.recordEarlier(1, 1)).toBe("This customer has made 1 earlier report of this kind, about 1 host.");
    expect(STAND_IN_WORDS.recordEarlier(3, 1)).toBe("This customer has made 3 earlier reports of this kind, about 1 host.");
    expect(STAND_IN_WORDS.recordEarlier(0, 0)).toBe("This customer has made no earlier report of this kind.");
  });
});
