/**
 * The report form and its thank-you: the functions that pick and fill their sentences, one set for the website's
 * page (src/app/report) and for the phone app's screen (plans/45-phone-apps/09-the-call.md).
 *
 * The sentences themselves are written in three words objects (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4g): `REPORT_PAGE_WORDS`, `REPORT_TERMS` and `REPORT_REFUSALS` (./report-sentences.ts; the areas "report",
 * "report-terms" and "report-refusals"). A function here is handed them in the reader's language (`ReportSaid`;
 * `reportSaidIn` in ./said.ts reads them for a language). `ENGLISH_REPORT` is the same in English, and
 * `REPORT_WORDS` and `REPORT_PICTURE_WORDS` are English in the form the code had before: for logs, the check
 * scripts and the tests.
 */

import { APP_NAME } from "@/lib/home/app-name";
import { HOST_WORDS } from "@/lib/home/host-words";
import { REFUND_WORDS } from "@/lib/home/refund-words";
import { partsOf, say, type Part } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { VIDEO_WORDS } from "@/lib/posts/video-words";
import { BLOCKING_WORDS } from "./block-sentences";
import { REPORT_PAGE_WORDS, REPORT_REFUSALS, REPORT_TERMS, type ReportPageWords, type ReportTerms } from "./report-sentences";
import { STAND_IN_MINUTES } from "./stand-in-numbers";

export const REPORT_TEXT_MAX = 2000;

/**
 * What became of the block that follows a report about a person (reports.ts):
 *   none        a report about a post of a diary, which does not block
 *   done        the block stands (`callsNotCancelled`: future calls that could not be cancelled yet)
 *   done_unsure the block stands, but the step ran into an error after saving it: whether the
 *               future calls between the two were cancelled is not known
 *   not_done    the block is not there
 *   unknown     the block ran into an error, and looking whether it stands did too
 */
export type ReportBlock = "none" | "done" | "done_unsure" | "not_done" | "unknown";

/**
 * The words these functions say, in one reader's language: the areas "report" and "report-terms", and the four
 * sentences other areas hold already ("Report", the area "videos"; "Report this page", the area "host-page";
 * "Something went wrong. Please try again.", the area "sign-in"; the reason "Something else", the area "refund").
 */
export type ReportSaid = { own: ReportPageWords; terms: ReportTerms; shared: { report: string; reportPage: string; wrong: string; other: string }; language: string };

/** The same in English. */
export const ENGLISH_REPORT: ReportSaid = { own: REPORT_PAGE_WORDS, terms: REPORT_TERMS, shared: { report: VIDEO_WORDS.report, reportPage: HOST_WORDS.report, wrong: SIGN_IN_WORDS.wentWrong, other: REFUND_WORDS.reasonOther }, language: "en" };

/**
 * The sentence a reporter reads after a report was saved, and whether it goes on the receipt page
 * (which has a "Block" button) or, when all went as it should, on the home page as before. The
 * report's number is in every one of them. Each sentence stands by itself and names no button:
 * the phone app shows the same sentence, and has no such button on that screen.
 *
 * `money`: for the customer of a charged call that was ended with "End call now", the sentence that
 * a report does not change the charge (`noMoneySaid`, worked out in report-form.ts);
 * after a report that someone else took the call, that the money waits or what becomes of money
 * already taken (`standInThanksSaid`). It is put after the thank-you; every other report says
 * nothing about money. It is a whole sentence of its own, in the same language as the thank-you.
 *
 * `said`: the words in the reader's language; English when left out.
 */
export function reportNotice(outcome: { reference: number; block: ReportBlock; callsNotCancelled: number }, money: string | null = null, said: ReportSaid = ENGLISH_REPORT): { notice: string; needsReceipt: boolean } {
  const thanks = thanksSaid(outcome, said);
  return money ? { notice: `${thanks.notice} ${money}`, needsReceipt: thanks.needsReceipt } : thanks;
}

function thanksSaid(outcome: { reference: number; block: ReportBlock; callsNotCancelled: number }, said: ReportSaid): { notice: string; needsReceipt: boolean } {
  const { own, language } = said;
  const reference = String(outcome.reference);
  if (outcome.block === "none") return { notice: say(own.thanksPost, { reference }, language), needsReceipt: false };
  if (outcome.block === "done" && outcome.callsNotCancelled === 0) return { notice: say(own.thanksPerson, { reference, app: APP_NAME }, language), needsReceipt: false };
  if (outcome.block === "done") return { notice: say(own.thanksNotCancelled, { reference, calls: outcome.callsNotCancelled }, language), needsReceipt: true };
  if (outcome.block === "done_unsure") return { notice: say(own.thanksCallsUnsure, { reference }, language), needsReceipt: true };
  return { notice: say(outcome.block === "not_done" ? own.savedNotBlocked : own.savedBlockUnknown, { reference }, language), needsReceipt: true };
}

