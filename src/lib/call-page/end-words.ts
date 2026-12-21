/**
 * The sentences of "End call now" (plans/51-end-call-now.md): the question before the press, the
 * screen after it with its three choices, and what the call's page says about the money. One set
 * for the website and for the phone app, which is sent them. Plain words, nothing of the server
 * in them.
 *
 * Every sentence about money is true in every case it is shown in: where the amount still depends
 * on something that is not known yet (was the host in the call at that moment?), the sentence
 * says so instead of promising one outcome.
 *
 * A report never changes what a call is charged (plans/57-a-report-is-not-about-money.md), and no
 * sentence here promises that it does, with the one exception plan 62 made: a report that someone
 * else took the call (`reportNoMoneyBut`). The sentences for a call that an earlier report did lower
 * (`lowered`, `not_lowered`) stay: such a call keeps its amount, and its page still says why.
 */
import { cancellationOutcome } from "@/lib/payments/rules";
import { APP_NAME } from "@/lib/home/app-name";

type Role = "host" | "customer";

/** What a press costs the person who presses, for the question before it. */
export type EndCost = "free" | "together" | "host_minutes" | "whole_booking" | "before_start" | "customer_minutes";

/**
 * Which it is, from the call and the person's role. A customer is asked with "your whole booked
 * time is still charged" only when his booking was made under words that say so (`wholeBookingSaid`,
 * booking/rules.ts): the press is then written and charged that way, and otherwise by the host's
 * time. `beforeStart`: the booked start has not come yet; such a press is charged as a
 * cancellation at that moment would be.
 */
export function endCostFor(input: { role: Role; billing: string; pricePer15Cents: number; wholeBookingSaid: boolean; beforeStart?: boolean }): EndCost {
  if (input.pricePer15Cents <= 0) return "free";
  if (input.billing === "together") return "together";
  if (input.role === "host") return "host_minutes";
  if (!input.wholeBookingSaid) return "customer_minutes";
  return input.beforeStart ? "before_start" : "whole_booking";
}

/**
 * How a call ended with the button is charged, as far as the call's own row says it:
 *   together        an "available now" call: the time both were in the call
 *   minutes         the host pressed (or a customer who was never told the rule): the host's time up to the press
 *   whole           the customer pressed during the call: his whole booked time (if the host was in the call then)
 *   free_early      the customer pressed before the booked start while cancelling was still free: nothing
 *   whole_early     the customer pressed before the booked start, after that time: the whole booking
 * Only for a call that carries the mark of a report made before 28 November 2026 (nothing writes that mark any more):
 *   lowered         the customer pressed and then reported the host: the time the call lasted
 *   not_lowered     the customer pressed and reported, and the guard of that time did not lower it (`_early`: pressed
 *                   before the booked start, after the time in which cancelling was free)
 */
export type EndMoney = "free" | "together" | "minutes" | "whole" | "free_early" | "whole_early" | "lowered" | "not_lowered" | "not_lowered_early";

export function endMoneyFor(call: { billing: string; pricePer15Cents: number; endedNowBy: string | null; endReportEffect: string | null; startsAt: Date; safetyEndedAt: Date | null; freeCancelMinutes: number; endedNowFree?: boolean | null }): EndMoney {
  if (call.pricePer15Cents <= 0) return "free";
  if (call.billing === "together") return "together";
  const early = call.safetyEndedAt !== null && call.safetyEndedAt < call.startsAt;
  // A customer who pressed before the start while cancelling was free pays nothing, told or not.
  if (early && call.endedNowBy !== "host" && call.endedNowBy !== null && (call.endedNowFree || cancellationOutcome({ by: "customer", now: call.safetyEndedAt!, startsAt: call.startsAt, freeCancelMinutes: call.freeCancelMinutes, held: true }) !== "late_charge")) return "free_early";
  if (call.endedNowBy !== "customer") return "minutes";
  if (call.endReportEffect === "minutes" || call.endReportEffect === "minutes_uncounted") return "lowered";
  if (call.endReportEffect === "whole") return early ? "not_lowered_early" : "not_lowered";
  return early ? "whole_early" : "whole";
}

/**
 * Whether this person is told that a report does not change the charge (plans/57, decision 2): the customer of a
 * call that was ended with "End call now", whoever pressed, and for which something is or may be charged. (A call
 * ended with the earlier button has its charge decided by a person, so nothing is said about it.)
 */
export function reportIsNotMoneyFor(role: Role, call: Parameters<typeof endMoneyFor>[0]): boolean {
  if (role !== "customer" || call.safetyEndedAt === null || call.endedNowBy === null) return false;
  const money = endMoneyFor(call);
  return money !== "free" && money !== "free_early";
}

