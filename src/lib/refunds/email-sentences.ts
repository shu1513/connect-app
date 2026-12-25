/**
 * The emails about a refund, as sentences (the areas "refund-email" and "refund-email-terms",
 * plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5e): a customer asked, the host has not
 * answered yet, the answer, the app's own answer, a request closed, a refund on its way, member time given back.
 * Another language's are in `src/words/<language>/refund-email.json` and `refund-email-terms.json`.
 *
 * An email is written in the language of the person who RECEIVES it. None of these emails has a greeting or a
 * last line with where to write. Each entry is one line or one paragraph of an email, whole, with its blanks.
 *
 * Sentences only. The functions that pick and fill them are ./email-words.ts; ./emails.ts writes the emails.
 *
 * Not here, because a screen says the same and it stands once, where the screen reads it:
 *   the area "refund"        "{name} asked for a refund" (the first email's subject), a typed text in quotation
 *                            marks, "The call itself"
 *   the area "refund-terms"  "You can collect this call's money once you have answered.", one charge's answer
 *                            ("{label}: full refund."), and the whole notice of the app's own answer
 *   the area "member-time"   what the two parts of a call paid with member time and by card are called
 *
 * `{app}`: the app's name. `{when}`: a day and a time, written in the receiver's time zone and in the language of
 * the sentence it stands in. `{amount}`: money, written as it is ("$15.50"). `{who}`: the host's name, or the
 * app's when a person at the app decided.
 *
 * Imports nothing.
 */

export const REFUND_EMAIL = {
  // ---- To the host: a customer asked for a refund
  // (The subject, "{name} asked for a refund", is the area "refund", `rowLead`.)
  /** The first line. {customer}: the customer's name. */
  requestLead: "{customer} asked for a refund for your call on {when}.",
  /** The reason the customer chose, of the two there are. */
  reasonConnection: "Reason: Connection issue.",
  reasonOther: "Reason: Something else.",
  /** Over what the customer typed, which follows in quotation marks on the next line. */
  theyWrote: "What they wrote:",
  /** Over the link to the call's page, where she answers. */
  answerHere: "Answer here:",

  // ---- To the host, once, halfway through her time
  reminderSubject: "A refund request is waiting for your answer",
  reminderLead: "{customer} asked for a refund for your call on {when}, and you have not answered yet.",

  // ---- To the customer: the answer
  /** The subject, also of a "no" given after the money was taken. */
  answeredSubject: "{who} answered your refund request",
  answeredLead: "{who} answered your refund request for the call on {when}.",
  /** A charge of a call with more than one, when it was added during the call. {n}: its place among the call's charges. */
  addedTime: "The time added during the call ({n})",
  /** Over the message that came with an answer or a refund, which follows in quotation marks on the next line. */
  messageFrom: "Message from {who}:",
  /** Over the link to the call's page, under an answer given before the money was taken. */
  exactAmount: "The exact amount is on the call's page:",

  // ---- The app answered by itself: to the customer and to the host
  /** The first line. {name}: the other person of the call. */
  autoAbout: "About your call with {name} on {when}.",
  /** Over the link to the page of the connection check, at the end of the host's email. */
  testConnection: "Test your connection:",

  // ---- To the customer: the request was closed by the app
  closedSubject: "Your refund request was closed",

  // ---- In every email after an answer: over the link to the call's page
  callsPage: "The call's page:",
} as const;
export type RefundEmailWords = typeof REFUND_EMAIL;

/**
 * What an email about a refund tells a person about money, a deadline or their rights (the area
 * "refund-email-terms"): until when a host can answer and what happens if she does not, what an answer does to the
 * charge, where money or member time goes back to and when, and that no refund is given. **An area of its own,
 * holding only such sentences**: a round of translating can leave it out until a lawyer has read it.
 *
 * Only the server says them.
 */
