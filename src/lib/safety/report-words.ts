/**
 * The sentences of the report form and of its thank-you: one set for the website's page
 * (src/app/report) and for the phone app's screen (plans/45-phone-apps/09-the-call.md).
 */

import { APP_NAME } from "@/lib/home/app-name";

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
 * The sentence a reporter reads after a report was saved, and whether it goes on the receipt page
 * (which has a "Block" button) or, when all went as it should, on the home page as before. The
 * report's number is in every one of them. Each sentence stands by itself and names no button:
 * the phone app shows the same sentence, and has no such button on that screen.
 *
 * `money`: for the customer of a charged call that was ended with "End call now", the sentence that
 * a report does not change the charge (`END_WORDS.thanksNoMoney`, worked out in report-form.ts);
 * after a report that someone else took the call, that the money waits or what becomes of money
 * already taken (`STAND_IN_WORDS.thanks`). It is put after the thank-you; every other report says
 * nothing about money.
 */
export function reportNotice(outcome: { reference: number; block: ReportBlock; callsNotCancelled: number }, money: string | null = null): { notice: string; needsReceipt: boolean } {
  const said = reportSaid(outcome);
  return money ? { notice: `${said.notice} ${money}`, needsReceipt: said.needsReceipt } : said;
}

function reportSaid(outcome: { reference: number; block: ReportBlock; callsNotCancelled: number }): { notice: string; needsReceipt: boolean } {
  const { reference } = outcome;
  if (outcome.block === "none") return { notice: REPORT_WORDS.thanksPost(reference), needsReceipt: false };
  if (outcome.block === "done" && outcome.callsNotCancelled === 0) return { notice: REPORT_WORDS.thanksPerson(reference), needsReceipt: false };
  if (outcome.block === "done") return { notice: REPORT_WORDS.thanksNotCancelled(reference, outcome.callsNotCancelled), needsReceipt: true };
  if (outcome.block === "done_unsure") return { notice: REPORT_WORDS.thanksCallsUnsure(reference), needsReceipt: true };
  return { notice: outcome.block === "not_done" ? REPORT_WORDS.savedNotBlocked(reference) : REPORT_WORDS.savedBlockUnknown(reference), needsReceipt: true };
}

export const REPORT_WORDS = {
  title: "Report",
  /** The links that lead to the form: on a host's page, and on a request. */
  reportPage: "Report this page",
  reportPerson: (name: string) => `Report ${name}`,
  /** Said only when true: the call really was ended with the call's button ("End call now", or the earlier "End call and report"). */
  stopped: "The call has been ended for both of you.",
  /**
   * For the phone app, while the room's closing is not confirmed yet: nothing is promised that is not known. Not
   * "nobody can join it again": no new entry pass is handed out, but one handed out just before stays good until
   * the video service has confirmed that the room is closed.
   */
  stopping: "The call is being ended for both of you.",
  aboutPost: "Tell us what is wrong with this post. Only our team reads this.",
  /** Short (the founder, 21 December 2026: less to read), with what stays for safety: who reads it, and that a report also blocks. */
  aboutPerson: "Only our team reads this. Reporting also blocks this person: they cannot contact you again.",
  readThe: "Read the",
  rules: "rules",
  what: "What happened?",
  choose: "Choose a reason",
  more: "Tell us more (optional)",
  send: "Send report",
  danger: "If someone is in danger right now, contact your local emergency services first.",
  /** Reporting a post does not block its host, so that is not promised for one. */
  thanksPost: (reference: number) => `Thank you. Your report is R-${reference}. We will look at it.`,
  thanksPerson: (reference: number) => `Thank you. Your report is R-${reference}. We will look at it, and you will not hear from this person through ${APP_NAME} again.`,
  /** The block went through, but a call still to come between the two could not be cancelled yet. */
  thanksNotCancelled: (reference: number, calls: number) =>
    `Thank you. Your report is R-${reference}. This person is blocked, but ${calls} future ${calls === 1 ? "call" : "calls"} between you could not be cancelled just now. Please cancel ${calls === 1 ? "it" : "them"} from your calls page, or block this person again in a minute.`,
  /** The block stands, but whether the calls still to come between the two were cancelled is not known. */
  thanksCallsUnsure: (reference: number) => `Thank you. Your report is R-${reference}. This person is blocked, but we could not confirm that the future calls between you were cancelled. Please look at your calls page, or block this person again.`,
  /** The report is saved and the block is not there. */
  savedNotBlocked: (reference: number) => `Your report was saved: R-${reference}. This person is not blocked yet. Please block them.`,
  /** The report is saved and nobody could find out whether the block stands. */
  savedBlockUnknown: (reference: number) => `Your report was saved: R-${reference}. We could not confirm the block. Please block this person to make sure.`,
  receiptTitle: "Your report",
  /** On the website's receipt, above its button. */
  // (The second sentence, plans/143: this report keeps free only the calls booked before it. The website's box and
  // the phone app's screen both show these words before the button can be pressed.)
  receiptBlock: "The button below blocks the person this report is about, or tries again. A call you booked with them after this report, and can no longer cancel for free, is charged in full.",
  receiptBlockButton: "Block this person",
  reportMessage: "Report",
  wrong: "Something went wrong. Please try again.",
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

export const REPORT_PICTURE_WORDS = {
  title: "Add a picture (optional)",
  words: `You can add one picture to this report, for example a screenshot. Only ${APP_NAME}'s team sees it. It is deleted ${REPORT_PICTURE_MONTHS} months after we close the report, unless it is still needed for an open case.`,
  choose: "The picture (JPEG, PNG or WebP, up to 10 MB)",
  button: "Add the picture",
  added: `Your picture was added to this report. Only ${APP_NAME}'s team sees it.`,
  has: `This report has a picture. Only ${APP_NAME}'s team sees it, and it is deleted ${REPORT_PICTURE_MONTHS} months after we close the report, unless it is still needed for an open case.`,
  already: "This report already has a picture. A report can have one.",
  closed: "This report is closed, so no picture can be added to it.",
  notForThis: "A picture cannot be added to a report for this reason.",
  /** The phone app's button on its thank-you (decision 17): the picture is added on the website, where the report's page is. */
  onWebsite: "Add a picture on the website",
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
