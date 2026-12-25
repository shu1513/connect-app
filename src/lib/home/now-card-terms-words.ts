/**
 * The sentences about the card that a person AGREES to by pressing the button of a call asked for right now, on
 * the website and in the phone apps (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2j): that
 * nothing is charged or held beforehand, what is charged after the call and by the minute, when the bank is
 * asked during the call, what a "no" of the bank means, that the card stays in the account, and the 14 days.
 *
 * **An area of its own, holding only such sentences**, so that a round of translating can leave it out: the
 * database records which wording a person agreed to by a version (`PAY_AFTER_CARD_VERSION`, and
 * `PAY_AFTER_CARD_ONCE_VERSION` for the one sentence `tickOnce`, in src/lib/booking/rules.ts), and that version
 * names this English text. What an agreement shown in another language means is a question for the lawyer
 * (docs/for-the-lawyer.md, section 116), as for the request box's card terms (./card-terms-words.ts).
 *
 * **Every sentence here is part of the wording those versions name:** change the version whenever the English of
 * one changes. A test pins each of them to the letter (src/lib/booking/now-card-terms.test.ts).
 *
 * What goes into a blank: the host's name, the app's name, an amount of money ("$20.00"), the name of the button
 * as it stands on the screen, the card's name as it stands on the screen, and a number of minutes, which the
 * sentence counts itself. No blank is filled from another area's sentence, so the area reads whole in English
 * while the screen around it is translated.
 *
 * "<b>…</b>": words to stress.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/booking/now-words.ts.
 *
 * In this folder, importing nothing, like the other words files the phone app can read.
 */
export const NOW_CARD_TERMS_WORDS = {
  /** After the price by the minute, wherever the customer reads it: on her page, in the box, on the request. */
  payForMinutes: "You pay for the minutes you talk.",
  /** The one line in view under the price, in the website's box and in the phone apps' (plans/151, part 5). */
  nothingNow: "Nothing is charged now. Your card is charged after the call.",

  // The points about the money, under "Full details".
  nothingCharged: "<b>Nothing is charged now,</b> and nothing when {host} accepts. Your card is saved and checked.",
  /** The end of the point above. Said again in the box when a request ended at a prepaid card. */
  noPrepaid: "A prepaid card cannot be used for a call now.",
  youPay: "You pay {per15} per 15 minutes ({perMinute} a minute) for the time <b>you and {host} were both in the call</b>. Time only one of you was in is not charged.",
  /** `{first}`, `{known}`: the call's first part in minutes, and the first part with a known card (plans/152, part 3). */
  bankAsked: "Your bank is asked during the call: for the first {first, plural, one {# minute} other {# minutes}} shortly before they are over (for the first {known, plural, one {# minute} other {# minutes}} with a known card: section 4a.5 of the Payment Terms), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.",
  bankSaysNo: "<b>If your bank says no,</b> the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.",

  // Under "Card terms", right above the button whose press is the agreement. `{button}`: that button's own words.
  /** A card typed now. */
  allowNew: 'By pressing "{button}" you allow {app} to save this card for your future calls and to charge it {perMinute} a minute ({per15} per 15 minutes) for the time you and the host are both in the call.',
  /** A saved card, by its name ("Visa ending 4242"). */
  allowSaved: 'By pressing "{button}" you allow {app} to charge your {card} {perMinute} a minute ({per15} per 15 minutes) for the time you and the host are both in the call.',
  notHeld: "Nothing is held on it when you ask or when the host accepts.",
  noFixedLength: "The call has no fixed length.",
  bankHolds: "During the call your bank is asked, without asking you again, to hold the price of each part of the call (the first {first, plural, one {# minute} other {# minutes}}, or the first {known, plural, one {# minute} other {# minutes}} with a known card (section 4a.5 of the Payment Terms), then each further hour).",
  chargedAfter: "After the call your card is charged for the time you were both in it, also for a part your bank was not asked about during the call.",
  ifNotPaid: "If a payment does not go through, you owe that amount, and you cannot ask for or book a new call until it is paid.",
  removeCard: 'You can remove the card at any time under "My cards" in your account.',
  fourteenDays: "Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for this call to take place right away, also within those 14 days, and know that the right ends once the call has taken place.",

  // Beside the tick box of a phone app that still has one: the same, said by the person who ticks.
  tickSave: "I allow {app} to save this card for my future calls.",
  tickRemove: 'I can remove it at any time under "My cards" in my account.',
  /** In place of the two above when every place in the person's cards is taken: the wording `PAY_AFTER_CARD_ONCE_VERSION` names. */
  tickOnce: "I agree that {app} keeps my card for this call, and removes it once the call is over and my bank has been asked for all of it (my account already has all the cards it can keep).",
  tickNotHeld: "Nothing is held on it when I ask or when the host accepts.",
  tickCosts: "The call has no fixed length and costs {per15} per 15 minutes ({perMinute} a minute) for the time we were both in it.",
  tickBank: "I allow {app} to ask my bank during the call to hold the price of each part of the call (the first {first, plural, one {# minute} other {# minutes}}, or the first {known, plural, one {# minute} other {# minutes}} with a known card (section 4a.5 of the Payment Terms), then each further hour), and to charge my card after the call for the time we were both in it, also for a part my bank was not asked about during the call.",
  tickIfNotPaid: "If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid.",
  tickFourteenDays: "Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place right away, also within those 14 days, and I understand that the right ends once the call has taken place.",

  /** How the sentences here follow one another in one paragraph or one line: what stands so far, then the next sentence. */
  row: "{before} {next}",
} as const;

export type NowCardTermsWords = typeof NOW_CARD_TERMS_WORDS;
