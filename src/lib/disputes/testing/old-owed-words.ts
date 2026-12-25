/**
 * ONLY FOR TESTS (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h). Nothing of the website or of
 * the phone apps' door reads this file.
 *
 * This is src/lib/disputes/owed-words.ts as it was before its sentences became whole sentences of an area: the functions that put each line
 * together from pieces of English. It is kept so that the tests can hold, for every state, that the whole
 * sentences come out to the letter as the same English (../owed-words.test.ts). It is never changed with the words: when a sentence's
 * English is changed on purpose, the test that compares the two is changed with it.
 *
 * Below this line the file is as it was, but for where its imports point.
 */
/**
 * Money a host owes back, in words: what the website tells the host herself in her earnings box,
 * on the page of one take-back after a refund, and in the take-back paragraphs of a bank dispute's
 * page, and what the phone app says too (plans/45-phone-apps/16b-money-owed-back.md). One file, so
 * that the two cannot drift apart.
 *
 * Only the host's side is here. What the founder reads stays written in the website's pages. So do
 * the words a person typed (the reason for a refund, an objection, the answer to one): the pages
 * print them, and the app is never sent them.
 *
 * A sentence that names a moment hands it over as a moment, not as words. Whoever shows it writes
 * it out: on the page of one dispute and of one take-back, and on the app's screens about a host's
 * money, for the time zone saved on the reader's account, in the emails' words, so that a page has
 * one zone (plans/58-one-time-zone-on-a-screen.md); on the Hosting page, in the browser's own time.
 */
import type { HostDebt } from "@/db/schema";
import { APP_NAME } from "@/lib/home/app-name";

/** A piece of a sentence: plain words, words to stress (an amount), or an exact moment. */
export type OwedPart = string | { bold: string } | { day: Date };

/** Writes an amount out: "$12.38". */
type Money = (cents: number) => string;

export const OWED_WORDS = {
  // The list in the earnings box.
  listTitle: "Money I owe back, or that was taken back",
  /** The link of an entry: to the take-back's own page, or to its dispute's page. */
  read: "Read about this",
  readDispute: "Read about this dispute",

  // The page of one take-back after a refund.
  fellAwayHead: "This refund did not go through after all.",
  /** Followed by the reason, as a person at Connect typed it. */
  whyRefunded: `Why ${APP_NAME} decided this refund: `,
  /** Followed by the answer, as a person at Connect typed it. */
  ourAnswer: "Our answer: ",
  refused: "Stripe could not take it back yet. It is tried again once a day.",
  handHold: `A person at ${APP_NAME} is checking something about this one. Nothing is taken until they have.`,
  objectLabel: `If you think this is wrong, tell us why. Nothing is taken until a person at ${APP_NAME} has answered you.`,
  objectButton: "I think this is wrong",
  /** Followed by Connect's support address and a full stop. */
  writeTo: "If you think this is wrong, write to",
  /** What the press of "I think this is wrong" answers. */
  objectionTaken: `We have your objection. Nothing is taken until a person at ${APP_NAME} has answered you.`,

  // The take-back paragraphs of a bank dispute's page.
  notDelivered: "We could not reach you by email about this, so nothing is taken for now. Please check the email address of your account, or write to us.",
  /** Followed by Connect's support address and a full stop. */
  writeToStill: "If you still think this is wrong, write to",

  // Said by the phone app only.
  /** In the place of what a person at Connect typed: the reason for a refund, and the answer to an objection. */
  typedElsewhere: "The reason is in the email we sent you, and on the website.",
} as const;

// ---------------------------------------------------------------------------
// The list in the earnings box
// ---------------------------------------------------------------------------

