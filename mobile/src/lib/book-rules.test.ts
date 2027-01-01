import { approveOf, bookCard, cardFold, chosenCard, chosenTime, foldedPoints, isBooking, isBookSummary, isCards, isCardStep, isDatedNoteDone, isId, isIdentity, isNoteSaved, isRequests, NEW_CARD, isStripeCheckPage, nowBox, nowLength, plainWords, requestGroupsOf, sameId, tickedFor, priceIsNews } from "./book-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const ID = "157202f9-5fd5-49e8-a4b7-e80af19ab4e8";
const summary = {
  kind: "ok",
  kept: null,
  heading: { main: "Maya", below: "Instagram @mayamakes" },
  title: "Ask Maya for a call",
  startsAt: "2026-11-21T17:00:00.000Z",
  minutes: 30,
  hostTime: "For Maya: Saturday, November 21 at 11:00 AM CST",
  price: "$40.00 for 30 minutes",
  what: "A private one-on-one video call.",
  pointsTitle: "Request a call with Maya",
  seller: null,
  points: [[{ bold: "This is a request, not a reservation." }, " Others may ask too."], ["You will have an answer by ", { time: "2026-11-21T14:18:00.913Z" }, "."]],
  inView: [0],
  note: { label: "What would you like to talk about?", max: 300 },
  cardTerms: `I allow ${APP_NAME} to save my card…`,
  cardTermsVersion: "2026-11-b",
  idLine: null,
  button: "Continue to card details",
  requestKey: ID,
  seen: { price: 2000, freeCancel: 60 },
};
const booking = {
  id: ID,
  role: "customer",
  host: null,
  report: null,
  block: null,
  title: "Call request to Maya",
  hostHandle: "maya",
  stage: "card",
  stageWords: "",
  reason: null,
  startsAt: "2026-11-21T17:00:00.000Z",
  minutes: 30,
  price: { label: "Price", words: "$40.00" },
  hearBy: null,
  card: { title: "My card", words: "Nothing is charged now.", button: "Save card and send request", publishableKey: "pk_test_x", deadline: ["Enter your card by ", { time: "2026-11-20T14:48:03.800Z" }, "."], givenUp: "a", notSaved: "b", notConfirmed: "c", checkAgain: "Check again", heading: { main: "Maya", below: "Instagram @mayamakes" } },
  countdown: null,
  waitingWords: null,
  takeBack: null,
  takeBackSure: null,
  finish: null,
  call: null,
  refreshSeconds: null,
  notice: null,
};
/** What a customer reads before asking for a call right now: no time, no note, no cancelling rule to hand back. */
const nowSummary = {
  kind: "now",
  heading: { main: "Maya", below: "Instagram @mayamakes" },
  title: "Call Maya now",
  minutes: 15,
  price: "$20.00 for 15 minutes",
  what: "A live, private one-on-one video call.",
  pointsTitle: "How a call now works",
  seller: null,
  points: [["Maya has ", { bold: "2 minutes" }, " to accept."]],
  cardTerms: `I agree that ${APP_NAME} keeps my card for this call…`,
  cardTermsVersion: "2026-11-b",
  idLine: null,
  button: "Save my card and ask now",
  requestKey: ID,
  seen: { price: 2000 },
};
const countdown = { now: "2026-11-21T14:16:00.000Z", by: "2026-11-21T14:18:00.000Z", title: "Asking Maya…", before: "They have ", after: " to answer. ", up: "Their time to answer is up.", words: "Keep the app open." };

