/**
 * The emails about bookings, requests and reminders, as sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): what ./emails.ts writes for each thing
 * that happens to a booking, the helper's email about new requests (./jobs.ts), and the reminders before a call
 * and before a request runs out (src/lib/notifications/reminders.ts). Another language's are in
 * `src/words/<language>/booking-email.json` and `booking-email-terms.json`.
 *
 * An email is written for ONE person, in THAT person's language: the customer's email in the customer's, the
 * host's in the host's, whoever pressed the button (src/lib/receiver-language.ts). The greeting and the last lines
 * are the frame every email shares (the area "email-frame").
 *
 * Two objects, two areas:
 *
 *  - `BOOKING_EMAIL` (the area "booking-email"): the subjects, and the sentences that say what happened.
 *  - `BOOKING_EMAIL_TERMS` (the area "booking-email-terms"): what tells a person about money, a deadline, a
 *    cancelling rule or their rights: what is held or charged and when, what goes back to a membership or a card,
 *    until when a card can be confirmed or a request answered, and what happens if it is not. An area of its own,
 *    so that a round of translating can leave it out until a lawyer has read it.
 *
 * Each entry is one whole sentence, or the few whole sentences that always stand together in one paragraph. A
 * sentence that several emails say stands once. What already stood in another area is read from there, not written
 * a second time: the sentence that puts two chosen sentences into one paragraph ("{first} {second}", the area
 * "member-time"), and the stand-ins for a name that may not be written ("your host", the area "membership"; "your
 * customer", the area "delete-account"). ./email-said.ts reads them.
 *
 * The blanks: {host}, {name}: a person's name; {when}, {by}: a moment, written in the receiver's time zone and in
 * the language of the sentence (src/lib/moment-written.ts); {time}: a time of day alone; {amount}: money, as it is
 * written everywhere; {minutes}, {count}, {tries}: a number, which chooses the form of the words around it; {app}:
 * the site's name; {link}: a web address.
 *
 * Also sent to a phone, as a notification, are only the events: no sentence of these areas is read there
 * (src/lib/notifications/phone-words.ts).
 *
 * A plain file with nothing of the server in it. Sentences only.
 */

