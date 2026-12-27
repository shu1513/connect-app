import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { BOOK_WORDS, bookPoints, cardWords, CARD_WORDS, CONFIRM_ID_FIRST, confirmIdWordsSaid, ENGLISH_BOOK, formWords, keptOwnTakenSaid, priceSaid, tooSoonKeptSaid, tooSoonKeptWhySaid, tooSoonSaid, tooSoonWhySaid, whatIsAskedFor, type BookSaid, type Part } from "./book-words";
import { REQUEST_WORDS } from "./request-words";

/**
 * The request box's own sentences (plans/171, piece 2g; the area "booking"): in English word for word what the
 * website and the apps said before the move, and in another language whole sentences that may order their blanks
 * their own way. (What a person agrees to about the card is held to the letter in ./card-terms.test.ts.)
 */
const words = (point: Part[]) => point.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "[a moment]")).join("");

describe("the request box, in English as before", () => {
  it("a time that cannot be asked for", () => {
    expect(BOOKING_WORDS.gone).toBe("That time is no longer open");
    expect(BOOKING_WORDS.tooSoonTitle).toBe("This time starts too soon");
    expect(tooSoonWhySaid(ENGLISH_BOOK, "Hana", 10)).toBe("Hana takes requests until 10 minutes before a time. Please choose a later one.");
    expect(tooSoonSaid(ENGLISH_BOOK, "Hana", 1440)).toBe("This time starts too soon. Hana takes requests until 1 day before a time. Please choose a later one.");
    expect(tooSoonSaid(ENGLISH_BOOK, "Hana", 240)).toBe("This time starts too soon. Hana takes requests until 4 hours before a time. Please choose a later one.");
    expect(tooSoonKeptWhySaid(ENGLISH_BOOK)).toBe("A time kept for you can be booked until 10 minutes before it starts.");
    expect(tooSoonKeptSaid(ENGLISH_BOOK)).toBe("This time starts too soon. A time kept for you can be booked until 10 minutes before it starts.");
    expect(BOOKING_WORDS.chooseAnother).toBe("Choose another time");
    expect(BOOKING_WORDS.ownTitle).toBe("This is your own page");
    expect(BOOKING_WORDS.own).toBe("You cannot book a call with yourself.");
    expect(keptOwnTakenSaid(ENGLISH_BOOK)).toBe("You already have a request or a call at that time, or within 2 minutes of it. You can book this time once that one is cancelled.");
    expect(BOOKING_WORDS.keptOwnTakenLink).toBe("See my calls and requests");
    expect(BOOKING_WORDS.termsFirst).toBe("Accept the updated terms to request this call");
  });

  it("the old form of each, for the screens that are not moved yet, says the same", () => {
    expect(BOOK_WORDS.tooSoon("Hana", 10)).toBe(tooSoonSaid(ENGLISH_BOOK, "Hana", 10));
    expect(BOOK_WORDS.tooSoonWhy("Hana", 2880)).toBe("Hana takes requests until 2 days before a time. Please choose a later one.");
    expect(BOOK_WORDS.tooSoonKept).toBe(tooSoonKeptSaid(ENGLISH_BOOK));
    expect(BOOK_WORDS.tooSoonKeptWhy).toBe(tooSoonKeptWhySaid(ENGLISH_BOOK));
    expect(BOOK_WORDS.keptOwnTaken).toBe(keptOwnTakenSaid(ENGLISH_BOOK));
    expect(BOOK_WORDS.title("Maya")).toBe("Call with Maya");
    expect(BOOK_WORDS.keptTitle("Maya")).toBe("Book the time Maya kept for me");
    expect(BOOK_WORDS.hostTime("Maya", "Tue, Jan 5, 2:00 PM PST")).toBe("For Maya: Tue, Jan 5, 2:00 PM PST");
    expect(BOOK_WORDS.pointsTitle("Maya")).toBe("Request a call with Maya");
    expect(BOOK_WORDS.note("Maya")).toBe("Message to Maya");
    expect(BOOK_WORDS.idLine("Maya")).toBe("Maya can see that your ID is confirmed, never your ID or the name on it.");
    expect(BOOK_WORDS.price(5000, 30)).toBe("$50.00 for 30 minutes");
    expect(BOOK_WORDS.price(12000, 90)).toBe("$120.00 for 1 hour 30 minutes");
    expect(BOOK_WORDS).toMatchObject({ send: "Request to book", keptSend: "Book this call", fullDetails: "Full details", cardTermsTitle: "Card terms", keptPointsTitle: "What happens when I book this time", termsFirst: "Accept the updated terms to request this call" });
    // (`expired` is one whole sentence with the card's name since plans/171, piece 2h; the list reads as it did.)
    expect(CARD_WORDS).toEqual({ title: "My card", savedLine: "Your card is saved for your next calls.", change: "Change", useNew: "Use a new card", expired: "{card} (expired)", full: "You have 5 saved cards. To use a new one, remove a card first.", yourCards: "My cards" });
    expect(say(CARD_WORDS.expired, { card: "Visa ending 4242" }, "en")).toBe("Visa ending 4242 (expired)");
    // What a screen reader says for "Change" in the phone apps: the two words the app put together itself before.
    expect(BOOKING_WORDS.card.changeNamed).toBe(`${CARD_WORDS.change}: ${CARD_WORDS.title}`);
    expect(cardWords(ENGLISH_BOOK)).toEqual(CARD_WORDS);
    expect(CONFIRM_ID_FIRST.title).toBe("One thing first");
    expect(CONFIRM_ID_FIRST.words("free", "Maya")).toBe("Before your first free call, please confirm who you are: a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. It takes a couple of minutes and is needed once.");
    expect(CONFIRM_ID_FIRST.words("host", "Maya")).toBe("Maya only takes calls from people who have confirmed their ID. Please confirm who you are: a photo of your ID and a selfie on Stripe's own pages. We never keep the photos. It takes a couple of minutes and is needed once.");
    expect(CONFIRM_ID_FIRST.small("Maya")).toBe("Maya will see only that your ID is confirmed, never your ID or the name on it.");
    expect(CONFIRM_ID_FIRST.button).toBe("Verify who I am");
    expect(confirmIdWordsSaid(ENGLISH_BOOK, "host", "Maya")).toBe(CONFIRM_ID_FIRST.words("host", "Maya"));
  });

  it("the time, the price and what a call is", () => {
    expect(priceSaid(ENGLISH_BOOK, 5000, 30)).toBe("$50.00 for 30 minutes");
    expect(priceSaid(ENGLISH_BOOK, 250000, 60)).toBe("$2,500.00 for 1 hour");
    // In the money of the host's price (plans/182, part 5).
    expect(priceSaid(ENGLISH_BOOK, 5000, 30, "aud")).toBe("A$50.00 for 30 minutes");
    expect(priceSaid(ENGLISH_BOOK, 5000, 30, "usd")).toBe("$50.00 for 30 minutes");
    expect(say(BOOKING_WORDS.minutesInBrackets, { minutes: 30 }, "en")).toBe("(30 minutes)");
    expect(say(BOOKING_WORDS.minutesInBrackets, { minutes: 1 }, "en")).toBe("(1 minute)");
    expect(whatIsAskedFor(true, 1440)).toBe("A live, private one-on-one video call. It is not recorded.");
    expect(whatIsAskedFor(true, 0, true)).toBe("A live, private one-on-one video call. It is not recorded.");
    expect(whatIsAskedFor(true, 0)).toBe("A live, private one-on-one video call. It is not recorded. You can cancel for free any time before the call starts.");
    expect(whatIsAskedFor(false, 1440)).toBe("A live, private one-on-one video call. It is not recorded. You can cancel for free any time before the call starts.");
    // The promise about cancelling is the card terms' own sentence: a round that translates the box and leaves the card terms out leaves it English.
    expect(whatIsAskedFor(true, 0, false, { ...ENGLISH_BOOK, book: { ...ENGLISH_BOOK.book, what: "Ein Anruf." as typeof ENGLISH_BOOK.book.what } })).toBe("Ein Anruf. You can cancel for free any time before the call starts.");
    expect(BOOKING_WORDS).toMatchObject({ pageTitle: "Call with a host", otherTimes: "← Other times", when: "When", priceLabel: "Price" });
  });

  it("the points that are not about the card", () => {
    const answerBy = new Date("2027-01-10T18:00:00.000Z");
    const asked = bookPoints({ hostName: "Mia", totalCents: 0, freeCancelMinutes: 1440, answerBy, payBy: { kind: "a_day" }, hostToo: true }).map(words);
    expect(asked).toEqual([
      "Mia has to accept before the call is booked.",
      "You will have an answer by [a moment]. If there is none by then, the request ends by itself.",
      `While you wait, this time is kept for this request in your own ${APP_NAME} calendar: you cannot ask for another call that overlaps it or starts in the 2 minutes after it.`,
      "You are a host too: while this request waits, and during the call, nobody can book you at this time.",
      "You can cancel the request for free at any time before it is accepted.",
      "You can cancel for free any time before the call starts.",
    ]);
    const kept = bookPoints({ hostName: "Mia", totalCents: 0, freeCancelMinutes: 0, answerBy, payBy: { kind: "a_day" }, hostToo: true, kept: true }).map(words);
    expect(kept).toEqual([
      "This time is kept for you. Nobody else can ask Mia for it.",
      "Your call is booked as soon as you press the button. Mia has already said yes by keeping this time, so there is no waiting for an answer.",
      "You are a host too: nobody can book you during this call, and you can no longer accept requests for that time.",
      "You can cancel for free any time before the call starts.",
    ]);
    const proposed = bookPoints({ hostName: "Mia", totalCents: 4000, freeCancelMinutes: 0, answerBy, payBy: { kind: "a_day" }, hostToo: false, kept: true, proposed: true }).map(words);
    expect(proposed.slice(0, 2)).toEqual([
      "This time is not kept for you yet. Until your call is booked, someone else may take it.",
      "Your call is booked as soon as your card is saved. Mia has already said yes to this time, so there is no waiting for an answer.",
    ]);
  });

  it("the form, the notices after a request is sent, and the seller line", () => {
    expect(formWords(ENGLISH_BOOK)).toEqual({
      sending: "One moment…",
      unsure: "Something went wrong, and we could not tell whether your request was sent. Please look at your home page for it before you try again.",
      wentWrong: "Something went wrong on the way. Please try again.",
      checkCard: "Please check your card details.",
      cardNotSaved: "Your card could not be saved. Please try another card.",
      cardNotConfirmed: "Your card could not be confirmed yet. Please try again in a moment.",
      bankNotConfirmed: "Your bank did not confirm this card. Please try again, or choose another card.",
    });
    expect(BOOKING_WORDS.pageGone).toBe("This page is no longer available.");
    // The home page says these two as the request's own words write them (plans/171, piece 2i moves those): the same sentences.
    expect(BOOKING_WORDS.sent).toBe("Your request was sent.");
    expect(BOOKING_WORDS.sentLater).toBe("Your request was sent. You will get an email when the host accepts.");
    expect(BOOKING_WORDS.sent).toBe(REQUEST_WORDS.sent);
    expect(BOOKING_WORDS.sentLater).toBe(REQUEST_WORDS.sentLater);
    expect(say(BOOKING_WORDS.sellerBusiness, { host: "Cara Check" }, "en")).toBe("Cara Check says these calls are offered as a business.");
    expect(say(BOOKING_WORDS.sellerPrivate, { host: "Cara Check", app: APP_NAME }, "en")).toBe(
      `Cara Check says these calls are offered as a private person, not as a business. Consumer law about buying from a business may then not apply between you and Cara Check; ${APP_NAME}'s own terms do.`,
    );
  });

  it("what only the phone apps say", () => {
    expect(BOOKING_WORDS.app).toEqual({
      bankNotConfirmed: "Your bank did not confirm this card. Try again, or choose another card.",
      cardFieldMissing: "The card field could not be shown.",
      maybeArrived: "Your request may or may not have arrived. Try again to find out: it is never sent twice.",
      maybeArrivedAsShown: "Your request may or may not have arrived. Try again to find out: it is never sent twice, and it goes exactly as shown here.",
      made: "Your request was made.",
      openRequest: "Open my request",
      myRequest: "My request",
      myNote: "My note",
      noNote: "None.",
      ticked: "You ticked",
      notTicked: "You did not tick",
    });
  });

  it("every sentence is sound English for a translating round, and none says \"pay\" before a call", () => {
    for (const { name, english } of sentencesOf(BOOKING_WORDS)) {
      expect(faultsOfEnglish(english), name).toEqual([]);
      expect(/\bpa(y|ys|id|yment)\b/i.test(english), name).toBe(false);
    }
  });

  it("the two areas share no sentence: what is agreed to about the card is in its own area only", () => {
    const terms = new Set(sentencesOf(CARD_TERMS_WORDS).map((one) => one.english));
    // (One sentence is said twice on purpose: that cancelling is free until the start, as the rule of a call that
    // costs nothing in the box's own words, and as a host's rule for a paid call in the card terms.)
    const shared = sentencesOf(BOOKING_WORDS).filter((one) => terms.has(one.english)).map((one) => one.name);
    expect(shared).toEqual(["points.cancelFree"]);
  });
});

