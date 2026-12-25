/**
 * The sentences of "End call now" and of what follows it
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2n; plans/51-end-call-now.md): the button and
 * the two answers to its question, the screen after the press, and what the call's page says about the money of
 * a call that was ended with the button. The website and the phone apps say them alike, to each of the call's
 * two people in their own language.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/call-page/end-words.ts.
 *
 * Not here, on purpose: the question before the press, which says what the press costs (the area
 * "end-now-terms", src/lib/home/end-now-terms-words.ts); "Report" and "Block" and every sentence about them
 * (part 4 of the plan; still written in src/lib/call-page/end-words.ts, in English); what the founder's own view
 * of a call says (English); and what the server refuses a step with (the area "ended-refusals").
 *
 * Every sentence about money is true in every case it is shown in: where the amount still depends on something
 * that is not known yet (was the host in the call at that moment?), the sentence says so instead of promising
 * one outcome. A host is never told that she was reported.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export const ENDED_WORDS = {
  // The button on the call screen, and the two answers to its question.
  button: "End call now",
  yes: "Yes, end the call",
  no: "No",

  // The screen after the press.
  title: "The call has ended",
  /**
   * Who ended it. "for both of you" is said as done only once the room is written down as closed; until then
   * the second form.
   */
  byYou: "You ended this call for both of you.",
  byYouClosing: "You ended this call. It is being closed for both of you.",
  byOther: "{name} ended this call for both of you.",
  byOtherClosing: "{name} ended this call. It is being closed for both of you.",
  /** The room had closed already when the button was pressed: nothing was ended, the call was simply over. */
  alreadyOver: "This call was already over.",
  /** A call ended with the earlier button: its charge was never worked out by a rule. `app`: the app's name. */
  decidedByPerson: "The charge for this call is decided by a person at {app}.",
  what: "Is there anything else you want to do?",
  neither: "Neither",
  neitherWhat: "Nothing else happens. You can still report or block {name} later from this call's page.",
  toResults: "See the call's page",
  /** Under the three choices, while the call can be rated by this person: the stars can be given now, or once the call's record is known. */
  rate: "You can also rate {name} on the call's page. {name} never sees what you gave.",
  rateLater: "You can also rate {name} on the call's page, if the two of you were in the call together for at least 2 minutes of its booked time. That is known for certain a few minutes after its booked end. {name} never sees what you gave.",

  // What the call's page says about the money of a call that was ended with the button.
  /** A call that charges the time both were in it, to either of the two. */
  moneyTogether: "Only the time both were in the call up to that moment is charged.",
  /** To the call's customer. `host`: her name. */
  customer: {
    /** The host pressed, or a customer who was never told the rule. */
    minutes: "You pay only for the time {host} was in the call up to that moment.",
    freeEarly: "You ended it before its booked start, while cancelling was still free: nothing is charged.",
    wholeEarly: "You ended it before its booked start, after the time in which cancelling was free: the whole booking is charged, as for a late cancellation.",
    whole: "Because you ended it, your whole booked time is charged: the time {host} was in the call, and the rest of the booking. Time you waited for {host} is not charged, and if {host} was not in the call when you ended it, neither is the rest.",
    /** Only on a call that carries the mark of a report made before 28 November 2026: the report lowered the charge, or did not. */
    lowered: "You reported {host} after ending it, so what had not been charged yet is charged only for the time the call lasted, not the whole booking.",
    notLowered: "Your report was saved. It does not change what this call is charged: reports made after ending a call have already changed your charge from the whole booking to the minutes several times lately.",
  },
  /** To the call's host. `customer`: his name. For her a lowered charge reads like any charge by the minutes. */
  host: {
    minutes: "Only your time in the call up to that moment is charged.",
    freeEarly: "{customer} ended it before its booked start, while cancelling was still free: nothing is charged.",
    wholeEarly: "{customer} ended it before its booked start, after the time in which cancelling was free: the whole booking is charged, as for a late cancellation.",
    whole: "Because {customer} ended it, the whole booked time is charged: your time in the call and, if you were in the call at that moment, the rest of the booking.",
    /** (Not "only": on a call with time added by card, a charge that was taken earlier stays as it is.) */
    lowered: "It is charged for your time in the call up to that moment.",
  },
  /** Under the money line, while the money is still to be taken; and once it is settled. */
  moneyWhen: "The money is taken about a day after the call. The amount is on the call's page a few minutes after the booked end of the call.",
  moneyDone: "What was charged is on the call's page.",
  /** On the receipt: why a charge that includes the rest of the booking is what it is, to the customer and to the host. */
  whyWholeYou: "You ended the call: the time the host was in the call, and the rest of the booked time",
  whyWholeCustomer: "The customer ended the call: the time the host was in the call, and the rest of the booked time",

  /** The phone apps' screen after a call that was ended, when there is no such call. (Its heading, "Not found", is the area "call".) */
  notHere: "There is no ended call here, or it is not yours.",
} as const;

export type EndedWords = typeof ENDED_WORDS;