describe("what a customer reads before asking", () => {
  it("takes each of the four answers", () => {
    // A time the host keeps for this person carries its id; and one the person is taken at themselves has nothing to send.
    expect(isBookSummary({ ...summary, kept: "0b9c5a52-5a0e-4c0e-9d5e-3f1d2c4b6a71" })).toBe(true);
    expect(isBookSummary({ ...summary, kept: "not an id" })).toBe(false);
    expect(isBookSummary({ ...summary, kept: undefined })).toBe(false);
    expect(isBookSummary({ kind: "taken", title: "Book the time Maya kept for you", words: "You already have a request or a call at that time.", button: "See my calls and requests" })).toBe(true);
    expect(isBookSummary({ kind: "taken", title: "Book the time Maya kept for you", words: "You already have a call then." })).toBe(false);
    expect(isBookSummary(summary)).toBe(true);
    // With the member's time left and the rest by card (plans/169): both parts, which go back with the request.
    expect(isBookSummary({ ...summary, part: { memberMinutes: 10, cardCents: 667 } })).toBe(true);
    expect(isBookSummary({ ...summary, part: null })).toBe(true);
    expect(isBookSummary({ ...summary, part: { memberMinutes: 10 } })).toBe(false);
    expect(isBookSummary({ kind: "gone", title: "That time is no longer open", button: "Choose another time" })).toBe(true);
    expect(isBookSummary({ kind: "own", title: "This is your own page", words: "You cannot book a call with yourself." })).toBe(true);
    expect(isBookSummary({ kind: "confirm_id", title: "One thing first", words: "…", small: "…", button: "Verify who I am" })).toBe(true);
  });
  it("takes the box of the ID check (plans/200), and \"Your identity is confirmed.\" with the summary after it", () => {
    const first = { kind: "confirm_id", title: "One thing first", words: "…", small: "…", button: "Verify who I am" };
    const agree = { line: "By continuing you agree to the <notice>Identity Check Notice</notice>.", name: "identity-check-notice", version: "2026-12-30", href: "/identity-notice?version=2026-12-30" };
    const box = { stand: "start", rule: "Maya only takes calls from people who have confirmed their ID.", what: "To confirm … follow <stripe>Stripe</stripe>'s identity confirmation steps.", button: "Verify who I am", agree, verifying: "Stripe is verifying…", how: "This may take 1 to 2 minutes.", long: "This is taking longer than usual. You can come back later." };
    expect(isBookSummary({ ...first, id: box })).toBe(true);
    expect(isBookSummary({ ...first, id: { ...box, rule: null, agreed: true } })).toBe(true);
    expect(isBookSummary({ ...first, id: { ...box, stand: "checking", agree: null } })).toBe(true);
    expect(isBookSummary({ ...first, id: { ...box, stand: "see", agree: null } })).toBe(true);
    // A button that would start a check without its notice; a notice where nothing can be started; a part missing.
    for (const broken of [{ ...box, agree: null }, { ...box, agree: { ...agree, version: "" } }, { ...box, agree: { ...agree, href: "/identity-notice?version=2026-11-01" } }, { ...box, agree: { ...agree, name: "terms" } }, { ...box, agree: { ...agree, line: "By continuing you agree." } }, { ...box, stand: "see" }, { ...box, stand: "wait" }, { ...box, agreed: false }, { ...box, what: "" }, { ...box, long: undefined }, { ...box, rule: 3 }, "box", null]) expect(isBookSummary({ ...first, id: broken })).toBe(false);
    expect(isBookSummary({ ...summary, confirmed: "Your identity is confirmed." })).toBe(true);
    expect(isBookSummary({ ...summary, confirmed: null })).toBe(true);
    expect(isBookSummary({ ...summary, confirmed: true })).toBe(false);
  });
  it("refuses an answer with a part missing or of the wrong kind", () => {
    expect(isBookSummary(null)).toBe(false);
    expect(isBookSummary({ ...summary, kind: "else" })).toBe(false);
    expect(isBookSummary({ ...summary, requestKey: "again" })).toBe(false);
    expect(isBookSummary({ ...summary, seen: { price: "2000", freeCancel: 60 } })).toBe(false);
    expect(isBookSummary({ ...summary, points: [[{ time: "soon" }]] })).toBe(false);
    expect(isBookSummary({ ...summary, points: [[{ link: "https://example.com" }]] })).toBe(false);
    expect(isBookSummary({ ...summary, cardTerms: undefined })).toBe(false);
    // The words beside the box never come without their version, nor a version without words.
    expect(isBookSummary({ ...summary, cardTermsVersion: null })).toBe(false);
    expect(isBookSummary({ ...summary, cardTerms: null })).toBe(false);
    expect(isBookSummary({ ...summary, cardTerms: null, cardTermsVersion: null })).toBe(true);
    expect(isBookSummary({ ...summary, startsAt: "soon" })).toBe(false);
  });
});

describe("the points in view and the points under \"Full details\" (plans/75, part 6)", () => {
  const four = [["one"], ["two"], ["three"], ["four"]];
  it("each point is drawn once, in view or folded, in the server's order", () => {
    expect(foldedPoints({ ...summary, points: four, inView: [0, 2] } as never)).toEqual({ view: [["one"], ["three"]], folded: [["two"], ["four"]] });
    // Nothing is folded when every point is in view: the screen then has no "Full details".
    expect(foldedPoints({ ...summary, points: four, inView: [0, 1, 2, 3] } as never)).toEqual({ view: four, folded: [] });
  });
  it("a call right now is not folded", () => {
    expect(foldedPoints(nowSummary as never)).toEqual({ view: nowSummary.points, folded: [] });
    expect(isBookSummary({ ...nowSummary, inView: undefined })).toBe(true);
  });
  it("a server from before the fold does not say which points are in view: the answer is taken, and every point is in view", () => {
    expect(isBookSummary({ ...summary, inView: undefined })).toBe(true);
    expect(foldedPoints({ ...summary, points: four, inView: undefined } as never)).toEqual({ view: four, folded: [] });
  });
  it("an answer that names a point twice, out of order, or one that is not there, is not taken", () => {
    expect(isBookSummary({ ...summary, inView: null })).toBe(false);
    expect(isBookSummary({ ...summary, inView: [0, 0] })).toBe(false);
    expect(isBookSummary({ ...summary, inView: [1, 0] })).toBe(false);
    expect(isBookSummary({ ...summary, inView: [2] })).toBe(false);
    expect(isBookSummary({ ...summary, inView: ["0"] })).toBe(false);
    expect(isBookSummary({ ...summary, inView: [0, 1] })).toBe(true);
  });
});

describe('the box about the card in two parts: beside the box, and under "Card terms" (plans/120)', () => {
  const beside = `I allow ${APP_NAME} to save my card for this booking.`;
  const more = "The card is removed once the call is over.";
  const fold = { beside, title: "Card terms", more };
  const whole = { ...summary, cardTerms: `${beside} ${more}`, cardTermsVersion: "2026-12-g" };

  it("is shown in two parts when the two together are the wording the tick is recorded for", () => {
    expect(isBookSummary({ ...whole, cardTermsFold: fold })).toBe(true);
    expect(cardFold({ ...whole, cardTermsFold: fold } as never)).toEqual(fold);
  });
  it("is shown whole when the server sends no parts (a server from before), or parts that are not the recorded wording", () => {
    expect(cardFold(whole as never)).toBeNull();
    expect(cardFold({ ...whole, cardTermsFold: null } as never)).toBeNull();
    expect(cardFold({ ...whole, cardTermsFold: { ...fold, more: "Something else." } } as never)).toBeNull();
    expect(cardFold({ ...whole, cardTermsFold: { ...fold, title: "" } } as never)).toBeNull();
    expect(cardFold({ ...whole, cardTermsFold: "Card terms" } as never)).toBeNull();
  });
  it("is not there for a free call, which has no box", () => {
    expect(cardFold({ ...whole, cardTerms: null, cardTermsVersion: null, cardTermsFold: fold } as never)).toBeNull();
    expect(cardFold(null)).toBeNull();
  });
});

