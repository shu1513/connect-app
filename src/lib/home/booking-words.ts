/**
 * What a customer reads in the box that opens under a chosen time on a host's page, and on the booking screens
 * it leads to, on the website and in the phone apps (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2g): what stands in the box's place when the time cannot be asked for, the price line, what a call is,
 * the points about the request, the field for a message, the card's labels, the buttons, what the form says
 * while and after it sends, and "one thing first" before the identity check.
 *
 * NOT here: the sentences about the card that a person agrees to by pressing the button. Those are an area of
 * their own (./card-terms-words.ts), so that a round of translating can leave them out.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/booking/book-words.ts.
 *
 * In this folder, importing nothing, because the phone app reads it too (mobile/metro.config.js).
 */
export const BOOKING_WORDS = {
  // In the box's place: a time that cannot be asked for.
  gone: "That time is no longer open",
  /**
   * A time that can no longer be asked for only because it is too close (plans/101-booking-on-short-notice.md, rule
   * 9), in place of "no longer open": the customer is told the reason. `tooSoon` is the whole sentence, for the
   * phone apps' one line; the title and the reason apart are for the page that stands in place of the summary.
   * `{notice}`: "10 minutes", "1 day", as the area `lengths` says it.
   */
  tooSoonTitle: "This time starts too soon",
  tooSoonWhy: "{host} takes requests until {notice} before a time. Please choose a later one.",
  tooSoon: "This time starts too soon. {host} takes requests until {notice} before a time. Please choose a later one.",
  /** The same for a time the host keeps for this person: her own notice does not count there, only the shortest anyone has. */
  tooSoonKeptWhy: "A time kept for you can be booked until {notice} before it starts.",
  tooSoonKept: "This time starts too soon. A time kept for you can be booked until {notice} before it starts.",
  chooseAnother: "Choose another time",
  ownTitle: "This is your own page",
  own: "You cannot book a call with yourself.",
  /** A kept time the person cannot book right now, because they are taken then by something of their own. */
  keptOwnTaken: "You already have a request or a call at that time, or within {minutes, plural, one {# minute} other {# minutes}} of it. You can book this time once that one is cancelled.",
  keptOwnTakenLink: "See my calls and requests",
  /** For someone who is signed in and has new terms to accept first (plans/91): the way to that one screen, and back to the same time. */
  termsFirst: "Accept the updated terms to request this call",

  // A booking screen of its own (a time the host keeps for the person): its name, the way back, the time and the price.
  /** The founder, 14 December 2026: "Call with Maya", in place of "Ask Maya for a call". */
  title: "Call with {host}",
  keptTitle: "Book the time {host} kept for me",
  /** The name of the browser's tab. */
  pageTitle: "Call with a host",
  otherTimes: "← Other times",
  /** Two words only a screen reader says, before the time and before the price. */
  when: "When",
  priceLabel: "Price",
  /** After the call's time with its end: "1:55 PM – 2:25 PM PST (30 minutes)". */
  minutesInBrackets: "({minutes, plural, one {# minute} other {# minutes}})",
  /** The same moment in the host's own time zone, for a phone app from before 14 December 2026. */
  hostTime: "For {host}: {when}",
  /** The price of the booked length, and nothing else (the founder, 13 December 2026): "$50.00 for 30 minutes". */
  price: "{price} for {length}",
  /** In the price's place for a call whose price is zero. No host can set that price since 19 November 2026. */
  priceNone: "Free",
  /**
   * What is being asked for, in the words the app stores' rules turn on (plans/45-phone-apps/06-asking-for-a-call.md,
   * "Keeping the 4.9%"). In every language it keeps all four facts: live, private, one-on-one, not recorded.
   */
  what: "A live, private one-on-one video call. It is not recorded.",
  // (Where cancelling costs nothing until the call starts, the card terms' own sentence about it follows: `whatIsAskedFor`.)

  // The box itself.
  /** ("Request" already says that she has to accept: the founder, 14 December 2026.) */
  pointsTitle: "Request a call with {host}",
  /** For a time the host kept for this person (plans/56-a-time-for-one-person.md): nothing is asked, the call is booked. */
  keptPointsTitle: "What happens when I book this time",
  /** The label of the note that goes with the request (the founder, 14 December 2026: "Message to Maya" and no more). */
  note: "Message to {host}",
  idLine: "{host} can see that your ID is confirmed, never your ID or the name on it.",
  /** The one button of the box (plans/122-book-on-the-calendar.md): it sends the request, with the card for a paid call. */
  send: "Request to book",
  /** The one button for a kept time. */
  keptSend: "Book this call",
  /** The line that opens the points that are not in view at first. */
  fullDetails: "Full details",
  /** The line over what pressing the button allows about the card (./card-terms-words.ts). */
  cardTermsTitle: "Card terms",
  /**
   * Whether she offers calls as a business or as a private person, by her own statement (plans/46-agreements-live.md,
   * decision 10): under "Full details", before the person says yes. Nothing is said for a host who has not said.
   */
  sellerBusiness: "{host} says these calls are offered as a business.",
  sellerPrivate: "{host} says these calls are offered as a private person, not as a business. Consumer law about buying from a business may then not apply between you and {host}; {app}'s own terms do.",

  /**
   * The points a customer reads before sending the request, each one whole sentence. "<b>…</b>": words to stress.
   * "<answerBy></answerBy>": a moment the reader's own device writes in its own time zone. The points about the
   * money of a paid call are in ./card-terms-words.ts.
   */
  points: {
    // A time the host keeps for this person, or one chosen out of the times she proposed.
    keptForYou: "<b>This time is kept for you.</b> Nobody else can ask {host} for it.",
    notKeptYet: "<b>This time is not kept for you yet.</b> Until your call is booked, someone else may take it.",
    bookedAtCardKept: "<b>Your call is booked as soon as your card is saved.</b> {host} has already said yes by keeping this time, so there is no waiting for an answer.",
    bookedAtCardProposed: "<b>Your call is booked as soon as your card is saved.</b> {host} has already said yes to this time, so there is no waiting for an answer.",
    bookedAtPressKept: "<b>Your call is booked as soon as you press the button.</b> {host} has already said yes by keeping this time, so there is no waiting for an answer.",
    bookedAtPressProposed: "<b>Your call is booked as soon as you press the button.</b> {host} has already said yes to this time, so there is no waiting for an answer.",
    // An ordinary request. (The button that leads here says "Reserve", so this says what has to happen first.)
    mustAccept: "<b>{host} has to accept before the call is booked.</b>",
    answerBy: "You will have an answer by <answerBy></answerBy>. If there is none by then, the request ends by itself.",
    whileWaiting: "While you wait, this time is kept for this request in your own {app} calendar: you cannot ask for another call that overlaps it or starts in the {minutes, plural, one {# minute} other {# minutes}} after it.",
    // For someone who is a host too.
    hostTooKept: "<b>You are a host too:</b> nobody can book you during this call, and you can no longer accept requests for that time.",
    hostTooRequest: "<b>You are a host too:</b> while this request waits, and during the call, nobody can book you at this time.",
    cancelRequest: "You can cancel the request for free at any time before it is accepted.",
    /** The cancelling rule of a call that costs nothing. (A paid call's rule is part of the card terms.) */
    cancelFree: "You can cancel for free any time before the call starts.",
  },

  /** The card in the box: its heading and the ways to another card. What a person agrees to about it is in ./card-terms-words.ts. */
  card: {
    title: "My card",
    change: "Change",
    /** What a screen reader says for "Change" in the phone apps: it names what is changed. */
    changeNamed: "Change: My card",
    useNew: "Use a new card",
    /** A saved card in the list that can no longer be chosen: "Visa ending 4242 (expired)". */
    expired: "{card} (expired)",
    /** With every place in the list taken no new card is typed: one is removed first. */
    full: "You have {count, plural, one {# saved card} other {# saved cards}}. To use a new one, remove a card first.",
    yourCards: "My cards",
  },

  // What the form says while it sends, and when a press did not go through.
  sending: "One moment…",
  unsure: "Something went wrong, and we could not tell whether your request was sent. Please look at your home page for it before you try again.",
  wentWrong: "Something went wrong on the way. Please try again.",
  pageGone: "This page is no longer available.",
  checkCard: "Please check your card details.",
  cardNotSaved: "Your card could not be saved. Please try another card.",
  cardNotConfirmed: "Your card could not be confirmed yet. Please try again in a moment.",
  bankNotConfirmed: "Your bank did not confirm this card. Please try again, or choose another card.",

  // Right after a request is sent, on the home page (no name in it: plans/141).
  sent: "Your request was sent.",
  /** For a request for a later time (the founder, 23 December 2026): the email about the host's "Accept" is promised. Not for a call asked for right now. */
  sentLater: "Your request was sent. You will get an email when the host accepts.",

  /** Shown in place of the box when the customer must pass the identity check first. */
  confirmId: {
    title: "One thing first",
    /** Before a call that costs nothing. */
    wordsFree: "Before your first free call, please confirm who you are: a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. It takes a couple of minutes and is needed once.",
    /** A host who only takes calls from people with a confirmed ID. */
    wordsHost: "{host} only takes calls from people who have confirmed their ID. Please confirm who you are: a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. It takes a couple of minutes and is needed once.",
    small: "{host} will see only that your ID is confirmed, never your ID or the name on it.",
    /** The name of the check's page and of every way to it (the founder, 26 December 2026; before: "Confirm who I am"). */
    button: "Verify who I am",
  },

  // What only the phone apps say in their box and on their booking screen.
  app: {
    /** A bank did not approve a saved card. */
    bankNotConfirmed: "Your bank did not confirm this card. Try again, or choose another card.",
    cardFieldMissing: "The card field could not be shown.",
    /** Under what a sending was answered with, when it is not known whether the request arrived. */
    maybeArrived: "Your request may or may not have arrived. Try again to find out: it is never sent twice.",
    maybeArrivedAsShown: "Your request may or may not have arrived. Try again to find out: it is never sent twice, and it goes exactly as shown here.",
    made: "Your request was made.",
    openRequest: "Open my request",
    /** The name of the screen once the request is made. */
    myRequest: "My request",
    // What was sent, shown again while its answer is not known.
    myNote: "My note",
    noNote: "None.",
    ticked: "You ticked",
    notTicked: "You did not tick",
  },
} as const;

export type BookingWords = typeof BOOKING_WORDS;
