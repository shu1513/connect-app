/**
 * What of a host's earnings the phone app is shown (plans/45-phone-apps/16-a-hosts-earnings.md):
 * the plain sorting, kept apart from everything that reads a database so that it is tested on its
 * own.
 *
 * The rule for the apps: nothing about a project, a contribution, a diary or a tip reaches them,
 * not a name, a number, a date, a reason, a count or a link. A host's totals stay true all the
 * same, because money of those kinds is counted in under two words, "other earnings". So every
 * share is sorted by the kind of its payment and by nothing else, and of a share that is not a
 * call's or a member's only the amount is ever read.
 */
import type { Earning } from "@/lib/payments/collect";
import type { Payment } from "@/db/schema";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { isRefusalOf, type Refusal } from "@/lib/home/refusal";
import { sumByMoney, type MoneySum } from "@/lib/home/money";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { COLLECT_REFUSALS } from "@/lib/payments/collect-refusals";
import { EARNINGS_IN_ENGLISH, withSlots, type EarningsSaid } from "@/lib/payments/earnings-lines";
import { sharesText, shareText } from "@/lib/payments/own-money";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { AppDisputeLink, AppEarningsLine, AppPart, AppReadyLine } from "./types";

/** The kinds of payment the app names, and what each is shown as. The database ties a payment's kind to what it belongs to. */
const NAMED = { card: "call", member_call: "call", member_expired: "expired", member_month: "month" } as const;

/** The kinds of payment the app may say something about: a call's and a member's. */
export const NAMED_KINDS: readonly string[] = Object.keys(NAMED);

/** What a share is shown as. Everything that is not named above, a kind this code does not know included, is "other". */
export function kindOfShare(paymentKind: string): "call" | "expired" | "month" | "other" {
  return Object.hasOwn(NAMED, paymentKind) ? NAMED[paymentKind as keyof typeof NAMED] : "other";
}

/** The shares the app shows as a line and that a bank dispute holds back: for these, and no others, the dispute's own record is read. */
export function disputedShown(earnings: readonly Earning[]): Payment[] {
  return earnings.filter((one) => one.heldBack === "dispute" && kindOfShare(one.payment.kind) !== "other").map((one) => one.payment);
}

/**
 * What is known of the dispute that holds a named share back: whether it is lost, and the way to
 * its screen. The caller hands over a way only for a dispute that is this host's own and that the
 * app shows (part 16c).
 */
export type DisputeOfShare = { lost: boolean; link?: AppDisputeLink | null };

/**
 * Writes a moment out, in the language of the sentence it stands in. The caller's: for her account's time zone
 * (plans/58-one-time-zone-on-a-screen.md).
 */
export type WhenWriter = (moment: Date, language: string) => string;

/** A sentence with one moment in it ("Call on <when></when>"), in the app's parts, the moment written out. */
function timed(sentence: string, moment: Date, when: WhenWriter, language: string): AppPart[] {
  return sentenceParts(sentence, {}, { when: moment.toISOString() }, language).map((part) => (typeof part === "string" || "bold" in part ? part : when(moment, language)));
}

/** Why a named share is not ready, beside its amount. The website's reasons, in the website's order. */
function reasonOf(one: Earning, disputes: ReadonlyMap<string, DisputeOfShare>, when: WhenWriter, said: EarningsSaid): AppPart[] {
  const { reasons, written } = said.line;
  switch (one.heldBack) {
    case "dispute":
      // Open or lost is read from the dispute's own record; one the app has no record of yet reads as open.
      return [disputes.get(one.payment.id)?.lost ? reasons.disputeLost : reasons.disputeOpen];
    case "refund":
      return [reasons.refundOnItsWay];
    case "request":
      return [reasons.request];
    case "answer_applying":
      return [reasons.answerApplying];
    case "being_sent":
      return [reasons.beingSent];
    case "not_yet":
      return one.payment.transferDueAt ? timed(reasons.readyOn, one.payment.transferDueAt, when, written) : [reasons.notYet];
    case "at_stripe":
      return one.payment.hostAvailableAt ? timed(reasons.atStripeFrom, one.payment.hostAvailableAt, when, written) : [reasons.atStripe];
    default:
      // (A hold by Connect is only ever on a share that is not named here.)
      return [reasons.notYet];
  }
}

/**
 * The two totals of a host's unsent shares: everything that is ready, and everything that is not
 * ready yet. Of each share only the amount and the money of its payment are read, whatever it came from. The
 * screen before deleting an account shows these.
 *
 * Each total is added up in each money by itself, never across two (plans/182, rule 4; part 12): nearly every host
 * has one sum in each, a host who moved can have two. `first`: the money of her price today, which stands first.
 * A total of nothing is an empty list.
 */
export function totalsOf(earnings: readonly { shareCents: number; heldBack: Earning["heldBack"]; payment: { currency: string } }[], first?: string | null): { ready: MoneySum[]; waiting: MoneySum[] } {
  const amountsOf = (shares: typeof earnings) => sumByMoney(shares.map((one) => ({ cents: one.shareCents, currency: one.payment.currency })), first);
  return { ready: amountsOf(earnings.filter((one) => one.heldBack === null)), waiting: amountsOf(earnings.filter((one) => one.heldBack !== null)) };
}

// (The earnings screen itself writes its totals from the shares, each money by itself, since plans/182, part 9:
// `sharesText`. So no total in cents is handed on from here any more: one number could only be a sum across moneys.)
export type SharesShown = {
  /** What the ready amount is made of, for its caption: calls by their count, then the two groups by name alone. */
  from: string[];
  /** A line for each call's share and each expired month, then one line for all other earnings together. */
  lines: AppEarningsLine[];
};