describe("the card on the same screen as the request, with no box to tick (plans/121, plans/122)", () => {
  const visa = { id: "3f0e2f8e-7d0a-4c53-9e1c-2f0a8c1d9b11", label: "Visa ending 4242", terms: "…charge your Visa ending 4242 up to $50.00 after the call." };
  const part = { title: "My card", publishableKey: "pk_test_abc123", saved: [visa], full: null, change: "Change", useNew: "Use a new card", savedLine: "Your card is saved for your next calls.", termsTitle: "Card terms", termsNew: "…save this card…", notSaved: "Your card could not be saved." };
  const paid = { ...summary, cardTerms: "I allow…", cardTermsVersion: "2026-12-h" };

  it("is read when it came whole, with the person's cards", () => {
    expect(bookCard({ ...paid, card: part } as never)?.saved[0].label).toBe("Visa ending 4242");
    expect(bookCard({ ...paid, card: { ...part, saved: [] } } as never)?.saved).toEqual([]);
  });
  it("is not there for a free call, for a server from before, or when a part is missing or of the wrong kind", () => {
    expect(bookCard({ ...summary, cardTerms: null, cardTermsVersion: null, card: part } as never)).toBeNull();
    expect(bookCard(paid as never)).toBeNull();
    expect(bookCard({ ...paid, card: null } as never)).toBeNull();
    expect(bookCard({ ...paid, card: { ...part, publishableKey: "sk_test_abc123" } } as never)).toBeNull();
    expect(bookCard({ ...paid, card: { ...part, termsNew: "" } } as never)).toBeNull();
    expect(bookCard({ ...paid, card: { ...part, saved: [{ ...visa, id: "1" }] } } as never)).toBeNull();
    // A full list with no card to use would leave nothing to send a request with.
    expect(bookCard({ ...paid, card: { ...part, saved: [], full: "You have 5 saved cards." } } as never)).toBeNull();
  });
  it("the request goes with the card the person chose, else the first saved card, else a card typed now", () => {
    const other = { ...visa, id: "9b1d7c55-0c1e-4b7e-8a51-6d2f3e4a5b6c", label: "Mastercard ending 4444" };
    const two = { ...part, saved: [visa, other] } as never;
    expect(chosenCard(two, null)).toBe(visa.id);
    expect(chosenCard(two, other.id)).toBe(other.id);
    expect(chosenCard(two, NEW_CARD)).toBe(NEW_CARD);
    expect(chosenCard({ ...part, saved: [] } as never, null)).toBe(NEW_CARD);
    // A card that left the list meanwhile is not sent, and no new card is typed once the list is full.
    expect(chosenCard(part as never, other.id)).toBe(visa.id);
    expect(chosenCard({ ...part, full: "You have 5 saved cards." } as never, NEW_CARD)).toBe(visa.id);
  });
  it('"My cards" is taken whole, and not with a card that has a part missing', () => {
    const cards = { title: "My cards", intro: "…", none: "…", usedFirst: "used first", useFirst: "Use first", remove: "Remove", cards: [{ id: visa.id, label: visa.label, line: "expires 12/34", expired: false, first: true }] };
    expect(isCards(cards)).toBe(true);
    expect(isCards({ ...cards, cards: [], said: "Card removed." })).toBe(true);
    expect(isCards({ ...cards, cards: [{ ...cards.cards[0], first: undefined }] })).toBe(false);
    expect(isCards({ ...cards, remove: undefined })).toBe(false);
    // What a screen reader says for a card's buttons: left out by an older server, and taken only whole.
    expect(isCards({ ...cards, cards: [{ ...cards.cards[0], says: { useFirst: "Use first: Visa ending 4242", remove: "Remove: Visa ending 4242" } }] })).toBe(true);
    expect(isCards({ ...cards, cards: [{ ...cards.cards[0], says: { useFirst: "Use first: Visa ending 4242" } }] })).toBe(false);
    expect(isCards({ ...cards, cards: [{ ...cards.cards[0], says: "Remove" }] })).toBe(false);
  });
});

describe("what a customer reads before asking for a call right now", () => {
  it("is taken when whole, paid or free", () => {
    expect(isBookSummary(nowSummary)).toBe(true);
    // The host's heading comes with it, for a booked call and for a call now (plans/62-stand-in-hosts.md, decision 28).
    expect(isBookSummary({ ...nowSummary, heading: undefined })).toBe(false);
    expect(isBookSummary({ ...summary, heading: undefined })).toBe(false);
    expect(isBookSummary({ ...nowSummary, cardTerms: null, cardTermsVersion: null, button: "Ask now" })).toBe(true);
  });
  it("is not taken with a part missing, or with the box's words and their version apart", () => {
    expect(isBookSummary({ ...nowSummary, minutes: "15" })).toBe(false);
    expect(isBookSummary({ ...nowSummary, points: "none" })).toBe(false);
    expect(isBookSummary({ ...nowSummary, requestKey: "7" })).toBe(false);
    expect(isBookSummary({ ...nowSummary, seen: {} })).toBe(false);
    expect(isBookSummary({ ...nowSummary, cardTermsVersion: null })).toBe(false);
    // A summary for a time still needs its time, whatever else it has.
    expect(isBookSummary({ ...nowSummary, kind: "ok" })).toBe(false);
  });
  it("a tick is for its words, its price and its length", () => {
    const ticked = tickedFor(nowSummary as never);
    expect(ticked).not.toBeNull();
    expect(tickedFor({ ...nowSummary, seen: { price: 2500 } } as never)).not.toBe(ticked);
    expect(tickedFor({ ...nowSummary, minutes: 30 } as never)).not.toBe(ticked);
    expect(tickedFor({ ...nowSummary, cardTerms: null, cardTermsVersion: null } as never)).toBeNull();
  });
});