/** "Report Sam": the link to the form. With no name to show (a request whose details are withheld): "Report this person". */
export function reportPersonSaid(said: ReportSaid, name: string | null): string {
  return name ? say(said.own.reportPerson, { name }, said.language) : said.own.reportThisPerson;
}

/**
 * "Read the rules.", cut at its link: what stands before the link, the link's own words, and what stands after
 * it. One sentence in the words object, so that a language can put the link where it belongs.
 */
export function rulesParts(said: ReportSaid): { before: string; link: string; after: string } {
  const parts = partsOf(said.own.readRules);
  const text = (some: Part[]) => some.map((part) => (typeof part === "string" ? part : part.text)).join("");
  const at = parts.findIndex((part) => typeof part !== "string" && part.mark === "rules");
  // (A sentence that lost its mark is the link as a whole: the way to the rules is never dropped.)
  return at < 0 ? { before: "", link: text(parts), after: "" } : { before: text(parts.slice(0, at)), link: text(parts.slice(at, at + 1)), after: text(parts.slice(at + 1)) };
}

/**
 * A reason of the form as its reader reads it, by the key it is saved with. `label`: the English label of the
 * founder's table (`REPORT_REASONS`, ./reports.ts), said for a key the words object does not know. The last
 * reason, "Something else", is the one a refund is asked with, and is read from there.
 */
export function reasonSaid(said: ReportSaid, key: string, label: string): string {
  const reasons: Record<string, string> = said.own.reasons;
  if (key === "other") return said.shared.other;
  return Object.hasOwn(reasons, key) ? say(reasons[key], { app: APP_NAME }, said.language) : label;
}

/** What stands over the form: for a post, for a video shown as a post, and for a person. */
export function aboutSaid(said: ReportSaid, about: "post" | "video" | "person"): string {
  return about === "post" ? said.terms.aboutPost : about === "video" ? said.terms.aboutVideo : said.terms.aboutPerson;
}

/** Under "Report [name]" on the screen after "End call now". */
export function reportWhatSaid(said: ReportSaid, name: string): string {
  return say(said.terms.reportWhat, { name }, said.language);
}

/** The one exception to "a report is about safety, not about money": for the customer who may report that someone else took the call. */
export function noMoneyButSaid(said: ReportSaid): string {
  return say(said.terms.noMoneyBut, { minutes: STAND_IN_MINUTES }, said.language);
}

/**
 * Added to the thank-you after a report by the customer of a call that is charged: that a report does not change
 * the charge, and where a refund is asked for, so that nothing is offered that is not there. `refund`: "now" while
 * the server would take a refund request for that call at this moment; "later" while the call's booked time is
 * not over yet (a request is only taken from then on); "no" otherwise. One sentence for the website and the phone
 * app: both ask on the call's results.
 */
export function noMoneySaid(said: ReportSaid, refund: "no" | "now" | "later"): string {
  return refund === "no" ? said.terms.noMoney : refund === "now" ? said.terms.noMoneyRefundNow : said.terms.noMoneyRefundLater;
}

/** "Your report is R-12.": the report's own page, opened with no sentence to show. */
export function yourReportSaid(said: ReportSaid, reference: number): string {
  return say(said.own.yourReport, { reference: String(reference) }, said.language);
}

/**
 * In English, in the form the code had before plans/171, piece 4g: a text, or a function that fills one. For
 * logs, the check scripts and the tests; a screen reads the areas in its reader's language (`reportSaidIn`).
 * Never listed as an area: it holds functions.
 */
export const REPORT_WORDS = {
  title: VIDEO_WORDS.report,
  /** The links that lead to the form: on a host's page, and on a request. */
  reportPage: HOST_WORDS.report,
  reportPerson: (name: string) => reportPersonSaid(ENGLISH_REPORT, name),
  stopped: REPORT_PAGE_WORDS.stopped,
  stopping: REPORT_PAGE_WORDS.stopping,
  aboutPost: REPORT_TERMS.aboutPost,
  aboutPerson: REPORT_TERMS.aboutPerson,
  readThe: rulesParts(ENGLISH_REPORT).before.trim(),
  rules: rulesParts(ENGLISH_REPORT).link,
  what: REPORT_PAGE_WORDS.what,
  choose: REPORT_PAGE_WORDS.choose,
  more: REPORT_PAGE_WORDS.more,
  send: REPORT_PAGE_WORDS.send,
  danger: REPORT_PAGE_WORDS.danger,
  thanksPost: (reference: number) => reportNotice({ reference, block: "none", callsNotCancelled: 0 }).notice,
  thanksPerson: (reference: number) => reportNotice({ reference, block: "done", callsNotCancelled: 0 }).notice,
  thanksNotCancelled: (reference: number, calls: number) => say(REPORT_PAGE_WORDS.thanksNotCancelled, { reference: String(reference), calls }, "en"),
  thanksCallsUnsure: (reference: number) => reportNotice({ reference, block: "done_unsure", callsNotCancelled: 0 }).notice,
  savedNotBlocked: (reference: number) => reportNotice({ reference, block: "not_done", callsNotCancelled: 0 }).notice,
  savedBlockUnknown: (reference: number) => reportNotice({ reference, block: "unknown", callsNotCancelled: 0 }).notice,
  receiptTitle: REPORT_PAGE_WORDS.receiptTitle,
  receiptBlock: REPORT_TERMS.receiptBlock,
  receiptBlockButton: BLOCKING_WORDS.labelNobody,
  reportMessage: VIDEO_WORDS.report,
  wrong: SIGN_IN_WORDS.wentWrong,
} as const;

