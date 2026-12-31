import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { NOW_CARD_TERMS_WORDS } from "@/lib/home/now-card-terms-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import type { Part } from "./book-words";
import { NOW, PAY_AFTER } from "./now-rules";
import { endedInBox, ENGLISH_NOW, NOW_WORDS, payAfterCardTermsMore, payAfterCardTickWords, payAfterPoints, payAfterPrice, PREPAID_IN_BOX, prepaidInBox, type NowSaid } from "./now-words";
import { CARD_STAYS_IN_ACCOUNT, KNOWN_CARD_SAID, PAY_AFTER_CARD_ONCE_VERSION, PAY_AFTER_CARD_VERSION, PAY_AFTER_CARD_VERSIONS } from "./rules";

/**
 * The card terms of a call asked for right now, to the letter (plans/171, piece 2j). The sentences a person
 * agrees to by pressing "Call now" moved out of the code that built them and into a words object
 * (src/lib/home/now-card-terms-words.ts, the area "now-card-terms"). The database records an agreement by a
 * version that names the English wording, so not one letter of it may have changed:
 *
 *  1. every sentence of the object is pinned here, written out;
 *  2. what the screens are handed (the points, the paragraph under "Card terms", the words beside the tick box,
 *     the one line under the price) is compared with THE CODE AS IT STOOD BEFORE THE MOVE, copied below
 *     unchanged, over every reading there is.
 *
 * Whoever changes a sentence on purpose changes `PAY_AFTER_CARD_VERSION` with it, and then this file.
 */
const PINNED = {
  payForMinutes: "You pay for the minutes you talk.",
  nothingNow: "Nothing is charged now. Your card is charged after the call.",
  nothingCharged: "<b>Nothing is charged now,</b> and nothing when {host} accepts. Your card is saved and checked.",
  noPrepaid: "A prepaid card cannot be used for a call now.",
  youPay: "You pay {per15} per 15 minutes ({perMinute} a minute) for the time <b>you and {host} were both in the call</b>. Time only one of you was in is not charged.",
  bankAsked:
    "Your bank is asked during the call: for the first {first, plural, one {# minute} other {# minutes}} shortly before they are over (for the first {known, plural, one {# minute} other {# minutes}} with a known card: section 4a.5 of the Payment Terms), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.",
  bankSaysNo: "<b>If your bank says no,</b> the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.",
  allowNew: 'By pressing "{button}" you allow {app} to save this card for your future calls and to charge it {perMinute} a minute ({per15} per 15 minutes) for the time you and the host are both in the call.',
  allowSaved: 'By pressing "{button}" you allow {app} to charge your {card} {perMinute} a minute ({per15} per 15 minutes) for the time you and the host are both in the call.',
  notHeld: "Nothing is held on it when you ask or when the host accepts.",
  noFixedLength: "The call has no fixed length.",
  bankHolds:
    "During the call your bank is asked, without asking you again, to hold the price of each part of the call (the first {first, plural, one {# minute} other {# minutes}}, or the first {known, plural, one {# minute} other {# minutes}} with a known card (section 4a.5 of the Payment Terms), then each further hour).",
  chargedAfter: "After the call your card is charged for the time you were both in it, also for a part your bank was not asked about during the call.",
  ifNotPaid: "If a payment does not go through, you owe that amount, and you cannot ask for or book a new call until it is paid.",
  removeCard: 'You can remove the card at any time under "My cards" in your account.',
  fourteenDays: "Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for this call to take place right away, also within those 14 days, and know that the right ends once the call has taken place.",
  tickSave: "I allow {app} to save this card for my future calls.",
  tickRemove: 'I can remove it at any time under "My cards" in my account.',
  tickOnce: "I agree that {app} keeps my card for this call, and removes it once the call is over and my bank has been asked for all of it (my account already has all the cards it can keep).",
  tickNotHeld: "Nothing is held on it when I ask or when the host accepts.",
  tickCosts: "The call has no fixed length and costs {per15} per 15 minutes ({perMinute} a minute) for the time we were both in it.",
  tickBank:
    "I allow {app} to ask my bank during the call to hold the price of each part of the call (the first {first, plural, one {# minute} other {# minutes}}, or the first {known, plural, one {# minute} other {# minutes}} with a known card (section 4a.5 of the Payment Terms), then each further hour), and to charge my card after the call for the time we were both in it, also for a part my bank was not asked about during the call.",
  tickIfNotPaid: "If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid.",
  tickFourteenDays: "Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place right away, also within those 14 days, and I understand that the right ends once the call has taken place.",
  row: "{before} {next}",
};

