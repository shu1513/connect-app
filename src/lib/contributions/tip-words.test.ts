import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import type { SentencePart } from "@/lib/home/sentence-parts";
import { sentencesOf, translated } from "@/lib/home/translated";
import { HOST_WAY_COUNTRIES, hostWayTipTerms } from "@/lib/payments/pay-way";
import type { FeeTerms } from "@/lib/payments/pricing";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid, saidIn } from "@/words/said";
import { ContributionError } from "./rules";
import { askWords, choiceWords, hostStepWords, TIP_FOUNDER_WORDS, tipLineWords, type TipLineFacts, giveBackOwnWords } from "./tip-box";
import { TIP_REFUSALS } from "./tip-refusals";
import { ENGLISH_TIP, ENGLISH_TIP_TERMS, feeFor, feeWords, MAX_TIP_CENTS, NO_TIP, onCardWords, reachesHost, readTip, refusal, sureWords, TIP, TIP_THERE, TIP_WORDING_BY_CARD, TIP_WORDING_VERSION, tipChoices, TIPS_OFF, tipSentences, tipWordingVersion, usualTerms, withCommas, type TipSaid, type TipTermsSaid } from "./tip-rules";
import { TIP_TERMS_WORDS } from "./tip-terms-words";
import { TIP_WORDS } from "./tip-words";
import type { PaymentState } from "./views";

/**
 * The tip after a call, word for word (plans/171, piece 2p). The sentences of the tip box, of a tip's line and of
 * the tip's rules moved out of the code that wrote them and into three words objects (./tip-words.ts,
 * ./tip-terms-words.ts, ./tip-refusals.ts):
 *
 *  1. every sentence of the three objects is pinned here, written out;
 *  2. what the pages are handed is compared with THE CODE AS IT STOOD BEFORE THE MOVE, copied below unchanged
 *     (src/app/calls/[id]/results/tip.tsx and ./tip-rules.ts at commit 70dafb15), over every reading there is;
 *  3. the three areas are the website's alone: the phone apps carry none of them.
 *
 * The database records what a person agreed to before the card step by a version that names the English wording
 * (`TIP_WORDING_VERSION`). Whoever changes a sentence of the terms on purpose changes that version with it, and
 * then this file.
 */
const PINNED = {
  askTitle: "Send {host} a thank-you",
  youPay: "You pay exactly the amount you pick.",
  percentChoice: "{percent}% ({amount})",
  other: "Or another amount, in dollars (from {smallest} to {largest})",
  otherIn: "Or another amount, in {money} (from {smallest} to {largest})",
  nextPage: "The next page shows the payment fee and what {host} receives, before anything is paid.",
  nextPageByCard: "The card step shows the payment processing fee and what {host} receives, before anything is paid.",
  link: "Send a thank-you",
  sure: "You are sending {host} a thank-you of {amount}.",
  mine: "My tip for {host}: {amount}",
  waitsForCard: "It waits for your card. Nothing is held yet.",
  notThrough: "The payment did not go through. Nothing has been charged.",
  heldOnCard: "{amount} is held on your card.",
  takenOn: "The money is taken on <when></when>. Until then you can cancel it, and nothing is charged.",
  cancelling: "We are cancelling it. Its own page says so once that is done.",
  cancelledHeld: "It was cancelled. The hold was let go, and nothing was charged.",
  cancelled: "It was cancelled. Nothing was charged.",
  problem: "Something about this payment needs a look by {app}. Nothing more happens to it until then.",
  taken: "{amount} was taken on <when></when>.",
  takenProblem: "Something about this payment needs a look by {app}.",
  takenCancelled: "It had been cancelled, so all of it goes back to your card.",
  feeAndReceives: "A payment fee of {fee} came out of it, and {host} receives {reaches}.",
  feeCameOut: "A payment fee of {fee} came out of it.",
  paidBack: "{amount} of it was paid back to your card.",
  onItsWay: "{amount} is on its way back to your card.",
  toCardStep: "Go to the card step",
  seeOrCancel: "See my tip, or cancel it",
  see: "See my tip",
  row: "{before} {next}",
  hostTitle: "A tip of {amount} from {customer}",
  hostHeld: "It is held on the customer's card and taken on <when></when>. Until then they can cancel it, and you can let it go. A payment fee of {fee} comes out of it, and {reaches} is yours.",
  hostCancelling: "It is being cancelled. This page says so once that is done.",
  hostCancelled: "It was cancelled before the money was taken. Nothing was charged.",
  hostTaken: "The money was taken on <when></when>.",
  hostShare: "My share: {amount}.",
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
  letGo: "Let it go",
  letGoNote: "Nothing is charged to the customer, and it costs nobody anything.",
  giveBack: "Give back, in dollars",
  // The same field for a tip in Australian dollars (plans/182, part 10): chosen by the box, src/app/calls/[id]/results/tip.tsx.
  giveBackAud: "Give back, in Australian dollars",
  giveBackOwn: "Give back, in {money}",
  refund: "Refund",
  refundNote: "The customer paid {amount} (the tip; its payment fee came out of it). What you give back goes to their card, and your share gets smaller in the same proportion.",
  collectedOnly: "You have collected this tip, so only {app} can refund it now. If {app} does, you owe your share of it back.",
};

const PINNED_TERMS = {
  pay: "You pay {amount}, once: a tip for your call with {host} on {day}.",
  feeOut: "A payment fee of {fee} comes out of it, and {host} receives {reaches}.",
  cents: "{cents, plural, one {# cent} other {# cents}}",
  keepsNothing: "{app} keeps nothing of your tip.",
  stripePrice: "The payment fee is Stripe's price in the host's country for a card from another country.",
  feeByCard: "The payment processing fee of your card comes out of it. The card step shows the fee and what {host} receives before you confirm.",
  takesNoFee: "{app} takes no fee.",
  onCard: "{host} receives {reaches}. {app} takes no fee: the {fee} is the payment processing fee.",
  held: "The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.",
  bank: "A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.",
  whatItIs: "A tip is a thank-you for a call that has taken place. It does not buy another call or any promised reward, and it is not a donation to a charity.",
  givingBack: "Once money has been taken, giving it back is {host}'s decision.",
  row: "{before} {next}",
};

const PINNED_REFUSALS = {
  smallest: "The smallest amount is {amount}.",
  largest: "The largest amount is {amount}.",
  noTip: "A tip cannot be given for this call at the moment.",
  tipsOff: "Tips are not open at the moment.",
  tipThere: 'There is already a tip for this call. You find it on "My account", under "Tips I gave".',
  paused: "Your account is paused, so you cannot give a tip at the moment.",
};

