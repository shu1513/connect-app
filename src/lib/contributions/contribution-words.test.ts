import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// Only words are tried here. Two of the files that say them also ask the database (./start.ts, ./refund.ts): their
// steps are the check scripts' to try.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { DIARY_NEWS_WORDS } from "@/lib/diary/news-words";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import { isRefusal } from "@/lib/home/refusal";
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";
import { markedEnglish, sentencesOf, translated } from "@/lib/home/translated";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid, saidIn } from "@/words/said";
import {
  amountRow,
  cardFormSaid,
  cardStepParts,
  endedLine,
  ENGLISH_CONTRIBUTION,
  headingWords,
  holdButton,
  leadParts,
  paymentCheckSaid,
  paymentLineWords,
  paymentTitle,
  payUntilParts,
  strongAmount,
  waitingTitle,
  whyEnded,
  type ContributionSaid,
  type LinkedPart,
  type PaymentLineFacts,
} from "./contribution-page";
import { CONTRIBUTION_REFUSALS } from "./contribution-refusals";
import { refusedSaid } from "./contribution-said";
import { CONTRIBUTION_TERMS } from "./contribution-terms-words";
import { CONTRIBUTION_WORDS } from "./contribution-words";
import { COLLECTED_FOR_HOST, NO_MORE_REFUNDS } from "./refund";
import { ContributionError, kindNotOffered, readAmount, readSuggested, readSum, SUGGESTED_AMOUNTS } from "./rules";
import { NOT_TAKING } from "./start";
import { TIP_PAGE_WORDS } from "./tip-page-words";
import { TIP_REFUSALS } from "./tip-refusals";
import { callDay } from "./tip-rules";
import { TIP_TERMS_WORDS } from "./tip-terms-words";
import type { PaymentState } from "./views";
import { agreementBox, agreementBoxQuoted, agreementBoxSaid, CONTRIBUTION_WORDING_VERSION, ENGLISH_CONTRIBUTION_TERMS, summarySentences, type ContributionTermsSaid } from "./wording";

/**
 * Contributions, the tip's own pages and the diary's news, word for word (plans/171, part 4, piece 4k). Their
 * sentences moved out of the pages and the code that wrote them and into five words objects
 * (./contribution-words.ts, ./contribution-terms-words.ts, ./contribution-refusals.ts, ./tip-page-words.ts and
 * src/lib/diary/news-words.ts):
 *
 *  1. every sentence of the five objects is pinned here, written out;
 *  2. what the pages are handed is compared with THE CODE AS IT STOOD BEFORE THE MOVE, copied below unchanged
 *     (src/app/contributions/[id]/page.tsx, ./wording.ts, ./views.ts, ./rules.ts and ./tip-rules.ts at commit
 *     f92cffba), over every reading there is;
 *  3. the five areas are the website's alone: the phone apps carry none of them.
 *
 * The database records what a person agreed to before the card step by a version that names the English wording
 * (`CONTRIBUTION_WORDING_VERSION`). Whoever changes a sentence of the summary or the box on purpose changes that
 * version with it, and then this file.
 */
const source = (file: string) => readFileSync(file, "utf8");

const PINNED = {
  newTitle: "Contribute",
  backToProject: "← {project}",
  contributeTo: "Contribute to {project}",
  projectBy: "A project by {host}.",
  pickAmount: "Please pick or type an amount.",
  chooseOnProject: "{problem} <page>Choose an amount on the project's page.</page>",
  pageTitle: "My contribution",
  heading: "My contribution to {project}",
  theProject: "the project",
  endedMonthly: "This monthly contribution has ended.",
  complete: "This contribution is complete.",
  ended: "This contribution has ended.",
  noFurtherMonth: "No further month is held or taken.",
  why: {
    paid: "It was paid.",
    stopped: "You stopped it.",
    cancelled: "You cancelled it.",
    cardStep: "The card step was not finished in time.",
    projectEnded: "The project has ended.",
    hostLetGo: "The host let the payment go.",
    switchOff: "It could not be taken while this was paused.",
    accountPaused: "It could not be taken while one of the two accounts was paused.",
    savedCard: "The card is one that is saved for something else on {app}, so it was not used. Please type a card for it.",
    givenUp: "No payment could be put in place for 7 days.",
    neverAgain: "Your bank told us not to try your card again.",
    cardGone: "The card saved for it is no longer there.",
    dispute: "Your bank disputed one of its charges.",
    holdLost: "Your bank let the hold go by itself.",
    notInTime: "The payment could not be taken in time.",
    other: "It can no longer go on.",
  },
  cardStep: "The card step",
  bankConfirmMonth: "Your bank wants you to confirm this month's payment",
  monthFailed: "This month's payment did not go through",
  monthPayment: "This month's payment",
  payOver: "The time to pay is over. We are checking with the bank what became of your payment. If your card was held in time, this page shows it in a moment. If not, nothing is charged.",
  hold: "Hold {amount}",
  notReached: "We could not reach the payment service just now, so the card form cannot be shown. Please reload this page in a moment.",
  cancelNothing: "Cancel, nothing is charged",
  skipMonth: "Skip this month",
  payments: "Its payments",
  payment: "Its payment",
  monthLine: "{amount}, month {number}",
  held: "Held on your card. The money is taken on <when></when>. Until then you can cancel this payment, and nothing is charged.",
  failed: "This payment did not go through. Nothing has been charged. You can pay above.",
  confirm: "Your bank wants you to confirm this payment. Nothing has been charged. You can do that above.",
  cancelling: "We are cancelling this payment. This page says so once that is done.",
  cancelledHeld: "Cancelled. The hold was let go, and nothing was charged.",
  cancelled: "Cancelled. Nothing was charged.",
  stop: "Stop contributing",
  nothingToPay: "There is nothing to pay at the moment. This page shows how your contribution stands.",
  cancellingNotice: "We are cancelling this payment. This page says so once it is done; only then is it certain that nothing was charged.",
  tickToStop: "Tick the box to stop contributing. Nothing was changed.",
  stopped: "Your contribution has stopped. No further month is held or taken.",
  wentWrong: "Something went wrong. Please look at this page again to see how things stand, and try again.",
};

const PINNED_TERMS = {
  payMonthly: "You pay {amount} every month, starting with a hold today, until you stop.",
  payOnce: "You pay {amount}, once.",
  heldMonthly: "Each month the amount is first only held on your card, and normally taken three days later. Until it is taken you can cancel that month's payment and pay nothing for it.",
  heldOnce: "The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.",
  bank: "A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.",
  supports: "Your contribution supports {host}'s project \"{project}\". It does not buy a call or any promised reward.",
  noCharity: "It is not a donation to a charity, and it gives you no charitable tax deduction.",
  givingBack: "Once money has been taken, giving it back is {host}'s decision.",
  stopAnyTime: "You can stop at any time on \"My account\", under \"Projects I support\". It takes effect at once: no further month is held or taken. Money that was already taken is not returned by stopping.",
  box: "I agree that {app} holds {amount} on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.",
  once: "{amount}, once",
  monthly: "{amount} every month",
  cardNext: "The next step asks for your card. Nothing is held until you have paid there.",
  leadOnce: "{amount}, once, to <project>{host}'s project</project>. It supports the project; it does not buy a call or any promised reward.",
  leadMonthly: "{amount} every month, to <project>{host}'s project</project>. It supports the project; it does not buy a call or any promised reward.",
  tipLead: "{amount}, once: a tip for <call>your call with {host}</call>. Of it, {reaches} is for {host} and {fee} is the payment fee. It is a thank-you; it does not buy a call or any promised reward.",
  tipLeadNoCard: "{amount}, once: a tip for <call>your call with {host}</call>. It is a thank-you; it does not buy a call or any promised reward.",
  accountPaused: "This monthly contribution is paused, because one of the two accounts was paused. No new payment is started while it is paused. When that pause is over it carries on by itself, and the months in between are never charged; we write to you when that happens. You can stop it at any time.",
  heldFirst: "<b>{amount}</b> is first only held on your card, and taken three days later (sooner if your bank makes the hold shorter; this page then shows the exact moment). Until it is taken you can cancel it and pay nothing.",
  cardKept: "The card you use here is kept for the monthly payment.",
  payUntilUndone: "You can pay until <when></when>. After that nothing is charged and this contribution is undone.",
  tipPayUntilUndone: "You can pay until <when></when>. After that nothing is charged and this tip is undone.",
  payUntilStopped: "You can pay until <when></when>. After that your monthly contribution is stopped, and nothing is owed.",
  skipsOnly: "This skips this month only. Your contribution goes on.",
  decision: "Giving it back is {host}'s decision.",
  stopping: "Stopping takes effect at once: no further month is held or taken, and a payment that is only held is let go. Money that was already taken is not returned by stopping.",
  stopTick: "Yes, stop my monthly contribution.",
};

