"use server";

import { redirect } from "next/navigation";
import { closeOwedByHand, OwedError } from "@/lib/disputes/owed-by-hand";
import { withNotice } from "@/lib/notice";
import { requireAdmin } from "@/lib/session";

const ITEM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The founder closes one line of "Owed by hand": it was paid by hand, or nothing is owed. The note says which. */
export async function closeOwedAction(formData: FormData) {
  const admin = await requireAdmin();
  const itemId = String(formData.get("item") ?? "");
  let notice: string;
  try {
    const closed = ITEM_ID.test(itemId) && (await closeOwedByHand({ itemId, adminId: admin.id, note: String(formData.get("note") ?? "") }));
    notice = closed ? "Closed, with your note. The app moved no money for it." : "That line is not open any more.";
  } catch (error) {
    if (!(error instanceof OwedError)) console.error("[take-backs] closing a line owed by hand failed", error);
    notice = error instanceof OwedError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  redirect(withNotice("/admin/debts", notice));
}
