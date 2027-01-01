/**
 * The two things the report form does besides showing itself, for the website's page and for the
 * phone app's screen alike (plans/45-phone-apps/09-the-call.md): saying whether a call was
 * really ended with the call's button, and filing the report with its thank-you.
 *
 * Each sentence it hands back is in the language it is asked in (plans/171, part 4, piece 4g); English when none
 * is named. What is saved with a report is never one of these sentences: its reason is a key, and its text is what
 * the person typed.
 */
import { offerIdChoice } from "./id-offer";
import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { reportIsNotMoneyFor } from "@/lib/call-page/end-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { callForParticipant } from "@/lib/payments/access";
import { askBy } from "@/lib/refunds/requests";
import { refusalSaid } from "@/words/said";
import { blockAfterSaid } from "./block-words";
import { block, BlockError } from "./blocks";
import { isAboutAPost, noMoneySaid, reasonSaid, reportNotice, type ReportSaid } from "./report-words";
import { createReport, REPORT_REASONS } from "./reports";
import { blockSaidIn, reportSaidIn } from "./said";
import { mayReportStandIn } from "./stand-in";
import { STAND_IN, standInThanksSaid } from "./stand-in-words";

/**
 * The reasons the form offers this person from this place. "Someone else took my call" is offered only to the
 * customer of a call he was in together with the host, from that call (plans/62-stand-in-hosts.md, part 1,
 * decision 2). The server decides again when the report is sent.
 *
 * Each reason is named in the reader's language. Only its key is sent back and saved: the founder reads her own
 * English label, whatever the form said.
 */
export async function reportReasonsFor(userId: string, context: string, contextId: string, now: Date, language: Language = ENGLISH): Promise<Array<{ key: string; label: string }>> {
  const standIn = context === "call" && (await mayReportStandIn(userId, contextId, now));
  const said = reportSaidIn(language);
  return REPORT_REASONS.filter((reason) => reason.key !== STAND_IN || standIn).map((reason) => ({ key: reason.key, label: reasonSaid(said, reason.key, reason.label) }));
}

/** Whether this call, one of this person's, was ended with the call's button ("End call now", or the earlier "End call and report"). False for anybody else's call. */
export async function callWasStopped(userId: string, callId: string): Promise<boolean> {
  const access = await callForParticipant(callId, userId);
  return access !== null && access.call.safetyEndedAt !== null;
}

/**
 * The same question for the phone app, which does not say "ended for both" without proof: "stopped" only once
 * the room is written down as closed; "stopping" while the call is marked as stopped and the room's closing is
 * not confirmed yet; "no" for a call that was not stopped, or that is not this person's.
 */
export async function callStopState(userId: string, callId: string): Promise<"no" | "stopping" | "stopped"> {
  const access = await callForParticipant(callId, userId);
  if (!access || access.call.safetyEndedAt === null) return "no";
  return access.call.closedAt === null ? "stopping" : "stopped";
}

/**
 * What the thank-you adds for the customer of a charged call that was ended with "End call now"
 * (plans/57-a-report-is-not-about-money.md, decision 2): that a report does not change the
 * charge, as the screen before the report said. Where a refund is asked for is added while the
 * server would take a request for that call at this moment, by the test the call's page offers
 * its form with (`askBy`); and, with "once its booked time is over", while that time is still
 * running (a request is only taken from the booked end on, and he has just ended the call
 * early). Null for every other report.
 */
async function moneyWordsFor(reporterId: string, callId: string, now: Date, said: ReportSaid): Promise<string | null> {
  const access = await callForParticipant(callId, reporterId);
  if (!access || access.call.cancelledAt || !reportIsNotMoneyFor(access.role, access.call)) return null;
  const until = await askBy(access.call, now);
  if (until !== null && now < until) return noMoneySaid(said, "now");
  // While the booked time is still running: only if a request would be taken at its end, so that no form is
  // promised that will never be there (a call with nothing on hold and nothing taken has nothing to give back).
  const later = now < access.call.endsAt && (await askBy(access.call, access.call.endsAt)) !== null;
  return noMoneySaid(said, later ? "later" : "no");
}

