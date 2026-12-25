import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { formatMoney } from "@/lib/payments/access";
import { bookPoints, cardTermsMore, cardTermsWords, cardWords, CARD_WORDS, cancelPassedWords, ENGLISH_BOOK, type BookSaid, type Part } from "./book-words";
import { AFTER_CALL_MINUTES, CARD_CONSENT_VERSION, CARD_KEPT_FOR_THE_CALL, CARD_STAYS_IN_ACCOUNT, END_NOW_RULE, LIMITS, PAY, WHOLE_BOOKING_SAID } from "./rules";

/**
 * The card terms, to the letter (plans/171, piece 2g). The sentences a person agrees to by pressing the button
 * moved out of the code that built them and into a words object (src/lib/home/card-terms-words.ts). The database
 * records an agreement by a version that names the English wording, so not one letter of it may have changed:
 *
 *  1. every sentence of the object is pinned here, written out;
 *  2. what the pages are handed (the points, the paragraph under "Card terms", the words beside the tick box) is
 *     compared with THE CODE AS IT STOOD BEFORE THE MOVE, copied below unchanged, over every reading there is.
 *
 * Whoever changes a sentence on purpose changes `CARD_CONSENT_VERSION` with it, and then this file.
 */
const PINNED = {
  heldRequest: "<b>Nothing is charged now.</b> If {host} accepts the call, {total} is held on your card 48 hours before the call starts. You will be charged after the call.",
  heldRequestOrAtOnce: "<b>Nothing is charged now.</b> If {host} accepts the call, {total} is held on your card 48 hours before the call starts, or immediately if the call is sooner. You will be charged after the call.",
  heldKept: "<b>Nothing is charged now.</b> {total} is held on your card 48 hours before the call starts. You will be charged after the call.",
  heldKeptOrAtOnce: "<b>Nothing is charged now.</b> {total} is held on your card 48 hours before the call starts, or immediately if the call is sooner. You will be charged after the call.",
  cancelAnyTime: "You can cancel for free any time before the call starts.",
  cancel1Hour: "You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full booked price.",
  cancel12Hours: "You can cancel for free until 12 hours before the call starts. After that, cancelling costs the full booked price.",
  cancel24Hours: "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.",
  cancelPassedRequest: "This call starts sooner than {host}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after {host} accepts. After that it costs the full booked price.",
  cancelPassedKept: "This call starts sooner than {host}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after you book. After that it costs the full booked price.",
  chargedAfter: "After the call you are charged for the time {host} was in the call during the booked time, never more than {total}. <b>That includes time they spend waiting if you are late or do not join.</b> If they are late, leave early or do not show up, you do not pay for that time.",
  endNow: 'If you end the call yourself with "End call now", you pay for your whole booked time: the time the host was in the call, and the rest of your booking. If you end it before its booked start, that is charged as cancelling it at that moment would be.',
  fixUntil: "You do not need to come back for the hold. If your card cannot be held, we email you and you can fix it until <until></until>. After that an unpaid call is cancelled at no cost.",
  fixInADay: "You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 24 hours to fix it on the call's page, but no later than 1 hour before the call. If {host} says yes close to the call, you have at least 15 minutes, but never past its start. The call's page shows until when. After that an unpaid call is cancelled at no cost.",
  fixClose: "You do not need to come back for the hold. If your card cannot be held, we email you at once and you have 15 minutes to fix it on the call's page, and never past the start of the call. After that an unpaid call is cancelled at no cost.",
  savedLine: "Your card is saved for your next calls.",
  allowNewRequest: 'By pressing "{button}" you allow {app} to save this card for your future calls and, if your request is accepted, to charge up to {total} after the call.',
  allowNewKept: 'By pressing "{button}" you allow {app} to save this card for your future calls and to charge up to {total} after the call.',
  allowSavedRequest: 'By pressing "{button}" you allow {app}, if your request is accepted, to charge your {card} up to {total} after the call.',
  allowSavedKept: 'By pressing "{button}" you allow {app} to charge your {card} up to {total} after the call.',
  heldAwayRequest: "If your request is accepted, up to {total} is held on your card while you are not present.",
  heldAwayKept: "Up to {total} is held on your card while you are not present.",
  moreTime: "If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way.",
  removeCard: 'You can remove the card at any time under "My cards" in your account.',
  fourteenDays: "Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for the call as booked and know that the right ends once the call has taken place.",
  tickAllowRequest: "I allow {app} to save this card for my future calls and, if my request is accepted, to charge up to {total} after the call.",
  tickAllowKept: "I allow {app} to save this card for my future calls and to charge up to {total} after the call.",
  tickFourteenDays: "Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.",
  row: "{before} {next}",
};

