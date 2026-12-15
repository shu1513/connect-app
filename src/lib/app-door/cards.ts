/**
 * "Your cards", for the phone app (plans/121-saved-cards.md): what the website's page /account/cards shows, from
 * the same list and with the same words. Never more of a card than Stripe's own words for it.
 */
import "server-only";
import { YOUR_CARDS } from "@/lib/booking/saved-card-rules";
import { savedCardsOf } from "@/lib/booking/saved-cards";
import type { AppCards } from "./types";

export async function cardsFor(person: { id: string }, now: Date, said?: string): Promise<AppCards> {
  const cards = await savedCardsOf(person.id, now);
  return {
    title: YOUR_CARDS.title,
    intro: YOUR_CARDS.intro,
    none: YOUR_CARDS.none,
    cards: cards.map((card) => ({ id: card.id, label: card.label, line: card.expired ? YOUR_CARDS.expired(card.expires) : YOUR_CARDS.expires(card.expires), expired: card.expired, first: card.first })),
    usedFirst: YOUR_CARDS.usedFirst,
    useFirst: YOUR_CARDS.useFirst,
    remove: YOUR_CARDS.remove,
    ...(said ? { said } : {}),
  };
}
