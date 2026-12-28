"use server";

import { contributionPaymentPeople } from "@/lib/admin/own";
import { recordContributionRefund } from "@/lib/admin/refund-record";
import { isOwn, OWN_REFUSAL, supportRefundRefusal } from "@/lib/admin/levels";
import { redirect } from "next/navigation";
import { holdBack, release } from "@/lib/contributions/founder";
import { letPaymentGo } from "@/lib/contributions/monthly";
import { refundContribution } from "@/lib/contributions/refund";
import { ContributionError, readSum } from "@/lib/contributions/rules";
import { withNotice } from "@/lib/notice";
import { formatMoney } from "@/lib/payments/access";
import { MoneyError } from "@/lib/payments/operations";
import { requireAdmin } from "@/lib/session";

/**
 * What the founder does about a contribution's payment (plans/23, choice D; plans/25, choice 7):
 * hold its share back, release it sooner, let a held payment go, and refund it. Each asks for the
 * founder's login first, and each needs a reason, which is kept.
 */

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Nobody decides on a contribution or tip they gave or got (plans/178-admin-for-a-support-team.md, part 3). */
async function ownPayment(adminId: string, paymentId: string): Promise<boolean> {
  const people = await contributionPaymentPeople(paymentId);
  return people !== null && isOwn(adminId, people.hostId, people.contributorId);
}

function back(text: string): never {
  redirect(withNotice("/admin/projects", text));
}

function problem(error: unknown): string {
  if (error instanceof ContributionError || error instanceof MoneyError) return error.message;
  console.error("[admin] contribution action failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

const paymentOf = (formData: FormData): string => String(formData.get("payment") ?? "");
const noteOf = (formData: FormData): string => String(formData.get("note") ?? "");

export async function holdBackAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The share is held back. The host cannot collect it until you release it.";
  try {
    if (await ownPayment(admin.id, paymentOf(formData))) throw new ContributionError(OWN_REFUSAL);
    await holdBack({ paymentId: paymentOf(formData), adminId: admin.id, note: noteOf(formData), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function releaseAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "Released. If the money has been taken, the host can collect this share from now, unless a refund, a dispute or a sending is under way. If it is only held, its share waits the usual 7 days once the money is taken.";
  try {
    if (await ownPayment(admin.id, paymentOf(formData))) throw new ContributionError(OWN_REFUSAL);
    await release({ paymentId: paymentOf(formData), adminId: admin.id, note: noteOf(formData), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function letGoAsFounderAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The payment is being let go. The list below says so once that is done.";
  try {
    if (await ownPayment(admin.id, paymentOf(formData))) throw new ContributionError(OWN_REFUSAL);
    await letPaymentGo({ paymentId: paymentOf(formData), by: "founder", actorId: admin.id, note: noteOf(formData) });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * A refund by the founder. After the host's share was sent the contributor is paid from Connect's money and the host
 * owes her share of it back (plans/50-part-1-gifts-owed-back.md). The form says which of the two it showed.
 */
export async function refundAsFounderAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice: string;
  try {
    const request = String(formData.get("request") ?? "");
    if (!ID.test(request)) throw new ContributionError("Please open the page again. Nothing was refunded.");
    const reason = noteOf(formData).replace(/\s+/g, " ").trim().slice(0, 300);
    if (!reason) throw new ContributionError("Please give a reason. It is kept.");
    const amountCents = readSum(String(formData.get("amount") ?? ""));
    // What the form said would happen. Without it nothing is refunded: a press must never have an outcome its form did not show.
    const shown = formData.get("sent");
    if (shown !== "yes" && shown !== "no") throw new ContributionError("Please open the page again. Nothing was refunded.");
    const people = await contributionPaymentPeople(paymentOf(formData));
    // A payment that is not there is refused here, before the two rules below: neither is ever skipped.
    if (!people) throw new ContributionError("That payment is not there. Nothing was refunded.");
    if (isOwn(admin.id, people.hostId, people.contributorId)) throw new ContributionError(OWN_REFUSAL);
    // A support person's refund: up to $100 of one payment, and never after the host's share was sent (levels.ts).
    // This look answers early. The one that binds is in the refund's own step, with the payment held (`bySupport`).
    // (The same number in the payment's own money: 100.00 of it. plans/182, part 10.)
    const refusal = supportRefundRefusal({ role: admin.role, collected: shown === "yes", alreadyRefundedCents: people.refundedCents, amountCents, currency: people.currency });
    if (refusal) throw new ContributionError(refusal);
    const refund = await refundContribution({ paymentId: paymentOf(formData), amountCents, by: "founder", deciderId: admin.id, reason, requestKey: request.toLowerCase(), shownSent: shown === "yes", bySupport: admin.role === "support" });
    // Written into the record of staff steps (plans/178, part 3), once for one refund: the same press again gets
    // the line its first sending made, whatever has become of it, and writes nothing new.
    // The answer to the press does not wait on it, and never says "nothing was changed" because of it.
    await recordContributionRefund({ adminId: admin.id, refundId: refund.id }).catch((error) => console.error("[admin] a contribution's refund by staff was not written into the record of staff actions", error));
    notice =
      refund.status === "failed"
        ? `That refund of ${formatMoney(refund.amountCents, people.currency)} failed at Stripe. Nothing is on its way, and it is not tried again: it is on the list "Owed by hand".`
        : refund.status === "done"
          ? `The refund of ${formatMoney(refund.amountCents, people.currency)} was paid back to the contributor's card.`
          : `The refund of ${formatMoney(refund.amountCents, people.currency)} is on its way to the contributor's card.`;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}
