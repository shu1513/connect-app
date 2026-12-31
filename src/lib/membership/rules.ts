/**
 * The plain rules of memberships: numbers, dates and decisions, with no
 * database and no Stripe in them. The rules themselves are in the rulebook,
 * plans/19-memberships.md; this file is how they are worked out.
 */
import { hourOf } from "@/lib/home/hourly-price";
import { DEADLINE_CUSHION_MS, TAKE_BEFORE_EXPIRY_MS } from "@/lib/payments/rules";
import { bookedTotalCents, minChargeOf, MIN_PRICE_PER_15_CENTS, worthIn, type FeeTerms } from "@/lib/payments/pricing";
import { moneyText } from "@/lib/format";
import { weekMinutes } from "@/lib/home/invite-hours";
import { Refusal } from "@/lib/home/refusal";
import { say, type BlanksOf, type HasBlanks, type Values } from "@/lib/home/say";
import { HOST_CANCELLED_REASON, MEMBERSHIP_REASONS, membershipReasonSaid, type MembershipReasons } from "./reason-words";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";

/**
 * A problem the person can understand and act on. Its message is safe to show them.
 *
 * A refusal that can know its sentence (plans/171-the-app-in-your-language/04-everything-else.md, piece 4a; part
 * 2, rule 3): one made from an entry of a words object in an area ending "-refusals" and the values of its blanks
 * is said in the reader's language by whoever catches it (`refusalSaid`, src/words/said.ts; `refuseWith` at the
 * phone apps' door). The sentences a person can read are the area "membership-refusals" (./refusal-words.ts,
 * piece 4b). One made from a finished text is shown as it is, in English: that is what only the founder or the
 * helper reads.
 */
export class MembershipError<T extends string = string> extends Refusal<T> {}

/**
 * The membership is not there for what was asked: said to the website like any MembershipError,
 * and answered by the phone app's addresses as "not found", the same as someone else's membership.
 */
export class MembershipNotFound<T extends string = string> extends MembershipError<T> {}

const NO = MEMBERSHIP_REFUSALS;

/**
 * Why something is refused, before it is thrown: a sentence of the area "membership-refusals" and the values of
 * its blanks. A rule that only answers ("is this price allowed?") hands this back; the step that asked throws it
 * (`refusalOf`), and a page that only shows it says it in its reader's language.
 */
export type Why = { sentence: string; values: Values };

/** A `Why` from a sentence written in the code: a forgotten blank does not compile. */
export const why = <T extends string>(sentence: T, ...values: HasBlanks<T> extends true ? [values: BlanksOf<T>] : [values?: Values]): Why => ({ sentence, values: values[0] ?? {} });

/** The same in English, filled in: what every caller was handed before the sentences knew their blanks. */
export const whyText = (refused: Why): string => (Object.keys(refused.values).length > 0 ? say(refused.sentence, refused.values, "en") : refused.sentence);

/** The refusal to throw for it. */
export const refusalOf = (refused: Why): MembershipError => (Object.keys(refused.values).length > 0 ? new MembershipError(refused.sentence, refused.values) : new MembershipError(refused.sentence));

/**
 * A length of time for a blank of a refusal: the English words that make the refusal's message as it always read
 * ("2 hours", "1 hour 30 minutes"), and beside them the minutes themselves, under the blank's name with "Minutes"
 * after it. A refusal is thrown where nobody knows who reads; whoever catches it has the length written again in
 * the reader's language from those minutes (`membershipRefusedFor`, ./refused.ts), as a host's hours do it
 * (src/lib/booking/hours-refused.ts).
 */
export const lengthFor = <K extends string>(blank: K, minutes: number) => ({ [blank]: timeWords(minutes), [`${blank}Minutes`]: minutes }) as Record<K, string> & Values;

/**
 * The moment something is really decided: the clock read again once the locks are held. A request
 * can arrive just before a deadline and wait for a lock until after it; a deadline is judged by
 * when the step happens, not by when it was asked for. (A later `asOf`, as the check scripts pass, stands.)
 */
export const afterTheWait = (asOf: Date): Date => new Date(Math.max(asOf.getTime(), Date.now()));

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// ---------------------------------------------------------------------------
// What a host can offer (the rulebook's "The builder's choices", rows 4 and 5)
// ---------------------------------------------------------------------------

