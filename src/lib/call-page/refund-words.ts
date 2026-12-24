/**
 * The sentences of a refund after a call (plans/45-phone-apps/10b-refunds.md): the customer's way
 * to ask, where a request stands, the host's answer, the call's connection record, and the form
 * with which a host gives money back. One set for the website's results page and for the phone
 * app, which is sent them. Plain words and plain logic: nothing here reads anything.
 *
 * A sentence that names an exact moment is given in parts: the website writes a moment in the
 * browser's time zone, the phone in its own.
 *
 * The host answers a request with the same three choices before and after the money is taken
 * ("Full refund", "Partial refund", "No refund": the founder, 24 December 2026), in one box. What
 * they do differs: before, they decide what is charged; after, what is given back of a payment.
 *
 * Not here: the founder's own lines (answering in a host's place, closing a request). Those are
 * on the website only.
 */
import type { Payment } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { formatDuration } from "@/lib/format";
import { formatMoney } from "@/lib/payments/access";
import { partialMostCents, partialTooMuch } from "@/lib/refunds/rules";
import { COLLECTED_WORDS } from "@/lib/payments/rules";
import { AUTO_WORDS, autoFacts, autoNotice, readAutoAnswer } from "@/lib/quality-member/words";
import { ENDED_WORDS, shownGrades, type GradeTimes, type PersonQuality, type QualitySummary } from "@/lib/quality/summary";
import { paidCents } from "./results-words";
import { APP_NAME } from "@/lib/home/app-name";

export type Names = { host: string; customer: string };
type Role = "host" | "customer" | "admin";
type AnswerChoice = "full" | "less" | "nothing";

/** One charge's answer, as it is read back, in the words she chose it with (the founder, 24 December 2026: "Full refund", "Partial refund", "No refund"). */
const answerLine = (choice: string, maxCents: number | null) => (choice === "nothing" ? "full refund" : choice === "less" ? `partial refund: no more than ${formatMoney(maxCents ?? 0)} is charged` : "no refund");

export const REFUND_WORDS = {
  /** The two reasons a customer can give, as they are read back with a request. */
  reasons: { connection: "Connection issue.", other: "Something else." } as Record<string, string>,

  /** What the customer is told after sending a request. */
  sent: "Your request was sent. The host has been told and decides. You will get an email with the answer.",
  /** The app answered it in the same moment (plans/77-bad-connection-refund.md). */
  answeredAtOnce: "Your request was answered at once. What was decided, and why, is written below. You will get it by email too.",
  /** The record is no longer the one the customer was shown: nothing was sent. */
  recordChanged:
    "The connection record changed while you were looking at it (a late message from the video service). Nothing was sent. Here it is as it stands now: please look again and send your request if you still want to.",
  /** What the host is told after her answer. */
  answerSaved: "Your answer was saved and the customer has been told. The payment below shows the amount once it has been applied.",
  declineSaved: "Your answer was saved and the customer has been told.",
  /** It cannot be told what became of a step on a request. The website's page is loaded again; the phone app reads the request again. */
  notConfirmed: (app: boolean) => `We could not confirm what happened. ${app ? "Look again" : "Reload this page"} to see where the request stands before trying again.`,
  /** A refund was asked for and what came of it cannot be told just now. Never said as a refusal, and never as "refunded". */
  refundNotKnown: "The refund was asked for, and what came of it could not be confirmed just now. Look at the payment before you try again: it may have gone through.",

  answerLine,
  /** A request about the connection whose saved record is older than a year. */
  recordGone: "The connection record saved with this request is no longer kept.",

  // ---- Only the phone app says these.
  /**
   * In the place of words a person at Connect typed (the reason of a refund, a message with a decision): those are
   * not sent to the apps. (No email is named: only the customer is sent one, and a host reads this sentence too.)
   */
  reasonElsewhere: `The reason is on the ${APP_NAME} website, on this call's results page.`,
  lookAgain: "Look again",
  /** The screen is no longer what the server would show: nothing was done. */
  noLongerSo: "This is no longer as the screen showed it. Nothing was changed. Look again.",
  /**
   * The app asks once more before an answer about money is sent, with the amount, because none of them can be
   * taken back. Before the money is taken the question is about what to charge; after, about what to give back.
   */
  sureNo: "Not yet",
  sureAnswerTitle: "Send this answer?",
  /** One charge of the answer about to be sent: which charge, and what was chosen for it (for "in full", what the record gives now). */
  sureAnswerLine: (label: string, choice: AnswerChoice, maxCents: number | null, recordCents: number | null) =>
    `${label}: ${choice === "full" ? `no refund${recordCents !== null ? ` (${formatMoney(recordCents)} is charged)` : ""}` : choice === "less" && recordCents !== null && maxCents !== null && recordCents > maxCents ? `partial refund of ${formatMoney(recordCents - maxCents)} (${formatMoney(maxCents)} is charged)` : answerLine(choice, maxCents)}.`,
  /** One payment of the answer about to be sent AFTER the money was taken: what is given back of it. */
  sureAfterLine: (label: string, choice: AnswerChoice, cents: number) => `${label}: ${choice === "full" ? "no refund" : `${choice === "less" ? "partial" : "full"} refund of ${formatMoney(cents)}`}`,
  sureDeclineTitle: "No refund?",
  sureDecline: (customer: string) => `${customer} is told that there is no refund. An answer cannot be changed afterwards.`,
  /** The button that gives back: time to a member, money to a customer who paid by card. */
  giveBackButton: (member: boolean) => (member ? "Give back" : "Refund"),
  sureGiveBackTitle: (member: boolean) => (member ? "Give back?" : "Refund?"),
  sureGiveBack: (cents: number, member: boolean) => (member ? `Give ${formatMoney(cents)} back to the member? It cannot be taken back afterwards.` : `Refund ${formatMoney(cents)} to the customer? A refund cannot be taken back afterwards.`),
} as const;