// ---------------------------------------------------------------------------------------------------------------
// The code as it stood before plans/171, piece 2g (src/lib/booking/book-words.ts at commit 4d20e057), unchanged
// but for the names ending in "Before". It is the text the new sentences are held against.
// ---------------------------------------------------------------------------------------------------------------
const CANCEL_RULE_BEFORE: Record<number, string> = {
  0: "You can cancel for free any time before the call starts.",
  60: "You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full booked price.",
  720: "You can cancel for free until 12 hours before the call starts. After that, cancelling costs the full booked price.",
  1440: "You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full booked price.",
};

const cancelPassedWordsBefore = (hostName: string, kept: boolean) =>
  `This call starts sooner than ${hostName}'s time for free cancelling. So cancelling is free only until the price is held on your card, which happens right after ${kept ? "you book" : `${hostName} accepts`}. After that it costs the full booked price.`;

type Input = Parameters<typeof bookPoints>[0];

function bookPointsBefore(input: Input): Part[][] {
  const { hostName } = input;
  const total = formatMoney(input.totalCents);
  const points: Part[][] = input.kept
    ? [
        input.proposed ? [{ bold: "This time is not kept for you yet." }, ` Until your call is booked, someone else may take it.`] : [{ bold: "This time is kept for you." }, ` Nobody else can ask ${hostName} for it.`],
        [
          { bold: input.totalCents > 0 ? "Your call is booked as soon as your card is saved." : "Your call is booked as soon as you press the button." },
          input.proposed ? ` ${hostName} has already said yes to this time, so there is no waiting for an answer.` : ` ${hostName} has already said yes by keeping this time, so there is no waiting for an answer.`,
        ],
      ]
    : [
        [{ bold: `${hostName} has to accept before the call is booked.` }],
        ["You will have an answer by ", { time: input.answerBy.toISOString() }, ". If there is none by then, the request ends by itself."],
        [`While you wait, this time is kept for this request in your own ${APP_NAME} calendar: you cannot ask for another call that overlaps it or starts in the ${AFTER_CALL_MINUTES} minutes after it.`],
      ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, input.kept ? " nobody can book you during this call, and you can no longer accept requests for that time." : " while this request waits, and during the call, nobody can book you at this time."]);
  if (!input.kept) points.push(["You can cancel the request for free at any time before it is accepted."]);
  if (input.totalCents > 0) {
    const sure =
      input.payBy.kind === "day_before" &&
      (Boolean(input.kept) || input.payBy.until.getTime() + PAY.fixMs - input.answerBy.getTime() >= PAY.triedBeforeStartMs + LIMITS.cardStepMinutes * 60_000);
    const heldWhen = sure ? "48 hours before the call starts" : "48 hours before the call starts, or immediately if the call is sooner";
    const byItself = "You do not need to come back for the hold. ";
    points.push(
      [{ bold: "Nothing is charged now." }, ` ${input.kept ? `${total} is` : `If ${hostName} accepts the call, ${total} is`} held on your card ${heldWhen}. You will be charged after the call.`],
      [input.cancelPassed ? cancelPassedWordsBefore(hostName, Boolean(input.kept)) : CANCEL_RULE_BEFORE[input.freeCancelMinutes]],
      [
        `After the call you are charged for the time ${hostName} was in the call during the booked time, never more than ${total}. `,
        { bold: "That includes time they spend waiting if you are late or do not join." },
        " If they are late, leave early or do not show up, you do not pay for that time.",
      ],
      [END_NOW_RULE],
      input.payBy.kind === "day_before"
        ? [`${byItself}If your card cannot be held, we email you and you can fix it until `, { time: input.payBy.until.toISOString() }, ". After that an unpaid call is cancelled at no cost."]
        : [
            input.payBy.kind === "close"
              ? `${byItself}If your card cannot be held, we email you at once and you have 15 minutes to fix it on the call's page, and never past the start of the call.`
              : `${byItself}If your card cannot be held, we email you at once and you have 24 hours to fix it on the call's page, but no later than 1 hour before the call. If ${hostName} says yes close to the call, you have at least 15 minutes, but never past its start. The call's page shows until when.`,
            " After that an unpaid call is cancelled at no cost.",
          ],
    );
  } else points.push([CANCEL_RULE_BEFORE[0]]);
  return points;
}