export const BOOKING_EMAIL = {
  // A call that an email of ours puts into a person's own calendar, and takes out again (plans/145, part 1).
  /** The subject of the short email that carries a booked call's calendar file to its host. */
  calendarSubject: "Call with {name}, {when}",
  calendarBooked: "Your {minutes, plural, one {#-minute} other {#-minute}} call with {name} is booked. This email puts it into your calendar.",
  /** One more line while she can connect a calendar. */
  calendarConnect: "Connect your calendar on your Account page and these emails stop.",
  /** To the one who cancelled their own call, only to take it out of their calendar. */
  ownCancelSubject: "Cancelled: your call with {name}, {when}",
  ownCancel: "You cancelled this call. This email takes it out of your calendar.",

  // A call is booked.
  /** To the customer, when the host said yes. */
  acceptedSubject: "{host} accepted your request",
  /** To the customer, for a time the host kept for them and for a member's booking: nobody accepted anything. */
  bookedSubject: "Your call with {host} is booked",
  /** To the customer about the host, and to the host about the customer. */
  bookedFor: "Your {minutes, plural, one {#-minute} other {#-minute}} call with {name} is booked for {when}.",
  /** To the host: the customer chose one of the times she proposed. */
  bookedProposedSubject: "{name} booked a time you proposed",
  bookedProposed: "They chose one of the times you proposed, so there was nothing for you to accept.",
  /** To the host: the customer booked the time she kept for them. */
  bookedKeptSubject: "{name} booked the time you kept for them",
  bookedKept: "You kept this time for them, so there was nothing for you to accept.",
  /** To the host: a member booked from their membership's time. */
  memberBookedSubject: "{name} booked a call with you",
  memberBooked: "{name} is a member of yours and booked a {minutes, plural, one {#-minute} other {#-minute}} call for {when}.",
  memberBookedAtOnce: "A member's booking is confirmed at once, so there is nothing for you to accept.",
  /** To a member whose booking was not made after its month's payment was being taken. The reason it keeps follows. */
  notBookedSubject: "Your call with {host} was not booked",
  notBooked: "Your {minutes, plural, one {#-minute} other {#-minute}} call with {host} on {when} was not booked.",
  /** In place of the reason, for a booking that kept none. */
  notFinished: "The booking could not be finished.",

  // A call asked for right now (plans/85, plans/151). The customer's emails of it are written and never sent
  // (plans/140): the row is the once-only record his phone's notification is written with.
  nowReadySubject: "{host} is ready for your call now",
  nowStarted: "{host} accepted. Your {minutes, plural, one {#-minute} other {#-minute}} call has started.",
  /** The same for a call that is paid for afterwards: it has no length to name. */
  nowStartedPayAfter: "{host} accepted. Your call has started.",
  nowNoSubject: "{host} could not take your call now",
  nowDeclined: "{host} could not take your call right now.",
  nowGone: "{host} is no longer available, so your request has ended.",
  nowNotAnswered: "{host} did not answer in time, so your request has ended.",

  // A request for a later time that ended without a call (plans/142, rule A): kept as a message on the customer's
  // Messages page. The words never say "declined" (the founder, 16 December 2026), and never that another request
  // was accepted (the founder, 15 December 2026; plans/135).
  goneSubject: "{host} is no longer available at that time",
  goneAtThatTime: "Your request for {when} cannot go ahead, because {host} is no longer available at that time. You are welcome to ask for a different time.",
  noSubject: "{host} could not take your request",
  /** She stopped hosting, or her page was closed: she cannot be asked again, so there is no invitation to. */
  hostGone: "{host} is no longer available, so your request for {when} has ended.",
  /** A "no" is a no to that time, not to the person (plans/101, rule 10). */
  couldNotMake: "{host} could not make {when}. You are welcome to ask for another time.",
  endedSubject: "Your request to {host} has ended",
  /** His member time was gone at her yes (plans/169, rule 7). */
  memberTimeGone: "Your request for {when} has ended, because the member time for it was no longer there.",
  notAnsweredSubject: "Your request to {host} was not answered in time",
  notAnswered: "{host} did not answer your request for {when} in time, so it has ended.",
  /** After a request that ended for a reason that is no "no" of hers. */
  askAgain: "You are welcome to ask again.",

  // A card that could not be held for a booked call.
  cardSubject: "Your card needs your attention",
  cardReminderSubject: "Reminder: your call with {host} still needs your card",

  // A call is cancelled.
  /** To each of the two about the other, for a call cancelled because its money was not held in time. */
  unpaidSubject: "Your call with {name} was cancelled",
  hostCancelledSubject: "{host} cancelled your call",
  hostCancelled: "Your call on {when} was cancelled by {host}.",
  nowHostCancelled: "Your call now with {host} was cancelled by {host}.",
  customerCancelledSubject: "{name} cancelled their call",
  customerCancelled: "The call on {when} was cancelled by {name}.",
  nowCustomerCancelled: "The call now with {name} was cancelled by {name}.",
  /** To a host, after a booked call of hers is gone. */
  timeOpenAgain: "That time is open again.",
  appCancelledSubject: "Your call was cancelled",
  appCancelled: "Your call with {name} on {when} was cancelled by {app}.",
  nowAppCancelled: "Your call now with {name} was cancelled by {app}.",

  // A part of a call that is paid for afterwards could not be charged (plans/85, decision 8).
  owedSubject: "Your payment for a call did not go through",
  owedHostSubject: "The payment for your call did not go through",

  // The helper's email to a host about requests she has not been told about: at most one an hour.
  requestsSubject: "{count, plural, one {You have a new call request} other {You have # new call requests}}",
  requestsAsked: "{count, plural, one {Someone has asked you for a call.} other {# people have asked you for a call.}}",
  requestsChoose: "Several people may ask for the same time. You choose who you take.",

  // The reminders before a call, to both people. Only the hour-before one still goes out by email (plans/140).
  tomorrowSubject: "Tomorrow: your call with {name}",
  openSubject: "Your room is open: call with {name}",
  /**
   * The hour-before reminder has the call's time in its subject, not "In an hour" (the founder, 16 December 2026).
   * "today" is said only when the call is on the same day, in the person's own time zone, as the moment the
   * reminder is written: each is a sentence of its own. {time}: "2:00 PM EST".
   */
  hourSubjectToday: "You have a call with {name} today at {time}",
  hourSubject: "You have a call with {name} at {time}",
  reminderLead: "A reminder: your {minutes, plural, one {#-minute} other {#-minute}} call with {name} is at {when}.",
  openLead: "The room for your {minutes, plural, one {#-minute} other {#-minute}} call with {name} is open now. The call starts at {when}.",
  /** Over the footer of a reminder. {link}: the call's page. */
  joinHere: "Join here: {link}",
  /** To a host whose waiting request runs out in about two hours. */
  expiringSubject: "A request for a call runs out soon",
} as const;

export type BookingEmailWords = typeof BOOKING_EMAIL;

