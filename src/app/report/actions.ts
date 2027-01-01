"use server";

import { redirect } from "next/navigation";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { errorSummary } from "@/lib/email";
import { isRefusal } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { safeNext } from "@/lib/safe-next";
import { blockAfterSaid } from "@/lib/safety/block-words";
import { block, BlockError, unblock } from "@/lib/safety/blocks";
import { blockReported, sendReportFor } from "@/lib/safety/report-form";
import { isAboutAPost, takesPicture } from "@/lib/safety/report-words";
import { POST_NOT_FOUND, ReportError } from "@/lib/safety/reports";
import { blockSaidIn, reportSaidIn } from "@/lib/safety/said";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Files a report. The person reported is worked out on the server from where the report was made.
 *
 * The thank-you and every refusal travel in the address as a finished sentence, said here in the reader's
 * language (plans/171, part 4, piece 4g): the page that shows it shows it as it came.
 */
export async function sendReport(formData: FormData) {
  redirect((await filed(formData)).to);
}

/**
 * The same for a form that has a picture chosen (plans/203-after-a-bad-call.md, part C): the report is filed, and
 * the page is told where to go and where to send the picture, so that the report is saved before a picture is
 * sent at all. A picture does not fit into a step like this one (1 MB), so it never comes here: it has an address
 * of its own, and that address is given the thank-you as it was signed, to say it together with its own sentence.
 * A refusal sends the person back to the form, as `sendReport` does.
 *
 * `lost`: where to go when the picture's address gives no answer at all (no connection, say): the same page, with
 * the thank-you and the sentence that the picture was not added.
 */
export async function sendReportKeep(formData: FormData): Promise<{ to: string; picture: string | null; lost: string }> {
  const { to, reference, page, notice } = await filed(formData);
  const takes = reference !== null && takesPicture({ context: String(formData.get("context") ?? ""), reason: String(formData.get("reason") ?? "") });
  if (!takes) return { to, picture: null, lost: to };
  return { to, picture: `/api/report/${reference}/picture${to.slice(to.indexOf("?"))}`, lost: withNotice(page, `${notice} ${words(await viewerLanguage(), "project-refusals").pictureWentWrong}`) };
}

/** Files the report a form holds. Says where the thank-you is shown, and the report's number when it has a page of its own. */
async function filed(formData: FormData): Promise<{ to: string; reference: number | null; page: string; notice: string }> {
  const user = await requireUser();
  const language = await viewerLanguage();
  const context = String(formData.get("context") ?? "");
  const contextId = String(formData.get("contextId") ?? "");
  let notice: string;
  let receipt: string | null;
  let reference: number;
  try {
    ({ notice, receipt, reference } = await sendReportFor(user.id, { context, contextId, reason: String(formData.get("reason") ?? ""), text: String(formData.get("text") ?? "") }, new Date(), language));
  } catch (error) {
    if (!(error instanceof ReportError)) {
      // Never the error itself: a database error carries the statement's values, which here are what the reporter
      // wrote and, for a report made from a message, the messages kept with it.
      console.error(`[safety] report failed (${errorSummary(error)})`);
      redirect(withNotice(`/report?${context}=${encodeURIComponent(contextId)}`, reportSaidIn(language).shared.wrong));
    }
    // A post that is not there any more has no form to go back to (the form would be "not found"): said on the home page.
    // (Which refusal it is, is asked by its name, never by its English text: plans/171, part 4, piece 4a.)
    if (isRefusal(error, POST_NOT_FOUND)) redirect(withNotice("/", refusalSaid(error, language)));
    redirect(withNotice(`/report?${context}=${encodeURIComponent(contextId)}`, refusalSaid(error, language)));
  }
  // A report about a post: the thank-you on the home page, as before. A report about a person: the thank-you on the
  // report's own page, where one picture can be added (plans/62-stand-in-hosts.md, part 2, decision 13). That page
  // has the "Block" button only when the block that follows a report did not go through cleanly.
  if (isAboutAPost(context)) return { to: withNotice("/", notice), reference: null, page: "/", notice };
  const page = `/report/saved/${reference}${receipt ? "?block=1" : ""}`;
  return { to: withNotice(page, notice), reference, page, notice };
}

export async function blockAction(formData: FormData) {
  const user = await requireUser();
  const blockedId = String(formData.get("userId") ?? "");
  const back = String(formData.get("back") ?? "/account");
  // What the block did, or what it was refused with, in the reader's language.
  const language = await viewerLanguage();
  const said = blockSaidIn(language);
  let notice: string = said.own.done;
  try {
    notice = blockAfterSaid(said, await block({ blockerId: user.id, blockedId, now: new Date() }));
  } catch (error) {
    notice = error instanceof BlockError ? refusalSaid(error, language) : said.shared.wrong;
  }
  redirect(withNotice(back === "/" ? "/account" : safeNext(back), notice));
}

/**
 * The "Block" button of a report's receipt (plans/49-messaging.md, part 2). The form names only
 * the report. Who is blocked is looked up here, from that report, for the person who is logged
 * in: the button can block nobody but the person that report of theirs was about. Blocking again
 * is safe, and tries again to cancel the calls still to come.
 */
export async function blockReportedAction(formData: FormData) {
  const user = await requireUser();
  const given = String(formData.get("reference") ?? "");
  const reference = /^[0-9]{1,12}$/.test(given) ? Number(given) : 0;
  // The lookup and the block are one shared step, which the phone app's receipt uses too.
  const notice = await blockReported(user.id, reference, new Date(), await viewerLanguage());
  if (notice === null) redirect("/");
  // The button stays on the page: it can be pressed again, to try once more to cancel the calls still to come.
  redirect(withNotice(`/report/saved/${reference}?block=1`, notice));
}

export async function unblockAction(formData: FormData) {
  const user = await requireUser();
  await unblock(user.id, String(formData.get("userId") ?? ""));
  redirect(withNotice("/account", ACCOUNT_WORDS.unblocked));
}
