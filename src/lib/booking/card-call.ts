/**
 * The call a host's card names (plans/194-price-of-a-real-call-and-an-hourly-price-box.md, part 1): the shortest
 * call she offers, with what that call costs. Never her price "per 15 minutes": a host who offers 30 minutes and
 * 1 hour sells no call of 15 minutes (the founder, 30 December 2026).
 *
 * Plain rules, nothing of the server: the search, the suggestions, a link's preview and the phone apps' answers
 * all ask here, so no two cards of one host can differ.
 */
import { bookedTotalCents, isPriceCurrency, priceLimitsOf } from "@/lib/payments/pricing";
import { DEFAULT_LENGTHS, readLengths } from "./rules";

/** What a card needs of a host to say her price. `lengths`: her call lengths as her calendar stores them ("15,30,60"); null for a host who has saved no calendar yet. */
export type CardHost = { pricePer15Cents: number; priceCurrency?: string; lengths: string | null };

export type CardCall = { minutes: number; cents: number };

/**
 * Her shortest call and its price. "Shortest" is the shortest length a card can be charged for: a paid call
 * under the smallest amount a card takes is refused when it is asked for (bookings.ts, `tooShortToCharge`), so
 * the card names her next length. A host with no saved lengths has the ones a new calendar starts with.
 */
export function cardCallOf(host: CardHost): CardCall {
  const saved = host.lengths === null ? [] : readLengths(host.lengths);
  const calls = (saved.length > 0 ? saved : DEFAULT_LENGTHS).map((minutes) => ({ minutes, cents: bookedTotalCents(host.pricePer15Cents, minutes * 60) }));
  if (host.pricePer15Cents === 0) return calls[0];
  const least = priceLimitsOf(isPriceCurrency(host.priceCurrency) ? host.priceCurrency : undefined).minChargeCents;
  // (Every length too short to charge: only a price under the lowest allowed could do that. Her shortest is named.)
  return calls.find((call) => call.cents >= least) ?? calls[0];
}
