import { cardsFor } from "@/lib/app-door/cards";
import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { YOUR_CARDS } from "@/lib/booking/saved-card-rules";
import { putCardFirst, removeCard } from "@/lib/booking/saved-cards";

/**
 * What a person does with one of their cards, from the phone app (plans/121-saved-cards.md), on the very
 * functions the website's page uses:
 *
 *   POST /api/app/cards/[id]/first    a new call uses this card unless another is chosen
 *   POST /api/app/cards/[id]/remove   the card leaves the list. It always works: a request or call that still
 *                                     names the card keeps it until it is over, and that is said
 *
 * For whoever is signed in, a paused account too. Only the person's own card is ever touched: the id of
 * somebody else's card is answered as a card that is not there. The answer is the list as it stands after.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/app/cards/[id]/[step]">) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const me = asked.person!;
  const { id, step } = await ctx.params;
  const now = new Date();
  if (step === "first") {
    const done = await putCardFirst(me.id, id, now);
    return answer(await cardsFor(me, now, done ? YOUR_CARDS.first : YOUR_CARDS.notFound));
  }
  if (step === "remove") {
    const { removed, stillNeeded } = await removeCard(me.id, id, now);
    return answer(await cardsFor(me, now, !removed ? YOUR_CARDS.notFound : stillNeeded ? YOUR_CARDS.removedStillNeeded : YOUR_CARDS.removed));
  }
  return refuse("not_found");
}
