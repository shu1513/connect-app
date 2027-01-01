import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Reports, blocks, "someone else took my call" and the face check in the reader's language
// (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g). Nothing here asks a database.
vi.mock("server-only", () => ({}));

import { END_WORDS } from "@/lib/call-page/end-words";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { SAFETY_APP_WORDS } from "@/lib/home/safety-app-words";
import { saidAgain } from "@/lib/home/said-again";
import { sentencesOf, translated } from "@/lib/home/translated";
import { POST_WORDS } from "@/lib/posts/words";
import { type Area, AREAS, words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { BLOCK_REFUSALS, BLOCK_TERMS, BLOCKING_WORDS } from "./block-sentences";
import { blockWhatWebSaid, ENGLISH_BLOCK_WEB, type BlockWebSaid } from "./block-web";
import { BLOCK_WEB_TERMS } from "./block-web-terms";
import { blockAfterSaid, blockAgainSaid, blockAgainWhatSaid, blockedSaid, blockLabelSaid, blockTitleSaid, blockWhatSaid, BLOCK_WORDS, byName, declineAndBlockSureSaid, ENGLISH_BLOCK, NOTHING_BETWEEN, reportOrBlockSaid, type BlockSaid } from "./block-words";
import { FACE_CHECK_REFUSALS, FACE_CHECK_TERMS, FACE_CHECK_WORDS } from "./face-sentences";
import { ENGLISH_FACE, FACE_NOTICE_NAME, FACE_TRIES, FACE_WORDS, faceAgreeSaid, faceFailedSaid, faceNoticeTitleSaid, faceNoTriesSaid, faceTriesSaid, faceTriesShown, type FaceSaid, holdTriesShown, HOLD_CHECK_PAGE, NO_CALL } from "./face-words";
import { REPORT_PAGE_WORDS, REPORT_REFUSALS, REPORT_TERMS } from "./report-sentences";
import { aboutSaid, ENGLISH_REPORT, noMoneyButSaid, noMoneySaid, pictureSaid, reasonSaid, REPORT_PICTURE_MONTHS, REPORT_PICTURE_WORDS, REPORT_TEXT_MAX, REPORT_WORDS, reportNotice, reportPersonSaid, reportWhatSaid, rulesParts, yourReportSaid, type ReportSaid } from "./report-words";
import { blockSaidIn, blockWebSaidIn, faceSaidIn, reportSaidIn } from "./said";
import { ENGLISH_STAND_IN, passedFaceNote, passedIdNote, STAND_IN_BY_EYE, STAND_IN_CONFIRMED, STAND_IN_NEVER_TOGETHER, STAND_IN_SAVED_BLANKS, STAND_IN_WORDS, standInReferenceOf, standInReviewReason, standInSavedPairs, standInThanksSaid, standInWaitingSaid, type StandInSaid } from "./stand-in-words";

const source = (path: string) => readFileSync(path, "utf8");
const mine: Area[] = ["report", "report-terms", "report-refusals", "block", "block-terms", "block-web-terms", "block-refusals", "face-check", "face-check-terms", "face-check-refusals", "safety-app"];

describe("where the sentences of a report, a block and the face check stand", () => {
  it("in eleven areas, side by side in the list in this order, each one sentences only", () => {
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf(mine[0]), names.indexOf(mine[0]) + mine.length)).toEqual(mine);
    expect([AREAS.report, AREAS["report-terms"], AREAS["report-refusals"]]).toEqual([REPORT_PAGE_WORDS, REPORT_TERMS, REPORT_REFUSALS]);
    expect([AREAS.block, AREAS["block-terms"], AREAS["block-web-terms"], AREAS["block-refusals"]]).toEqual([BLOCKING_WORDS, BLOCK_TERMS, BLOCK_WEB_TERMS, BLOCK_REFUSALS]);
    expect([AREAS["face-check"], AREAS["face-check-terms"], AREAS["face-check-refusals"], AREAS["safety-app"]]).toEqual([FACE_CHECK_WORDS, FACE_CHECK_TERMS, FACE_CHECK_REFUSALS, SAFETY_APP_WORDS]);
    // Nothing in an area is a function or a number.
    const count = (thing: unknown): number => (typeof thing === "string" ? 1 : thing !== null && typeof thing === "object" ? Object.values(thing).reduce((sum: number, one) => sum + count(one), 0) : Number.NaN);
    for (const area of mine) expect(count(AREAS[area]), area).toBe(sentencesOf(AREAS[area]).length);
    expect(mine.map((area) => sentencesOf(AREAS[area]).length)).toEqual([28, 22, 13, 17, 11, 2, 2, 9, 9, 20, 4]);
    for (const area of mine) for (const one of sentencesOf(AREAS[area])) expect(one.english.trim(), `${area} ${one.name}`).not.toBe("");
  });

  it("a sentence stands once: none of them is written in another area too", () => {
    const found: string[] = [];
    for (const area of mine) {
      for (const one of sentencesOf(AREAS[area])) {
        for (const other of Object.keys(AREAS) as Area[]) {
          if (other !== area && sentencesOf(AREAS[other]).some((theirs) => theirs.english === one.english)) found.push(`${area} ${one.name} = ${other}`);
        }
      }
    }
    expect(found).toEqual([]);
    // The ones other areas wrote first are read from there.
    expect(ENGLISH_REPORT.shared).toEqual({ report: "Report", reportPage: "Report this page", wrong: "Something went wrong. Please try again.", other: "Something else" });
    expect(ENGLISH_BLOCK.shared).toEqual({ label: "Block {name}", notNow: "Not now", no: "No", wrong: "Something went wrong. Please try again." });
    expect(ENGLISH_FACE.shared).toEqual({ noticeDraft: "{notice} (draft, not in force yet)", noticeOpen: "open it on its own page", unreachable: "Cannot reach {app}. Check your connection and try again.", button: "Do the face check", backToHosting: "Back to Hosting" });
    expect(reportSaidIn("en")).toEqual(ENGLISH_REPORT);
    expect(blockSaidIn("en")).toEqual(ENGLISH_BLOCK);
    expect(blockWebSaidIn("en")).toEqual(ENGLISH_BLOCK_WEB);
    expect(faceSaidIn("en")).toEqual(ENGLISH_FACE);
  });

  it("what a person agrees to or relies on stands in the areas ending -terms, and nowhere in the plain ones", () => {
    expect(Object.keys(BLOCK_TERMS)).toEqual(["sureNobody", "what", "again", "againHost", "chargedLate"]);
    expect(Object.keys(BLOCK_TERMS.what)).toEqual(["customer", "host", "calls", "charged", "theirMembership", "myMembership", "notTold"]);
    expect(Object.keys(BLOCK_WEB_TERMS)).toEqual(["theirContribution", "myContribution"]);
    expect(Object.keys(FACE_CHECK_TERMS)).toEqual(["why", "agree", "noElsewhere", "noByEye", "enterWithout", "whyHold", "noHoldElsewhere", "noHoldByEye", "compareByEye"]);
    expect(Object.keys(REPORT_TERMS)).toEqual(["aboutPost", "aboutVideo", "aboutPerson", "reportWhat", "noMoney", "noMoneyBut", "noMoneyRefundNow", "noMoneyRefundLater", "receiptBlock", "picture", "standIn"]);
    expect(Object.keys(REPORT_TERMS.picture)).toEqual(["added", "has"]);
    expect(Object.keys(REPORT_TERMS.standIn)).toEqual(["notCharged", "charged", "nothingLeft", "withBank", "later", "waitingCustomer", "waitingHost", "heldWaitingCustomer", "heldWaitingHost", "letGo", "letGoShort"]);
    // The Face Check Notice itself is a legal document: its name is no sentence of an area.
    expect(FACE_NOTICE_NAME).toBe("Face Check Notice");
    for (const area of mine) for (const one of sentencesOf(AREAS[area])) expect(one.english, `${area} ${one.name}`).not.toContain("Face Check Notice");
  });

  it("a refusal's sentence stands in one refusal area only", () => {
    const refusals = (Object.keys(AREAS) as Area[]).filter((area) => area.endsWith("-refusals"));
    for (const area of ["report-refusals", "block-refusals", "face-check-refusals"] as Area[]) {
      expect(refusals).toContain(area);
      for (const one of sentencesOf(AREAS[area])) {
        for (const other of refusals) if (other !== area) expect(sentencesOf(AREAS[other]).map((theirs) => theirs.english), `${area} ${one.name} in ${other}`).not.toContain(one.english);
      }
    }
  });

  it("the phone apps carry only their own four lines; the question that names a contribution is the website's alone", () => {
    const apps = source("mobile/src/lib/words.ts");
    expect(apps).toContain('"safety-app": SAFETY_APP_WORDS');
    for (const area of mine.filter((one) => one !== "safety-app")) expect(apps, area).not.toContain(`"${area}"`);
    expect(SAFETY_APP_WORDS).toEqual({ nothingToReport: "There is nothing to report from here.", theMessage: "The message: “{quote}”", faceCheck: "Do the face check", faceCheckDone: "I have done it: join the call" });
    expect(source("mobile/src/app/report.tsx")).toContain('const own = useWords("safety-app");');
    expect(source("mobile/src/app/report.tsx")).not.toMatch(/There is nothing to report|The message: “|label="Done"/);
    expect(source("mobile/src/app/room/[id].tsx")).toContain('const faceWords = useWords("safety-app");');
    expect(source("mobile/src/app/room/[id].tsx")).not.toMatch(/Do the face check"|I have done it/);
    // No file of the door reads the website's question, by any of its names.
    const under = (folder: string): string[] => readdirSync(folder).flatMap((name) => (statSync(join(folder, name)).isDirectory() ? under(join(folder, name)) : [join(folder, name)]));
    const door = [...under("src/lib/app-door"), ...under("src/app/api/app")].filter((path) => /\.tsx?$/.test(path) && !path.endsWith(".test.ts"));
    expect(door.length).toBeGreaterThan(50);
    for (const path of door) expect(source(path), path).not.toMatch(/block-web|blockWebSaidIn|blockWhatWebSaid|BLOCK_WEB_TERMS/);
    // The files the door does read for a block do not read it either.
    for (const path of ["src/lib/safety/block-sentences.ts", "src/lib/safety/block-words.ts", "src/lib/safety/report-sentences.ts", "src/lib/safety/report-words.ts", "src/lib/safety/face-sentences.ts", "src/lib/home/safety-app-words.ts"]) expect(source(path), path).not.toMatch(/from "[^"]*block-web|BLOCK_WEB_TERMS/);
    // Nothing a store forbids stands in an area the apps are sent sentences of.
    for (const area of mine.filter((one) => one !== "block-web-terms")) for (const { english } of sentencesOf(AREAS[area])) expect(english, area).not.toMatch(/project|contribut|diary|\btip(s|ped|ping)?\b|gift/i);
    expect(sentencesOf(BLOCK_WEB_TERMS).every((one) => one.english.includes("monthly contribution"))).toBe(true);
    // The website's own pages are the ones that ask for it.
    for (const page of ["src/components/block-button.tsx", "src/app/calls/[id]/results/page.tsx", "src/lib/call-page/ended.ts"]) expect(source(page), page).toContain("blockWebSaidIn(language)");
  });

  it("no screen of a person reads the old English objects any more", () => {
    const under = (folder: string): string[] => readdirSync(folder).flatMap((name) => (statSync(join(folder, name)).isDirectory() ? under(join(folder, name)) : [join(folder, name)]));
    const old = /\b(REPORT_WORDS|REPORT_PICTURE_WORDS|BLOCK_WORDS|FACE_WORDS)\./;
    for (const path of [...under("src/app"), ...under("src/components"), ...under("src/lib/app-door")]) {
      if (!/\.tsx?$/.test(path) || path.endsWith(".test.ts") || path.startsWith("src/app/admin/")) continue;
      expect(source(path), path).not.toMatch(old);
    }
    // No mark of this piece is left on a screen.
    for (const path of ["mobile/src/app/report.tsx", "mobile/src/app/room/[id].tsx", "src/app/conversations/[id]/page.tsx", "src/app/report/actions.ts", "src/app/calls/[id]/call-room.tsx", "src/lib/app-door/connect-messages.ts", "src/lib/booking/host-note.ts"]) {
      expect(source(path), path).not.toMatch(/plans\/171, part 4(\.| \(piece 4g\):|: (the face check|report and block|what is said of a report))/);
    }
  });
});

