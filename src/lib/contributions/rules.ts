/**
 * The plain rules of contributions (plans/23, "How it works for a contributor", "The money";
 * plans/25). No database, no Stripe: every function here is tested on its own.
 */

import { Refusal } from "@/lib/home/refusal";
import { CONTRIBUTION_REFUSALS as NO } from "./contribution-refusals";
import { worthIn } from "@/lib/payments/pricing";

/**
 * A contribution was refused for a reason a person can read. Nothing was changed.
 *
 * A refusal that knows its sentence (plans/171, part 2, rule 3): made from an entry of a words object and the
 * values of its blanks, it can be said in the reader's language by the page that catches it. What a person reads
 * is thrown from ./contribution-refusals.ts and ./tip-refusals.ts (plans/171, part 4, piece 4k); what only the
 * founder reads is still made from a finished English text, and is shown as it is.
 */
export class ContributionError<T extends string = string> extends Refusal<T> {}

const DAY_MS = 24 * 3_600_000;

export const CONTRIBUTION = {
  /** $5.00, for one made once and for a monthly one. */
  minCents: 500,
  /** $100,000.00 for each charge. */
  maxCents: 10_000_000,
  /** The line of the $1,000 rule. More than this crosses it; exactly this does not. */
  lineCents: 100_000,
  /** The window the line is counted over, and the long wait: 30 days. */
  windowMs: 30 * DAY_MS,
  /** The usual wait before a host can collect a share: 7 days after the money was taken. */
  usualWaitMs: 7 * DAY_MS,
  longWaitMs: 30 * DAY_MS,
  /** Held money may be taken until one hour before its hold ends (plans/25, choice 12). */
  lastMomentBeforeExpiryMs: 3_600_000,
  /** A month's payment is still written down up to this long after its day, when the helper is late. */
  lateMonthMs: 7 * DAY_MS,
  /**
   * The helper gives a month up as missed only this long after its 7 days are over. In between it
   * neither tries the card nor gives up. A hold is accepted by the bank's own time for it, which
   * Stripe gives in whole seconds and which can reach us a moment late; after this wait, a hold
   * with a time inside the 7 days has been seen in every ordering we know of. (Stripe names no
   * longest time for a card payment that is still being worked on, so this is a wide margin and
   * not a proof.)
   */
  missedGraceMs: 2 * 60_000,
} as const;

/**
 * Reads an amount typed in dollars and cents ("25", "25.5", "$1,000.00") and gives it back in
 * cents, or refuses it in words for the person. US dollars only.
 */
export function readAmount(typed: string): number {
  // The two limits in whole dollars, as money is always written: "$5", "$100,000".
  const tooLarge = () => new ContributionError(NO.largest, { amount: `$${(CONTRIBUTION.maxCents / 100).toLocaleString("en-US")}` });
  const amount = readSum(typed, tooLarge);
  if (amount < CONTRIBUTION.minCents) throw new ContributionError(NO.smallest, { amount: `$${CONTRIBUTION.minCents / 100}` });
  if (amount > CONTRIBUTION.maxCents) throw tooLarge();
  return amount;
}

/**
 * Reads any sum of money typed in dollars and cents ("25", "25.5", "$1,000.00"), in cents: a
 * refund's amount, for example, which can be less than the smallest contribution.
 */
export function readSum(typed: string, tooLarge: string | (() => ContributionError) = NO.tooLarge): number {
  const text = typed.trim().replace(/^\$\s*/, "");
  // Either plain digits, or digits grouped in threes with commas; then, if any, one or two digits of cents.
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(text)) throw new ContributionError(NO.typeAmount);
  const [dollars, cents = ""] = text.replace(/,/g, "").split(".");
  // (`tooLarge` as a function: the caller's own refusal, which knows its sentence.)
  if (dollars.length > 7) throw typeof tooLarge === "string" ? new ContributionError(tooLarge) : tooLarge();
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

/** A host suggests up to this many amounts for each kind (plans/23, choice B). */
export const SUGGESTED_AMOUNTS = 3;

/**
 * Reads the amounts a host typed into her boxes for one kind. Empty boxes are left out; the rest
 * must each be a valid contribution; the same amount twice counts once. Given back in cents, the
 * smallest first. None at all means she does not offer that kind.
 */
export function readSuggested(typed: string[]): number[] {
  const filled = typed.map((box) => box.trim()).filter((box) => box !== "");
  if (filled.length > SUGGESTED_AMOUNTS) throw new ContributionError(NO.suggestUpTo, { most: SUGGESTED_AMOUNTS });
  return [...new Set(filled.map(readAmount))].sort((a, b) => a - b);
}