describe("the wait for a call asked for now, on a request's page", () => {
  it("is taken with its countdown whole, and not with a moment or a sentence missing", () => {
    const waiting = { ...booking, stage: "waiting", card: null, takeBack: "Cancel request", takeBackSure: { words: "Sure?", yes: "Cancel request", no: "Keep it" }, refreshSeconds: 2 };
    expect(isBooking({ ...waiting, countdown })).toBe(true);
    expect(isBooking({ ...waiting, countdown: { ...countdown, by: "soon" } })).toBe(false);
    expect(isBooking({ ...waiting, countdown: { ...countdown, up: undefined } })).toBe(false);
    expect(isBooking({ ...waiting, countdown: undefined })).toBe(false);
  });
});

describe("what a tick of the card box was given for", () => {
  it("is the same while nothing that was agreed to changes", () => {
    expect(tickedFor(summary as never)).not.toBeNull();
    expect(tickedFor({ ...summary, requestKey: "257202f9-5fd5-49e8-a4b7-e80af19ab4e8", points: [] } as never)).toBe(tickedFor(summary as never));
  });
  it("is another as soon as the price, the cancelling rule, the words, the time or the length does", () => {
    const was = tickedFor(summary as never);
    expect(tickedFor({ ...summary, seen: { price: 3000, freeCancel: 60 } } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, seen: { price: 2000, freeCancel: 1440 } } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, cardTerms: `I allow ${APP_NAME} to hold up to $60.00…` } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, cardTermsVersion: "2027-01-a" } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, price: "$60.00 for 30 minutes" } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, startsAt: "2026-11-22T17:00:00.000Z" } as never)).not.toBe(was);
    expect(tickedFor({ ...summary, minutes: 15 } as never)).not.toBe(was);
  });
  it("is nothing for a free call, and for anything that is not a summary to send", () => {
    expect(tickedFor({ ...summary, cardTerms: null, cardTermsVersion: null } as never)).toBeNull();
    expect(tickedFor({ kind: "gone", title: "That time is no longer open", button: "Choose another time" })).toBeNull();
    expect(tickedFor(null)).toBeNull();
  });
});

describe("a request's page", () => {
  it("takes a page at the card step and one that waits", () => {
    expect(isBooking(booking)).toBe(true);
    const sure = { words: "The host will no longer be able to accept it.", yes: "Cancel request", no: "Keep it" };
    expect(isBooking({ ...booking, stage: "waiting", card: null, hearBy: { label: "You will hear by", at: "2026-11-21T14:18:00.913Z" }, takeBack: "Cancel request", takeBackSure: sure, refreshSeconds: 20, waitingWords: "…" })).toBe(true);
    expect(isBooking({ ...booking, stage: "accepted", card: null, call: { id: ID } })).toBe(true);
    // A button to take it back without the question to ask first is not taken.
    expect(isBooking({ ...booking, stage: "waiting", card: null, takeBack: "Cancel request", takeBackSure: null })).toBe(false);
  });
  it("refuses an answer with a part missing or of the wrong kind", () => {
    expect(isBooking({ ...booking, id: "../start" })).toBe(false);
    expect(isBooking({ ...booking, card: { ...booking.card, deadline: "soon" } })).toBe(false);
    expect(isBooking({ ...booking, card: { title: "My card" } })).toBe(false);
    // The host's heading comes with the card step: her confirmed account, or nothing when her page shows none (plans/62-stand-in-hosts.md, decision 28).
    expect(isBooking({ ...booking, card: { ...booking.card, heading: null } })).toBe(true);
    expect(isBooking({ ...booking, card: { ...booking.card, heading: undefined } })).toBe(false);
    expect(isBooking({ ...booking, card: { ...booking.card, heading: { main: "" } } })).toBe(false);
    expect(isBooking({ ...booking, refreshSeconds: 0 })).toBe(false);
    expect(isBooking({ ...booking, call: { id: "x" } })).toBe(false);
    expect(isBooking({ ...booking, price: "$40.00" })).toBe(false);
    // The report link is words or nothing: a number is refused, and so is an answer without the part at all.
    expect(isBooking({ ...booking, report: 5 })).toBe(false);
    const { report: _left, ...withoutReport } = booking;
    void _left;
    expect(isBooking(withoutReport)).toBe(false);
    expect(isBooking({ ...booking, report: "Report Maya" })).toBe(true);
  });
});

