/**
 * What the server refuses with when someone asks a host for a call, at a time or right now
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2h; rule 3). Each is thrown as a `BookingError`
 * that knows its sentence (./refused.ts, ./bookings.ts), or said by the step that read what was sent; the page or
 * the phone apps' door that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "booking-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * NOT here: what only a host can be refused with. Accepting and declining a request is the area
 * "host-request-refusals" (./host-request-refusals.ts; part 3, piece 3k); her hours stay English until their own
 * piece of part 3. Nor what a member's booking refuses with (part 4).
 *
 * Sentences only. Imports nothing.
 */
export const BOOKING_REFUSALS = {
  // Who asks, and whether anyone can ask right now.
  accountNotNow: "Your account cannot make requests at the moment.",
  requestsOff: "{app} is not taking new requests right now. Please try again later.",
  /** Said to a customer who owes for a call that was paid for afterwards, wherever he tries to ask for or book a call (src/lib/payments/owing.ts). */
  owes: "You still owe for a call you had. Until it is paid, you cannot ask for or book a new call. You can pay on that call's page, under Calls.",
  yourself: "You cannot book a call with yourself.",

  // The time that is asked for.
  /** Said of a time that cannot be asked for (any more), whatever the reason: gone, never offered, a block, a kept time that is not this person's. */
  noLongerOpen: "That time is no longer open. Please choose another.",
  /**
   * A time that can no longer be asked for only because it is too close (plans/101-booking-on-short-notice.md, rule
   * 9). One sentence for each way her notice is counted (minutes, hours, both, whole days), so that every language
   * counts it its own way. In English they read as `tooSoon` of the area "booking" does, which the page that stands
   * in the box's place says.
   */
  tooSoonMinutes: "This time starts too soon. {host} takes requests until {minutes, plural, one {# minute} other {# minutes}} before a time. Please choose a later one.",
  tooSoonHours: "This time starts too soon. {host} takes requests until {hours, plural, one {# hour} other {# hours}} before a time. Please choose a later one.",
  tooSoonHoursMinutes: "This time starts too soon. {host} takes requests until {hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}} before a time. Please choose a later one.",
  tooSoonDays: "This time starts too soon. {host} takes requests until {days, plural, one {# day} other {# days}} before a time. Please choose a later one.",
  /** The same for a time the host keeps for this person: her own notice does not count there, only the shortest anyone has. */
  tooSoonKept: "This time starts too soon. A time kept for you can be booked until {minutes, plural, one {# minute} other {# minutes}} before it starts.",
  /** Said to a customer who is already taken at the time they ask for, the time kept free after each call included. */
  takenThen: "You already have a request or a call at that time, or within {minutes, plural, one {# minute} other {# minutes}} of it.",
  /**
   * A request for a kept time becomes a call in the step that sends it (plans/56), so there the database's "already
   * taken" can mean either of the two people. The sentence is true for both.
   */
  keptTaken: "This time can no longer be booked: you or the host already have a request or a call at that time, or right after it.",
  /** A time the host kept or proposed that could not be made a call when it was sent: the customer is not told the host's own reason. */
  cannotBook: "This time can no longer be booked.",

  // The host.
  hostNotBookable: "This host cannot be booked right now.",
  hostFull: "This host is not taking more requests for now. Please try again later.",
  termsChanged: "This host's price or cancelling rule changed while you were looking. Please check the details again.",

  // The identity check that comes first.
  confirmIdFree: "Before your first free call, please confirm who you are on your account page.",
  confirmIdHost: "This host only takes calls from people who have confirmed their ID. Please confirm who you are on your account page.",

  // How many requests one person can have.
  waitingPerHost: "You already have {limit, plural, one {# request} other {# requests}} waiting with this host. Wait for an answer, or cancel one.",
  waitingTotal: "You already have {limit, plural, one {# request} other {# requests}} waiting. Wait for an answer, or cancel one.",
  sentToday: "You have sent a lot of requests today. Please try again tomorrow.",
  upcomingFree: "You can have up to {limit, plural, one {# free call} other {# free calls}} coming up at a time.",
  /** Requests that stand at their card step. */
  cardStepsOpen: "You have several requests waiting for their card. Finish one of them first, or wait until they have ended.",
  cardStepsToday: "You have started a lot of requests today. Please try again tomorrow.",

  // What was sent with the request.
  formOutOfDate: "This form is out of date. Please reload the page.",
  /** Said to a sending whose once-only key was already answered "no request was made": it makes nothing, however late it arrives. */
  keySpent: "This request can no longer be sent as it is. Please go back and start again.",
  /** Said to a sending from the app whose key is too old (or is not one the server made for the app). */
  keyTooOld: "This page has been open for a long time. Please check the details and send again.",
  noteTooLong: "The note can be up to {max, plural, one {# character} other {# characters}}.",

  // The card.
  tooShortToCharge: "This call is too short to be charged for.",
  tickTheBox: "Please tick the box about your card to continue.",
  cardWordsChanged: "The words about your card have changed since you opened this page. Please read them again.",
  /** The card the page showed is not (any more) a card this request can be made with (plans/121-saved-cards.md, point 11). */
  cardNotInAccount: "That card is no longer in your account. Choose another.",
  /** A call now asked for with a saved card whose bank said no to the check (plans/151, part 5): said in the box. */
  cardNotChecked: "This card could not be checked. Choose another card.",
  cardStepNotMade: "Stripe did not return a way to save your card. Please try again.",
  /** The server could not ask Stripe whether the card was saved. */
  cardCheckFailed: "Could not check your card. Please try again.",

  /**
   * A customer with a chargeback cannot make a new agreement to pay (plans/47-bank-disputes.md, decision 9;
   * src/lib/disputes/paying.ts). The third is what the phone apps are told in place of either: it names no bank
   * and no dispute.
   */
  stoppedWhileOpen: "Your bank has an open dispute about a payment on {app}. Until it has ended, you cannot start anything new that costs money here. Your messages say more.",
  stoppedAfterLoss: "Starting new bookings and payments is switched off for your account, after a bank dispute over a payment that {app}'s record shows was right. If you think that is wrong, write to {email}.",
  stoppedInApp: "You cannot start anything new that costs money on {app} right now. {app} has written to you about it: the message is in your email, and on your Messages page on the website.",

  // A call right now ("Available now").
  /** Also what a block looks like from here, and a host who has switched off meanwhile. */
  hostNotAvailable: "This host is not available right now.",
  priceChanged: "This host's price changed while you were looking. Please check the details again.",
  takenNow: "You already have a request or a call at this time, or within {minutes, plural, one {# minute} other {# minutes}} of it.",
  /** For a call now without a length (plans/85): the one who asks has something of their own running, or starting too soon. */
  takenSoon: "You have a request or a call of your own now or in the next {minutes, plural, one {# minute} other {# minutes}}, so you cannot ask for a call now.",
  nowAlready: "You already have a request for a call now. Wait for the answer, or cancel it.",
  nowALot: "You have asked for a lot of calls today. Please try again tomorrow.",
  /** After this host said no to a call now: the wait before the next one. It does not say that she said no. */
  nowAfterNo: "This host cannot take your call right now. You can ask again {minutes, plural, one {# minute} other {# minutes}} after your last request ended.",
  nowNotAnswered: "This host did not answer your last request. You can ask again {minutes, plural, one {# minute} other {# minutes}} after it ended.",

  // A request that is already made.
  requestNotFound: "Request not found.",
  cannotCancel: "This request can no longer be cancelled.",
} as const;
