import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { RULES } from "@/lib/terms";
import { AREAS, type Area } from "@/words/areas";
import { AUTO_PAUSE_WORDS } from "./auto-pause-rules";
import { PAUSED_ACCOUNT_TERMS, pauseReasonLine, pauseReasonSaid } from "./paused-words";

const P = PAUSED_ACCOUNT_TERMS;
const source = (path: string) => readFileSync(path, "utf8");
const english = (saved: string) => pauseReasonSaid(P, saved, "en");

// A made-up German, with its entries in another order than the English ones, and the app's name moved inside its sentence.
const GERMAN = translated(P, {
  "reasons.rules.offsite": [P.reasons.rules.offsite, "Außerhalb von {app} wird kein {app}-Gespräch bezahlt."],
  "reasons.standIn": [P.reasons.standIn, "Automatisch pausiert: Kunden haben uns gesagt, dass jemand anderes ihre Gespräche geführt hat."],
  reason: [P.reason, "Grund: {reason}"],
  "reasons.ratingsHost": [P.reasons.ratingsHost, "Automatisch pausiert: von {raters} oder mehr Personen eine Bewertung als Host von {average} oder weniger, nur bezahlte Gespräche gezählt."],
  "reasons.rules.under18": [P.reasons.rules.under18, "Niemand unter 18."],
  "reasons.underageCheck": [P.reasons.underageCheck, "Eine Ausweisprüfung ergab ein Alter unter 18."],
  "reasons.rules.scam": [P.reasons.rules.scam, "Kein Betrug."],
});
const german = (saved: string) => pauseReasonSaid(GERMAN, saved, "de");

describe("the page of a paused account, and the saved reason of a pause as a person reads it (plans/171, part 4, piece 4i)", () => {
  it("every sentence, to the letter as the page wrote it before", () => {
    expect(P).toEqual({
      title: "Your account is paused",
      canStill: "You can still sign in and see your past calls and receipts, but you cannot book, host or join calls for now.",
      reason: "Reason: {reason}",
      mistake: "If you think this is a mistake, write to <mail>{supportEmail}</mail>.",
      reasons: {
        reports: "Paused automatically: several different people who had paid calls with this account reported it within a short time.",
        ratingsHost: "Paused automatically: an average rating as a host of {average} or lower from {raters} or more people, counting paid calls only.",
        ratingsCustomer: "Paused automatically: an average rating as a customer of {average} or lower from {raters} or more people, counting paid calls only.",
        standIn: "Paused automatically: customers told us that someone other than this host took their calls.",
        underageCheck: "An identity check gave an age under 18.",
        rules: {
          sexual: "No nudity, sexual acts or sexual services.",
          under18: "Nobody under 18.",
          impersonation: "No pretending to be someone else.",
          harassment: "No threats, harassment or hate.",
          scam: "No scams.",
          privacy: "No sharing someone's private details.",
          recording: "No recording.",
          illegal: "Nothing illegal.",
          offsite: "No paying for a {app} call outside {app}.",
          advice: "No professional advice without the right to give it.",
          spam: "No spam and no misuse of the service.",
          content: "Only post what is yours.",
        },
      },
    });
    expect(say(P.mistake, { supportEmail: "support@connect.example" }, "en")).toBe("If you think this is a mistake, write to <mail>support@connect.example</mail>.");
  });

  it("each reason is, to the letter, what the step that pauses saves, and reads in English as it is saved", () => {
    // The app's own pauses (./auto-pause-rules.ts): the look-up knows each as it is written today.
    const automatic = [AUTO_PAUSE_WORDS.reports.reason, AUTO_PAUSE_WORDS.ratings.reason("host"), AUTO_PAUSE_WORDS.ratings.reason("customer"), AUTO_PAUSE_WORDS.standIn.reason];
    expect(automatic).toEqual([P.reasons.reports, say(P.reasons.ratingsHost, { average: "2.0", raters: 11 }, "en"), say(P.reasons.ratingsCustomer, { average: "2.0", raters: 11 }, "en"), P.reasons.standIn]);
    for (const saved of automatic) expect(english(saved)).toBe(saved);
    // A rule's title with its full stop, in the order of the rules (src/lib/terms.ts): how a founder's pause begins.
    expect(Object.keys(P.reasons.rules)).toEqual(RULES.map((rule) => rule.key));
    expect(Object.values(P.reasons.rules).map((rule) => say(rule as string, { app: APP_NAME }, "en"))).toEqual(RULES.map((rule) => `${rule.title}.`));
    // The two steps that write a rule's title (./reports.ts), as they are written there.
    const reports = source("src/lib/safety/reports.ts");
    expect(reports).toContain('const reason = `${rule.title}.${input.note ? ` ${input.note}` : ""}`;');
    expect(reports).toContain("reason: `${rule.title}. An identity check gave an age under 18.`,");
    for (const rule of RULES) {
      expect(english(`${rule.title}.`)).toBe(`${rule.title}.`);
      expect(english(`${rule.title}. She was told twice.`)).toBe(`${rule.title}. She was told twice.`);
    }
    expect(english("Nobody under 18. An identity check gave an age under 18.")).toBe("Nobody under 18. An identity check gave an age under 18.");
  });

  it("a reader of another language reads the sentence of the saved reason; what is saved is never changed", () => {
    expect(german(AUTO_PAUSE_WORDS.standIn.reason)).toBe("Automatisch pausiert: Kunden haben uns gesagt, dass jemand anderes ihre Gespräche geführt hat.");
    // The rule's numbers stand where the translation puts them.
    expect(german(AUTO_PAUSE_WORDS.ratings.reason("host"))).toBe("Automatisch pausiert: von 11 oder mehr Personen eine Bewertung als Host von 2.0 oder weniger, nur bezahlte Gespräche gezählt.");
    expect(german(`No paying for a ${APP_NAME} call outside ${APP_NAME}.`)).toBe(`Außerhalb von ${APP_NAME} wird kein ${APP_NAME}-Gespräch bezahlt.`);
    // The pause after an identity check under 18: the rule's title, then the sentence about the check.
    expect(german("Nobody under 18. An identity check gave an age under 18.")).toBe("Niemand unter 18. Eine Ausweisprüfung ergab ein Alter unter 18.");
    // A sentence that waits for its translation is said in English.
    expect(german(AUTO_PAUSE_WORDS.reports.reason)).toBe(AUTO_PAUSE_WORDS.reports.reason);
    expect(german("No recording.")).toBe("No recording.");
  });

  it("what the founder typed stays as typed: after a rule's title, and where no rule begins the reason", () => {
    expect(german("No scams. He asked three customers for their card numbers.")).toBe("Kein Betrug. He asked three customers for their card numbers.");
    // Also where her words read like a sentence of the list: only the app's own sentence after a title is looked up.
    expect(german("No scams. Nobody under 18.")).toBe("Kein Betrug. Nobody under 18.");
    expect(german(`No scams. ${AUTO_PAUSE_WORDS.standIn.reason}`)).toBe(`Kein Betrug. ${AUTO_PAUSE_WORDS.standIn.reason}`);
    for (const typed of ["Made up for this check.", "No scams", "No scams.He asked", "Paused automatically: an average rating as a host of 1.5 or lower from 20 or more people, counting paid calls only.", ""]) {
      expect(english(typed)).toBe(typed);
      expect(german(typed)).toBe(typed);
    }
  });

  it("the line \"Reason: …\": English as before, and the reason follows the language of that line", () => {
    expect(pauseReasonLine(P, "No scams. He asked.", "en")).toBe("Reason: No scams. He asked.");
    expect(pauseReasonLine(P, AUTO_PAUSE_WORDS.reports.reason, "en")).toBe(`Reason: ${AUTO_PAUSE_WORDS.reports.reason}`);
    expect(pauseReasonLine(GERMAN, "No scams. He asked.", "de")).toBe("Grund: Kein Betrug. He asked.");
    // While "Reason: {reason}" waits for its translation, the reason inside it is English too, also where the reason has one.
    const waiting = translated(P, { "reasons.rules.scam": [P.reasons.rules.scam, "Kein Betrug."] });
    expect(pauseReasonLine(waiting, "No scams.", "de")).toBe("Reason: No scams.");
    // A test server marks a waiting sentence: the whole line stands between the marks, the reason in English.
    expect(pauseReasonLine(translated(P, {}, true), "No scams.", "de")).toBe("‹Reason: No scams.›");
  });
});