describe("the request box in another language", () => {
  // A made-up German, with the blanks where German puts them.
  const german: BookSaid = {
    book: translated(BOOKING_WORDS, {
      tooSoon: [BOOKING_WORDS.tooSoon, "Bis {notice} vor einem Termin nimmt {host} Anfragen an. Dieser beginnt zu bald."],
      price: [BOOKING_WORDS.price, "{length} für {price}"],
      keptOwnTaken: [BOOKING_WORDS.keptOwnTaken, "Im Abstand von {minutes, plural, one {# Minute} other {# Minuten}} haben Sie schon etwas."],
      minutesInBrackets: [BOOKING_WORDS.minutesInBrackets, "({minutes, plural, one {# Minute} other {# Minuten}})"],
      "points.answerBy": [BOOKING_WORDS.points.answerBy, "Bis <answerBy></answerBy> haben Sie eine Antwort."],
      "points.keptForYou": [BOOKING_WORDS.points.keptForYou, "Niemand sonst kann {host} danach fragen. <b>Dieser Termin ist für Sie reserviert.</b>"],
      "card.full": [BOOKING_WORDS.card.full, "Sie haben {count, plural, one {# Karte} other {# Karten}} gespeichert."],
      "confirmId.wordsHost": [BOOKING_WORDS.confirmId.wordsHost, "Bitte bestätigen Sie, wer Sie sind: {host} nimmt nur Gespräche mit bestätigten Personen an."],
    }),
    terms: CARD_TERMS_WORDS,
    lengths: translated(LENGTH_WORDS, { minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"], days: [LENGTH_WORDS.days, "{days, plural, one {# Tag} other {# Tage}}"] }),
    language: "de",
  };

  it("fills each blank where the translation puts it, with lengths in that language", () => {
    expect(tooSoonSaid(german, "Hana", 10)).toBe("Bis 10 Minuten vor einem Termin nimmt Hana Anfragen an. Dieser beginnt zu bald.");
    expect(tooSoonSaid(german, "Hana", 1440)).toBe("Bis 1 Tag vor einem Termin nimmt Hana Anfragen an. Dieser beginnt zu bald.");
    expect(priceSaid(german, 5000, 30)).toBe("30 Minuten für $50.00");
    expect(priceSaid(german, 5000, 1)).toBe("1 Minute für $50.00");
    expect(keptOwnTakenSaid(german)).toBe("Im Abstand von 2 Minuten haben Sie schon etwas.");
    expect(say(german.book.minutesInBrackets, { minutes: 1 }, "de")).toBe("(1 Minute)");
    expect(cardWords(german).full).toBe("Sie haben 5 Karten gespeichert.");
    expect(confirmIdWordsSaid(german, "host", "Maya")).toBe("Bitte bestätigen Sie, wer Sie sind: Maya nimmt nur Gespräche mit bestätigten Personen an.");
  });

  it("a notice inside a sentence that still waits is English with it: no sentence is half one language and half another", () => {
    // The lengths are translated; `tooSoonWhy` and the two of a kept time still wait. (A member's booking says these too: its page, and its answer to the apps.)
    expect(tooSoonWhySaid(german, "Maya", 30)).toBe("Maya takes requests until 30 minutes before a time. Please choose a later one.");
    expect(tooSoonWhySaid(german, "Maya", 1440)).toBe("Maya takes requests until 1 day before a time. Please choose a later one.");
    expect(tooSoonKeptSaid(german)).toBe(tooSoonKeptSaid(ENGLISH_BOOK));
    expect(tooSoonKeptWhySaid(german)).toBe(tooSoonKeptWhySaid(ENGLISH_BOOK));
    // The apps' one line, with nothing of the box translated: wholly English, also on a test server that marks what waits.
    expect(tooSoonSaid({ ...german, book: translated(BOOKING_WORDS, {}) }, "Maya", 30)).toBe("This time starts too soon. Maya takes requests until 30 minutes before a time. Please choose a later one.");
    expect(tooSoonSaid({ ...german, book: translated(BOOKING_WORDS, {}, true) }, "Maya", 30)).toBe("‹This time starts too soon. Maya takes requests until 30 minutes before a time. Please choose a later one.›");
  });

  it("a moment and stressed words stand where the translation puts them", () => {
    const answerBy = new Date("2027-01-10T18:00:00.000Z");
    const asked = bookPoints({ hostName: "Mia", totalCents: 0, freeCancelMinutes: 0, answerBy, payBy: { kind: "a_day" }, hostToo: false }, german);
    expect(asked[1]).toEqual(["Bis ", { time: answerBy.toISOString() }, " haben Sie eine Antwort."]);
    const kept = bookPoints({ hostName: "Mia", totalCents: 0, freeCancelMinutes: 0, answerBy, payBy: { kind: "a_day" }, hostToo: false, kept: true }, german);
    expect(kept[0]).toEqual(["Niemand sonst kann Mia danach fragen. ", { bold: "Dieser Termin ist für Sie reserviert." }]);
    // The list keeps its number and its order in every language: the places of the points in view are counted in it.
    expect(asked.length).toBe(5);
    expect(kept.length).toBe(3);
  });

  it("a sentence with no translation yet stays English, with English forms", () => {
    // (Its notice too: a length inside a sentence follows that sentence, so nobody reads "until 10 Minuten before it starts".)
    expect(tooSoonKeptSaid(german)).toBe("This time starts too soon. A time kept for you can be booked until 10 minutes before it starts.");
    expect(sentenceParts(german.book.points.whileWaiting, { app: APP_NAME, minutes: 2 }, {}, "de")).toEqual([
      `While you wait, this time is kept for this request in your own ${APP_NAME} calendar: you cannot ask for another call that overlaps it or starts in the 2 minutes after it.`,
    ]);
  });
});