describe("a request's page for its host, and her list", () => {
  const host = {
    customerName: "Ann",
    photoId: null,
    known: true,
    rating: null,
    ratingWords: "Rating: New",
    idConfirmed: true,
    words: { label: "Their note", text: "About my garden." },
    note: { title: "About Ann", hint: "Your private notes.", text: null, max: 5000, save: "Save", notSaved: "Nothing was saved." },
    answer: { kind: "booked", accept: "Accept", decline: "Decline", idNeeded: null, sure: ["Accept a 30-minute call on ", { time: "2026-11-21T17:00:00.000Z" }, ", for free?"], yes: "Accept", no: "Not now", elsewhere: null, propose: { label: "Propose another time", start: "Start (America/Chicago)", zone: "America/Chicago", send: "Propose this time", hint: "Their request for this time ends at once, and they are told." } },
  };
  const forHost = { ...booking, role: "host", stage: "waiting", card: null, host, block: { label: "Block Ann", sure: "Ann will not be able to ask you…", yes: "Block", no: "Not now" } };
  it("takes the host's page, with and without what she may know", () => {
    expect(isBooking(forHost)).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, known: false, ratingWords: null, idConfirmed: false, words: null, note: null, answer: null } })).toBe(true);
    // A request whose details are withheld (its two people may no longer act): the host's part names nobody, and the
    // page is one sentence with "Report" and "Block" under labels that name nobody.
    expect(isBooking({ ...forHost, title: "A request for a call", stageWords: "This request is no longer available.", host: { ...host, customerName: "", known: false, ratingWords: null, idConfirmed: false, words: null, note: null, answer: null }, report: "Report this person", block: { label: "Block this person", sure: "This person will not be able to ask you for calls any more, and any requests or future calls between you end.", yes: "Block", no: "Not now" } })).toBe(true);
  });
  it("never a host's part for the customer, nor a host's page without it", () => {
    expect(isBooking({ ...booking, host })).toBe(false);
    expect(isBooking({ ...forHost, host: null })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, kind: "else" } } })).toBe(false);
    // A host whose own account is paused is offered declining only: an answer without "Accept" is still an answer.
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, accept: null } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, accept: undefined } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, decline: null } } })).toBe(false);
    // The box "Decline" opens (the founder, 21 December 2026): its question, its two buttons, and the field for her
    // own words or none. An answer without it (an older server) is still an answer; a half one is not.
    const declineSure = { title: "Decline Ann's request?", yes: "Decline", no: "Cancel", note: { label: "Add a note (optional)", max: 300 } };
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: { ...declineSure, note: null } } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: null } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: { ...declineSure, title: "" } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: { ...declineSure, no: undefined } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: { ...declineSure, note: undefined } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, declineSure: { ...declineSure, note: { label: "Add a note (optional)", max: 0 } } } } })).toBe(false);
    // "Propose another time" (plans/69, decision 4) is not offered to a paused host, nor for a call right now: an answer
    // without it is still an answer. With it, every word of the form is there, and the time zone that goes back with it.
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, propose: null } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, propose: undefined } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, propose: { ...host.answer.propose, zone: "" } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...host.answer, propose: { label: "Propose another time" } } } })).toBe(false);
    // A host who has not passed the identity check gets a line and the way to the check in Accept's place (plans/82,
    // part 2): the line is never empty, and the button may be missing only as a plain "none".
    const needed = { ...host.answer, accept: null, propose: null };
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, idNeeded: { line: "Confirm who you are to accept this request.", button: "Verify who I am" } } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, idNeeded: { line: "You have used all 3 tries of the ID check. Please write to us.", button: null } } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, idNeeded: { line: "", button: "Verify who I am" } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, idNeeded: { line: "Confirm who you are to accept this request." } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, idNeeded: undefined } } })).toBe(false);
    // The one button in the place of Accept (plans/176): a server from before it sends none; one that starts an ID check comes with its notice.
    const agree = { line: "By continuing you agree to the <notice>Identity Check Notice</notice>.", name: "identity-check-notice", version: "2026-12-05", href: "/identity-notice?version=2026-12-05" };
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: null } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "both", button: "Confirm my ID and set up payouts", agree } } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "payouts", button: "Set up payouts", agree: null } } } })).toBe(true);
    // A host who agreed to the notice with the Host Agreement: the button still names the notice, and "agreed" is only ever `true`.
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "both", button: "Confirm my ID and set up payouts", agree, agreed: true } } } })).toBe(true);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "both", button: "Confirm my ID and set up payouts", agree, agreed: false } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "both", button: "Confirm my ID and set up payouts", agree: null } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, answer: { ...needed, setup: { does: "payouts", button: "", agree: null } } } })).toBe(false);
    expect(isBooking({ ...forHost, host: { ...host, note: { title: "About Ann" } } })).toBe(false);
    expect(isBooking({ ...forHost, block: { label: "Block Ann" } })).toBe(false);
    expect(isBooking({ ...forHost, role: "admin" })).toBe(false);
  });
  const one = { id: ID, kind: "booked", name: "Ann", minutes: 30, price: "free", respondBy: "2026-11-21T14:18:00.913Z", known: true, rating: { average: 4.5, count: 6 }, ratingWords: null, idConfirmed: true, words: "", note: null, photoId: null, callsBefore: 0, lastCallAt: null, answer: host.answer };
  const requests = { title: "Requests for calls (1)", intro: ["Several people may ask…"], empty: null, groups: [{ startsAt: "2026-11-21T17:00:00.000Z", many: null, proposeFirst: null, requests: [one] }], refreshSeconds: 15 };
  it("takes the same groups for \"Requests for me\" on the home screen, whole or not at all (plans/143, rule B)", () => {
    expect(requestGroupsOf(requests.groups)).toBe(requests.groups);
    expect(requestGroupsOf([])).toEqual([]);
    // A server from before the plan sends none; and one request that is not whole takes the groups away, never half of them.
    expect(requestGroupsOf(undefined)).toBeNull();
    expect(requestGroupsOf([{ ...requests.groups[0], requests: [one, { ...one, answer: undefined }] }])).toBeNull();
    expect(requestGroupsOf([{ ...requests.groups[0], startsAt: "soon" }])).toBeNull();
  });
  it("takes the list, and refuses one with a part missing or of the wrong kind", () => {
    expect(isRequests(requests)).toBe(true);
    expect(isRequests({ ...requests, groups: [], empty: "Nothing is waiting for your answer." })).toBe(true);
    expect(isRequests({ ...requests, refreshSeconds: 0 })).toBe(false);
    // How many calls the two have had before (plans/100): a count, with the day of the last call only when there was one.
    const before = (part: object) => ({ ...requests, groups: [{ ...requests.groups[0], requests: [{ ...one, ...part }] }] });
    expect(isRequests(before({ callsBefore: 3, lastCallAt: "2026-11-16T18:00:00.000Z" }))).toBe(true);
    expect(isRequests(before({ callsBefore: undefined }))).toBe(false);
    expect(isRequests(before({ callsBefore: 1.5 }))).toBe(false);
    expect(isRequests(before({ callsBefore: 0, lastCallAt: "2026-11-16T18:00:00.000Z" }))).toBe(false);
    expect(isRequests(before({ callsBefore: 2, lastCallAt: "lately" }))).toBe(false);
    // Where several people asked for one time, the line "propose before you accept" comes with it; the part itself is always there.
    expect(isRequests({ ...requests, groups: [{ startsAt: "2026-11-21T17:00:00.000Z", many: "2 people asked for this time. Choose one.", proposeFirst: "Accepting one ends the others.", requests: [one, one] }] })).toBe(true);
    expect(isRequests({ ...requests, groups: [{ startsAt: "2026-11-21T17:00:00.000Z", many: null, requests: [one] }] })).toBe(false);
    // A request whose time a call of hers has taken (plans/135): no Accept, and a line in its place. A server from before sends no such part.
    const taken = (value: unknown) => ({ ...requests, groups: [{ ...requests.groups[0], requests: [{ ...one, answer: { ...one.answer, accept: null, taken: value } }] }] });
    expect(isRequests(taken("You are no longer free at this time."))).toBe(true);
    expect(isRequests(taken(null))).toBe(true);
    expect(isRequests(taken(7))).toBe(false);
    expect(isRequests({ ...requests, groups: [{ startsAt: "soon", many: null, proposeFirst: null, requests: [one] }] })).toBe(false);
    expect(isRequests({ ...requests, groups: [{ startsAt: "2026-11-21T17:00:00.000Z", many: null, proposeFirst: null, requests: [{ ...one, id: "../start" }] }] })).toBe(false);
    expect(isRequests({ ...requests, groups: [{ startsAt: "2026-11-21T17:00:00.000Z", many: null, proposeFirst: null, requests: [{ ...one, kind: "else" }] }] })).toBe(false);
  });
  it("a saved note, and a sentence in parts written out", () => {
    expect(isNoteSaved({ text: "Likes mornings.", words: "Saved." })).toBe(true);
    expect(isNoteSaved({ text: null, words: "Saved." })).toBe(true);
    expect(isNoteSaved({ words: "Saved." })).toBe(false);
    // The answer to writing or removing a note with a date: the server's sentence, and never none.
    expect(isDatedNoteDone({ said: "The note was removed." })).toBe(true);
    expect(isDatedNoteDone({ said: "" })).toBe(false);
    expect(isDatedNoteDone({})).toBe(false);
    expect(plainWords(host.answer.sure as never, () => "Saturday at 11:00 AM")).toBe("Accept a 30-minute call on Saturday at 11:00 AM, for free?");
  });
});