// ---------------------------------------------------------------------------------------------------------------
// The code as it stood before plans/171, piece 2p, unchanged but for two things: a moment the browser writes
// (`<LocalTime iso=… />`) is written here as "⟨iso⟩", and the page's own values (`payment.amountCents`, …) are
// read from the facts the new code is handed.
// ---------------------------------------------------------------------------------------------------------------
const formatMoney = moneyText;
const time = (iso: string) => `⟨${iso}⟩`;

/** src/lib/contributions/tip-rules.ts, `feeWords`, `cents` and `tipSentences`. */
const feeWordsBefore = (terms: FeeTerms | undefined): string =>
  usualTerms(terms) ? `${APP_NAME} keeps nothing of your tip.` : "The payment fee is Stripe's price in the host's country for a card from another country.";
const centsBefore = (amount: number) => (amount < 100 ? `${amount} cents` : moneyText(amount));
function tipSentencesBefore(input: { tipCents: number; hostName: string; callOn: string; terms?: FeeTerms }): string[] {
  const { tipCents, hostName, callOn, terms } = input;
  return [
    `You pay ${moneyText(tipCents)}, once: a tip for your call with ${hostName} on ${callOn}.`,
    `A payment fee of ${centsBefore(feeFor(tipCents, terms))} comes out of it, and ${hostName} receives ${moneyText(reachesHost(tipCents, terms))}. ${feeWordsBefore(terms)}`,
    `The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.`,
    `A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.`,
    `A tip is a thank-you for a call that has taken place. It does not buy another call or any promised reward, and it is not a donation to a charity.`,
    `Once money has been taken, giving it back is ${hostName}'s decision.`,
  ];
}
/** The same file, `sureWords`. */
const sureWordsBefore = (tipCents: number, hostName: string): string | null => (tipCents >= TIP.sureFromCents ? `You are sending ${hostName} a thank-you of ${withCommas(tipCents)}.` : null);

/** src/app/calls/[id]/results/tip.tsx, `TipAsk`: everything a person reads in the box, from top to bottom. */
function askBefore(hostName: string, callCents: number): string[] {
  return [
    `Send ${hostName} a thank-you`,
    "You pay exactly the amount you pick.",
    ...tipChoices(callCents).map(({ cents, percent }) => (percent === null ? formatMoney(cents) : `${percent}% (${formatMoney(cents)})`)),
    `Or another amount, in dollars (from $2 to $${MAX_TIP_CENTS / 100})`,
    "Continue",
    `The next page shows the payment fee and what ${hostName} receives, before anything is paid.`,
  ];
}

/** The same file, `TipLine`: its heading, each of its paragraphs, and the customer's link. */
function lineBefore(facts: TipLineFacts): { title: string; paragraphs: string[]; link: string | null } {
  const { role, otherName, state, share, disputed } = facts;
  const tipCents = facts.tipCents;
  const fee = facts.paidCents - tipCents;
  const paragraphs: string[] = [];
  const title = role === "customer" ? `My tip for ${otherName}: ${formatMoney(facts.paidCents)}` : `A tip of ${formatMoney(facts.paidCents)}${role === "host" ? ` from ${otherName}` : ""}`;
  if (role === "customer") {
    if (state === "to_pay") paragraphs.push("It waits for your card. Nothing is held yet.");
    if (state === "failed" || state === "confirm") paragraphs.push("The payment did not go through. Nothing has been charged.");
    if (state === "held" && facts.takeAt)
      paragraphs.push(`${formatMoney(facts.paidCents)} is held on your card. A payment fee of ${formatMoney(fee)} comes out of it, and ${otherName} receives ${formatMoney(tipCents)}. The money is taken on ${time(facts.takeAt)}. Until then you can cancel it, and nothing is charged.`);
    if (state === "cancelling") paragraphs.push("We are cancelling it. Its own page says so once that is done.");
    if (state === "cancelled") paragraphs.push(facts.everHeld ? "It was cancelled. The hold was let go, and nothing was charged." : "It was cancelled. Nothing was charged.");
    if (state === "problem") paragraphs.push(`Something about this payment needs a look by ${APP_NAME}. Nothing more happens to it until then.`);
    if (state === "taken" && facts.takenAt)
      paragraphs.push(
        `${formatMoney(facts.takenCents ?? facts.paidCents)} was taken on ${time(facts.takenAt)}.` +
          " " +
          (facts.problem
            ? `Something about this payment needs a look by ${APP_NAME}.`
            : !share
              ? "It had been cancelled, so all of it goes back to your card."
              : facts.refundedCents === 0 && facts.refundUnderWayCents === 0 && !disputed
                ? `A payment fee of ${formatMoney(fee)} came out of it, and ${otherName} receives ${formatMoney(tipCents)}.`
                : `A payment fee of ${formatMoney(fee)} came out of it.`) +
          (facts.refundedCents > 0 ? ` ${formatMoney(facts.refundedCents)} of it was paid back to your card.` : "") +
          (facts.refundUnderWayCents > 0 ? ` ${formatMoney(facts.refundUnderWayCents)} is on its way back to your card.` : ""),
      );
    return { title, paragraphs, link: state === "to_pay" || state === "failed" || state === "confirm" ? "Go to the card step" : state === "held" ? "See my tip, or cancel it" : "See my tip" };
  }
  if (state === "held" && facts.takeAt)
    paragraphs.push(`It is held on the customer's card and taken on ${time(facts.takeAt)}. Until then they can cancel it${role === "host" ? ", and you can let it go" : ""}. A payment fee of ${formatMoney(fee)} comes out of it, and ${formatMoney(tipCents)} is ${role === "host" ? "yours" : "the host's"}.`);
  if (state === "cancelling") paragraphs.push("It is being cancelled. This page says so once that is done.");
  if (state === "cancelled") paragraphs.push("It was cancelled before the money was taken. Nothing was charged.");
  if (state === "problem") paragraphs.push(`Something about this payment needs a look by ${APP_NAME}. Nothing more happens to it until then.`);
  if (state === "taken" && facts.takenAt) {
    let said = `The money was taken on ${time(facts.takenAt)}.` + " ";
    if (share) {
      said += `${role === "host" ? "My share" : "The host's share"}: ${formatMoney(share.cents)}.` + " ";
      if (share.sent) said += `${formatMoney(share.transferCents)} ${share.ownAccount ? "was collected" : `was sent to ${role === "host" ? "you" : "her"}`}` + (share.payoutFeeCents > 0 ? `, after ${formatMoney(share.payoutFeeCents)} of the payout fee` : "") + ".";
      else if (share.cents > 0 && !disputed && share.dueAt) said += `It is among ${role === "host" ? "your" : "her"} earnings; the earliest day to collect it is ${time(share.dueAt)}.`;
    } else if (facts.problem) said += `Something about this payment needs a look by ${APP_NAME}. Nothing has been written for ` + (role === "host" ? "you" : "the host") + " yet.";
    else said += "It had been cancelled before, so all of it goes back to the customer.";
    // (The page ended a share with nothing more to say about it on a space, which a paragraph does not draw.)
    paragraphs.push(said.trimEnd());
  }
  if (facts.refundedCents > 0) paragraphs.push(`${formatMoney(facts.refundedCents)} was paid back to the customer.`);
  if (facts.refundUnderWayCents > 0) paragraphs.push(`${formatMoney(facts.refundUnderWayCents)} is on its way back to the customer.`);
  if (disputed) paragraphs.push("The customer's bank has disputed this charge. Nothing can be collected or refunded from it for now.");
  return { title, paragraphs, link: null };
}
// ---------------------------------------------------------------------------------------------------------------

