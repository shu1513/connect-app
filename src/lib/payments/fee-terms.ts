/**
 * The fee wording a host reads (the area "fee-terms", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece
 * 3h; part 3, rule 3): what she is charged for a paid call, worked out for her price, and in which money and when
 * she is paid. She applies, saves a price and picks a country under these sentences, so they are an area of their
 * own that a round of translating can leave out until a lawyer has read it. The Host Agreement itself, which says
 * the fee, stays English.
 *
 * Only the server says them: the website's Hosting page, and the door for the phone apps, which never carry this
 * area.
 *
 * Each reading is one whole sentence. Where the old wording glued pieces ("plus 30 cents", "from outside …",
 * "whatever card the customer pays with"), every outcome is written out. What goes into a blank:
 * - `{app}`: the app's name.
 * - A percentage: its number as the sentence's language writes it ("4.9"); the sign "%" is the sentence's own.
 * - `{cents}`, `{days}`: a count.
 * - `{price}`, `{share}`, `{hostingFee}`, `{stripeFee}`: money as it is written everywhere ("$18.72").
 * - `{home}`, `{country}`: a country's name, in the sentence's language ("the United States" in English).
 * - `{currency}`: the name of her money ("the euro" in English).
 *
 * The two fees keep the founder's names (21 December 2026): "{app}'s fee for hosting" and Stripe's "payment
 * processing fee".
 *
 * Sentences only. The functions that pick and fill one are in ./fee-parts.ts, ./pay-way.ts and
 * src/lib/profiles/currency-words.ts; who asks for them in a reader's language is ./fee-said.ts.
 */
