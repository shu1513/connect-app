"use server";

import { redirect } from "next/navigation";
import { closeOwedByHand, isClosedHow, OwedError } from "@/lib/disputes/owed-by-hand";
import { withNotice } from "@/lib/notice";
import { requireMaster } from "@/lib/session";

const ITEM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * The founder closes one line of "Owed by hand": it was paid by hand, or nothing is owed. The note says which. For a
 * member's pay-back that could not go to the card, a choice says it too, and the membership's books are closed with it.
 */
export async function closeOwedAction(formData: FormData) {
  const admin = await requireMaster();
  const itemId = String(formData.get("item") ?? "");
  let notice: string;
  try {
    const how = formData.get("how");
    const closed = ITEM_ID.test(itemId) && (await closeOwedByHand({ itemId, adminId: admin.id, note: String(formData.get("note") ?? ""), how: isClosedHow(how) ? how : null }));
    notice = !closed
      ? "That line is not open any more."
      : closed !== "booked"
        ? "Closed, with your note. The app moved no money for it."
        : how === "paid"
          ? "Closed, with your note. The membership now shows this as paid back, and the member gets an email. The app moved no money for it."
          : "Closed, with your note. The membership now shows this as closed with nothing paid. The app moved no money for it.";
  } catch (error) {
    if (!(error instanceof OwedError)) console.error("[take-backs] closing a line owed by hand failed", error);
    notice = error instanceof OwedError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  redirect(withNotice("/admin/debts", notice));
}
