import { describe, expect, it } from "vitest";
import { MORE_TIME_REFUSALS } from "@/lib/extend/refusal-words";
import { ENGLISH_MORE_TIME, MORE_TIME_TERMS, MORE_TIME_WORDS, smallSaid, type MoreTimeSaid } from "@/lib/extend/words";
import { Refusal } from "@/lib/home/refusal";
import { sentencesOf, translated } from "@/lib/home/translated";
import { moreTimeFor, namesMembership, NAMES_A_MEMBERSHIP, NOT_ASKED_IN_APP, refusalForApp } from "./more-time";
import { APP_NAME } from "../home/app-name";

/** Stands for the sentence the address hands in for a customer who cannot start a new card payment (src/lib/disputes/paying.ts, which needs a database to be read). */
const STOPPED_IN_APP = `You cannot start anything new that costs money on ${APP_NAME} right now.`;

const endsAt = "2026-01-01T10:00:00.000Z";
/** Where a call stands with `left` seconds to go and nothing about more time, unless a test says otherwise. */
const standing = (left: number, more: Partial<Parameters<typeof moreTimeFor>[0]["live"]> = {}) => ({ endsAt, serverNow: new Date(Date.parse(endsAt) - left * 1000).toISOString(), extension: null, lastExtension: null, addTime: null, ...more });
const E = ENGLISH_MORE_TIME;
const asCustomer = (live: ReturnType<typeof standing>, more: { membershipsOff?: boolean; stopped?: string | null; said?: MoreTimeSaid } = {}) => moreTimeFor({ role: "customer", other: "Maya", live, membershipsOff: more.membershipsOff ?? false, stopped: more.stopped ?? null, said: more.said ?? E });
const asHost = (live: ReturnType<typeof standing>, said: MoreTimeSaid = E) => moreTimeFor({ role: "host", other: "Sam", live, membershipsOff: false, stopped: null, said });

const paid = { fits: 60, pricePer15Cents: 2000 };
/** A call booked with a membership whose month covers 10 more minutes. */
const member = { fits: 60, pricePer15Cents: 2000, membershipCovers: 10 };