describe("the English reads word for word as the code before the move wrote it", () => {
  const names = ["Sam", "Maya Host", "this customer"];
  const counts = [0, 1, 2, 3, 7, 21];

  it("a report: the form, the thank-yous, the receipt and the picture", () => {
    expect(REPORT_WORDS.title).toBe("Report");
    expect(REPORT_WORDS.reportPage).toBe("Report this page");
    expect(REPORT_WORDS.reportMessage).toBe("Report");
    for (const name of names) expect(REPORT_WORDS.reportPerson(name)).toBe(`Report ${name}`);
    expect(reportPersonSaid(ENGLISH_REPORT, null)).toBe("Report this person");
    expect([REPORT_WORDS.stopped, REPORT_WORDS.stopping]).toEqual(["The call has been ended for both of you.", "The call is being ended for both of you."]);
    expect(REPORT_WORDS.aboutPost).toBe("Tell us what is wrong with this post. Only our team reads this.");
    expect(POST_WORDS.aboutVideo).toBe("Tell us what is wrong with this video. Only our team reads this.");
    expect(REPORT_WORDS.aboutPerson).toBe("Only our team reads this. Reporting also blocks this person: they cannot contact you again.");
    expect([aboutSaid(ENGLISH_REPORT, "post"), aboutSaid(ENGLISH_REPORT, "video"), aboutSaid(ENGLISH_REPORT, "person")]).toEqual([REPORT_WORDS.aboutPost, POST_WORDS.aboutVideo, REPORT_WORDS.aboutPerson]);
    // "Read the rules.": the page wrote "Read the", a space, the link "rules", and a full stop.
    expect([REPORT_WORDS.readThe, REPORT_WORDS.rules]).toEqual(["Read the", "rules"]);
    expect(rulesParts(ENGLISH_REPORT)).toEqual({ before: "Read the ", link: "rules", after: "." });
    expect([REPORT_WORDS.what, REPORT_WORDS.choose, REPORT_WORDS.more, REPORT_WORDS.send]).toEqual(["What happened?", "Choose a reason", "Tell us more (optional)", "Send report"]);
    expect(REPORT_WORDS.danger).toBe("If someone is in danger right now, contact your local emergency services first.");
    for (const reference of [1, 12, 4071]) {
      expect(REPORT_WORDS.thanksPost(reference)).toBe(`Thank you. Your report is R-${reference}. We will look at it.`);
      expect(REPORT_WORDS.thanksPerson(reference)).toBe(`Thank you. Your report is R-${reference}. We will look at it, and you will not hear from this person through ${APP_NAME} again.`);
      for (const calls of counts.slice(1)) {
        expect(REPORT_WORDS.thanksNotCancelled(reference, calls)).toBe(
          `Thank you. Your report is R-${reference}. This person is blocked, but ${calls} future ${calls === 1 ? "call" : "calls"} between you could not be cancelled just now. Please cancel ${calls === 1 ? "it" : "them"} from your calls page, or block this person again in a minute.`,
        );
      }
      expect(REPORT_WORDS.thanksCallsUnsure(reference)).toBe(`Thank you. Your report is R-${reference}. This person is blocked, but we could not confirm that the future calls between you were cancelled. Please look at your calls page, or block this person again.`);
      expect(REPORT_WORDS.savedNotBlocked(reference)).toBe(`Your report was saved: R-${reference}. This person is not blocked yet. Please block them.`);
      expect(REPORT_WORDS.savedBlockUnknown(reference)).toBe(`Your report was saved: R-${reference}. We could not confirm the block. Please block this person to make sure.`);
      expect(yourReportSaid(ENGLISH_REPORT, reference)).toBe(`Your report is R-${reference}.`);
    }
    expect(REPORT_WORDS.receiptTitle).toBe("My report");
    expect(REPORT_WORDS.receiptBlock).toBe("The button below blocks the person this report is about, or tries again. A call you booked with them after this report, and can no longer cancel for free, is charged in full.");
    expect(REPORT_WORDS.receiptBlockButton).toBe("Block this person");
    // The website's box wrote the button's words and a question mark.
    expect(BLOCKING_WORDS.titleNobody).toBe(`${REPORT_WORDS.receiptBlockButton}?`);
    expect(REPORT_WORDS.wrong).toBe("Something went wrong. Please try again.");
    expect(REPORT_PICTURE_WORDS).toEqual({
      title: "Add a picture (optional)",
      change: "Change the picture",
      button: "Add the picture",
      added: `Your picture was added to this report. Only ${APP_NAME}'s team sees it.`,
      has: `This report has a picture. Only ${APP_NAME}'s team sees it, and it is deleted ${REPORT_PICTURE_MONTHS} months after we close the report, unless it is still needed for an open case.`,
      already: "This report already has a picture. A report can have one.",
      closed: "This report is closed, so no picture can be added to it.",
      notForThis: "A picture cannot be added to a report for this reason.",
      onWebsite: "Add a picture on the website",
    });
    expect(pictureSaid(ENGLISH_REPORT)).toEqual({ title: REPORT_PICTURE_WORDS.title, change: REPORT_PICTURE_WORDS.change, button: REPORT_PICTURE_WORDS.button, added: REPORT_PICTURE_WORDS.added, has: REPORT_PICTURE_WORDS.has, onWebsite: REPORT_PICTURE_WORDS.onWebsite });
    // The thank-you with what follows it about money: two whole sentences, a space between them.
    expect(reportNotice({ reference: 7, block: "done", callsNotCancelled: 0 }, noMoneySaid(ENGLISH_REPORT, "now")).notice).toBe(
      `Thank you. Your report is R-7. We will look at it, and you will not hear from this person through ${APP_NAME} again. A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page.`,
    );
    expect(reportNotice({ reference: 7, block: "none", callsNotCancelled: 0 })).toEqual({ notice: "Thank you. Your report is R-7. We will look at it.", needsReceipt: false });
    expect(reportNotice({ reference: 7, block: "not_done", callsNotCancelled: 0 }).needsReceipt).toBe(true);
  });

  it("the reasons: the form shows the founder's own labels to an English reader, and only the key is saved", async () => {
    const { REPORT_REASONS } = await vi.importActual<typeof import("./reports")>("./reports").catch(() => ({ REPORT_REASONS: null }));
    const labels: Record<string, string> = {
      impersonation: "Pretending to be someone else",
      sexual: "Nudity or sexual content",
      under18: "Someone under 18",
      threats: "Harassment or threats",
      offsite: `Asked to pay outside ${APP_NAME}`,
      stand_in: "Someone else took my call",
      other: "Something else",
    };
    for (const [key, label] of Object.entries(labels)) expect(reasonSaid(ENGLISH_REPORT, key, "the founder's label")).toBe(label);
    // A key the words do not know is said with the label it came with.
    expect(reasonSaid(ENGLISH_REPORT, "a new reason", "A new reason")).toBe("A new reason");
    if (REPORT_REASONS) expect(Object.fromEntries(REPORT_REASONS.map((one) => [one.key, one.label]))).toEqual(labels);
  });

  it("what a report does to the money, on the screen after a call and after the report", () => {
    for (const name of names) expect(END_WORDS.reportWhat(name)).toBe(`Tell us what happened. Only our team reads it. Reporting also blocks ${name}.`);
    expect(reportWhatSaid(ENGLISH_REPORT, "Sam")).toBe(END_WORDS.reportWhat("Sam"));
    expect(END_WORDS.reportNoMoney).toBe("A report does not change what this call is charged.");
    expect(END_WORDS.reportNoMoneyBut).toBe(`A report does not change what this call is charged, with one exception: if you report that someone else took your call and you were in the call together for 3 minutes or less, you are not charged.`);
    expect(noMoneyButSaid(ENGLISH_REPORT)).toBe(END_WORDS.reportNoMoneyBut);
    expect([END_WORDS.thanksNoMoney("no"), END_WORDS.thanksNoMoney("now"), END_WORDS.thanksNoMoney("later")]).toEqual([
      "A report does not change what this call is charged.",
      "A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page.",
      "A report does not change what this call is charged. If something went wrong on this call, you can ask for a refund on its results page, once its booked time is over.",
    ]);
  });

  it("a block: the button, the question before it, and what it did", () => {
    // What the box says since plans/203, part D: only what stands between the two, each piece one whole sentence.
    type Between = { calls?: boolean; charged?: boolean; theirMembership?: boolean; myMembership?: boolean; theirContribution?: boolean; myContribution?: boolean };
    const blockWhat = (name: string, forApp: { memberships: boolean } | undefined, other: "host" | "customer", between: Between = {}) => {
      const members = !forApp || forApp.memberships;
      return [
        other === "host" ? `You will have no more calls with ${name}, and ${name} can no longer write to you.` : `${name} can no longer request calls from you or write to you.`,
        between.calls ? `Your booked calls with ${name} are cancelled.` : null,
        between.calls && between.charged ? "A call you can no longer cancel for free is charged in full." : null,
        members && between.theirMembership ? `${name}'s membership with you ends.` : null,
        members && between.myMembership ? `Your membership with ${name} ends.` : null,
        !forApp && between.theirContribution ? `${name}'s monthly contribution to you ends.` : null,
        !forApp && between.myContribution ? `Your monthly contribution to ${name} ends.` : null,
        `${name} is not told that you blocked them.`,
      ]
        .filter((one) => one !== null)
        .join(" ");
    };
    const everything: Between = { calls: true, charged: true, theirMembership: true, myMembership: true, theirContribution: true, myContribution: true };
    const done = "Blocked. You will have no more calls with each other, and any requests or future calls between you have ended.";
    const notCancelled = (calls: number) => `Blocked. ${calls} future ${calls === 1 ? "call" : "calls"} between you could not be cancelled just now; please cancel ${calls === 1 ? "it" : "them"} from your calls page, or try again in a minute.`;
    const chargedLate = (calls: number) => (calls === 1 ? "One call was cancelled after its free cancellation time, so it is charged in full." : `${calls} calls were cancelled after their free cancellation time, so they are charged in full.`);

    for (const name of names) {
      expect(BLOCK_WORDS.label(name)).toBe(`Block ${name}`);
      expect(BLOCK_WORDS.title(name)).toBe(`Block ${name}?`);
      expect(END_WORDS.blocked(name)).toBe(`You have blocked ${name}.`);
      expect(END_WORDS.blockAgain(name)).toBe(`Block ${name} again`);
      // The results page wrote the button's words and a question mark over its box.
      expect(blockAgainSaid(ENGLISH_BLOCK, name, true)).toBe(`${END_WORDS.blockAgain(name)}?`);
      expect(END_WORDS.reportOrBlock(name)).toBe(`Report or block ${name}`);
      for (const other of ["host", "customer"] as const) {
        for (const forApp of [undefined, { memberships: true }, { memberships: false }])
          for (const between of [{}, { calls: true }, { calls: true, charged: true }, { theirMembership: true }, { myMembership: true, myContribution: true }, everything]) expect(END_WORDS.blockWhat(name, forApp, other, between), `${name} ${other}`).toBe(blockWhat(name, forApp, other, between));
        expect(END_WORDS.blockAgainWhat(name, other)).toBe(`Blocking again tries once more to cancel any calls with ${name} that are still to come.${other === "host" ? " One you can no longer cancel for free is charged in full." : ""} ${name} is not told.`);
        expect(blockWhatWebSaid(ENGLISH_BLOCK_WEB, ENGLISH_BLOCK, byName(name), other, { ...NOTHING_BETWEEN, theirContribution: false, myContribution: false })).toBe(blockWhat(name, undefined, other));
        expect(blockWhatWebSaid(ENGLISH_BLOCK_WEB, ENGLISH_BLOCK, byName(name), other, { calls: true, charged: true, theirMembership: true, myMembership: true, theirContribution: true, myContribution: true })).toBe(blockWhat(name, undefined, other, everything));
      }
    }
    expect(END_WORDS.blockWhat("Sam")).toBe(blockWhat("Sam", undefined, "customer"));
    expect(END_WORDS.blockAgainWhat("Sam")).toBe("Blocking again tries once more to cancel any calls with Sam that are still to come. Sam is not told.");
    // With no name to show: whole sentences of their own, which read as the old one did with "This person" put in.
    expect(blockLabelSaid(ENGLISH_BLOCK, null)).toBe("Block this person");
    expect(blockTitleSaid(ENGLISH_BLOCK, null)).toBe("Block this person?");
    expect(BLOCK_WORDS.sure).toBe("This person and you will have no more calls with each other, and any requests or future calls between you end.");
    // A person named by a stand-in: small inside the sentence, with a capital where the sentence begins.
    expect(blockWhatSaid(ENGLISH_BLOCK, { name: "this customer", first: "This customer" }, "customer", { ...NOTHING_BETWEEN, calls: true, theirMembership: true })).toBe(
      "This customer can no longer request calls from you or write to you. Your booked calls with this customer are cancelled. This customer's membership with you ends. This customer is not told that you blocked them.",
    );
    // A call that is charged is only said with booked calls, and the last line is there in every case.
    expect(blockWhatSaid(ENGLISH_BLOCK, byName("Maya"), "host", { ...NOTHING_BETWEEN, charged: true })).toBe("You will have no more calls with Maya, and Maya can no longer write to you. Maya is not told that you blocked them.");
    expect(blockWhatSaid(ENGLISH_BLOCK, byName("Maya"), "host", { ...NOTHING_BETWEEN, calls: true, charged: true, myMembership: true })).toBe(
      "You will have no more calls with Maya, and Maya can no longer write to you. Your booked calls with Maya are cancelled. A call you can no longer cancel for free is charged in full. Your membership with Maya ends. Maya is not told that you blocked them.",
    );
    expect([BLOCK_WORDS.yes, BLOCK_WORDS.no, BLOCK_WORDS.done, BLOCK_WORDS.wrong]).toEqual(["Block", "Not now", done, "Something went wrong. Please try again."]);
    for (const calls of counts.slice(1)) expect(BLOCK_WORDS.notCancelled(calls)).toBe(notCancelled(calls));
    for (const callsNotCancelled of counts) {
      for (const callsChargedLate of counts) {
        const first = callsNotCancelled > 0 ? notCancelled(callsNotCancelled) : done;
        expect(BLOCK_WORDS.after({ callsNotCancelled, callsChargedLate })).toBe(callsChargedLate > 0 ? `${first} ${chargedLate(callsChargedLate)}` : first);
      }
    }
    expect([blockedSaid(ENGLISH_BLOCK, "Sam"), reportOrBlockSaid(ENGLISH_BLOCK, "Sam")]).toEqual(["You have blocked Sam.", "Report or block Sam"]);
  });

  it('"Decline and block", on a call asked for right now', () => {
    expect(NOW_WORDS.declineAndBlock).toBe("Decline and block");
    for (const name of names) {
      expect(NOW_WORDS.blockSure(name, "website")).toBe(`Decline this call and block ${name}? They will not be able to ask you for a call again. You can undo a block on your account page.`);
      expect(NOW_WORDS.blockSure(name, "app")).toBe(`Decline this call and block ${name}? They will not be able to ask you for a call again.`);
      expect(declineAndBlockSureSaid(ENGLISH_BLOCK, name, "app")).toBe(NOW_WORDS.blockSure(name, "app"));
    }
    expect([NOW_WORDS.blockYes, NOW_WORDS.blockNo, NOW_WORDS.blockFailed, NOW_WORDS.blockAgain, NOW_WORDS.declinedAndBlocked]).toEqual([
      "Yes, decline and block",
      "No",
      "The call was declined, but the block did not go through.",
      "Try the block again",
      "Declined and blocked. They cannot ask you for a call again.",
    ]);
  });

  it('"someone else took my call": the thank-you, the receipt of a payment that waits, and what is saved', () => {
    expect(STAND_IN_WORDS.notForYou).toBe("This reason is for a call you were in together with the host.");
    expect(STAND_IN_WORDS.already(12)).toBe("You have already told us that someone else took this call. Your report is R-12.");
    expect(STAND_IN_WORDS.tooLate).toBe("This can be reported for 24 hours after the call.");
    expect((["not_charged", "charged", "nothing_left", "with_bank", "later"] as const).map((money) => STAND_IN_WORDS.thanks(money))).toEqual([
      "You are not charged for this call.",
      "This call is charged as usual.",
      "Nothing is charged for this call.",
      "The charge for this call is disputed at your bank, and your bank decides it.",
      "We will email you whether this call is charged.",
    ]);
    expect(standInThanksSaid(ENGLISH_REPORT, "later")).toBe(STAND_IN_WORDS.thanks("later"));
    const customer = "You told us that someone else took this call. We will email you whether it is charged.";
    const host = `${APP_NAME} is looking into this call. Nothing is charged or paid until that is decided.`;
    expect([STAND_IN_WORDS.waiting("customer", 5), STAND_IN_WORDS.waiting("host", 5)]).toEqual([customer, host]);
    // The receipt wrote what is held, a space, and the sentence: now one whole sentence that reads the same.
    expect(standInWaitingSaid(ENGLISH_STAND_IN, "customer", "$50.00")).toBe(`$50.00 is held. ${customer}`);
    expect(standInWaitingSaid(ENGLISH_STAND_IN, "host", "$50.00")).toBe(`$50.00 is held. ${host}`);
    // The founder's own line keeps the report's number, and is hers alone.
    expect(STAND_IN_WORDS.waiting("admin", 5)).toBe("A customer reported that someone else took this call (R-5). The app decides the charge once the call's record is final.");
    // What is saved, byte for byte: the sentence a rule reads the number out of, the note of a hold let go, the refund's sentence.
    expect(standInReviewReason(31)).toBe("A customer reported that someone else took this call (R-31).");
    expect(standInReferenceOf(standInReviewReason(31))).toBe(31);
    // (Plan 179: they say what happened, the report and the founder's 3 minutes, and no longer that anybody "found" anything.)
    expect(STAND_IN_WORDS.letGo).toBe("The customer reported that someone else took this call, and the two were in it together for 3 minutes or less. Nothing is charged.");
    expect(STAND_IN_WORDS.refundSentence).toBe("The customer reported that someone else took this call, and the two were in it together for 3 minutes or less.");
    expect(STAND_IN_WORDS.buttonByEye).toBe("I compared: it is her");
    expect([STAND_IN_CONFIRMED, STAND_IN_BY_EYE, STAND_IN_NEVER_TOGETHER]).toEqual(["Someone else took this call.", "Staff compared the pictures by eye: it is her.", "The call's record shows that the two were never in the call together."]);
    // A report the host's own check closed by itself: the reason names her, the check and the day (by UTC).
    expect(passedFaceNote("Maya Lee", new Date("2026-12-26T23:59:00Z"))).toBe("Maya Lee passed a face check before the call on 26 December 2026.");
    expect(passedIdNote("Maya Lee", new Date("2027-01-02T00:00:00Z"))).toBe("Maya Lee passed a new ID check on 2 January 2027.");
    for (const saved of [standInReviewReason(31), STAND_IN_WORDS.refundSentence]) expect(sentencesOf(REPORT_TERMS).map((one) => one.english)).not.toContain(saved);
  });

  it("the face check: its page, what she agrees to, and what keeps her out", () => {
    expect(FACE_TRIES).toBe(3);
    expect([FACE_WORDS.title, FACE_WORDS.button, FACE_WORDS.backToCall, FACE_WORDS.start]).toEqual(["Face check", "Do the face check", "Back to my call", "Start the face check"]);
    expect(FACE_WORDS.needed).toBe("Before you enter this call, please do a quick face check. A customer told us that someone else took one of your calls. One check that passes is enough.");
    expect(FACE_WORDS.noTries("help@example.test")).toBe("The face check did not pass 3 times, so you cannot enter this call. The customer is not charged for it. If you are the host of this page, write to help@example.test and a person will look at it.");
    expect(FACE_WORDS.why).toBe(
      "A customer told us that someone else took one of your calls. So we ask for one quick face check before this call. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept.",
    );
    expect(FACE_WORDS.notNeeded).toBe("No face check is needed for this call.");
    expect(FACE_WORDS.notOpenYet).toBe("The face check opens when the call's room opens, 5 minutes before the call starts. Please come back then.");
    expect(FACE_WORDS.done).toBe("Done. You can enter your call now.");
    expect(FACE_WORDS.doneFromApp).toBe(`If you came here from the ${APP_NAME} app, close this page and go back to the app.`);
    expect([FACE_WORDS.noticeTitle(false), FACE_WORDS.noticeTitle(true), FACE_WORDS.noticeOpen]).toEqual(["Face Check Notice", "Face Check Notice (draft, not in force yet)", "open it on its own page"]);
    expect(FACE_WORDS.agree).toBe(`I have read this notice, and I agree that Amazon Web Services, for ${APP_NAME}, checks that I am a live person and compares my face with the picture from my identity check, as the notice describes.`);
    expect(FACE_WORDS.agreeNeeded).toBe("Please tick the box first. Without it no face check is made.");
    for (const left of [0, 1, 2, 3]) {
      expect(FACE_WORDS.tries(left)).toBe(`${left} of 3 tries left for this call`);
      expect(FACE_WORDS.failed(left)).toBe(`That did not pass. Please try again, with your face well lit and nothing covering it. ${left === 1 ? "You have 1 try left." : `You have ${left} tries left.`}`);
    }
    // The page shows the count only once a try is used: nothing the first time.
    expect([3, 2, 1].map((left) => faceTriesShown(ENGLISH_FACE, left))).toEqual([null, "2 of 3 tries left for this call", "1 of 3 tries left for this call"]);
    expect(FACE_WORDS.noElsewhere).toBe("You do not have to agree. If you do not, you cannot enter this call, and the customer is not charged for it.");
    expect(FACE_WORDS.noByEye).toBe("You do not have to agree. If you do not, you can still enter this call, and a person on our team compares your pictures by eye instead.");
    expect(FACE_WORDS.enterWithout).toBe("I do not agree: enter without the face check");
    expect(FACE_WORDS.notFinished).toBe("The check was not finished. Please start it again.");
    expect(FACE_WORDS.couldNot).toBe("The face check could not be made just now. Nothing was counted. Please try again.");
    expect(FACE_WORDS.notSetUp("help@example.test")).toBe("The face check is not available right now, so you cannot enter this call yet. Our team has been told. You can also write to help@example.test.");
    expect(FACE_WORDS.notReached).toBe(`Cannot reach ${APP_NAME}. Check your connection and try again.`);
    expect(FACE_WORDS.cameraProblem).toBe("The camera could not be used, or the check was stopped. Nothing was counted. Please try again.");
    expect(FACE_WORDS.noIdPicture("help@example.test")).toBe("The face check cannot be made: the picture from your identity check could not be used. You cannot enter this call until our team has looked. They have been told. You can also write to help@example.test.");
    // The email to the host is written in her language from the area "safety-email-terms" (part 5, piece 5j); in English it is as before.
    expect(FACE_WORDS.hostSubject).toBe("A face check before your next call");
    expect(FACE_WORDS.newIdNeeded).toBe("Before you enter this call, please do the identity check again. A customer told us that someone else took one of your calls, and the picture from your first identity check is no longer there to compare with.");
    expect(FACE_WORDS.byEyeWaits("help@example.test")).toBe("We could not tell by ourselves that your new identity check shows the same ID as your earlier one, so a person on our team compares the pictures. You cannot enter this call until they have. They have been told. You can also write to help@example.test.");
    expect(FACE_WORDS.newIdButton).toBe("Do the identity check");
    expect(AREAS["safety-email-terms"].faceSubject).toBe(FACE_WORDS.hostSubject);
  });

  it("a host on hold (plans/179, part 3): her box, the check she starts from her own pages, and what it answers", () => {
    expect([HOLD_CHECK_PAGE, NO_CALL]).toEqual(["/face-check", ""]);
    expect(FACE_WORDS.holdNotice).toBe("Customers told us that someone other than you took their calls. Nobody can book you until you pass a face check.");
    expect(FACE_WORDS.whyHold).toBe(
      "Customers told us that someone other than you took their calls. So we ask for one quick face check before anyone can book you again. You look into your camera for a few seconds, and the picture is compared with the one from your identity check. Nothing of it is kept.",
    );
    expect(FACE_CHECK_TERMS.noHoldElsewhere).toBe("You do not have to agree. If you do not, nobody can book you until you do.");
    expect(FACE_CHECK_TERMS.noHoldByEye).toBe("You do not have to agree. If you do not, a person on our team compares your pictures by eye instead, and you can be booked again once they have.");
    expect(FACE_CHECK_TERMS.compareByEye).toBe("I do not agree: compare by eye");
    expect([FACE_WORDS.holdNotNeeded, FACE_WORDS.holdDone]).toEqual(["No face check is needed.", "Done. You can be booked again."]);
    expect(FACE_WORDS.holdNoTries("help@example.test")).toBe("The face check did not pass 3 times. You can try again in 24 hours, or write to help@example.test and a person will look at it.");
    expect(FACE_CHECK_REFUSALS.holdNotSetUp).toBe("The face check is not available right now. Our team has been told. You can also write to {supportEmail}.");
    expect(FACE_CHECK_REFUSALS.holdNoIdPicture).toBe("The face check cannot be made: the picture from your identity check could not be used. Our team has been told and will look. You can also write to {supportEmail}.");
    // No sentence of the check that belongs to no call speaks of "this call".
    for (const name of ["holdNotNeeded", "holdDone", "holdNoTries", "holdSaidNo", "holdNewIdNeeded", "holdNotSetUp", "holdNoIdPicture"] as const) expect(FACE_CHECK_REFUSALS[name], name).not.toContain("call.");
    expect(FACE_WORDS.holdSaidNo("help@example.test")).toBe("A person on our team compares your pictures by eye. You can be booked again once they have. They have been told. You can also write to help@example.test.");
    expect(FACE_WORDS.holdNewIdNeeded).toBe("Please do the identity check again. Customers told us that someone other than you took their calls, and the picture from your first identity check is no longer there to compare with.");
    // The count is for 24 hours, and shown only once a try is used.
    expect([3, 2, 1, 0].map((left) => holdTriesShown(ENGLISH_FACE, left))).toEqual([null, "2 of 3 tries left for now", "1 of 3 tries left for now", "0 of 3 tries left for now"]);
    // Never who, and never how many: no sentence of hers has a number of customers or reports in it.
    for (const one of [FACE_WORDS.holdNotice, FACE_WORDS.whyHold, FACE_WORDS.holdNewIdNeeded, FACE_WORDS.holdText("Maya", "https://app.example.test", "help@example.test")]) expect(one).not.toMatch(/\b(two|second|2|reports?)\b/i);
    // Staff's own emails, English for good: nothing to decide.
    expect(FACE_WORDS.holdStaffSubject("Maya Lopez")).toBe("A host is on hold: Maya Lopez");
    expect(FACE_WORDS.holdStaffText({ name: "Maya Lopez", email: "maya@example.test" }, "https://app.example.test/admin/reports")).toBe(
      "The app has put Maya Lopez (maya@example.test) on hold by itself: two different customers reported that someone else took their paid call with this host. Nobody can book the host, send a request or become a member until the host passes a face check. No call and no membership was cancelled, and no money moved.\n\nThere is nothing to decide. The hold lifts by itself when the host passes a face check. The reports:\nhttps://app.example.test/admin/reports",
    );
    expect([FACE_WORDS.holdCheckStaffSubject("declined", "Maya Lopez"), FACE_WORDS.holdCheckStaffSubject("not_set_up", "Maya Lopez")]).toEqual(["Please compare by eye: Maya Lopez", "Face check cannot be made: Maya Lopez"]);
  });

  it("what a report, a block and a picture are refused with", () => {
    expect(REPORT_REFUSALS).toEqual({
      profileNotFound: "Profile not found.",
      messageGone: "That message is no longer there.",
      notUnderstood: "Report not understood.",
      tooLong: "Please keep it under {max, plural, one {{max} character} other {{max} characters}}.",
      self: "You cannot report yourself.",
      tooMany: "You have sent a lot of reports today. If something urgent is happening, write to {supportEmail}.",
      standInNotForYou: "This reason is for a call you were in together with the host.",
      standInAlready: "You have already told us that someone else took this call. Your report is R-{reference}.",
      standInTooLate: "This can be reported for {hours} hours after the call.",
      pictureAlready: "This report already has a picture. A report can have one.",
      pictureClosed: "This report is closed, so no picture can be added to it.",
      pictureNotForThis: "A picture cannot be added to a report for this reason.",
      // New with the apps' picture button (plans/203, part 3): the report stands, its picture did not get through.
      pictureNotAdded: "Your picture was not added to this report.",
    });
    expect(new Refusal(REPORT_REFUSALS.tooLong, { max: REPORT_TEXT_MAX }).message).toBe("Please keep it under 2000 characters.");
    expect(new Refusal(REPORT_REFUSALS.tooMany, { supportEmail: "help@example.test" }).message).toBe("You have sent a lot of reports today. If something urgent is happening, write to help@example.test.");
    expect(BLOCK_REFUSALS).toEqual({ self: "You cannot block yourself.", personNotFound: "Person not found." });
  });
});