export const FEE_TERMS = {
  /**
   * The fee in words, behind "Fees and how I am paid". The first sentence has four readings: with Stripe's fixed
   * amount or without, and for a country where every card costs the same.
   */
  rule: {
    fixed:
      "The fee is {percent}% plus {cents, plural, one {# cent} other {# cents}} per paid call: {app}'s fee for hosting is {hosting}%, and the payment company, Stripe, has a payment processing fee of {stripe}% plus {cents, plural, one {# cent} other {# cents}}.",
    fixedAnyCard:
      "The fee is {percent}% plus {cents, plural, one {# cent} other {# cents}} per paid call, whatever card the customer pays with: {app}'s fee for hosting is {hosting}%, and the payment company, Stripe, has a payment processing fee of {stripe}% plus {cents, plural, one {# cent} other {# cents}}.",
    /**
     * The same where the fixed amount is not counted in cents (plans/189: pence, kronor, koruna …): `{amount}` is it
     * as written, "€0.25", "SEK 1.80".
     */
    fixedAmount:
      "The fee is {percent}% plus {amount} per paid call: {app}'s fee for hosting is {hosting}%, and the payment company, Stripe, has a payment processing fee of {stripe}% plus {amount}.",
    plain: "The fee is {percent}% per paid call: {app}'s fee for hosting is {hosting}%, and the payment company, Stripe, has a payment processing fee of {stripe}%.",
    plainAnyCard:
      "The fee is {percent}% per paid call, whatever card the customer pays with: {app}'s fee for hosting is {hosting}%, and the payment company, Stripe, has a payment processing fee of {stripe}%.",
    /** For a host who is paid in her own name (plans/78). */
    exchange: "Stripe's fee includes its 2% for turning dollars into your own money.",
    /** `{more}`: how much more such a card costs. */
    cardOutside: "A card from outside {home} costs another {more}%.",
    /** Gibraltar: two kinds of card cost more. */
    cardsNearAndElsewhere: "A card from the European Economic Area costs another {near}%, and a card from anywhere else outside {home} another {far}%.",
    /** A host in the European Economic Area (plans/189): every card of the Area is a card from home, and a UK card costs less than a card from elsewhere. */
    cardsUkAndElsewhere: "A card from the United Kingdom costs another {near}%, and a card from anywhere else outside {home} another {far}%.",
    // The founder's sentence of 28 December 2026. It names the "payout fee", as her earnings box does just below this list, and says what it is
    // for. It does not say that Stripe charges 25 cents for each collection: Stripe charges for each payment to her bank ("0.25% + 25¢ per
    // payout sent"), a host in the United States is paid by Stripe once a business day however often she collects, and the app pays the 0.25%.
    collection: "In addition, a {cents}¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank.",
    /** Where Stripe's charge for a payment to a bank grows with the amount (plans/182, decision 9): `{percent}` of what is collected, and the fixed amount. */
    collectionWithPercent: "In addition, a payout fee of {percent}% plus {cents}¢ is taken each time you collect to cover Stripe's charges to send money to your bank.",
    /** The same in a money whose fixed amount is not counted in cents (plans/189): `{amount}` is "€0.10", "SEK 5.00". */
    collectionAmount: "In addition, a payout fee of {percent}% plus {amount} is taken each time you collect to cover Stripe's charges to send money to your bank.",
  },

  /**
   * The fee worked out for one price, under the price field: what she gets of a 15-minute call, then the two
   * parts with their rates and the total, then each kind of card that costs more. On the sign-up form it starts
   * with "For example".
   */
  example: {
    of: "Of a 15-minute call at {price} you get {share} ({percent}%).",
    ofHomeCard: "Of a 15-minute call at {price}, paid with a card from {home}, you get {share} ({percent}%).",
    forExample: "For example, of a 15-minute call at {price} you get {share} ({percent}%).",
    forExampleHomeCard: "For example, of a 15-minute call at {price}, paid with a card from {home}, you get {share} ({percent}%).",
    partsFixed:
      "{app}'s fee for hosting is {hostingFee} ({hosting}%), and the payment company, Stripe, has a payment processing fee of {stripeFee} ({stripe}% plus {cents, plural, one {# cent} other {# cents}}): {total}% in total.",
    /** The same with the fixed amount as written (plans/189): "(1.5% plus €0.25)". */
    partsFixedAmount: "{app}'s fee for hosting is {hostingFee} ({hosting}%), and the payment company, Stripe, has a payment processing fee of {stripeFee} ({stripe}% plus {amount}): {total}% in total.",
    partsPlain: "{app}'s fee for hosting is {hostingFee} ({hosting}%), and the payment company, Stripe, has a payment processing fee of {stripeFee} ({stripe}%): {total}% in total.",
    cardOutside: "With a card from outside {home}, Stripe's fee is {stripeFee} (another {more}% of the payment), so {total}% in total, and you get {share}.",
    cardNear: "With a card from the European Economic Area, Stripe's fee is {stripeFee} (another {more}% of the payment), so {total}% in total, and you get {share}.",
    /** For a host in the European Economic Area (plans/189), whose "near" card is a UK card. */
    cardNearUk: "With a card from the United Kingdom, Stripe's fee is {stripeFee} (another {more}% of the payment), so {total}% in total, and you get {share}.",
    cardElsewhere: "With a card from anywhere else, Stripe's fee is {stripeFee} (another {more}% of the payment), so {total}% in total, and you get {share}.",
  },

  /** The one line under the price field of a host who has a profile. It names the card where another card would leave her less. */
  short: "At {price} per 15 minutes you get {share}.",
  shortHomeCard: "At {price} per 15 minutes you get {share} with a card from {home}.",

  /**
   * The ONE line under the price field of someone who applies from a country whose hosts are paid in their own name
   * (plans/78, part 6; plans/189): what she gets of the price she typed, and why, with both cuts by their rates and
   * their amounts. The founder, 29 December 2026: "just a bit of our cut, the Stripe's cut, so the host knows";
   * "If a call costs 20 … Creator blvd's fee for hosting is 2% {add actual money amount here} … Stripe's payment
   * processing fee is 1.5% {add actual money amount here too}"; and never "the European Economic Area", which "is so
   * confusing for a normal human". So it names no kind of card.
   * `{price}`, `{share}`, `{hostingFee}` and `{stripeFee}` follow the field while she types (home/fee-line.ts).
   * Three readings, by Stripe's fixed amount: counted in cents, written out ("€0.25"), or none; it is "per call"
   * (the founder, the same day: 'should it be "plus €0.25 per call"?'), since it is taken once for a paid call
   * however long. `otherCards`: one short sentence more where some cards cost more, with the most any of them adds.
   */
  country: {
    lineCents: "If a 15-minute call costs {price}, you get {share}: {app}'s fee for hosting is {hosting}% ({hostingFee}) and Stripe's payment processing fee is {stripe}% plus {cents, plural, one {# cent} other {# cents}} per call ({stripeFee}).",
    lineAmount: "If a 15-minute call costs {price}, you get {share}: {app}'s fee for hosting is {hosting}% ({hostingFee}) and Stripe's payment processing fee is {stripe}% plus {amount} per call ({stripeFee}).",
    linePlain: "If a 15-minute call costs {price}, you get {share}: {app}'s fee for hosting is {hosting}% ({hostingFee}) and Stripe's payment processing fee is {stripe}% ({stripeFee}).",
    otherCards: "A card from another country can cost up to {more}% more.",
  },

  /**
   * The line for a host outside the United States: prices are typed in US dollars, and she is paid in her own money
   * (the founder's words of 4 December 2026). Stripe changes it when she collects, or, for a host who is paid in
   * her own name, when a call is paid. The two without a name are for a country whose money has none here.
   */
  currency: {
    collect: "You'll be paid in your own currency, {currency}. Stripe converts it at the rate on the day you collect.",
    callPaid: "You'll be paid in your own currency, {currency}. Stripe converts it at the rate on the day a call is paid.",
    collectUnnamed: "You'll be paid in your own currency. Stripe converts it at the rate on the day you collect.",
    callPaidUnnamed: "You'll be paid in your own currency. Stripe converts it at the rate on the day a call is paid.",
  },
} as const;

/** The area's sentences, in English or as handed out for a reader. */
export type FeeSentences = typeof FEE_TERMS;