describe("more time, as the phone app is told it: the customer", () => {
  it("has nothing to show when nothing can be asked and nothing was", () => {
    expect(asCustomer(standing(300))).toBeNull();
  });
  it("is offered the choices that fit, each with its price, in the website's words", () => {
    const shown = asCustomer(standing(80, { addTime: paid }));
    expect(shown?.ask?.title).toBe("Add time:");
    expect(shown?.ask?.choices).toEqual([
      { minutes: 5, label: "+5 min $6.67", busy: "Checking your card…", shown: null },
      { minutes: 10, label: "+10 min $13.33", busy: "Checking your card…", shown: null },
      { minutes: 15, label: "+15 min $20.00", busy: "Checking your card…", shown: null },
    ]);
    expect(shown?.ask?.small).toBe(smallSaid(E, paid));
    expect(shown?.words).toBeNull();
    expect(shown?.answer).toBeNull();
  });
  it("is asked nothing about money on a free call", () => {
    const shown = asCustomer(standing(80, { addTime: { fits: 7, pricePer15Cents: 0 } }));
    expect(shown?.ask?.choices).toEqual([{ minutes: 5, label: "+5 min", busy: "Asking…", shown: null }]);
    expect(shown?.ask?.small).toBe("You can add up to 7 more minutes. The host is asked right away.");
  });
  it("is told when nothing fits, with no choice to press", () => {
    expect(asCustomer(standing(80, { addTime: { fits: 3, pricePer15Cents: 2000 } }))?.ask).toEqual({ title: "Add time:", choices: [], small: MORE_TIME_WORDS.noRoom, other: null });
  });
  it("on a member's call, is told for each choice how it is paid, and what goes back with the press", () => {
    const shown = asCustomer(standing(80, { addTime: member }));
    expect(shown?.ask?.choices).toEqual([
      { minutes: 5, label: "+5 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } },
      { minutes: 10, label: "+10 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } },
      { minutes: 15, label: "+15 min · $20.00 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 2000 } },
    ]);
    expect(shown?.ask?.small).toBe(smallSaid(E, member));
  });
  it("with memberships off for the apps, is offered a member's call only by card, and only where the server itself puts it on the card", () => {
    const shown = asCustomer(standing(80, { addTime: member }), { membershipsOff: true });
    expect(shown?.ask?.choices).toEqual([{ minutes: 15, label: "+15 min · $20.00 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 2000 } }]);
    expect(shown?.ask?.small).toBe(MORE_TIME_TERMS.byCard);
    expect(JSON.stringify(shown)).not.toMatch(/membership/i);
    // The month covers everything that fits: nothing is offered, and nothing is said.
    expect(asCustomer(standing(80, { addTime: { ...member, membershipCovers: 60 } }), { membershipsOff: true })).toBeNull();
    expect(asCustomer(standing(80, { addTime: { ...member, fits: 20, membershipCovers: 30 } }), { membershipsOff: true })).toBeNull();
    // A call that was not booked with a membership is as it always is.
    expect(asCustomer(standing(80, { addTime: paid }), { membershipsOff: true })?.ask?.choices).toHaveLength(3);
  });
  it("who cannot start a new card payment is offered none by card: the server's sentence stands there, with no button", () => {
    expect(asCustomer(standing(80, { addTime: paid }), { stopped: STOPPED_IN_APP })?.ask).toEqual({ title: "Add time:", choices: [], small: STOPPED_IN_APP, other: null });
    // Time from a membership's month is no new payment: it stays.
    const shown = asCustomer(standing(80, { addTime: member }), { stopped: STOPPED_IN_APP });
    expect(shown?.ask?.choices.map((choice) => choice.minutes)).toEqual([5, 10]);
    expect(shown?.ask?.choices.every((choice) => choice.shown?.paidFrom === "membership")).toBe(true);
    expect(shown?.ask?.small).toBe(STOPPED_IN_APP);
    // A free call asks for no money, so nothing is stopped.
    expect(asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 0 } }), { stopped: STOPPED_IN_APP })?.ask?.choices).toHaveLength(3);
  });
  it("reads where a request stands, and is offered nothing more while it waits", () => {
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: false }, addTime: paid }))).toEqual({ words: "Checking your card…", ask: null, answer: null });
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true }, addTime: paid }))).toEqual({ words: "Asked for 10 more minutes. Waiting for Maya.", ask: null, answer: null });
  });
  it("reads what became of the last request, and can ask again", () => {
    const shown = asCustomer(standing(60, { lastExtension: { id: "r", minutes: 10, status: "declined" }, addTime: paid }));
    expect(shown?.words).toBe("Maya cannot add time now. The call ends as booked.");
    expect(shown?.ask?.choices).toHaveLength(3);
    expect(asCustomer(standing(10, { lastExtension: { id: "r", minutes: 10, status: "failed" } }))).toEqual({ words: "The time could not be added. The call ends as booked.", ask: null, answer: null });
    // An accepted one has moved the call's end: the clock shows it, and nothing is said here.
    expect(asCustomer(standing(60, { lastExtension: { id: "r", minutes: 10, status: "accepted" } }))).toBeNull();
  });
});