/** A refund's line on a receipt with the message that went with it. The phone app is sent only the lines that have a message, and never words a person at Connect typed. */
export function refundLineWords(line: string, refund: { reason: string | null; decidedAs: string }, app = false): string {
  if (!refund.reason) return line;
  return app && refund.decidedAs === "admin" ? `${line}. ${REFUND_WORDS.reasonElsewhere}` : `${line}. Message: "${refund.reason}"`;
}

// ---------------------------------------------------------------------------
// The call's connection record
// ---------------------------------------------------------------------------

export type RecordWords = {
  title: string;
  /** What the record is and is not, in short lines: behind the small "i" beside the title. */
  about: { label: string; lines: string[] };
  /** Said when there is no report of the call at all: then there are no rows. */
  unknown: string | null;
  /** Said over the table when it is not the trusted record: the rows are what each person's own device reported. */
  source: string | null;
  gradesTitle: string;
  columns: string[];
  /** One row for each person, the host first, by name ("Maya"): about how long at each grade, one cell for each column. Empty when there is no report. */
  rows: Array<{ label: string; cells: string[] }>;
  /** When each person was connected and why each connection ended, the person's name first; one line for a person with no connection. */
  connections: Part[][];
};

const gradeCells = (times: GradeTimes) => [times.excellent, times.good, times.poor, times.lost, times.unknown].map((seconds) => (seconds > 0 ? formatDuration(seconds) : "—"));

/**
 * A call's connection record (plans/173-call-connection-trusted-record.md): one row for each person, and when
 * each was connected. The rows are the trusted record: what the video service told the hidden member
 * (plans/77), the one the app itself decides by. Only where the hidden member saved nothing for the call are
 * they what each person's own device reported, and then the box says so: a person can make their own device
 * report anything. What the record is and is not stands behind its "i" (the founder, 23 December 2026:
 * "remove or tuck away").
 */
export function recordWords(summary: QualitySummary, names: Names): RecordWords {
  const grades = shownGrades(summary);
  const connected = (name: string, quality: PersonQuality): Part[][] =>
    quality.connections.length === 0
      ? [[`${name}: the video service recorded no connection inside the call's time.`]]
      : quality.connections.map((c) => [
          `${name}: connected from `,
          { time: c.from },
          ...(c.until ? [" until ", { time: c.until }, "."] : [". The video service sent no message that this connection ended."]),
          ...(c.ended ? [` ${ENDED_WORDS[c.ended]}`] : []),
        ]);
  return {
    title: "Call connection",
    about: {
      label: "About this record",
      lines: [
        grades?.from === "devices" ? "Approximate times, as each person's own device reported them." : "Approximate times, as the video service reported them.",
        "A missing report does not show that a connection worked.",
        // (The founder, 24 December 2026, in place of "Nothing here shows whose fault a problem was, or what was said or seen on the call." The words are the Privacy Policy's own: "cannot see or hear calls".)
        "This is only a connection check. We cannot see or hear your call.",
      ],
    },
    unknown: grades ? null : "No connection reports; quality unknown.",
    source: grades?.from === "devices" ? "Reported by the two devices." : null,
    gradesTitle: "Connection quality",
    columns: ["Excellent", "Good", "Poor", "Lost", "Unknown"],
    rows: grades
      ? [
          // (The names alone, the founder, 24 December 2026: no "(host)" and "(customer)" beside them. The host's row is the first.)
          { label: names.host, cells: gradeCells(grades.host) },
          { label: names.customer, cells: gradeCells(grades.customer) },
        ]
      : [],
    connections: [...connected(names.host, summary.host), ...connected(names.customer, summary.customer)],
  };
}

