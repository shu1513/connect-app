import type { AppHostAsk, AppHostMember, AppHostMembership, AppHostOfferChange } from "../../../src/lib/app-door/types";
import { addressFor, readAnswer, UNREACHABLE } from "./api-rules";
import { MEMBERSHIP_TOTAL_WORDS, monthTotalWords } from "../../../src/lib/home/membership-total";
import { afterStep, changePath, formKey, isHostAsk, isHostMembership, isHostOfferChange, staysAfter, timeBeside, timeChosen, timeSaid, totalCurrencyOf, totalSaidOf, typedFrom } from "./host-membership-rules";

const ID = "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70";
const MONTH = "1b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71";
const OFFER = "2b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72";
const endSure = { title: "Are you sure you want to end Ben Carter's membership?", words: ["Their upcoming member calls would be cancelled, and their unused time paid back to their card. This cannot be undone."], yes: "End membership", no: "Not yet" };
const pauseNowSure = { title: "Pause now?", words: [{ bold: "Ben Carter" }, ". Their monthly payment did not go through. You cannot undo this."], yes: "Pause now", no: "Not yet" };

const row: AppHostMember = {
  id: ID,
  name: "Ben Carter",
  paused: null,
  terms: ["Member since ", { time: "2026-10-01T10:00:00.000Z" }, ". 2 hours a month at $30.00 per hour."],
  lines: [["1 hour 30 minutes left this month. The month ends on ", { time: "2026-12-31T10:00:00.000Z" }, ", and renews then."], ['You chose "Pause after this month".']],
  pause: { month: MONTH, effect: "after_month", offer: OFFER, button: "Pause after this month", sure: null },
  undo: { button: "Undo", small: null, stopped: "2026-12-01T10:00:00.000Z" },
  offer: { offerId: OFFER, keep: "Take the offer back and keep them at their time", pause: "Take it back and pause them after this month" },
  more: null,
  offerMore: null,
  offerLess: null,
  end: { button: "End membership", sure: endSure },
};

const change = {
  on: { label: "Offer a membership", value: true },
  price: { label: "Member price per hour, in US dollars", value: "30.00" },
  time: { label: "Time included each month", value: 120, choices: [{ minutes: 30, words: "30 minutes" }, { minutes: 60, words: "1 hour" }, { minutes: 120, words: "2 hours" }] },
  regularPricePer15Cents: 1000,
  button: "See what this changes",
  small: "Nothing is saved yet.",
};

const page: AppHostMembership = {
  title: "Membership",
  closed: null,
  idNeeded: null,
  lines: [{ words: [{ bold: "Your membership is on." }, " Members pay $60.00 a month for 2 hours."] }],
  change,
  memberHours: { button: "Add hours just for members", line: "You have 2 hours a week just for members." },
  members: { title: "My members", none: null, rows: [row], small: "What the two buttons do." },
  notKnown: "We could not confirm what happened.",
  lookAgain: "Look again",
  notice: null,
};

/** The same host where the apps offer nothing: a short sentence, no form, and only "Pause" and "End membership" on a row. */
const restricted: AppHostMembership = { ...page, lines: [{ words: ["Your membership is on."] }], change: null, memberHours: null, members: { ...page.members!, rows: [{ ...row, undo: null, offer: null }] } };

const ok: AppHostOfferChange = {
  kind: "ok",
  title: "Change your membership?",
  takenAs: "The price you typed is taken as $30.00 per hour.",
  points: [[{ bold: "Members pay $60.00 a month for 2 hours" }, " ($30.00 per hour)."]],
  save: { on: true, priceCents: 750, minutes: 120, mark: "a-made-up-mark", button: "Save this change" },
  back: "Do not change anything",
  notKnown: "We could not confirm what happened.",
  lookAgain: "Look again",
};

