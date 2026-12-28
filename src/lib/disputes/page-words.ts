/**
 * A bank dispute's own page, in sentences (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h):
 * what the website tells the host herself on the page of one dispute and after a press of one of its two
 * buttons, and what the phone app says too (plans/45-phone-apps/16c-a-bank-disputes-page.md). One file, so that
 * the two cannot drift apart. Two areas:
 *
 * - "dispute" (`DISPUTE_WORDS`): the four facts, the bank's reason, where it stands, what was chosen and what
 *   became of the answer to the bank, the box of take-backs, and what the payment is called.
 * - "dispute-terms" (`DISPUTE_TERMS`): the choice itself, "Fight it" or "Give the money back", with what each
 *   means, until when she may choose, and what the dispute means for her money. Her first choice is saved and
 *   cannot be changed, so these are an area of their own that a round of translating can leave out until a
 *   lawyer has read them (part 4, rule 3). Only the server says them.
 *
 * Only the host's side is here. What the founder reads stays written in the website's page.
 *
 * Not here, on purpose:
 * - the name of the page itself and of the apps' screen: the area "dispute-titles"
 *   (src/lib/home/dispute-titles.ts), which the apps carry, because they say it before the server has answered;
 * - what a press of a button is refused with: the area "dispute-refusals" (./refusal-words.ts);
 * - what a payment is called that the phone apps never name: the area "dispute-web" (./web-words.ts), which no
 *   file of the apps' door reads. The test of this file reads this very file for those names and must find none,
 *   so nothing of that kind is written here, in a note either;
 * - "Not now" (the area "app") and "Something went wrong. Nothing was changed. Please try again." (the area
 *   "request-refusals"): a sentence stands once;
 * - the sentences about each take-back: ./owed-words.ts;
 * - the messages and emails about a dispute: part 5 (./words.ts, ./takeback-words.ts).
 *
 * What goes into a blank: `{app}`, the app's name; `{customer}`, the customer's name, or "the customer" where it
 * cannot be said; an amount as it is written everywhere ("$40.00"); `{supportEmail}`. "<when></when>": a moment.
 * Whoever shows it writes it out: on the page of one dispute and on the app's screens about a host's money, for
 * the time zone saved on the reader's account (plans/58-one-time-zone-on-a-screen.md); on the apps' home screen,
 * the phone itself. "<what></what>": what the payment is called, one of the names under `what`. "<mail>…</mail>":
 * the address, which the website makes a link. "<earnings>…</earnings>": the word that leads to her earnings.
 *
 * Sentences only, and no imports. The functions that pick and fill one are in ./page-lines.ts.
 */
export const DISPUTE_WORDS = {
  /** The page's title for a bank's mere question. (A dispute's own title is the area "dispute-titles".) */
  questionTitle: "A bank's question about a payment",

  // The opening sentence: whose bank, and what the payment was for.
  openingQuestion: "{customer}'s bank has asked about <what></what>.",
  openingDispute: "{customer}'s bank has opened a dispute over <what></what>.",

  /**
   * What the payment is called, as its host calls it. Each stands in the place of "<what></what>" in the opening
   * sentence above and in the sentences about a take-back (./owed-words.ts). `<when></when>`: when the call began.
   */
  what: {
    call: "the payment for your call with {customer} on <when></when>",
    callAdded: "the payment for your call with {customer} on <when></when> (the time added during the call)",
    month: "a payment for {customer}'s membership with you (month {number})",
    /** A payment the code cannot name. */
    payment: "a payment",
  },

  // The four facts in the box at the top.
  amount: "Amount",
  reason: "The bank's reason",
  opened: "Opened",
  where: "Where it stands",

  /** The bank's reason, beside its label: each stands alone, and begins with a small letter as it always did. */
  reasons: {
    fraudulent: "the cardholder says they did not make this payment",
    unrecognized: "the cardholder does not recognise this payment",
    product_not_received: "the cardholder says they did not get what they paid for",
    product_unacceptable: "the cardholder says it was not what was promised",
    subscription_canceled: "the cardholder says they had cancelled",
    duplicate: "the cardholder says they were charged twice",
    credit_not_processed: "the cardholder says a refund they were promised did not arrive",
    noncompliant: "the bank says the payment did not follow the card network's rules",
    /** Stripe files several of the card networks' own reasons under this one word. */
    general: 'a reason Stripe only files under "general"',
    /** A reason is there; this app only has no words for it yet. `{reason}`: Stripe's own word for it. */
    other: 'a reason this app has no words for (Stripe calls it "{reason}")',
  },

  /** Where the dispute stands, in one sentence. */
  stands: {
    noAnswer: "The bank is deciding by itself. It takes no answer to this one.",
    waitingQuestion: "The bank is waiting for an answer to its question.",
    waiting: "The bank is waiting for an answer.",
    appeal: "The bank is looking at it once more (an appeal).",
    deciding: "The bank is deciding. That can take up to three months.",
    won: "It has ended: the payment stands.",
    lost: "It has ended: the bank decided for the customer.",
    closedQuestion: "The bank closed its question. It did not become a dispute.",
    closed: "It was closed without a decision by the bank.",
  },

  // What was chosen, for a dispute with a choice: her own, or the one that stands when she made none in time.
  choseFight: "You chose: fight it.",
  choseGiveBack: "You chose: give the money back.",
  choseNone: "No choice was made in time (or there was no time to ask), so {app} fights it.",

  /** What became of the answer to the bank. `<when></when>`: when it was sent. */
  answer: {
    proofOn: "{app} sent the bank its record of this payment on <when></when>.",
    proof: "{app} sent the bank its record of this payment.",
    givenInOn: "{app} told the bank that it does not contest this dispute on <when></when>.",
    givenIn: "{app} told the bank that it does not contest this dispute.",
    sending: "{app} is sending its answer to the bank now.",
    notOurs: "{app}'s own answer was not sent: the bank stopped waiting before it was due.",
    unknown: "The bank has an answer or stopped waiting; whether it was {app}'s own could not be confirmed.",
  },

  /** Under what it means for her money. */
  writeTo: "If you think something here is wrong, write to <mail>{supportEmail}</mail>.",

  // The box of take-backs, above its entries.
  takeBacksHead: "Money {app} takes back",
  takeBacksWords: "You had collected your share of this payment before the bank decided for the customer.",
  /** For a host paid in the host's own name, when the dispute was lost before collecting (plans/78, part 3b). */
  takeBacksWordsAtOnce: "You had not collected your share of this payment yet when the bank decided for the customer. It was still in your Stripe account, and was taken back out of it.",

  // What a press of one of the two buttons answers.
  savedFight: "Saved. {app} sends the bank its record of this payment.",
  savedGiveBack: "Saved. {app} tells the bank that it does not contest this dispute.",

  // Said by the phone app only.
  /** The heading of the short list on the earnings screen. */
  listTitle: "Bank disputes",
  /** One entry of that list, under its opening sentence: the amount, and where it stands (`<where></where>`: one of `stands`). */
  listLine: "{amount}: <where></where>",
  /** The one line on the home screen while a dispute waits for her choice. `<when></when>`: until when. */
  home: "A bank dispute waits for your answer until <when></when>.",
} as const;
export type DisputeWords = typeof DISPUTE_WORDS;

