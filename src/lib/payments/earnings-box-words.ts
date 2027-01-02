/**
 * "Earnings", in sentences (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i): the earnings box
 * on the website's Hosting page and the apps' screen "Earnings", which is sent the same sentences through the
 * door. Two areas:
 *
 * - "earnings" (`EARNINGS_BOX_WORDS`): the box's own labels and the names of its lines.
 * - "earnings-terms" (`EARNINGS_TERMS`): what states when and how she is paid, what waits and why, what a press of
 *   "Collect earnings" does and costs, and what her last collection did. She relies on these, and she agrees to
 *   the payout fee by pressing the button, so they are an area of their own that a round of translating
 *   can leave out until a lawyer has read them (part 3, rule 3).
 *
 * Only the server says them: the apps carry neither area, and are sent each sentence filled in.
 *
 * Not here, on purpose:
 * - the heading "Earnings" and "My payout account": the area "hosting" has them (a sentence
 *   stands once); "Not now" is the area "app"'s;
 * - what a collection is refused with: the area "earnings-refusals" (./collect-refusals.ts);
 * - money that the phone apps never name: the area "earnings-web" (./earnings-web-words.ts), which no file of
 *   the apps' door reads. The test of this file reads this very file for those names and must find none, so
 *   nothing of that kind is written here, in a note either;
 * - the fee's own sentences inside the rules ("The fee is 4.9% plus 30 cents per paid call: …"): the area
 *   "fee-terms" (./fee-terms.ts); the name of the fold the rules stand behind, "Fees and how I am paid": the area
 *   "payouts" (a sentence stands once);
 * - money she owes back and her bank disputes, listed under the box: part 4 of the plan;
 * - the email about a payment her bank sent back: the areas "payout-email" and "payout-email-terms"
 *   (./payout-email-words.ts), written in the language of the host who receives it.
 *
 * What goes into a blank: an amount as it is written everywhere ("$29.36", "$56.16 (A$84.93)"); `{app}`, the
 * app's name; a country's name. "<when></when>": a moment, which the website's reader's own browser writes, and
 * the door writes out for the time zone of her account. "<b>…</b>": words the box stresses.
 *
 * Sentences only, and no imports. The functions that pick and fill one are in ./earnings-lines.ts.
 */
export const EARNINGS_BOX_WORDS = {
  // What is ready, with what it is made of.
  ready: "<b>Ready to collect: {amount}</b>",
  /** `{things}`: the pieces below, said in a row as a list is ("2 calls, expired member time and other earnings"). */
  readyFrom: "<b>Ready to collect: {amount}</b> (from {things})",
  /** What the amount that is ready is made of. Each stands after "from" in the sentence above. */
  from: {
    /** Calls, not payments: a call that was made longer counts once. */
    calls: "{calls, plural, one {# call} other {# calls}}",
    expired: "expired member time",
    /** For a host who is paid in the host's own name: a member's whole month is one earning (plans/78, piece 5c). */
    months: "member months",
    /** In the apps: everything they do not name. */
    other: "other earnings",
  },

  // What is not ready yet: the total, and under it one line for each payment.
  waiting: "<b>Not ready yet: {amount}</b>",
  /** The same on the website, where the list can be folded shut under it. */
  waitingFrom: "<b>Not ready yet: {amount}</b> (from {payments, plural, one {# payment} other {# payments}}; the reason is beside each)",
  /**
   * One line: what the money is for, its amount, and why it is not ready. `<what></what>` is one of the names
   * below; `<why></why>` one of the reasons of the area "earnings-terms".
   */
  line: "<what></what>, {amount}: <why></why>",
  call: "Call on <when></when>",
  /** The payment for time added during a call. */
  callAdded: "Call on <when></when> (added time)",
  expired: "Expired member time",
  /** `<when></when>`: the moment the month ends. */
  expiredTo: "Expired member time, month to <when></when>",
  month: "A member's month",
  monthTo: "A member's month, month to <when></when>",
  /** In the apps: one line for everything they do not name. */
  other: "Other earnings",

  /** Before what her last collection did. `<when></when>`: the moment it was accepted. */
  lastHead: "My last collection, on <when></when>:",

  // What only the apps' screen says.
  statement: "Your yearly statement is on the website.",
  /** The button that folds a long list of what is not ready yet. */
  showAll: "Show all {lines, plural, one {# line} other {# lines}}",
  hideList: "Hide the list",
} as const;
export type EarningsBoxWords = typeof EARNINGS_BOX_WORDS;