const PINNED_REFUSALS = {
  smallest: "The smallest contribution is {amount}.",
  largest: "The largest contribution is {amount}.",
  tooLarge: "That amount is too large.",
  typeAmount: "Please type an amount in dollars, like 25 or 25.50.",
  suggestUpTo: "You can suggest up to {most, plural, one {# amount} other {# amounts}}.",
  notTaking: "This project is not taking contributions at the moment.",
  openAgain: "Please open the page again. Nothing was started.",
  wordingChanged: "The wording of this page has changed since you opened it. Please read it again before you contribute.",
  projectEnded: "This project has ended and takes no contributions.",
  ownProject: "This is your own project.",
  accountNotFound: "Account not found.",
  paused: "Your account is paused, so you cannot contribute at the moment.",
  tickToAgree: "Please tick the box to agree before you contribute every month.",
  noMonthly: "This project does not take monthly contributions at the moment.",
  onlyMonthly: "This project only takes monthly contributions at the moment.",
  alreadyMonthly: "You already contribute to this project every month. You find it on \"My account\", under \"Projects I support\".",
  tipShareChanged: "What the host receives of this tip has changed since you opened this page. Please read it again before you give a tip.",
  tipWordingChanged: "The wording of this page has changed since you opened it. Please read it again before you give a tip.",
  contributionNotFound: "Contribution not found.",
  onlyMonthlyStops: "Only a monthly contribution can be stopped. A single payment can be cancelled while it is held.",
  alreadyTaken: "This payment's money has already been taken. Giving it back is a refund.",
  alreadyCancelled: "This payment was already cancelled.",
  nothingHeld: "Nothing is held for this payment at the moment.",
  openAgainRefund: "Please open the page again. Nothing was refunded.",
  giveAmount: "Please give an amount to refund.",
  notTaken: "This payment's money has not been taken, so there is nothing to refund.",
  disputed: "This charge is disputed at the contributor's bank, so nothing can be refunded from it now.",
  paidBackInFull: "This payment is already being paid back in full.",
  shareBeingSent: "This share is being sent to the host right now. Please try again in a few minutes.",
  collected: "This contribution has already been collected, so only {app} can refund it now. If {app} does, you owe your share of it back.",
  onlyLeft: "Only {amount} of this payment can still be refunded.",
  allRefunded: "All of this payment has been refunded already.",
  noMoreRefunds: "A refund of this payment failed before, and Stripe takes no other refund of such a payment. Nothing was refunded now. {app} pays back what is owed another way.",
};

const PINNED_TIP_PAGE = {
  backToCall: "← My call with {host}",
  title: "A thank-you for {host}",
  chooseOnCall: "{problem} <page>Choose an amount on the call's page.</page>",
  confirm: "Confirm",
  seeFee: "Continue",
  feeNotKnown: "We could not read your card just now. Please try again.",
  heading: "My tip for {host}",
  complete: "This tip is complete.",
  ended: "This tip has ended.",
  lettingGo: "The tip is being let go. This page says so once that is done.",
  refundOnWay: "The refund of {amount} is on its way to the customer's card.",
};

const PINNED_DIARY = {
  title: "News from my hosts",
  inProject: "<b>{host}</b> in {project}",
  picture: "A picture from this post",
};

// ---------------------------------------------------------------------------------------------------------------
// The code as it stood before plans/171, piece 4k, unchanged but for three things: a moment the browser writes
// (`<LocalTime iso=… />`) is written here as "⟨iso⟩", words inside a link as "[…]" and words in strong letters as
// "*…*"; and the page's own values (`contribution.amountCents`, …) are read from what the new code is handed.
const time = (iso: string) => `⟨${iso}⟩`;
const read = (parts: SentencePart[]) => parts.map((part) => (typeof part === "string" ? part : "time" in part ? time(part.time) : `*${part.bold}*`)).join("");
const readLinked = (parts: LinkedPart[], links: Record<string, boolean>) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : links[part.to] ? `[${part.text}]` : part.text)).join("");
const money = moneyText;
const WHEN = "2026-12-27T18:00:00.000Z";
const TAKEN_AT = "2026-12-24T09:30:00.000Z";

/** src/lib/contributions/wording.ts at commit f92cffba. */
function summaryBefore(input: { kind: "once" | "monthly"; amountCents: number; hostName: string; projectName: string }): string[] {
  const { kind, amountCents, hostName, projectName } = input;
  const amount = money(amountCents);
  return [
    kind === "monthly" ? `You pay ${amount} every month, starting with a hold today, until you stop.` : `You pay ${amount}, once.`,
    kind === "monthly"
      ? `Each month the amount is first only held on your card, and normally taken three days later. Until it is taken you can cancel that month's payment and pay nothing for it.`
      : `The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.`,
    `A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.`,
    `Your contribution supports ${hostName}'s project "${projectName}". It does not buy a call or any promised reward.`,
    `It is not a donation to a charity, and it gives you no charitable tax deduction.`,
    `Once money has been taken, giving it back is ${hostName}'s decision.`,
    ...(kind === "monthly" ? [`You can stop at any time on "My account", under "Projects I support". It takes effect at once: no further month is held or taken. Money that was already taken is not returned by stopping.`] : []),
  ];
}
const boxBefore = (amount: string) => `I agree that ${APP_NAME} holds ${amount} on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.`;

/** src/lib/contributions/views.ts at commit f92cffba. */
function endedWordsBefore(how: string | null): string {
  switch (how) {
    case "paid":
      return "It was paid.";
    case "stopped":
      return "You stopped it.";
    case "cancelled":
      return "You cancelled it.";
    case "card_step":
      return "The card step was not finished in time.";
    case "project_ended":
      return "The project has ended.";
    case "host_let_go":
      return "The host let the payment go.";
    case "switch":
      return "It could not be taken while this was paused.";
    case "account_paused":
      return "It could not be taken while one of the two accounts was paused.";
    case "saved_card":
      return `The card is one that is saved for something else on ${APP_NAME}, so it was not used. Please type a card for it.`;
    case "given_up":
      return "No payment could be put in place for 7 days.";
    case "never_again":
      return "Your bank told us not to try your card again.";
    case "card_gone":
      return "The card saved for it is no longer there.";
    case "dispute":
      return "Your bank disputed one of its charges.";
    case "hold_lost":
      return "Your bank let the hold go by itself.";
    case "not_taken_in_time":
    case "no_hold_end":
      return "The payment could not be taken in time.";
    default:
      return "It can no longer go on.";
  }
}
const ENDINGS = [null, "paid", "stopped", "cancelled", "card_step", "project_ended", "host_let_go", "switch", "account_paused", "saved_card", "given_up", "never_again", "card_gone", "dispute", "hold_lost", "not_taken_in_time", "no_hold_end", "something new"];

/** src/app/contributions/[id]/page.tsx at commit f92cffba: the heading, the lines under it, and the paragraph of one that ended. */
const headingBefore = (tip: boolean, hostName: string, projectName: string) => (tip ? `My tip for ${hostName}` : `My contribution to ${projectName}`);
function leadBefore(input: { kind: string; amountCents: number; tipCents: number; hostName: string; linked: boolean }): string {
  const { hostName } = input;
  const link = (text: string) => (input.linked ? `[${text}]` : text);
  if (input.kind === "tip") return `${money(input.amountCents)}, once: a tip for ${link(`your call with ${hostName}`)}. Of it, ${money(input.tipCents)} is for ${hostName} and ${money(input.amountCents - input.tipCents)} is the payment fee. It is a thank-you; it does not buy a call or any promised reward.`;
  return `${money(input.amountCents)}${input.kind === "monthly" ? " every month" : ", once"}, to ${link(`${hostName}'s project`)}. It supports the project; it does not buy a call or any promised reward.`;
}
function endedBefore(kind: string, endedHow: string | null): string {
  const monthly = kind === "monthly";
  const tip = kind === "tip";
  return `${monthly ? "This monthly contribution has ended." : endedHow === "paid" ? `This ${tip ? "tip" : "contribution"} is complete.` : `This ${tip ? "tip" : "contribution"} has ended.`} ${endedWordsBefore(endedHow)}${monthly ? " No further month is held or taken." : ""}`;
}
const waitingTitleBefore = (waiting: { number: number; needsAction: boolean; firstFailedAt: Date | null }) =>
  waiting.number === 1 ? "The card step" : waiting.needsAction ? "Your bank wants you to confirm this month's payment" : waiting.firstFailedAt ? "This month's payment did not go through" : "This month's payment";