/**
 * Files a report and gives back the thank-you with its number. The person reported is worked out
 * on the server from where the report was made. Throws `ReportError` with its own sentence when
 * the report is not taken.
 *
 * The block that follows a report can fail by itself, after the report is saved. The sentence
 * then says what is true, always with the report's number (plans/49-messaging.md, part 2), and
 * `receipt` names the page that shows it with a "Block" button. `receipt` is null when all went
 * as it should; the website then shows the thank-you on the home page, as before. The phone app
 * shows the sentence it is given, and, where the website would show its receipt, the same with
 * the report's number (`reference`) and a "Block" button of its own.
 *
 * `language`: the reader's, for the thank-you. A refusal is not said here: whoever catches the `ReportError` says
 * it in the reader's language.
 */
export async function sendReportFor(reporterId: string, input: { context: string; contextId: string; reason: string; text: string }, now: Date, language: Language = ENGLISH): Promise<{ notice: string; receipt: string | null; reference: number }> {
  const outcome = await createReport({ reporterId, context: input.context, contextId: input.contextId, reason: input.reason, text: input.text, now });
  // A host who has now blocked or reported two of the people of her last calls is shown her ID choice on the page
  // she lands on (plans/203-after-a-bad-call.md, part B). Also when the block that follows a report did not go
  // through. The report stands whether or not this can be worked out.
  if (!isAboutAPost(input.context)) await offerIdChoice(reporterId, outcome.reportedId, now).catch((error) => console.error("[safety] the ID choice could not be worked out after a report", error instanceof Error ? error.name : "error"));
  // The report is saved by now. If the extra sentence cannot be worked out, the thank-you goes without it: an
  // error here would read as "something went wrong", and people then report twice.
  // (After "Someone else took my call" the thank-you says what the app decided about the money, or that an email follows.)
  const said = reportSaidIn(language);
  const money = outcome.standIn ? standInThanksSaid(said, outcome.standIn) : input.context === "call" ? await moneyWordsFor(reporterId, input.contextId, now, said).catch(() => null) : null;
  const { notice, needsReceipt } = reportNotice(outcome, money, said);
  return { notice, receipt: needsReceipt ? `/report/saved/${outcome.reference}` : null, reference: outcome.reference };
}

/** For the receipt page: the person a report of this reporter's was about. Null for anyone else's report, or none. */
export async function reportedOf(reporterId: string, reference: number): Promise<string | null> {
  if (!Number.isInteger(reference) || reference < 1) return null;
  const [row] = await db.select({ reportedId: schema.reports.reportedId, context: schema.reports.context }).from(schema.reports).where(and(eq(schema.reports.reference, reference), eq(schema.reports.reporterId, reporterId)));
  // A report about a post blocks nobody, so it has no receipt with a "Block" button.
  return row && !isAboutAPost(row.context) ? row.reportedId : null;
}

/**
 * The "Block" button of a report's receipt, for the website's page and for the phone app alike
 * (plans/49-messaging.md, part 2; plans/45-phone-apps/17b-messages-between-two-people.md, decision 14).
 * The caller names only the report. Who is blocked is looked up here, from that report, for the
 * person who is signed in: the button can block nobody but the person that report of theirs was
 * about. Blocking again is safe, and tries again to cancel the calls still to come. It never makes
 * a second report.
 *
 * Gives back the sentence to show, in the reader's language, or null for someone else's report and a number that
 * is none.
 */
export async function blockReported(reporterId: string, reference: number, now: Date, language: Language = ENGLISH): Promise<string | null> {
  const reportedId = await reportedOf(reporterId, reference);
  if (!reportedId) return null;
  try {
    // (Free only for the calls that stood when that report was made: a call booked since is his own cancellation, plans/143.)
    return blockAfterSaid(blockSaidIn(language), await block({ blockerId: reporterId, blockedId: reportedId, now }));
  } catch (error) {
    return error instanceof BlockError ? refusalSaid(error, language) : blockSaidIn(language).shared.wrong;
  }
}
