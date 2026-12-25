import { cardsFor } from "@/lib/app-door/cards";
import { answer, appRequest } from "@/lib/app-door/gate";

/**
 * "My cards", for the phone app (plans/121-saved-cards.md): the cards the person keeps for their calls.
 *
 *   GET /api/app/cards
 *
 * For whoever is signed in, a paused account too (a card can always be removed). Whose list is read is decided
 * by the sign-in alone. It only reads. Said in the language the app asked in (plans/171, piece 2h).
 */
export async function GET(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return answer(await cardsFor(asked.person!, new Date(), asked.language));
}