describe("more time, as the phone app is told it: a number the customer types (\"Other\")", () => {
  it("at $1 per 15 minutes is not offered 5 minutes: 33 cents is less than a card can be charged", () => {
    const ask = asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 100 } }))?.ask;
    expect(ask?.choices.map((choice) => choice.label)).toEqual(["+10 min $0.67", "+15 min $1.00"]);
    expect(ask?.other?.range).toBe("Enter a whole number of minutes from 8 to 60.");
    expect(ask?.other?.choices[0]).toEqual({ minutes: 8, label: "+8 min $0.53", busy: "Checking your card…", shown: null });
  });
  const otherOf = (addTime: { fits: number; pricePer15Cents: number; membershipCovers?: number }, more: { membershipsOff?: boolean; stopped?: string | null } = {}) => asCustomer(standing(80, { addTime }), more)?.ask?.other ?? null;
  const minutesOf = (other: ReturnType<typeof otherOf>) => other?.choices.map((choice) => choice.minutes);
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

  it("is sent every whole number from the least to what fits, each written exactly as a quick choice is", () => {
    const shown = asCustomer(standing(80, { addTime: { ...paid, fits: 40 } }));
    const other = shown?.ask?.other;
    expect(other?.label).toBe("Other");
    expect(other?.fieldLabel).toBe("Minutes to add");
    expect(other?.ask).toBe("Ask");
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 40.");
    expect(minutesOf(other ?? null)).toEqual(run(5, 40));
    expect(other?.choices.find((choice) => choice.minutes === 7)).toEqual({ minutes: 7, label: "+7 min $9.33", busy: "Checking your card…", shown: null });
    // A quick choice's number says there what its button says.
    for (const quick of shown?.ask?.choices ?? []) expect(other?.choices.find((choice) => choice.minutes === quick.minutes)).toEqual(quick);
    // An hour, the most one request may ask for, when that much fits.
    expect(minutesOf(otherOf(paid))).toEqual(run(5, 60));
  });
  it("on a free call asks about no money", () => {
    const other = otherOf({ fits: 7, pricePer15Cents: 0 });
    expect(other?.choices).toEqual([5, 6, 7].map((minutes) => ({ minutes, label: `+${minutes} min`, busy: "Asking…", shown: null })));
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 7.");
  });
  it("names the one number when only one can be asked for", () => {
    const other = otherOf({ fits: 5, pricePer15Cents: 2000 });
    expect(minutesOf(other)).toEqual([5]);
    expect(other?.range).toBe("The only number of minutes you can enter is 5.");
  });
  it("is not there when there is no room at all", () => {
    expect(asCustomer(standing(80, { addTime: { fits: 3, pricePer15Cents: 2000 } }))?.ask?.other).toBeNull();
  });
  it("on a member's call: what the month covers is from the month, a longer number by card with its price", () => {
    const other = otherOf({ ...member, fits: 20 });
    expect(minutesOf(other)).toEqual(run(5, 20));
    expect(other?.choices.filter((choice) => choice.minutes <= 10).every((choice) => choice.shown?.paidFrom === "membership" && choice.busy === "Asking…")).toBe(true);
    expect(other?.choices.find((choice) => choice.minutes === 10)).toEqual({ minutes: 10, label: "+10 min · from your membership", busy: "Asking…", shown: { paidFrom: "membership" } });
    expect(other?.choices.find((choice) => choice.minutes === 11)).toEqual({ minutes: 11, label: "+11 min · $14.67 by card", busy: "Checking your card…", shown: { paidFrom: "card", priceCents: 1467 } });
    expect(other?.choices.filter((choice) => choice.minutes > 10).every((choice) => choice.shown?.paidFrom === "card" && choice.busy === "Checking your card…")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 20.");
  });
  it("with memberships off for the apps: only the numbers the server itself puts on the card, and a sentence that names that run and no membership", () => {
    const shown = asCustomer(standing(80, { addTime: { ...member, fits: 40 } }), { membershipsOff: true });
    const other = shown?.ask?.other ?? null;
    expect(minutesOf(other)).toEqual(run(11, 40));
    expect(other?.choices.every((choice) => choice.shown?.paidFrom === "card")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 11 to 40.");
    expect(JSON.stringify(shown)).not.toMatch(/membership/i);
    // The month covers every quick choice but not everything that fits: no quick choice, and the longer numbers can be typed.
    const longer = asCustomer(standing(80, { addTime: { ...member, membershipCovers: 30 } }), { membershipsOff: true });
    expect(longer?.ask?.choices).toEqual([]);
    expect(minutesOf(longer?.ask?.other ?? null)).toEqual(run(31, 60));
    expect(longer?.ask?.small).toBe(MORE_TIME_TERMS.byCard);
    expect(JSON.stringify(longer)).not.toMatch(/membership/i);
    // A call that was not booked with a membership is as it always is.
    expect(minutesOf(otherOf(paid, { membershipsOff: true }))).toEqual(run(5, 60));
  });
  it("for a customer who cannot start a new card payment: nothing by card", () => {
    expect(otherOf(paid, { stopped: STOPPED_IN_APP })).toBeNull();
    // Time from a membership's month is no new payment: those numbers stay, and only those.
    const other = otherOf(member, { stopped: STOPPED_IN_APP });
    expect(minutesOf(other)).toEqual(run(5, 10));
    expect(other?.choices.every((choice) => choice.shown?.paidFrom === "membership")).toBe(true);
    expect(other?.range).toBe("Enter a whole number of minutes from 5 to 10.");
    // A month that covers every quick choice but not everything that fits: the longer numbers are left out, and the
    // line under the choices says why, not that "a longer request is paid by card".
    const covered = asCustomer(standing(80, { addTime: { fits: 60, pricePer15Cents: 2000, membershipCovers: 30 } }), { stopped: STOPPED_IN_APP })?.ask;
    expect(covered?.choices.map((choice) => choice.minutes)).toEqual([5, 10, 15]);
    expect(minutesOf(covered?.other ?? null)).toEqual(run(5, 30));
    expect(covered?.small).toBe(STOPPED_IN_APP);
    // A month that covers everything that fits leaves nothing out: its own sentence stays.
    expect(asCustomer(standing(80, { addTime: { fits: 20, pricePer15Cents: 2000, membershipCovers: 30 } }), { stopped: STOPPED_IN_APP })?.ask?.small).not.toBe(STOPPED_IN_APP);
    // Both at once leave nothing: not from the month (off for the apps), not by card.
    expect(otherOf(member, { stopped: STOPPED_IN_APP, membershipsOff: true })).toBeNull();
    // A free call asks for no money, so nothing is stopped.
    expect(minutesOf(otherOf({ fits: 60, pricePer15Cents: 0 }, { stopped: STOPPED_IN_APP }))).toEqual(run(5, 60));
  });
  it("is not sent while a request waits, and not to the host", () => {
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true }, addTime: paid }))?.ask).toBeNull();
    expect(asHost(standing(60, { addTime: paid }))).toBeNull();
  });
});