/** What the button does. Said as what will happen: that both are out is only known once the video service has confirmed it. */
const SURE = "End this call for both of you? Nobody will be able to come back in.";
/** Why an earlier report did not lower a charge (only on a call that carries that mark): said as what happened, accusing nobody. */
const SEVERAL = "reports made after ending a call have already changed your charge from the whole booking to the minutes several times lately";
/** A report is about safety, not about money (plans/57-a-report-is-not-about-money.md). */
const NO_MONEY = "A report does not change what this call is charged.";
/** The one exception, made on purpose (plans/62-stand-in-hosts.md, part 1, decision 10). */
const NO_MONEY_BUT = `A report does not change what this call is charged, with one exception: if you report that someone else took your call, you are not charged while ${APP_NAME} looks into it.`;

export const END_WORDS = {
  button: "End call now",
  /** The question before the press: what it does, and what it costs the person who presses. */
  sure: (cost: EndCost): string =>
    cost === "whole_booking"
      ? `${SURE} Your whole booked time is still charged, except time the host was not in the call.`
      : cost === "before_start"
        ? `${SURE} The call has not started yet. Ended before its start, it is charged as cancelling it would be; once it has started, your whole booked time is charged.`
        : cost === "host_minutes"
          ? `${SURE} You are paid for your time up to now.`
          : cost === "together"
            ? `${SURE} The time you were both in the call is charged.`
            : cost === "customer_minutes"
              ? `${SURE} You pay for the time the host was in the call up to now.`
              : SURE,
  yes: "Yes, end the call",
  no: "No",

  /** The screen after the press. */
  title: "The call has ended",
  /**
   * Who ended it. "for both of you" is said as done only once the room is written down as closed: an entry pass handed
   * out just before the press stays good until the video service has confirmed the closing. ("Nobody can come back
   * in." stood after it until 16 December 2026; the founder: the first sentence is enough.)
   */
  byYou: (closed: boolean) => (closed ? "You ended this call for both of you." : "You ended this call. It is being closed for both of you."),
  byOther: (name: string, closed: boolean) => (closed ? `${name} ended this call for both of you.` : `${name} ended this call. It is being closed for both of you.`),
  /** The room had closed already when the button was pressed: nothing was ended, the call was simply over. */
  alreadyOver: "This call was already over.",
  what: "Is there anything else you want to do?",
  reportWhat: (name: string) => `Tell us what happened. Only our team reads it. Reporting also blocks ${name}.`,
  /** Under "Report [name]", for the customer of a call that is charged (`reportIsNotMoneyFor`): nothing promises a lower bill. */
  reportNoMoney: NO_MONEY,
  /** The same place and the report form, for the customer of a call with a price who may report that someone else took it. */
  reportNoMoneyBut: NO_MONEY_BUT,
  /**
   * What blocking ends between the two, said before it is done. One function for the website's sentence and for the
   * phone app's, so that the two cannot drift apart (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 2).
   * `forApp`: the app's sentence. It never names a contribution (projects are not in the apps), and names a
   * membership only while memberships are on for the apps.
   * `other`: who is being blocked. A host does not ask a customer for calls, so a customer who blocks a host is told
   * it the other way round. And his calls with her are cancelled as his own cancellations, not for free
   * (plans/143-a-block-follows-the-cancelling-rule.md): the sentence says so before he blocks.
   */
  blockWhat: (name: string, forApp?: { memberships: boolean }, other: "host" | "customer" = "customer") => {
    const ends = !forApp ? "membership or monthly contribution between you ends" : forApp.memberships ? "membership between you ends" : null;
    const told = `${name} is told that those have ended, never that you blocked them.`;
    if (other === "host") {
      const calls = `Your calls with ${name} that are still to come are cancelled as if you had cancelled them yourself: one you can no longer cancel for free is charged in full.`;
      return `You will have no more calls with ${name}, and ${name} can no longer write to you. ${calls} ${ends ? `Any ${ends}. ` : ""}${told}`;
    }
    return `${name} can no longer ask you for calls or write to you. Your other calls with ${name} that are still to come are cancelled at no charge${ends ? `, and any ${ends}` : ""}. ${told}`;
  },
  /** The block stands. Nothing more is claimed: whether every call still to come was cancelled is said when the block is made. */
  blocked: (name: string) => `You have blocked ${name}.`,
  blockAgain: (name: string) => `Block ${name} again`,
  /** Under that button: what blocking again does, with nothing claimed about what the first block managed. */
  // (For a customer the try can cost what the first block would have: a call of his past its free time, plans/143.)
  blockAgainWhat: (name: string, other: "host" | "customer" = "customer") =>
    `Blocking again tries once more to cancel any calls with ${name} that are still to come.${other === "host" ? " One you can no longer cancel for free is charged in full." : ""} ${name} is not told.`,
  /** On the phone app's page of a call that is over: the way to the same choices later. */
  reportOrBlock: (name: string) => `Report or block ${name}`,
  neither: "Neither",
  neitherWhat: (name: string) => `Nothing else happens. You can still report or block ${name} later from this call's page.`,
  toResults: "See the call's page",
  /** On the call screen, when the call was ended with the button and this screen does not go on by itself (the person was not in the call): the way to the three choices. */
  toChoices: "See what you can do now",
  /** Under the three choices, while the call can (still) be rated by this person. `open`: the stars can be given now. */
  rate: (name: string, open: boolean) =>
    open
      ? `You can also rate ${name} on the call's page. ${name} never sees what you gave.`
      : `You can also rate ${name} on the call's page, if the two of you were in the call together for at least 2 minutes of its booked time. That is known for certain a few minutes after its booked end. ${name} never sees what you gave.`,

  /**
   * What the call's page says about the money. A host is never told that she was reported: for her a lowered charge
   * reads like any charge by the minutes, and a report that was not lowered like no report at all.
   */
  money: (viewer: Role | "admin", money: EndMoney, names: { host: string; customer: string }): string | null => {
    if (money === "free") return null;
    if (money === "together") return "Only the time both were in the call up to that moment is charged.";
    if (viewer === "customer") {
      if (money === "minutes") return `You pay only for the time ${names.host} was in the call up to that moment.`;
      if (money === "free_early") return "You ended it before its booked start, while cancelling was still free: nothing is charged.";
      if (money === "whole_early") return "You ended it before its booked start, after the time in which cancelling was free: the whole booking is charged, as for a late cancellation.";
      if (money === "lowered") return `You reported ${names.host} after ending it, so what had not been charged yet is charged only for the time the call lasted, not the whole booking.`;
      if (money === "not_lowered" || money === "not_lowered_early") return `Your report was saved. It does not change what this call is charged: ${SEVERAL}.`;
      return `Because you ended it, your whole booked time is charged: the time ${names.host} was in the call, and the rest of the booking. Time you waited for ${names.host} is not charged, and if ${names.host} was not in the call when you ended it, neither is the rest.`;
    }
    if (viewer === "host") {
      if (money === "free_early") return `${names.customer} ended it before its booked start, while cancelling was still free: nothing is charged.`;
      // (A report of his that was not lowered leaves her page exactly as it was.)
      if (money === "whole_early" || money === "not_lowered_early") return `${names.customer} ended it before its booked start, after the time in which cancelling was free: the whole booking is charged, as for a late cancellation.`;
      if (money === "whole" || money === "not_lowered") return `Because ${names.customer} ended it, the whole booked time is charged: your time in the call and, if you were in the call at that moment, the rest of the booking.`;
      // (Not "only": on a call with time added by card, a charge that was taken earlier stays as it is.)
      return money === "lowered" ? "It is charged for your time in the call up to that moment." : "Only your time in the call up to that moment is charged.";
    }
    if (money === "minutes") return "Only the host's time in the call up to that moment is charged.";
    if (money === "free_early") return "The customer ended it before its booked start, while cancelling was still free: nothing is charged.";
    if (money === "whole_early") return "The customer ended it before its booked start, after the time in which cancelling was free: the whole booking is charged.";
    if (money === "lowered") return "The customer reported the host afterwards, so what had not been charged yet is charged only for the host's time in the call up to that moment.";
    if (money === "not_lowered" || money === "not_lowered_early") return "The customer reported the host afterwards, and the guard did not lower the charge: it stays as for a call the customer ended.";
    return "Because the customer ended it, the whole booked time is charged: the host's time in the call and, if the host was in the call at that moment, the rest of the booking.";
  },
  /** Under the money line, while the money is still to be taken: nothing is taken yet, and where the amount will be. (The call's record is final a few minutes after its BOOKED end, also when it was ended early.) */
  moneyWhen: "The money is taken about a day after the call. The amount is on the call's page a few minutes after the booked end of the call.",
  /** The same place, once the call's money is settled. (In the phone app too: its screen after a call has the receipts, plans/45-phone-apps/10-after-a-call.md, decision 8.) */
  moneyDone: "What was charged is on the call's page.",

  /**
   * Added to the thank-you after a report by the customer of a call that is charged: the same sentence, and where a
   * refund is asked for, so that nothing is offered that is not there. `refund`: "now" while the server would take a
   * refund request for that call at this moment; "later" while the call's booked time is not over yet (a request is
   * only taken from then on); "no" otherwise. One sentence for the website and the phone app: both ask on the call's
   * results.
   */
  thanksNoMoney: (refund: "no" | "now" | "later") =>
    refund === "no" ? NO_MONEY : `${NO_MONEY} If something went wrong on this call, you can ask for a refund on its results page${refund === "later" ? ", once its booked time is over" : ""}.`,

  /** Why a charge that includes the rest of the booking is what it is, on the receipt. */
  whyWhole: (viewer: Role | "admin") => (viewer === "customer" ? "You ended the call: the time the host was in the call, and the rest of the booked time" : "The customer ended the call: the time the host was in the call, and the rest of the booked time"),
} as const;
