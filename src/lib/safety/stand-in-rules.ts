/**
 * The rule that decides the money of a call reported with "Someone else took my call"
 * (plans/179-someone-else-took-my-call-without-staff.md, part 1). Plain data in, plain data out:
 * no database, no clock.
 *
 * The founder's rule (25 December 2026): the app decides, not staff. In the call together for 3
 * minutes or less, and the customer is not charged; longer, and the call is charged as usual.
 */
import { STAND_IN_GIVE_UP_DAYS } from "./stand-in-numbers";
import { STAND_IN_MINUTES, STAND_IN_REPORT_HOURS, type StandInMoney } from "./stand-in-words";

/**
 * What the money step does now.
 *   wait          the call's record is not final yet: nothing is decided, the money goes on waiting
 *   never_met     the finished record shows the two were never in the room at the same moment: the report was let
 *                 in on a guess (a connection with no end yet counts as lasting until now). Charged as usual, and
 *                 the report closes by itself
 *   give_back     together for 3 minutes or less: every hold is let go, what was taken is given back
 *   as_usual      together for longer: the report's mark comes off, and the call is charged as every call. Also a
 *                 call that was cancelled (he reported from its room before the booked start, and the block that
 *                 follows a report cancelled it): what a cancelled call costs is the cancelling's own rule
 *   cut_off       the record never became final, or does not add up, and the time for deciding is over: what
 *                 waits is let go, what was taken stays taken (nothing is given back without a record that shows
 *                 3 minutes or less)
 */
export type StandInStep = "wait" | "never_met" | "give_back" | "as_usual" | "cut_off";

export function standInStep(record: { cancelled: boolean; final: boolean; addsUp: boolean; /** In the room together, from its opening to its closing (not only in the booked time). */ togetherSeconds: number; pastCutOff: boolean }): StandInStep {
  if (record.cancelled) return "as_usual";
  if (!record.final || !record.addsUp) return record.pastCutOff ? "cut_off" : "wait";
  if (record.togetherSeconds <= 0) return "never_met";
  return record.togetherSeconds <= STAND_IN_MINUTES * 60 ? "give_back" : "as_usual";
}

/**
 * What is written on the report once the step is done, by what stands on the call's payments then; "later" while
 * something of the call is still in between, and the helper's next round looks again.
 *   moving      a money step of the call has no answer from Stripe yet (a charge on its way, a refund in progress)
 *   marked      a payment of the call still waits with this report's mark
 *   taken       money of the call is taken and not given back (not counting a payment the bank decides)
 *   toCharge    a payment of the call is still to be charged by the helper, as for every call
 *   withBank    the customer's bank has disputed a payment of the call (or the month of a member's call), so that
 *               one was left as it is. "With his bank" is written only when nothing else of the call is open.
 */
export function standInOutcome(step: Exclude<StandInStep, "wait">, stands: { moving: boolean; marked: boolean; taken: boolean; toCharge: boolean; withBank: boolean }): StandInMoney | "later" {
  if (stands.moving || stands.marked) return "later";
  if (step === "give_back") return stands.taken || stands.toCharge ? "later" : stands.withBank ? "with_bank" : "not_charged";
  if (stands.taken || stands.toCharge) return "charged";
  // Nothing is charged. At the cut-off that is what the rule gives; otherwise the call would have been charged as
  // usual, and nothing of it was left.
  return step === "cut_off" ? "not_charged" : "nothing_left";
}

/** Whether a report of this kind is still taken for a call: for a day after its booked end, with any time that was added (decision 3). */
export const standInInTime = (callEndsAt: Date, now: Date): boolean => now.getTime() <= callEndsAt.getTime() + STAND_IN_REPORT_HOURS * 3_600_000;

/**
 * Whether the app stops trying to finish the money of a reported call by itself: a week after the call's booked
 * end. What is still open then (a refund Stripe will not make, a step that never got its answer) is staff's to
 * finish by hand, and they are emailed once.
 */
export const standInGivesUp = (callEndsAt: Date, now: Date): boolean => now.getTime() >= callEndsAt.getTime() + STAND_IN_GIVE_UP_DAYS * 86_400_000;

/**
 * The window after a first report (plans/179, part 3, decision 12): a report from a DIFFERENT customer is the
 * second one when it comes within the host's next 10 calls or within 90 days, whichever ends first. The idea is
 * the founder's; the two numbers are the builder's, from Astra's reading.
 */
export const STAND_IN_WINDOW = { calls: 10, days: 90 } as const;

/** One report that counts: who made it, when, and when the call it is about was to start. */
export type CountedReport = { reporterId: string; createdAt: Date; callStartsAt: Date };

/**
 * Whether two reports stand in one window: made within 90 days of each other, and with at most 10 of the host's
 * calls after the earlier of the two reported calls, up to and with the later one (that one is one of "her next
 * 10 calls"). `calls`: the starts of the host's calls the two people were really in. Which of the two calls was
 * reported first changes nothing.
 */
function inWindow(first: CountedReport, later: CountedReport, calls: Date[]): boolean {
  if (later.createdAt.getTime() > first.createdAt.getTime() + STAND_IN_WINDOW.days * 86_400_000) return false;
  const [from, to] = [Math.min(first.callStartsAt.getTime(), later.callStartsAt.getTime()), Math.max(first.callStartsAt.getTime(), later.callStartsAt.getTime())];
  return calls.filter((start) => start.getTime() > from && start.getTime() <= to).length <= STAND_IN_WINDOW.calls;
}

/**
 * How many different customers count toward a hold right now: 0, 1, or 2 (which puts the host on hold). Two, when
 * any two reports from DIFFERENT customers stand in one window. So a customer's own earlier report never hides a
 * later one of his that is close to another customer's, and a report after the window starts a new count.
 */
export function standInCount(reports: CountedReport[], calls: Date[]): 0 | 1 | 2 {
  const inOrder = [...reports].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  for (let i = 0; i < inOrder.length; i++) {
    for (let j = i + 1; j < inOrder.length; j++) {
      if (inOrder[i].reporterId !== inOrder[j].reporterId && inWindow(inOrder[i], inOrder[j], calls)) return 2;
    }
  }
  return inOrder.length > 0 ? 1 : 0;
}