// ---------------------------------------------------------------------------
// Asking
// ---------------------------------------------------------------------------

export type AskWords = {
  title: string;
  intro: Part[];
  /** The two reasons to choose from, each with the label of its box for a sentence or two. */
  reasons: Array<{ reason: "connection" | "other"; label: string; noteLabel: string }>;
  send: string;
  no: string;
};

/**
 * The customer's way to ask, while they still can: until when, who decides, and the two reasons.
 * `appMayAnswer`: the hidden member's switch is "on" (plans/77), so "the host decides" alone would not be true.
 */
export function askWords(names: Names, until: Date, appMayAnswer = false): AskWords {
  // (The founder's sentence, 24 December 2026. Before: "the app checks "Call connection": if it clearly shows ... you can get a refund without Maya's approval.")
  const byItself = appMayAnswer ? ` For a connection issue, if "Call connection" clearly shows that ${names.host}'s connection was bad, you get an automatic refund.` : "";
  return {
    title: "Ask for a refund",
    intro: [`If something went wrong on this call, you can ask ${names.host} for a refund until `, { time: until.toISOString() }, `. ${names.host} decides.${byItself}`],
    reasons: [
      { reason: "connection", label: "Connection issue", noteLabel: "What went wrong? (optional, one or two sentences)" },
      { reason: "other", label: "Something else", noteLabel: "What went wrong? (one or two sentences)" },
    ],
    send: "Ask for a refund",
    no: "Do not ask",
  };
}

// ---------------------------------------------------------------------------
// A request, and the host's answer
// ---------------------------------------------------------------------------

export type RequestInput = {
  role: Role;
  names: Names;
  request: { status: string; reason: string; note: string; askedAt: Date; decidedAt: Date | null; decidedAs: string | null; message: string | null; /** Only on a request the app answered by itself: what it decided by. */ autoRecord?: string | null };
  /** The answers given before the money was taken, one for each charge. */
  answers: Array<{ choice: string; maxCents: number | null }>;
  /** Answered, declined or closed, or a refund started after the request went through. */
  answered: boolean;
  nothingAtStake: boolean;
  beingDecided: boolean;
  /** With charges an answer can still change: until when an answer costs nothing. */
  answerBy: Date | null;
  /**
   * AFTER the money was taken, for the call's host: each payment she can still give back of, with what is paid of it.
   * `member`: paid from a membership, so what goes back is the member's time.
   */
  afterCharges?: Array<{ paymentId: string; label: string; paidCents: number; member: boolean }>;
  /** Answered by a refund: nothing of the call stays paid, and nothing can still be taken. */
  givenBackAll?: boolean;
  /** For each charge an answer can still change: its label and what the record gives now. */
  charges: Array<{ paymentId: string; label: string; recordCents: number | null; /** The price of this charge: what it comes to in full while the record is not final. */ bookedCents: number }>;
  /** When the call began: the request is named by its call ("for the Dec 24, 10:45 AM call"). */
  callAt: Date;
  /** The call was booked with a membership: its money is membership time set aside in the member's month, never a hold on a card. */
  fromMembership: boolean;
  /** That month's payment is disputed at the member's bank: nothing of it moves until the bank has decided, so nothing is promised here. */
  monthFrozen: boolean;
  /** This person decides: the call's host (or, on the website, the founder in her place). */
  deciding: boolean;
  /** For the phone app: words a person at Connect typed are not sent, and the form to give back is not inside a payment's own box. */
  app?: boolean;
  /** Where a person writes to have somebody at Connect look at a decision the app took by itself. */
  writeTo?: string;
};