/** One entry of the list: the amount and where it stands. The link stands after it. */
export function listEntryWords(
  debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "overpaidCents" | "takenAt" | "dueAt" | "refundId" | "noticeProblemToldAt" | "leftoverToldAt">,
  money: Money,
): OwedPart[] {
  // For one that is over: all that was owed (what the app took and what a person at Connect took by hand), never the row's own remainder, which can be nothing.
  const amount = money(debt.status === "taken" ? debt.amountCents + debt.byHandCents : debt.amountCents);
  switch (debt.status) {
    case "taken":
      return [
        `${amount} was taken back from your Stripe balance`,
        // A day only for what the app itself took: a part a person at Connect took by hand has its own day at Stripe.
        ...(debt.amountCents > 0 && debt.takenAt ? [`${debt.byHandCents > 0 ? `, the last ${money(debt.amountCents)}` : ""} on `, { day: debt.takenAt }] : []),
        `.${debt.leftoverToldAt ? ` It has since turned out not to be owed: a person at ${APP_NAME} gives it back to you.` : ""}${debt.overpaidCents > 0 ? ` Another ${money(debt.overpaidCents)} was taken on top of it: a person at ${APP_NAME} gives that back to you.` : ""}`,
      ];
    case "taking":
      return [`${amount} is being taken back now.`];
    case "settled":
      return [`${amount} was settled with ${APP_NAME} outside the app. Nothing more is owed for it.`];
    case "waiting":
      return [`${amount} is owed back: ${APP_NAME} refunded a payment you had already collected. ${APP_NAME} does not take it by itself; a person at ${APP_NAME} will write to you about it.`];
    case "objected":
      return [`${amount} is owed back, and you told us this is wrong. Nothing is taken until we have answered you.`];
    default: {
      const lead = `${amount} is owed back: you had collected your share of a payment ${debt.refundId ? `that ${APP_NAME} then refunded` : "the customer's bank then took back"}. ${APP_NAME} asks Stripe to take it from your Stripe balance `;
      const after =
        (!debt.dueAt && debt.noticeProblemToldAt ? " We could not reach you by email about this, so nothing is taken for now; please check the email address of your account." : "") +
        (debt.status === "told" ? " If you think this is wrong, you can say so on its page; nothing is taken then until we have answered you." : "");
      if (debt.dueAt) return [`${lead}from `, { day: debt.dueAt }, `.${after}`];
      return [`${lead}${debt.status === "answered" ? "not before 3 days after our answer to your objection reached you by email." : "not before 14 days after our email about it reached you."}${after}`];
    }
  }
}

// ---------------------------------------------------------------------------
// The page of one take-back after a refund
// ---------------------------------------------------------------------------

/** The page's title. */
export const titleWords = (afterRefund: boolean): string => `Money owed back after ${afterRefund ? "a refund" : "a lost bank dispute"}`;

/** After "This refund did not go through after all.": what happened, and what becomes of money she had already paid back for it (written out, or null). */
export const fellAwayWords = (paidBack: string | null): string =>
  `Stripe first confirmed it and then reported that it failed: the customer's bank sent the money back. So nothing is owed for it.${paidBack ? ` You had already paid ${paidBack} back for it. That money is yours: a person at ${APP_NAME} gives it back to you.` : ""}`;

/** What was refunded, to whom and for which payment. `fellAway`: the refund failed at Stripe after all. */
export function refundedWords(facts: { fellAway: boolean; customerName: string; refunded: string; what: string }): OwedPart[] {
  return [`${facts.fellAway ? `${APP_NAME} had wanted to give` : `${APP_NAME} has given`} ${facts.customerName} `, { bold: facts.refunded }, ` back for ${facts.what}. You had already collected your share of that payment, so the money came from ${APP_NAME}.`];
}

