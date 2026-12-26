"use server";

import { redirect } from "next/navigation";
import { momentIn } from "@/lib/booking/calendar";
import { zoneFor } from "@/lib/booking/emails";
import { chooseAnswer, ChoiceError } from "@/lib/disputes/choose";
import { disputeSaidIn, owedSaidIn } from "@/lib/disputes/page-said";
import { DISPUTE_ID } from "@/lib/disputes/pages";
import { allowPayingAgain } from "@/lib/disputes/paying";
import { OWED_REFUSALS } from "@/lib/disputes/refusal-words";
import { answerObjection, cancelDebt, DebtError, holdDebt, objectToDebt, sendNoticeAgain } from "@/lib/disputes/takeback";
import { heldNotice } from "@/lib/disputes/takeback-words";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { requireMaster, requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * The host's two buttons on a dispute's page: "Fight it" and "Give the money back" (plans/47,
 * decisions 4 and 5). The library checks again that the person asking is that dispute's host, that
 * nothing was chosen before and that the time is not over; the first choice stands.
 *
 * What the press answers is said in her language (plans/171, piece 4h): a refusal by its sentence (the area
 * "dispute-refusals"), "Something went wrong. …" from the area that has it ("request-refusals").
 */
export async function chooseAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/host");
  const page = `/disputes/${id}`;
  const choice = String(formData.get("choice") ?? "");
  const language = await viewerLanguage();
  let notice: string;
  try {
    await chooseAnswer({ disputeId: id, by: user.id, choice });
    const said = disputeSaidIn(language);
    notice = choice === "give_back" ? said.savedGiveBack : said.savedFight;
  } catch (error) {
    if (!(error instanceof ChoiceError)) console.error("[disputes] a host's choice failed", error);
    notice = error instanceof ChoiceError ? refusalSaid(error, language) : words(language, "request-refusals").wentWrong;
  }
  redirect(withNotice(page, notice));
}

/** The founder's button: the customer of a lost dispute may start new payments again. Written down as an admin action. */
export async function allowPayingAction(formData: FormData) {
  const admin = await requireMaster();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/admin");
  const page = `/disputes/${id}`;
  const changed = await allowPayingAgain({ disputeId: id, adminId: admin.id });
  redirect(withNotice(page, changed ? "Saved. This dispute no longer keeps the customer from starting new bookings and payments." : "Nothing to change: this dispute does not keep its customer from paying."));
}

/** The founder's button: a take-back that has only its notice is called off. Written down as an admin action; the host is told. */
export async function cancelDebtAction(formData: FormData) {
  const admin = await requireMaster();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/admin");
  const debtId = String(formData.get("debt") ?? "");
  let notice: string;
  try {
    const cancelled = /^[0-9a-f-]{36}$/.test(debtId) && (await cancelDebt({ debtId, disputeId: id, adminId: admin.id }));
    notice = cancelled ? "Cancelled. Nothing is taken back, and the host has been told." : "This take-back can no longer be cancelled: the app has started it, or it was already settled.";
  } catch (error) {
    // (A take-back for a tip or a contribution is never cancelled: Connect does not carry those.)
    if (!(error instanceof DebtError)) console.error("[disputes] cancelling a take-back failed", error);
    notice = error instanceof DebtError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  redirect(withNotice(`/disputes/${id}`, notice));
}

const DEBT_ID = /^[0-9a-f-]{36}$/;

/**
 * The host's "I think this is wrong" on a take-back (plans/46-part-3-money-owed.md, decision 6). The library checks that
 * it is this host's and that it still only has its notice. From this moment nothing is taken until the founder has decided.
 */
export async function objectAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/host");
  const debtId = String(formData.get("debt") ?? "");
  // Said in her language (plans/171, piece 4h): a refusal by its sentence (the area "owed-refusals").
  const language = await viewerLanguage();
  let notice: string;
  try {
    if (!DEBT_ID.test(debtId)) throw new DebtError(OWED_REFUSALS.notYours);
    await objectToDebt({ debtId, disputeId: id, hostId: user.id, objection: String(formData.get("objection") ?? "") });
    notice = owedSaidIn(language).objectionTaken;
  } catch (error) {
    if (!(error instanceof DebtError)) console.error("[disputes] an objection to a take-back failed", error);
    notice = error instanceof DebtError ? refusalSaid(error, language) : words(language, "request-refusals").wentWrong;
  }
  redirect(withNotice(`/disputes/${id}`, notice));
}

/** The founder's button for an objection that came by email, with the day and time the email arrived, typed in the founder's own time zone. */
export async function holdDebtAction(formData: FormData) {
  const admin = await requireMaster();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/admin");
  const debtId = String(formData.get("debt") ?? "");
  let notice: string;
  try {
    // Read in the very zone the page writes its times in and names beside the box: a time copied from the page means the same moment.
    const arrivedAt = momentIn(zoneFor(admin), String(formData.get("arrivedAt") ?? ""));
    notice = heldNotice(DEBT_ID.test(debtId) && (await holdDebt({ debtId, disputeId: id, adminId: admin.id, note: String(formData.get("note") ?? ""), arrivedAt: arrivedAt ?? new Date(Number.NaN) })));
  } catch (error) {
    if (!(error instanceof DebtError)) console.error("[disputes] entering an objection failed", error);
    notice = error instanceof DebtError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  redirect(withNotice(`/disputes/${id}`, notice));
}

/** The founder's answer to an objection: it is taken after all, and the host is sent the answer as written. */
export async function answerObjectionAction(formData: FormData) {
  const admin = await requireMaster();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/admin");
  const debtId = String(formData.get("debt") ?? "");
  let notice: string;
  try {
    const answered = DEBT_ID.test(debtId) && (await answerObjection({ debtId, disputeId: id, adminId: admin.id, answer: String(formData.get("answer") ?? "") }));
    notice = answered ? "Saved. Your answer is on the host's Messages page and goes out by email. It is taken no earlier than the first day, and no earlier than 3 days after that email has really gone out." : "There is no objection to answer here any more.";
  } catch (error) {
    if (!(error instanceof DebtError)) console.error("[disputes] answering an objection failed", error);
    notice = error instanceof DebtError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  redirect(withNotice(`/disputes/${id}`, notice));
}

/** The founder's button when a take-back's notice (or the answer to an objection) did not arrive: it is sent again, and the days count from this one. */
export async function sendAgainAction(formData: FormData) {
  const admin = await requireMaster();
  const id = String(formData.get("dispute") ?? "");
  if (!DISPUTE_ID.test(id)) redirect("/admin");
  const debtId = String(formData.get("debt") ?? "");
  const again = DEBT_ID.test(debtId) && (await sendNoticeAgain({ debtId, disputeId: id, adminId: admin.id }));
  redirect(withNotice(`/disputes/${id}`, again ? "Written again: a new message is on the host's Messages page and goes out by email. The days count from the moment this one is sent, once it is reported as delivered." : "Nothing was sent: this take-back's email has nothing wrong with it, or the take-back is no longer waiting."));
}

