/**
 * The sentences of a member's booking, each written whole
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): the summary a member reads before booking
 * a call from their membership's time, what the press answers with, and what the booking refuses with. Three areas:
 *
 * - "member-book" (`MEMBER_BOOK_PAGE`): the page's name, its labels and buttons, what a press answers with, and
 *   why a booking that waited for its month's payment ended;
 * - "member-book-terms" (`MEMBER_BOOK_TERMS`): what the member agrees to by pressing "Book", see there;
 * - "member-book-refusals" (`MEMBER_BOOK_REFUSALS`): what the booking itself refuses with.
 *
 * Sentences only, and nothing is imported: the functions that pick a sentence and fill its blanks are in
 * ./book-words.ts (`memberBookSaid`). A sentence that names an exact moment has a mark where the moment stands
 * ("<when></when>"): the reader's own device writes it. Words to stress stand between "<b>" and "</b>".
 *
 * Not here, because they stand in other areas already and are read from there (a sentence stands once): "← Other
 * times", "When", "(30 minutes)", "This time is no longer open", "Choose another time", the page that asks for an
 * ID first and "You are a host too: …" (the area "booking"); and, among the refusals, the ones every booking
 * shares (the area "booking-refusals": a form out of date, a time no longer open, too soon, already taken, a host
 * who cannot be booked, the ID check, requests switched off, money owed, a call with oneself).
 *
 * Membership sentences never go into the phone apps' own bundle: the apps are sent them by the server, in the
 * asker's language (src/lib/app-door/membership.ts).
 */

export const MEMBER_BOOK_PAGE = {
  /** The page's heading. */
  title: "Book a call with {host}",
  /** After the time, for a time the host's general hours do not offer: "… (30 minutes) · a time for members only". */
  membersOnly: "a time for members only",
  paidLabel: "Paid from my membership",
  pointsTitle: "What happens when I press \"Book\"",
  button: "Book",

  // ---- What a press answers with.
  booked: "Your call is booked.",
  wrong: "Something went wrong. Nothing was booked. Please try again.",
  /** The button of a booking that waits for its month's payment: the same press again. */
  finish: "Finish booking",
  notMade: "This booking could not be made.",
  finishWrong: "Something went wrong. Please try again in a moment.",
  /** A second press with the key of a booking that was made and then cancelled. */
  cancelledSince: "This call was booked, and has since been cancelled.",
  notMadeChoose: "This booking could not be made. Please choose a time again.",
  /** Stripe refused the month's payment, or its answer has not arrived: nothing is booked yet. */
  notTakenYet: "We could not take this month's payment yet. Please try again in a moment.",
  /** The month is paid and the call could not be written: "Finish booking" tries the same booking again. */
  paidNotBooked: "Your month's payment went through, but the call is not booked yet. Press \"Finish booking\" to try again.",

  /**
   * Why a booking that waited for its month's payment ended, where no refusal says it. Each is written on the
   * booking in English as it ends (./book.ts) and looked up from there when it is shown (`bookReasonSaid`).
   */
  ended: {
    membershipGone: "Your membership could no longer be booked from.",
    notInTimePaid: "This booking was not finished in time. Your month's payment went through; please choose a time again.",
    paymentNotInTime: "This month's payment was not finished in time.",
    /** The month's money was taken, and the time was lost in that very moment. */
    paidButTimeGone: "Your month's payment went through, but that time is no longer open. Please choose another.",
    /**
     * The same when the time became too close while the month's money was taken (plans/101, rule 9). One sentence
     * for each way the host's notice is counted, as the area "booking-refusals" has them.
     */
    paidTooSoonMinutes: "Your month's payment went through. This time starts too soon. {host} takes requests until {minutes, plural, one {# minute} other {# minutes}} before a time. Please choose a later one.",
    paidTooSoonHours: "Your month's payment went through. This time starts too soon. {host} takes requests until {hours, plural, one {# hour} other {# hours}} before a time. Please choose a later one.",
    paidTooSoonHoursMinutes: "Your month's payment went through. This time starts too soon. {host} takes requests until {hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}} before a time. Please choose a later one.",
    paidTooSoonDays: "Your month's payment went through. This time starts too soon. {host} takes requests until {days, plural, one {# day} other {# days}} before a time. Please choose a later one.",
  },
} as const;
export type MemberBookPage = typeof MEMBER_BOOK_PAGE;