// ---------------------------------------------------------------------------------------------------------------
// The code as it stood before plans/171, piece 2j (src/lib/booking/now-words.ts at commit 61a7bca4), unchanged
// but for the names ending in "Before". It is the text the new sentences are held against.
// ---------------------------------------------------------------------------------------------------------------
type Where = "website" | "app";

const NOTHING_NOW_BEFORE = "Nothing is charged now. Your card is charged after the call.";
const PREPAID_IN_BOX_BEFORE = "A prepaid card cannot be used for a call now. Use a credit or debit card.";

/** Since plans/194, part 5 (the founder, 30 December 2026): by the minute for the customer, per hour for the host. */
function payAfterPriceBefore(perHour: string, perMinute: string, role: "host" | "customer" = "customer"): string {
  return role === "host" ? `${perHour} per hour. The customer pays for the minutes you talk.` : `${perMinute} a minute. You pay for the minutes you talk.`;
}
const CALL_NOW_BEFORE = "Call now";
const CAMERA_ON_BEFORE = ", with your camera and microphone on";

function payAfterPointsBefore(input: { hostName: string; per15: string; perMinute: string; hostToo: boolean; where: Where }): Part[][] {
  const { hostName } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is charged."],
    ["When they accept, the call starts ", { bold: "at once" }, `${CAMERA_ON_BEFORE}. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    // (No free minute after her yes any more, plans/151: the call has started then, as on a phone. What he pays for is said below: the time both are in it.)
    ["You can cancel the request for free until it is accepted. After that you can end the call at any time."],
    [
      { bold: "There is no length to choose." },
      ` The call goes on until one of you ends it or leaves it, for up to ${PAY_AFTER.longestMinutes / 60} hours. If ${hostName} or you have a booked call coming up, this call ends ${PAY_AFTER.gapMinutes} minutes before it, and the call screen says so from the start.`,
    ],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  points.push(
    [{ bold: "Nothing is charged now," }, ` and nothing when ${hostName} accepts. Your card is saved and checked. A prepaid card cannot be used for a call now.`],
    [`You pay ${input.per15} per 15 minutes (${input.perMinute} a minute) for the time `, { bold: `you and ${hostName} were both in the call` }, ". Time only one of you was in is not charged."],
    [
      `Your bank is asked during the call: for the first ${PAY_AFTER.firstMinutes} minutes shortly before they are over (for the first ${PAY_AFTER.knownFirstMinutes} minutes with a known card: section 4a.5 of the Payment Terms), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.`,
    ],
    [{ bold: "If your bank says no," }, ` the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.`],
  );
  return points;
}

const FIRST_PART_BEFORE = `the first ${PAY_AFTER.firstMinutes} minutes, or the first ${PAY_AFTER.knownFirstMinutes} minutes with a known card (section 4a.5 of the Payment Terms)`;

function payAfterCardTermsMoreBefore(per15: string, perMinute: string, card: "new" | { label: string }): string {
  const price = `${perMinute} a minute (${per15} per 15 minutes) for the time you and the host are both in the call`;
  const allow =
    card === "new"
      ? `By pressing "${CALL_NOW_BEFORE}" you allow ${APP_NAME} to save this card for your future calls and to charge it ${price}.`
      : `By pressing "${CALL_NOW_BEFORE}" you allow ${APP_NAME} to charge your ${card.label} ${price}.`;
  return `${allow} Nothing is held on it when you ask or when the host accepts. The call has no fixed length. During the call your bank is asked, without asking you again, to hold the price of each part of the call (${FIRST_PART_BEFORE}, then each further hour). After the call your card is charged for the time you were both in it, also for a part your bank was not asked about during the call. If a payment does not go through, you owe that amount, and you cannot ask for or book a new call until it is paid. You can remove the card at any time under "My cards" in your account. Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for this call to take place right away, also within those 14 days, and know that the right ends once the call has taken place.`;
}

function payAfterCardTickWordsBefore(per15: string, perMinute: string, full = false): string {
  const kept = full
    ? `I agree that ${APP_NAME} keeps my card for this call, and removes it once the call is over and my bank has been asked for all of it (my account already has all the cards it can keep).`
    : `I allow ${APP_NAME} to save this card for my future calls. I can remove it at any time under "My cards" in my account.`;
  return `${kept} Nothing is held on it when I ask or when the host accepts. The call has no fixed length and costs ${per15} per 15 minutes (${perMinute} a minute) for the time we were both in it. I allow ${APP_NAME} to ask my bank during the call to hold the price of each part of the call (${FIRST_PART_BEFORE}, then each further hour), and to charge my card after the call for the time we were both in it, also for a part my bank was not asked about during the call. If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid. Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place right away, also within those 14 days, and I understand that the right ends once the call has taken place.`;
}
// ---------------------------------------------------------------------------------------------------------------

/** A point as a reader gets it: its words in order, with which of them are stressed. (Two plain pieces side by side read as one.) */
function read(point: Part[]): Part[] {
  const out: Part[] = [];
  for (const part of point) {
    const last = out[out.length - 1];
    if (typeof part === "string" && typeof last === "string") out[out.length - 1] = last + part;
    else if (part !== "") out.push(part);
  }
  return out;
}

type Input = Parameters<typeof payAfterPoints>[0];
const PRICES: [string, string][] = [
  ["$1.00", "$0.07"],
  ["$20.00", "$1.33"],
  ["$40.00", "$2.67"],
  ["$2,500.00", "$166.67"],
];
/** Every reading of the points: each price, a host too or not, the website and the phone apps. */
function everyInput(): Input[] {
  const all: Input[] = [];
  for (const [per15, perMinute] of PRICES) for (const hostToo of [false, true]) for (const where of ["website", "app"] as const) all.push({ hostName: "Hana Sato", per15, perMinute, hostToo, where });
  return all;
}

describe("the card terms of a call asked for right now, to the letter", () => {
  it("the area holds exactly the pinned sentences, and nothing else", () => {
    expect(NOW_CARD_TERMS_WORDS).toEqual(PINNED);
    expect(Object.keys(NOW_CARD_TERMS_WORDS).sort()).toEqual(Object.keys(PINNED).sort());
    expect(AREAS["now-card-terms"]).toBe(NOW_CARD_TERMS_WORDS);
  });

  it("the versions and what they stand for are as they were", () => {
    expect(PAY_AFTER_CARD_VERSION).toBe("2026-12-pay-after-e");
    expect(PAY_AFTER_CARD_ONCE_VERSION).toBe("2026-12-pay-after-d-once");
    expect(PAY_AFTER_CARD_VERSIONS).toEqual(["2026-12-pay-after-e", "2026-12-pay-after-d-once"]);
    expect(KNOWN_CARD_SAID).toEqual(["2026-12-pay-after-d", "2026-12-pay-after-d-once", "2026-12-pay-after-e"]);
    expect(CARD_STAYS_IN_ACCOUNT).toEqual(["2026-12-h", "2026-12-i", "2026-12-pay-after-c", "2026-12-pay-after-d", "2026-12-pay-after-e"]);
    // The numbers the wording says: the first part of the call, and the first part with a known card.
    expect([PAY_AFTER.firstMinutes, PAY_AFTER.knownFirstMinutes]).toEqual([15, 75]);
  });

  it("the one line under the price, and the button the wording names, are as before", () => {
    expect(NOW_CARD_TERMS_WORDS.nothingNow).toBe(NOTHING_NOW_BEFORE);
    expect(NOW_WORDS.nothingNow).toBe(NOTHING_NOW_BEFORE);
    expect(CALL_NOW_WORDS.callNow).toBe(CALL_NOW_BEFORE);
  });

  it("the price line a customer reads, and the box's note about a prepaid card, are as before", () => {
    for (const [per15, perMinute] of PRICES) {
      expect(payAfterPrice(per15, perMinute)).toBe(payAfterPriceBefore(per15, perMinute));
      expect(payAfterPrice(per15, perMinute, "customer", ENGLISH_NOW)).toBe(payAfterPriceBefore(per15, perMinute, "customer"));
      expect(payAfterPrice(per15, perMinute, "host")).toBe(payAfterPriceBefore(per15, perMinute, "host"));
    }
    expect(PREPAID_IN_BOX).toBe(PREPAID_IN_BOX_BEFORE);
    expect(prepaidInBox(ENGLISH_NOW)).toBe(PREPAID_IN_BOX_BEFORE);
    expect(endedInBox("a prepaid card cannot be used for a call now: use a credit or debit card")).toBe(PREPAID_IN_BOX_BEFORE);
  });

  it("no sentence of the area stands a second time in the area a translating round reaches, whole or inside another", () => {
    const reached = sentencesOf(CALL_NOW_WORDS).map((one) => one.english);
    for (const { name, english } of sentencesOf(NOW_CARD_TERMS_WORDS)) {
      if (name === "row") continue;
      for (const other of reached) expect(other.includes(english), `${name} in "${other}"`).toBe(false);
    }
  });

  it("every point reads in English exactly as the code before the move wrote it, in every reading", () => {
    const inputs = everyInput();
    expect(inputs.length).toBe(4 * 2 * 2);
    for (const input of inputs) {
      const now = payAfterPoints(input);
      const before = payAfterPointsBefore(input);
      expect(now.length, JSON.stringify(input)).toBe(before.length);
      expect(now.map(read), JSON.stringify(input)).toEqual(before.map(read));
      // Handed the English words by name, it says the same as when handed nothing.
      expect(payAfterPoints(input, ENGLISH_NOW)).toEqual(now);
    }
    // The four points about the money are the last four, and they are the area's own sentences.
    const money = payAfterPoints(everyInput()[1]).slice(-4).map(read);
    expect(money[2]).toEqual([
      "Your bank is asked during the call: for the first 15 minutes shortly before they are over (for the first 75 minutes with a known card: section 4a.5 of the Payment Terms), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.",
    ]);
  });

  it('the paragraph under "Card terms" reads exactly as before, for a card typed now and for a saved card', () => {
    for (const [per15, perMinute] of PRICES) {
      expect(payAfterCardTermsMore(per15, perMinute, "new")).toBe(payAfterCardTermsMoreBefore(per15, perMinute, "new"));
      expect(payAfterCardTermsMore(per15, perMinute, "new", ENGLISH_NOW)).toBe(payAfterCardTermsMoreBefore(per15, perMinute, "new"));
      for (const label of ["Visa ending 4242", "Mastercard ending 0005"]) expect(payAfterCardTermsMore(per15, perMinute, { label })).toBe(payAfterCardTermsMoreBefore(per15, perMinute, { label }));
    }
  });

  it("the words beside the tick box read exactly as before, for a card that is saved and for one kept for this call only", () => {
    for (const [per15, perMinute] of PRICES)
      for (const full of [false, true]) {
        expect(payAfterCardTickWords(per15, perMinute, full)).toBe(payAfterCardTickWordsBefore(per15, perMinute, full));
        expect(payAfterCardTickWords(per15, perMinute, full, ENGLISH_NOW)).toBe(payAfterCardTickWordsBefore(per15, perMinute, full));
      }
    expect(payAfterCardTickWords("$20.00", "$1.33")).toBe(payAfterCardTickWordsBefore("$20.00", "$1.33"));
  });

  it("a name or a card's label is written as it is, whatever signs it holds", () => {
    const odd = "<b>{per15}</b> {host, plural, one {x} other {y}}";
    const input: Input = { hostName: odd, per15: "$20.00", perMinute: "$1.33", hostToo: true, where: "website" };
    expect(payAfterPoints(input).map(read)).toEqual(payAfterPointsBefore(input).map(read));
    expect(payAfterCardTermsMore("$20.00", "$1.33", { label: odd })).toBe(payAfterCardTermsMoreBefore("$20.00", "$1.33", { label: odd }));
  });

  it("every sentence is sound English for a translating round", () => {
    for (const { name, english } of sentencesOf(NOW_CARD_TERMS_WORDS)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("no blank is filled from another area's sentence: names, money, the button's own words, and numbers the sentence counts itself", () => {
    const plain = new Set(sentencesOf(NOW_CARD_TERMS_WORDS).flatMap(({ english }) => [...english.matchAll(/\{([a-zA-Z0-9]+)\}/g)].map((found) => found[1])));
    expect([...plain].sort()).toEqual(["app", "before", "button", "card", "host", "next", "per15", "perMinute"]);
    const counted = new Set(sentencesOf(NOW_CARD_TERMS_WORDS).flatMap(({ english }) => [...english.matchAll(/\{([a-z]+), plural,/g)].map((found) => found[1])));
    expect([...counted].sort()).toEqual(["first", "known"]);
  });

  it("a round that leaves the area out leaves every sentence English, beside a translated box", () => {
    // The box's own words in a made-up German; the card terms as they come when no translation of them exists.
    const german: NowSaid = {
      now: translated(CALL_NOW_WORDS, {
        callNow: [CALL_NOW_WORDS.callNow, "Jetzt anrufen"],
        "points.accept": [CALL_NOW_WORDS.points.accept, "Nimmt {host} nicht in <b>{minutes, plural, one {# Minute} other {# Minuten}}</b> an, endet die Anfrage von selbst."],
      }),
      terms: translated(NOW_CARD_TERMS_WORDS, {}),
      language: "de",
    };
    const input: Input = { hostName: "Hana", per15: "$20.00", perMinute: "$1.33", hostToo: false, where: "website" };
    const points = payAfterPoints(input, german).map(read);
    const english = payAfterPointsBefore(input).map(read);
    expect(points[0]).toEqual(["Nimmt Hana nicht in ", { bold: "2 Minuten" }, " an, endet die Anfrage von selbst."]);
    // The points about the money: the last four, word for word English.
    expect(points.slice(-4)).toEqual(english.slice(-4));
    // The price is the box's own; that he pays for the minutes is a sentence of the terms, and stays English.
    const priced: NowSaid = { ...german, now: translated(CALL_NOW_WORDS, { price: [CALL_NOW_WORDS.price, "{perMinute} pro Minute."], otherCard: [CALL_NOW_WORDS.otherCard, "Nehmen Sie eine Kredit- oder Debitkarte."] }) };
    expect(payAfterPrice("$80.00", "$1.33", "customer", priced)).toBe("$1.33 pro Minute. You pay for the minutes you talk.");
    expect(prepaidInBox(priced)).toBe("A prepaid card cannot be used for a call now. Nehmen Sie eine Kredit- oder Debitkarte.");
    // The paragraph is English too; it names the button as it stands on the reader's screen.
    expect(payAfterCardTermsMore("$20.00", "$1.33", "new", german)).toBe(payAfterCardTermsMoreBefore("$20.00", "$1.33", "new").replace('"Call now"', '"Jetzt anrufen"'));
    expect(payAfterCardTickWords("$20.00", "$1.33", true, german)).toBe(payAfterCardTickWordsBefore("$20.00", "$1.33", true));
    expect(german.terms.nothingNow).toBe(NOTHING_NOW_BEFORE);
  });

  it("a translated sentence may put its blanks and its stressed words in another order", () => {
    const german: NowSaid = {
      ...ENGLISH_NOW,
      language: "de",
      terms: translated(NOW_CARD_TERMS_WORDS, {
        youPay: [NOW_CARD_TERMS_WORDS.youPay, "<b>Für die Zeit, in der Sie und {host} beide im Gespräch waren,</b> zahlen Sie {perMinute} pro Minute ({per15} je 15 Minuten)."],
        allowSaved: [NOW_CARD_TERMS_WORDS.allowSaved, "Ihre {card} darf {app} mit {perMinute} pro Minute ({per15} je 15 Minuten) belasten, wenn Sie „{button}“ drücken."],
        bankHolds: [NOW_CARD_TERMS_WORDS.bankHolds, "Mit bekannter Karte {known, plural, one {# Minute} other {# Minuten}}, sonst {first, plural, one {# Minute} other {# Minuten}}: so lang ist der erste Teil."],
        row: [NOW_CARD_TERMS_WORDS.row, "{before} / {next}"],
      }),
    };
    const input: Input = { hostName: "Hana", per15: "$20.00", perMinute: "$1.33", hostToo: false, where: "app" };
    const points = payAfterPoints(input, german).map(read);
    expect(points[5]).toEqual([{ bold: "Für die Zeit, in der Sie und Hana beide im Gespräch waren," }, " zahlen Sie $1.33 pro Minute ($20.00 je 15 Minuten)."]);
    const more = payAfterCardTermsMore("$20.00", "$1.33", { label: "Visa ending 4242" }, german);
    expect(more.startsWith(`Ihre Visa ending 4242 darf ${APP_NAME} mit $1.33 pro Minute ($20.00 je 15 Minuten) belasten, wenn Sie „Call now“ drücken. / Nothing is held on it when you ask or when the host accepts. / The call has no fixed length. / Mit bekannter Karte 75 Minuten, sonst 15 Minuten: so lang ist der erste Teil. / After the call`)).toBe(true);
    expect(more.split(" / ").length).toBe(8);
  });
});
