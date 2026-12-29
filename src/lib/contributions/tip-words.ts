/**
 * The tip after a call, as the website says it (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2p): the box that asks the customer of a call, the small link that opens it, the sentence of the box before a
 * large one, and the line of a tip on the call's results, as its customer and as its host read it.
 *
 * **Only the website says these.** The phone stores do not allow a tip in the apps, so this file lives beside the
 * tip's rules and not in src/lib/home (the folder the apps' bundler reads), its area, "tip", is not one the apps
 * carry, and no file of the door for the phone apps reads it (./tip-words.test.ts holds all three).
 *
 * The box invites with "thank-you", not "tip" (the founder, 23 December 2026); the line of a tip that was given,
 * like the records and the terms, says "tip". Each sentence is the English it was before it moved here.
 *
 * What a person agrees to before the card step is an area of its own (./tip-terms-words.ts), and so is what the
 * server refuses a tip with (./tip-refusals.ts).
 *
 * What goes into a blank: a person's name, the app's name, an amount of money ("$5.00"; money reads the same in
 * every language), a percent as a number. "<when></when>": a moment the reader's own browser writes in its own
 * time zone. `row` puts two sentences one after the other in a paragraph, as the reader's language writes that.
 *
 * Sentences only. The functions that pick and fill one are in ./tip-box.ts and ./tip-rules.ts.
 */
export const TIP_WORDS = {
  // The box that asks, right under the stars.
  askTitle: "Send {host} a thank-you",
  youPay: "You pay exactly the amount you pick.",
  /** One amount the box offers after a call of $50.00 or more: "10% ($12.00)". After a cheaper call an amount stands alone. */
  percentChoice: "{percent}% ({amount})",
  /** Over the field for an amount of one's own. `smallest`, `largest`: "$2", "$500". */
  other: "Or another amount, in dollars (from {smallest} to {largest})",
  /** The same after a call in a money that is no dollar (plans/189). `money`: "euros", "Swedish kronor". */
  otherIn: "Or another amount, in {money} (from {smallest} to {largest})",
  /** Beside the box's button (which reads "Continue", the sign-in area's word). */
  nextPage: "The next page shows the payment fee and what {host} receives, before anything is paid.",
  /** The same for a tip whose payment processing fee follows the card (plans/182, decision 12). */
  nextPageByCard: "The card step shows the payment processing fee and what {host} receives, before anything is paid.",
  /** The small link in the box's place, for someone who has not rated the call: it opens the box. */
  link: "Send a thank-you",
  /** The box before the card step of a thank-you of $100.00 or more. */
  sure: "You are sending {host} a thank-you of {amount}.",

  // The line of a tip on the call's results, as its customer reads it.
  mine: "My tip for {host}: {amount}",
  waitsForCard: "It waits for your card. Nothing is held yet.",
  notThrough: "The payment did not go through. Nothing has been charged.",
  /**
   * A held tip, in three sentences of one paragraph. Between these two stands the sentence about the payment fee
   * and what the host receives, which is one of the terms the person agreed to (`feeOut` in ./tip-terms-words.ts):
   * it is said once, there, and not a second time here.
   */
  heldOnCard: "{amount} is held on your card.",
  takenOn: "The money is taken on <when></when>. Until then you can cancel it, and nothing is charged.",
  cancelling: "We are cancelling it. Its own page says so once that is done.",
  /** Cancelled after a hold had been in place. */
  cancelledHeld: "It was cancelled. The hold was let go, and nothing was charged.",
  cancelled: "It was cancelled. Nothing was charged.",
  /** For the customer and for the host alike. */
  problem: "Something about this payment needs a look by {app}. Nothing more happens to it until then.",
  /** The first sentence about a tip whose money was taken; one of the next four follows it. */
  taken: "{amount} was taken on <when></when>.",
  takenProblem: "Something about this payment needs a look by {app}.",
  takenCancelled: "It had been cancelled, so all of it goes back to your card.",
  feeAndReceives: "A payment fee of {fee} came out of it, and {host} receives {reaches}.",
  /** In place of the sentence before, once something of it went back or the bank disputed it. */
  feeCameOut: "A payment fee of {fee} came out of it.",
  paidBack: "{amount} of it was paid back to your card.",
  onItsWay: "{amount} is on its way back to your card.",
  /** The link to the tip's own page: at the card step, while it is held, and after. */
  toCardStep: "Go to the card step",
  seeOrCancel: "See my tip, or cancel it",
  see: "See my tip",
  /** Two sentences of one paragraph, one after the other. With more, `before` is the paragraph so far. */
  row: "{before} {next}",

  // The same line, as the host of the call reads it.
  hostTitle: "A tip of {amount} from {customer}",
  hostHeld: "It is held on the customer's card and taken on <when></when>. Until then they can cancel it, and you can let it go. A payment fee of {fee} comes out of it, and {reaches} is yours.",
  hostCancelling: "It is being cancelled. This page says so once that is done.",
  hostCancelled: "It was cancelled before the money was taken. Nothing was charged.",
  /** The first sentence about a tip whose money was taken; her share and what became of it follow. */
  hostTaken: "The money was taken on <when></when>.",
  hostShare: "My share: {amount}.",
  /** Her share was collected: by herself, in a country where the card is charged in her own name. */
  collected: "{amount} was collected.",
  collectedAfter: "{amount} was collected, after {charge} of the payout fee.",
  sent: "{amount} was sent to you.",
  sentAfter: "{amount} was sent to you, after {charge} of the payout fee.",
  among: "It is among your earnings; the earliest day to collect it is <when></when>.",
  hostProblem: "Something about this payment needs a look by {app}. Nothing has been written for you yet.",
  hostTakenCancelled: "It had been cancelled before, so all of it goes back to the customer.",
  backToCustomer: "{amount} was paid back to the customer.",
  onWayToCustomer: "{amount} is on its way back to the customer.",
  disputed: "The customer's bank has disputed this charge. Nothing can be collected or refunded from it for now.",
  /** Her two steps: letting a held tip go, and giving back all or part of a taken one. */
  letGo: "Let it go",
  letGoNote: "Nothing is charged to the customer, and it costs nobody anything.",
  giveBack: "Give back, in dollars",
  /** The same for a tip in Australian dollars (plans/182, part 10). */
  giveBackAud: "Give back, in Australian dollars",
  /** The same for a tip in any other money of a host's country (plans/189): `{money}` is "euros". */
  giveBackOwn: "Give back, in {money}",
  refund: "Refund",
  refundNote: "The customer paid {amount} (the tip; its payment fee came out of it). What you give back goes to their card, and your share gets smaller in the same proportion.",
  collectedOnly: "You have collected this tip, so only {app} can refund it now. If {app} does, you owe your share of it back.",
} as const;