export const MEMBERSHIP = {
  /** The app's lowest price for a paid call, in cents per 15 minutes. */
  minPricePer15Cents: MIN_PRICE_PER_15_CENTS,
  minMinutes: 30,
  maxMinutes: 100 * 60,
  stepMinutes: 30,
  /** The time the form shows first to a host who has no membership yet: 1 hour a month. */
  startMinutes: 60,
  /**
   * The most one month may cost: $400,000. That is 100 hours at $1,000 per 15 minutes, the most a month could
   * ever cost before one host could be given a higher top price (plans/48). Kept, so that a higher price makes
   * no month larger than before, and no month can reach the most Stripe takes in one payment ($999,999.99).
   */
  maxMonthCents: 40_000_000,
} as const;

type OfferFacts = { pricePer15Cents: number; includedMinutes: number; regularPricePer15Cents: number; /** The shortest call she offers, when the time included is being set or changed. */ shortestCallMinutes?: number | null; /** The money of her price: a limit is the same number in every money, and is written in hers (plans/182, part 7). US dollars when it is not said. */ currency?: string };

/** What is wrong with a member price and a time included, as the sentence for the host with its blanks, or null. */
export function offerWhy(input: OfferFacts): Why | null {
  const { pricePer15Cents, includedMinutes, regularPricePer15Cents } = input;
  // (The lowest price of the money the offer is in: 10 kronor, 25 koruna. plans/189.)
  const lowest = worthIn(MEMBERSHIP.minPricePer15Cents, input.currency);
  if (!Number.isInteger(pricePer15Cents) || pricePer15Cents < lowest) {
    return why(NO.priceTooLow, { price: moneyText(hourOf(lowest), input.currency) });
  }
  if (regularPricePer15Cents <= 0) return why(NO.callsFree);
  if (pricePer15Cents > regularPricePer15Cents) return why(NO.priceAboveRegular);
  if (!Number.isInteger(includedMinutes) || includedMinutes < MEMBERSHIP.minMinutes || includedMinutes > MEMBERSHIP.maxMinutes || includedMinutes % MEMBERSHIP.stepMinutes !== 0) {
    return why(NO.timeFromList);
  }
  // Only a host with a top price of her own can get here: at $1,000 or less, 100 hours cost at most this.
  if ((pricePer15Cents * includedMinutes) / 15 > MEMBERSHIP.maxMonthCents) {
    return why(NO.monthTooDear, { most: moneyText(MEMBERSHIP.maxMonthCents, input.currency) });
  }
  // A member books whole calls from the time included: with less of it than her shortest call, a member would pay
  // every month and could book nothing.
  if (input.shortestCallMinutes && includedMinutes < input.shortestCallMinutes) {
    return why(NO.shortestCall, { minutes: input.shortestCallMinutes });
  }
  return null;
}

/** The same in English words for the host, or null: for the places that only ask whether there is one. */
export function offerProblem(input: OfferFacts): string | null {
  const refused = offerWhy(input);
  return refused ? whyText(refused) : null;
}

/**
 * What a call of this length sets aside from a month: the member price for its length, rounded
 * DOWN to a whole cent, so a member can always book every minute they are shown.
 */
export function memberCallCents(pricePer15Cents: number, minutes: number): number {
  return Math.floor((pricePer15Cents * minutes) / 15);
}

/**
 * The most whole minutes this much free money pays for: the longest length whose price, rounded
 * down like a booking (`memberCallCents`), still fits. Not simply money divided by price: at $5.00
 * per 15 minutes, $1.66 pays for 5 minutes ($1.666… rounded down), not for 4.
 */
export function minutesCovered(freeCents: number, pricePer15Cents: number): number {
  return Math.max(0, Math.ceil(((freeCents + 1) * 15) / pricePer15Cents) - 1);
}

/** The two parts of a call paid partly with member time (plans/169-member-time-and-card-for-one-call.md). */
export type PartCall = {
  /** The call's whole length: the host's shortest call. */
  lengthMinutes: number;
  /** The member's part: the last minutes of the call, set aside in the month at the member price. */
  memberMinutes: number;
  memberCents: number;
  /** The card's part: the first minutes of the call, at the host's regular price. */
  cardMinutes: number;
  cardCents: number;
};