export const EARNINGS_TERMS = {
  /**
   * The rules, folded behind one button, one sentence a line. Then follow the fee's own lines (the area "fee-terms").
   * A host who is paid through the site's own account reads the first two.
   */
  rules: {
    ready: "The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request.",
    /**
     * In place of the line above, with the two lines after it, for a host who is paid in the host's own name
     * (plans/78, piece 2d): the money is in that host's own Stripe account from the moment the call is paid, and
     * Stripe makes it available there some days later.
     */
    readyOwnAccount: "The money for a call is ready 24 hours after it ends, or later if the guest has not paid yet or until you have answered a refund request, and not before Stripe has made it available in your Stripe account.",
    stripeDays: "That takes Stripe some days; the day is shown beside each payment that waits for it.",
    memberMonth: "The money for a member's month is ready one day after the month ends at the earliest; its fee is taken once, on the month's payment.",
  },
  /** After the rules, for a host outside the United States who is paid through the site's own account. */
  rulesAbroad: "Your earnings are counted in US dollars. When you collect, Stripe turns them into your own money at its exchange rate of that moment, and pays your bank. What that exchange costs is in Stripe's rate.",
  /** In its place for a host who is paid in the host's own name (plans/78, piece 2d). */
  rulesOwnAccount:
    "The guest pays in US dollars. When a call is paid, Stripe turns your share into your own money at its exchange rate of that moment and keeps it in your own Stripe account until you collect. So each amount here is in US dollars and, in brackets, in your own money as it stands in your Stripe account. Stripe does not keep money there for more than 90 days: once earnings have waited there for 75 days, we have what is ready paid to your bank ourselves, less the usual payout fee.",
  /**
   * In its place for a host whose price is in her own money (plans/182, part 9): nothing is exchanged, and every
   * amount is written once.
   */
  rulesOwnMoney:
    "The guest pays in your own money, and it is kept in your own Stripe account until you collect. Stripe does not keep money there for more than 90 days: once earnings have waited there for 75 days, we have what is ready paid to your bank ourselves, less the usual payout fee.",
  /**
   * How long until the money is in her bank (plans/209-paid-automatically-every-week.md, part A; the founder,
   * 1 January 2027: the 7 to 14 days "should be dynamic, only first payment gets it", and every sentence about
   * waiting names a time). Each is two sentences: `first` until the first payment to her payout account is 14
   * days old (`stillFirstPayment`, ./rules.ts), `later` after that. The times are Stripe's own words
   * (docs.stripe.com/payouts).
   *
   * For a host in the United States, with the rules.
   */
  afterHome: {
    first: "Stripe then pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days.",
    later: "Stripe then pays your bank, typically in 1 to 4 business days.",
  },
  // Under the box. A host abroad who is paid through the site's own account, in US dollars (Hungary).
  afterAbroad: {
    first:
      "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days. Your Stripe dashboard shows what arrived and when it is paid.",
    later: "The amounts here are in US dollars, as we send them. Stripe turns them into your own money and pays your bank, typically in 1 to 4 business days; your Stripe dashboard shows what arrived and when it is paid.",
  },
  // A host who is paid from her own Stripe account.
  afterOwnAccount: {
    first: "Stripe pays your bank from your own Stripe account, in your own money. Your very first payment typically takes 7 to 14 days. After that, 1 to 4 business days.",
    later: "Stripe pays your bank from your own Stripe account, in your own money, typically in 1 to 4 business days.",
  },

  // Why she cannot collect right now. One of these at most is said.
  tooLittle: "That is not more than the 25-cent payout fee, so there is nothing to collect yet.",
  /** The same for earnings in her own money (plans/182, decision 9), where the charge grows with the amount: it names no amount. */
  tooLittleForCharge: "That is not more than the payout fee, so there is nothing to collect yet.",
  /** On the website, where the box stands in the row "Earnings". */
  payoutNotReady: "Your payout account at Stripe is not ready yet (see above). Once it is, you can collect this.",
  /** In the apps. */
  payoutNotReadyApp: "Your payout account at Stripe is not ready yet. Once it is, you can collect this.",

  // Beside the button: what a press sends, each amount written out ("$29.36"). She accepts the charge by pressing.
  collect: "{sent} to your Stripe account after the {charge} payout fee.",
  /** What Stripe does next is said for a host abroad only, where the money changes. */
  collectAbroad: "{sent} to your Stripe account after the {charge} payout fee. Stripe then pays your bank in your own money, at its exchange rate of that moment.",
  /**
   * For a host who is paid in the host's own name (plans/78, piece 2d): her money is in her own Stripe account, in
   * her own money. The charge is 25 US cents and is taken there in her money, so its amount in her money is
   * "about" until it is taken. `{ready}`: "$56.16 (A$84.93)"; `{chargeOwn}`: "A$0.38"; `{paidOwn}`: "A$84.55".
   */
  collectOwnAccount: "{ready}, less the {charge} payout fee (about {chargeOwn}): about {paidOwn} will be paid to your bank from your own Stripe account.",
  /**
   * For a host whose payments are in her own money (plans/182, decision 9): the charge is counted in that money,
   * so she reads the exact amounts before she confirms. `{ready}`: "A$76.78"; `{charge}`: "A$0.45"; `{paid}`: "A$76.33".
   */
  collectOwnMoney: "{ready}, less the {charge} payout fee: {paid} will be paid to your bank from your own Stripe account.",
  /** After it, when money is missing in her Stripe account after a take-back: `{paid}` above is then less by `{kept}`, as the press pays it. */
  collectOwnMoneyKept: "A further {kept} of these earnings covers money that was taken back from your Stripe account.",
  /**
   * For a host who changed her country and has earnings ready in more than one place (plan 83, part 3, piece 3b):
   * one more sentence beside the button. This collection pays from her own Stripe account in `{country}`.
   */
  onePlaceOwnAccount: "Since you changed your country, your earnings are in more than one place. This collection takes only the earnings in your own Stripe account in {country}. You can collect the rest separately.",
  /** The same when this collection sends what the site holds for her. */
  onePlaceHeld: "Since you changed your country, your earnings are in more than one place. This collection takes only the earnings that {app} holds for you. You can collect the rest separately.",
  collectButton: "Collect earnings",
  /** The question where what she gets is not known to the cent (a host paid in her own name, whose amount Stripe converts), and its "yes" in the apps. */
  sure: "Are you sure?",
  yes: "Yes: Collect earnings",
  /** The question a press is answered with, on the website and in the apps, where what she gets is known to the cent (plans/186): in the box itself, with its two answers. */
  ask: "Collect {amount}?",
  askYes: "Yes, collect",
  askCancel: "Cancel",

  /** Why a line is not ready, beside its amount: each stands after the colon of a line (the area "earnings"). */
  reasons: {
    readyOn: "ready on <when></when>",
    refundOnItsWay: "a refund is on its way",
    request: "waiting for your answer to a refund request",
    answerApplying: "your answer to a refund request is being applied",
    beingSent: "being checked with Stripe",
    disputeOpen: "the guest's bank is disputing this charge",
    disputeLost: "the guest's bank decided for the guest on this charge",
    notYet: "not ready yet",
    // A payment made in the host's name whose money Stripe has not made available yet (plans/78, piece 2d).
    atStripeFrom: "Stripe makes this money available on <when></when>",
    atStripe: "waiting for Stripe to make this money available",
    /** Only on the website: the site itself holds a share back. */
    heldByApp: "held back by {app} for now",
  },

  /**
   * What her last collection really did, in whole sentences said one after the other. Only what is known: what
   * Stripe confirmed is "sent", what has no clear answer is "being checked", and what did not go "was not sent
   * in this collection", without a reason the record may not hold.
   */
  last: {
    sent: "{sent} sent to your Stripe payout account.",
    sentAfterCharge: "{sent} sent to your Stripe payout account, after the {charge} payout fee.",
    nothingConfirmed: "Nothing is confirmed as sent yet.",
    nothingSent: "Nothing was sent, and no payout fee was taken.",
    // Paid from her own Stripe account (plans/78, piece 2d): what her bank gets, in her own money, and the same in dollars.
    paidOwn: "{paid} paid to your bank from your own Stripe account ({sent}).",
    paidOwnAfterCharge: "{paid} paid to your bank from your own Stripe account ({sent}, after the {charge} payout fee).",
    // Money had been taken back from her Stripe account before (plans/78, part 3a): these earnings covered it first.
    paidOwnPart: "{paid} paid to your bank from your own Stripe account.",
    paidOwnPartAfterCharge: "{paid} paid to your bank from your own Stripe account, after the {charge} payout fee.",
    furtherKept: "A further {kept} of these earnings covered money that had been taken back from your Stripe account.",
    /** The dollars of both parts together, said only once every share of the collection has its answer. */
    together: "Together that is {amount}.",
    nothingToBank: "Nothing went to your bank this time: {kept} of these earnings covered money that had been taken back from your Stripe account.",
    nothingToBankAfterCharge: "Nothing went to your bank this time: {kept} of these earnings covered money that had been taken back from your Stripe account, after the {charge} payout fee.",
    thatIs: "That is {amount}.",
    /** Her bank sent the payment back (plans/78, piece 3c). `{amount}`: in her own money. */
    cameBack: "Your bank sent the {amount} back: the payment could not be delivered, and the money is in your Stripe account again. Please check your bank details at Stripe. We try the payment again by ourselves, about once a day.",
    checking: "{amount} is being checked.",
    /** The same for a collection she started herself. One the site started needs no "do not press again": she did not press. */
    checkingNoPress: "{amount} is being checked. You do not need to press again.",
    /** A share that only carries the charge: nothing of it is being checked in cents, and the charge is not known yet. */
    chargeChecking: "The payout fee of {amount} is still being checked.",
    notSent: "{amount} was not sent in this collection.",
    // After a collection the site started for her by itself.
    /** She had given no sign of life for 90 days (plans/79). */
    startedByApp: "{app} started this one by itself, because you had not used your account for 90 days.",
    /** Money had waited in her own Stripe account (plans/78, piece 2e). */
    startedByAppOwnAccount: "{app} started this one by itself, because earnings had waited in your Stripe account for {days, plural, one {# day} other {# days}}.",
  },

  // What a press answers.
  /** On the website. "Earnings" is the name of that row of the Hosting page. */
  accepted: 'Your collection was accepted. What was sent is shown under "Earnings".',
  acceptedApp: "Your collection was accepted. What was sent is shown below.",
  /** A press that was refused was refused before anything was accepted. `{refusal}`: the whole sentence it was refused with. */
  refused: "{refusal} Nothing was sent and no payout fee was taken.",
  notConfirmed: 'We could not confirm what happened. Look under "Earnings": if a collection is shown there, it was made and you do not need to press again.',
  /** An older collection on the screen proves nothing about this press, so the sentence points at the moment of the last one. */
  notConfirmedApp: 'We could not confirm what happened. Look at the time of "My last collection" below: if it is from just now, your collection was made and you do not need to press again.',
} as const;
export type EarningsTerms = typeof EARNINGS_TERMS;
