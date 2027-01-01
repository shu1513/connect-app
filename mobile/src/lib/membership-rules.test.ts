import type { AppMemberBook, AppMembership, AppMembershipAgree } from "../../../src/lib/app-door/types";
import { approveOf } from "./call-rules";
import { agreedFor, isMemberBook, isMemberBooked, isMembership, isMembershipAsk, isMembershipList, isMembershipPay, isSure, keyAfter, keyToSend, membershipScreen, saidAfter } from "./membership-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a70";
const MONTH = "1b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71";
const sure = { title: "Cancel now?", words: ["It is offered until ", { time: "2026-12-01T10:00:00.000Z" }, "."], yes: "Cancel now, nothing is charged", no: "Not yet" };
/** "Cancel within 14 days", as the server sends it while it is open. */
const fourteen = {
  button: "Cancel within 14 days",
  words: ["\"Cancel within 14 days\" is for a new membership, until the end of 2026-12-09 (UTC). ", "It ", { bold: "ends your membership at once, for good" }, ": to come back you would need a new invitation from Maya."],
  month: MONTH,
  sure: { title: "Cancel within 14 days?", words: ["It ", { bold: "ends your membership at once, for good" }, "."], yes: "Cancel within 14 days", no: "Not yet" },
};

const page: AppMembership = {
  id: ID,
  title: "Membership: monthly talk time with Maya",
  status: "active",
  lines: [{ words: [{ bold: "2 hours left this month" }, ", until ", { time: "2026-12-31T10:00:00.000Z" }, "."] }],
  book: { label: "Book a call with my membership", handle: "maya" },
  renewal: { title: "My next payment", lines: [["$60.00 for 2 hours is held on your card when this month ends."]] },
  keep: null,
  cancel: { title: "Cancel membership", intro: "Your price is yours.", atEnd: { button: "Cancel at the end of the month", words: ["It stops the renewal."], sure: null }, now: { button: "Cancel now, nothing is charged", words: ["The hold is let go."], month: MONTH, sure }, fourteen: null },
  offer: null,
  more: null,
  pay: null,
  check: null,
  join: null,
  resume: null,
  receipts: { title: "Monthly receipts", none: null, months: [{ head: ["Month 1"], lines: [["2 hours of talk time: $60.00. Held on your card, not yet taken."]], payBacks: [{ state: "owed", words: ["$5.00 is being paid back to your card."] }] }] },
  notKnown: "We could not confirm what happened.",
  lookAgain: "Look again",
  refreshSeconds: null,
  notice: null,
};

const agree: AppMembershipAgree = {
  title: "Maya personally invited you to become a member",
  lines: [],
  terms: { headline: "$60.00 a month for 2 hours of talk time with Maya", prices: "70% off Maya's regular price and you do not need approval to book calls with Maya." },
  sentences: ["You pay $60.00 a month, starting today.", "You can cancel at any time."],
  box: "I agree to this, and to my card being kept for the monthly payment.",
  wording: "2026-11-26",
  requestId: ID,
  button: "Join",
  small: "The next page asks for your card.",
};
const join = { ...agree, invite: MONTH };
const resume = { ...agree, title: "Resume your membership with Maya", button: "Resume membership", offerVersion: 3, shown: { price: 750, minutes: 120 } };

