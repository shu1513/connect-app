"use server";

import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { historyAddress, isAccountId } from "@/lib/admin/history-rules";
import { withNotice } from "@/lib/notice";
import { requireAdmin } from "@/lib/session";

/**
 * The two choices of the page "History" (plans/178-admin-for-a-support-team.md, part 3): which staff member, and
 * which person a step was done to. The person is typed as the email address of their account and shown at an
 * address that holds only the account's number, never the email address.
 */
export async function showHistoryAction(formData: FormData) {
  await requireAdmin();
  const staff = String(formData.get("staff") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  let person = String(formData.get("person") ?? "");
  if (email) {
    const [found] = await db.select({ id: schema.user.id }).from(schema.user).where(sql`lower(${schema.user.email}) = ${email.slice(0, 320)}`);
    if (!found) redirect(withNotice("/admin/history", "No account has that email address."));
    person = found.id;
  }
  redirect(historyAddress({ staff: isAccountId(staff) ? staff : "", person: isAccountId(person) ? person : "" }));
}