describe("a reader of another language reads the same things in their own order", () => {
  // A made-up language: every sentence turned round, the name and the number in another place than English has them.
  const report: ReportSaid = {
    own: translated(REPORT_PAGE_WORDS, {
      reportPerson: ["Report {name}", "{name} melden"],
      reportThisPerson: ["Report this person", "Diese Person melden"],
      readRules: ["Read the <rules>rules</rules>.", "Die <rules>Regeln</rules> lesen."],
      "reasons.offsite": ["Asked to pay outside {app}", "Zahlung außerhalb von {app} verlangt"],
      thanksPerson: [REPORT_PAGE_WORDS.thanksPerson, "Über {app} hören Sie von dieser Person nichts mehr. Ihre Meldung: R-{reference}."],
      thanksNotCancelled: [REPORT_PAGE_WORDS.thanksNotCancelled, "Meldung R-{reference}: {calls, plural, one {# Anruf wurde} other {# Anrufe wurden}} noch nicht abgesagt."],
      yourReport: ["Your report is R-{reference}.", "R-{reference} ist Ihre Meldung."],
    }),
    terms: translated(REPORT_TERMS, {
      reportWhat: [REPORT_TERMS.reportWhat, "Mit der Meldung wird {name} auch blockiert."],
      noMoney: [REPORT_TERMS.noMoney, "Eine Meldung ändert den Preis nicht."],
      noMoneyBut: [REPORT_TERMS.noMoneyBut, "Bis {minutes} Minuten zusammen wird nichts berechnet."],
      "picture.has": [REPORT_TERMS.picture.has, "Nach {months, plural, one {# Monat} other {# Monaten}} löscht {app} das Bild."],
      "standIn.later": [REPORT_TERMS.standIn.later, "Ob der Anruf berechnet wird, schreiben wir Ihnen."],
    }),
    shared: { report: "Melden", reportPage: "Diese Seite melden", wrong: "Etwas ging schief.", other: "Etwas anderes" },
    language: "de",
  };
  const blocking: BlockSaid = {
    own: translated(BLOCKING_WORDS, {
      title: ["Block {name}?", "{name} blockieren?"],
      blockAgain: ["Block {name} again", "{name} noch einmal blockieren"],
      blockAgainTitle: ["Block {name} again?", "{name} noch einmal blockieren?"],
      notCancelled: [BLOCKING_WORDS.notCancelled, "Blockiert. Nicht abgesagt: {calls, plural, one {# Anruf} other {# Anrufe}}."],
      done: [BLOCKING_WORDS.done, "Blockiert."],
      "now.sureInApp": [BLOCKING_WORDS.now.sureInApp, "Ablehnen und {name} blockieren?"],
    }),
    terms: translated(BLOCK_TERMS, {
      "what.customer": [BLOCK_TERMS.what.customer, "{first} kann Sie nicht mehr anfragen."],
      "what.calls": [BLOCK_TERMS.what.calls, "Ihre Anrufe mit {name} werden abgesagt."],
      "what.notTold": [BLOCK_TERMS.what.notTold, "{first} erfährt nicht, dass Sie blockiert haben."],
      againHost: [BLOCK_TERMS.againHost, "{first} erfährt nichts. Noch einmal: die Anrufe mit {name} werden abgesagt."],
      chargedLate: [BLOCK_TERMS.chargedLate, "{calls, plural, one {Ein Anruf wird voll berechnet.} other {# Anrufe werden voll berechnet.}}"],
    }),
    shared: { label: "{name} blockieren", notNow: "Nicht jetzt", no: "Nein", wrong: "Etwas ging schief." },
    language: "de",
  };
  const web: BlockWebSaid = { web: translated(BLOCK_WEB_TERMS, { myContribution: [BLOCK_WEB_TERMS.myContribution, "Ihr monatlicher Beitrag an {name} endet."] }), language: "de" };
  const all = { calls: true, charged: false, theirMembership: false, myMembership: false, theirContribution: false, myContribution: true };
  const face: FaceSaid = {
    own: translated(FACE_CHECK_WORDS, { tries: [FACE_CHECK_WORDS.tries, "Noch {left} von {tries, plural, one {# Versuch} other {# Versuchen}}"] }),
    terms: translated(FACE_CHECK_TERMS, { agree: [FACE_CHECK_TERMS.agree, "Für {app} darf Amazon Web Services mein Gesicht vergleichen."] }),
    refusals: translated(FACE_CHECK_REFUSALS, {
      noTries: [FACE_CHECK_REFUSALS.noTries, "Schreiben Sie an {supportEmail}: die Prüfung ist {tries, plural, one {# Mal} other {# Mal}} gescheitert."],
      failed: [FACE_CHECK_REFUSALS.failed, "{left, plural, one {Noch # Versuch.} other {Noch # Versuche.}} Bitte noch einmal."],
    }),
    shared: { noticeDraft: "Entwurf: {notice}", noticeOpen: "auf eigener Seite öffnen", unreachable: "{app} ist nicht erreichbar.", button: "Zur Gesichtsprüfung", backToHosting: "Zurück" },
    language: "de",
  };
  const standIn: StandInSaid = {
    standIn: translated(REPORT_TERMS.standIn, {
      waitingHost: [REPORT_TERMS.standIn.waitingHost, "Bis zur Entscheidung von {app} wird nichts berechnet."],
      heldWaitingCustomer: [REPORT_TERMS.standIn.heldWaitingCustomer, "{app} prüft Ihre Meldung. Vorgemerkt bleiben {amount}."],
      letGo: [REPORT_TERMS.standIn.letGo, "Nichts wird berechnet: {app} hat festgestellt, dass jemand anderes den Anruf geführt hat."],
      letGoShort: [REPORT_TERMS.standIn.letGoShort, "Nichts wird berechnet: gemeldet, und höchstens {minutes} Minuten zusammen."],
    }),
    language: "de",
  };

  it("a report", () => {
    expect([reportPersonSaid(report, "Sam"), reportPersonSaid(report, null)]).toEqual(["Sam melden", "Diese Person melden"]);
    // The link stands where the language puts it.
    expect(rulesParts(report)).toEqual({ before: "Die ", link: "Regeln", after: " lesen." });
    expect(rulesParts({ ...report, own: { ...report.own, readRules: "Regeln lesen" as typeof REPORT_PAGE_WORDS.readRules } })).toEqual({ before: "", link: "Regeln lesen", after: "" });
    expect(reasonSaid(report, "offsite", "the founder's")).toBe(`Zahlung außerhalb von ${APP_NAME} verlangt`);
    expect(reasonSaid(report, "other", "the founder's")).toBe("Etwas anderes");
    // A sentence nobody has translated yet is said in English.
    expect(reasonSaid(report, "threats", "the founder's")).toBe("Harassment or threats");
    expect(reportWhatSaid(report, "Sam")).toBe("Mit der Meldung wird Sam auch blockiert.");
    expect(noMoneyButSaid(report)).toBe("Bis 3 Minuten zusammen wird nichts berechnet.");
    expect(yourReportSaid(report, 12)).toBe("R-12 ist Ihre Meldung.");
    expect(reportNotice({ reference: 12, block: "done", callsNotCancelled: 0 }, noMoneySaid(report, "no"), report)).toEqual({ notice: `Über ${APP_NAME} hören Sie von dieser Person nichts mehr. Ihre Meldung: R-12. Eine Meldung ändert den Preis nicht.`, needsReceipt: false });
    expect(reportNotice({ reference: 12, block: "done", callsNotCancelled: 1 }, null, report).notice).toBe("Meldung R-12: 1 Anruf wurde noch nicht abgesagt.");
    expect(reportNotice({ reference: 12, block: "done", callsNotCancelled: 4 }, standInThanksSaid(report, "later"), report).notice).toBe("Meldung R-12: 4 Anrufe wurden noch nicht abgesagt. Ob der Anruf berechnet wird, schreiben wir Ihnen.");
    expect(pictureSaid(report).has).toBe(`Nach ${REPORT_PICTURE_MONTHS} Monaten löscht ${APP_NAME} das Bild.`);
  });

  it("a block", () => {
    expect([blockLabelSaid(blocking, "Sam"), blockTitleSaid(blocking, "Sam"), blockAgainSaid(blocking, "Sam"), blockAgainSaid(blocking, "Sam", true)]).toEqual(["Sam blockieren", "Sam blockieren?", "Sam noch einmal blockieren", "Sam noch einmal blockieren?"]);
    expect(blockWhatSaid(blocking, { name: "dieser Kundin", first: "Diese Kundin" }, "customer", { ...NOTHING_BETWEEN, calls: true })).toBe("Diese Kundin kann Sie nicht mehr anfragen. Ihre Anrufe mit dieser Kundin werden abgesagt. Diese Kundin erfährt nicht, dass Sie blockiert haben.");
    expect(blockAgainWhatSaid(blocking, byName("Sam"), "host")).toBe("Sam erfährt nichts. Noch einmal: die Anrufe mit Sam werden abgesagt.");
    expect(blockAfterSaid(blocking, { callsNotCancelled: 0, callsChargedLate: 0 })).toBe("Blockiert.");
    expect(blockAfterSaid(blocking, { callsNotCancelled: 2, callsChargedLate: 1 })).toBe("Blockiert. Nicht abgesagt: 2 Anrufe. Ein Anruf wird voll berechnet.");
    expect(blockAfterSaid(blocking, { callsNotCancelled: 1, callsChargedLate: 3 })).toBe("Blockiert. Nicht abgesagt: 1 Anruf. 3 Anrufe werden voll berechnet.");
    expect(declineAndBlockSureSaid(blocking, "Sam", "app")).toBe("Ablehnen und Sam blockieren?");
    // The website's own sentence stands before the last line; a piece that still waits for its translation is said in English.
    expect(blockWhatWebSaid(web, blocking, byName("Maya"), "host", all)).toBe("You will have no more calls with Maya, and Maya can no longer write to you. Ihre Anrufe mit Maya werden abgesagt. Ihr monatlicher Beitrag an Maya endet. Maya erfährt nicht, dass Sie blockiert haben.");
  });

  it("the website's box in a conversation: a stand-in for a name that cannot be read follows each sentence", () => {
    // The page hands "this person" over as a function of the language, as the door does, never as fixed English.
    const nobody = byName((inside: string) => (inside === "de" ? "diese Person" : "this person"));
    expect(blockWhatWebSaid(web, blocking, nobody, "host", all)).toBe("You will have no more calls with this person, and this person can no longer write to you. Ihre Anrufe mit diese Person werden abgesagt. Ihr monatlicher Beitrag an diese Person endet. diese Person erfährt nicht, dass Sie blockiert haben.");
    // A sentence that still waits in English keeps the English stand-in, and reads to the letter as before.
    expect(blockWhatWebSaid({ web: BLOCK_WEB_TERMS, language: "de" }, { ...ENGLISH_BLOCK, language: "de" }, nobody, "host", all)).toBe(blockWhatWebSaid(ENGLISH_BLOCK_WEB, ENGLISH_BLOCK, byName("this person"), "host", all));
    expect(blockWhatWebSaid(ENGLISH_BLOCK_WEB, ENGLISH_BLOCK, nobody, "customer", all)).toBe(blockWhatWebSaid(ENGLISH_BLOCK_WEB, ENGLISH_BLOCK, byName("this person"), "customer", all));
  });

  it("the face check", () => {
    expect([faceTriesSaid(face, 2), faceFailedSaid(face, 1), faceFailedSaid(face, 2)]).toEqual(["Noch 2 von 3 Versuchen", "Noch 1 Versuch. Bitte noch einmal.", "Noch 2 Versuche. Bitte noch einmal."]);
    expect(faceNoTriesSaid(face, "help@example.test")).toBe("Schreiben Sie an help@example.test: die Prüfung ist 3 Mal gescheitert.");
    expect(faceAgreeSaid(face)).toBe(`Für ${APP_NAME} darf Amazon Web Services mein Gesicht vergleichen.`);
    // The notice keeps its English name, as the document itself does.
    expect([faceNoticeTitleSaid(face, false), faceNoticeTitleSaid(face, true)]).toEqual(["Face Check Notice", "Entwurf: Face Check Notice"]);
  });

  it('"someone else took my call": the receipt, and the saved note looked up when it is shown', () => {
    expect(standInWaitingSaid(standIn, "host")).toBe(`Bis zur Entscheidung von ${APP_NAME} wird nichts berechnet.`);
    expect(standInWaitingSaid(standIn, "customer", "$50.00")).toBe(`${APP_NAME} prüft Ihre Meldung. Vorgemerkt bleiben $50.00.`);
    const again = saidAgain(standInSavedPairs(standIn), STAND_IN_SAVED_BLANKS, "de");
    expect(again(STAND_IN_WORDS.letGo)).toBe("Nichts wird berechnet: gemeldet, und höchstens 3 Minuten zusammen.");
    // The note staff's decision wrote before plan 179 is still found.
    expect(again(`${APP_NAME} looked into this call and found that someone other than the host took it. Nothing is charged.`)).toBe(`Nichts wird berechnet: ${APP_NAME} hat festgestellt, dass jemand anderes den Anruf geführt hat.`);
    // Any other saved text is shown as it was saved; an English reader reads the saved note as it is.
    expect(again("The hold was released by staff.")).toBe("The hold was released by staff.");
    expect(saidAgain(standInSavedPairs(ENGLISH_STAND_IN), STAND_IN_SAVED_BLANKS, "en")(STAND_IN_WORDS.letGo)).toBe(STAND_IN_WORDS.letGo);
    expect(source("src/lib/call-page/results-words.ts")).toContain("saidAgain([[RECEIPT_WORDS.closed, W.closed], ...standInSavedPairs(said)], STAND_IN_SAVED_BLANKS, language)");
  });

  it("a refusal is found by its sentence, with the values it was made with; an English reader reads it as before", () => {
    const tooLong = new Refusal(REPORT_REFUSALS.tooLong, { max: 2000 });
    expect(refusalSaid(tooLong, "en")).toBe("Please keep it under 2000 characters.");
    // A language no file has been written for yet reads English.
    expect(refusalSaid(tooLong, "de")).toBe("Please keep it under 2000 characters.");
    expect(refusalSaid(new Refusal(BLOCK_REFUSALS.self), "de")).toBe("You cannot block yourself.");
    expect(refusalSaid(new Refusal(FACE_CHECK_REFUSALS.failed, { left: 1 }), "en")).toBe("That did not pass. Please try again, with your face well lit and nothing covering it. You have 1 try left.");
    expect(words("en", "report-refusals")).toBe(REPORT_REFUSALS);
  });
});
