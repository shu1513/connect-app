"use server";

import { redirect } from "next/navigation";
import { removedSaid } from "@/lib/booking/saved-card-rules";
import { removeCard, putCardFirst } from "@/lib/booking/saved-cards";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

const PAGE = "/account/cards";

// What a step here has to say travels to the page in its address, already in the reader's language (plans/171,
// piece 2h), as the steps of the Following page do.

/** "Use first": a new call uses this card unless another is chosen. */
export async function useFirstAction(formData: FormData) {
  const user = await requireUser(PAGE);
  const done = await putCardFirst(user.id, String(formData.get("cardId") ?? ""), new Date());
  const said = words(await viewerLanguage(), "cards");
  redirect(withNotice(PAGE, done ? said.first : said.notFound));
}

/** "Remove": always works (plans/121-saved-cards.md, decision 5). A card a request or call still names is said to be. */
export async function removeCardAction(formData: FormData) {
  const user = await requireUser(PAGE);
  const done = await removeCard(user.id, String(formData.get("cardId") ?? ""), new Date());
  redirect(withNotice(PAGE, removedSaid(words(await viewerLanguage(), "cards"), done)));
}