describe("what the card sheet is given", () => {
  const step = { clientSecret: "seti_MadeUp123_secret_MadeUp456", publishableKey: "pk_test_51Abc", merchant: APP_NAME };
  it("takes a secret for saving a card and a key that may be shown", () => {
    expect(isCardStep(step)).toBe(true);
    expect(isCardStep({ ...step, publishableKey: "pk_live_51Abc" })).toBe(true);
  });
  it("never a secret for a payment, a secret key, or anything else", () => {
    expect(isCardStep({ ...step, clientSecret: "pi_1Uds_secret_VfD3" })).toBe(false);
    expect(isCardStep({ ...step, publishableKey: "sk_test_51Abc" })).toBe(false);
    expect(isCardStep({ ...step, publishableKey: "rk_live_51Abc" })).toBe(false);
    expect(isCardStep({ ...step, merchant: " " })).toBe(false);
    expect(isCardStep({ clientSecret: step.clientSecret })).toBe(false);
  });
});

describe("where an identity check stands", () => {
  it("takes the answer, and refuses one with a part missing", () => {
    const notice = { name: "identity-check-notice", version: "2026-11-20", title: "Identity Check Notice", href: "/identity-notice?version=2026-11-20", open: "open it on its own page", blocks: [{ t: "paragraph", c: [{ t: "text", v: "…" }] }], agree: "By pressing the button you agree." };
    const identity = { passed: false, pending: true, title: "Verify who I am", words: ["…"], button: "I agree, start a new check at Stripe", tries: "2 of 3 tries left", notice, own: "I am doing this check myself, with my own ID.", small: "…" };
    // The button is the agreement to the notice: one without the other is no answer.
    expect(isIdentity({ ...identity, notice: null })).toBe(false);
    expect(isIdentity({ ...identity, notice: { ...notice, blocks: [] } })).toBe(false);
    expect(isIdentity({ ...identity, button: null, tries: null, notice: null })).toBe(true);
    expect(isIdentity({ ...identity, button: null, tries: null, notice: "…" })).toBe(false);
    // The lines of the wait while Stripe is looking (plans/200): all three, or nothing.
    expect(isIdentity({ ...identity, waiting: null })).toBe(true);
    expect(isIdentity({ ...identity, button: null, tries: null, notice: null, pending: true, waiting: { verifying: "Stripe is verifying…", how: "This may take 1 to 2 minutes.", long: "This is taking longer than usual. You can come back later." } })).toBe(true);
    expect(isIdentity({ ...identity, waiting: { verifying: "Stripe is verifying…", how: "" } })).toBe(false);
    expect(isIdentity(identity)).toBe(true);
    // The one small line under the button (plans/176, part 4): a text or nothing; a server from before it sends none.
    expect(isIdentity({ ...identity, agreeLine: "By continuing you agree to the <notice>Identity Check Notice</notice>." })).toBe(true);
    expect(isIdentity({ ...identity, agreeLine: null })).toBe(true);
    expect(isIdentity({ ...identity, agreeLine: 7 })).toBe(false);
    // "This person has agreed to the notice already": yes or no, or not sent at all (a server from before it).
    expect(isIdentity({ ...identity, agreed: true })).toBe(true);
    expect(isIdentity({ ...identity, agreed: false })).toBe(true);
    expect(isIdentity({ ...identity, agreed: "yes" })).toBe(false);
    // The box that is ticked before a check: a button without its sentence is no answer; with no button it is not needed.
    expect(isIdentity({ ...identity, own: null })).toBe(false);
    expect(isIdentity({ ...identity, own: " " })).toBe(false);
    expect(isIdentity({ ...identity, button: null, tries: null, notice: null, own: null })).toBe(true);
    expect(isIdentity({ ...identity, button: null, tries: null })).toBe(true);
    // The sentence of a check refused for its ID (plans/86): a text or nothing; a server from before it sends none.
    expect(isIdentity({ ...identity, refused: `This ID is already linked to another ${APP_NAME} account.` })).toBe(true);
    expect(isIdentity({ ...identity, refused: null })).toBe(true);
    expect(isIdentity({ ...identity, refused: 1 })).toBe(false);
    expect(isIdentity({ ...identity, refused: ["…"] })).toBe(false);
    expect(isIdentity({ ...identity, passed: "yes" })).toBe(false);
    expect(isIdentity({ ...identity, words: "…" })).toBe(false);
  });
});

