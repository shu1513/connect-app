/**
 * The emails about a refund, written out: each function picks and fills the sentences of one email
 * (./email-sentences.ts; plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5e) and hands back its
 * subject and its text. ./emails.ts reads who the email is for and writes it.
 *
 * Every function takes `said`: the words in the language of the person who RECEIVES the email (./email-said.ts
 * reads them for the server). `ENGLISH_REFUND_EMAIL` is the same in English, and in English every email is to the
 * letter what it was before there were languages.
 *
 * What is put INTO a sentence (a day and a time, what a charge is called) is written in the language that sentence
 * itself is said in: English while the sentence still waits for its translation, so
 * that nobody reads a sentence that is half one language and half another.
 *
 * Plain functions that read nothing from the database. (A moment is written by src/lib/moment-written.ts, which
 * stands beside `whenFor`; the file that one lives in opens the database, so a test of this file stands in for it.)
 */
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { partChargeLabel } from "@/lib/membership/part-words";
import { ENGLISH_MEMBER_TIME, type MemberTimeSaid } from "@/lib/membership/time-words";
import { momentInSentence } from "@/lib/moment-written";
import { autoNotice, type AutoAnswer } from "@/lib/quality-member/words";
import { REFUND_EMAIL, REFUND_EMAIL_TERMS, type RefundEmailTerms, type RefundEmailWords } from "./email-sentences";
import { ENGLISH_REFUND, type RefundSaid } from "./said";

/** The words of the refund emails in one receiver's language. */
export type RefundEmailSaid = {
  /** The area "refund-email". */
  email: RefundEmailWords;
  /** The area "refund-email-terms". */
  terms: RefundEmailTerms;
  /** The words of a refund on the screens: the sentences an email shares with them, and the app's own answer. */
  refund: RefundSaid;
  /** Member time on the screens: what the two parts of a call paid with member time and by card are called. */
  memberTime: MemberTimeSaid;
  language: Language;
};

export const ENGLISH_REFUND_EMAIL: RefundEmailSaid = { email: REFUND_EMAIL, terms: REFUND_EMAIL_TERMS, refund: ENGLISH_REFUND, memberTime: ENGLISH_MEMBER_TIME, language: ENGLISH };

/** An email as it is written into the outbox. */
export type EmailWritten = { subject: string; text: string };

/** Whose email it is: only the time zone saved on their account is read, for the moments inside it. */
type Receiver = { timeZone: string | null };

/** How a call was paid, for the words about its money: by card, from a membership, or from a membership whose month is frozen by a dispute at the member's bank. */
export type PaidHow = "card" | "membership" | "frozen";

/** A moment for this receiver inside ONE sentence. `sentence`: as the receiver's words have it; `english`: the same entry of the English object. */
const moment = (said: RefundEmailSaid, to: Receiver, at: Date, sentence: string, english: string): string => momentInSentence(to, at, sentence, english, said.language);

/** Words a person typed, under a line that says whose they are: an empty line, that line, the words in quotation marks. Nothing typed: nothing. */
const quoted = (said: RefundEmailSaid, label: string, text: string | null | undefined): string => (text?.trim() ? `\n${label}\n${say(said.refund.refund.quoted, { text: text.trim() }, said.language)}\n` : "");

/** "Message from Maya:" and the message, or nothing. */
const message = (said: RefundEmailSaid, who: string, text: string | null | undefined): string => quoted(said, say(said.email.messageFrom, { who }, said.language), text);

// ---------------------------------------------------------------------------
// To the host: a customer asked
// ---------------------------------------------------------------------------

/**
 * To the host, at once: a customer asked for a refund. What she can do depends on where the money stands: still on
 * hold (with the time by which an answer costs nothing), being decided (under review at the app, or just being
 * taken), or already taken.
 */