export type RequestWords = {
  title: string;
  /** Who asked, when, and the reason they chose. */
  asked: Part[];
  /** What the customer wrote, in quotation marks. */
  note: string | null;
  /** The answer, once there is one: who answered when, what for each charge, and where the amounts are. */
  decided: { head: Part[]; lines: string[]; small: string | null } | null;
  /** The message that came with the answer. */
  message: string | null;
  /** Where an unanswered request stands: answered by a refund, nothing to refund, being decided, or waiting (said to the customer). */
  standing: { words: Part[]; strong: boolean } | null;
  /**
   * BEFORE the money is taken, for whoever decides: what to charge for each charge that is still open.
   * `intro` says until when an answer costs nothing.
   */
  answer: {
    intro: Part[];
    /**
     * `nothing`, `less`, `full`: "Full refund", "Partial refund:", "No refund", shown in that order. For a partial
     * refund she types how much goes back; `lessMostCents` is the most that can be, and `lessOver` the red line that
     * appears when she types more (no line about 50 cents before that: the founder, 24 December 2026).
     */
    charges: Array<{ paymentId: string; /** "The call itself", or the minutes added. */ label: string; legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; lessMostCents: number; lessOver: string }>;
    messageLabel: string;
    send: string;
    small: string;
  } | null;
  /**
   * AFTER the money was taken, for the call's host: the same three choices for each payment she can still give back
   * of, one message and one button (the founder, 24 December 2026: two boxes to answer in were not understood).
   * `fullCents` is what a full refund gives back. While this is shown, no payment has a form of its own.
   */
  after: {
    intro: string;
    charges: Array<{ paymentId: string; label: string; legend: string; full: string; less: string; lessField: string; lessHint: string; nothing: string; fullCents: number; lessMostCents: number; lessOver: string }>;
    messageLabel: string;
    send: string;
    small: string;
  } | null;
  /**
   * AFTER the money was taken, where there is no such box: the founder in the host's place, a host who can give
   * nothing back herself any more, and an app built before the box (which gives back with a payment's own form).
   */
  decline: { intro: string; messageLabel: string; button: string } | null;
};

