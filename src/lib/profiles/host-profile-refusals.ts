/**
 * What the server refuses with when a host saves her profile, her price, her cancelling rule or who can ask her,
 * hides her page, or types a handle (the area "host-profile-refusals",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3d; part 2, rule 3). Each is thrown as a
 * `ProfileError` that knows its sentence (./profiles.ts; the rules in ./handles.ts, ./languages.ts and
 * src/lib/payments/pricing.ts hand back a refusal), or said by the step that read the form; the page or the phone
 * apps' door that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own: only areas whose names end in "-refusals" are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * Not here: what applying to host is refused with (the tick, "business or private", the country), and "You do not
 * have a host profile yet." and "Your account cannot do this at the moment.", which every step of the Hosting page
 * shares (the area "hosting-refusals", ./hosting-refusals.ts: a sentence stands once); and what only
 * the founder reads on his own pages (a top price of one host's own, a decision on a profile), which stays
 * English where it is thrown.
 *
 * Sentences only. It imports nothing: the rule files that read it are plain logic.
 */
export const HOST_PROFILE_REFUSALS = {
  // Her name and her "about" text.
  nameLength: "Your display name must be {min} to {max, plural, one {# character} other {# characters}} long.",
  /** Said to a host who typed "@" into her display name. */
  nameNoAt: 'Your display name cannot contain "@". Your social media accounts are shown with it once you connect them.',
  aboutLength: 'The "about" text can be up to {max, plural, one {# character} other {# characters}}.',

  // Her price. `{amount}`: money as it is written everywhere, "$1.00".
  priceWhole: "The price must be a whole number of cents.",
  // (Said per hour, as she types it: plans/194, part 2. The same two sentences stand under her field as a red line
  // while she types, home/host-profile-words.ts `priceAtLeast` and `topPrice`; a test holds them together.)
  priceAtLeast: "Your price must be at least {amount} per hour.",
  priceUpTo: "Your price can be up to {amount} per hour.",
  /** The money of her price (plans/182): one her country does not have, or a change after her first request, member or thank-you. */
  priceCurrency: "The currency of your price cannot be changed.",
  /** Someone who applies sent her price in another money than the one of the country she picked (a browser without scripts, a page open since before the founder's switch changed): the form is back with that country's money. */
  priceCurrencyOfCountry: "The currency of your price follows your country. Please type your price again.",
  /** A regular price is never below what a member pays (plans/123). */
  priceUnderMembers: "Your regular price cannot be lower than your member price ({amount} per 15 minutes). Lower the member price first. Your regular price can follow when the months at the old price have ended.",

  // Her handle: the short address of her page.
  handleLength: "A handle must be {min} to {max, plural, one {# character} other {# characters}} long.",
  handleLetters: "A handle can only use the letters a to z, numbers, and single underscores between them.",
  handleTooFew: "A handle needs at least {min, plural, one {# letter or number} other {# letters or numbers}}.",
  /** Taken, blocked and look-alike handles all get the same answer. */
  handleTaken: "That handle is not available.",
  /** What the website's form itself will not let a person send, said to the phone apps. */
  handleAsTyped: "A handle is 3 to 30 letters, numbers and underscores.",

  // The languages she can hold a call in.
  languagesNone: "Choose at least one language you can hold a call in.",
  languagesTooMany: "Choose up to {most, plural, one {# language} other {# languages}}.",
  languagesUnknown: "Choose your languages from the list.",

  // Saving at all.
  /** A step that came without the plain yes or no, or the value, it needs. */
  somethingMissing: "Something was missing. Nothing was changed. Please try again.",
  cancelRuleChoose: "Choose one of the listed cancelling rules.",
} as const;
