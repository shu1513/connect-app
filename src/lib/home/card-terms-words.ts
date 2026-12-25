/**
 * The sentences about the card that a person AGREES to by pressing the button of the request box, on the website
 * and in the phone apps (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2g): what is held and
 * when, when the card is charged and for what, what cancelling costs, what "End call now" costs, how long a card
 * that could not be held can be put right, that the card stays in the account, and the 14 days.
 *
 * **An area of its own, holding only such sentences**, so that a round of translating can leave it out: the
 * database records which wording a person agreed to by a version (`CARD_CONSENT_VERSION` in
 * src/lib/booking/rules.ts), and that version names this English text. What an agreement shown in another
 * language means is a question for the lawyer (docs/for-the-lawyer.md, section 116).
 *
 * **Every sentence here is part of the wording `CARD_CONSENT_VERSION` names:** change that version whenever
 * the English of one changes. A test pins each of them to the letter (src/lib/booking/card-terms.test.ts).
 *
 * What goes into a blank: the host's name, the app's name, an amount of money ("$50.00"), the name of the button
 * as it stands on the screen, the card's name as it stands on the screen. No blank is filled from another area's
 * sentence about time or money, so the area reads whole in English while the screen around it is translated.
 *
 * "<b>…</b>": words to stress. "<until></until>": a moment the reader's own device writes in its own time zone.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/booking/book-words.ts.
 *
 * In this folder, importing nothing, like the other words files the phone app can read.
 */
export const CARD_TERMS_WORDS = {
  // The one line in view, in the founder's words (14 December 2026): nothing is charged now, the money is held 48 hours
  // before the call, and the charge comes after it. Holding is not charging, and the line keeps the two apart.
  /** A request the host has to accept, far enough ahead that her yes always comes before the 48 hours. */
  heldRequest: "<b>Nothing is charged now.</b> If {host} accepts the call, {total} is held on your card 48 hours before the call starts. You will be charged after the call.",
  /** The same, where her yes can come inside the 48 hours. */
  heldRequestOrAtOnce: "<b>Nothing is charged now.</b> If {host} accepts the call, {total} is held on your card 48 hours before the call starts, or immediately if the call is sooner. You will be charged after the call.",
  /** A time the host keeps for the person: booked when the card is saved, so nothing waits to be accepted. */
  heldKept: "<b>Nothing is charged now.</b> {total} is held on your card 48 hours before the call starts. You will be charged after the call.",
  heldKeptOrAtOnce: "<b>Nothing is charged now.</b> {total} is held on your card 48 hours before the call starts, or immediately if the call is sooner. You will be charged after the call.",

  // What cancelling a paid call costs: the host's own rule, one of four.
  cancelAnyTime: "You can cancel for free any time before the call starts.",
  cancel1Hour: "You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full booked price.",
  cancel12Hours: "You can cancel for free until 12 hours before the call starts. After that, cancelling costs the full booked price.",
  cancel24Hours: "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.",
  /** Said in place of her rule when her time for free cancelling has already passed for the time asked for (plans/101, rule 4). */
  cancelPassedRequest: "This call starts sooner than {host}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after {host} accepts. After that it costs the full booked price.",
  cancelPassedKept: "This call starts sooner than {host}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after you book. After that it costs the full booked price.",

  /** What is charged after the call. */
  chargedAfter: "After the call you are charged for the time {host} was in the call during the booked time, never more than {total}. <b>That includes time they spend waiting if you are late or do not join.</b> If they are late, leave early or do not show up, you do not pay for that time.",
  /**
   * What ending a call himself costs a customer (plans/51-end-call-now.md): only a booking made under a wording that
   * says it is charged this way (`WHOLE_BOOKING_SAID`). The second sentence: these words are read before the call, and
   * a press before the booked start is charged as a cancellation at that moment would be.
   * (The call's own page still says it from `END_NOW_RULE` in src/lib/booking/rules.ts, until plans/171, piece 2k
   * moves that page; a test holds the two to the same text.)
   */
  endNow: 'If you end the call yourself with "End call now", you pay for your whole booked time: the time the host was in the call, and the rest of your booking. If you end it before its booked start, that is charged as cancelling it at that moment would be.',

  // How long a card that could not be held can be put right, as far as it can be said before the host's yes.
  fixUntil: "You do not need to come back for the hold. If your card cannot be held, we email you and you can fix it until <until></until>. After that an unpaid call is cancelled at no cost.",
  fixInADay: "You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 24 hours to fix it on the call's page, but no later than 1 hour before the call. If {host} says yes close to the call, you have at least 15 minutes, but never past its start. The call's page shows until when. After that an unpaid call is cancelled at no cost.",
  fixClose: "You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 15 minutes to fix it on the call's page, and never past the start of the call. After that an unpaid call is cancelled at no cost.",

  /** Under a card typed now, in view (plans/121, decision 3b): pressing the button does not by itself tell a person that the card is kept. */
  savedLine: "Your card is saved for your next calls.",

  // Under "Card terms", right above the button whose press is the agreement. `{button}`: that button's own words.
  /** A card typed now, for a request the host has to accept. */
  allowNewRequest: 'By pressing "{button}" you allow {app} to save this card for your future calls and, if your request is accepted, to charge up to {total} after the call.',
  /** A card typed now, for a time she keeps. */
  allowNewKept: 'By pressing "{button}" you allow {app} to save this card for your future calls and to charge up to {total} after the call.',
  /** A saved card, by its name ("Visa ending 4242"). */
  allowSavedRequest: 'By pressing "{button}" you allow {app}, if your request is accepted, to charge your {card} up to {total} after the call.',
  allowSavedKept: 'By pressing "{button}" you allow {app} to charge your {card} up to {total} after the call.',
  heldAwayRequest: "If your request is accepted, up to {total} is held on your card while you are not present.",
  heldAwayKept: "Up to {total} is held on your card while you are not present.",
  moreTime: "If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way.",
  removeCard: 'You can remove the card at any time under "My cards" in your account.',
  fourteenDays: "Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for the call as booked and know that the right ends once the call has taken place.",

  // Beside the tick box of a phone app from before plans/121: the same, said by the person who ticks.
  tickAllowRequest: "I allow {app} to save this card for my future calls and, if my request is accepted, to charge up to {total} after the call.",
  tickAllowKept: "I allow {app} to save this card for my future calls and to charge up to {total} after the call.",
  tickFourteenDays: "Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.",

  /** How the sentences under "Card terms" follow one another in one paragraph: what stands so far, then the next sentence. */
  row: "{before} {next}",
} as const;

export type CardTermsWords = typeof CARD_TERMS_WORDS;