/**
 * A member whose time left is shorter than the host's shortest call can ask for that call with it:
 * the time left is used and the missing minutes are paid by card at the regular price (the
 * founder, 23 December 2026). This is the one sum for it; null when there is no such offer.
 *
 * The member's part is the whole minutes the month's free money pays for (so no minute is paid
 * twice, and cents that buy no whole minute stay in the month). It must be at least one minute
 * and less than her shortest call: a rest that covers a call is booked the member's own way.
 * Neither part may be under the smallest amount that is ever charged.
 */
export function partCallOf(input: { freeCents: number; memberPricePer15Cents: number; regularPricePer15Cents: number; shortestMinutes: number | null; currency?: string | null }): PartCall | null {
  const { freeCents, memberPricePer15Cents, regularPricePer15Cents, shortestMinutes } = input;
  if (!shortestMinutes || memberPricePer15Cents <= 0 || regularPricePer15Cents <= 0 || freeCents <= 0) return null;
  const memberMinutes = minutesCovered(freeCents, memberPricePer15Cents);
  if (memberMinutes < 1 || memberMinutes >= shortestMinutes) return null;
  const memberCents = memberCallCents(memberPricePer15Cents, memberMinutes);
  const cardMinutes = shortestMinutes - memberMinutes;
  const cardCents = bookedTotalCents(regularPricePer15Cents, cardMinutes * 60);
  if (memberCents < minChargeOf(input.currency) || cardCents < minChargeOf(input.currency)) return null;
  return { lengthMinutes: shortestMinutes, memberMinutes, memberCents, cardMinutes, cardCents };
}

/**
 * A member who has cancelled this many of their own member bookings in 24 hours cannot book as a
 * member again until that eases. Bookings that are kept are never limited, and a first booking
 * that was not finished does not count (it held no time and wrote to nobody). It is there for one thing: each booking ends other people's waiting
 * requests for that time and writes to the host, so booking and cancelling over and over must stop.
 */
export const UNDONE_BOOKINGS_PER_DAY = 5;

/** The reason a membership carries when it was paused because one of its two accounts was paused (plans/53). */
export const ACCOUNT_PAUSE = "account";

/**
 * Why a membership is paused when its host was paused for missed calls (plans/99-host-misses-calls.md)
 * and the member's month ended, or was only held, meanwhile. Like a pause with an account, the member
 * did not choose it, so they come back with the time and the price they had (`resumeTerms`).
 */
export const HOST_CALLS_PAUSE = "host_calls";

/**
 * Why a membership gets no new month whatever else is true, or null: the member stopped it, the host stopped it,
 * the host switched her membership off, or an offer of less time was not taken. Such a reason comes before a pause
 * of the host for missed calls: a member who had stopped does not come back "with the time they had" because of it.
 */
export function earlierStop(membership: { memberStoppedAt: Date | null; hostStoppedAt: Date | null; offerStoppedAt: Date | null; offerId: string | null; pausedReason: string | null }): string | null {
  if (membership.memberStoppedAt) return "member";
  // (A member who said "No thanks" to an offer of less time is stopped with that as the reason.)
  if (membership.hostStoppedAt) return membership.pausedReason === "offer" ? "offer" : "host";
  // The host switched her membership off during this month, and the member has not kept theirs since.
  if (membership.offerStoppedAt) return "offer_off";
  // An offer of less time that was not accepted before the month ended.
  if (membership.offerId) return "offer";
  return null;
}

/**
 * The reason a membership is ended with when the member's bank disputes one of its payments
 * (ending.ts, recordMonthDispute). The member is told it. The host never is: her copy of the email
 * about the ending says neutral words in its place (emails.ts), as her pages do.
 */
export const ENDED_BY_DISPUTE = "the member's bank disputed a membership payment";
/**
 * The reason kept when a host ends a membership herself with "End membership" (./ending.ts). It stays as it is in the
 * database, where the founder's pages show it; the member and the host are not told it
 * (plans/196-a-message-when-she-ends-a-membership.md): they read "has ended." and, the member, what she wrote.
 */
export const ENDED_BY_HOST = "the host ended it";

/**
 * The price and the time a member gets when they resume (plans/55). Resuming is like joining
 * again: the host's membership as it is on that day. One exception: a membership that was paused
 * because one of the two accounts was paused. The member did not choose that pause, so they come
 * back as a renewal would have left them: with the time they had, at the lower of two prices,
 * their own and the host's member price now. `kept` says that this exception applies.
 *
 * A second exception (the founder, 15 December 2026; plans/134): every other pause the member did
 * not cause (`keepsOwnPrice`). The member comes back with her membership's time as it is that day,
 * but at the lower of the same two prices: a host must not be able to raise a member's price by
 * pausing them, in whatever way, and raising hers. `ownPrice` says so.
 */