const cardStepBefore = (amountCents: number, monthly: boolean) =>
  `*${money(amountCents)}* is first only held on your card, and taken three days later (sooner if your bank makes the hold shorter; this page then shows the exact moment). Until it is taken you can cancel it and pay nothing.${monthly ? " The card you use here is kept for the monthly payment." : ""}`;
const payUntilUndoneBefore = (tip: boolean, until: string) => `You can pay until ${time(until)}. After that nothing is charged and this ${tip ? "tip" : "contribution"} is undone.`;
const payUntilStoppedBefore = (until: string) => `You can pay until ${time(until)}. After that your monthly contribution is stopped, and nothing is owed.`;
const paymentTitleBefore = (amountCents: number, number: number, monthly: boolean) => `${money(amountCents)}${monthly ? `, month ${number}` : ""}`;
/** One payment in the list: its paragraphs, and the paler sentence under a taken one. */
function paymentLineBefore(facts: PaymentLineFacts): { paragraphs: string[]; decision: string | null } {
  const { state } = facts;
  const paragraphs: string[] = [];
  let decision: string | null = null;
  if (state === "held" && facts.takeAt) paragraphs.push(`Held on your card. The money is taken on ${time(facts.takeAt)}. Until then you can cancel this payment, and nothing is charged.`);
  if (state === "to_pay") paragraphs.push("Waiting for my card.");
  if (state === "failed") paragraphs.push("This payment did not go through. Nothing has been charged. You can pay above.");
  if (state === "confirm") paragraphs.push("Your bank wants you to confirm this payment. Nothing has been charged. You can do that above.");
  if (state === "cancelling") paragraphs.push("We are cancelling this payment. This page says so once that is done.");
  if (state === "cancelled") paragraphs.push(facts.everHeld ? "Cancelled. The hold was let go, and nothing was charged." : "Cancelled. Nothing was charged.");
  if (state === "problem") paragraphs.push(`Something about this payment needs a look by ${APP_NAME}. Nothing more happens to it until then.`);
  if (state === "taken" && facts.takenAt) {
    paragraphs.push(`${money(facts.takenCents ?? facts.amountCents)} was taken on ${time(facts.takenAt)}.`);
    if (facts.refundedCents > 0) paragraphs.push(`${money(facts.refundedCents)} of it was paid back to your card.`);
    if (facts.refundUnderWayCents > 0) paragraphs.push(`${money(facts.refundUnderWayCents)} is on its way back to your card.`);
    if (facts.refundedCents === 0 && facts.refundUnderWayCents === 0 && !facts.disputed) decision = `Giving it back is ${facts.hostName}'s decision.`;
  }
  return { paragraphs, decision };
}
/** src/lib/contributions/tip-rules.ts at commit f92cffba. */
const callDayBefore = (person: { timeZone: string | null }, startsAt: Date) => new Intl.DateTimeFormat("en-US", { timeZone: person.timeZone ?? "America/New_York", month: "long", day: "numeric" }).format(startsAt);
// ---------------------------------------------------------------------------------------------------------------

const STATES: PaymentState[] = ["to_pay", "failed", "confirm", "held", "cancelling", "cancelled", "problem", "taken"];
/** Every reading of one payment's line: each state, with and without its moments, a hold, something back, a dispute. */
function everyLine(): PaymentLineFacts[] {
  const all: PaymentLineFacts[] = [];
  for (const state of STATES)
    for (const takeAt of [null, WHEN])
      for (const takenAt of [null, TAKEN_AT])
        for (const everHeld of [false, true])
          for (const [refundedCents, refundUnderWayCents] of [[0, 0], [700, 0], [0, 300], [700, 300]])
            for (const disputed of [false, true])
              for (const takenCents of [null, 2400]) all.push({ state, amountCents: 2500, takeAt, takenAt, takenCents, everHeld, refundedCents, refundUnderWayCents, disputed, hostName: "Hana O'Neil" });
  return all;
}

describe("contributions, the tip's own pages and the diary's news: five areas, to the letter (plans/171, piece 4k)", () => {
  it("each area holds exactly the pinned sentences, and nothing else", () => {
    expect(CONTRIBUTION_WORDS).toEqual(PINNED);
    expect(CONTRIBUTION_TERMS).toEqual(PINNED_TERMS);
    expect(CONTRIBUTION_REFUSALS).toEqual(PINNED_REFUSALS);
    expect(TIP_PAGE_WORDS).toEqual(PINNED_TIP_PAGE);
    expect(DIARY_NEWS_WORDS).toEqual(PINNED_DIARY);
    expect(AREAS.contribution).toBe(CONTRIBUTION_WORDS);
    expect(AREAS["contribution-terms"]).toBe(CONTRIBUTION_TERMS);
    expect(AREAS["contribution-refusals"]).toBe(CONTRIBUTION_REFUSALS);
    expect(AREAS["tip-page"]).toBe(TIP_PAGE_WORDS);
    expect(AREAS["diary-news"]).toBe(DIARY_NEWS_WORDS);
    // (Plans/182, decision 12, added three: a tip's lead before its card is known, and the two of its card step.)
    expect([CONTRIBUTION_WORDS, CONTRIBUTION_TERMS, CONTRIBUTION_REFUSALS, TIP_PAGE_WORDS, DIARY_NEWS_WORDS].map((area) => sentencesOf(area).length)).toEqual([53, 27, 33, 11, 3]);
  });

  it("the recorded version of the wording is as it was", () => {
    expect(CONTRIBUTION_WORDING_VERSION).toBe("2026-12-24");
  });

  it("the five areas stand together in the list, in the order they were added", () => {
    // (Not "at the end": later pieces add their areas after these.)
    const names = Object.keys(AREAS);
    expect(names.slice(names.indexOf("contribution"), names.indexOf("contribution") + 5)).toEqual(["contribution", "contribution-terms", "contribution-refusals", "tip-page", "diary-news"]);
  });

  it("a sentence stands once: none of the five areas repeats a sentence of another area, but for three of the terms", () => {
    const mine = ["contribution", "contribution-terms", "contribution-refusals", "tip-page", "diary-news"];
    const found: string[] = [];
    for (const area of mine) {
      for (const { name, english } of sentencesOf(AREAS[area as Area])) {
        for (const other of Object.keys(AREAS)) {
          if (other === area) continue;
          for (const there of sentencesOf(AREAS[other as Area])) if (there.english === english) found.push(`${area}.${name} = ${other}.${there.name}`);
        }
      }
    }
    // A contribution's terms and a tip's are two agreed wordings, each recorded by its own version: three of their
    // sentences read alike today, and each wording keeps its own.
    // And "Contribute" is two things, the name of a page and a button on the project's diary, which a language may
    // say differently. And "Continue" is two buttons: the one under the card of a tip whose fee follows the card
    // (plans/182, decision 12), which shows the fee and holds nothing, and the one of the sign-in pages.
    // Everything else stands once: a membership's card step and card form, a host's list of
    // contributions and the link to her diary each said a sentence of these pages first, and it is read from there.
    // A REFUSAL never stands twice (it is looked up by its words).
    expect(found.sort()).toEqual([
      "contribution-terms.bank = tip-terms.bank",
      "contribution-terms.givingBack = tip-terms.givingBack",
      "contribution-terms.heldOnce = tip-terms.held",
      "contribution.newTitle = project-diary.contribute",
      "tip-page.seeFee = sign-in.goOn",
    ]);
    for (const pair of found) expect(pair).not.toMatch(/-refusals\./);
  });

  it("what another area said first is read from it, to the letter: a membership's card step and card form, the diary's link", () => {
    expect([AREAS.membership.cardContinue, AREAS.membership.payNowButton, AREAS.membership.payNowSmall, AREAS.membership.yourHost]).toEqual(["Continue to the card step", "Pay now", "The next step asks for your card.", "your host"]);
    expect([AREAS["membership-web"].bankDidNotApprove, AREAS["membership-web"].cardNotUsed, AREAS["membership-web"].bankWantsApproval, AREAS["membership-web"].toMyBank]).toEqual([
      "Your bank did not approve the payment. Please try again, or use another card.",
      "Your card could not be used. Please try another card.",
      "Your bank wants you to approve this payment.",
      "Continue to my bank",
    ]);
    expect(AREAS["project-diary"].read).toBe("Read the diary");
    expect(AREAS.contribution.endedMonthly).toBe("This monthly contribution has ended.");
    // None of them stands in these areas any more.
    const mine = ["contribution", "contribution-terms", "contribution-refusals", "tip-page", "diary-news"].flatMap((area) => sentencesOf(AREAS[area as Area]).map((one) => one.english));
    for (const english of ["Continue to the card step", "Pay now", "The next step asks for your card.", "your host", "Continue to my bank", "Read the diary"]) expect(mine, english).not.toContain(english);
  });

  it("the screens go on saying \"thank-you\" and \"tip\" where they did, and \"Pay now\" stays as found", () => {
    expect(TIP_PAGE_WORDS.title).toBe("A thank-you for {host}");
    expect(TIP_PAGE_WORDS.heading).toBe("My tip for {host}");
    expect(CONTRIBUTION_TERMS.tipLead).toContain("a tip for <call>your call with {host}</call>");
    expect(CONTRIBUTION_TERMS.tipLead).toContain("It is a thank-you;");
    expect(ENGLISH_CONTRIBUTION.shared.payNow).toBe("Pay now");
  });
});

