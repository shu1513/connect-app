/**
 * A host changes the country she is based in (the area "country",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h; plans/83-a-host-changes-her-country.md): the
 * small form under "Based in" on the website's Hosting page and on the apps' profile screen, a move to another
 * country while it is under way, and what each step answers with.
 *
 * Not here: "Based in: …", "Choose my country", "Choose" and "Not yet" (the area "host-profile",
 * ./host-profile-words.ts); what she reads BEFORE she presses, which she goes ahead on (the area "country-terms",
 * which only the server says); what a step is refused with (the area "country-refusals"); the note about her
 * project, which the phone stores do not allow in the apps; the message and the email after a move.
 *
 * What goes into a blank: `{app}`, the app's name; a country's name, in the sentence's language. In English a
 * country that takes "the" inside a sentence has it ("the United Kingdom") where it stands in running words, and
 * not where it stands in brackets or after "says".
 *
 * Sentences only. In this folder, importing nothing, because the phone app reads it too.
 */
export const COUNTRY_CHANGE_WORDS = {
  // A wrong pick, while nobody has asked her for a call or paid her (plans/83, part 1).
  /** The line that opens the form, and the form's button: one sentence, so that the two read alike in every language (the apps tell a wrong pick from a move by it). */
  change: "Change my country",
  label: "The country I am based in",
  /** In place of the form, once someone has asked her for a call or paid her and she cannot start a move either. */
  fixed: "(to change it, write to support)",
  /** `{country}`: the country in running words, "the United Kingdom". */
  changed: "Your country is now {country}.",
  /** For a host who had started payout setup. The website's button stands under it. */
  changedSetUp: 'Your country is now {country}. Your payout setup starts again for it: press "Set up payouts" below.',
  /** The same in the phone apps, which have no "below": their payout setup is a step of "Getting started". */
  changedSetUpApp: 'Your country is now {country}. Your payout setup starts again for it, under "Getting started".',
  /**
   * A host with no payout account for whom we hold earnings, or to whom a payment is on its way (plans/83, part 3,
   * piece 3c): into one of the six countries only once she has a payout account where she is. `{countries}`: the
   * six in a row, the last two joined by `orLast`.
   */
  payoutsFirst: "{app} holds earnings for you, or a payment to you is on its way. Before you can change to {countries}, set up payouts for the country you are in now.",
  /**
   * The last two of several countries of which one is meant: "… New Zealand or Singapore". The countries before
   * them are joined as every list is (the area "lists", ./list-words.ts).
   */
  orLast: "{first} or {last}",

  // A host who has customers and money moves to another country (plans/83, part 2).
  moveOpen: "I have moved to another country",
  moveLabel: "The country I live in now",
  moveButton: "Start my move",
  goOn: "Continue at Stripe",
  cancel: "Cancel the move",
  cancelled: "Your move was cancelled. Nothing was changed.",
  /** After a press that started a move, when Stripe's form could not be opened in the same step. */
  started: 'Your move has started. Press "Continue at Stripe" to fill in Stripe\'s form.',
  /** While a move is under way. `{to}`: in running words; `{from}`: as her page says it, "United Kingdom". */
  underWay:
    "You are moving to {to}. Stripe checks your new payout account there. Until Stripe has finished, nothing changes: your page says {from}, you can be booked as before, and your earnings go to the payout account you have now. That account stays open after the switch.",
  waiting: "Stripe has not finished checking your new payout account. Nothing has changed yet. Look at this page again later, or continue at Stripe if it still needs something from you.",
  notChecked: "We could not ask Stripe about your new payout account just now. Nothing has changed. Please try again in a minute.",
  /**
   * What she is told on her page when the switch is made. Four readings, by how hosts are paid where she left and
   * where she is now: between two countries where we charge the customer and send her share; into one of the six,
   * where the card is charged in her name; out of one of them; and from one of the six into another. `{country}`:
   * where she is now, in running words; `{from}`: the country she left, in brackets.
   */
  switched: "Your country is now {country}. From now on your earnings go to your new payout account. Your earlier payout account stays open: money you collected before is paid to its bank, and a refund after collecting is taken back from it.",
  switchedToOwnName:
    'Your country is now {country}. From now on your customers\' cards are charged in your name, and your earnings land in your new Stripe account. Your earlier payout account ({from}) stays open: what you earned before the move is still sent to it when you press "Collect earnings", and a refund after collecting is taken back from it.',
  switchedFromOwnName:
    'Your country is now {country}. From now on {app} holds your earnings and sends them to your new payout account when you collect them. Your earlier Stripe account ({from}) stays open: what you earned before the move is still in it, and "Collect earnings" pays it to its bank.',
  switchedBetweenOwnNames:
    'Your country is now {country}. From now on your customers\' cards are charged in your name, and your earnings land in your new Stripe account. Your earlier Stripe account ({from}) stays open: what you earned before the move is still in it, and "Collect earnings" pays it to its bank.',

  // Said by the phone apps only.
  /** The first sentence of the question before a change of country is sent: the country she picked, as the list names it. */
  sureCountry: "Your new country: {country}.",
  /** Where a server from before plans/83 says nothing about changing a country. */
  onWebsite: "A wrong country can be changed on the {app} website, until your first request or booking.",
} as const;

export type CountryChangeWords = typeof COUNTRY_CHANGE_WORDS;
