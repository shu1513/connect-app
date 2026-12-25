import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The page's own words (`BOOK_WORDS`, which the refusals are held against) write money with a helper whose file also
// reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { STOPPED_AFTER_LOSS, STOPPED_IN_APP, STOPPED_WHILE_OPEN, stoppedSentence } from "@/lib/disputes/stopped-words";
import { APP_NAME } from "@/lib/home/app-name";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { BOOK_WORDS } from "./book-words";
import { BOOKING_REFUSALS } from "./refusal-words";
import { BookingError, refused } from "./refused";

const source = (path: string) => readFileSync(path, "utf8");

// A made-up translation, only to show that a refusal's blanks go where another language puts them. No translation file is read.
const GERMAN = translated(BOOKING_REFUSALS, {
  tooSoonHoursMinutes: [BOOKING_REFUSALS.tooSoonHoursMinutes, "Bis {hours, plural, one {# Stunde} other {# Stunden}} und {minutes, plural, one {# Minute} other {# Minuten}} vorher nimmt {host} Anfragen an. Diese Zeit beginnt zu bald."],
  waitingPerHost: [BOOKING_REFUSALS.waitingPerHost, "Bei diesem Host {limit, plural, one {wartet schon # Anfrage} other {warten schon # Anfragen}} von dir."],
  stoppedAfterLoss: [BOOKING_REFUSALS.stoppedAfterLoss, "Schreib an {email}, wenn das nicht stimmt: neue Buchungen sind bei {app} für dein Konto abgeschaltet."],
});