describe("the server's answers about a membership", () => {
  it("are taken when they have what the screens read", () => {
    expect(isMembership(page)).toBe(true);
    expect(isMembership({ ...page, status: "invited", cancel: null, book: null, renewal: null, join })).toBe(true);
    expect(isMembership({ ...page, status: "paused", cancel: null, book: null, renewal: null, resume })).toBe(true);
    expect(isMembership({ ...page, status: "unpaid", book: null, renewal: null, pay: { title: "Pay for my membership", lines: [["$60.00 for 2 hours"]], small: "Only held at first.", button: "Pay now: $60.00", month: MONTH, givenUp: "a", failed: "b", notConfirmed: "c", checkAgain: "Check again" } })).toBe(true);
    expect(isMembership({ ...page, offer: { title: "Maya offers you less time", words: ["They offer you 1 hour."], small: "The smaller time stays.", offerId: MONTH, accept: null, decline: { button: "No thanks", sure } } })).toBe(true);
    // A host's offer of more time (plans/133): "Accept" with its question and the amount; an older server sends none.
    const more = { title: "Maya offers you more time", words: ["Maya offers you 4 hours a month instead of 2 hours."], offerId: MONTH, amount: 12000, accept: { button: "Accept 4 hours a month", sure }, decline: { button: "No thanks" } };
    const { more: _none, ...older } = page;
    expect(isMembership(older)).toBe(true);
    expect(isMembership({ ...page, more })).toBe(true);
    expect(isMembership({ ...page, more: { ...more, accept: { button: "Accept 4 hours a month" } } })).toBe(false);
    expect(isMembership({ ...page, more: { ...more, amount: "12000" } })).toBe(false);
    expect(isMembership({ ...page, keep: { button: "Keep my membership", words: ["Nothing is charged at that moment."], amount: 12000 } })).toBe(true);
    expect(isMembership({ ...page, keep: { button: "Keep my membership", words: ["Nothing is charged at that moment."] } })).toBe(true);
    expect(isMembershipList({ title: "My memberships", empty: null, memberships: [{ id: ID, title: "Membership: monthly talk time with Maya", standing: "Running" }] })).toBe(true);
    expect(isMembershipList({ title: "My memberships", empty: "You have no membership.", memberships: [] })).toBe(true);
  });

  it("are not taken when a part the screen reads is missing or of the wrong kind", () => {
    for (const bad of [
      null,
      {},
      { ...page, id: "nine" },
      { ...page, status: "sleeping" },
      { ...page, lines: [{ words: "2 hours left" }] },
      { ...page, receipts: { ...page.receipts, months: [{ head: ["Month 1"], lines: [["x"]], payBacks: [{ state: "refunded", words: ["x"] }] }] } },
      { ...page, book: { label: "Book", handle: "../account" } },
      { ...page, refreshSeconds: 0 },
      { ...page, lookAgain: "" },
    ]) {
      expect(isMembership(bad)).toBe(false);
    }
    expect(isMembershipList({ title: "My memberships", empty: null, memberships: [{ id: "x", title: "t", standing: "s" }] })).toBe(false);
  });

  it("never takes a step that cannot be taken back without the question to ask first", () => {
    const now = page.cancel!.now!;
    expect(isMembership({ ...page, cancel: { ...page.cancel, now: { ...now, sure: null } } })).toBe(false);
    expect(isMembership({ ...page, cancel: { ...page.cancel, now: { ...now, month: "" } } })).toBe(false);
    expect(isMembership({ ...page, cancel: { ...page.cancel, atEnd: null, now: null } })).toBe(false);
    expect(isMembership({ ...page, offer: { title: "t", words: ["w"], small: "s", offerId: MONTH, accept: { button: "Accept 1 hour a month" }, decline: null } })).toBe(false);
    expect(isSure({ ...sure, yes: "" })).toBe(false);
    // "Cancel within 14 days" ends a membership for good: never without its question, nor without the month it is for.
    expect(isMembership({ ...page, cancel: { ...page.cancel, fourteen: { ...fourteen, sure: null } } })).toBe(false);
    expect(isMembership({ ...page, cancel: { ...page.cancel, fourteen: { ...fourteen, month: "" } } })).toBe(false);
    expect(isMembership({ ...page, cancel: { ...page.cancel, fourteen: { ...fourteen, button: "" } } })).toBe(false);
    expect(isMembership({ ...page, cancel: { ...page.cancel, fourteen: { ...fourteen, words: "It ends your membership." } } })).toBe(false);
    expect(isMembershipAsk({ ask: fourteen.sure })).toBe(true);
    expect(isMembershipAsk({ ask: sure })).toBe(true);
    expect(isMembershipAsk({ ask: null })).toBe(false);
    expect(isMembershipAsk(page)).toBe(false);
  });

  it("takes \"Cancel within 14 days\" beside the other two ways, and as the only way left", () => {
    expect(isMembership({ ...page, cancel: { ...page.cancel, fourteen } })).toBe(true);
    // A member who cancelled at the end of the month, whose month's money was taken: only this way is left.
    expect(isMembership({ ...page, cancel: { ...page.cancel, atEnd: null, now: null, fourteen } })).toBe(true);
    // A card that offers none of the three ways is no card, and an answer that does not say whether the third is there is not taken.
    expect(isMembership({ ...page, cancel: { ...page.cancel, atEnd: null, now: null, fourteen: null } })).toBe(false);
    expect(isMembership({ ...page, cancel: { title: "Cancel membership", intro: null, atEnd: page.cancel!.atEnd, now: null } })).toBe(false);
  });

  it("takes what belongs to one state only with that state", () => {
    expect(isMembership({ ...page, join })).toBe(false);
    expect(isMembership({ ...page, resume })).toBe(false);
    expect(isMembership({ ...page, status: "ended", pay: { title: null, lines: [], small: "", button: "Pay", month: MONTH, givenUp: "a", failed: "b", notConfirmed: "c", checkAgain: "Check again" } })).toBe(false);
  });

  it("takes no agreement that could not be ticked: without its sentences, its box, its wording version or its key", () => {
    const invited = { ...page, status: "invited", cancel: null, book: null, renewal: null };
    expect(isMembership({ ...invited, join: { ...join, sentences: [] } })).toBe(false);
    expect(isMembership({ ...invited, join: { ...join, box: "" } })).toBe(false);
    expect(isMembership({ ...invited, join: { ...join, wording: "" } })).toBe(false);
    expect(isMembership({ ...invited, join: { ...join, requestId: "again" } })).toBe(false);
    expect(isMembership({ ...invited, join: { ...join, invite: undefined } })).toBe(false);
    expect(isMembership({ ...page, status: "paused", cancel: null, book: null, renewal: null, resume: { ...resume, shown: { price: "7.50", minutes: 120 } } })).toBe(false);
  });
});