describe("the server's answers about a host's membership", () => {
  it("are taken when they have what the screens read", () => {
    expect(isHostMembership(page)).toBe(true);
    // For a host who has not passed the identity check: a line, and the button's words or none (plans/82, part 2).
    expect(isHostMembership({ ...page, idNeeded: { line: "Confirm who you are to use this.", button: "Verify who I am" } })).toBe(true);
    expect(isHostMembership({ ...page, idNeeded: { line: "", button: null } })).toBe(false);
    expect(isHostMembership({ ...page, idNeeded: undefined })).toBe(false);
    expect(isHostMembership(restricted)).toBe(true);
    // "Switch off" under the form: only while her membership is on (null), and none from a server from before it.
    expect(isHostMembership({ ...page, change: { ...change, switchOff: "Switch off" } })).toBe(true);
    expect(isHostMembership({ ...page, change: { ...change, switchOff: null } })).toBe(true);
    // Since plans/193: the short label with the money's sign and "per hour" (plans/194, part 4), and "Switch off membership" with its question and what its "yes" hands back.
    const offAsk = { button: "Switch off membership", sure: { title: "Switch your membership off?", words: [{ bold: "Nobody can be invited, join or resume" }, " while your membership is off."], yes: "Switch off", no: "Not now" }, save: { on: false, priceCents: 750, minutes: 120, mark: "0123456789abcdef01234567" } };
    expect(isHostMembership({ ...page, change: { ...change, button: "Save", price: { ...change.price, short: "Member price", sign: "$", per: "per hour" }, switchOff: "Switch off", switchOffAsk: offAsk } })).toBe(true);
    expect(isHostMembership({ ...page, change: { ...change, switchOffAsk: null } })).toBe(true);
    for (const bad of [{ ...offAsk, button: "" }, { ...offAsk, sure: { ...offAsk.sure, yes: "" } }, { ...offAsk, save: { ...offAsk.save, on: true } }, { ...offAsk, save: { ...offAsk.save, mark: "" } }, { ...offAsk, save: { ...offAsk.save, priceCents: 7.5 } }, { ...offAsk, save: undefined }, "Switch off"]) {
      expect(isHostMembership({ ...page, change: { ...change, switchOffAsk: bad } })).toBe(false);
    }
    expect(isHostMembership({ ...page, change: { ...change, price: { ...change.price, sign: 5 } } })).toBe(false);
    expect(isHostMembership({ ...page, closed: "Memberships are not open yet.", lines: [], change: null, members: null })).toBe(true);
    expect(isHostMembership({ ...page, members: { title: "My members", none: "No members yet.", rows: [], small: null }, notice: "The membership has ended." })).toBe(true);
    // A paused member, and a host whose own account is paused: no button at all.
    expect(isHostMembership({ ...page, change: null, members: { ...page.members!, small: null, rows: [{ ...row, paused: "Paused", terms: null, pause: null, undo: null, offer: null, end: null }] } })).toBe(true);
    expect(isHostMembership({ ...page, members: { ...page.members!, rows: [{ ...row, pause: { month: MONTH, effect: "now", offer: null, button: "Pause now", sure: pauseNowSure } }] } })).toBe(true);
    // The way to hours for members only, and her regular price for the month's line (plans/123): with or without their second part, and from a server that sends neither yet.
    expect(isHostMembership({ ...page, memberHours: { button: "Add hours just for members", line: null }, change: { ...change, regularPricePer15Cents: null } })).toBe(true);
    expect(isHostMembership({ ...page, memberHours: undefined, change: { ...change, regularPricePer15Cents: undefined } })).toBe(true);
    // The same way before she has offered a membership (plans/193), under its own name.
    expect(isHostMembership({ ...page, memberHours: null, memberHoursBefore: { button: "Add members-only hours", line: null } })).toBe(true);
    expect(isHostMembership({ ...page, memberHoursBefore: null })).toBe(true);
  });

  it("are not taken when a part the screen reads is missing or of the wrong kind", () => {
    const withRow = (bad: unknown) => ({ ...page, members: { ...page.members!, rows: [bad] } });
    for (const bad of [
      null,
      [],
      {},
      { ...page, title: "" },
      { ...page, lines: [{ words: "Your membership is on." }] },
      { ...page, lookAgain: "" },
      { ...page, notice: 3 },
      { ...page, change: { ...change, time: { ...change.time, choices: [] } } },
      { ...page, change: { ...change, on: { label: "Offer a membership", value: "yes" } } },
      { ...page, change: { ...change, price: { label: "Member price", value: 7.5 } } },
      { ...page, change: { ...change, switchOff: 1 } },
      { ...page, change: { ...change, switchOff: "" } },
      { ...page, change: { ...change, regularPricePer15Cents: "10.00" } },
      { ...page, memberHours: { button: "", line: null } },
      { ...page, memberHoursBefore: { button: "", line: null } },
      { ...page, memberHoursBefore: "Add members-only hours" },
      { ...page, memberHours: { button: "Add hours just for members", line: 2 } },
      { ...page, members: { ...page.members!, rows: null } },
      withRow({ ...row, id: "nine" }),
      withRow({ ...row, name: "" }),
      withRow({ ...row, lines: ["2 hours left"] }),
      withRow({ ...row, offer: { ...row.offer!, offerId: "" } }),
      withRow({ ...row, undo: { button: "" , small: null } }),
    ]) {
      expect(isHostMembership(bad)).toBe(false);
    }
  });

  it("never take a step that cannot be undone without its question, nor a pause that is held to nothing", () => {
    const withRow = (bad: unknown) => ({ ...page, members: { ...page.members!, rows: [bad] } });
    expect(isHostMembership(withRow({ ...row, end: { button: "End membership", sure: null } }))).toBe(false);
    // The offer of more time (plans/133): an older server sends neither part; a list of times, or the sentence that says why there is none.
    const offerMore = { button: "Offer more time", label: "Time a month", choices: [{ value: 240, words: "4 hours, $120.00 a month" }], send: "Offer", what: "They pay the new amount from their next month, if they accept.", none: null };
    const { more: _more, offerMore: _offerMore, ...older } = row;
    expect(isHostMembership(withRow(older as AppHostMember))).toBe(true);
    expect(isHostMembership(withRow({ ...row, more: { offerId: OFFER, cancel: "Cancel offer" }, offerMore }))).toBe(true);
    expect(isHostMembership(withRow({ ...row, offerMore: { ...offerMore, choices: [], none: "Your open hours have no room for more time. Add hours first." } }))).toBe(true);
    expect(isHostMembership(withRow({ ...row, offerMore: { ...offerMore, choices: [] } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, offerMore: { ...offerMore, choices: [{ value: "240", words: "4 hours" }] } as unknown as AppHostMember["offerMore"] }))).toBe(false);
    // "Offer less time": an older server sends no such part; one that sends it sends a time to choose and the sentence about the pause.
    const offerLess = { button: "Offer less time", label: "Time a month", choices: [{ value: 120, words: "2 hours, $60.00 a month" }], send: "Yes, offer", what: "If they say no, or do not answer before their month ends, they are paused when it ends." };
    const { offerLess: _offerLess, ...olderStill } = row;
    expect(isHostMembership(withRow(olderStill as AppHostMember))).toBe(true);
    expect(isHostMembership(withRow({ ...row, offerLess }))).toBe(true);
    expect(isHostMembership(withRow({ ...row, offerLess: { ...offerLess, choices: [] } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, offerLess: { ...offerLess, what: "" } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, more: { cancel: "Cancel offer" } as unknown as AppHostMember["more"] }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, end: { button: "End membership" } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, pause: { month: MONTH, effect: "now", button: "Pause now", sure: null } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, pause: { ...row.pause!, month: "" } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, pause: { ...row.pause!, effect: "later" } }))).toBe(false);
    expect(isHostMembership(withRow({ ...row, pause: { button: "Pause after this month", sure: null } }))).toBe(false);
  });

  it("a question is taken with what it is about, and nothing else passes for one", () => {
    const pauseAsk: AppHostAsk = { ask: pauseNowSure, pause: { month: MONTH, effect: "now", offer: null } };
    expect(isHostAsk(pauseAsk)).toBe(true);
    expect(isHostAsk({ ask: endSure, pause: null })).toBe(true);
    expect(isHostAsk({ ask: endSure })).toBe(false);
    expect(isHostAsk({ ask: null, pause: null })).toBe(false);
    expect(isHostAsk({ ask: pauseNowSure, pause: { month: "", effect: "now" } })).toBe(false);
    expect(isHostAsk({ ask: pauseNowSure, pause: { month: MONTH, effect: "soon" } })).toBe(false);
    expect(isHostAsk(page)).toBe(false);
  });
});

