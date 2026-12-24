/**
 * The words for a call paid partly with member time (plans/169-member-time-and-card-for-one-call.md, rules 1 and
 * 15). One place, for the website and the phone apps: the offer in the member's box, and the price of such a
 * request or call wherever a price is said.
 */
import { moneyText } from "@/lib/format";

/** The offer, in the member's own box: "15 minutes: your 10 minutes + $6.67". */
export const partOfferLine = (parts: { lengthMinutes: number; memberMinutes: number; cardCents: number }): string => `${parts.lengthMinutes} minutes: your ${parts.memberMinutes} minutes + ${moneyText(parts.cardCents)}`;

/** The price of such a request or call: "10 min member time + $6.67". */
export const partPrice = (parts: { memberMinutes: number; cardCents: number }): string => `${parts.memberMinutes} min member time + ${moneyText(parts.cardCents)}`;

/** The two parts of a request that has them, or null: read from what is written on it. */
export const partsOfBooking = (booking: { partMonthId?: string | null; memberMinutes?: number | null; totalCents: number }): { memberMinutes: number; cardCents: number } | null =>
  booking.partMonthId && booking.memberMinutes ? { memberMinutes: booking.memberMinutes, cardCents: booking.totalCents } : null;
