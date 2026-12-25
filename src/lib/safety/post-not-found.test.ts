import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The website's "Send report", with everything it asks stood in for: only where it sends the reporter when the
// report is refused is tried here (plans/171, part 4, piece 4a). Filing a report asks the database; the check
// scripts cover that.
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
const sendReportFor = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: "reporter" }) }));
// The reader's language is asked of the request, which a test has none of: English, so every sentence reads as before.
vi.mock("@/lib/language", () => ({ viewerLanguage: async () => "en" }));
vi.mock("@/lib/safety/report-form", () => ({ sendReportFor, blockReported: vi.fn() }));
// The page a press leads to, and the sentence it carries there, as plain text (the real ones sign the sentence).
vi.mock("@/lib/notice", () => ({ withNotice: (path: string, text: string) => `${path} [${text}]` }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
}));

import { sendReport } from "@/app/report/actions";
import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import { POST_NOT_FOUND, reasonForStaff, REPORT_REASONS, ReportError } from "./reports";

const POST = "5d2c7a10-9b3e-4f6a-8c1d-2e3f4a5b6c7d";

/** Where a report from a post sends the reporter, with the sentence carried there. */
async function sentTo(): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries({ context: "text-post", contextId: POST, reason: "other", text: "" })) form.set(name, value);
  return sendReport(form).then(
    () => "nowhere",
    (error: Error) => error.message.replace(/^redirected to /, ""),
  );
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  sendReportFor.mockReset();
});

describe("a report about a post that is gone is said on the home page, by its name (plans/171, part 4, piece 4a)", () => {
  it("the name reads as before, and the English text is compared nowhere", () => {
    expect(POST_NOT_FOUND).toBe("Post not found.");
    expect(isRefusal(new ReportError(POST_NOT_FOUND), POST_NOT_FOUND)).toBe(true);
    expect(isRefusal(new ReportError("Choose a reason."), POST_NOT_FOUND)).toBe(false);
    const actions = readFileSync("src/app/report/actions.ts", "utf8");
    // (The sentence is now said in the reader's language, piece 4g: the same English for an English reader, below.)
    expect(actions).toContain('if (isRefusal(error, POST_NOT_FOUND)) redirect(withNotice("/", refusalSaid(error, language)));');
    expect(actions).not.toContain("error.message ===");
  });

  it("a post that is not there any more: the home page, with the refusal's own English sentence, as before", async () => {
    sendReportFor.mockRejectedValue(new ReportError(POST_NOT_FOUND));
    expect(await sentTo()).toBe("/ [Post not found.]");
    // A text that only reads the same, made the old way, is the same refusal: it is its own sentence.
    sendReportFor.mockRejectedValue(new ReportError("Post not found."));
    expect(await sentTo()).toBe("/ [Post not found.]");
  });

  it("every other refusal: back to the form, with its own English sentence, as before", async () => {
    for (const text of ["Choose a reason.", "You have made a lot of reports today. Please try again tomorrow.", "Post not found", "post not found."]) {
      sendReportFor.mockRejectedValue(new ReportError(text));
      expect(await sentTo(), text).toBe(`/report?text-post=${POST} [${text}]`);
    }
  });

  it("an error that is no refusal is never read as one, whatever it says", async () => {
    sendReportFor.mockRejectedValue(new Error("Post not found."));
    expect(await sentTo()).toBe(`/report?text-post=${POST} [Something went wrong. Please try again.]`);
  });
});

describe("the founder's urgent email names a reason by its key, in English (plans/171, part 4, piece 4a)", () => {
  it("each reason reads in the email as before: its English label in small letters", () => {
    expect(Object.fromEntries(REPORT_REASONS.map((one) => [one.key, reasonForStaff(one.key)]))).toEqual({
      impersonation: "pretending to be someone else",
      sexual: "nudity or sexual content",
      under18: "someone under 18",
      threats: "harassment or threats",
      offsite: `asked to pay outside ${APP_NAME.toLowerCase()}`,
      stand_in: "someone else took my call",
      other: "something else",
    });
    for (const one of REPORT_REASONS) expect(reasonForStaff(one.key)).toBe(one.label.toLowerCase());
    // The email asks the table by the key: it never takes the words a form showed.
    const reports = readFileSync("src/lib/safety/reports.ts", "utf8");
    expect(reports).toContain("An urgent report (${reasonForStaff(reason.key)}) was just made.");
    expect(reports).not.toContain("reason.label.toLowerCase()");
  });
});