describe("the server's answers about a change", () => {
  it("are taken in each of their three kinds", () => {
    expect(isHostOfferChange(ok)).toBe(true);
    expect(isHostOfferChange({ ...ok, takenAs: null })).toBe(true);
    // `atOnce` (plans/193): the server says the change touches nobody, and the app saves it without showing its points. Only a real true or false.
    expect(isHostOfferChange({ ...ok, atOnce: true })).toBe(true);
    expect(isHostOfferChange({ ...ok, atOnce: false })).toBe(true);
    expect(isHostOfferChange({ ...ok, atOnce: "yes" })).toBe(false);
    expect(isHostOfferChange({ kind: "cannot_save", title: "This cannot be saved", problem: "The member price cannot be more than your regular price.", small: "Nothing was changed.", notKnown: "n", lookAgain: "Look again" })).toBe(true);
    expect(isHostOfferChange({ kind: "nothing", title: "Change your membership?", words: "There is nothing to save.", notKnown: "n", lookAgain: "Look again" })).toBe(true);
  });

  it("are not taken without everything \"Save this change\" hands back, in its own kinds", () => {
    for (const bad of [
      null,
      {},
      { ...ok, kind: "saved" },
      { ...ok, points: [] },
      { ...ok, back: "" },
      { ...ok, save: { ...ok.save, mark: "" } },
      { ...ok, save: { ...ok.save, on: 1 } },
      { ...ok, save: { ...ok.save, priceCents: 7.5 } },
      { ...ok, save: { ...ok.save, priceCents: "750" } },
      { ...ok, save: { ...ok.save, minutes: -30 } },
      { ...ok, save: null },
      { kind: "cannot_save", title: "This cannot be saved", problem: "", small: "Nothing was changed.", notKnown: "n", lookAgain: "Look again" },
      { kind: "nothing", title: "Change your membership?", notKnown: "n", lookAgain: "Look again" },
    ]) {
      expect(isHostOfferChange(bad)).toBe(false);
    }
  });
});