describe("more time, as the phone app is told it: the host", () => {
  it("is not asked while the money is still being held", () => {
    expect(asHost(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: false } }))).toBeNull();
  });
  it("is asked once the money is ready, with both buttons", () => {
    expect(asHost(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true } }))).toEqual({ words: null, ask: null, answer: { id: "r", words: "Sam asks for 10 more minutes ($13.33 more).", accept: "Accept", decline: "Decline" } });
  });
  it("can only decline once it is too late to accept", () => {
    expect(asHost(standing(5, { extension: { id: "r", minutes: 10, priceCents: 0, ready: true } }))?.answer).toEqual({ id: "r", words: "Sam asks for 10 more minutes.", accept: null, decline: "Decline" });
  });
  it("is told nothing about the customer's choices or an earlier request", () => {
    expect(asHost(standing(60, { lastExtension: { id: "r", minutes: 10, status: "declined" }, addTime: paid }))).toBeNull();
  });
});

describe("a refusal of a press, as the phone app is told it", () => {
  const noCard = "Time cannot be added to this call by card, because your membership has no saved card any more. The call ends as booked.";
  const bank = "Your card could not be used for the extra time.";
  it("is the server's own sentence", () => {
    expect(refusalForApp(new Refusal(MORE_TIME_REFUSALS.noCard), false, "en")).toBe(noCard);
    expect(refusalForApp(new Refusal(bank), true, "en")).toBe(bank);
  });
  it("names no membership while memberships are off for the apps", () => {
    expect(refusalForApp(new Refusal(MORE_TIME_REFUSALS.noCard), true, "en")).toBe(NOT_ASKED_IN_APP);
    expect(refusalForApp(new Refusal("Your membership time no longer covers this. It would be paid by card: $6.67."), true, "en")).toBe(NOT_ASKED_IN_APP);
    expect(NOT_ASKED_IN_APP).not.toMatch(/membership/i);
    expect(NOT_ASKED_IN_APP).toBe("That could not be asked. No time was added. Look at the choices again.");
  });
  it("decides by which refusal it is, never by the words it is shown in (plans/171, piece 2m)", () => {
    // The three that name a membership, each with its own values, as the shared code throws them.
    const three = [new Refusal(MORE_TIME_REFUSALS.noCard), new Refusal(MORE_TIME_REFUSALS.wayToCard, { price: "$6.67" }), new Refusal(MORE_TIME_REFUSALS.wayToMembership)];
    for (const error of three) {
      expect(namesMembership(error), error.message).toBe(true);
      // A German reader: whatever the sentence reads as in German, the neutral one stands in its place.
      expect(refusalForApp(error, true, "de"), error.message).not.toMatch(/membership|Mitglied/i);
      expect(refusalForApp(error, false, "de"), error.message).toContain("membership");
    }
    // The list holds every sentence of the area whose English names a membership, and nothing else: a new one cannot be forgotten.
    expect([...NAMES_A_MEMBERSHIP].sort()).toEqual(sentencesOf(MORE_TIME_REFUSALS).map((one) => one.english).filter((english) => /membership/i.test(english)).sort());
    // Every other refusal of the area is the server's own sentence, also with memberships off.
    for (const { english } of sentencesOf(MORE_TIME_REFUSALS)) if (!NAMES_A_MEMBERSHIP.includes(english)) expect(namesMembership(new Refusal(english)), english).toBe(false);
  });
});

