/**
 * The words for a call paid partly with member time (plans/169-member-time-and-card-for-one-call.md, rules 1 and
 * 15). One place, for the website and the phone apps: the offer in the member's box, and the price of such a
 * request or call wherever a price is said.
 *
 * The sentences are four of the area "member-time" (./time-sentences.ts; plans/171, part 4, piece 4c). Each
 * function is handed them in the reader's language (`MemberTimeSaid`, ./time-words.ts), and says English when it is
 * handed none: for the emails, logs and checks.
 *
 * The card's part is written in the money of the request or call (`currency` on the parts; plans/182, part 7), which
 * is the month's too: member time is never put together with a card price in another money. US dollars without.
 */
import { moneyText } from "@/lib/format";
import { sentenceLanguage } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { ENGLISH_MEMBER_TIME, type MemberTimeSaid } from "./time-words";

/** The offer, in the member's own box: "15 minutes: your 10 member minutes + $6.67". */
export const partOfferLine = (parts: { lengthMinutes: number; memberMinutes: number; cardCents: number; currency?: string }, said: MemberTimeSaid = ENGLISH_MEMBER_TIME): string =>
  say(said.words.partOffer, { length: parts.lengthMinutes, minutes: parts.memberMinutes, amount: moneyText(parts.cardCents, parts.currency) }, said.language);

/** The price of such a request or call: "10 min member time + $6.67". */
export const partPrice = (parts: { memberMinutes: number; cardCents: number; currency?: string }, said: MemberTimeSaid = ENGLISH_MEMBER_TIME): string => say(said.words.partPrice, { minutes: parts.memberMinutes, amount: moneyText(parts.cardCents, parts.currency) }, said.language);

/**
 * The same price put INTO another sentence (the question a host accepts with, a request's line "{minutes}, {price}"):
 * said in that sentence's language, English while it still waits for its translation, so that nobody is asked
 * "Accept a 15-minute call on … for 10 Minuten Mitgliedszeit + $6.67?". `said`: member time in the reader's
 * language; `sentence`: the enclosing sentence as the reader gets it; `english`: the same entry as written in the
 * code. A price drawn alone is `partPrice`, the reader's at once.
 */
export const partPriceInside = (parts: { memberMinutes: number; cardCents: number; currency?: string }, said: MemberTimeSaid, sentence: string, english: string): string =>
  partPrice(parts, sentenceLanguage(sentence, english, said.language) === said.language ? said : ENGLISH_MEMBER_TIME);

/** The two parts of a request that has them, or null: read from what is written on it. */
export const partsOfBooking = (booking: { partMonthId?: string | null; memberMinutes?: number | null; totalCents: number; currency?: string }): { memberMinutes: number; cardCents: number; currency?: string } | null =>
  booking.partMonthId && booking.memberMinutes ? { memberMinutes: booking.memberMinutes, cardCents: booking.totalCents, ...(booking.currency ? { currency: booking.currency } : {}) } : null;

/**
 * What a charge of such a call is called where each charge is answered on its own (the refund form, the email about
 * its answer): neither is "the call itself" and none was added during it, so each is named by its minutes. Null for
 * every other charge. `memberPartPaymentId`: the payment of the call's member part, or null when the call has none.
 */
export function partChargeLabel(payment: { id: string; extensionId: string | null; coversFrom: Date; coversUntil: Date }, memberPartPaymentId: string | null, said: MemberTimeSaid = ENGLISH_MEMBER_TIME): string | null {
  if (!memberPartPaymentId) return null;
  const minutes = Math.round((payment.coversUntil.getTime() - payment.coversFrom.getTime()) / 60_000);
  if (payment.id === memberPartPaymentId) return say(said.words.partChargeMember, { minutes }, said.language);
  return payment.extensionId === null ? say(said.words.partChargeCard, { minutes }, said.language) : null;
}