describe("what became of a step, as far as the phone can tell", () => {
  it("done: the server answered with her membership as it stands afterwards", () => {
    const after = { ...restricted, notice: "The membership has ended." };
    expect(afterStep(readAnswer(200, after))).toEqual({ kind: "done", page: after });
  });

  it("a question: nothing was done", () => {
    const question: AppHostAsk = { ask: endSure, pause: null };
    expect(afterStep(readAnswer(200, question))).toEqual({ kind: "ask", ask: question });
  });

  it("refused: the server's own code and sentence, also when the outcome was \"not found\" or \"switched off\"", () => {
    expect(afterStep(readAnswer(400, { error: { code: "not_valid", message: "This membership is already paused." } }))).toEqual({ kind: "refused", code: "not_valid", message: "This membership is already paused." });
    expect(afterStep(readAnswer(404, { error: { code: "not_found", message: "Not found." } }))).toEqual({ kind: "refused", code: "not_found", message: "Not found." });
    expect(afterStep(readAnswer(403, { error: { code: "switched_off", message: "This is not available in the app right now." } })).kind).toBe("refused");
  });

  it("not known: no answer, the server's \"cannot tell\", or an answer that cannot be read. Never done, never refused", () => {
    const notKnown = { kind: "not_known" };
    // The connection was lost on the way back.
    expect(afterStep({ ok: false, code: "unreachable", message: UNREACHABLE })).toEqual(notKnown);
    // The server's own "it cannot be told just now": a bare 503.
    expect(afterStep(readAnswer(503, null))).toEqual(notKnown);
    // An answer with a 200 that is not her membership: half of one, a list, another screen's, nothing.
    expect(afterStep(readAnswer(200, { ...page, members: { ...page.members!, rows: [{ ...row, id: "nine" }] } }))).toEqual(notKnown);
    expect(afterStep(readAnswer(200, { title: "Membership" }))).toEqual(notKnown);
    expect(afterStep(readAnswer(200, {}))).toEqual(notKnown);
    expect(afterStep(readAnswer(200, [page]))).toEqual(notKnown);
    expect(afterStep(readAnswer(200, null))).toEqual(notKnown);
    expect(afterStep(readAnswer(200, ok))).toEqual(notKnown);
    // A refusal this copy of the app does not know.
    expect(afterStep(readAnswer(409, { error: { code: "a_later_code", message: "Something new." } }))).toEqual(notKnown);
  });

  it("which refusals the screen stays for, in the server's sentence", () => {
    for (const code of ["not_valid", "paused", "switched_off", "not_found"] as const) expect(staysAfter(code)).toBe(true);
    for (const code of ["not_signed_in", "update_needed", "welcome_needed", "confirm_email", "not_the_app"] as const) expect(staysAfter(code)).toBe(false);
  });
});

