/**
 * What a change of country and a move to another country are refused with (the area "country-refusals",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h). Each is thrown as a `ProfileError` made from
 * its entry here, so that whoever catches it can say it in the reader's language (`countryRefusalSaid` in
 * ./country-said.ts, which also writes a country's name in that language).
 *
 * Not here, because they stand in the area "hosting-refusals" already (a sentence stands once): a country that is
 * not on the list ("Choose the country you are based in from the list. …") and a step taken without a host
 * profile ("You do not have a host profile yet.").
 *
 * Two of them are also read on a screen as they are: `owes` beside "Based in" for a host who cannot start a move
 * now, and `noMove` after "Cancel the move" when none was under way.
 *
 * `{app}`: the app's name. `{country}`: a country in running words, "the United Kingdom". `{countries}`: the six
 * countries of plans/78, joined by "or". Sentences only. Only the server says them.
 */
export const COUNTRY_REFUSALS = {
  same: "That is already the country on your profile. Nothing was changed.",
  tooLate: "Someone has asked you for a call or paid you in the meantime, so your country can no longer be changed at once. Nothing was changed. Look at your Hosting page again: you can start a move there.",
  /** Said to a host who starts a second move while one is under way. */
  moveAlready: "You have already started a move to {country}. Finish it or cancel it first. Nothing was changed.",
  noMove: "No move is under way. Nothing was changed.",
  owes: "You cannot change your country while you owe money back or a customer's bank dispute is open. Once that is settled, you can.",
  /** A host with no payout account for whom we hold earnings presses for one of the six countries. */
  payoutsFirst: "{app} holds earnings for you, or a payment to you is on its way. Before you can change to {countries}, set up payouts for the country you are in now. Nothing was changed.",
  /** Her new country cannot be paid in the money of her price, and no price in US dollars came with the change (plans/182, part 11). */
  // (Until plans/189 it said "in US dollars". The new price is in the money the new country brings: pounds for London, US
  // dollars for Japan or Hungary. So the sentence names no money; the field she fills in does.)
  priceNeeded: "Enter your price for your new country.",
} as const;