export function requestEmail(
  said: RefundEmailSaid,
  input: { host: Receiver; customerName: string; startsAt: Date; reason: string; note: string | null; paid: PaidHow; money: { answerBy: Date } | "being_decided" | "taken"; page: string },
): EmailWritten {
  const { email, terms, language } = said;
  const english = ENGLISH_REFUND_EMAIL;
  const { host, money } = input;
  const app = APP_NAME;
  const deadline =
    input.paid === "frozen"
      ? say(terms.requestFrozen, { app }, language)
      : input.paid === "membership"
        ? money === "taken"
          ? terms.requestMemberTaken
          : money === "being_decided"
            ? say(terms.requestMemberDeciding, { app }, language)
            : say(terms.requestMemberBy, { when: moment(said, host, money.answerBy, terms.requestMemberBy, english.terms.requestMemberBy) }, language)
        : money === "taken"
          ? terms.requestCardTaken
          : money === "being_decided"
            ? say(terms.requestCardDeciding, { app }, language)
            : say(terms.answerBy, { when: moment(said, host, money.answerBy, terms.answerBy, english.terms.answerBy) }, language);
  return {
    // As the row on her home page and the box on the call's page say it.
    subject: say(said.refund.refund.rowLead, { name: input.customerName }, language),
    text:
      `${say(email.requestLead, { customer: input.customerName, when: moment(said, host, input.startsAt, email.requestLead, english.email.requestLead) }, language)}\n\n` +
      `${input.reason === "connection" ? email.reasonConnection : email.reasonOther}\n` +
      `${quoted(said, email.theyWrote, input.note)}\n${deadline}\n\n${said.refund.terms.collectAfter}\n\n${email.answerHere}\n${input.page}\n`,
  };
}

/** To the host, once, halfway through her time. (Never for a month that is disputed at the bank: nothing of it moves, so there is nothing to hurry for.) */
export function reminderEmail(said: RefundEmailSaid, input: { host: Receiver; customerName: string; startsAt: Date; paid: "card" | "membership"; answerBy: Date; page: string }): EmailWritten {
  const { email, terms, language } = said;
  const english = ENGLISH_REFUND_EMAIL;
  const { host } = input;
  const what =
    input.paid === "membership"
      ? say(terms.reminderMemberBy, { when: moment(said, host, input.answerBy, terms.reminderMemberBy, english.terms.reminderMemberBy) }, language)
      : say(terms.answerBy, { when: moment(said, host, input.answerBy, terms.answerBy, english.terms.answerBy) }, language);
  return {
    subject: email.reminderSubject,
    text: `${say(email.reminderLead, { customer: input.customerName, when: moment(said, host, input.startsAt, email.reminderLead, english.email.reminderLead) }, language)}\n\n${what}\n\n${email.answerHere}\n${input.page}\n`,
  };
}

// ---------------------------------------------------------------------------
// To the customer: the answer
// ---------------------------------------------------------------------------

/**
 * One charge's answer, for the email. `label`: what the charge is for, as a function of the words it is written
 * with, because the email is written in the customer's language and not in that of whoever answered. `currency`:
 * the money of the charge's payment, in which `maxCents` is and is written (plans/182, part 10); US dollars when it
 * is not said.
 */
export type AnswerLine = { label: (said: RefundEmailSaid) => string; choice: "full" | "less" | "nothing"; maxCents: number | null; currency?: string };

/**
 * What a charge is called in the email with the answer, on a call with more than one: the two parts of a call paid
 * with member time and by card by their minutes (the area "member-time"), a charge added during the call by its
 * place among the call's charges, and otherwise "The call itself" (the area "refund").
 *
 * `memberPartPaymentId`: the payment of the call's member part, or null when the call has none. `place`: the
 * charge's place among the call's open charges, counted from 1.
 */
export const answerLabel =
  (payment: { id: string; extensionId: string | null; coversFrom: Date; coversUntil: Date }, memberPartPaymentId: string | null, place: number): AnswerLine["label"] =>
  (said) =>
    partChargeLabel(payment, memberPartPaymentId, said.memberTime) ?? (payment.extensionId ? say(said.email.addedTime, { n: place }, said.language) : said.refund.refund.chargeCall);