/** The suggested amounts as they are kept on a project (cents, separated by commas), read strictly: anything that is not a valid amount is left out. */
export function suggestedOf(kept: string): number[] {
  return kept
    .split(",")
    .filter((part) => /^\d+$/.test(part))
    .map(Number)
    .filter((cents) => cents >= CONTRIBUTION.minCents && cents <= CONTRIBUTION.maxCents)
    .slice(0, SUGGESTED_AMOUNTS);
}

/** The kinds of contribution a project takes: the ones its host suggests an amount for. */
export function kindsOffered(project: { suggestedOnce: string; suggestedMonthly: string }): Array<"once" | "monthly"> {
  return [...(suggestedOf(project.suggestedOnce).length > 0 ? (["once"] as const) : []), ...(suggestedOf(project.suggestedMonthly).length > 0 ? (["monthly"] as const) : [])];
}

/**
 * Why a project does not take a contribution of this kind right now, or null when it does: its host suggests no
 * amount for it. The page before paying and the start of a contribution say the same. The answer is a sentence
 * without a blank of ./contribution-refusals.ts, in English: a `ContributionError` made from it knows its sentence.
 */
export function kindNotOffered(project: { suggestedOnce: string; suggestedMonthly: string }, kind: "once" | "monthly"): string | null {
  if (kindsOffered(project).includes(kind)) return null;
  return kind === "monthly" ? NO.noMonthly : NO.onlyMonthly;
}

/**
 * The day of a monthly contribution's payment number `n` (1 is the first): the same day of the
 * month as the first hold, at the same minute, by the UTC clock. Counted from the first hold each
 * time, so a short month never moves the day for good: 31 January, 28 February, 31 March.
 */
