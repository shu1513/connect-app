"use server";

import { revalidatePath } from "next/cache";
import { countAutoNoticeShowing, putAutoNoticeAway } from "@/lib/refunds/auto-notice";
import { requireUser } from "@/lib/session";

/**
 * The home row "Sam requested and got an automatic refund" (plans/177-automatic-refund-row-and-my-calls.md, part 1).
 * Each step asks for the call's host by the signed-in person's own id (src/lib/refunds/auto-notice.ts): anybody
 * else changes nothing.
 */

/** Her home page is in front of her with these rows on it: the browser's own request, never the drawing of the page. */
export async function autoRefundShownAction(callIds: string[]): Promise<void> {
  const user = await requireUser();
  await countAutoNoticeShowing(user.id, callIds, new Date());
}

/** "×" on the row. She stays on her home page. */
export async function autoRefundAwayAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await putAutoNoticeAway(user.id, String(formData.get("callId") ?? ""), new Date());
  revalidatePath("/");
}

/** The notice itself was on her screen, on the call's page. */
export async function autoRefundSeenAction(callId: string): Promise<void> {
  const user = await requireUser();
  if (await putAutoNoticeAway(user.id, callId, new Date())) revalidatePath("/");
}
