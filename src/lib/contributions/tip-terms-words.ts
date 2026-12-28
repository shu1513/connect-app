/**
 * The sentences a person AGREES to by pressing the button that leads to the card step of a tip
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2p): what is paid and for which call, the
 * payment fee that comes out of it and what the host receives, that the amount is first held and then taken, what
 * a tip is and is not, and whose decision giving it back is.
 *
 * **An area of its own, "tip-terms", holding only such sentences**, so that a round of translating can leave it
 * out: the database records which wording a person agreed to by a version (`TIP_WORDING_VERSION` in
 * ./tip-rules.ts), and that version names this English text. What an agreement shown in another language means
 * is a question for the lawyer (docs/for-the-lawyer.md, section 116).
 *
 * **Every sentence here is part of the wording `TIP_WORDING_VERSION` names:** change that version whenever the
 * English of one changes. A test pins each of them to the letter (./tip-words.test.ts).
 *
 * Only the website says these: the phone apps show nothing of a tip, and this file is out of their bundler's
 * reach, like ./tip-words.ts. They say "tip", as the Payment Terms do.
 *
 * What goes into a blank: the host's name, the app's name, an amount of money ("$5.00"), the day of the call. No
 * blank is filled from another area's sentence, so the area reads whole in English while the screen around it is
 * translated.
 *
 * Sentences only. The functions that pick and fill one are in ./tip-rules.ts (`tipSentences`, `feeWords`).
 */
export const TIP_TERMS_WORDS = {
  /** `day`: the day of the call, in the reader's own time zone ("November 18"). */
  pay: "You pay {amount}, once: a tip for your call with {host} on {day}.",
  /** `fee`: an amount of money, or, under a dollar, `cents`. */
  feeOut: "A payment fee of {fee} comes out of it, and {host} receives {reaches}.",
  /** A fee under a dollar: "45 cents". */
  cents: "{cents, plural, one {# cent} other {# cents}}",
  /** After `feeOut`, in the same paragraph: one of these two. The usual terms: the fee is what the card payment costs. */
  keepsNothing: "{app} keeps nothing of your tip.",
  /** A host in a country where the card is charged in her own name. */
  stripePrice: "The payment fee is Stripe's price in the host's country for a card from another country.",
  /**
   * A tip whose payment processing fee follows the card that pays it (plans/182-a-hosts-own-currency.md, decision
   * 12; the wording `TIP_WORDING_BY_CARD` names). In place of `feeOut` and the sentence after it: what the host
   * receives is not known before the card is, so it is said at the card step.
   */
  feeByCard: "The payment processing fee of your card comes out of it. The card step shows the fee and what {host} receives before you confirm.",
  /** After `feeByCard`, in the same paragraph. */
  takesNoFee: "{app} takes no fee.",
  /**
   * At the card step, once the card is known and before the last press: what is agreed to is the amount shown
   * here. The content is the founder's (27 December 2026): the person who tips sees that the whole difference is
   * the card's fee, and that none of it goes to the app.
   */
  onCard: "{host} receives {reaches}. {app} takes no fee: the {fee} is the payment processing fee.",
  held: "The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.",
  bank: "A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.",
  whatItIs: "A tip is a thank-you for a call that has taken place. It does not buy another call or any promised reward, and it is not a donation to a charity.",
  givingBack: "Once money has been taken, giving it back is {host}'s decision.",
  /** Two sentences of one paragraph, one after the other. */
  row: "{before} {next}",
} as const;