/**
 * What a member agrees to by pressing "Book": what the call uses of their month, that a first booking takes the
 * month's held money, what waiting, leaving and "End call now" cost in member time, the rule for cancelling, and
 * until when the call must end. The booking records the version of these words that its page showed
 * (`CARD_CONSENT_VERSION`, src/lib/booking/rules.ts), so an area of its own, whose name ends in "-terms": a round
 * of translating can leave it out until a lawyer has read it. Only the server says it.
 */
export const MEMBER_BOOK_TERMS = {
  /** Under "Paid from my membership": "Uses 30 minutes of your membership ($15.00 of the $60.00 you have left)". */
  paid: "Uses {minutes, plural, one {# minute} other {# minutes}} of your membership ({amount} of the {left} you have left)",

  // ---- The points under "What happens when I press "Book"", in the order they are shown.
  bookedAtOnce: "<b>The call is booked at once.</b> {host} does not need to accept it.",
  /** Only for the first booking of a month whose money is still only held. `{amount}`: the month's whole amount. */
  firstBooking: "This is your first booking of this month, so the {amount} that is held on your card is <b>taken now</b>, before the call is booked. After that, \"Cancel now\" is no longer possible for this month.",
  // ("these" stands inside the counted choice: one minute is "this 1 minute", more are "these 30 minutes".)
  used: "After the call, your membership time is used for the time {host} was in the call during the booked time, never more than {minutes, plural, one {this # minute} other {these # minutes}}. <b>That includes time they spend waiting if you are late or do not join.</b> If they are late, leave early or do not show up, that time comes back to you.",
  /** The same rule as `MEMBER_END_NOW_RULE` (src/lib/booking/rules.ts), which the call's page says; a test holds the two together. */
  endNow: 'If you end the call yourself with "End call now", all the time you booked is used: the time the host was in the call, and the rest of your booking. If you end it before its booked start, that is charged as cancelling it at that moment would be.',
  // The host's rule for cancelling: one sentence for each rule a host can choose.
  cancelAnyTime: "You can cancel for free any time before the call starts. The time then goes back to your membership.",
  cancel1Hour: "You can cancel for free until 1 hour before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
  cancel12Hours: "You can cancel for free until 12 hours before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
  cancel24Hours: "You can cancel for free until 24 hours before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
  /** Said in place of her rule when her time for free cancelling has already passed for this start (plans/101, rule 4). */
  cancelPassed: "This call starts sooner than {host}'s time for free cancelling. Cancelling it uses all the time you booked.",
  monthEnds: "The call must end before your month ends, on <when></when>.",

  /** On the page of a booking that waits for its month's payment, over "Finish booking". */
  paying: "This is your first booking of the month, so the month's amount is taken from your card first. Nothing is kept for you until that is done. If this page still says so after a moment, press the button.",
} as const;
export type MemberBookTerms = typeof MEMBER_BOOK_TERMS;

/**
 * What a member's booking refuses with (./book.ts), and what a request with member time and the rest by card is
 * refused with where it is made (./part-call.ts, src/lib/booking/bookings.ts). Each is thrown as a `BookingError`
 * that knows its sentence; the page or the phone apps' door that catches it says it in the reader's language
 * (`refusalSaid`, src/words/said.ts). Only the server says it.
 */
export const MEMBER_BOOK_REFUSALS = {
  accountNotNow: "Your account cannot make bookings at the moment.",
  noMembership: "You have no membership time with this host to book from right now.",
  /** The price or the cancelling rule the page showed is no longer the one in force. */
  termsChanged: "The price or the cancelling rule changed while you were looking. Please check the details again.",
  pastMonth: "A call booked with your membership must end before your paid month ends.",
  tooShort: "This call is too short to be booked.",
  notEnoughTime: "You do not have enough membership time left for this call. You can still ask for it the ordinary way.",
  cancelledToday: "You have cancelled several bookings today. Please try again tomorrow.",
  /** The booking came with another version of the words about the call's charge than the one in force. */
  wordsChanged: "The words about this booking have changed since you opened this page. Please read them again.",
  notInTime: "This booking was not finished in time. Please choose a time again.",
  wrongMonth: "The month this booking was made from can no longer be booked from. Please choose a time again.",
  monthMovedOn: "Your membership has moved on to another month since you opened this page. Please check the details again.",

  // ---- A request with member time and the rest by card (plans/169).
  /** The page showed parts that are no longer the parts. Nothing was made. */
  partChanged: "Your member time changed while you were looking. Please check the details again.",
  partOneAtATime: "You already have a request that uses your member time. Wait for its answer first.",
  /** A call with member time must end before the paid month ends. */
  partPastMonth: "That time is after your paid month ends. Please choose an earlier one.",
} as const;
export type MemberBookRefusals = typeof MEMBER_BOOK_REFUSALS;
