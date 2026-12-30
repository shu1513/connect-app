"use server";

import { revalidatePath } from "next/cache";
import { putRoomBackAway } from "@/lib/membership/room-back";
import { requireUser } from "@/lib/session";

/**
 * "×" on the home row "Maya Chen has room for your membership again" (plans/191-members-when-dates-are-taken-off.md,
 * rule 3). The membership is asked for by the signed-in person's own id: anybody else changes nothing. He stays on
 * his home page.
 */
export async function roomBackAwayAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await putRoomBackAway(user.id, String(formData.get("membershipId") ?? ""), new Date());
  revalidatePath("/");
}