describe("what a person agrees to before they contribute (the area \"contribution-terms\")", () => {
  it("reads in English exactly as the code before the move wrote it, once and monthly, for every amount", () => {
    for (const kind of ["once", "monthly"] as const) {
      for (const amountCents of [500, 2550, 100000, 10000000]) {
        const input = { kind, amountCents, hostName: "Hana O'Neil", projectName: 'The "Blue" Album' };
        expect(summarySentences(input), `${kind} ${amountCents}`).toEqual(summaryBefore(input));
        expect(summarySentences(input, ENGLISH_CONTRIBUTION_TERMS), `${kind} ${amountCents}`).toEqual(summaryBefore(input));
        expect(strongAmount(input), `${kind} ${amountCents}`).toBe(`${money(amountCents)}${kind === "monthly" ? " every month" : ", once"}`);
        expect(agreementBoxSaid(amountCents)).toBe(boxBefore(money(amountCents)));
        expect(agreementBox(amountCents)).toBe(boxBefore(money(amountCents)));
      }
    }
    expect(summarySentences({ kind: "once", amountCents: 2500, hostName: "Hana", projectName: "Album" })).toEqual([
      "You pay $25.00, once.",
      "The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.",
      "A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.",
      'Your contribution supports Hana\'s project "Album". It does not buy a call or any promised reward.',
      "It is not a donation to a charity, and it gives you no charitable tax deduction.",
      "Once money has been taken, giving it back is Hana's decision.",
    ]);
    expect(summarySentences({ kind: "monthly", amountCents: 1000, hostName: "Hana", projectName: "Album" })).toHaveLength(7);
  });

  it("an older box is quoted in English as it read then, whatever is translated", () => {
    expect(agreementBox(2500, "2026-11-19")).toBe("I agree that Connect holds $25.00 on my card today and every month, and takes it three days later each time, until I cancel.");
    expect(agreementBox(2500, "2026-12-10")).toBe("I agree that Creator Blvd holds $25.00 on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.");
    expect(agreementBox(2500, "never")).toBe(agreementBox(2500));
  });

  it("a translated sentence may put its blanks in another order, and a sentence that waits stays English", () => {
    const german: ContributionTermsSaid = {
      language: "de",
      terms: translated(CONTRIBUTION_TERMS, {
        supports: [CONTRIBUTION_TERMS.supports, "„{project}“ von {host}: dafür ist Ihr Beitrag. Er kauft keinen Anruf und keine Gegenleistung."],
        box: [CONTRIBUTION_TERMS.box, "Ich bin einverstanden: {amount} werden heute und jeden Monat von {app} auf meiner Karte reserviert."],
        payOnce: [CONTRIBUTION_TERMS.payOnce, "Einmal {amount}."],
      }),
    };
    const input = { kind: "once" as const, amountCents: 2500, hostName: "Hana", projectName: "Album" };
    const sentences = summarySentences(input, german);
    expect(sentences[0]).toBe("Einmal $25.00.");
    expect(sentences[3]).toBe("„Album“ von Hana: dafür ist Ihr Beitrag. Er kauft keinen Anruf und keine Gegenleistung.");
    expect([sentences[1], sentences[2], sentences[4], sentences[5]]).toEqual([summaryBefore(input)[1], summaryBefore(input)[2], summaryBefore(input)[4], summaryBefore(input)[5]]);
    expect(agreementBoxSaid(1000, german)).toBe(`Ich bin einverstanden: $10.00 werden heute und jeden Monat von ${APP_NAME} auf meiner Karte reserviert.`);
    // The email that confirms a monthly contribution quotes today's box in its RECEIVER's words (part 5, piece 5i),
    // and an older one in English, as it was recorded (./emails.test.ts). `agreementBox` itself stays English.
    expect(agreementBoxQuoted(1000, CONTRIBUTION_WORDING_VERSION, german)).toBe(agreementBoxSaid(1000, german));
    expect(agreementBoxQuoted(1000, "2026-11-20", german)).toBe(agreementBox(1000, "2026-11-20"));
    expect(agreementBoxQuoted(1000, undefined)).toBe(boxBefore("$10.00"));
    expect(agreementBox(1000)).toBe(boxBefore("$10.00"));
  });
});