// ---------------------------------------------------------------------------
// The one picture a reporter may add (plans/62-stand-in-hosts.md, part 2, decisions 13 to 17)
// ---------------------------------------------------------------------------

/** A report for one of these takes no picture (decision 14): a picture of what such a report is about must not be made or sent. */
export const NO_PICTURE_REASONS: readonly string[] = ["under18", "sexual"];
/**
 * A picture is deleted this many calendar months after its report is closed (decision 16 said 30 days; the founder
 * chose 6 months on 3 December 2026, plans/80-report-picture-six-months.md: the customer's bank can still dispute
 * the call's payment for about four months, and the picture shows what happened). The sentences add "unless it is
 * still needed for an open case": the timer waits while something about the same call is open, or while staff keep
 * the report for a case (plans/81-do-not-delete-yet.md).
 */
export const REPORT_PICTURE_MONTHS = 6;

/** What the report's page says about the one picture, filled in: who sees it and when it is deleted, and the form's labels. */
export function pictureSaid(said: ReportSaid): { title: string; words: string; choose: string; button: string; added: string; has: string; onWebsite: string } {
  const { own, terms, language } = said;
  return {
    title: own.picture.title,
    words: say(terms.picture.words, { app: APP_NAME, months: REPORT_PICTURE_MONTHS }, language),
    choose: own.picture.choose,
    button: own.picture.button,
    added: say(terms.picture.added, { app: APP_NAME }, language),
    has: say(terms.picture.has, { app: APP_NAME, months: REPORT_PICTURE_MONTHS }, language),
    onWebsite: own.picture.onWebsite,
  };
}

/** In English, in the form the code had before (see `REPORT_WORDS`). What a picture is refused with stands in the area "report-refusals". */
export const REPORT_PICTURE_WORDS = {
  ...pictureSaid(ENGLISH_REPORT),
  already: REPORT_REFUSALS.pictureAlready,
  closed: REPORT_REFUSALS.pictureClosed,
  notForThis: REPORT_REFUSALS.pictureNotForThis,
} as const;

/**
 * The places of a report about something a host put up, not about a person the reporter met: a post of her diary
 * ("post"), one of her videos shown as a post ("video", plans/103-new-videos-as-posts.md) or a short text post she
 * wrote ("textpost", plans/144-text-posts-by-hosts.md). Such a report blocks
 * nobody, carries no picture, is thanked for on the home page, and does not count toward the pause the app makes
 * by itself (the founder, 17 December 2026: plans/144-text-posts-by-hosts.md, F7). That count reads this list in
 * its own question (auto-pause.ts), so a new kind of post is added here and nowhere else.
 *
 * (The phone apps have a list of their own, `APP_REPORT_PLACES` in src/lib/app-door/report.ts: a place is only
 * taken from an app once it stands there.)
 */
export const ABOUT_A_POST: readonly string[] = ["post", "video", "textpost"];

export function isAboutAPost(context: string): boolean {
  return ABOUT_A_POST.includes(context);
}

/** Whether a report made from this place for this reason may carry a picture at all: a report about a person, and not for one of the two reasons. */
export function takesPicture(report: { context: string; reason: string }): boolean {
  return !isAboutAPost(report.context) && !NO_PICTURE_REASONS.includes(report.reason);
}

/**
 * Reports the other way round: how many the reported person has made about the reporter, and whether one of
 * them was made from the same call or the same request as this report.
 */
export type ReportedBack = { count: number; same: "call" | "request" | null };

/**
 * What the founder's list says when the two have reported each other (plans/51, decision 26), or
 * null when the reported person has made no report about the reporter. It only tells the reader
 * that the story has two sides: nothing follows from it by itself.
 */
export function reportedBackWords(back: ReportedBack, names: { reporter: string; reported: string }): string | null {
  if (back.count <= 0) return null;
  const reports = (n: number) => (n === 1 ? "report" : "reports");
  if (back.same === null) return `Both have reported each other: ${names.reported} has made ${back.count} ${reports(back.count)} about ${names.reporter}, from somewhere else than this report.`;
  const others = back.count - 1;
  const more = others === 0 ? "" : ` ${names.reported} has made ${others} other ${reports(others)} about ${names.reporter}.`;
  return `Both reported each other from this ${back.same}: ${names.reported} has also reported ${names.reporter}.${more}`;
}