describe("what the screen says about the step that was just tried", () => {
  const PENDING = "This month's payment is being taken at this moment, so the membership was not cancelled yet. The request is on record.";
  const REFUSED = { words: "The 14 days after joining are over.", untilRead: false };

  it("\"Cancel within 14 days\" answered with \"not cancelled yet\", then a reading that shows the membership ended: the sentence is gone", () => {
    const pending = saidAfter(null, PENDING, "cancel-14-days");
    expect(pending).toEqual({ words: PENDING, untilRead: true });
    // The server finished the request by itself; the next reading brings the ended membership, with nothing to say.
    expect(saidAfter(pending, null, null)).toBeNull();
  });

  it("the same for what it said when it was done", () => {
    const done = saidAfter(null, "Your membership is cancelled and has ended.", "cancel-14-days");
    expect(done?.untilRead).toBe(true);
    expect(saidAfter(done, null, null)).toBeNull();
  });

  it("a refusal's sentence stays through the reading that follows it at once", () => {
    expect(saidAfter(REFUSED, null, null)).toBe(REFUSED);
  });

  it("what every other step said stays until the next step, as before", () => {
    for (const step of ["cancel", "cancel-now", "keep", "accept-offer", "decline-offer", "pay-check"]) {
      const said = saidAfter(null, "Your membership is cancelled: it will not renew.", step);
      expect(said).toEqual({ words: "Your membership is cancelled: it will not renew.", untilRead: false });
      expect(saidAfter(said, null, null)).toBe(said);
    }
  });

  it("an answer that says something replaces what was said, whatever it was", () => {
    expect(saidAfter(REFUSED, "Your own cancelling is taken back.", "keep")).toEqual({ words: "Your own cancelling is taken back.", untilRead: false });
    expect(saidAfter(null, null, null)).toBeNull();
  });
});