describe("the page of a contribution and of a tip (the areas \"contribution\", \"contribution-terms\", \"tip-page\")", () => {
  it("the heading, the lines under it and the paragraph of one that ended read in English as the page before the move wrote them", () => {
    for (const hostName of ["Hana O'Neil", "the host"]) {
      expect(headingWords({ tip: true, hostName, projectName: "Album" })).toBe(headingBefore(true, hostName, "Album"));
      expect(headingWords({ tip: false, hostName, projectName: "the project" })).toBe(headingBefore(false, hostName, "the project"));
      for (const kind of ["once", "monthly", "tip"]) {
        for (const linked of [false, true]) {
          const input = { kind, amountCents: 2500, tipCents: 2382, hostName };
          expect(readLinked(leadParts(input), { call: linked, project: linked }), `${kind} ${linked}`).toBe(leadBefore({ ...input, linked }));
        }
        for (const endedHow of ENDINGS) expect(endedLine({ kind, endedHow }), `${kind} ${endedHow}`).toBe(endedBefore(kind, endedHow));
      }
    }
    for (const how of ENDINGS) expect(whyEnded(how), String(how)).toBe(endedWordsBefore(how));
    // The mark of a tip's lines leads to the call, the mark of a contribution's to the project.
    expect(leadParts({ kind: "tip", amountCents: 500, tipCents: 455, hostName: "Hana" })).toEqual(["$5.00, once: a tip for ", { to: "call", text: "your call with Hana" }, ". Of it, $4.55 is for Hana and $0.45 is the payment fee. It is a thank-you; it does not buy a call or any promised reward."]);
    expect(leadParts({ kind: "monthly", amountCents: 1000, tipCents: 1000, hostName: "Hana" })).toEqual(["$10.00 every month, to ", { to: "project", text: "Hana's project" }, ". It supports the project; it does not buy a call or any promised reward."]);
    expect(endedLine({ kind: "monthly", endedHow: "stopped" })).toBe("This monthly contribution has ended. You stopped it. No further month is held or taken.");
    expect(endedLine({ kind: "tip", endedHow: "paid" })).toBe("This tip is complete. It was paid.");
  });

  it("a name that holds a mark stays the letters it is", () => {
    const odd = "<call>Hana</call> {fee}";
    expect(readLinked(leadParts({ kind: "tip", amountCents: 500, tipCents: 455, hostName: odd }), { call: true })).toBe(leadBefore({ kind: "tip", amountCents: 500, tipCents: 455, hostName: odd, linked: true }));
    expect(amountRow("Please pick or type an amount.", "project")).toEqual(["Please pick or type an amount. ", { to: "page", text: "Choose an amount on the project's page." }]);
    expect(amountRow("<page>odd</page>", "call")).toEqual(["<page>odd</page> ", { to: "page", text: "Choose an amount on the call's page." }]);
  });

  it("the card step reads as before: its heading, what is held, until when, and the button", () => {
    for (const number of [1, 2])
      for (const needsAction of [false, true])
        for (const firstFailedAt of [null, new Date(WHEN)]) expect(waitingTitle({ number, needsAction, firstFailedAt })).toBe(waitingTitleBefore({ number, needsAction, firstFailedAt }));
    for (const monthly of [false, true]) expect(read(cardStepParts({ amountCents: 2500, monthly }))).toBe(cardStepBefore(2500, monthly));
    expect(cardStepParts({ amountCents: 2500, monthly: false })[0]).toEqual({ bold: "$25.00" });
    for (const tip of [false, true]) {
      expect(read(payUntilParts({ after: "undone", tip, until: WHEN }))).toBe(payUntilUndoneBefore(tip, WHEN));
      expect(read(payUntilParts({ after: "stopped", tip, until: WHEN }))).toBe(payUntilStoppedBefore(WHEN));
    }
    expect(holdButton(2500)).toBe(`Hold ${money(2500)}`);
    expect(cardFormSaid()).toEqual({
      bankNotApproved: "Your bank did not approve the payment. Please try again, or use another card.",
      cardNotUsed: "Your card could not be used. Please try another card.",
      notConfirmed: "The payment could not be confirmed yet. Please reload the page in a moment.",
      bankWants: "Your bank wants you to approve this payment.",
      toBank: "Continue to my bank",
      oneMoment: "One moment…",
      // The two of the card step of a tip whose fee follows the card (plans/182, decision 12).
      seeFee: "Continue",
      feeNotKnown: "We could not read your card just now. Please try again.",
    });
    expect(paymentCheckSaid()).toEqual({ checking: "Checking…", checkAgain: "Check again" });
  });

  it("a tip whose fee follows the card says no amount for the host before its card is known (plans/182, decision 12)", () => {
    expect(leadParts({ kind: "tip", amountCents: 1000, tipCents: null, hostName: "Maya" })).toEqual(["$10.00, once: a tip for ", { to: "call", text: "your call with Maya" }, ". It is a thank-you; it does not buy a call or any promised reward."]);
    expect(leadParts({ kind: "tip", amountCents: 1000, tipCents: null, hostName: "Tom", currency: "aud" })).toEqual(["A$10.00, once: a tip for ", { to: "call", text: "your call with Tom" }, ". It is a thank-you; it does not buy a call or any promised reward."]);
    // Once the hold is placed, what reaches her is known to the cent, and the usual lead says it.
    expect(readLinked(leadParts({ kind: "tip", amountCents: 1000, tipCents: 953, hostName: "Tom", currency: "aud" }), {})).toBe("A$10.00, once: a tip for your call with Tom. Of it, A$9.53 is for Tom and A$0.47 is the payment fee. It is a thank-you; it does not buy a call or any promised reward.");
    // A host who cannot be named is called in the language of the sentence, here too.
    expect(readLinked(leadParts({ kind: "tip", amountCents: 1000, tipCents: null, hostName: () => "the host" }), { call: true })).toBe("$10.00, once: a tip for [your call with the host]. It is a thank-you; it does not buy a call or any promised reward.");
    // A contribution to a project has no such lead: without an amount for the host it reads as it always did.
    expect(readLinked(leadParts({ kind: "once", amountCents: 2500, tipCents: null, hostName: "Hana" }), {})).toBe(leadBefore({ kind: "once", amountCents: 2500, tipCents: 2500, hostName: "Hana", linked: false }));
  });

  it("a tip in Australian dollars reads \"A$\" in every amount of its pages (plans/182, part 8)", () => {
    expect(strongAmount({ kind: "once", amountCents: 1000, currency: "aud" })).toBe("A$10.00, once");
    expect(read(cardStepParts({ amountCents: 1000, monthly: false, currency: "aud" }))).toBe(cardStepBefore(1000, false).replace("*$10.00*", "*A$10.00*"));
    expect(cardStepParts({ amountCents: 1000, monthly: false, currency: "aud" })[0]).toEqual({ bold: "A$10.00" });
    expect(holdButton(1000, ENGLISH_CONTRIBUTION, "aud")).toBe("Hold A$10.00");
    expect(paymentTitle({ amountCents: 1000, number: 1, monthly: false, currency: "aud" })).toBe("A$10.00");
    const facts: PaymentLineFacts = { state: "taken", amountCents: 1000, takeAt: null, takenAt: TAKEN_AT, takenCents: null, everHeld: true, refundedCents: 250, refundUnderWayCents: 100, disputed: false, hostName: "Tom", currency: "aud" };
    expect(paymentLineWords(facts).paragraphs.map(read)).toEqual([`A$10.00 was taken on ${time(TAKEN_AT)}.`, "A$2.50 of it was paid back to your card.", "A$1.00 is on its way back to your card."]);
    expect(paymentLineWords({ ...facts, takenCents: 900 }).paragraphs.map(read)[0]).toBe(`A$9.00 was taken on ${time(TAKEN_AT)}.`);
    // Named as US dollars, every one of them reads as it does for whoever names no money.
    expect(strongAmount({ kind: "once", amountCents: 1000, currency: "usd" })).toBe("$10.00, once");
    expect(read(cardStepParts({ amountCents: 1000, monthly: true, currency: "usd" }))).toBe(cardStepBefore(1000, true));
    expect(holdButton(1000, ENGLISH_CONTRIBUTION, "usd")).toBe(holdButton(1000));
    for (const monthly of [false, true]) expect(paymentTitle({ amountCents: 1000, number: 2, monthly, currency: "usd" })).toBe(paymentTitleBefore(1000, 2, monthly));
    for (const one of everyLine()) expect(paymentLineWords({ ...one, currency: "usd" }), JSON.stringify(one)).toEqual(paymentLineWords(one));
    for (const kind of ["once", "monthly", "tip"]) expect(leadParts({ kind, amountCents: 2500, tipCents: 2382, hostName: "Hana", currency: "usd" }), kind).toEqual(leadParts({ kind, amountCents: 2500, tipCents: 2382, hostName: "Hana" }));
    // The page of a tip hands each of them the money of the tip's own payment.
    const page = source("src/app/contributions/[id]/page.tsx");
    for (const used of ["cardStepParts({ amountCents: waiting.amountCents, monthly, currency: waiting.currency }, said)", "holdButton(waiting.amountCents, said, waiting.currency)", "currency: payment.currency,\n", "monthly, currency: payment.currency }, said)", "hostName, currency: contribution.currency }, said)"]) expect(page, used).toContain(used);
  });

  it("one payment's line reads in English as the page before the move wrote it, in every reading", () => {
    const all = everyLine();
    expect(all.length).toBe(STATES.length * 2 * 2 * 2 * 4 * 2 * 2);
    for (const facts of all) {
      const line = paymentLineWords(facts);
      expect({ paragraphs: line.paragraphs.map(read), decision: line.decision }, JSON.stringify(facts)).toEqual(paymentLineBefore(facts));
    }
    for (const monthly of [false, true]) expect(paymentTitle({ amountCents: 2500, number: 3, monthly })).toBe(paymentTitleBefore(2500, 3, monthly));
    expect(paymentTitle({ amountCents: 1000, number: 12, monthly: true })).toBe("$10.00, month 12");
  });

  it("what is read from another area is the sentence the page wrote itself before", () => {
    expect(ENGLISH_CONTRIBUTION.shared).toEqual({
      backToAccount: "← My account",
      waitingCard: "Waiting for my card.",
      oneMoment: "One moment…",
      checking: "Checking…",
      checkAgain: "Check again",
      notConfirmed: "The payment could not be confirmed yet. Please reload the page in a moment.",
      cancel: "Cancel",
      theHost: "the host",
      yourHost: "your host",
      toCardStep: "Continue to the card step",
      payNow: "Pay now",
      nextStepCard: "The next step asks for your card.",
      bankNotApproved: "Your bank did not approve the payment. Please try again, or use another card.",
      cardNotUsed: "Your card could not be used. Please try another card.",
      bankWants: "Your bank wants you to approve this payment.",
      toBank: "Continue to my bank",
      problem: "Something about this payment needs a look by {app}. Nothing more happens to it until then.",
      taken: "{amount} was taken on <when></when>.",
      paidBack: "{amount} of it was paid back to your card.",
      onItsWay: "{amount} is on its way back to your card.",
      row: "{before} {next}",
    });
    // The reader for a page takes each from the same area, in the reader's language.
    const reader = source("src/lib/contributions/contribution-said.ts");
    for (const used of ['words(language, "cards").backToAccount', 'words(language, "account-web").waitingCard', 'words(language, "app").oneMoment', 'words(language, "home").checking', "call.payCheckAgain", "call.owedNotConfirmedWeb", 'words(language, "notify").cancel', "call.theHost", "tip.problem", "tip.taken", "tip.paidBack", "tip.onItsWay", "tip.row"]) expect(reader, used).toContain(used);
    // And what a membership's card step and card form said first: read from its two areas, for these pages only.
    for (const used of ['words(language, "membership")', 'words(language, "membership-web")', "membership.yourHost", "membership.cardContinue", "membership.payNowButton", "membership.payNowSmall", "cardForm.bankDidNotApprove", "cardForm.cardNotUsed", "cardForm.bankWantsApproval", "cardForm.toMyBank"]) expect(reader, used).toContain(used);
  });

  it("a host or a project without a name is called in the language of the sentence it stands in: English while that sentence still waits", () => {
    // A made-up German in which the stand-ins are translated, and of the sentences that take one only two are.
    const host = (inside: string) => (inside === "de" ? "die Gastgeberin" : "the host");
    const project = (inside: string) => (inside === "de" ? "das Projekt" : "the project");
    const german: ContributionSaid = {
      ...ENGLISH_CONTRIBUTION,
      language: "de",
      own: translated(CONTRIBUTION_WORDS, { theProject: [CONTRIBUTION_WORDS.theProject, "das Projekt"] }),
      terms: translated(CONTRIBUTION_TERMS, { leadMonthly: [CONTRIBUTION_TERMS.leadMonthly, "Jeden Monat {amount} für <project>das Projekt von {host}</project>."] }),
      tipPage: translated(TIP_PAGE_WORDS, { heading: [TIP_PAGE_WORDS.heading, "Für {host}: mein Trinkgeld"] }),
      shared: { ...ENGLISH_CONTRIBUTION.shared, theHost: "die Gastgeberin" },
    };
    // The sentences that wait come out wholly English.
    expect(headingWords({ tip: false, hostName: host, projectName: project }, german)).toBe("My contribution to the project");
    expect(readLinked(leadParts({ kind: "once", amountCents: 500, tipCents: 500, hostName: host }, german), {})).toBe(leadBefore({ kind: "once", amountCents: 500, tipCents: 500, hostName: "the host", linked: false }));
    expect(readLinked(leadParts({ kind: "tip", amountCents: 500, tipCents: 455, hostName: host }, german), {})).toBe(leadBefore({ kind: "tip", amountCents: 500, tipCents: 455, hostName: "the host", linked: false }));
    const facts: PaymentLineFacts = { state: "taken", amountCents: 2500, takeAt: null, takenAt: TAKEN_AT, takenCents: null, everHeld: true, refundedCents: 0, refundUnderWayCents: 0, disputed: false, hostName: host };
    expect(paymentLineWords(facts, german).decision).toBe("Giving it back is the host's decision.");
    // The two that are translated take the reader's stand-in.
    expect(headingWords({ tip: true, hostName: host, projectName: project }, german)).toBe("Für die Gastgeberin: mein Trinkgeld");
    expect(leadParts({ kind: "monthly", amountCents: 1000, tipCents: 1000, hostName: host }, german)).toEqual(["Jeden Monat $10.00 für ", { to: "project", text: "das Projekt von die Gastgeberin" }, "."]);
    // English is English, and a name is the name whatever waits.
    expect(headingWords({ tip: false, hostName: host, projectName: project })).toBe("My contribution to the project");
    expect(headingWords({ tip: false, hostName: "Hana", projectName: "Album" }, german)).toBe("My contribution to Album");
    // The page hands the stand-ins over as functions of the sentence's language.
    const page = source("src/app/contributions/[id]/page.tsx");
    for (const used of ["profile?.displayName ?? ((inside) => contributionSaid(inside).shared.theHost)", "project?.name ?? ((inside) => contributionSaid(inside).own.theProject)"]) expect(page, used).toContain(used);
  });

  it("a translated sentence may put its link, its moment and its blanks in another order; a sentence that waits stays English", () => {
    const german: ContributionSaid = {
      ...ENGLISH_CONTRIBUTION,
      language: "de",
      own: translated(CONTRIBUTION_WORDS, {
        heading: [CONTRIBUTION_WORDS.heading, "{project}: mein Beitrag"],
        monthLine: [CONTRIBUTION_WORDS.monthLine, "Monat {number}: {amount}"],
        held: [CONTRIBUTION_WORDS.held, "Bis <when></when> können Sie stornieren; dann wird das Geld abgebucht."],
        chooseOnProject: [CONTRIBUTION_WORDS.chooseOnProject, "<page>Zur Seite des Projekts.</page> {problem}"],
        "why.stopped": [CONTRIBUTION_WORDS.why.stopped, "Sie haben ihn beendet."],
        hold: [CONTRIBUTION_WORDS.hold, "{amount} reservieren"],
      }),
      terms: translated(CONTRIBUTION_TERMS, {
        tipLead: [CONTRIBUTION_TERMS.tipLead, "<call>Ihr Anruf mit {host}</call>: einmal {amount} Trinkgeld. {host} erhält {reaches}, {fee} sind die Zahlungsgebühr."],
        heldFirst: [CONTRIBUTION_TERMS.heldFirst, "Zuerst nur reserviert: <b>{amount}</b>."],
        payUntilStopped: [CONTRIBUTION_TERMS.payUntilStopped, "Zahlbar bis <when></when>."],
        decision: [CONTRIBUTION_TERMS.decision, "Über eine Rückzahlung entscheidet {host}."],
        monthly: [CONTRIBUTION_TERMS.monthly, "Jeden Monat {amount}"],
      }),
      tipPage: translated(TIP_PAGE_WORDS, { heading: [TIP_PAGE_WORDS.heading, "Für {host}: mein Trinkgeld"] }),
      shared: { ...ENGLISH_CONTRIBUTION.shared, row: "{before} / {next}", taken: "Am <when></when> wurden {amount} abgebucht." },
    };
    expect(headingWords({ tip: false, hostName: "Hana", projectName: "Album" }, german)).toBe("Album: mein Beitrag");
    expect(headingWords({ tip: true, hostName: "Hana", projectName: "Album" }, german)).toBe("Für Hana: mein Trinkgeld");
    expect(leadParts({ kind: "tip", amountCents: 500, tipCents: 455, hostName: "Hana" }, german)).toEqual([{ to: "call", text: "Ihr Anruf mit Hana" }, ": einmal $5.00 Trinkgeld. Hana erhält $4.55, $0.45 sind die Zahlungsgebühr."]);
    // A sentence that waits for its translation is said in English, whole.
    expect(readLinked(leadParts({ kind: "once", amountCents: 500, tipCents: 500, hostName: "Hana" }, german), { project: true })).toBe(leadBefore({ kind: "once", amountCents: 500, tipCents: 500, hostName: "Hana", linked: true }));
    expect(amountRow("Bitte einen Betrag wählen.", "project", german)).toEqual([{ to: "page", text: "Zur Seite des Projekts." }, " Bitte einen Betrag wählen."]);
    expect(strongAmount({ kind: "monthly", amountCents: 1000 }, german)).toBe("Jeden Monat $10.00");
    expect(cardStepParts({ amountCents: 2500, monthly: true }, german)).toEqual(["Zuerst nur reserviert: ", { bold: "$25.00" }, ".", " / ", "The card you use here is kept for the monthly payment."]);
    expect(payUntilParts({ after: "stopped", tip: false, until: WHEN }, german)).toEqual(["Zahlbar bis ", { time: WHEN }, "."]);
    expect(paymentTitle({ amountCents: 1000, number: 3, monthly: true }, german)).toBe("Monat 3: $10.00");
    expect(holdButton(2500, german)).toBe("$25.00 reservieren");
    expect(endedLine({ kind: "monthly", endedHow: "stopped" }, german)).toBe("This monthly contribution has ended. / Sie haben ihn beendet. / No further month is held or taken.");
    const facts: PaymentLineFacts = { state: "held", amountCents: 2500, takeAt: WHEN, takenAt: null, takenCents: null, everHeld: true, refundedCents: 0, refundUnderWayCents: 0, disputed: false, hostName: "Hana" };
    expect(paymentLineWords(facts, german).paragraphs).toEqual([["Bis ", { time: WHEN }, " können Sie stornieren; dann wird das Geld abgebucht."]]);
    const taken = paymentLineWords({ ...facts, state: "taken", takenAt: TAKEN_AT }, german);
    expect(taken.paragraphs.map(read)).toEqual([`Am ${time(TAKEN_AT)} wurden $25.00 abgebucht.`]);
    expect(taken.decision).toBe("Über eine Rückzahlung entscheidet Hana.");
  });
});