/**
 * The pauses a member did not cause, by the reason written at the pause (the names of `pausedWhy`, ./member-sentences.ts): the host's
 * offer of less time was not taken, she paused them, she switched her membership off, her hours had
 * no room left, or memberships were not being renewed. After these the member keeps their price.
 * Not here: they cancelled, or their payment or card step did not go through.
 */
const NOT_THE_MEMBERS_PAUSE = new Set(["offer", "host", "offer_off", "no_room", "switch"]);
export function keepsOwnPrice(pausedReason: string | null): boolean {
  return pausedReason !== null && NOT_THE_MEMBERS_PAUSE.has(pausedReason);
}

/**
 * `sameMoney` (plans/182-a-hosts-own-currency.md, part 11): whether what the member agreed to last is in the money
 * her membership is offered in today. Where it is not, both exceptions are off and resuming is joining again: the
 * member's own price is an amount in another money, so it is never compared with her member price, and never
 * carried over. Mia agreed to A$20.00 while Tom lived in Sydney; he offers US$15.00 from London; she comes back
 * at US$15.00 with his time of that day, whatever paused her. Left out: one money, as it always was.
 */
export function resumeTerms(
  membership: { pausedReason: string | null; ownPricePer15Cents: number | null; ownMinutes: number | null },
  offer: { pricePer15Cents: number; includedMinutes: number },
  sameMoney = true,
): { pricePer15Cents: number; includedMinutes: number; kept: boolean; ownPrice?: boolean } {
  if (!sameMoney) return { pricePer15Cents: offer.pricePer15Cents, includedMinutes: offer.includedMinutes, kept: false };
  if ((membership.pausedReason === ACCOUNT_PAUSE || membership.pausedReason === HOST_CALLS_PAUSE) && membership.ownPricePer15Cents && membership.ownMinutes) {
    return { pricePer15Cents: Math.min(membership.ownPricePer15Cents, offer.pricePer15Cents), includedMinutes: membership.ownMinutes, kept: true };
  }
  if (keepsOwnPrice(membership.pausedReason) && membership.ownPricePer15Cents) {
    return { pricePer15Cents: Math.min(membership.ownPricePer15Cents, offer.pricePer15Cents), includedMinutes: offer.includedMinutes, kept: false, ownPrice: true };
  }
  return { pricePer15Cents: offer.pricePer15Cents, includedMinutes: offer.includedMinutes, kept: false };
}

/**
 * The money a host's membership is offered in today (plans/182, part 11): her offer's own while it is switched on.
 * While it is off, or she has none, the money of her price, because switching it on writes it in that money
 * (offers.ts, `workOut`). Tom's membership was switched off in Australian dollars when he moved to London: what he
 * offers next is in US dollars, whatever his old offer still says.
 */
export function offerMoneyOf(offer: { on: boolean; currency: string } | null | undefined, priceCurrency: string | null | undefined): string {
  return offer?.on ? offer.currency : (priceCurrency ?? offer?.currency ?? "usd");
}

/**
 * The paying members whose own price goes down for good when the host saves a member price (the rulebook's
 * "Changing the membership"): those whose own price is above it. `money` is the money the membership is saved in,
 * and `agreedIn` the money each member agreed to last, which is the money of their own price. Only a member in
 * that same money is lowered (plans/182, part 11): an amount in one money is never "above" an amount in another,
 * and nobody's price is carried from one into the other without their yes.
 */
export function loweredMembers(
  paying: Array<{ id: string; own: number | null; minutes: number | null; agreedIn: string | null }>,
  pricePer15Cents: number,
  money: string,
): Array<{ membershipId: string; fromPricePer15Cents: number; toPricePer15Cents: number; minutes: number }> {
  return paying
    .filter((member) => member.agreedIn === money && member.own !== null && member.own > pricePer15Cents)
    .map((member) => ({ membershipId: member.id, fromPricePer15Cents: member.own!, toPricePer15Cents: pricePer15Cents, minutes: member.minutes ?? 0 }));
}

