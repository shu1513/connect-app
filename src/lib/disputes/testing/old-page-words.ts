/**
 * ONLY FOR TESTS (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h). Nothing of the website or of
 * the phone apps' door reads this file.
 *
 * This is src/lib/disputes/page-words.ts as it was before its sentences became whole sentences of an area: the functions that put each line
 * together from pieces of English. It is kept so that the tests can hold, for every state, that the whole
 * sentences come out to the letter as the same English (../page-words.test.ts). It is never changed with the words: when a sentence's
 * English is changed on purpose, the test that compares the two is changed with it.
 *
 * Below this line the file is as it was, but for where its imports point.
 */
/**
 * A bank dispute's own page, in words: what the website tells the host herself on the page of one
 * dispute and after a press of one of its two buttons, and what the phone app says too
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md). One file, so that the two cannot drift apart.
 *
 * Only the host's side is here. What the founder reads stays written in the website's page. The
 * sentences about each take-back are in owed-words.ts, the refusals of a choice in choose.ts, and
 * the bank's reason in status.ts.
 *
 * A sentence that names a moment hands it over as a moment, not as words. Whoever shows it writes
 * it out: on the page of one dispute and of one take-back, and on the app's screens about a host's
 * money, for the time zone saved on the reader's account, in the emails' words, so that a page has
 * one zone (plans/58-one-time-zone-on-a-screen.md); on the Hosting page, in the browser's own time.
 *
 * Which sentence belongs to which state is decided here, so the website's page and the app's door
 * cannot decide it differently.
 */
import type { OwedPart } from "./old-owed-words";
import type { Plan } from "../rules";
import { isAppeal, standingOf } from "../status";
import { APP_NAME } from "@/lib/home/app-name";

export const DISPUTE_WORDS = {
  // The four facts in the box at the top.
  amount: "Amount",
  reason: "The bank's reason",
  opened: "Opened",
  where: "Where it stands",

  // The choice.
  chooseHead: `What should ${APP_NAME} do?`,
  fight: "Fight it",
  fightWords:
    `${APP_NAME} sends the bank its record of this payment: what was paid for, and what the record shows of it. The bank then decides. If it decides for you, this dispute no longer holds the money for this payment back. If it decides for the customer, your share of it is no longer yours.`,
  giveBack: "Give the money back",

  /** Followed by Connect's support address and a full stop. */
  writeTo: "If you think something here is wrong, write to",

  // The box of take-backs, above its entries.
  takeBacksHead: `Money ${APP_NAME} takes back`,
  takeBacksWords: "You had collected your share of this payment before the bank decided for the customer.",
  /** For a host paid in the host's own name, when the dispute was lost before collecting (plans/78, part 3b). */
  takeBacksWordsAtOnce: "You had not collected your share of this payment yet when the bank decided for the customer. It was still in your Stripe account, and was taken back out of it.",

  // What a press of one of the two buttons answers.
  savedFight: `Saved. ${APP_NAME} sends the bank its record of this payment.`,
  savedGiveBack: `Saved. ${APP_NAME} tells the bank that it does not contest this dispute.`,
  wrong: "Something went wrong. Nothing was changed. Please try again.",

  // Said by the phone app only.
  /** The second button where the app asks once more. */
  no: "Not now",
  /** The heading of the short list on the earnings screen. */
  listTitle: "Bank disputes",
} as const;

/** The page's title: a bank's mere question reads differently from a dispute. */
export const titleWords = (question: boolean): string => (question ? "A bank's question about a payment" : "A bank dispute");

/** The opening sentence: whose bank, and what the payment was for (`what`, as the reader calls it). */
export const openingWords = (question: boolean, customerName: string, what: string): string => `${customerName}'s bank has ${question ? "asked about" : "opened a dispute over"} ${what}.`;

/** Where the dispute stands, in one sentence. */
export function whereWords(dispute: { stage: string; status: string; noAnswer: boolean }): string {
  const question = dispute.stage === "question";
  switch (standingOf(dispute.status)) {
    case "waiting":
      if (dispute.noAnswer) return "The bank is deciding by itself. It takes no answer to this one.";
      return question ? "The bank is waiting for an answer to its question." : "The bank is waiting for an answer.";
    case "with_bank":
      return isAppeal(dispute.status) ? "The bank is looking at it once more (an appeal)." : "The bank is deciding. That can take up to three months.";
    case "won":
      return "It has ended: the payment stands.";
    case "lost":
      return "It has ended: the bank decided for the customer.";
    case "closed":
      return question ? "The bank closed its question. It did not become a dispute." : "It was closed without a decision by the bank.";
  }
}