/** A sentence in parts as a reader sees it, a moment written as above. */
const read = (parts: SentencePart[]) => parts.map((part) => (typeof part === "string" ? part : "time" in part ? time(part.time) : part.bold)).join("");

const STATES: PaymentState[] = ["to_pay", "confirm", "failed", "held", "cancelling", "taken", "cancelled", "problem"];
const TAKE_AT = "2026-12-27T18:00:00.000Z";
const TAKEN_AT = "2026-12-24T09:30:00.000Z";
const DUE_AT = "2026-12-31T09:30:00.000Z";

/** Every share a tip's line can meet: none, and one that was sent or not, collected by herself or not, with a payout fee or not, with something left or not, with a day or not. */
function everyShare(): TipLineFacts["share"][] {
  const all: TipLineFacts["share"][] = [null];
  for (const sent of [false, true]) for (const ownAccount of [false, true]) for (const payoutFeeCents of [0, 25]) for (const cents of [0, 455]) for (const dueAt of [null, DUE_AT]) all.push({ cents, sent, transferCents: Math.max(0, cents - payoutFeeCents), ownAccount, payoutFeeCents, dueAt });
  return all;
}

/** Every reading of the line: who reads, where the payment stands, and everything the page looks at. */
function everyLine(): TipLineFacts[] {
  const all: TipLineFacts[] = [];
  const shares = everyShare();
  for (const role of ["customer", "host", "admin"] as const)
    for (const state of STATES)
      for (const [takeAt, takenAt] of [[null, null], [TAKE_AT, null], [TAKE_AT, TAKEN_AT]] as const)
        for (const takenCents of [null, 400])
          for (const everHeld of [false, true])
            for (const problem of [false, true])
              for (const refundedCents of [0, 250])
                for (const refundUnderWayCents of [0, 100])
                  for (const disputed of [false, true])
                    for (const share of shares) all.push({ role, otherName: role === "customer" ? "Hana Sato" : "Cara Lind", state, paidCents: 500, tipCents: 455, takeAt, takenAt, takenCents, everHeld, problem, refundedCents, refundUnderWayCents, disputed, share });
  return all;
}

describe("the tip after a call: its three areas, to the letter (plans/171, piece 2p)", () => {
  it("each area holds exactly the pinned sentences, and nothing else", () => {
    expect(TIP_WORDS).toEqual(PINNED);
    expect(TIP_TERMS_WORDS).toEqual(PINNED_TERMS);
    expect(TIP_REFUSALS).toEqual(PINNED_REFUSALS);
    expect(AREAS.tip).toBe(TIP_WORDS);
    expect(AREAS["tip-terms"]).toBe(TIP_TERMS_WORDS);
    expect(AREAS["tip-refusals"]).toBe(TIP_REFUSALS);
  });

  it("the recorded version of the wording is as it was", () => {
    expect(TIP_WORDING_VERSION).toBe("2026-12-11");
  });

  it("a tip whose fee follows the card is agreed to in a wording of its own, with its own version (plans/182, decision 12)", () => {
    expect(TIP_WORDING_BY_CARD).toBe("2026-12-27");
    expect(tipWordingVersion(true)).toBe("2026-12-27");
    expect(tipWordingVersion(false)).toBe("2026-12-11");
    expect(tipWordingVersion(true)).not.toBe(tipWordingVersion(false));
  });

  it("no sentence of the terms stands a second time in the area a translating round reaches, whole or inside another", () => {
    const reached = sentencesOf(TIP_WORDS).map((one) => one.english);
    for (const { name, english } of sentencesOf(TIP_TERMS_WORDS)) {
      if (name === "row") continue;
      for (const other of reached) expect(other.includes(english), `${name} in "${other}"`).toBe(false);
    }
    // The one sentence of the terms the line of a held tip says is handed to it from the terms' own area.
    expect(ENGLISH_TIP.feeOut).toBe(TIP_TERMS_WORDS.feeOut);
  });

  it("the screens say \"thank-you\" where they invite, and the terms and refusals say \"tip\"", () => {
    for (const key of ["askTitle", "link", "sure"] as const) expect(TIP_WORDS[key], key).toContain("thank-you");
    for (const key of ["askTitle", "youPay", "other", "nextPage", "nextPageByCard", "link", "sure"] as const) expect(TIP_WORDS[key], key).not.toMatch(/\btips?\b/i);
    expect(TIP_TERMS_WORDS.pay).toContain("a tip for your call");
    expect(TIP_REFUSALS.noTip).toContain("A tip cannot be given");
  });
});