describe("the only page opened for an identity check", () => {
  it("is Stripe's own, locked", () => {
    expect(isStripeCheckPage("https://verify.stripe.com/start/test_YWNjdF8x")).toBe(true);
  });
  it("and nothing else", () => {
    expect(isStripeCheckPage("http://verify.stripe.com/start/x")).toBe(false);
    expect(isStripeCheckPage("https://verify.stripe.com.example.com/start/x")).toBe(false);
    expect(isStripeCheckPage("https://example.com/verify.stripe.com")).toBe(false);
    expect(isStripeCheckPage("https://someone@verify.stripe.com/start/x")).toBe(false);
    expect(isStripeCheckPage("https://verify.stripe.com:8443/start/x")).toBe(false);
    expect(isStripeCheckPage("connect://identity")).toBe(false);
    expect(isStripeCheckPage("javascript:alert(1)")).toBe(false);
    expect(isStripeCheckPage(null)).toBe(false);
  });
});

describe("addresses the app makes itself", () => {
  it("an id has exactly the shape the server gives its ids", () => {
    expect(isId(ID)).toBe(true);
    expect(isId("------------------------------------")).toBe(false);
    expect(isId("157202f95fd549e8a4b7e80af19ab4e8----")).toBe(false);
    expect(sameId(ID.toUpperCase())).toBe(ID);
    expect(sameId("soon")).toBe("");
    expect(isId("157202f9-5fd5-49e8-a4b7-e80af19ab4e8/card")).toBe(false);
    expect(isId("../../start")).toBe(false);
    expect(isId(undefined)).toBe(false);
  });
  it("a chosen time is a moment and a whole length", () => {
    expect(chosenTime("2026-11-21T17:00:00.000Z", "30")).toEqual({ start: "2026-11-21T17:00:00.000Z", length: 30 });
    expect(chosenTime("soon", "30")).toBeNull();
    expect(chosenTime("2026-11-21T17:00:00.000Z", "half an hour")).toBeNull();
    expect(chosenTime("2026-11-21T17:00:00.000Z", ["30"])).toBeNull();
    expect(chosenTime(undefined, undefined)).toBeNull();
  });
});

describe("a call now with no length (plans/85)", () => {
  it("the summary may say so, and only a call right now may", () => {
    expect(isBookSummary({ ...nowSummary, payAfter: true })).toBe(true);
    expect(isBookSummary({ ...nowSummary, payAfter: false })).toBe(false);
    expect(isBookSummary({ ...nowSummary, payAfter: "yes" })).toBe(false);
  });
});