describe("what a contribution is refused with (the area \"contribution-refusals\")", () => {
  const refusalOf = (step: () => unknown) => {
    try {
      step();
    } catch (error) {
      return error as ContributionError;
    }
    throw new Error("nothing was refused");
  };

  it("an amount is refused in the same English as before, and the refusal knows its sentence", () => {
    const small = refusalOf(() => readAmount("4.99"));
    expect(small).toBeInstanceOf(ContributionError);
    expect(small.message).toBe("The smallest contribution is $5.");
    expect(isRefusal(small, CONTRIBUTION_REFUSALS.smallest)).toBe(true);
    expect(small.values).toEqual({ amount: "$5" });
    // Over the largest by a cent, and too long to be an amount at all: the same refusal.
    for (const typed of ["100000.01", "1,000,000", "99999999999"]) {
      const large = refusalOf(() => readAmount(typed));
      expect(large.message, typed).toBe("The largest contribution is $100,000.");
      expect(isRefusal(large, CONTRIBUTION_REFUSALS.largest), typed).toBe(true);
      expect(large.values, typed).toEqual({ amount: "$100,000" });
    }
    const none = refusalOf(() => readAmount("ten"));
    expect(none.message).toBe("Please type an amount in dollars, like 25 or 25.50.");
    expect(isRefusal(none, CONTRIBUTION_REFUSALS.typeAmount)).toBe(true);
    // A refund's amount, which has no largest of its own; and a caller's own words for it, as before.
    const long = refusalOf(() => readSum("99999999999"));
    expect(long.message).toBe("That amount is too large.");
    expect(isRefusal(long, CONTRIBUTION_REFUSALS.tooLarge)).toBe(true);
    expect(refusalOf(() => readSum("99999999999", "Too much.")).message).toBe("Too much.");
    expect(readSum("$1,000.50")).toBe(100050);
    const four = refusalOf(() => readSuggested(["5", "10", "25", "50"]));
    expect(four.message).toBe(`You can suggest up to ${SUGGESTED_AMOUNTS} amounts.`);
    expect(four.message).toBe("You can suggest up to 3 amounts.");
    expect(isRefusal(four, CONTRIBUTION_REFUSALS.suggestUpTo)).toBe(true);
  });

  it("a kind the host does not offer is refused in the same English as before", () => {
    const both = { suggestedOnce: "500,1000", suggestedMonthly: "500" };
    expect(kindNotOffered(both, "once")).toBeNull();
    expect(kindNotOffered(both, "monthly")).toBeNull();
    expect(kindNotOffered({ suggestedOnce: "500", suggestedMonthly: "" }, "monthly")).toBe("This project does not take monthly contributions at the moment.");
    expect(kindNotOffered({ suggestedOnce: "", suggestedMonthly: "500" }, "once")).toBe("This project only takes monthly contributions at the moment.");
  });

  it("the sentences with the app's name and with an amount read in English as the code before the move wrote them", () => {
    expect(NOT_TAKING).toBe("This project is not taking contributions at the moment.");
    expect(NO_MORE_REFUNDS).toBe(`A refund of this payment failed before, and Stripe takes no other refund of such a payment. Nothing was refunded now. ${APP_NAME} pays back what is owed another way.`);
    expect(COLLECTED_FOR_HOST).toBe(`This contribution has already been collected, so only ${APP_NAME} can refund it now. If ${APP_NAME} does, you owe your share of it back.`);
    expect(new ContributionError(CONTRIBUTION_REFUSALS.noMoreRefunds, { app: APP_NAME }).message).toBe(NO_MORE_REFUNDS);
    expect(new ContributionError(CONTRIBUTION_REFUSALS.collected, { app: APP_NAME }).message).toBe(COLLECTED_FOR_HOST);
    expect(new ContributionError(CONTRIBUTION_REFUSALS.onlyLeft, { amount: money(1250) }).message).toBe(`Only ${money(1250)} of this payment can still be refunded.`);
  });

  it("it is an area made for refusals, so a page finds its sentences; a refusal answered as its English sentence is found too", () => {
    expect(refusalAreas()).toContain("contribution-refusals");
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new ContributionError(CONTRIBUTION_REFUSALS.largest, { amount: "$100,000" }), "de")).toBe("The largest contribution is $100,000.");
    const german = saidIn(["contribution-refusals"], "de");
    // (A counted thing that waits is marked as English, so that it is counted the English way.)
    for (const english of Object.values(CONTRIBUTION_REFUSALS)) expect(german.get(english), english).toBe(markedEnglish(english));
    for (const text of [NOT_TAKING, CONTRIBUTION_REFUSALS.paused, CONTRIBUTION_REFUSALS.ownProject, TIP_REFUSALS.noTip]) expect(refusedSaid(text, "de"), text).toBe(text);
    expect(isRefusal(new ContributionError(NOT_TAKING), CONTRIBUTION_REFUSALS.notTaking)).toBe(true);
  });

  it("no sentence of it stands in another area made for refusals", () => {
    const mine = new Set<string>(Object.values(CONTRIBUTION_REFUSALS));
    for (const area of refusalAreas()) {
      if (area === "contribution-refusals") continue;
      for (const { name, english } of sentencesOf(AREAS[area as Area])) expect(mine.has(english), `${area}.${name}`).toBe(false);
    }
  });

  it("what stops a person from paying at all is thrown as the sentence it is, and what only the founder reads stays a plain English text", () => {
    for (const file of ["src/lib/contributions/start.ts", "src/lib/contributions/tip-start.ts"]) {
      expect(source(file), file).toContain("const known = stoppedSentence(stopped);");
      expect(source(file), file).toContain("throw known ? new ContributionError(known.sentence, known.values) : new ContributionError(stopped);");
    }
    expect(source("src/lib/contributions/monthly.ts")).toContain('throw new ContributionError("Please give a reason. It is kept.");');
    // No sentence a person reads is written in the code that throws it any more.
    for (const file of ["rules.ts", "start.ts", "tip-start.ts", "refund.ts"]) {
      for (const english of Object.values(CONTRIBUTION_REFUSALS)) {
        const start = english.split("{")[0];
        if (start.length < 12) continue;
        expect(source(`src/lib/contributions/${file}`).includes(`"${start}`), `${file}: ${english}`).toBe(false);
      }
    }
  });
});