/** Her share before and after the refund, and what she owes, with one label for each state: what is owed now, what was paid, what was written before it fell away. */
export function refundSumWords(
  debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents">,
  refund: { shareBeforeCents: number | null; shareAfterCents: number | null; hostOwesCents: number },
  fellAway: boolean,
  money: Money,
): OwedPart[] {
  const label = fellAway
    ? "What had been written as owed back: "
    : debt.status === "taken" || debt.status === "settled"
      ? "What I owed back: "
      : debt.status === "cancelled"
        ? "What had been written as owed back: "
        : debt.byHandCents > 0
          ? "What I still owe back: "
          : "What I owe back: ";
  const cutShort = debt.amountCents + debt.byHandCents < refund.hostOwesCents;
  return [
    `Your share of that payment was ${money(refund.shareBeforeCents ?? 0)} before this refund and is ${money(refund.shareAfterCents ?? 0)} after it. ${label}`,
    { bold: money(fellAway || debt.status === "taken" ? debt.amountCents + debt.byHandCents : debt.amountCents) },
    `.${cutShort ? " (It is less than the difference: no more than that is left of what was really sent for this payment.)" : ""}`,
  ];
}

/** A part of it that a person at Connect took by hand at Stripe. The same sentence for the host and for the founder. */
export const byHandWords = (debt: Pick<HostDebt, "status" | "byHandCents">, fellAway: boolean, money: Money): string =>
  fellAway || debt.status === "taken"
    ? `Of that, ${money(debt.byHandCents)} was taken by a reversal a person at ${APP_NAME} made at Stripe.`
    : `${money(debt.byHandCents)} more was owed and has been taken already, by a reversal a person at ${APP_NAME} made at Stripe.`;

/** Money that was taken on top of what she owed: it is hers. */
export const overpaidWords = (amount: string): string => `${amount} was taken from your Stripe balance on top of what you owed. That money is yours: a person at ${APP_NAME} gives it back to you.`;

