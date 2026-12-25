/**
 * What a member reads about cancelling a new membership within 14 days, as sentences of two areas
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b; rules 1 and 3 of that part). The rules
 * themselves are ./fourteen-days.ts.
 *
 * Every sentence here tells a person about a right they have by law (the Payment Terms, section 12.3): when it is
 * open, why it is not, what happens to a request. So both areas hold only such sentences, apart from every other
 * membership sentence, and **a round of translating leaves BOTH out until a lawyer has read them**.
 *
 * Two areas, because of how each is said:
 *  - "fourteen-days-refusals": what the member's own button is refused with. These are thrown, and a thrown
 *    sentence is looked for only in areas whose names end in "-refusals" (`refusalSaid`, src/words/said.ts).
 *  - "fourteen-days-terms": what the member's own page says while a request on record waits for a rule.
 *
 * What the founder reads for the same cases (`WHY_FOR_FOUNDER`, the form's day, a request settled by hand) and what
 * only the helper is told stay English in ./fourteen-days.ts. What the member's email says (`fourteenDayNote`) is
 * in the area "membership-email-terms" (./email-sentences.ts; part 5 of the plan, piece 5d).
 *
 * `app`: the app's name.
 *
 * Sentences only. Imports nothing.
 */
export const FOURTEEN_DAYS_REFUSALS = {
  // ---- Why this way of cancelling is not open for a membership (`NotOpen`, ./fourteen-days.ts).
  ended: "This membership has already ended.",
  paused: "This membership is paused: nothing is being charged for it.",
  /** Still at the card step: the bank never authorised its first month. */
  notJoined: "This membership has not started yet: nothing was held on your card or charged.",
  resumed: "Cancelling within 14 days is for the first 14 days of a new membership, and this one was resumed. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.",
  /** A later month than the first, or a first month that is over. */
  firstDaysOnly: "Cancelling within 14 days is for the first 14 days of a new membership. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.",
  /** Stripe took a part of the amount, or holds more than one payment: the founder settles that first. */
  problem: "There is a problem with this month's payment, and we are looking into it. To cancel within the 14 days, please write to us: we will do it for you.",
  bank: "Your bank is looking at this month's payment. Until that is settled, nothing of this month can be changed here.",
  /** This person has had a membership with this host before. */
  earlier: "Cancelling within 14 days is for your first membership with this host. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.",
  daysOver: "The 14 days after joining are over. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for.",
  /** The form was drawn for a month that is no longer the membership's current one. */
  movedOn: "This membership has moved on since this page was opened. Nothing was changed. Please look at it again.",

  // ---- The request passed every rule and is on record, but could not be finished just now. Never "nothing was changed".
  /** A call still to come could not be cancelled just now: the membership is not ended yet. */
  callsNotCancelled: "One of the calls booked from this membership could not be cancelled just now, so the membership was not cancelled yet. The request is on record with the moment it was first made, so the 14 days cannot run out on it. {app} keeps trying to finish it by itself; you can also press again in a minute.",
  /** The month's money is being taken at this very moment: its outcome is not known yet. */
  beingTaken: "This month's payment is being taken at this moment, so the membership was not cancelled yet. The request is on record with the moment it was first made, so the 14 days cannot run out on it. {app} keeps trying to finish it by itself; you can also press again in a minute.",

  // ---- A rule stopped it after the request was on record and the cancelling had begun: the rule's own sentence
  // from above, and what that means now. Whole sentences, one for each rule that can come up in that moment.
  endedMeanwhile: "This membership has already ended. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.",
  pausedMeanwhile: "This membership is paused: nothing is being charged for it. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.",
  firstDaysOnlyMeanwhile: "Cancelling within 14 days is for the first 14 days of a new membership. The normal way of cancelling is still there: your membership then runs to the end of the month you paid for. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.",
  problemMeanwhile: "There is a problem with this month's payment, and we are looking into it. To cancel within the 14 days, please write to us: we will do it for you. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.",
  bankMeanwhile: "Your bank is looking at this month's payment. Until that is settled, nothing of this month can be changed here. This came up while the cancelling was under way: calls booked from this membership that were still to come may already have been cancelled. The request stays on record.",
} as const;
export type FourteenDaysRefusals = typeof FOURTEEN_DAYS_REFUSALS;

/**
 * What the member's own page says when a request is on record and a rule stops it for now. No button is shown with
 * it. By the rule that stops it (`OwnFourteenDays.blockedWhy`, ./fourteen-days.ts).
 */
export const FOURTEEN_DAYS_TERMS = {
  problem: "It cannot be finished while there is a problem with this month's payment, which we are looking into. You do not need to do anything: your request stays on record, and we will write to you.",
  bank: "It cannot be finished while your bank is looking at this month's payment. Your request stays on record.",
} as const;
export type FourteenDaysTerms = typeof FOURTEEN_DAYS_TERMS;