/** Everything a refund request says to one person: where it stands and, for whoever decides, the answer that is still possible. */
export function requestWords(input: RequestInput): RequestWords {
  const { role, names, request } = input;
  const host = names.host;
  const decidedBy = request.decidedAs === "admin" ? APP_NAME : host;
  // To the host who answered herself: "You answered", not her own name (plans/61-walk-findings.md).
  const answeredBy = role === "host" && request.decidedAs !== "admin" ? "You" : decidedBy;
  const when: Part = { time: (request.decidedAt ?? request.askedAt).toISOString() };
  const waiting = request.status === "asked" && !input.answered;
  // The app answered by itself (plans/77-bad-connection-refund.md): what was decided, the reason and the record, in
  // place of the line for each charge. The founder, who is neither of the two, reads the facts with nobody addressed.
  const byItself = request.status === "answered" ? readAutoAnswer(request.autoRecord) : null;
  const open = waiting && !input.nothingAtStake && !input.beingDecided;
  // Said to the host only: the founder, answering in her place, collects nothing.
  const collectAfter = role === "host" ? "You can collect this call's money once you have answered." : "";

  const standing = (): RequestWords["standing"] => {
    if (request.status !== "asked") return null;
    // In the words of the answer itself, as "Past calls" says it (Astra, 24 December 2026: "It is listed in the payment below" told nobody what was answered).
    if (input.answered) return { strong: true, words: [input.givenBackAll ? "Answered: full refund." : "Answered: partial refund."] };
    if (input.nothingAtStake) return { strong: true, words: ["Nothing was charged for this call, so there is nothing to refund. The payment below says why."] };
    if (input.beingDecided) {
      return {
        strong: false,
        words: [
          input.fromMembership
            ? `What this call uses from the membership is still being decided (its record is being looked at by ${APP_NAME}). Nothing has been used yet, and there is nothing to answer here until that is done.`
            : `The charge for this call is still being decided (its record is being looked at by ${APP_NAME}, or the money is just being taken). Nothing has been taken from the card yet, and there is nothing to answer here until that is done.`,
        ],
      };
    }
    if (role !== "customer") return null;
    const then: Part[] = input.monthFrozen
      ? [` This month's membership payment is frozen because of a dispute at your bank. While it is frozen, nothing of that month moves, whatever the answer. An answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.`]
      : input.answerBy
        ? input.fromMembership
          ? [" Nothing of your membership time is used for this call before ", { time: input.answerBy.toISOString() }, ` unless ${host} answers sooner. If there is no answer by then, the time is used in full; ${host} can still give time back afterwards.`]
          : [" Nothing is taken from your card before ", { time: input.answerBy.toISOString() }, ` unless ${host} answers sooner. If there is no answer by then, the charge is taken in full; ${host} can still refund you afterwards.`]
        : [input.fromMembership ? ` The membership time for this call has been used; ${host} can still give time back.` : " The money for this call has been taken; a refund is still possible."];
    return { strong: false, words: [`Waiting for ${host}'s answer.`, ...then] };
  };

  const answerIntro = (): Part[] => [
    ...(input.monthFrozen
      ? [`This month's membership payment is frozen because of a dispute at the member's bank. While it is frozen, nothing of that month moves. You can answer now; your answer is carried out only if the dispute is decided in ${APP_NAME}'s favour.`]
      : input.fromMembership
        ? [
            "Nothing has been used from the member's membership for this call yet.",
            ...(input.answerBy ? [" If you answer before ", { time: input.answerBy.toISOString() }, ", what you refund goes back to the member. After that the full amount is used, and you can still give time back."] : []),
          ]
        : [
            // (The founder, 23 December 2026: the sentence before was "confusing verbiage". Nothing about the card fee: Connect carries it.)
            // (24 December 2026: the choices are "Full refund", "Partial refund", "No refund", so nothing here says that the
            // card "has not been charged yet" or "what to charge": only until when.)
            ...(input.answerBy ? ["Answer by ", { time: input.answerBy.toISOString() }, "."] : []),
          ]),
    ...(collectAfter ? [` ${collectAfter}`] : []),
  ];

  return {
    title: "Refund request",
    // Named by its call, not by when it was asked (the founder, 24 December 2026): "for the Dec 24, 10:45 AM PST call".
    asked: [`${role === "customer" ? "You" : names.customer} asked for a refund for the `, { time: input.callAt.toISOString() }, ` call. Reason: ${REFUND_WORDS.reasons[request.reason] ?? request.reason}`],
    note: request.note ? `"${request.note}"` : null,
    decided:
      byItself
        ? {
            head: [AUTO_WORDS.head, when, ":"],
            lines: role === "admin" ? [autoFacts(byItself)] : autoNotice({ role, names, saved: byItself, membership: input.fromMembership, writeTo: input.writeTo ?? APP_NAME }),
            small: 'The payment below shows it. While it still says "held", the answer is being applied.',
          }
        : request.status === "answered"
        ? {
            head: [`${answeredBy} answered on `, when, ":"],
            lines: input.answers.map((a, index) => `${input.answers.length > 1 ? `Charge ${index + 1}: ` : ""}${REFUND_WORDS.answerLine(a.choice, a.maxCents)}`),
            small: 'The exact amounts are in the payment below. While it still says "held", the answer is being applied.',
          }
        : request.status === "declined"
          ? { head: [`${answeredBy} answered on `, when, ": no refund."], lines: [], small: null }
          : request.status === "closed"
            ? { head: [`${APP_NAME} closed this request on `, when, "."], lines: [], small: null }
            : null,
    message: !request.message ? null : input.app && request.decidedAs === "admin" ? REFUND_WORDS.reasonElsewhere : `${answeredBy === "You" ? "Your message" : `Message from ${decidedBy}`}: "${request.message}"`,
    standing: standing(),
    answer:
      open && input.deciding && input.charges.length > 0
        ? {
            intro: answerIntro(),
            charges: input.charges.map((charge) => ({
              paymentId: charge.paymentId,
              label: charge.label,
              legend: `${charge.label}${charge.recordCents !== null ? `: ${formatMoney(charge.recordCents)} by the call's record` : " (the record is not final yet)"}`,
              full: "No refund",
              less: "Partial refund:",
              lessField: "Partial refund, in US dollars",
              lessHint: "US dollars",
              nothing: "Full refund",
              lessMostCents: partialMostCents(charge.recordCents ?? charge.bookedCents),
              lessOver: partialTooMuch(partialMostCents(charge.recordCents ?? charge.bookedCents)),
            })),
            messageLabel: `Message to ${names.customer} (optional)`,
            send: "Send answer",
            small: "An answer cannot be changed afterwards.",
          }
        : null,
    after:
      open && role === "host" && input.charges.length === 0 && (input.afterCharges ?? []).length > 0
        ? {
            intro: collectAfter,
            charges: (input.afterCharges ?? []).map((charge) => ({
              paymentId: charge.paymentId,
              label: charge.label,
              legend: `${charge.label}: ${formatMoney(charge.paidCents)} ${charge.member ? "of membership time used" : "charged"}`,
              full: "No refund",
              less: "Partial refund:",
              lessField: "Partial refund, in US dollars",
              lessHint: "US dollars",
              nothing: "Full refund",
              fullCents: charge.paidCents,
              // (All of it is "Full refund". Nothing has to be left over here: the money was taken already.)
              lessMostCents: charge.paidCents - 1,
              lessOver: partialTooMuch(charge.paidCents - 1),
            })),
            messageLabel: `Message to ${names.customer} (optional)`,
            send: "Send answer",
            small: "A refund cannot be taken back afterwards.",
          }
        : null,
    decline:
      open && input.deciding && input.charges.length === 0
        ? {
            // (Where no payment has a form to give back with, none is pointed to: the founder in her place, or a host who has collected.)
            intro: `The money for this call has been taken.${(input.afterCharges ?? []).length > 0 ? ` To answer, give a refund with the form ${input.app ? "below" : "in the payment below"} (all or part), or say no here.` : ""}${collectAfter ? ` ${collectAfter}` : ""}`,
            messageLabel: `Message to ${names.customer} (optional)`,
            button: "No refund",
          }
        : null,
  };
}