describe("the length of a call right now, in words (plans/171, piece 2j)", () => {
  it("is the server's own, in the reader's language, and the summary is still a summary with it", () => {
    expect(isBookSummary({ ...nowSummary, length: "30 Minuten" })).toBe(true);
    expect(nowLength({ ...nowSummary, length: "30 Minuten" } as never)).toBe("30 Minuten");
  });

  it("is not there for a server from before, for words that are no words, or for a call with a time", () => {
    expect(nowLength(null)).toBeNull();
    expect(nowLength(nowSummary as never)).toBeNull();
    expect(nowLength({ ...nowSummary, length: "  " } as never)).toBeNull();
    expect(nowLength({ ...nowSummary, length: 30 } as never)).toBeNull();
    expect(nowLength({ ...summary, length: "30 Minuten" } as never)).toBeNull();
  });
});

describe("the box of a call right now, with the card and no box to tick (plans/151, part 5b)", () => {
  const visa = { id: "3f0e2f8e-7d0a-4c53-9e1c-2f0a8c1d9b11", label: "Visa ending 4242", terms: "…charge your Visa ending 4242 $2.67 a minute…" };
  const card = { title: "My card", publishableKey: "pk_test_abc123", saved: [visa], full: null, change: "Change", useNew: "Use a new card", savedLine: "Your card is saved for your next calls.", termsTitle: "Card terms", termsNew: "…save this card…", notSaved: "Your card could not be saved." };
  const box = { card, nothing: "Nothing is charged now. Your card is charged after the call.", button: "Call now", version: "2026-12-pay-after-d" };
  const paid = { ...nowSummary, payAfter: true, cardTerms: "I allow…", cardTermsVersion: "2026-12-pay-after-d" };

  it("is read when it came whole, and the summary is still a summary with it", () => {
    expect(isBookSummary({ ...paid, box })).toBe(true);
    expect(nowBox({ ...paid, box } as never)).toEqual(box);
    expect(nowBox({ ...paid, box: { ...box, card: { ...card, saved: [] } } } as never)?.card.saved).toEqual([]);
  });

  it("is not there for a server from before, a free call, a time, or a part that did not come whole", () => {
    expect(nowBox(null)).toBeNull();
    expect(nowBox(paid as never)).toBeNull();
    expect(nowBox({ ...paid, box: null } as never)).toBeNull();
    expect(nowBox({ ...nowSummary, box } as never)).toBeNull();
    expect(nowBox({ ...paid, payAfter: undefined, box } as never)).toBeNull();
    expect(nowBox({ ...summary, cardTerms: "I allow…", cardTermsVersion: "2026-12-h", box } as never)).toBeNull();
    expect(nowBox({ ...paid, box: { ...box, version: " " } } as never)).toBeNull();
    expect(nowBox({ ...paid, box: { ...box, button: "" } } as never)).toBeNull();
    expect(nowBox({ ...paid, box: { ...box, card: { ...card, publishableKey: "sk_test_abc123" } } } as never)).toBeNull();
    // A full list always has a card to use.
    expect(nowBox({ ...paid, box: { ...box, card: { ...card, saved: [], full: "You have 5 saved cards." } } } as never)).toBeNull();
  });

  it("the bank's step comes only with a card set-up's secret and Stripe's public key", () => {
    const approve = { clientSecret: "seti_1MadeUp_secret_MadeUp456", publishableKey: "pk_test_abc123" };
    expect(approveOf({ id: ID, approve })).toEqual(approve);
    expect(approveOf({ id: ID })).toBeNull();
    expect(approveOf(null)).toBeNull();
    // Never a payment's secret (nothing is held by this step), and never a secret key.
    expect(approveOf({ id: ID, approve: { ...approve, clientSecret: "pi_1MadeUp_secret_MadeUp456" } })).toBeNull();
    expect(approveOf({ id: ID, approve: { ...approve, publishableKey: "sk_test_abc123" } })).toBeNull();
    expect(approveOf({ id: ID, approve: { clientSecret: 4 } })).toBeNull();
  });
});

describe("the box under her calendar says the price when it is not the one the calendar shows (plans/182, part 5)", () => {
  it("says nothing more while the two agree, in any language", () => {
    expect(priceIsNews("$50.00", "$50.00 for 30 minutes")).toBe(false);
    expect(priceIsNews("$50.00", "30 Minuten für $50.00")).toBe(false);
    expect(priceIsNews("A$50.00", "A$50.00 for 30 minutes")).toBe(false);
    const now = "$3.33 a minute. You pay for the minutes you talk.";
    expect(priceIsNews(now, now)).toBe(false);
  });
  it("says its own price when her price, or its money, changed after the page was read", () => {
    expect(priceIsNews("$50.00", "$60.00 for 30 minutes")).toBe(true);
    expect(priceIsNews("A$50.00", "$50.00 for 30 minutes")).toBe(true);
    // The same number in another money, or inside a larger amount, is not the amount that was shown.
    expect(priceIsNews("$50.00", "A$50.00 for 30 minutes")).toBe(true);
    expect(priceIsNews("$50.00", "30 Minuten für A$50.00")).toBe(true);
    expect(priceIsNews("$50.00", "$150.00 for 30 minutes")).toBe(true);
    expect(priceIsNews("$50.00", "$50.005 for 30 minutes")).toBe(true);
    expect(priceIsNews("$5.00", "$5.00 for 5 minutes")).toBe(false);
    expect(priceIsNews("$50.00", "$50.00.")).toBe(false);
  });
  it("a page that wrote no price for the length asks for nothing", () => {
    expect(priceIsNews(undefined, "$50.00 for 30 minutes")).toBe(false);
    expect(priceIsNews("", "$50.00 for 30 minutes")).toBe(false);
  });
});