describe("the form that asks what a change would do", () => {
  it("the line \"Members pay … a month.\" is said from the two sentences the server sent, in their language (plans/171, piece 4d)", () => {
    const typed = { typedPrice: "30.00", minutes: 60, timeWords: "1 Stunde", regularPricePer15Cents: 1000 };
    // A made-up German of both, the blanks in another order.
    const german = { words: { membersPay: "Im Monat zahlen Mitglieder {amount}.", membersPayRegular: "Dein regulärer Preis für {time} ist {regular}. Im Monat zahlen Mitglieder {amount}." }, language: "de" };
    const said = totalSaidOf({ ...change, total: german });
    expect(said).toEqual(german);
    expect(monthTotalWords(typed, said?.words, said?.language)).toBe("Dein regulärer Preis für 1 Stunde ist $40.00. Im Monat zahlen Mitglieder $30.00.");
    // The sentence still waits for its translation: English whole, the time too.
    const waiting = totalSaidOf({ ...change, total: { words: { membersPay: "Members pay {amount} a month and get {time} of talk time with me.", membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}." }, language: "de" } });
    expect(monthTotalWords(typed, waiting?.words, waiting?.language)).toBe("Members pay $30.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $40.00.");
    // An older server sends none, and something that is not two sentences and a known language is not used: English, as before.
    expect(totalSaidOf(change)).toBeNull();
    expect(totalSaidOf({ ...change, total: { words: { membersPay: "Members pay {amount} a month and get {time} of talk time with me." }, language: "de" } as never })).toBeNull();
    expect(totalSaidOf({ ...change, total: { ...german, language: "xx" } })).toBeNull();
    expect(monthTotalWords({ ...typed, timeWords: "1 hour" })).toBe("Members pay $30.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $40.00.");
  });

  it("starts from the server's values, and knows when they have changed", () => {
    expect(typedFrom(change)).toEqual({ on: true, price: "30.00", minutes: 120 });
    expect(formKey(change)).toBe(formKey({ ...change, button: "Other words" }));
    expect(formKey(change)).not.toBe(formKey({ ...change, price: { ...change.price, value: "7.00" } }));
    expect(formKey(change)).not.toBe(formKey({ ...change, on: { ...change.on, value: false } }));
    expect(formKey(change)).not.toBe(formKey({ ...change, time: { ...change.time, value: 60 } }));
  });

  it("moves along the server's list of times, and holds no step of its own", () => {
    const { choices } = change.time;
    expect(timeChosen(choices, 60)).toBe("1 hour");
    expect(timeChosen(choices, 90)).toBeNull();
    expect(timeBeside(choices, 60, 1)).toBe(120);
    expect(timeBeside(choices, 60, -1)).toBe(30);
    expect(timeBeside(choices, 120, 1)).toBe(120);
    expect(timeBeside(choices, 30, -1)).toBe(30);
    // A time the list does not have becomes the list's first.
    expect(timeBeside(choices, 90, 1)).toBe(30);
  });

  it("says a time in the asker's language where the server sent that beside the English, and in English where not", () => {
    const german = [{ minutes: 30, words: "30 minutes", said: "30 Minuten" }, { minutes: 60, words: "1 hour", said: "1 Stunde" }, { minutes: 120, words: "2 hours" }];
    expect(isHostMembership({ ...page, change: { ...change, time: { ...change.time, choices: german } } })).toBe(true);
    expect(timeChosen(german, 60)).toBe("1 Stunde");
    expect(timeSaid(german[0])).toBe("30 Minuten");
    // A server from before plans/171, part 4, and every answer in English, sends the English alone.
    expect(timeChosen(german, 120)).toBe("2 hours");
    expect(timeSaid(change.time.choices[0])).toBe("30 minutes");
    for (const said of [1, "", " ", null]) expect(isHostMembership({ ...page, change: { ...change, time: { ...change.time, choices: [{ minutes: 30, words: "30 minutes", said }] } } } as unknown as AppHostMembership)).toBe(false);
    // The month's line takes the asker's form into its own sentence once that is translated, and writes English into it while it waits.
    const input = { typedPrice: "80", minutes: 60, timeWords: timeChosen(german, 60) ?? "", regularPricePer15Cents: 2500 };
    expect(monthTotalWords(input, { membersPay: "Mitglieder zahlen {amount} im Monat.", membersPayRegular: "Mitglieder zahlen {amount} im Monat. Ihr regulärer Preis für {time} ist {regular}." }, "de")).toBe("Mitglieder zahlen $80.00 im Monat. Ihr regulärer Preis für 1 Stunde ist $100.00.");
    expect(monthTotalWords(input, MEMBERSHIP_TOTAL_WORDS, "de")).toBe("Members pay $80.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $100.00.");
  });

  it("sends what was typed exactly as it was typed, in an address the app may ask", () => {
    const server = "https://connect.example";
    expect(changePath({ on: "1", price: "7.50", minutes: "120" })).toBe("/api/app/host/membership/change?on=1&price=7.50&minutes=120");
    expect(changePath({ on: "0", price: "7.50", minutes: "120" })).toBe("/api/app/host/membership/change?on=0&price=7.50&minutes=120");
    // Whatever a phone's keyboard can put into the field travels as it is, for the server to judge: nothing is tidied here.
    for (const typed of ["7.505", "7,50", " 7.5 ", "$7.50", "7.50#x", "7&on=0", 'a"b\\c', "７.５０", ""]) {
      const path = changePath({ on: "1", price: typed, minutes: "120" });
      expect(path).not.toBeNull();
      const address = addressFor(server, path!);
      expect(address).not.toBeNull();
      const query = new URL(address!).searchParams;
      expect(query.get("price")).toBe(typed);
      expect(query.get("on")).toBe("1");
      expect(query.get("minutes")).toBe("120");
    }
  });

  it("asks nothing for what is no tick, no text or no number of minutes at all", () => {
    expect(changePath({ on: undefined, price: "7.50", minutes: "120" })).toBeNull();
    expect(changePath({ on: "yes", price: "7.50", minutes: "120" })).toBeNull();
    expect(changePath({ on: "1", price: undefined, minutes: "120" })).toBeNull();
    expect(changePath({ on: "1", price: "7".repeat(25), minutes: "120" })).toBeNull();
    expect(changePath({ on: "1", price: "7.50", minutes: undefined })).toBeNull();
    expect(changePath({ on: "1", price: "7.50", minutes: "120&on=0" })).toBeNull();
    expect(changePath({ on: "1", price: "7.50", minutes: "two hours" })).toBeNull();
    expect(changePath({ on: "1", price: "\ud800", minutes: "120" })).toBeNull();
  });
});

describe("the money of the line \"Members pay … a month.\" (plans/182-a-hosts-own-currency.md, part 7)", () => {
  const typed = { typedPrice: "30.00", minutes: 60, timeWords: "1 hour", regularPricePer15Cents: 1000 };
  const words = { membersPay: "Members pay {amount} a month and get {time} of talk time with me.", membersPayRegular: "Members pay {amount} a month and get {time} of talk time with me. Your regular price for {time} is {regular}." };

  it("is the money the server sent with the form: the amounts are written in it", () => {
    const sent = { ...change, total: { words, language: "en", currency: "aud" } };
    expect(totalCurrencyOf(sent)).toBe("aud");
    const said = totalSaidOf(sent);
    expect(monthTotalWords({ ...typed, currency: totalCurrencyOf(sent) }, said?.words, said?.language)).toBe("Members pay A$30.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is A$40.00.");
  });

  it("is US dollars, as before, where the server sent none or something that is no money", () => {
    expect(totalCurrencyOf(change)).toBeUndefined();
    expect(totalCurrencyOf({ ...change, total: { words, language: "en" } })).toBeUndefined();
    for (const currency of ["", "AUD", "dollars", 7, null, { aud: true }]) expect(totalCurrencyOf({ ...change, total: { words, language: "en", currency } as never })).toBeUndefined();
    expect(monthTotalWords({ ...typed, currency: totalCurrencyOf(change) })).toBe("Members pay $30.00 a month and get 1 hour of talk time with me. Your regular price for 1 hour is $40.00.");
  });
});