/** Where it stands. Nothing for one that is over and whose refund fell away: the box above it says all there is. */
export function standingWords(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "dueAt" | "takenAt" | "noticeProblemToldAt" | "repaidCents" | "costBookedCents">, fellAway: boolean, money: Money): OwedPart[] {
  switch (debt.status) {
    case "waiting":
      return [`${APP_NAME} does not take this amount by itself. A person at ${APP_NAME} will write to you about how it is settled. Until then nothing is taken.`];
    case "told":
    case "answered":
      if (debt.dueAt) return ["From ", { day: debt.dueAt }, `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`];
      if (debt.noticeProblemToldAt) return ["We could not confirm that our email about this reached you, so nothing is taken for now. Please check the email address of your account, or write to us."];
      if (debt.status === "answered") return [`We have answered your objection. ${APP_NAME} asks Stripe to take it back, not before 3 days after our answer reached you by email.`];
      return [`${APP_NAME} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.`];
    case "objected":
      return ["You told us this is wrong. Nothing is taken until we have answered you."];
    case "taking":
      return ["Stripe is being asked to take it back now."];
    case "taken":
      if (fellAway) return [];
      // A day only for what the app itself took: what a person at Connect took by hand has its own day at Stripe.
      if (debt.takenAt && debt.amountCents > 0) return [`Taken back from your Stripe balance${debt.byHandCents > 0 ? `, the last ${money(debt.amountCents)}` : ""} on `, { day: debt.takenAt }, ". Nothing more is owed for it."];
      return ["Paid in full. Nothing more is owed for it."];
    case "cancelled":
      return fellAway ? [] : ["Called off. Nothing is taken, and nothing is owed for it."];
    case "settled":
      // What Connect carries is what the books hold for it now: nothing, once the cause has fallen away.
      return fellAway
        ? [`It had been settled outside the app: ${money(debt.repaidCents ?? 0)} was paid back, and the rest was let go.`]
        : [`Settled outside the app: ${money(debt.repaidCents ?? 0)} was paid back${debt.costBookedCents > 0 ? `, and ${APP_NAME} carries the remaining ${money(debt.costBookedCents)}` : ""}. Nothing more is owed for it.`];
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// The take-back paragraphs of a bank dispute's page
// ---------------------------------------------------------------------------

/**
 * One take-back after a lost dispute: what was first owed, what a person at Connect has already
 * taken of it by hand, and where it stands. `leftover`: the bank has since decided the other way.
 */
export function disputeEntryWords(debt: Pick<HostDebt, "status" | "amountCents" | "byHandCents" | "dueAt" | "takenAt" | "repaidCents" | "costBookedCents" | "leftoverToldAt">, money: Money): OwedPart[] {
  // What was first owed. Where a reversal made by hand has paid part of it, what is left is said after it.
  const first: OwedPart[] = [{ bold: money(debt.amountCents + debt.byHandCents) }];
  if (debt.byHandCents > 0) {
    first.push(
      ["told", "objected", "answered"].includes(debt.status)
        ? ` (of which ${money(debt.byHandCents)} was already taken by a person at ${APP_NAME}, and ${money(debt.amountCents)} is still owed)`
        : ` (of which ${money(debt.byHandCents)} was taken by a reversal a person at ${APP_NAME} made at Stripe)`,
    );
  }
  switch (debt.status) {
    case "told":
    case "answered":
      if (debt.dueAt) return [...first, ": from ", { day: debt.dueAt }, `, ${APP_NAME} asks Stripe to take it back from your Stripe balance. Until then nothing is taken.`];
      if (debt.status === "answered") return [...first, `: we have answered your objection. ${APP_NAME} asks Stripe to take it back, not before 3 days after our answer reached you by email.`];
      return [...first, `: ${APP_NAME} asks Stripe to take it back from your Stripe balance, not before 14 days after our email about it reached you. Until then nothing is taken.`];
    case "objected":
      return [...first, ": you told us this is wrong. Nothing is taken until we have answered you."];
    case "taking":
      return [...first, ": Stripe is being asked to take it back now."];
    case "taken":
      // A day only for what the app itself took: what a person at Connect took by hand has its own day at Stripe.
      if (debt.takenAt && debt.amountCents > 0) return [...first, `: taken back${debt.byHandCents > 0 ? `, the last ${money(debt.amountCents)}` : ""} on `, { day: debt.takenAt }, "."];
      return [...first, ": taken back."];
    case "cancelled":
      return [...first, ": called off. Nothing is taken."];
    case "settled":
      // What Connect carries is what the books hold for it now: nothing, once the bank has decided the other way.
      return [
        ...first,
        debt.leftoverToldAt
          ? `: it had been settled outside the app. ${money(debt.repaidCents ?? 0)} was paid back, and the rest was let go.`
          : `: settled outside the app. ${money(debt.repaidCents ?? 0)} was paid back${debt.costBookedCents > 0 ? `, and ${APP_NAME} carries the remaining ${money(debt.costBookedCents)}` : ""}. Nothing more is owed for it.`,
      ];
    default:
      return first;
  }
}

/** Money that was taken on top of a dispute's take-back: it is hers. */
export const disputeOverpaidWords = (amount: string): string => `${amount} was taken from your Stripe balance on top of this. That money is yours: a person at ${APP_NAME} gives it back to you.`;

/** The bank decided the other way after she had paid: what she really paid back, whichever way, comes back to her. */
export const leftoverWords = (paidBack: string): string => `The bank has since let the payment stand. A person at ${APP_NAME} gives the ${paidBack} you paid back to you again.`;

// ---------------------------------------------------------------------------
// Said by the phone app only
// ---------------------------------------------------------------------------

/**
 * Above a dispute's take-back, once the bank has changed its decision: the loss is told as what
 * it was. (While the dispute is lost, the notice email's own opening stands there:
 * `lostWords` in takeback-words.ts.)
 */
export const lostAtFirstWords = (customerName: string, what: string): string =>
  `The dispute ${customerName}'s bank had opened over ${what} was lost at first: the bank had decided for the customer and taken the money back from ${APP_NAME}. You had already collected your share of that payment.`;