function cardTermsMoreBefore(totalCents: number, kept = false, how: { button: string; card: "new" | { label: string } } | null = null): string {
  const total = formatMoney(totalCents);
  const ifAccepted = kept ? "" : ", if your request is accepted,";
  const held = `${kept ? "Up" : "If your request is accepted, up"} to ${total} is held on your card while you are not present. If you ask for more time during the call, the price of that extra time is held on the same card and charged in the same way.`;
  const remove = 'You can remove the card at any time under "My cards" in your account.';
  if (!how) return `${held} ${remove}`;
  const allow =
    how.card === "new"
      ? `By pressing "${how.button}" you allow ${APP_NAME} to save this card for your future calls and${ifAccepted} to charge up to ${total} after the call.`
      : `By pressing "${how.button}" you allow ${APP_NAME}${ifAccepted} to charge your ${how.card.label} up to ${total} after the call.`;
  return `${allow} ${held} ${remove} Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for the call as booked and know that the right ends once the call has taken place.`;
}

function cardTermsWordsBefore(totalCents: number, kept = false): string {
  return `I allow ${APP_NAME} to save this card for my future calls and${kept ? "" : ", if my request is accepted,"} to charge up to ${formatMoney(totalCents)} after the call. Where I have a 14-day right to cancel (United Kingdom and Europe), I ask for the call as booked and know that the right ends once the call has taken place.`;
}
// ---------------------------------------------------------------------------------------------------------------

/** A point as a reader gets it: its words in order, with which of them are stressed and where a moment stands. (Two plain pieces side by side read as one.) */
function read(point: Part[]): Part[] {
  const out: Part[] = [];
  for (const part of point) {
    const last = out[out.length - 1];
    if (typeof part === "string" && typeof last === "string") out[out.length - 1] = last + part;
    else if (part !== "") out.push(part);
  }
  return out;
}

const ANSWER_BY = new Date("2027-01-10T18:00:00.000Z");
/** Every reading of the points: kept or not, out of a proposal, a host too, each cancelling rule, passed or not, each way a card can be put right, near and far. */
function everyInput(): Input[] {
  const all: Input[] = [];
  const payBys: Input["payBy"][] = [
    // Far: her last moment to answer is still 48 hours before the start. Near: it is not.
    { kind: "day_before", until: new Date(ANSWER_BY.getTime() + 30 * 24 * 3_600_000) },
    { kind: "day_before", until: new Date(ANSWER_BY.getTime() + 3_600_000) },
    { kind: "a_day" },
    { kind: "close" },
  ];
  for (const totalCents of [0, 100, 5000, 250000])
    for (const freeCancelMinutes of [0, 60, 720, 1440])
      for (const payBy of payBys)
        for (const hostToo of [false, true])
          for (const cancelPassed of [false, true])
            for (const [kept, proposed] of [
              [false, false],
              [true, false],
              [true, true],
            ])
              all.push({ hostName: "Hana Sato", totalCents, freeCancelMinutes, answerBy: ANSWER_BY, payBy, cancelPassed, hostToo, kept, proposed });
  return all;
}