describe("the day of a call in the sentences before a tip is paid", () => {
  it("is written in English exactly as before, wherever the customer is, for every day of a year", () => {
    for (const timeZone of ["America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati", "Europe/Berlin", null]) {
      for (let day = 0; day < 366; day++) {
        for (const hour of [0, 4, 11, 23]) {
          const at = new Date(Date.UTC(2026, 0, 1 + day, hour, 30));
          expect(callDay({ timeZone }, at), `${timeZone} ${at.toISOString()}`).toBe(callDayBefore({ timeZone }, at));
        }
      }
    }
    expect(callDay({ timeZone: "America/New_York" }, new Date("2026-11-19T03:00:00Z"))).toBe("November 18");
  });

  it("follows the language of the sentence it stands in", () => {
    const at = new Date("2026-11-19T03:00:00Z");
    expect(callDay({ timeZone: "America/New_York" }, at, "de")).toBe("18. November");
    // A sentence that waits for its translation is said in English, and so is the day inside it.
    expect(sentenceLanguage(TIP_TERMS_WORDS.pay, TIP_TERMS_WORDS.pay, "de")).toBe("en");
    expect(sentenceLanguage("Für Ihren Anruf mit {host} am {day}: einmal {amount}.", TIP_TERMS_WORDS.pay, "de")).toBe("de");
    expect(source("src/app/tips/new/page.tsx")).toContain("callDay(user, call.startsAt, sentenceLanguage(terms.terms.pay, TIP_TERMS_WORDS.pay, language))");
  });
});

