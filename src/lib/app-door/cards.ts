/**
 * "My cards", for the phone app (plans/121-saved-cards.md): what the website's page /account/cards shows, from
 * the same list and with the same words. Never more of a card than Stripe's own words for it.
 *
 * `language`: the asker's (plans/171, piece 2h). Every sentence of the answer is said in it: the page's own (the
 * area "cards") and each card's name (the area "small").
 */
import "server-only";
import { cardLine } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import type { AppCards } from "./types";

export async function cardsFor(person: { id: string }, now: Date, language: Language = ENGLISH, said?: string): Promise<AppCards> {
  const page = words(language, "cards");
  const cards = await savedCardsOf(person.id, now, language);
  return {
    title: page.title,
    intro: page.intro,
    none: page.none,
    cards: cards.map((card) => ({
      id: card.id,
      label: card.label,
      line: cardLine(page, card, language),
      expired: card.expired,
      first: card.first,
      says: { useFirst: say(page.app.useFirstNamed, { card: card.label }, language), remove: say(page.app.removeNamed, { card: card.label }, language) },
    })),
    usedFirst: page.usedFirst,
    useFirst: page.useFirst,
    remove: page.remove,
    ...(said ? { said } : {}),
  };
}