export const REFUND_EMAIL_TERMS = {
  // ---- To the host with a request: where the money stands, what she can do and until when
  /** A member's call whose month is disputed at the member's bank. */
  requestFrozen:
    "This call was paid from the customer's membership, and that month's payment is frozen because of a dispute at their bank. While it is frozen, nothing of that month moves. You can answer on the call's page; your answer is carried out only if the dispute is decided in {app}'s favour.",
  /** A member's call: its time is already used; still being decided; not used yet, with the time by which an answer costs nothing. */
  requestMemberTaken: "This call was paid from the customer's membership, and its time has already been used. You can give time back, or say no.",
  requestMemberDeciding: "This call was paid from the customer's membership. What it uses is still being decided (its record is under review at {app}), so there is nothing for you to answer yet. The call's page shows when there is.",
  requestMemberBy:
    "This call was paid from the customer's membership, and nothing has been used for it yet. If you answer by {when}, you can give a full refund, a partial refund, or no refund; what you refund goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used, and you can still give time back.",
  /** A call paid by card: the money is already taken; still being decided. */
  requestCardTaken: "The money for this call has already been taken. You can give a refund, or say no.",
  requestCardDeciding: "The charge for this call is still being decided (its record is under review at {app}, or the money is just being taken), so there is nothing for you to answer yet. The call's page shows when there is.",
  /** A call paid by card whose money is still on hold: only until when. In the first email and in the reminder. */
  answerBy: "Answer by {when}.",
  /** In the reminder, for a member's call. */
  reminderMemberBy:
    "If you answer by {when}, you can still give a full or partial refund, and what you refund goes back to the customer (as membership time, or to their card once that month can no longer be booked from). After that the full amount is used.",

  // ---- To the customer: the answer given before the money was taken
  /** A call with one charge. (With more than one, each charge has a line of its own: the area "refund-terms", "{label}: full refund.") */
  answerFull: "Answer: full refund.",
  answerPartial: "Answer: partial refund: no more than {amount} is charged.",
  answerNone: "Answer: no refund.",
  /** For a call paid from a membership: where what is not charged goes. The first when that month is disputed at the member's bank. */
  answerMemberFrozen:
    "This call was paid from your membership, and that month's payment is frozen because of a dispute at your bank. While it is frozen, nothing of that month moves. The answer is carried out only if the dispute is decided in {app}'s favour.",
  answerMember: "This call was paid from your membership. What is refunded goes back to your membership as time, or to your card once that month can no longer be booked from.",

  // ---- The app answered by itself: the two subjects
  autoCustomerSubject: "Your refund request was answered: this call is not charged",
  /** {customer}: the customer's name. */
  autoHostSubject: "{app}'s app decided a refund request: your call with {customer} is not charged",

  // ---- To the customer: a "no" after the money was taken, and a request the app closed
  declined: "{who} answered your refund request for the call on {when}: no refund is given.",
  closed: "{app} closed your refund request for the call on {when}. No refund is given through this request.",

  // ---- To the customer: a refund has gone through
  refundSubject: "A refund of {amount} is on its way to you",
  refunded: "{who} refunded {amount} for your call on {when}. Your bank usually shows it within 5 to 10 days.",

  // ---- To a member: time of a call booked from a membership was given back
  /** The time is in the membership again. */
  timeBackSubject: "{amount} of membership time is back in your membership",
  timeBack: "{who} gave back {amount} of the membership time your call on {when} used. It is back in your membership and can be booked again until your month ends.",
  /** Its money goes to the member's card: the subject; given back after the host had collected; that month can no longer be booked from. */
  timeToCardSubject: "{amount} of your membership will be paid back to your card",
  timeToCardAfterCollecting:
    "{who} gave back {amount} of the membership time your call on {when} used. The money for it is paid back to your card (it does not go back into your membership). Once it is sent, your bank usually shows it within 5 to 10 days.",
  timeToCardMonthOver: "{who} gave back {amount} of the membership time your call on {when} used. That month can no longer be booked from, so the money is paid back to your card. Your bank usually shows it within 5 to 10 days.",
} as const;
export type RefundEmailTerms = typeof REFUND_EMAIL_TERMS;