describe("these words are the website's alone: the phone stores allow no contribution, no tip and no project in the apps", () => {
  /** Every file of code under a folder. */
  const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (entry.name === "node_modules" ? [] : filesUnder(path.join(folder, entry.name))) : /\.(ts|tsx)$/.test(entry.name) ? [path.join(folder, entry.name)] : []));
  /** The areas the apps carry, by name, read from the apps' own list. */
  const appAreas = (): string[] => {
    const list = source("mobile/src/lib/words.ts");
    const from = list.indexOf("export const APP_AREAS = {");
    const block = list.slice(from, list.indexOf("} as const;", from));
    return [...block.matchAll(/^ {2}(?:"([a-z0-9-]+)"|([a-z][a-z0-9]*)):/gm)].map((found) => found[1] ?? found[2]);
  };
  const MINE = ["contribution", "contribution-terms", "contribution-refusals", "tip-page", "diary-news"];

  it("the apps' list holds none of the five areas, and reads none of their files", () => {
    const areas = appAreas();
    expect(areas.length).toBeGreaterThan(20);
    expect(areas).toContain("home");
    for (const area of MINE) expect(areas, area).not.toContain(area);
    expect(areas.filter((area) => /^(contribution|tip|diary)/.test(area))).toEqual([]);
    for (const file of ["mobile/src/lib/words.ts", "mobile/src/lib/bundled-words.ts"]) expect(source(file), file).not.toMatch(/contributions\/|lib\/diary\/|contribution-words|contribution-terms|contribution-refusals|tip-page-words|news-words/);
  });

  it("no file of the door for the phone apps, of the apps themselves, or of the folders the apps' bundler reads, reads these words", () => {
    const files = [...filesUnder("src/lib/app-door"), ...filesUnder("src/app/api/app"), ...filesUnder("src/lib/home"), ...filesUnder("src/lib/connection"), ...filesUnder("mobile/src")];
    expect(files.length).toBeGreaterThan(300);
    for (const file of files) expect(source(file), file).not.toMatch(/contributions\/(contribution-|tip-page)|lib\/diary\/|diary-picture|words\([^()]*["'](contribution|contribution-terms|contribution-refusals|tip-page|diary-news)["']\)/);
    // The words files live out of the bundler's reach (mobile/metro.config.js reads src/lib/home, src/lib/app-door, src/lib/connection and src/words).
    for (const file of ["contribution-words.ts", "contribution-terms-words.ts", "contribution-refusals.ts", "tip-page-words.ts", "contribution-page.ts", "contribution-said.ts"]) expect(readdirSync("src/lib/contributions"), file).toContain(file);
    expect(readdirSync("src/lib/diary")).toContain("news-words.ts");
    const bundler = source("mobile/metro.config.js");
    for (const folder of ["contributions", "diary"]) expect(bundler, folder).not.toContain(`src/lib/${folder}`);
  });

  it("the pages hand over the reader's words, and write no sentence themselves", () => {
    const own = source("src/app/contributions/[id]/page.tsx");
    for (const used of ["const said = contributionSaid(await viewerLanguage());", "headingWords({ tip, hostName, projectName }, said)", "leadParts({", "endedLine({", "paymentLineWords(", "said={cardFormSaid(said)}", "said={paymentCheckSaid(said)}"]) expect(own, used).toContain(used);
    // (Its opening comment names three of its buttons, in quotation marks.)
    for (const english of ["My tip for", "My contribution to", "is first only held", "You can pay until", "Pay now\n", "Its payment", "Stop contributing\n", "was taken on", "Held on your card", "Cancel, nothing is charged\n", "← My account", "Skip this month"]) expect(own, english).not.toContain(english);
    const form = source("src/app/contributions/[id]/card-form.tsx");
    for (const english of ["Your bank", "Your card could not", "One moment", "Check again", "Checking", "could not be confirmed"]) expect(form, english).not.toContain(english);
    const before = source("src/app/contributions/new/page.tsx");
    for (const used of ["summarySentences({ kind, amountCents, hostName, projectName: project.name }, terms)", "agreementBoxSaid(amountCents, terms)", "refusedSaid(cannot, language)", "refusalSaid(error, language)"]) expect(before, used).toContain(used);
    for (const english of ["Contribute to", "A project by", "Please pick or type", "Choose an amount", "Continue to the card step", "every month", "The next step asks"]) expect(before, english).not.toContain(english);
    const tip = source("src/app/tips/new/page.tsx");
    for (const used of ["sureWords(tipCents, hostName, tipSaid(language), currency)", "refusedSaid(refusal(why), language)", "refusalSaid(error, language)", "}, terms).map((sentence) => ("]) expect(tip, used).toContain(used);
    for (const english of ["A thank-you for", "My call with", "your host", "Please pick or type", "Choose an amount", "The next step asks", ", once"]) expect(tip, english).not.toContain(english);
    // A tip is in the money of its call, and a tip whose fee follows the card is agreed to in its own wording, with no amount for the host (plans/182, part 8).
    for (const used of ["const currency = asPriceCurrency(call.currency);", "tipTermsOfHost(db, call.hostId, currency)", "const byCard = tipTerms ? termsFollowCard(tipTerms) : false;", "readTip(typed, currency)", 'strongAmount({ kind: "once", amountCents: tipCents, currency }, said)', "terms: feeTerms, byCard, currency }, terms)", 'name="wording" value={tipWordingVersion(byCard)}', '{!byCard && <input type="hidden" name="reaches" value={reachesHost(tipCents, feeTerms)} />}']) expect(tip, used).toContain(used);
    const sure = source("src/app/tips/new/sure.tsx");
    for (const english of ["Continue to the card step", "Confirm\n", "Cancel\n"]) expect(sure, english).not.toContain(english);
    for (const file of ["src/app/contributions/actions.ts", "src/app/tips/actions.ts"]) {
      const actions = source(file);
      expect(actions, file).toContain("return refusalSaid(error, language);");
      for (const english of ["Something went wrong", "is being let go", "is on its way", "nothing to pay", "We are cancelling", "Tick the box", "has stopped", "Nothing was refunded"]) expect(actions, `${file}: ${english}`).not.toContain(english);
    }
    const home = source("src/app/page.tsx");
    for (const used of ['words(language, "diary-news").title', 'words(language, "diary-news").inProject', 'words(language, "project-diary").read']) expect(home, used).toContain(used);
    for (const english of ["News from my hosts</h2>", "Read the diary\n"]) expect(home, english).not.toContain(english);
  });

  it("the diary's news reads as the home page wrote it before, and a translation may put the project first", () => {
    expect(sentenceParts(DIARY_NEWS_WORDS.inProject, { host: "Hana", project: "Album" }, {}, "en")).toEqual([{ bold: "Hana" }, " in Album"]);
    const german = translated(DIARY_NEWS_WORDS, { inProject: [DIARY_NEWS_WORDS.inProject, "{project}: <b>{host}</b>"] });
    expect(sentenceParts(german.inProject, { host: "Hana", project: "Album" }, {}, "de")).toEqual(["Album: ", { bold: "Hana" }]);
    expect(german.picture).toBe("A picture from this post");
  });

  it("a picture of a diary says English on the founder's page, whatever the founder's own language", () => {
    const picture = source("src/components/diary-picture.tsx");
    expect(picture).toContain('words(language ?? (await viewerLanguage()), "diary-news").picture');
    expect(source("src/app/admin/projects/page.tsx")).toContain("<DiaryPicture id={picture.id} width={picture.width} height={picture.height} small language={ENGLISH} />");
    // Every other page leaves the language to the reader.
    for (const file of ["src/app/page.tsx", "src/app/h/[handle]/project/diary.tsx", "src/app/host/project/posts/[id]/page.tsx"]) expect(source(file), file).not.toMatch(/<DiaryPicture[^>]*language=/);
  });
});