/** To the customer: the answer given before the money was taken. `who`: the host's name as customers know it, or the app's. */
export function answerEmail(said: RefundEmailSaid, input: { customer: Receiver; who: string; startsAt: Date; lines: AnswerLine[]; paid: PaidHow; message: string | null; page: string }): EmailWritten {
  const { email, terms, language } = said;
  const english = ENGLISH_REFUND_EMAIL;
  const { who } = input;
  const app = APP_NAME;
  const amount = (line: AnswerLine) => moneyText(line.maxCents ?? 0, line.currency);
  /** The answer of a call with one charge. (What is saved as "charge nothing" is a full refund, and "charge in full" is no refund.) */
  const alone = (line: AnswerLine) => (line.choice === "nothing" ? terms.answerFull : line.choice === "less" ? say(terms.answerPartial, { amount: amount(line) }, language) : terms.answerNone);
  /** One charge of several: a line of the list, in the sentence the phone app asks once more with (the area "refund-terms"). */
  const listed = (line: AnswerLine) => {
    const sure = said.refund.terms;
    const label = (sentence: string, inEnglish: string) => insideSaid({ said: line.label(said), english: line.label(english) }, sentence, inEnglish, language);
    if (line.choice === "nothing") return say(sure.sureFull, { label: label(sure.sureFull, ENGLISH_REFUND.terms.sureFull) }, language);
    if (line.choice === "less") return say(sure.surePartialMost, { label: label(sure.surePartialMost, ENGLISH_REFUND.terms.surePartialMost), amount: amount(line) }, language);
    return say(sure.sureNone, { label: label(sure.sureNone, ENGLISH_REFUND.terms.sureNone) }, language);
  };
  const lines = input.lines.length === 1 ? alone(input.lines[0]) : input.lines.map((line) => `- ${listed(line)}`).join("\n");
  // For a call paid from a membership: where what is not charged goes, said as it is.
  const membership = input.paid === "frozen" ? `\n${say(terms.answerMemberFrozen, { app }, language)}\n` : input.paid === "membership" ? `\n${terms.answerMember}\n` : "";
  return {
    subject: say(email.answeredSubject, { who }, language),
    text: `${say(email.answeredLead, { who, when: moment(said, input.customer, input.startsAt, email.answeredLead, english.email.answeredLead) }, language)}\n\n${lines}\n${membership}${message(said, who, input.message)}\n${email.exactAmount}\n${input.page}\n`,
  };
}

// ---------------------------------------------------------------------------
// The app answered by itself
// ---------------------------------------------------------------------------

/** What both emails of the app's own answer are made from. `writeTo`: where a person writes to have somebody at the app look at the decision. */
type AutoInput = { startsAt: Date; saved: AutoAnswer; /** The call was booked with a membership. */ membership: boolean; writeTo: string; page: string };

/** The notice itself, sentence by sentence with an empty line between: in the same words as on the call's page (src/lib/quality-member/words.ts). */
const autoLines = (said: RefundEmailSaid, role: "host" | "customer", names: { host: string; customer: string }, input: AutoInput): string =>
  autoNotice({ role, names, saved: input.saved, membership: input.membership, writeTo: input.writeTo, said: said.refund }).join("\n\n");

/** To the customer: the app answered the request by itself. `hostName`: the host's name as customers know it. */
export function autoCustomerEmail(said: RefundEmailSaid, input: AutoInput & { customer: Receiver; hostName: string; customerName: string }): EmailWritten {
  const { email, language } = said;
  const about = say(email.autoAbout, { name: input.hostName, when: moment(said, input.customer, input.startsAt, email.autoAbout, ENGLISH_REFUND_EMAIL.email.autoAbout) }, language);
  return {
    subject: said.terms.autoCustomerSubject,
    text: `${about}\n\n${autoLines(said, "customer", { host: input.hostName, customer: input.customerName }, input)}\n\n${email.callsPage}\n${input.page}\n`,
  };
}