/**
 * Sorts a host's unsent shares into what the app says. `money` writes an amount out ("$12.38").
 * `disputes` says, for a disputed share that is shown as a line, whether its dispute is lost, and
 * hands over the way to the dispute's screen where there is one. `when` writes a moment out for
 * her account's time zone ("Tuesday, December 1 at 2:15 AM EST"): no time on the earnings screen is
 * left for the phone to write in its own zone. `said`: the sentences in the asker's language
 * (plans/171, piece 3i); English for a check that hands none.
 */
export function sharesShown(earnings: readonly Earning[], disputes: ReadonlyMap<string, DisputeOfShare>, money: (cents: number) => string, when: WhenWriter, said: EarningsSaid = EARNINGS_IN_ENGLISH): SharesShown {
  const { names, reasons, written } = said.line;
  /** One line whole: the name of what the money is for, its amount, and the reason. */
  const line = (what: AppPart[], one: Earning): AppPart[] => withSlots(said.line.frame(shareText(one.shareCents, one.payment.currency, one.own)), { what, why: reasonOf(one, disputes, when, said) });
  const shown: SharesShown = { from: [], lines: [] };
  // Calls, not payments: a call that was made longer has two payments and is one call.
  const readyCalls = new Set<string>();
  let readyExpired = false;
  let readyMonth = false;
  let readyOther = false;
  // Everything else that waits, for one line: added up in each money by itself (plans/182, rule 4).
  const waitingOther: Earning[] = [];
  for (const one of earnings) {
    const kind = kindOfShare(one.payment.kind);
    // The way to the dispute that holds this share back: only on a line of its own, never for "other earnings".
    const dispute = one.heldBack === "dispute" ? (disputes.get(one.payment.id)?.link ?? null) : null;
    if (one.heldBack === null) {
      if (kind === "call" && one.call) readyCalls.add(one.call.id);
      else if (kind === "expired") readyExpired = true;
      else if (kind === "month") readyMonth = true;
      else readyOther = true;
      continue;
    }
    if (kind === "call" && one.call) {
      shown.lines.push({ words: line(timed(one.addedTime ? names.callAdded : names.call, one.call.startsAt, when, written), one), callId: one.call.id, dispute });
    } else if (kind === "expired" || kind === "month") {
      const ends = one.month?.endsAt ?? null;
      // (Each reading is its own whole sentence: with the moment the month ends, and without.)
      const what = ends ? timed(kind === "month" ? names.monthTo : names.expiredTo, ends, when, written) : [kind === "month" ? names.month : names.expired];
      shown.lines.push({ words: line(what, one), callId: null, dispute });
    } else {
      // Only the amount is read: not what it was for, not its day, not its own reason.
      waitingOther.push(one);
    }
  }
  if (readyCalls.size > 0) shown.from.push(said.from.calls(readyCalls.size));
  if (readyExpired) shown.from.push(said.from.expired);
  if (readyMonth) shown.from.push(said.from.months);
  if (readyOther) shown.from.push(said.from.other);
  // One line, always these words, last in the list: no day, since a day would be one payment's day.
  // (Each amount in the money of its payments, with nothing in brackets: this line never said an amount twice.)
  if (waitingOther.length > 0) shown.lines.push({ words: [said.line.plain(names.other, sharesText(waitingOther.map((one) => ({ ...one, own: null }))), reasons.notYet)], callId: null, dispute: null });
  return shown;
}

/**
 * What is ready to collect, line by line, for the screen the home screen's box leads to (plans/186-collect-on-home.md):
 * each call's share and each member's month by name, with the amount and the way to the call. Everything else is
 * one line at the end, "Other earnings", with its amount alone: the apps' rule above. No person is named.
 */
export function readyShown(earnings: readonly Earning[], when: WhenWriter, said: EarningsSaid = EARNINGS_IN_ENGLISH): AppReadyLine[] {
  const { names, written } = said.line;
  const lines: AppReadyLine[] = [];
  const other: Earning[] = [];
  for (const one of earnings) {
    if (one.heldBack !== null) continue;
    const kind = kindOfShare(one.payment.kind);
    const share = shareText(one.shareCents, one.payment.currency, one.own);
    if (kind === "call" && one.call) lines.push({ what: timed(one.addedTime ? names.callAdded : names.call, one.call.startsAt, when, written), share, callId: one.call.id });
    else if (kind === "expired" || kind === "month") {
      const ends = one.month?.endsAt ?? null;
      lines.push({ what: ends ? timed(kind === "month" ? names.monthTo : names.expiredTo, ends, when, written) : [kind === "month" ? names.month : names.expired], share, callId: null });
    } else other.push(one);
  }
  // (Each amount in the money of its payments, with nothing in brackets, as on the line of what is not ready.)
  if (other.length > 0) lines.push({ what: [names.other], share: sharesText(other.map((one) => ({ ...one, own: null }))), callId: null });
  return lines;
}

/** The refusals of a collection that are said to the app as they are: by their sentences, never by their English text (plans/171, part 3, rule 2). */
const SAID_AS_IT_IS: readonly string[] = Object.values(COLLECT_REFUSALS);

/**
 * What the app is told when a collection was refused before anything was accepted. The
 * refusals a host can wait out or do something about are said as they are, in the asker's language. Every other
 * one (the waiting message about a bank dispute, which can be about anyone's payment, and whatever an
 * inner step said in its own words) becomes one plain sentence that names no reason.
 */
export function refusalForApp(error: Refusal, language: Language = ENGLISH): string {
  return isRefusalOf(error, SAID_AS_IT_IS) ? refusalSaid(error, language) : words(language, "earnings-refusals").notNow;
}
