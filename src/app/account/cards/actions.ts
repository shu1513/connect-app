"use server";

import { redirect } from "next/navigation";
import { YOUR_CARDS } from "@/lib/booking/saved-card-rules";
import { removeCard, putCardFirst } from "@/lib/booking/saved-cards";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";

const PAGE = "/account/cards";

/** "Use first": a new call uses this card unless another is chosen. */
export async function useFirstAction(formData: FormData) {
  const user = await requireUser(PAGE);
  const done = await putCardFirst(user.id, String(formData.get("cardId") ?? ""), new Date());
  redirect(withNotice(PAGE, done ? YOUR_CARDS.first : YOUR_CARDS.notFound));
}

/** "Remove": always works (plans/121-saved-cards.md, decision 5). A card a request or call still names is said to be. */
export async function removeCardAction(formData: FormData) {
  const user = await requireUser(PAGE);
  const { removed, stillNeeded } = await removeCard(user.id, String(formData.get("cardId") ?? ""), new Date());
  redirect(withNotice(PAGE, !removed ? YOUR_CARDS.notFound : stillNeeded ? YOUR_CARDS.removedStillNeeded : YOUR_CARDS.removed));
}