// ---------------------------------------------------------------------------
// Giving money back, after it was taken
// ---------------------------------------------------------------------------

export type GiveBackWords = {
  /**
   * The form with which the call's host gives back all or part of what was paid: only while her share has not
   * been sent to her, something is left of the payment, and no bank dispute stands in the way.
   */
  form: { /** The one line the form is folded behind until it is pressed: "Refund", or "Refund more" after one. */ open: string; label: string; messageLabel: string; button: string; hint: string; maxCents: number; fromMembership: boolean } | null;
  /**
   * After the host has collected her share she cannot give it back herself: the sentence the step itself refuses
   * with. The phone app shows it where the form would be; the website's page shows no form and no line.
   */
  collected: string | null;
};

/** What the call's host can still do with one payment once its money was taken. Nobody else is offered anything. */
export function giveBackWords(input: { payment: Payment; role: Role; /** The customer's name, for "Message to Sam". */ customer?: string; monthFrozen: boolean; /** The call's month was charged in the host's name, and she has collected it. */ monthCollected?: boolean }): GiveBackWords {
  const { payment } = input;
  const paid = paidCents(payment);
  const hers = input.role === "host" && payment.status === "charged" && paid > 0;
  const collected = payment.transferStatus === "sent" || input.monthCollected === true;
  // Paid from a membership: money set aside in the member's month, never a hold or a charge on a card.
  const fromMembership = payment.kind === "member_call";
  return {
    form:
      hers && !collected && !payment.disputeOpen && !input.monthFrozen
        ? {
            // Folded to one line: open, the form read like something she still had to do (the founder, 24 December 2026: "I do not understand these").
            open: `${REFUND_WORDS.giveBackButton(fromMembership)}${payment.refundedCents > 0 ? " more" : ""}`,
            label: `${fromMembership ? "Give back to the member" : "Refund to the customer"} (US dollars, up to ${formatMoney(paid)})`,
            messageLabel: `Message to ${input.customer ?? "the customer"} (optional)`,
            button: REFUND_WORDS.giveBackButton(fromMembership),
            hint: fromMembership
              ? "This call was paid from the member's membership. What you give back is membership time again while they can still book from that month; after that, its money is paid back to their card. You can give back until your share is sent to you, and our fee is returned in the same proportion."
              : "You can refund until your share is sent to you. Our fee is returned in the same proportion, so a full refund gives the customer everything back.",
            maxCents: paid,
            fromMembership,
          }
        : null,
    collected: hers && collected ? (fromMembership ? COLLECTED_WORDS.member : COLLECTED_WORDS.card) : null,
  };
}