describe("what a tick of the agreement's box was given for", () => {
  it("is the same for the same words, and nothing without an agreement", () => {
    expect(agreedFor(null)).toBeNull();
    expect(agreedFor(agree)).toBe(agreedFor({ ...agree, requestId: MONTH, title: "another heading" }));
  });

  it("changes when the wording's version, a sentence, the box or the terms change: the tick is then gone", () => {
    const was = agreedFor(agree);
    expect(agreedFor({ ...agree, wording: "2027-01-01" })).not.toBe(was);
    expect(agreedFor({ ...agree, sentences: [...agree.sentences, "A new sentence."] })).not.toBe(was);
    expect(agreedFor({ ...agree, box: "I agree to something else." })).not.toBe(was);
    expect(agreedFor({ ...agree, terms: { ...agree.terms, headline: "$80.00 a month for 2 hours of calls" } })).not.toBe(was);
  });
});

describe("the key that makes a press of \"Join\" or \"Resume\" count once", () => {
  const OTHER = "2b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a72";

  it("stays the same while the same agreement is on the screen, whatever key a later reading brings", () => {
    const first = keyAfter(null, { join, resume: null });
    expect(first).toEqual({ step: "join", for: agreedFor(join), id: ID });
    const again = keyAfter(first, { join: { ...join, requestId: OTHER }, resume: null });
    expect(again).toBe(first);
    expect(keyToSend(again, "join", { ...join, requestId: OTHER })).toBe(ID);
  });

  it("is a new one when the agreement's words change", () => {
    const first = keyAfter(null, { join, resume: null });
    const changed = { ...join, wording: "2027-01-01", requestId: OTHER };
    expect(keyAfter(first, { join: changed, resume: null })?.id).toBe(OTHER);
    // A press in the moment before the new reading is settled never goes out with the old words' key.
    expect(keyToSend(first, "join", changed)).toBe(OTHER);
  });

  it("is forgotten when an answer brings no agreement: \"Resume\" after \"Join\" and \"Cancel now\" is a press of its own, also with the same words", () => {
    const joined = keyAfter(null, { join, resume: null });
    const running = keyAfter(joined, { join: null, resume: null });
    expect(running).toBeNull();
    const paused = keyAfter(running, { join: null, resume: { ...resume, requestId: OTHER } });
    expect(paused).toEqual({ step: "resume", for: agreedFor(resume), id: OTHER });
    // And resuming a second time, at the same terms, after the membership ran in between.
    expect(keyAfter(keyAfter(paused, { join: null, resume: null }), { join: null, resume })?.id).toBe(ID);
  });

  it("is never sent with the other step: a key taken for joining does not go with \"Resume\"", () => {
    const joined = keyAfter(null, { join, resume: null });
    expect(agreedFor(resume)).toBe(agreedFor(join));
    expect(keyToSend(joined, "resume", { ...resume, requestId: OTHER })).toBe(OTHER);
    expect(keyAfter(joined, { join: null, resume: { ...resume, requestId: OTHER } })).toEqual({ step: "resume", for: agreedFor(resume), id: OTHER });
    expect(keyToSend(null, "resume", resume)).toBe(ID);
  });
});

describe("what Stripe's sheet is handed for a month", () => {
  const step = { membershipId: ID, month: MONTH, clientSecret: "pi_3MadeUpForATest_secret_MadeUpForATest", publishableKey: "pk_test_MadeUpForATest", merchant: APP_NAME };

  it("is a payment the server made and a key that may be shown", () => {
    expect(isMembershipPay(step)).toBe(true);
  });

  it("is never a secret for saving a card, a secret key, or a step without its month", () => {
    expect(isMembershipPay({ ...step, clientSecret: "seti_3MadeUpForATest_secret_MadeUpForATest" })).toBe(false);
    expect(isMembershipPay({ ...step, publishableKey: "sk_test_MadeUpForATest" })).toBe(false);
    expect(isMembershipPay({ ...step, month: "" })).toBe(false);
    expect(isMembershipPay({ ...step, merchant: " " })).toBe(false);
    expect(isMembershipPay(null)).toBe(false);
  });

  it("may come with the offer to approve with the saved card, read by the rule a call's hold has (plans/66-approve-the-membership-month.md)", () => {
    const approve = { paymentMethodId: "pm_1MadeUp", words: "Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.", button: "Approve with my bank", otherCard: "Use a different card", notApproved: "Your bank did not approve the hold.", givenUp: "You closed your bank's approval." };
    expect(isMembershipPay({ ...step, approve })).toBe(true);
    expect(approveOf({ ...step, approve })).toEqual(approve);
    // Without one, and with one that is not whole, the card sheet is shown, as before.
    expect(approveOf(step)).toBeNull();
    expect(approveOf({ ...step, approve: { ...approve, paymentMethodId: "4000002760003184" } })).toBeNull();
  });

  it("comes back to the membership's own screen, and to nowhere else", () => {
    expect(membershipScreen("connect", ID)).toBe(`connect://memberships/${ID}`);
    expect(membershipScreen("connect", "../bookings/1")).toBeNull();
    expect(membershipScreen("https://evil.example/", ID)).toBeNull();
  });
});