describe("what booking refuses a customer with (plans/171, piece 2h)", () => {
  it("each sentence without a blank reads in English as it was thrown before", () => {
    expect(BOOKING_REFUSALS).toMatchObject({
      accountNotNow: "Your account cannot make requests at the moment.",
      owes: "You still owe for a call you had. Until it is paid, you cannot ask for or book a new call. You can pay on that call's page, under Calls.",
      yourself: "You cannot book a call with yourself.",
      noLongerOpen: "That time is no longer open. Please choose another.",
      keptTaken: "This time can no longer be booked: you or the host already have a request or a call at that time, or right after it.",
      cannotBook: "This time can no longer be booked.",
      hostNotBookable: "This host cannot be booked right now.",
      hostFull: "This host is not taking more requests for now. Please try again later.",
      termsChanged: "This host's price or cancelling rule changed while you were looking. Please check the details again.",
      confirmIdFree: "Before your first free call, please confirm who you are on your account page.",
      confirmIdHost: "This host only takes calls from people who have confirmed their ID. Please confirm who you are on your account page.",
      sentToday: "You have sent a lot of requests today. Please try again tomorrow.",
      cardStepsOpen: "You have several requests waiting for their card. Finish one of them first, or wait until they have ended.",
      cardStepsToday: "You have started a lot of requests today. Please try again tomorrow.",
      formOutOfDate: "This form is out of date. Please reload the page.",
      keySpent: "This request can no longer be sent as it is. Please go back and start again.",
      keyTooOld: "This page has been open for a long time. Please check the details and send again.",
      tooShortToCharge: "This call is too short to be charged for.",
      tickTheBox: "Please tick the box about your card to continue.",
      cardWordsChanged: "The words about your card have changed since you opened this page. Please read them again.",
      cardNotInAccount: "That card is no longer in your account. Choose another.",
      cardNotChecked: "This card could not be checked. Choose another card.",
      cardStepNotMade: "Stripe did not return a way to save your card. Please try again.",
      cardCheckFailed: "Could not check your card. Please try again.",
      hostNotAvailable: "This host is not available right now.",
      priceChanged: "This host's price changed while you were looking. Please check the details again.",
      nowAlready: "You already have a request for a call now. Wait for the answer, or cancel it.",
      nowALot: "You have asked for a lot of calls today. Please try again tomorrow.",
      requestNotFound: "Request not found.",
      cannotCancel: "This request can no longer be cancelled.",
    });
  });

  it("each refusal with a number or a name reads in English as it was thrown before", () => {
    expect(refused.requestsOff().message).toBe(`${APP_NAME} is not taking new requests right now. Please try again later.`);
    expect(refused.takenThen().message).toBe("You already have a request or a call at that time, or within 2 minutes of it.");
    expect(refused.takenNow().message).toBe("You already have a request or a call at this time, or within 2 minutes of it.");
    expect(refused.takenSoon().message).toBe("You have a request or a call of your own now or in the next 10 minutes, so you cannot ask for a call now.");
    expect(refused.waitingPerHost().message).toBe("You already have 3 requests waiting with this host. Wait for an answer, or cancel one.");
    expect(refused.waitingTotal().message).toBe("You already have 5 requests waiting. Wait for an answer, or cancel one.");
    expect(refused.upcomingFree().message).toBe("You can have up to 3 free calls coming up at a time.");
    expect(refused.noteTooLong().message).toBe("The note can be up to 300 characters.");
    expect(refused.nowAfterNo().message).toBe("This host cannot take your call right now. You can ask again 15 minutes after your last request ended.");
    expect(refused.nowNotAnswered().message).toBe("This host did not answer your last request. You can ask again 15 minutes after it ended.");
    expect(refused.tooSoonKept().message).toBe("This time starts too soon. A time kept for you can be booked until 10 minutes before it starts.");
    expect(refused.tooSoonKept().message).toBe(BOOK_WORDS.tooSoonKept);
  });

  it("a time that is too close is refused in the words the page says, however the host's notice is counted", () => {
    expect(refused.tooSoon("Hana", 10).message).toBe("This time starts too soon. Hana takes requests until 10 minutes before a time. Please choose a later one.");
    expect(refused.tooSoon("Hana", 60).message).toBe("This time starts too soon. Hana takes requests until 1 hour before a time. Please choose a later one.");
    expect(refused.tooSoon("Hana", 90).message).toBe("This time starts too soon. Hana takes requests until 1 hour 30 minutes before a time. Please choose a later one.");
    expect(refused.tooSoon("Hana", 1440).message).toBe("This time starts too soon. Hana takes requests until 1 day before a time. Please choose a later one.");
    expect(refused.tooSoon("Hana", 2880).message).toBe("This time starts too soon. Hana takes requests until 2 days before a time. Please choose a later one.");
    // Every notice a host could have, minute by minute up to a week: the same words as the page's own (`BOOK_WORDS.tooSoon`).
    for (let minutes = 0; minutes <= 7 * 1440; minutes += 1) expect(refused.tooSoon("Hana", minutes).message, String(minutes)).toBe(BOOK_WORDS.tooSoon("Hana", minutes));
    // Each knows which of the four sentences it is.
    expect(isRefusal(refused.tooSoon("Hana", 10), BOOKING_REFUSALS.tooSoonMinutes)).toBe(true);
    expect(isRefusal(refused.tooSoon("Hana", 240), BOOKING_REFUSALS.tooSoonHours)).toBe(true);
    expect(isRefusal(refused.tooSoon("Hana", 90), BOOKING_REFUSALS.tooSoonHoursMinutes)).toBe(true);
    expect(isRefusal(refused.tooSoon("Hana", 4320), BOOKING_REFUSALS.tooSoonDays)).toBe(true);
  });

  it("a number that is one keeps its own form", () => {
    expect(say(BOOKING_REFUSALS.waitingPerHost, { limit: 1 }, "en")).toBe("You already have 1 request waiting with this host. Wait for an answer, or cancel one.");
    expect(say(BOOKING_REFUSALS.upcomingFree, { limit: 1 }, "en")).toBe("You can have up to 1 free call coming up at a time.");
    expect(say(BOOKING_REFUSALS.noteTooLong, { max: 1 }, "en")).toBe("The note can be up to 1 character.");
    expect(say(BOOKING_REFUSALS.takenThen, { minutes: 1 }, "en")).toBe("You already have a request or a call at that time, or within 1 minute of it.");
  });

  it("a customer stopped after a bank dispute is refused in the sentence that was said before, and the refusal knows which", () => {
    expect(STOPPED_WHILE_OPEN).toBe(`Your bank has an open dispute about a payment on ${APP_NAME}. Until it has ended, you cannot start anything new that costs money here. Your messages say more.`);
    expect(STOPPED_AFTER_LOSS).toMatch(new RegExp(`^Starting new bookings and payments is switched off for your account, after a bank dispute over a payment that ${APP_NAME}'s record shows was right\\. If you think that is wrong, write to \\S+@\\S+\\.$`));
    expect(STOPPED_IN_APP).toBe(`You cannot start anything new that costs money on ${APP_NAME} right now. ${APP_NAME} has written to you about it: the message is in your email, and on your Messages page on the website.`);
    for (const [text, sentence] of [
      [STOPPED_WHILE_OPEN, BOOKING_REFUSALS.stoppedWhileOpen],
      [STOPPED_AFTER_LOSS, BOOKING_REFUSALS.stoppedAfterLoss],
      [STOPPED_IN_APP, BOOKING_REFUSALS.stoppedInApp],
    ] as const) {
      const refusal = refused.stopped(text);
      expect(refusal.message).toBe(text);
      expect(isRefusal(refusal, sentence)).toBe(true);
      expect(refusalSaid(refusal, "en")).toBe(text);
    }
    // In another language the app's name and the address stand where that language puts them.
    expect(say(GERMAN.stoppedAfterLoss as string, refused.stopped(STOPPED_AFTER_LOSS).values, "de")).toMatch(new RegExp(`^Schreib an \\S+@\\S+, wenn das nicht stimmt: neue Buchungen sind bei ${APP_NAME} für dein Konto abgeschaltet\\.$`));
    // Any other text is thrown as it came.
    expect(stoppedSentence("Something else.")).toBeNull();
    expect(refused.stopped("Something else.").message).toBe("Something else.");
  });

  it("a refusal knows its sentence and its values, and another language puts them in its own order", () => {
    const refusal = refused.tooSoon("Hana", 90);
    expect(refusal).toBeInstanceOf(BookingError);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
    expect(say(GERMAN.tooSoonHoursMinutes as string, refusal.values, "de")).toBe("Bis 1 Stunde und 30 Minuten vorher nimmt Hana Anfragen an. Diese Zeit beginnt zu bald.");
    expect(say(GERMAN.waitingPerHost as string, refused.waitingPerHost().values, "de")).toBe("Bei diesem Host warten schon 3 Anfragen von dir.");
    expect(say(GERMAN.waitingPerHost as string, { limit: 1 }, "de")).toBe("Bei diesem Host wartet schon 1 Anfrage von dir.");
    // A sentence nobody has translated is said in English, whole.
    expect(GERMAN.yourself).toBe("You cannot book a call with yourself.");
  });

  it("it is an area made for refusals, so a page and the apps' door find its sentences", () => {
    expect(refusalAreas()).toContain("booking-refusals");
    expect(AREAS["booking-refusals"]).toBe(BOOKING_REFUSALS);
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new BookingError(BOOKING_REFUSALS.noLongerOpen), "de")).toBe("That time is no longer open. Please choose another.");
    expect(refusalSaid(refused.takenThen(), "ja")).toBe("You already have a request or a call at that time, or within 2 minutes of it.");
  });

  it("every entry is a sentence", () => {
    for (const [name, words] of Object.entries(BOOKING_REFUSALS)) expect(typeof words, name).toBe("string");
  });

  it("the places that catch one say it in the reader's language", () => {
    expect(source("src/app/h/[handle]/book/actions.ts")).toContain("message: refusalSaid(error, language)");
    expect(source("src/app/api/app/hosts/[handle]/book/route.ts")).toContain('refuseWith("not_valid", error, language)');
    const cardSaved = source("src/app/api/bookings/[id]/card-saved/route.ts");
    expect(cardSaved).toContain("refusalSaid(error, language)");
    expect(cardSaved).toContain('words(language, "booking-refusals")');
    // Booking itself throws no customer's sentence written out in its own file any more: each comes from the area.
    const bookings = source("src/lib/booking/bookings.ts");
    for (const [name, words] of Object.entries(BOOKING_REFUSALS)) if (!words.includes("{")) expect(bookings, name).not.toContain(`"${words}"`);
  });
});