/**
 * The one sum of the lowest regular price a host may have (room.ts, `memberPriceFloor`), from what that read: her
 * member price while her membership is on, and the price of every month that is open. With `money`, the money of
 * the price being judged, amounts in another money are left out (plans/182, part 11): they are never compared.
 */
export function priceFloorOf(offer: { on: boolean; pricePer15Cents: number; currency: string } | undefined, months: Array<{ price: number; currency: string }>, money?: string): number {
  const counts = (currency: string) => money === undefined || currency === money;
  return Math.max(offer?.on && counts(offer.currency) ? offer.pricePer15Cents : 0, ...months.filter((month) => counts(month.currency)).map((month) => month.price));
}

/**
 * How much less a member's time costs than the host's regular price, in whole percent ("70% off the regular price":
 * plans/195-invite-with-a-message.md). Rounded down, so it never says more than is true; null when a member's time
 * is not cheaper by a whole percent.
 */
export function percentOffOf(memberPer15Cents: number, regularPer15Cents: number): number | null {
  if (!(memberPer15Cents >= 0) || !(regularPer15Cents > memberPer15Cents)) return null;
  const percent = Math.floor(((regularPer15Cents - memberPer15Cents) * 100) / regularPer15Cents);
  return percent >= 1 ? percent : null;
}

/** What a month costs. Exact: the time is always a whole number of half hours. */
export function monthTotalCents(pricePer15Cents: number, includedMinutes: number): number {
  return (pricePer15Cents * includedMinutes) / 15;
}

// ---------------------------------------------------------------------------
// A month's dates (row 1)
// ---------------------------------------------------------------------------

/**
 * One calendar month after the start, to the same minute; on the last day when the next month is
 * shorter (31 January to 28 February, and from there to 28 March). Worked out in UTC, so it does
 * not depend on anybody's clock change.
 */
export function monthEnd(startsAt: Date): Date {
  const year = startsAt.getUTCFullYear();
  const month = startsAt.getUTCMonth();
  const lastDayOfNext = new Date(Date.UTC(year, month + 2, 0)).getUTCDate();
  const day = Math.min(startsAt.getUTCDate(), lastDayOfNext);
  return new Date(Date.UTC(year, month + 1, day, startsAt.getUTCHours(), startsAt.getUTCMinutes(), startsAt.getUTCSeconds(), startsAt.getUTCMilliseconds()));
}

// ---------------------------------------------------------------------------
// First a hold, then the money (rows 6 and 7)
// ---------------------------------------------------------------------------

/** How long "Cancel now" is offered after the hold. */
export const CANCEL_NOW_MS = 72 * HOUR_MS;

/**
 * The moments around a month's hold, counted from the bank's own time for it.
 * `offeredUntil` is the last moment the page offers "Cancel now"; the money is taken 3 minutes
 * later (the app's cushion for a press in the last second). When the card's hold ends sooner than
 * that needs, the money is taken 12 hours before the hold ends, and that moment is the one shown.
 */
export function holdTiming(input: { authorisedAt: Date; holdExpiresAt: Date }): { offeredUntil: Date; takeAt: Date } {
  const usual = input.authorisedAt.getTime() + CANCEL_NOW_MS + DEADLINE_CUSHION_MS;
  const early = input.holdExpiresAt.getTime() - TAKE_BEFORE_EXPIRY_MS;
  // The rulebook's row 7: with a short hold, the page and the receipt show that earlier moment itself.
  if (early < usual) return { offeredUntil: new Date(early), takeAt: new Date(early) };
  return { offeredUntil: new Date(usual - DEADLINE_CUSHION_MS), takeAt: new Date(usual) };
}

// ---------------------------------------------------------------------------
// A monthly payment that fails (row 2)
// ---------------------------------------------------------------------------

/** Days after the first failure on which the saved card is tried again. */
export const TRY_AGAIN_AFTER_DAYS = [1, 3, 5] as const;
/** After this many days without a hold the payment is given up and the membership paused. */
export const GIVE_UP_AFTER_DAYS = 7;

/** When the payment is given up, counted from the first failure. */
export function giveUpAt(firstFailedAt: Date): Date {
  return new Date(firstFailedAt.getTime() + GIVE_UP_AFTER_DAYS * DAY_MS);
}

/**
 * When the saved card is tried next, after `failures` tries have failed (1 after the first), or
 * null when no automatic try is left and only the member's own "Pay now" or giving up remains.
 */