/** To the host: the same, with the way to test her connection. `hostName`: her own name; `testPage`: the page of the connection check. */
export function autoHostEmail(said: RefundEmailSaid, input: AutoInput & { host: Receiver; hostName: string; customerName: string; testPage: string }): EmailWritten {
  const { email, language } = said;
  const about = say(email.autoAbout, { name: input.customerName, when: moment(said, input.host, input.startsAt, email.autoAbout, ENGLISH_REFUND_EMAIL.email.autoAbout) }, language);
  return {
    subject: say(said.terms.autoHostSubject, { app: APP_NAME, customer: input.customerName }, language),
    text: `${about}\n\n${autoLines(said, "host", { host: input.hostName, customer: input.customerName }, input)}\n\n${email.callsPage}\n${input.page}\n\n${email.testConnection}\n${input.testPage}\n`,
  };
}

// ---------------------------------------------------------------------------
// To the customer: closed, refunded, time given back
// ---------------------------------------------------------------------------

/** To the customer: a "no" given after the money was taken, or the request closed by the app. `who`: who said no. */
export function closedEmail(said: RefundEmailSaid, input: { customer: Receiver; how: "declined" | "closed"; who: string; startsAt: Date; message: string | null; page: string }): EmailWritten {
  const { email, terms, language } = said;
  const english = ENGLISH_REFUND_EMAIL;
  const { who } = input;
  const lead =
    input.how === "declined"
      ? say(terms.declined, { who, when: moment(said, input.customer, input.startsAt, terms.declined, english.terms.declined) }, language)
      : say(terms.closed, { app: APP_NAME, when: moment(said, input.customer, input.startsAt, terms.closed, english.terms.closed) }, language);
  return {
    subject: input.how === "declined" ? say(email.answeredSubject, { who }, language) : email.closedSubject,
    text: `${lead}\n${message(said, who, input.message)}\n${email.callsPage}\n${input.page}\n`,
  };
}

/** To the customer: a refund has gone through, with the message that came with it. `currency`: the money of the payment that was refunded (plans/182, part 10); US dollars when it is not said. */
export function refundEmail(said: RefundEmailSaid, input: { customer: Receiver; who: string; amountCents: number; currency?: string; startsAt: Date; message: string | null; page: string }): EmailWritten {
  const { email, terms, language } = said;
  const { who } = input;
  const amount = moneyText(input.amountCents, input.currency);
  return {
    subject: say(terms.refundSubject, { amount }, language),
    text: `${say(terms.refunded, { who, amount, when: moment(said, input.customer, input.startsAt, terms.refunded, ENGLISH_REFUND_EMAIL.terms.refunded) }, language)}\n${message(said, who, input.message)}\n${email.callsPage}\n${input.page}\n`,
  };
}

/**
 * The same for a call that was booked from a membership, where nothing is refunded at Stripe by this step: the time
 * goes back into the membership ("free"), or its money is owed back to the member's card. `afterCollection`: given
 * back after the host had collected (plans/50-part-2-member-time-owed-back.md), which goes to the card also while
 * the month can still be booked from. `currency`: the money of the call's payment; US dollars when it is not said.
 */
export function timeBackEmail(said: RefundEmailSaid, input: { customer: Receiver; who: string; amountCents: number; currency?: string; startsAt: Date; to: "free" | "card"; afterCollection: boolean; message: string | null; page: string }): EmailWritten {
  const { email, terms, language } = said;
  const english = ENGLISH_REFUND_EMAIL.terms;
  const { who } = input;
  const amount = moneyText(input.amountCents, input.currency);
  const pick = input.to === "free" ? "timeBack" : input.afterCollection ? "timeToCardAfterCollecting" : "timeToCardMonthOver";
  return {
    subject: input.to === "free" ? say(terms.timeBackSubject, { amount }, language) : say(terms.timeToCardSubject, { amount }, language),
    text: `${say(terms[pick], { who, amount, when: moment(said, input.customer, input.startsAt, terms[pick], english[pick]) }, language)}\n${message(said, who, input.message)}\n${email.callsPage}\n${input.page}\n`,
  };
}