export const BOOKING_EMAIL_TERMS = {
  // What a request that ended cost: nothing. A card typed for one call was removed when the request ended; a card
  // that stays in the person's account (plans/121, decision 12) is not, so nothing is said of it.
  nothingHeld: "Nothing was held or charged.",
  nothingHeldCardRemoved: "Nothing was held or charged, and your card details have been removed.",
  /** After a call that was cancelled by its host or by the app. */
  youPayNothing: "You pay nothing.",

  // Where the member's part of a cancelled call went (plans/169, rule 17), said after the sentence about the card.
  partTimeBack: "The member time for it is back in your membership.",
  /** Also for a member's own booking. {amount}: what was set aside for the call. */
  setAsidePaidBack: "The {amount} of your membership that was set aside for it will be paid back to your card.",
  /** Also for a member's own booking: the month is disputed at the bank, and nothing of it moves. */
  monthFrozen: "This month's membership payment is frozen because of a dispute at your bank, so the time set aside for this call stays where it is while that lasts.",
  // The same for a call booked from a membership. A host who is paused for missed calls cannot be booked for now
  // (plans/99): the email must not say she can.
  timeBack: "The time for it is back in your membership.",
  timeBackBookable: "The time for it is back in your membership and can be booked again.",

  // What a booked call costs, and when.
  memberUses: "It uses {minutes, plural, one {# minute} other {# minutes}} of your membership. Nothing more is charged for it.",
  memberCancelPage: "The booking's page shows until when you can cancel and get the time back.",
  /** A call with member time and the rest by card (plans/169, rule 17): the member's part, where the price is said. */
  partFromMember: "{minutes, plural, one {# minute of it is} other {# minutes of it are}} from your member time, set aside now.",
  heldBefore: "The booked price of {amount} will be held on your card 2 days before the call (or immediately if the call is sooner).",
  /**
   * Said wherever a customer is told that the price of a call is held on their card: what their bank shows while it
   * is held. A hold that is taken for a charge is how a dispute at the bank starts. It names no moment: it is also
   * read before the card was tried.
   */
  holdNotCharge: "Your bank shows a held amount as pending: that is a hold, not a charge.",
  chargedAfter: "You are charged after the call, for the time that counted.",
  callFree: "This call is free.",
  /** A call now that is paid for afterwards (plans/85): nothing is held when she accepts. */
  nowNothingHeld: "Nothing is held on your card now. You are charged after the call, for the time you were both in it.",

  // The hold could not be placed for a booked call: until when the card can be confirmed, and what happens if not.
  cardNotHeld: "We could not place the hold for your call with {host} on {when}. Your bank may have refused it, or may want you to approve it.",
  cardStillNotHeld: "The hold for your call with {host} on {when} is still not in place.",
  cardConfirmBefore: "Please open the call's page and confirm your card there before {when}. If the money is not held by then, the call is cancelled at no cost to you.",
  /** To the customer of a call cancelled because its money was not held by the cut-off. */
  unpaidCustomer: "The hold for your call on {when} could not be placed in time, so the call was cancelled. Nothing was charged.",
  /** To its host. */
  unpaidHost: "The price of the call on {when} could not be held on the customer's card in time, so the call was cancelled.",

  // A part of a call that is paid for afterwards could not be charged (plans/85, decision 8): what the customer
  // owes and cannot do until it is paid; and for the host, that she is paid if he pays.
  owedCustomer: "Your card could not be charged for your call with {host} on {when}. You owe {amount} for it.",
  owedUntilPaid: "Until it is paid, you cannot ask for or book a new call on {app}. Please open the call's page and pay there, with the same card or another one. As soon as it is paid, you can ask for calls again.",
  owedHost: "The customer's card could not be charged for your call on {when} ({amount}).",
  owedHostPaid: "They cannot ask for or book a new call on {app} until they have paid. If they pay, you are paid for this call as for any other. If they do not, you are not paid for it: a call now is paid for after the call, and {app} does not pay in the customer's place.",

  // Until when a host can answer, and what happens if she does not.
  /** In the email about new requests. {when}: the soonest deadline among them. */
  requestsFirstBy: "The first one needs your answer by {when}. A request you do not answer in time ends by itself.",
  /** The reminder before a request runs out. {when}: the call's time; {by}: until when she can answer. */
  expiring: "A request for a {minutes, plural, one {#-minute} other {#-minute}} call on {when} needs your answer by {by}. If you do not answer by then, it ends by itself.",

  // In the email about new requests, for a host who cannot accept yet (plans/82-id-check-before-the-first-call.md;
  // plans/176-two-steps-to-start.md): what is missing of the two, her ID check and her payouts. "That page" is her
  // requests, whose address stands right above, and where the one button for it is. The address of the check
  // follows `idPending`.
  setupBoth: "Before you can accept it, confirm your ID and set up payouts. The button is on that page.",
  idNeeded: "Before you can accept it, confirm your ID. The button is on that page.",
  setupPayouts: "Before you can accept it, your payout setup has to be finished. The button is on that page.",
  idPending: "Before you can accept it, your ID check has to be finished. See where it stands:",
  idNoTries: "Before you can accept it, you need to confirm who you are, and you have used all {tries, plural, one {# try} other {# tries}} of the ID check. Please write to us.",
  /** In its place for a host Stripe will not check because of her age (plans/200-confirm-id-where-you-book.md, rule 4; the founder, 31 December 2026). */
  idAgeRefused: "Before you can accept it, you need to confirm who you are. Stripe cannot check your ID. Please write to us.",

  /** In a reminder to the customer of a call paid by card: what the call charges. {amount}: the booked price. */
  paidNote: "You pay for the time {name} is in the call during the booked time (up to {amount}), including time they spend waiting for you inside it; the 5 minutes before the start are not counted.",
} as const;

export type BookingEmailTerms = typeof BOOKING_EMAIL_TERMS;