describe("where these sentences stand", () => {
  it("the area is this object, holds sentences only, and is one a round of translating can leave out", () => {
    expect(AREAS["paused-account-terms"]).toBe(P);
    // 4 of the page, 5 of the app's own reasons, 12 titles of rules.
    expect(sentencesOf(P).length).toBe(21);
    expect("paused-account-terms".endsWith("-terms")).toBe(true);
  });

  it("each sentence stands once: none of them is said by another area", () => {
    const elsewhere = new Set((Object.keys(AREAS) as Area[]).filter((area) => area !== "paused-account-terms").flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    const all = sentencesOf(P).map((one) => one.english);
    expect(all.filter((sentence) => elsewhere.has(sentence))).toEqual([]);
    expect(all.filter((sentence, place) => all.indexOf(sentence) !== place)).toEqual([]);
  });

  it("the page reads them in the reader's language and writes no sentence itself; the saving steps are untouched", () => {
    const page = source("src/app/paused/page.tsx");
    for (const piece of ['words(await viewerLanguage(), "paused-account-terms").title', 'words(language, "paused-account-terms")', "{said.title}", "{said.canStill}", "pauseReasonLine(said, row.reason, language)", "say(said.mistake, { supportEmail: SUPPORT_EMAIL }, language)"]) expect(page, piece).toContain(piece);
    expect(page).not.toMatch(/Your account is paused|You can still|Reason:|If you think/);
    // The look-up is a file of its own: the file of the reports, which saves the reasons, does not read it.
    expect(source("src/lib/safety/reports.ts")).not.toContain("paused-words");
    expect(source("src/lib/safety/auto-pause-rules.ts")).not.toContain("paused-words");
    // The phone apps are told that an account is paused by the door's own sentence, and never the reason.
    expect(source("mobile/src/lib/words.ts")).not.toContain("paused-account-terms");
  });
});
