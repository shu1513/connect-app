"use server";

import { redirect } from "next/navigation";
import { letPaymentGo, stopContribution } from "@/lib/contributions/monthly";
import { ContributionError } from "@/lib/contributions/rules";
import { contributionFor, payNow, startContribution } from "@/lib/contributions/start";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { MoneyError } from "@/lib/payments/operations";
import { requireActiveUser, requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * What a contributor does with a contribution. These are the only things that may start a
 * contribution, or make a payment ready at Stripe; opening or reloading a page never does. Every
 * action takes the person from the login, never from the form, and asks the library, which checks
 * again that the contribution or payment is theirs.
 *
 * Starting and paying need an account that is not paused. Cancelling and stopping do not: they
 * work whatever else is going on.
 *
 * What an action answers with is said in the reader's language (plans/171, part 4, piece 4k): a refusal by its
 * own sentence (the area "contribution-refusals"), the rest from the area "contribution", which only the website
 * reads. A tip's page uses the same actions, and reads the same sentences.
 */

function problem(error: unknown, language: Language): string {
  // (A `MoneyError` is the founder's and the helper's: its text is in no area, and is said as it is.)
  if (error instanceof ContributionError || error instanceof MoneyError) return refusalSaid(error, language);
  console.error("[contributions] a contributor's action failed", error);
  return words(language, "contribution").wentWrong;
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** An id from a form, or "" when it is not one: it becomes part of an address of our own only when it is. */
const idOf = (value: FormDataEntryValue | null): string => (ID.test(String(value ?? "")) ? String(value).toLowerCase() : "");

/**
 * "Continue to the card step" on the summary page: the form with the request's id that was made
 * when the page was drawn, so a second press starts nothing new. The payment is made ready here,
 * so that the page that follows only has to read it. If Stripe cannot be reached now, the
 * contribution still stands: its page offers "Continue to the card step" for the 30 minutes.
 */
export async function startContributionAction(formData: FormData) {
  const user = await requireActiveUser("/account");
  const projectId = idOf(formData.get("project"));
  const kind = formData.get("kind") === "monthly" ? "monthly" : "once";
  const amount = String(formData.get("amount") ?? "").slice(0, 20);
  let to: string;
  try {
    const started = await startContribution({ contributorId: user.id, projectId, kind, amount, requestKey: String(formData.get("request") ?? ""), agreed: formData.get("agreed") === "on", wordingVersion: String(formData.get("wording") ?? ""), now: new Date() });
    await payNow({ paymentId: started.paymentId, contributorId: user.id }).catch((error) => console.error(`[contributions] could not make payment ${started.paymentId} ready yet`, error));
    to = `/contributions/${started.contributionId}`;
  } catch (error) {
    to = withNotice(`/contributions/new?project=${projectId}&kind=${kind}&amount=${encodeURIComponent(amount)}`, problem(error, await viewerLanguage()));
  }
  redirect(to);
}

/** "Continue to the card step" and "Pay now" on a contribution's page: makes the payment the page showed ready to be paid by hand. */
export async function payNowAction(formData: FormData) {
  const user = await requireActiveUser("/account");
  const found = await contributionFor(user.id, String(formData.get("contribution") ?? ""));
  if (!found) redirect("/account");
  const back = `/contributions/${found.contribution.id}`;
  let to = back;
  try {
    // The payment the page showed, and only if it is one of this contribution's.
    const payment = found.payments.find((one) => one.id === idOf(formData.get("payment")));
    const ready = payment ? await payNow({ paymentId: payment.id, contributorId: user.id }) : null;
    if (!ready) to = withNotice(back, words(await viewerLanguage(), "contribution").nothingToPay);
  } catch (error) {
    to = withNotice(back, problem(error, await viewerLanguage()));
  }
  redirect(to);
}

/** "Cancel, nothing is charged": one payment that has not been taken is let go. */
export async function cancelPaymentAction(formData: FormData) {
  const user = await requireUser("/account");
  const found = await contributionFor(user.id, String(formData.get("contribution") ?? ""));
  if (!found) redirect("/account");
  const back = `/contributions/${found.contribution.id}`;
  const language = await viewerLanguage();
  let notice: string = words(language, "contribution").cancellingNotice;
  try {
    await letPaymentGo({ paymentId: idOf(formData.get("payment")), by: "contributor", actorId: user.id });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(back, notice));
}

/** "Stop contributing": at once, whatever else is going on. */
export async function stopContributionAction(formData: FormData) {
  const user = await requireUser("/account");
  const found = await contributionFor(user.id, String(formData.get("contribution") ?? ""));
  if (!found) redirect("/account");
  const back = `/contributions/${found.contribution.id}`;
  const language = await viewerLanguage();
  const said = words(language, "contribution");
  if (formData.get("sure") !== "on") redirect(withNotice(back, said.tickToStop));
  let notice: string = said.stopped;
  try {
    await stopContribution({ contributionId: found.contribution.id, contributorId: user.id });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(back, notice));
}