describe("what a member reads before booking from their membership", () => {
  const summary: AppMemberBook = {
    kind: "ok",
    heading: { main: "Maya", below: "Instagram @mayamakes" },
    title: "Book a call with Maya",
    startsAt: "2026-12-02T10:00:00.000Z",
    minutes: 30,
    membersOnly: "a time for members only",
    hostTime: "For Maya: Wednesday, 2 December, 11:00",
    paid: { label: "Paid from my membership", words: "Uses 30 minutes of your membership ($15.00 of the $60.00 you have left)" },
    pointsTitle: "What happens when you press \"Book\"",
    seller: null,
    points: [[{ bold: "The call is booked at once." }, " Maya does not need to accept it."]],
    button: "Book",
    wordsVersion: "2026-11-27",
    requestKey: ID,
    seen: { price: 750, freeCancel: 60, month: ID },
  };

  it("is taken with its words, their version and its key", () => {
    expect(isMemberBook(summary)).toBe(true);
    expect(isMemberBook({ kind: "gone", title: "That time is no longer open", button: "Choose another time" })).toBe(true);
    expect(isMemberBook({ kind: "confirm_id", title: "Confirm who you are first", words: "w", small: "s", button: "b" })).toBe(true);
    // The box of the ID check (plans/200), and the green line's words with the summary after it.
    const box = { stand: "see", rule: "Maya only takes calls from people who have confirmed their ID.", what: "w", button: "Verify who I am", agree: null, verifying: "v", how: "h", long: "l" };
    expect(isMemberBook({ kind: "confirm_id", title: "t", words: "w", small: "s", button: "b", id: box })).toBe(true);
    expect(isMemberBook({ kind: "confirm_id", title: "t", words: "w", small: "s", button: "b", id: { ...box, stand: "start" } })).toBe(false);
    expect(isMemberBook({ ...summary, confirmed: "Your identity is confirmed." })).toBe(true);
    expect(isMemberBook({ ...summary, confirmed: 1 })).toBe(false);
  });

  it("is not taken without the version of the words, without the words, or without what it showed", () => {
    expect(isMemberBook({ ...summary, wordsVersion: "" })).toBe(false);
    expect(isMemberBook({ ...summary, wordsVersion: undefined })).toBe(false);
    expect(isMemberBook({ ...summary, points: [] })).toBe(false);
    expect(isMemberBook({ ...summary, requestKey: "again" })).toBe(false);
    expect(isMemberBook({ ...summary, seen: { price: 7.5, freeCancel: 60 } })).toBe(false);
    expect(isMemberBook({ ...summary, kind: "maybe" })).toBe(false);
  });

  it("knows what became of a booking only from one of the three outcomes", () => {
    expect(isMemberBooked({ id: ID, outcome: "booked", notice: "Your call is booked." })).toBe(true);
    expect(isMemberBooked({ id: ID, outcome: "paying", notice: null })).toBe(true);
    expect(isMemberBooked({ id: ID, outcome: "done", notice: null })).toBe(false);
    expect(isMemberBooked({ id: "x", outcome: "booked", notice: null })).toBe(false);
  });
});