export function nextTryAt(firstFailedAt: Date, failures: number): Date | null {
  const days = TRY_AGAIN_AFTER_DAYS[failures - 1];
  return days === undefined ? null : new Date(firstFailedAt.getTime() + days * DAY_MS);
}

/** How long a person has at the card form after "Join" or "Resume" (the same as a booking's card step). */
export const CARD_STEP_MS = 30 * MINUTE_MS;

// ---------------------------------------------------------------------------
// The six places, and the end of a month
// ---------------------------------------------------------------------------

export type Places = { freeCents: number; setAsideCents: number; usedCents: number; expiredCents: number; toPayBackCents: number; paidBackCents: number };

export const sumOfPlaces = (p: Places): number => p.freeCents + p.setAsideCents + p.usedCents + p.expiredCents + p.toPayBackCents + p.paidBackCents;

/**
 * A month's free money at its end (the rulebook's step 5): the part that came back because of the
 * host is paid back to the member's card, and the rest has expired.
 *
 * A month in which the host was paused for missed calls (plans/99-host-misses-calls.md) pays all of
 * it back: none of it runs out to the host, also when she has taken calls again since.
 */
export function splitAtEnd(month: { freeCents: number; hostCausedCents: number; hostCallsPausedAt?: Date | null }): { expiredCents: number; payBackCents: number } {
  if (month.hostCallsPausedAt) return { expiredCents: 0, payBackCents: month.freeCents };
  const payBackCents = Math.min(month.hostCausedCents, month.freeCents);
  return { expiredCents: month.freeCents - payBackCents, payBackCents };
}

/**
 * Whether everything that came back because of the host in a month came from calls she cancelled herself
 * (plans/130-host-warned-before-cancelling-a-members-call.md), read from the month's member payments with their
 * calls. Yes only when that is sure: at least one call she cancelled, and nothing else that could be part of it (a
 * call that used less than was booked, time given back afterwards, a call that Connect cancelled or that was closed
 * unused in some other way). So the plain sentence is never said wrongly.
 */
export function onlyHostCancels(payments: Array<{ status: string; bookedCents: number; chargedCents: number | null; refundedCents: number; cancelledBy: string | null }>): boolean {
  let cancelled = false;
  for (const payment of payments) {
    if (payment.status === "charged") {
      if ((payment.chargedCents ?? 0) < payment.bookedCents || payment.refundedCents > 0) return false;
    } else if (payment.status === "closed_uncharged") {
      if (payment.cancelledBy === "host") cancelled = true;
      // A member who cancelled in time: each part went back where it came from, and nothing new counts as hers.
      else if (payment.cancelledBy !== "customer") return false;
      // Time still set aside (a call just before the month's end, not settled yet) is no part of what goes back at the
      // end: what comes back from it later is owed under a line of its own.
    } else if (payment.status !== "held") return false;
  }
  return cancelled;
}

// The reason written on a month-end pay-back that came only from calls the host cancelled herself. It is stored
// without her name: the name is put in when the member reads it (`membershipReasonSaid`, ./reason-words.ts, where
// the saved text stands beside the sentence a member reads for it).
export { HOST_CANCELLED_REASON };

/**
 * The reason written on the amount that goes back to the card at a month's end. The founder, 15 December 2026:
 * "refunded because Maya canceled the booking"; written when that is the whole of it (`onlyHostCancels`).
 */
export function monthEndReason(input: { hostPaused: boolean; onlyCancelled: boolean }): string {
  if (input.hostPaused) return "The host was not taking calls for part of this month, so the time that was not used by its end goes back.";
  if (input.onlyCancelled) return HOST_CANCELLED_REASON;
  return "Time the host cancelled or was not there for, and that was not used again by the end of the month.";
}

/**
 * A pay-back's reason as its member reads it: "Maya cancelled the booking." in place of "The host cancelled the
 * booking.", every other reason as it is. It stands after "$15.00 paid back to your card.", "is being paid back" or
 * "could not be sent yet", so it says why and not that the money has arrived.
 *
 * The reason is a text the database keeps, so it is read as it was written, in English: by the one constant that
 * `monthEndReason` writes it with (plans/171, part 4, piece 4a). The sentence a member reads for it is looked up
 * (`membershipReasonSaid`, ./reason-words.ts; piece 4b): this is that look-up as the member's email asks it
 * (./email-words.ts; part 5, piece 5d), with the reasons in the receiver's language (`said`: the area
 * "membership-reasons") and that language. Left out, it is asked in English.
 */
