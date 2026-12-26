"use server";

/**
 * Staff's two buttons of "There is a case, keep this" (plans/81-do-not-delete-yet.md, rule 2), on a report
 * and on a refund request. Only a member of staff signed in with the second step gets past `requireAdmin`.
 * Where the answer is shown is worked out from the record itself, never from what the form sent.
 */
import { isOwnReport, isOwnRefundRequest } from "@/lib/admin/own";
import { OWN_REFUSAL } from "@/lib/admin/levels";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { caseIsOver, keepForCase, KeepError, type KeptKind } from "@/lib/kept-for-case";
import { withNotice } from "@/lib/notice";
import { requireAdmin } from "@/lib/session";

const NUMBER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function recordFrom(formData: FormData): { kind: KeptKind; id: string } {
  return { kind: formData.get("kind") === "request" ? "request" : "report", id: String(formData.get("id") ?? "") };
}

/**
 * Where staff read the answer: for a report, the report found by its number; for a refund request, the list
 * "Kept for a case" on the Reports page. Never the call's own page: the customer and the host can open that
 * address too, and the answer travels in the address.
 */
async function pageOf(kind: KeptKind, id: string): Promise<{ path: string; mark: string }> {
  if (kind === "report" && NUMBER.test(id)) {
    const [report] = await db.select({ reference: schema.reports.reference }).from(schema.reports).where(eq(schema.reports.id, id));
    if (report) return { path: `/admin/reports?find=${report.reference}`, mark: "#find-a-report" };
  }
  return { path: "/admin/reports", mark: kind === "request" ? "#kept-for-a-case" : "" };
}

function problem(error: unknown): string {
  if (error instanceof KeepError) return error.message;
  console.error("[admin] keeping a record for a case failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

export async function keepForCaseAction(formData: FormData) {
  const admin = await requireAdmin();
  const { kind, id } = recordFrom(formData);
  let notice = kind === "report" ? "This report's picture and the emails about it are now kept for a case, until you press \"The case is over\"." : "That refund request's texts and the emails about it are now kept for a case, until you press \"The case is over\" on its call's page.";
  try {
    await keepForCase({ kind, id, adminId: admin.id, reason: String(formData.get("reason") ?? "") });
  } catch (error) {
    notice = problem(error);
  }
  const page = await pageOf(kind, id);
  redirect(`${withNotice(page.path, notice)}${page.mark}`);
}

export async function caseOverAction(formData: FormData) {
  const admin = await requireAdmin();
  const { kind, id } = recordFrom(formData);
  let notice = "The case is over: the usual time applies again. What is already past its time is removed within about an hour.";
  try {
    // Nobody ends the keeping of a report they made or are named in, or of a request on a call they were in (plans/178, part 3).
    if (kind === "report" ? await isOwnReport(admin.id, id) : await isOwnRefundRequest(admin.id, id)) throw new KeepError(OWN_REFUSAL);
    await caseIsOver({ kind, id, adminId: admin.id, since: new Date(String(formData.get("since") ?? "")) });
  } catch (error) {
    notice = problem(error);
  }
  const page = await pageOf(kind, id);
  redirect(`${withNotice(page.path, notice)}${page.mark}`);
}