describe("more time, as the phone app is told it in another language (plans/171, piece 2m)", () => {
  // Made-up Japanese, with the words in another order: the name first, the price before the minutes.
  const said: MoreTimeSaid = {
    ...E,
    words: translated(MORE_TIME_WORDS, {
      title: [MORE_TIME_WORDS.title, "延長："],
      waiting: [MORE_TIME_WORDS.waiting, "{host}の返事を待っています（{minutes, plural, other {あと#分}}）。"],
      accept: [MORE_TIME_WORDS.accept, "はい"],
      decline: [MORE_TIME_WORDS.decline, "いいえ"],
    }),
    terms: translated(MORE_TIME_TERMS, {
      choice: [MORE_TIME_TERMS.choice, "{price} +{minutes, plural, other {#分}}"],
      asks: [MORE_TIME_TERMS.asks, "（{price}追加）{customer}が{minutes, plural, other {あと#分}}を希望"],
    }),
    language: "ja",
  };
  it("the customer reads the choices in it, with the same prices, and what goes back with a press is unchanged", () => {
    const shown = asCustomer(standing(80, { addTime: paid }), { said });
    expect(shown?.ask?.title).toBe("延長：");
    expect(shown?.ask?.choices.map((choice) => choice.label)).toEqual(["$6.67 +5分", "$13.33 +10分", "$20.00 +15分"]);
    expect(shown?.ask?.choices.map((choice) => choice.minutes)).toEqual([5, 10, 15]);
    expect(asCustomer(standing(80, { addTime: member }), { said })?.ask?.choices.map((choice) => choice.shown)).toEqual(asCustomer(standing(80, { addTime: member }))?.ask?.choices.map((choice) => choice.shown));
    expect(asCustomer(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true }, addTime: paid }), { said })?.words).toBe("Mayaの返事を待っています（あと10分）。");
  });
  it("the host reads the question in her own language, whatever the customer's is", () => {
    expect(asHost(standing(60, { extension: { id: "r", minutes: 10, priceCents: 1333, ready: true } }), said)?.answer).toEqual({ id: "r", words: "（$13.33追加）Samがあと10分を希望", accept: "はい", decline: "いいえ" });
  });
  it("with memberships off for the apps, which choices are offered is decided by how each is paid, not by its words", () => {
    const shown = asCustomer(standing(80, { addTime: member }), { membershipsOff: true, said });
    expect(shown?.ask?.choices.map((choice) => choice.minutes)).toEqual([15]);
    expect(shown?.ask?.choices.every((choice) => choice.shown?.paidFrom === "card")).toBe(true);
  });
});