export const DISPUTE_TERMS = {
  // The choice.
  chooseHead: "What should {app} do?",
  /** Under it: until when she may choose (`<when></when>`), and what happens if she does not. */
  chooseBy: "Choose by <when></when>. If you do not choose by then, {app} fights it. Your first choice stands: it cannot be changed afterwards.",
  /** The first choice: its name, which is also its button, and what it does. */
  fight: "Fight it",
  fightWords:
    "{app} sends the bank its record of this payment: what was paid for, and what the record shows of it. The bank then decides. If it decides for you, this dispute no longer holds the money for this payment back. If it decides for the customer, your share of it is no longer yours.",
  /** The second choice. `{amount}`: the disputed amount. */
  giveBack: "Give the money back",
  giveBackWords:
    "{app} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the {amount}, and it stays with the customer. Your share of it is no longer yours. If you had already collected it, {app} asks Stripe to take it back from your Stripe balance, after a message with the amount and 14 days.",
  /**
   * In its place when the bank's figure is in another money than the payment (plans/182, part 14;
   * takeback-rules.ts, `bankInOtherMoney`): the app works out no amount then and takes nothing by itself, a person
   * settles it. So the sentence stops before the message and the 14 days.
   */
  giveBackWordsBankOtherMoney: "{app} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the {amount}, and it stays with the customer. Your share of it is no longer yours.",

  /** What the dispute means for her money, a paragraph for each state. */
  means: {
    /** A dispute about the card network's own rules that the app leaves alone. */
    network: "This is a dispute about the card network's own rules. Fighting one costs {app} 500 dollars each time, so {app} does not fight one of this size by itself.",
    /**
     * In its place for a payment that is not in US dollars (plans/182, part 14): such a dispute is left alone
     * whatever its size (rules.ts, `planFor`), so the reason is the money, as the founder's own note says.
     */
    networkOtherMoney: "This is a dispute about the card network's own rules. {app} fights one by itself only when the payment is in US dollars.",
    open: "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it.",
    /** One word leads to her earnings: the website makes it a link to her Hosting page, the app opens her earnings screen. */
    free: "This dispute no longer holds the money for this payment back. Your <earnings>earnings</earnings> show when it can be collected.",
    /** `{amount}`: the disputed amount. */
    lost: "Your share of the {amount} the bank took back is no longer yours, and the money for this payment stays held back. If you had already collected it, {app} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.",
    /** In its place when the bank's figure is in another money than the payment (plans/182, part 14): a person settles it, so nothing is promised about a message or 14 days. */
    lostBankOtherMoney: "Your share of the {amount} the bank took back is no longer yours, and the money for this payment stays held back.",
  },
} as const;
export type DisputeTerms = typeof DISPUTE_TERMS;