/** Under "What should Connect do?": until when she may choose, and what happens if she does not. */
export const chooseByWords = (askUntil: Date): OwedPart[] => ["Choose by ", { day: askUntil }, `. If you do not choose by then, ${APP_NAME} fights it. Your first choice stands: it cannot be changed afterwards.`];

/** What "Give the money back" does. `amount`: the disputed amount, written out. */
export const giveBackWords = (amount: string): string =>
  `${APP_NAME} tells the bank that it does not contest the dispute. This is not a refund from you: the bank has already taken the ${amount}, and it stays with the customer. Your share of it is no longer yours. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance, after a message with the amount and 14 days.`;

/** What was chosen, for a dispute with a choice: her own, or the one that stands when she made none in time. Null where the page says nothing about a choice. */
export function chosenWords(dispute: { stage: string; choice: string | null; chosenAs: string | null }): string | null {
  if (dispute.stage !== "chargeback" || !dispute.choice) return null;
  if (dispute.chosenAs !== "host") return `No choice was made in time (or there was no time to ask), so ${APP_NAME} fights it.`;
  return dispute.choice === "fight" ? "You chose: fight it." : "You chose: give the money back.";
}

/** What became of the answer to the bank. Null while nothing has been sent or decided. */
export function answerWords(dispute: { answer: string; answeredAt: Date | null }): OwedPart[] | null {
  const when: OwedPart[] = dispute.answeredAt ? [" on ", { day: dispute.answeredAt }, "."] : ["."];
  switch (dispute.answer) {
    case "proof":
      return [`${APP_NAME} sent the bank its record of this payment`, ...when];
    case "given_in":
      return [`${APP_NAME} told the bank that it does not contest this dispute`, ...when];
    case "sending":
      return [`${APP_NAME} is sending its answer to the bank now.`];
    case "not_ours":
      return [`${APP_NAME}'s own answer was not sent: the bank stopped waiting before it was due.`];
    case "unknown":
      return [`The bank has an answer or stopped waiting; whether it was ${APP_NAME}'s own could not be confirmed.`];
    default:
      return null;
  }
}

/**
 * A paragraph of what the dispute means for her money. In the one for a dispute that no longer
 * holds money back, one word leads to her earnings: the website makes it a link to her Hosting
 * page, the app opens her earnings screen.
 */
export type MeansLine = { kind: "network" | "open" | "lost"; words: string } | { kind: "free"; before: string; earnings: string; after: string };

/**
 * What the dispute means for her money, paragraph by paragraph, in the page's order. `plan`: what
 * Connect does about a dispute that waits (`planFor` in rules.ts). `amount`: the disputed amount,
 * written out.
 */
export function meansWords(dispute: { status: string; noAnswer: boolean }, plan: Plan, amount: string): MeansLine[] {
  const standing = standingOf(dispute.status);
  const lines: MeansLine[] = [];
  if (standing === "waiting" && plan === "leave" && !dispute.noAnswer) {
    lines.push({ kind: "network", words: `This is a dispute about the card network's own rules. Fighting one costs ${APP_NAME} 500 dollars each time, so ${APP_NAME} does not fight one of this size by itself.` });
  }
  if (standing === "waiting" || standing === "with_bank") {
    lines.push({ kind: "open", words: "While this is open, the money for this payment cannot be collected. The bank decides how it ends, and we will tell you when it has. Please do not contact the customer about it." });
  }
  if (standing === "won" || standing === "closed") {
    lines.push({ kind: "free", before: "This dispute no longer holds the money for this payment back. Your ", earnings: "earnings", after: " show when it can be collected." });
  }
  if (standing === "lost") {
    lines.push({
      kind: "lost",
      words: `Your share of the ${amount} the bank took back is no longer yours, and the money for this payment stays held back. If you had already collected it, ${APP_NAME} asks Stripe to take it back from your Stripe balance: you get a message with the amount first, and nothing is taken for 14 days after that.`,
    });
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Said by the phone app only
// ---------------------------------------------------------------------------

/** The one line on the home screen while a dispute waits for her choice. */
export const homeWords = (askUntil: Date): OwedPart[] => ["A bank dispute waits for your answer until ", { day: askUntil }, "."];