export function payBackReasonFor(reason: string, hostName: string, said: MembershipReasons = MEMBERSHIP_REASONS, language: string = "en"): string {
  return membershipReasonSaid(said, reason, language, hostName);
}

/** A month whose bank dispute is open or lost is frozen: nothing of it is booked, used, given back, paid back or collected. A dispute that was won does not freeze. */
export const isFrozen = (month: { dispute: string }): boolean => month.dispute === "open" || month.dispute === "lost";

/**
 * The fee terms of an amount of a month that is used or expires (the rulebook's "The fee"): the
 * percentages on each amount, and the fixed part once a month, on the first such amount.
 */
export function feeTermsFor(month: { feePercentBps: number; feeFixedCents: number; feeForeignCardBps: number; fixedFeePlaced: boolean }): FeeTerms {
  return { percentBps: month.feePercentBps, fixedCents: month.fixedFeePlaced ? 0 : month.feeFixedCents, foreignCardBps: month.feeForeignCardBps };
}

/** Expired money can be collected by the host this long after the month's end. */
export const COLLECT_EXPIRED_AFTER_MS = DAY_MS;

// ---------------------------------------------------------------------------
// Room (rows 9 to 12)
// ---------------------------------------------------------------------------

export type WeeklyStretch = { weekday: number; startMinute: number; endMinute: number };

/**
 * What a host's weekly hours offer in four weeks, in minutes: for each weekday the stretches are
 * joined, so two that overlap are not counted twice; measured by the clock; times four.
 */
export function hostMinutesInFourWeeks(weekly: WeeklyStretch[]): number {
  // The week itself is counted in one place, which the box "Add time, then invite" counts with too (plans/163).
  return weekMinutes(weekly) * 4;
}

/**
 * Who keeps their place at a renewal, in one calculation that gives the same answer whoever's
 * renewal comes first. `members` are those who want a next month; each is given a place if their
 * own time still fits in what is left, going from the longest-standing to the newest. One whose
 * time does not fit uses no room, so a newer member with less time can still fit.
 */
export function placesKept(input: { hostMinutes: number; members: Array<{ id: string; since: Date; minutes: number; givesWay?: boolean }> }): Set<string> {
  const kept = new Set<string>();
  let left = input.hostMinutes;
  // A member the host chose to give way first (plans/191, rule 2) stands behind everyone she did not choose.
  const inOrder = [...input.members].sort((a, b) => Number(Boolean(a.givesWay)) - Number(Boolean(b.givesWay)) || a.since.getTime() - b.since.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const member of inOrder) {
    if (member.minutes <= left) {
      kept.add(member.id);
      left -= member.minutes;
    }
  }
  return kept;
}

/** "2 hours", "1 hour 30 minutes", "30 minutes". */
export function timeWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = hours === 0 ? "" : `${hours} ${hours === 1 ? "hour" : "hours"}`;
  const m = rest === 0 ? "" : `${rest} minutes`;
  return [h, m].filter(Boolean).join(" ") || "0 minutes";
}

// ---------------------------------------------------------------------------
// Invitations (rows 14 and 15)
// ---------------------------------------------------------------------------

/** An invitation lasts this long. */
export const INVITATION_MS = DAY_MS;
/** At most this many invitations to the same person in this many days. */
export const INVITATIONS_PER_PERSON = 3;
export const INVITATIONS_WINDOW_MS = 30 * DAY_MS;

// ---------------------------------------------------------------------------
// An offer of less time (row 16)
// ---------------------------------------------------------------------------

type LessTimeFacts = { offeredMinutes: number; minutesNow: number; /** The shortest call she offers. */ shortestCallMinutes?: number | null; /** With her own button (plans/134): never less than her membership's time. Left out, for a cut in hours: no such floor. */ lowestMinutes?: number };