describe("what a person agrees to before the card step of a tip (the area \"tip-terms\")", () => {
  const everyTerms: Array<FeeTerms | undefined> = [undefined, ...HOST_WAY_COUNTRIES.map((country) => hostWayTipTerms(country)!)];

  it("reads in English exactly as the code before the move wrote it, for every tip there can be and every host's terms", () => {
    expect(everyTerms.length).toBeGreaterThan(1);
    let compared = 0;
    for (const terms of everyTerms) {
      // Every amount for the usual terms; every seventh for a host who is paid in her own name.
      for (let tipCents = TIP.minCents; tipCents <= MAX_TIP_CENTS; tipCents += terms === undefined ? 1 : 7) {
        const input = { tipCents, hostName: "Hana Sato", callOn: "November 18", terms };
        const now = tipSentences(input);
        const before = tipSentencesBefore(input);
        if (now.length !== before.length || now.some((sentence, place) => sentence !== before[place])) expect(now, JSON.stringify(input)).toEqual(before);
        compared++;
      }
      expect(feeWords(terms)).toBe(feeWordsBefore(terms));
    }
    expect(compared).toBeGreaterThan(49_000);
    // Handed the English words by name, it says the same as when handed nothing.
    expect(tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" }, ENGLISH_TIP_TERMS)).toEqual(tipSentencesBefore({ tipCents: 500, hostName: "Hana", callOn: "3 November" }));
  });

  it("a fee under a dollar is written in cents, a larger one as money", () => {
    expect(tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" })[1]).toBe(`A payment fee of 45 cents comes out of it, and Hana receives $4.55. ${APP_NAME} keeps nothing of your tip.`);
    expect(tipSentences({ tipCents: 5000, hostName: "Hana", callOn: "3 November" })[1]).toBe(`A payment fee of $1.75 comes out of it, and Hana receives $48.25. ${APP_NAME} keeps nothing of your tip.`);
  });

  it("a translated sentence may put its blanks in another order, and a sentence that waits stays English", () => {
    const german: TipTermsSaid = {
      language: "de",
      terms: translated(TIP_TERMS_WORDS, {
        pay: [TIP_TERMS_WORDS.pay, "Für Ihren Anruf mit {host} am {day}: einmal {amount}."],
        feeOut: [TIP_TERMS_WORDS.feeOut, "{host} erhält {reaches}; {fee} sind die Zahlungsgebühr."],
        cents: [TIP_TERMS_WORDS.cents, "{cents, plural, one {# Cent} other {# Cent}}"],
        row: [TIP_TERMS_WORDS.row, "{before} / {next}"],
      }),
    };
    const sentences = tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" }, german);
    expect(sentences[0]).toBe("Für Ihren Anruf mit Hana am 3 November: einmal $5.00.");
    expect(sentences[1]).toBe(`Hana erhält $4.55; 45 Cent sind die Zahlungsgebühr. / ${APP_NAME} keeps nothing of your tip.`);
    expect(sentences.slice(2)).toEqual(tipSentencesBefore({ tipCents: 500, hostName: "Hana", callOn: "3 November" }).slice(2));
  });

  it("what stands inside a sentence that still waits is English too: a fee in cents, and a host who cannot be named", () => {
    // A made-up German in which "45 Cent" and the stand-in are translated, and the sentences around them are not.
    const german: TipTermsSaid = { language: "de", terms: translated(TIP_TERMS_WORDS, { cents: [TIP_TERMS_WORDS.cents, "{cents, plural, one {# Cent} other {# Cent}}"] }) };
    const host = (inside: string) => (inside === "de" ? "deine Gastgeberin" : "your host");
    // Every sentence comes out as English wrote it, whole: "45 cents", never "45 Cent".
    expect(tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" }, german)).toEqual(tipSentencesBefore({ tipCents: 500, hostName: "Hana", callOn: "3 November" }));
    expect(tipSentences({ tipCents: 500, hostName: "Hana", callOn: "3 November" }, german)[1]).toBe(`A payment fee of 45 cents comes out of it, and Hana receives $4.55. ${APP_NAME} keeps nothing of your tip.`);
    expect(tipSentences({ tipCents: 500, hostName: host, callOn: "3 November" }, german)).toEqual(tipSentencesBefore({ tipCents: 500, hostName: "your host", callOn: "3 November" }));
    // Where the sentence about the fee is translated, the cents and the stand-in are the reader's; the sentences that wait keep the English one.
    const more: TipTermsSaid = { language: "de", terms: translated(TIP_TERMS_WORDS, { cents: [TIP_TERMS_WORDS.cents, "{cents, plural, one {# Cent} other {# Cent}}"], feeOut: [TIP_TERMS_WORDS.feeOut, "{host} erhält {reaches}; {fee} sind die Zahlungsgebühr."] }) };
    const mixed = tipSentences({ tipCents: 500, hostName: host, callOn: "3 November" }, more);
    expect(mixed[0]).toBe("You pay $5.00, once: a tip for your call with your host on 3 November.");
    expect(mixed[1]).toBe(`deine Gastgeberin erhält $4.55; 45 Cent sind die Zahlungsgebühr. ${APP_NAME} keeps nothing of your tip.`);
    expect(mixed[5]).toBe("Once money has been taken, giving it back is your host's decision.");
    // The box before a large tip: its one sentence, the same way.
    const box = { language: "de" as const, tip: translated(TIP_WORDS, {}) };
    expect(sureWords(15_000, host, box)).toBe("You are sending your host a thank-you of $150.00.");
    expect(sureWords(15_000, host, { language: "de", tip: translated(TIP_WORDS, { sure: [TIP_WORDS.sure, "Du schickst {host} ein Dankeschön von {amount}."] }) })).toBe("Du schickst deine Gastgeberin ein Dankeschön von $150.00.");
    expect(sureWords(15_000, host)).toBe("You are sending your host a thank-you of $150.00.");
  });
});

describe("a tip whose payment processing fee follows the card that pays it (plans/182, decision 12)", () => {
  it("the sentences before the card step say that the card step shows the fee, and no amount for the host", () => {
    const sentences = tipSentences({ tipCents: 1000, hostName: "Maya", callOn: "November 18", byCard: true });
    expect(sentences).toEqual([
      "You pay $10.00, once: a tip for your call with Maya on November 18.",
      `The payment processing fee of your card comes out of it. The card step shows the fee and what Maya receives before you confirm. ${APP_NAME} takes no fee.`,
      ...tipSentencesBefore({ tipCents: 1000, hostName: "Maya", callOn: "November 18" }).slice(2),
    ]);
    // The one amount on the page is what the person pays: nothing is said of what reaches the host, whatever her terms.
    for (const terms of [undefined, hostWayTipTerms("AU")!]) {
      const all = tipSentences({ tipCents: 1000, hostName: "Maya", callOn: "November 18", terms, byCard: true }).join(" ");
      expect(all.match(/\$[\d,.]*\d/g)).toEqual(["$10.00"]);
      expect(all).not.toMatch(/keeps nothing|Stripe's price|A payment fee of/);
    }
    // Without it, the sentences are the ones there always were.
    expect(tipSentences({ tipCents: 1000, hostName: "Maya", callOn: "November 18", byCard: false })).toEqual(tipSentencesBefore({ tipCents: 1000, hostName: "Maya", callOn: "November 18" }));
  });

  it("a tip in Australian dollars says so in every amount, by the card or not", () => {
    const byCard = tipSentences({ tipCents: 1000, hostName: "Tom", callOn: "November 18", byCard: true, currency: "aud" });
    expect(byCard[0]).toBe("You pay A$10.00, once: a tip for your call with Tom on November 18.");
    expect(byCard[1]).toBe(`The payment processing fee of your card comes out of it. The card step shows the fee and what Tom receives before you confirm. ${APP_NAME} takes no fee.`);
    expect(byCard.join(" ").match(/\$[\d,.]*\d/g)).toEqual(["$10.00"]);
    const fixed = tipSentences({ tipCents: 5000, hostName: "Tom", callOn: "November 18", currency: "aud" });
    expect(fixed[0]).toBe("You pay A$50.00, once: a tip for your call with Tom on November 18.");
    expect(fixed[1]).toBe(`A payment fee of A$1.75 comes out of it, and Tom receives A$48.25. ${APP_NAME} keeps nothing of your tip.`);
    // Named as US dollars, a tip reads as one that names no money.
    expect(tipSentences({ tipCents: 5000, hostName: "Tom", callOn: "November 18", currency: "usd" })).toEqual(tipSentencesBefore({ tipCents: 5000, hostName: "Tom", callOn: "November 18" }));
  });

  it("the line of the card step, once the card is known: what the host receives, and that the whole difference is the card's fee", () => {
    expect(onCardWords({ paidCents: 1000, feeCents: 59, currency: "usd", hostName: "Maya" })).toBe(`Maya receives $9.41. ${APP_NAME} takes no fee: the $0.59 is the payment processing fee.`);
    expect(onCardWords({ paidCents: 1000, feeCents: 47, currency: "aud", hostName: "Tom" })).toBe(`Tom receives A$9.53. ${APP_NAME} takes no fee: the A$0.47 is the payment processing fee.`);
    // A card from abroad costs more, and the line follows it (the plan's examples).
    expect(onCardWords({ paidCents: 1000, feeCents: 74, currency: "usd", hostName: "Maya" })).toContain("Maya receives $9.26.");
    expect(onCardWords({ paidCents: 1000, feeCents: 65, currency: "aud", hostName: "Tom" })).toContain("Tom receives A$9.35.");
    // A host who cannot be named is called in the language of the sentence.
    expect(onCardWords({ paidCents: 1000, feeCents: 59, currency: "usd", hostName: () => "your host" })).toBe(`your host receives $9.41. ${APP_NAME} takes no fee: the $0.59 is the payment processing fee.`);
  });

  it("the words beside the box's button name the card step, and everything else in the box stays", () => {
    const usual = askWords(ENGLISH_TIP, "Maya");
    const byCard = askWords(ENGLISH_TIP, "Maya", { byCard: true });
    expect(byCard.nextPage).toBe("The card step shows the payment processing fee and what Maya receives, before anything is paid.");
    expect(usual.nextPage).toBe("The next page shows the payment fee and what Maya receives, before anything is paid.");
    expect({ ...byCard, nextPage: usual.nextPage }).toEqual(usual);
    expect(askWords(ENGLISH_TIP, "Maya", { byCard: false })).toEqual(usual);
  });
});

describe("the tip box and the box before a large one (the area \"tip\")", () => {
  it("the box reads in English exactly as the page before the move wrote it, after a call of every kind of price", () => {
    for (const callCents of [0, 1500, 4999, 5000, 12_000, 170_000, 250_000, 500_000, 500_010, Number.NaN]) {
      for (const hostName of ["Hana Sato", "Tom {host} <b>O'Neil</b>"]) {
        const words = askWords(ENGLISH_TIP, hostName);
        const now = [words.title, words.youPay, ...tipChoices(callCents).map((choice) => choiceWords(ENGLISH_TIP, choice)), words.other, words.goOn, words.nextPage];
        expect(now, `${callCents} ${hostName}`).toEqual(askBefore(hostName, callCents));
      }
    }
    expect(choiceWords(ENGLISH_TIP, { cents: 1200, percent: 10 })).toBe("10% ($12.00)");
    expect(choiceWords(ENGLISH_TIP, { cents: 1000, percent: null })).toBe("$10.00");
    expect(askWords(ENGLISH_TIP, "Hana").other).toBe("Or another amount, in dollars (from $2 to $500)");
  });

  it("after a call in Australian dollars the box offers the same numbers in that money, and its limits read \"from A$2 to A$500\" (plans/182, part 8)", () => {
    const words = askWords(ENGLISH_TIP, "Tom", { currency: "aud" });
    expect(words.other).toBe("Or another amount, in dollars (from A$2 to A$500)");
    // A money that is no dollar is named (plans/189): Marie's customer after a call in euros, Elsa's in kronor.
    expect(askWords(ENGLISH_TIP, "Marie", { currency: "eur" }).other).toBe("Or another amount, in euros (from €2 to €500)");
    expect(askWords(ENGLISH_TIP, "Elsa", { currency: "sek" }).other).toBe("Or another amount, in Swedish kronor (from SEK 20 to SEK 5,000)");
    // A reader in French whose sentence still waits in English reads the money's name in English too.
    expect(askWords({ ...ENGLISH_TIP, language: "fr" }, "Elsa", { currency: "sek" }).other).toBe("Or another amount, in Swedish kronor (from SEK 20 to SEK 5,000)");
    expect(giveBackOwnWords({ ...ENGLISH_TIP, language: "fr" }, "sek")).toBe("Give back, in Swedish kronor");
    expect({ ...words, other: "" }).toEqual({ ...askWords(ENGLISH_TIP, "Tom"), other: "" });
    expect(tipChoices(12_000).map((choice) => choiceWords(ENGLISH_TIP, choice, "aud"))).toEqual(["10% (A$12.00)", "20% (A$24.00)", "30% (A$36.00)"]);
    expect(tipChoices(3000).map((choice) => choiceWords(ENGLISH_TIP, choice, "aud"))).toEqual(["A$5.00", "A$10.00", "A$20.00"]);
    expect(sureWords(15_000, "Tom", ENGLISH_TIP, "aud")).toBe("You are sending Tom a thank-you of A$150.00.");
    expect(sureWords(9999, "Tom", ENGLISH_TIP, "aud")).toBeNull();
    // Named as US dollars, everything reads as it does for whoever names no money.
    expect(askWords(ENGLISH_TIP, "Tom", { currency: "usd" })).toEqual(askWords(ENGLISH_TIP, "Tom"));
    for (const choice of [...tipChoices(12_000), ...tipChoices(3000)]) expect(choiceWords(ENGLISH_TIP, choice, "usd")).toBe(choiceWords(ENGLISH_TIP, choice));
    expect(sureWords(15_000, "Tom", ENGLISH_TIP, "usd")).toBe(sureWords(15_000, "Tom"));
  });

  it("the box before the card step of a large one reads as before, and is there from $100.00", () => {
    for (const tipCents of [200, 9999, 10_000, 15_000, 50_000]) expect(sureWords(tipCents, "Hana Host"), String(tipCents)).toBe(sureWordsBefore(tipCents, "Hana Host"));
    expect(sureWords(15_000, "Hana")).toBe("You are sending Hana a thank-you of $150.00.");
  });
});

describe("the line of a tip on the call's results (the area \"tip\")", () => {
  it("reads in English exactly as the page before the move wrote it, for its customer, its host and the founder, in every reading", () => {
    const lines = everyLine();
    expect(lines.length).toBe(3 * 8 * 3 * 2 * 2 * 2 * 2 * 2 * 2 * 33);
    for (const facts of lines) {
      const now = tipLineWords(ENGLISH_TIP, facts);
      const before = lineBefore(facts);
      const paragraphs = now.paragraphs.map(read);
      if (now.title !== before.title || now.link !== before.link || paragraphs.length !== before.paragraphs.length || paragraphs.some((paragraph, place) => paragraph !== before.paragraphs[place])) {
        expect({ title: now.title, paragraphs, link: now.link }, JSON.stringify(facts)).toEqual(before);
      }
    }
  });

  it("three readings, written out", () => {
    const facts: TipLineFacts = { role: "customer", otherName: "Hana", state: "held", paidCents: 500, tipCents: 455, takeAt: TAKE_AT, takenAt: null, takenCents: null, everHeld: true, problem: false, refundedCents: 0, refundUnderWayCents: 0, disputed: false, share: null };
    const held = tipLineWords(ENGLISH_TIP, facts);
    expect(held.title).toBe("My tip for Hana: $5.00");
    expect(held.paragraphs.map(read)).toEqual([`$5.00 is held on your card. A payment fee of $0.45 comes out of it, and Hana receives $4.55. The money is taken on ⟨${TAKE_AT}⟩. Until then you can cancel it, and nothing is charged.`]);
    // The moment is a part of its own: the reader's browser writes it.
    expect(held.paragraphs[0]).toContainEqual({ time: TAKE_AT });
    expect(held.link).toBe("See my tip, or cancel it");

    const share = { cents: 455, sent: true, transferCents: 430, ownAccount: false, payoutFeeCents: 25, dueAt: null };
    const taken: TipLineFacts = { ...facts, state: "taken", takenAt: TAKEN_AT, takenCents: 500, refundedCents: 250, share };
    expect(tipLineWords(ENGLISH_TIP, taken).paragraphs.map(read)).toEqual([`$5.00 was taken on ⟨${TAKEN_AT}⟩. A payment fee of $0.45 came out of it. $2.50 of it was paid back to your card.`]);
    const host = tipLineWords(ENGLISH_TIP, { ...taken, role: "host", otherName: "Cara" });
    expect(host.title).toBe("A tip of $5.00 from Cara");
    expect(host.paragraphs.map(read)).toEqual([`The money was taken on ⟨${TAKEN_AT}⟩. My share: $4.55. $4.30 was sent to you, after $0.25 of the payout fee.`, "$2.50 was paid back to the customer."]);
    expect(host.link).toBeNull();
  });

  it("a tip in Australian dollars reads \"A$\" in every amount of its line, for its customer, its host and the founder (plans/182, part 8)", () => {
    const facts: TipLineFacts = { role: "customer", otherName: "Tom", state: "held", paidCents: 1000, tipCents: 953, currency: "aud", takeAt: TAKE_AT, takenAt: null, takenCents: null, everHeld: true, problem: false, refundedCents: 0, refundUnderWayCents: 0, disputed: false, share: null };
    const held = tipLineWords(ENGLISH_TIP, facts);
    expect(held.title).toBe("My tip for Tom: A$10.00");
    expect(held.paragraphs.map(read)).toEqual([`A$10.00 is held on your card. A payment fee of A$0.47 comes out of it, and Tom receives A$9.53. The money is taken on ⟨${TAKE_AT}⟩. Until then you can cancel it, and nothing is charged.`]);
    const share = { cents: 953, sent: true, transferCents: 928, ownAccount: true, payoutFeeCents: 25, dueAt: null };
    const taken: TipLineFacts = { ...facts, state: "taken", takenAt: TAKEN_AT, takenCents: 1000, refundedCents: 250, refundUnderWayCents: 100, share };
    expect(tipLineWords(ENGLISH_TIP, taken).paragraphs.map(read)).toEqual([`A$10.00 was taken on ⟨${TAKEN_AT}⟩. A payment fee of A$0.47 came out of it. A$2.50 of it was paid back to your card. A$1.00 is on its way back to your card.`]);
    const host = tipLineWords(ENGLISH_TIP, { ...taken, role: "host", otherName: "Sam" });
    expect(host.title).toBe("A tip of A$10.00 from Sam");
    expect(host.paragraphs.map(read)).toEqual([`The money was taken on ⟨${TAKEN_AT}⟩. My share: A$9.53. A$9.28 was collected, after A$0.25 of the payout fee.`, "A$2.50 was paid back to the customer.", "A$1.00 is on its way back to the customer."]);
    const founder = tipLineWords(ENGLISH_TIP, { ...facts, role: "admin", otherName: "Sam" });
    expect(founder.title).toBe("A tip of A$10.00");
    expect(founder.paragraphs.map(read)).toEqual([`It is held on the customer's card and taken on ⟨${TAKE_AT}⟩. Until then they can cancel it. A payment fee of A$0.47 comes out of it, and A$9.53 is the host's.`]);
    expect(hostStepWords(ENGLISH_TIP, { takenCents: null, paidCents: 1000, currency: "aud" }).refundNote).toBe("The customer paid A$10.00 (the tip; its payment fee came out of it). What you give back goes to their card, and your share gets smaller in the same proportion.");
    // Not one plain "$" is left in any reading of the line: every amount says whose dollars it is.
    for (const one of everyLine().filter((_, place) => place % 97 === 0)) {
      const line = tipLineWords(ENGLISH_TIP, { ...one, currency: "aud" });
      for (const text of [line.title, ...line.paragraphs.map(read)]) expect(text, JSON.stringify(one)).not.toMatch(/(^|[^A])\$/);
      // Named as US dollars, the line is the one a tip without a money gets.
      expect(tipLineWords(ENGLISH_TIP, { ...one, currency: "usd" })).toEqual(tipLineWords(ENGLISH_TIP, one));
    }
    expect(hostStepWords(ENGLISH_TIP, { takenCents: 400, paidCents: 500, currency: "usd" })).toEqual(hostStepWords(ENGLISH_TIP, { takenCents: 400, paidCents: 500 }));
  });

  it("a host's two steps read as the page before the move wrote them", () => {
    for (const takenCents of [null, 400]) {
      expect(hostStepWords(ENGLISH_TIP, { takenCents, paidCents: 500 })).toEqual({
        letGo: "Let it go",
        letGoNote: "Nothing is charged to the customer, and it costs nobody anything.",
        giveBack: "Give back, in dollars",
        refund: "Refund",
        refundNote: `The customer paid ${formatMoney(takenCents ?? 500)} (the tip; its payment fee came out of it). What you give back goes to their card, and your share gets smaller in the same proportion.`,
        collectedOnly: `You have collected this tip, so only ${APP_NAME} can refund it now. If ${APP_NAME} does, you owe your share of it back.`,
      });
    }
  });

  it("a translated sentence may put its moment and its blanks in another order; the founder goes on reading English", () => {
    const german: TipSaid = {
      language: "de",
      goOn: "Weiter",
      feeOut: translated(TIP_TERMS_WORDS, { feeOut: [TIP_TERMS_WORDS.feeOut, "{host} erhält {reaches}; {fee} sind die Zahlungsgebühr."] }).feeOut,
      tip: translated(TIP_WORDS, {
        mine: [TIP_WORDS.mine, "{amount} Dankeschön für {host}"],
        takenOn: [TIP_WORDS.takenOn, "Bis <when></when> können Sie es stornieren; dann wird das Geld abgebucht."],
        taken: [TIP_WORDS.taken, "Am <when></when> wurden {amount} abgebucht."],
        hostTitle: [TIP_WORDS.hostTitle, "{customer} gab {amount}"],
        hostTaken: [TIP_WORDS.hostTaken, "Abgebucht am <when></when>."],
        row: [TIP_WORDS.row, "{before} / {next}"],
        percentChoice: [TIP_WORDS.percentChoice, "({amount}) {percent} %"],
        askTitle: [TIP_WORDS.askTitle, "Ein Dankeschön an {host}"],
      }),
    };
    const facts: TipLineFacts = { role: "customer", otherName: "Hana", state: "held", paidCents: 500, tipCents: 455, takeAt: TAKE_AT, takenAt: null, takenCents: null, everHeld: true, problem: false, refundedCents: 0, refundUnderWayCents: 0, disputed: false, share: null };
    const held = tipLineWords(german, facts);
    expect(held.title).toBe("$5.00 Dankeschön für Hana");
    expect(held.paragraphs).toEqual([["$5.00 is held on your card.", " / ", "Hana erhält $4.55; $0.45 sind die Zahlungsgebühr.", " / ", "Bis ", { time: TAKE_AT }, " können Sie es stornieren; dann wird das Geld abgebucht."]]);
    const taken: TipLineFacts = { ...facts, state: "taken", takenAt: TAKEN_AT, share: { cents: 455, sent: false, transferCents: 0, ownAccount: false, payoutFeeCents: 0, dueAt: DUE_AT } };
    expect(tipLineWords(german, taken).paragraphs.map(read)).toEqual([`Am ⟨${TAKEN_AT}⟩ wurden $5.00 abgebucht. / A payment fee of $0.45 came out of it, and Hana receives $4.55.`]);
    const host = tipLineWords(german, { ...taken, role: "host", otherName: "Cara" });
    expect(host.title).toBe("Cara gab $5.00");
    expect(host.paragraphs.map(read)).toEqual([`Abgebucht am ⟨${TAKEN_AT}⟩. / My share: $4.55. / It is among your earnings; the earliest day to collect it is ⟨${DUE_AT}⟩.`]);
    // The founder's reading of the same tip is English, whatever the words handed in.
    const founder = tipLineWords(german, { ...taken, role: "admin", otherName: "Cara" });
    expect({ title: founder.title, paragraphs: founder.paragraphs.map(read), link: founder.link }).toEqual(lineBefore({ ...taken, role: "admin", otherName: "Cara" }));
    expect(founder.paragraphs.map(read)).toEqual([`The money was taken on ⟨${TAKEN_AT}⟩. The host's share: $4.55. It is among her earnings; the earliest day to collect it is ⟨${DUE_AT}⟩.`]);
    // The box.
    expect(askWords(german, "Hana").title).toBe("Ein Dankeschön an Hana");
    expect(askWords(german, "Hana").goOn).toBe("Weiter");
    expect(choiceWords(german, { cents: 1200, percent: 10 })).toBe("($12.00) 10 %");
  });

  it("the founder's own sentences are the host's with \"the host\" and \"her\" in place of \"you\", and are in no area", () => {
    for (const key of Object.keys(TIP_FOUNDER_WORDS)) expect(Object.keys(TIP_WORDS), key).toContain(key);
    const everySentence = new Set((Object.keys(AREAS) as Area[]).flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    for (const sentence of Object.values(TIP_FOUNDER_WORDS)) expect(everySentence.has(sentence), sentence).toBe(false);
  });
});

describe("what a tip is refused with (the area \"tip-refusals\")", () => {
  it("an amount too small or too large is refused in the same English as before, and knows its sentence", () => {
    const refusalOf = (typed: string) => {
      try {
        readTip(typed);
      } catch (error) {
        return error;
      }
      return null;
    };
    const small = refusalOf("1.99") as ContributionError;
    expect(small).toBeInstanceOf(ContributionError);
    expect(small.message).toBe("The smallest amount is $2.");
    expect(isRefusal(small, TIP_REFUSALS.smallest)).toBe(true);
    expect(small.values).toEqual({ amount: "$2" });
    // Over the largest by a cent, and too long to be an amount at all: the same refusal.
    for (const typed of ["500.01", "5000", "1,000.00", "99999999999"]) {
      const large = refusalOf(typed) as ContributionError;
      expect(large, typed).toBeInstanceOf(ContributionError);
      expect(large.message, typed).toBe("The largest amount is $500.");
      expect(isRefusal(large, TIP_REFUSALS.largest), typed).toBe(true);
      expect(large.values, typed).toEqual({ amount: "$500" });
    }
    // What is not an amount is the contribution rules' own refusal, as before.
    expect((refusalOf("ten") as Error).message).toBe("Please type an amount in dollars, like 25 or 25.50.");
  });

  it("a tip in Australian dollars has the same limits in that money, and the refusal names them so (plans/182, part 8)", () => {
    const refusalOf = (typed: string, currency?: string) => {
      try {
        readTip(typed, currency);
      } catch (error) {
        return error as ContributionError;
      }
      throw new Error("nothing was refused");
    };
    const small = refusalOf("1", "aud");
    expect(small.message).toBe("The smallest amount is A$2.");
    expect(small.values).toEqual({ amount: "A$2" });
    expect(isRefusal(small, TIP_REFUSALS.smallest)).toBe(true);
    const large = refusalOf("500.01", "aud");
    expect(large.message).toBe("The largest amount is A$500.");
    expect(large.values).toEqual({ amount: "A$500" });
    expect([readTip("2", "aud"), readTip("7.50", "aud"), readTip("500", "aud")]).toEqual([200, 750, MAX_TIP_CENTS]);
    // Named as US dollars, the refusal is the one there always was.
    expect(refusalOf("1", "usd").message).toBe("The smallest amount is $2.");
    expect(refusalOf("501", "usd").message).toBe(refusalOf("501").message);
  });

  it("a call a tip cannot be given for is refused in the same English as before, and the refusal knows its sentence", () => {
    expect([NO_TIP, TIPS_OFF, TIP_THERE]).toEqual(["A tip cannot be given for this call at the moment.", "Tips are not open at the moment.", 'There is already a tip for this call. You find it on "My account", under "Tips I gave".']);
    expect(refusal("tip_there")).toBe(TIP_THERE);
    expect(refusal("off")).toBe(TIPS_OFF);
    expect(refusal("paused")).toBe("Your account is paused, so you cannot give a tip at the moment.");
    for (const why of ["not_the_customer", "call", "trouble", "stars", "host", "project"] as const) expect(refusal(why), why).toBe(NO_TIP);
    // The start of a tip throws what `refusal` says: a sentence without a blank, so the refusal is that sentence.
    expect(isRefusal(new ContributionError(refusal("paused")), TIP_REFUSALS.paused)).toBe(true);
    expect(isRefusal(new ContributionError(NO_TIP), TIP_REFUSALS.noTip)).toBe(true);
  });

  it("it is an area made for refusals, so a page finds its sentences", () => {
    expect(refusalAreas()).toContain("tip-refusals");
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new ContributionError(TIP_REFUSALS.largest, { amount: "$500" }), "de")).toBe("The largest amount is $500.");
    const german = saidIn(["tip-refusals"], "de");
    for (const english of Object.values(TIP_REFUSALS)) expect(german.get(english), english).toBe(english);
  });
});

describe("the tip's words are the website's alone: the phone stores allow no tip in the apps", () => {
  const source = (file: string) => readFileSync(file, "utf8");
  /** Every file of code under a folder. */
  const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (entry.name === "node_modules" ? [] : filesUnder(path.join(folder, entry.name))) : /\.(ts|tsx)$/.test(entry.name) ? [path.join(folder, entry.name)] : []));
  /** The areas the apps carry, by name, read from the apps' own list. */
  const appAreas = (): string[] => {
    const list = source("mobile/src/lib/words.ts");
    const from = list.indexOf("export const APP_AREAS = {");
    const block = list.slice(from, list.indexOf("} as const;", from));
    return [...block.matchAll(/^ {2}(?:"([a-z0-9-]+)"|([a-z][a-z0-9]*)):/gm)].map((found) => found[1] ?? found[2]);
  };

  it("the apps' list holds none of the three areas, and reads no file of the tip", () => {
    const areas = appAreas();
    expect(areas.length).toBeGreaterThan(20);
    expect(areas).toContain("home");
    for (const area of ["tip", "tip-terms", "tip-refusals"]) expect(areas, area).not.toContain(area);
    expect(areas.filter((area) => area.startsWith("tip"))).toEqual([]);
    for (const file of ["mobile/src/lib/words.ts", "mobile/src/lib/bundled-words.ts"]) expect(source(file), file).not.toMatch(/contributions\/|tip-words|tip-terms|tip-refusals/);
  });

  it("no area the apps carry says \"thank-you\" or \"tip\"", () => {
    for (const area of appAreas()) {
      if (!Object.hasOwn(AREAS, area)) continue;
      for (const { name, english } of sentencesOf(AREAS[area as Area])) expect(english, `${area}.${name}`).not.toMatch(/thank-you|\btip(s|ped|ping)?\b/i);
    }
  });

  it("no file of the door for the phone apps, of the apps themselves, or of the folder the apps' bundler reads, reads the tip's words", () => {
    const files = [...filesUnder("src/lib/app-door"), ...filesUnder("src/app/api/app"), ...filesUnder("src/lib/home"), ...filesUnder("mobile/src")];
    expect(files.length).toBeGreaterThan(300);
    for (const file of files) expect(source(file), file).not.toMatch(/contributions\/tip-|["'](tip|tip-terms|tip-refusals)["']\)/);
    // The words files live beside the tip's rules, out of the bundler's reach (mobile/metro.config.js reads src/lib/home, src/lib/app-door, src/lib/connection and src/words).
    for (const file of ["tip-words.ts", "tip-terms-words.ts", "tip-refusals.ts", "tip-box.ts", "tip-said.ts"]) expect(readdirSync("src/lib/contributions"), file).toContain(file);
  });

  it("the results page hands the box and the line the reader's words, and neither file writes a sentence itself", () => {
    const page = source("src/app/calls/[id]/results/page.tsx");
    for (const used of ["const tipWords = tipSaid(language);", "said={tipWords} />}", "{tipWords.tip.link}"]) expect(page, used).toContain(used);
    expect(page.split("said={tipWords}").length).toBe(3);
    const box = source("src/app/calls/[id]/results/tip.tsx");
    for (const used of ["askWords(said, hostName, { currency, byCard })", "choiceWords(said, choice, currency)", "tipLineWords(said, {", "hostStepWords(said, {"]) expect(box, used).toContain(used);
    // The box and the line are told the money: the call's for the box, the tip's own for its line (plans/182, part 8).
    expect(page).toContain("currency={call.currency} byCard={tips.byCard} said={tipWords} />}");
    expect(box.split("currency: tip.currency").length).toBe(3);
    // The field a host types what she gives back into is named after the tip's money (plans/182, part 10): the old words for US dollars.
    expect(box).toContain('{tip.currency === "aud" ? said.tip.giveBackAud : tip.currency === "usd" ? steps.giveBack : giveBackOwnWords(said, tip.currency)}');
    for (const english of ["You pay exactly", "My tip for", "A tip of", "is held on", "was taken on", "Let it go", "Give back, in dollars", "paid back", "Continue\n", "See my tip"]) expect(box, english).not.toContain(english);
    expect(source("src/lib/contributions/tip-said.ts")).toContain('{ tip: words(language, "tip"), feeOut: words(language, "tip-terms").feeOut, goOn: words(language, "sign-in").goOn, language }');
  });
});