describe("the card terms, to the letter", () => {
  it("the area holds exactly the pinned sentences, and nothing else", () => {
    expect(CARD_TERMS_WORDS).toEqual(PINNED);
    expect(Object.keys(CARD_TERMS_WORDS).sort()).toEqual(Object.keys(PINNED).sort());
  });

  it("the versions and what they stand for are as they were", () => {
    expect(CARD_CONSENT_VERSION).toBe("2026-12-i");
    // The sentence that the card stays in the account, the one about more time, and the one about "End call now" are in the wording this version names.
    expect(CARD_STAYS_IN_ACCOUNT).toContain(CARD_CONSENT_VERSION);
    expect(CARD_KEPT_FOR_THE_CALL).toContain(CARD_CONSENT_VERSION);
    expect(WHOLE_BOOKING_SAID).toContain(CARD_CONSENT_VERSION);
    // One sentence, written in two places until the call's own page moves (plans/171, piece 2k): they must not drift apart.
    expect(CARD_TERMS_WORDS.endNow).toBe(END_NOW_RULE);
  });

  it("every point reads in English exactly as the code before the move wrote it, in every reading", () => {
    const inputs = everyInput();
    expect(inputs.length).toBe(4 * 4 * 4 * 2 * 2 * 3);
    for (const input of inputs) {
      const now = bookPoints(input);
      const before = bookPointsBefore(input);
      expect(now.length, JSON.stringify(input)).toBe(before.length);
      expect(now.map(read), JSON.stringify(input)).toEqual(before.map(read));
      // Handed the English words by name, it says the same as when handed nothing.
      expect(bookPoints(input, ENGLISH_BOOK)).toEqual(now);
    }
  });

  it("the paragraph under \"Card terms\" reads exactly as before, for a card typed now, a saved card, and the tick box's part", () => {
    for (const totalCents of [100, 5000, 12345, 250000])
      for (const kept of [false, true]) {
        expect(cardTermsMore(totalCents, kept)).toBe(cardTermsMoreBefore(totalCents, kept));
        expect(cardTermsWords(totalCents, kept)).toBe(cardTermsWordsBefore(totalCents, kept));
        for (const button of ["Request to book", "Book this call", "Choose new time"]) {
          expect(cardTermsMore(totalCents, kept, { button, card: "new" })).toBe(cardTermsMoreBefore(totalCents, kept, { button, card: "new" }));
          for (const label of ["Visa ending 4242", "Mastercard ending 0005"]) expect(cardTermsMore(totalCents, kept, { button, card: { label } })).toBe(cardTermsMoreBefore(totalCents, kept, { button, card: { label } }));
        }
      }
    // What the door sends an app from before the fold: the two parts with one space between them.
    expect(`${cardTermsWords(5000)} ${cardTermsMore(5000)}`).toBe(`${cardTermsWordsBefore(5000)} ${cardTermsMoreBefore(5000)}`);
  });

  it("the single sentences read as before", () => {
    for (const kept of [false, true]) expect(cancelPassedWords("Hana Sato", kept)).toBe(cancelPassedWordsBefore("Hana Sato", kept));
    expect(CARD_WORDS.savedLine).toBe("Your card is saved for your next calls.");
    expect(cardWords(ENGLISH_BOOK).savedLine).toBe("Your card is saved for your next calls.");
  });

  it("a name or a card's label is written as it is, whatever signs it holds", () => {
    const odd = "<b>{total}</b> {host, plural, one {x} other {y}}";
    const input: Input = { hostName: odd, totalCents: 5000, freeCancelMinutes: 60, answerBy: ANSWER_BY, payBy: { kind: "a_day" }, cancelPassed: true, hostToo: false };
    expect(bookPoints(input).map(read)).toEqual(bookPointsBefore(input).map(read));
    expect(cardTermsMore(5000, false, { button: odd, card: { label: odd } })).toBe(cardTermsMoreBefore(5000, false, { button: odd, card: { label: odd } }));
  });

  it("every sentence is sound English for a translating round", () => {
    for (const { name, english } of sentencesOf(CARD_TERMS_WORDS)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("holds only what a person agrees to about the card: no sentence of the area names a length or a price of its own", () => {
    // No blank is filled from another area's sentence, so the area reads whole in English beside a translated screen.
    const blanks = new Set(sentencesOf(CARD_TERMS_WORDS).flatMap(({ english }) => [...english.matchAll(/\{([a-z]+)\}/g)].map((found) => found[1])));
    expect([...blanks].sort()).toEqual(["app", "before", "button", "card", "host", "next", "total"]);
  });

  it("a round that leaves the area out leaves every sentence English, beside a translated box", () => {
    // The box's own words in a made-up German; the card terms as they come when no translation of them exists.
    const german: BookSaid = {
      book: translated(BOOKING_WORDS, { "points.mustAccept": [BOOKING_WORDS.points.mustAccept, "<b>Erst wenn {host} zusagt, ist das Gespräch gebucht.</b>"] }),
      terms: translated(CARD_TERMS_WORDS, {}),
      lengths: LENGTH_WORDS,
      language: "de",
    };
    const input: Input = { hostName: "Hana", totalCents: 5000, freeCancelMinutes: 60, answerBy: ANSWER_BY, payBy: { kind: "close" }, hostToo: false };
    const points = bookPoints(input, german).map(read);
    const english = bookPointsBefore(input).map(read);
    expect(points[0]).toEqual([{ bold: "Erst wenn Hana zusagt, ist das Gespräch gebucht." }]);
    // The points about the money: the last five, word for word English.
    expect(points.slice(-5)).toEqual(english.slice(-5));
    expect(cardTermsMore(5000, false, { button: "Anfragen", card: "new" }, german)).toBe(cardTermsMoreBefore(5000, false, { button: "Anfragen", card: "new" }));
  });

  it("a translated sentence may put its blanks, its stressed words and its moment in another order", () => {
    // (Far enough ahead that her answer always comes before the 48 hours: the reading without "or immediately".)
    const until = "2027-02-09T18:00:00.000Z";
    const german: BookSaid = {
      ...ENGLISH_BOOK,
      language: "de",
      terms: translated(CARD_TERMS_WORDS, {
        heldRequest: [CARD_TERMS_WORDS.heldRequest, "48 Stunden vor dem Gespräch werden {total} auf Ihrer Karte vorgemerkt, wenn {host} zusagt. <b>Jetzt wird nichts abgebucht.</b>"],
        fixUntil: [CARD_TERMS_WORDS.fixUntil, "Bis <until></until> können Sie die Karte in Ordnung bringen."],
        allowSavedRequest: [CARD_TERMS_WORDS.allowSavedRequest, "Bis zu {total} darf {app} nach dem Gespräch von Ihrer {card} abbuchen, wenn Sie „{button}“ drücken und zugesagt wird."],
        row: [CARD_TERMS_WORDS.row, "{before} / {next}"],
      }),
    };
    const input: Input = { hostName: "Hana", totalCents: 5000, freeCancelMinutes: 0, answerBy: ANSWER_BY, payBy: { kind: "day_before", until: new Date(until) }, hostToo: false };
    const points = bookPoints(input, german).map(read);
    expect(points[4]).toEqual(["48 Stunden vor dem Gespräch werden $50.00 auf Ihrer Karte vorgemerkt, wenn Hana zusagt. ", { bold: "Jetzt wird nichts abgebucht." }]);
    expect(points[8]).toEqual(["Bis ", { time: until }, " können Sie die Karte in Ordnung bringen."]);
    const more = cardTermsMore(5000, false, { button: "Anfragen", card: { label: "Visa ending 4242" } }, german);
    expect(more.startsWith(`Bis zu $50.00 darf ${APP_NAME} nach dem Gespräch von Ihrer Visa ending 4242 abbuchen, wenn Sie „Anfragen“ drücken und zugesagt wird. / If your request is accepted, up to $50.00 is held`)).toBe(true);
    expect(more.split(" / ").length).toBe(5);
  });
});