/** What is wrong with a smaller time offered to a member, as the sentence for the host with its blanks, or null: at least 30 minutes, in half hours, and less than their time now. */
export function lessTimeWhy(input: LessTimeFacts): Why | null {
  const { offeredMinutes, minutesNow } = input;
  if (!Number.isInteger(offeredMinutes) || offeredMinutes < MEMBERSHIP.minMinutes || offeredMinutes % MEMBERSHIP.stepMinutes !== 0) return why(NO.lessAtLeast);
  if (offeredMinutes >= minutesNow) return why(NO.lessThanNow);
  if (input.lowestMinutes !== undefined && offeredMinutes < input.lowestMinutes) return why(NO.lessNotBelowOwn, lengthFor("least", input.lowestMinutes));
  // As for the membership itself (offerWhy): with less time than her shortest call, the member could book nothing.
  if (input.shortestCallMinutes && offeredMinutes < input.shortestCallMinutes) return why(NO.shortestCallOffer, { minutes: input.shortestCallMinutes });
  return null;
}

/** The same in English words for the host, or null: for the places that only ask whether there is one. */
export function lessTimeProblem(input: LessTimeFacts): string | null {
  const refused = lessTimeWhy(input);
  return refused ? whyText(refused) : null;
}

// ---------------------------------------------------------------------------
// An offer of more time (plans/133-offer-more-time-to-one-member.md)
// ---------------------------------------------------------------------------

/** The fields of an open offer of more time, emptied. */
export const NO_MORE_OFFER = { moreOfferId: null, moreOfferMonthId: null, moreOfferMinutes: null, moreOfferedAt: null } as const;

/**
 * What is wrong with a bigger time offered to a member, as the sentence for the host with its blanks, or null: more
 * than the time their next month would have, in half hours, at most 100 hours, no dearer than a month may be, and
 * never less than her shortest call.
 */
type MoreTimeFacts = { offeredMinutes: number; minutesNow: number; pricePer15Cents: number; /** The shortest call she offers. */ shortestCallMinutes?: number | null; /** The money of her price, in which the limit is written; US dollars when it is not said. */ currency?: string };
export function moreTimeWhy(input: MoreTimeFacts): Why | null {
  const { offeredMinutes, minutesNow } = input;
  if (!Number.isInteger(offeredMinutes) || offeredMinutes % MEMBERSHIP.stepMinutes !== 0 || offeredMinutes > MEMBERSHIP.maxMinutes) return why(NO.moreFromList);
  if (offeredMinutes <= minutesNow) return why(NO.moreThanNow);
  if (monthTotalCents(input.pricePer15Cents, offeredMinutes) > MEMBERSHIP.maxMonthCents) return why(NO.monthTooDearMore, { most: moneyText(MEMBERSHIP.maxMonthCents, input.currency) });
  if (input.shortestCallMinutes && offeredMinutes < input.shortestCallMinutes) return why(NO.shortestCallOffer, { minutes: input.shortestCallMinutes });
  return null;
}

/** The same in English words for the host, or null: for the places that only ask whether there is one. */
export function moreTimeProblem(input: MoreTimeFacts): string | null {
  const refused = moreTimeWhy(input);
  return refused ? whyText(refused) : null;
}

/**
 * The bigger time of an offer of more time that can still be answered, or null. It can be answered only while the
 * month it was made in is the membership's current one, has started (running, or held) and has not ended: so an
 * offer whose fields were left standing by anything is never counted, shown or accepted. `month` is the membership's
 * current month.
 */
export function moreTimeOpen(
  membership: { status: string; currentMonthId: string | null; moreOfferId: string | null; moreOfferMonthId: string | null; moreOfferMinutes: number | null },
  month: { id: string; status: string; endsAt: Date | null } | null,
  now: Date,
): number | null {
  if (membership.status !== "active" || !membership.moreOfferId || !membership.moreOfferMinutes || !membership.currentMonthId) return null;
  if (!month || month.id !== membership.currentMonthId || membership.moreOfferMonthId !== month.id) return null;
  if ((month.status !== "running" && month.status !== "held") || !month.endsAt || month.endsAt <= now) return null;
  return membership.moreOfferMinutes;
}

/**
 * How much of a host's hours one member holds now, in minutes: the largest of this month's time, the agreed time of
 * the next month (they differ once the member has accepted more or less time), and an offer of more time that is
 * still open. This is the count that decides whether there is room for a NEW promise. Who keeps a place at a
 * renewal is another count, of agreed time alone (`placesKept`).
 */
export const minutesHeld = (input: { monthMinutes: number | null; ownMinutes: number | null; moreOpen: number | null }): number => Math.max(input.monthMinutes ?? 0, input.ownMinutes ?? 0, input.moreOpen ?? 0);
