/**
 * What more time during a call COSTS and how it is paid, as a person reads it on the button they press or right
 * beside it (plans/09-more-time.md; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2m; the area
 * "more-time-terms"): the price on each choice, what is held on the card or taken from a membership's time when
 * the customer asks, and the host's question with what the minutes add.
 *
 * **An area of its own, holding only such sentences**, so that a round of translating can leave it out until a
 * lawyer has read it: by pressing the button the customer agrees to the hold and the charge, and the host to the
 * added minutes at that price. What an agreement shown in another language means is a question for the lawyer
 * (docs/for-the-lawyer.md, section 116), as for the request box's card terms (src/lib/home/card-terms-words.ts).
 *
 * What goes into a blank: an amount of money ("$6.67"), a number of minutes, which the sentence counts itself,
 * and the customer's name. No blank is filled from another area's sentence, so the area reads whole in English
 * while the screen around it is translated.
 *
 * Only the server says this area, like "more-time" (./more-time-words.ts). The phone apps do not carry it.
 *
 * Sentences only. The functions that pick and fill one are in ./words.ts.
 *
 * Importing nothing.
 */
export const MORE_TIME_TERMS = {
  // On a button: the minutes, and what they cost or how they are paid.
  /** A call paid by card: "+5 min $6.67". */
  choice: "+{minutes, plural, one {# min} other {# min}} {price}",
  /** A call booked with a membership, minutes its month covers: "+5 min · from your membership". */
  choiceFromMembership: "+{minutes, plural, one {# min} other {# min}} · from your membership",
  /** A call booked with a membership, minutes its month does not cover: "+15 min · $20.00 by card". */
  choiceByCard: "+{minutes, plural, one {# min} other {# min}} · {price} by card",

  // On the website, after the field for a number under "Other": "[ 7 ] minutes ($9.33)".
  typed: "minutes ({price})",
  typedFromMembership: "minutes (from your membership)",
  typedByCard: "minutes ({price} by card)",

  // Under the choices: what happens to the money when the customer asks.
  byCard: "The price is held on your card when you ask, and let go if the host says no.",
  /** A call booked with a membership whose month covers some more minutes. */
  memberCovers:
    "{minutes, plural, one {Up to # more minute is taken from your membership time, and is back if the host says no.} other {Up to # more minutes are taken from your membership time, and are back if the host says no.}} A longer request is paid by card, all of it: the price is held on your membership's card when you ask, and let go if the host says no.",
  /** A call booked with a membership whose month covers no more minutes. */
  memberByCard: "Your membership time does not cover more time on this call, so it is paid by card: the price is held on your membership's card when you ask, and let go if the host says no.",

  /** The host's question on a call with a price: "Sam asks for 10 more minutes ($13.33 more)." */
  asks: "{customer} asks for {minutes, plural, one {# more minute} other {# more minutes}} ({price} more).",
} as const;

export type MoreTimeTerms = typeof MORE_TIME_TERMS;