export function monthlyDue(firstHold: Date, n: number): Date {
  if (!Number.isInteger(n) || n < 1) throw new Error("A payment's number starts at 1.");
  const month = firstHold.getUTCMonth() + (n - 1);
  const daysInThatMonth = new Date(Date.UTC(firstHold.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(firstHold.getUTCFullYear(), month, Math.min(firstHold.getUTCDate(), daysInThatMonth), firstHold.getUTCHours(), firstHold.getUTCMinutes(), firstHold.getUTCSeconds(), firstHold.getUTCMilliseconds()));
}

/**
 * Which month of a monthly contribution is to be written down now, and which were missed. A
 * month's payment is written on its day, or up to 7 days after it when the helper is late (the
 * same 7 days after which a month without a hold is given up). A month whose day lies further
 * back was missed: it is never made up for, and the contribution goes on with the next one.
 * `lastWritten` is the number of the last month that was written down or missed.
 */
export function dueMonths(firstHold: Date, lastWritten: number, now: Date): { write: number | null; missed: number[] } {
  const missed: number[] = [];
  // (The bound only keeps a wrong date from looping for ever: 50 years of months.)
  for (let n = lastWritten + 1; n <= lastWritten + 600; n++) {
    const due = monthlyDue(firstHold, n);
    if (due > now) break;
    if (now.getTime() - due.getTime() <= CONTRIBUTION.lateMonthMs) return { write: n, missed };
    missed.push(n);
  }
  return { write: null, missed };
}

/**
 * Whether a month's payment that nobody has tried to pay yet has been missed at this moment: a
 * monthly payment after the first, with no failure recorded, whose day lies more than 7 days
 * back. Every way to a first hold for it asks this: the helper's try with the saved card, paying
 * by hand, and the acceptance of a hold that arrives. (Whether a try is under way is the caller's
 * to look up: this only knows the dates. A payment that was tried and failed has its own 7 days,
 * counted from that failure.)
 */
export function monthMissed(contribution: { kind: string; firstHoldAt: Date | null }, payment: { number: number; firstFailedAt: Date | null }, at: Date): boolean {
  if (contribution.kind !== "monthly" || payment.number <= 1 || !contribution.firstHoldAt || payment.firstFailedAt) return false;
  return at.getTime() - monthlyDue(contribution.firstHoldAt, payment.number).getTime() > CONTRIBUTION.lateMonthMs;
}

/** The months after `lastWritten` whose day fell after `from` and not after `to` (plans/25, choice 13: the months that passed while the switch did not cover the host). */
export function monthsBetween(firstHold: Date, lastWritten: number, from: Date, to: Date): number[] {
  const months: number[] = [];
  for (let n = lastWritten + 1; n <= lastWritten + 600; n++) {
    const due = monthlyDue(firstHold, n);
    if (due > to) break;
    if (due > from) months.push(n);
  }
  return months;
}

/** The last moment held money may still be taken: one hour before the hold ends, by Stripe's own time for that card. */
export function lastMomentToTake(holdExpiresAt: Date): Date {
  return new Date(holdExpiresAt.getTime() - CONTRIBUTION.lastMomentBeforeExpiryMs);
}

/**
 * May this held money be taken now? Not before its planned moment, not after its last moment, and
 * not once it was given up or set aside for the founder. Asked with the clock read right before
 * Stripe is asked.
 */
export function mayTake(payment: { status: string; endedHow: string | null; problem: string | null; takeAt: Date | null; takeBy: Date | null }, now: Date): boolean {
  if (payment.status !== "held" || payment.endedHow || payment.problem) return false;
  if (!payment.takeAt || !payment.takeBy) return false;
  return now >= payment.takeAt && now <= payment.takeBy;
}

/** When a share can be collected, counted from the moment the money was taken. */
export function collectFrom(takenAt: Date, long: boolean): Date {
  return new Date(takenAt.getTime() + (long ? CONTRIBUTION.longWaitMs : CONTRIBUTION.usualWaitMs));
}

/** One payment of one contributor to one host, as the $1,000 rule sees it. */
export type PairPayment = {
  id: string;
  /** What the contributor paid, before our fee. */
  amountCents: number;
  /** A hold in place, money taken, or neither (given up, never held). */
  state: "held" | "taken" | "other";
  takenAt: Date | null;
  /** Its share has been sent to the host. */
  sent: boolean;
  /** The founder released it: counting again never puts its 30 days back. */
  released: boolean;
  /** The money of the payment (plans/182). Left out, it is US dollars. */
  currency?: string;
};

/**
 * The $1,000 rule, exactly as the rulebook's "How the $1,000 is counted" says it. What counts:
 * everything taken in the last 30 days (also what was collected or refunded since) plus every
 * hold in place, each payment once. More than $1,000 crosses the line.
 *
 * When the line is crossed it gives back: the held payments, which get the 30-day mark (and keep
 * it whatever happens to the others afterwards), and the taken payments whose share has not been
 * sent, which wait 30 days each from its own taking. A share whose sending is only written down
 * is "not sent" here: its sending is left alone, and it gets the later date in case Stripe
 * refuses. A wait never gets shorter by this: the caller only ever moves a date later.
 *
 * Each money is counted by itself, with its own line (A$1,000.00; as many times as much in a money whose unit is
 * worth far less than a dollar, plans/188: 10,000 kronor), and cents of two moneys are never
 * added (plans/182, part 8). The rule exists so that a large amount cannot be split: so money in two moneys inside
 * the 30 days, which only a host's move to another country makes possible, counts as crossing the line.
 * `counted` is what counts in each money; `countedCents` the largest of them (with one money, the sum as before).
 */
export function waitFor(payments: PairPayment[], now: Date): { countedCents: number; counted: Array<{ currency: string; cents: number }>; over: boolean; markHeld: string[]; thirtyDays: string[] } {
  const sums = new Map<string, number>();
  for (const payment of payments) {
    const counts = payment.state === "held" || (payment.state === "taken" && payment.takenAt !== null && payment.takenAt.getTime() > now.getTime() - CONTRIBUTION.windowMs);
    if (counts) sums.set(payment.currency ?? "usd", (sums.get(payment.currency ?? "usd") ?? 0) + payment.amountCents);
  }
  const counted = [...sums].map(([currency, cents]) => ({ currency, cents }));
  const countedCents = Math.max(0, ...counted.map((sum) => sum.cents));
  // (The line in each money: $1,000, A$1,000, 10,000 kronor, 400,000 forints. plans/188, `worthIn`.)
  const over = counted.some((sum) => sum.cents > worthIn(CONTRIBUTION.lineCents, sum.currency)) || counted.length > 1;
  if (!over) return { countedCents, counted, over, markHeld: [], thirtyDays: [] };
  return {
    countedCents,
    counted,
    over,
    markHeld: payments.filter((payment) => payment.state === "held").map((payment) => payment.id),
    thirtyDays: payments.filter((payment) => payment.state === "taken" && !payment.sent && !payment.released).map((payment) => payment.id),
  };
}
