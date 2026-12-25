"use server";

import { redirect } from "next/navigation";
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { errorSummary } from "@/lib/email";
import { isRefusal } from "@/lib/home/refusal";
import { withNotice } from "@/lib/notice";
import { safeNext } from "@/lib/safe-next";
import { BLOCK_WORDS } from "@/lib/safety/block-words";
import { block, BlockError, unblock } from "@/lib/safety/blocks";
import { blockReported, sendReportFor } from "@/lib/safety/report-form";
import { isAboutAPost, REPORT_WORDS } from "@/lib/safety/report-words";
import { POST_NOT_FOUND, ReportError } from "@/lib/safety/reports";
import { requireUser } from "@/lib/session";

/** Files a report. The person reported is worked out on the server from where the report was made. */
export async function sendReport(formData: FormData) {
  const user = await requireUser();
  const context = String(formData.get("context") ?? "");
  const contextId = String(formData.get("contextId") ?? "");
  let notice: string;
  let receipt: string | null;
  let reference: number;
  try {
    ({ notice, receipt, reference } = await sendReportFor(user.id, { context, contextId, reason: String(formData.get("reason") ?? ""), text: String(formData.get("text") ?? "") }, new Date()));
  } catch (error) {
    if (!(error instanceof ReportError)) {
      // Never the error itself: a database error carries the statement's values, which here are what the reporter
      // wrote and, for a report made from a message, the messages kept with it.
      console.error(`[safety] report failed (${errorSummary(error)})`);
      redirect(withNotice(`/report?${context}=${encodeURIComponent(contextId)}`, REPORT_WORDS.wrong));
    }
    // A post that is not there any more has no form to go back to (the form would be "not found"): said on the home page.
    // (Which refusal it is, is asked by its name, never by its English text: plans/171, part 4, piece 4a.)
    // plans/171, part 4 (piece 4g): the sentence itself is still said in English, here and in the line under it.
    if (isRefusal(error, POST_NOT_FOUND)) redirect(withNotice("/", error.message));
    redirect(withNotice(`/report?${context}=${encodeURIComponent(contextId)}`, error.message));
  }
  // A report about a post: the thank-you on the home page, as before. A report about a person: the thank-you on the
  // report's own page, where one picture can be added (plans/62-stand-in-hosts.md, part 2, decision 13). That page
  // has the "Block" button only when the block that follows a report did not go through cleanly.
  if (isAboutAPost(context)) redirect(withNotice("/", notice));
  redirect(withNotice(`/report/saved/${reference}${receipt ? "?block=1" : ""}`, notice));
}

export async function blockAction(formData: FormData) {
  const user = await requireUser();
  const blockedId = String(formData.get("userId") ?? "");
  const back = String(formData.get("back") ?? "/account");
  let notice: string = BLOCK_WORDS.done;
  try {
    notice = BLOCK_WORDS.after(await block({ blockerId: user.id, blockedId, now: new Date() }));
  } catch (error) {
    notice = error instanceof BlockError ? error.message : BLOCK_WORDS.wrong;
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
  const notice = await blockReported(user.id, reference, new Date());
  if (notice === null) redirect("/");
  // The button stays on the page: it can be pressed again, to try once more to cancel the calls still to come.
  redirect(withNotice(`/report/saved/${reference}?block=1`, notice));
}

export async function unblockAction(formData: FormData) {
  const user = await requireUser();
  await unblock(user.id, String(formData.get("userId") ?? ""));
  redirect(withNotice("/account", ACCOUNT_WORDS.unblocked));
}
