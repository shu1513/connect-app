import { describe, expect, it, vi } from "vitest";

// Nothing is read from the database here: the file `whenFor` lives in opens it.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import { say } from "@/lib/home/say";
import { sentencesOf, shownWaiting, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { momentWritten } from "@/lib/moment-written";
import { IDENTITY_TRIES } from "@/lib/safety/identity-rules";
import { HOST_ID_WORDS, ID_CHECK_EMAILS } from "@/lib/safety/identity-words";
import { AREAS, words } from "@/words/areas";
import { otherNamedInside, YOUR_CUSTOMER, YOUR_HOST } from "./email-said";
import { bookingEmailTo, ENGLISH_BOOKING_EMAIL } from "./email-text";
import { BOOKING_EMAIL, BOOKING_EMAIL_TERMS } from "./email-words";

const AT = new Date("2026-12-21T19:00:00Z");
const SAM = { timeZone: "America/New_York" };

describe("the sentences of the emails about bookings, requests and reminders", () => {
  it("are two areas of the server's list", () => {
    expect(AREAS["booking-email"]).toBe(BOOKING_EMAIL);
    expect(AREAS["booking-email-terms"]).toBe(BOOKING_EMAIL_TERMS);
    expect(words("en", "booking-email")).toBe(BOOKING_EMAIL);
    expect(words("en", "booking-email-terms")).toBe(BOOKING_EMAIL_TERMS);
  });

  it("hold sentences only, each sound, and a counted thing chooses between \"one\" and \"other\"", () => {
    for (const area of [BOOKING_EMAIL, BOOKING_EMAIL_TERMS]) {
      for (const value of Object.values(area)) expect(typeof value).toBe("string");
      for (const { name, english } of sentencesOf(area)) {
        expect(faultsOfEnglish(english), name).toEqual([]);
        expect(english, name).not.toMatch(/=\d/);
        if (english.includes("plural")) expect(english, name).toMatch(/plural, one \{[^}]*\} other \{[^}]*\}\}/);
      }
    }
    expect(sentencesOf(BOOKING_EMAIL)).toHaveLength(Object.keys(BOOKING_EMAIL).length);
    expect([sentencesOf(BOOKING_EMAIL).length, sentencesOf(BOOKING_EMAIL_TERMS).length]).toEqual([61, 34]);
  });

  it("what a bank shows while a price is held is said in the words it always had", () => {
    expect(BOOKING_EMAIL_TERMS.holdNotCharge).toBe("Your bank shows a held amount as pending: that is a hold, not a charge.");
  });

  it("the lines for a host who cannot accept yet name what is missing of the two, her ID check and her payouts (plans/176)", () => {
    expect([BOOKING_EMAIL_TERMS.setupBoth, BOOKING_EMAIL_TERMS.idNeeded, BOOKING_EMAIL_TERMS.setupPayouts]).toEqual([
      "Before you can accept it, confirm your ID and set up payouts. The button is on that page.",
      "Before you can accept it, confirm your ID. The button is on that page.",
      "Before you can accept it, your payout setup has to be finished. The button is on that page.",
    ]);
    expect(BOOKING_EMAIL_TERMS.idNeeded).toBe(HOST_ID_WORDS.inEmail);
    expect(BOOKING_EMAIL_TERMS.idPending).toBe(HOST_ID_WORDS.inEmailPending);
    expect(say(BOOKING_EMAIL_TERMS.idNoTries, { tries: IDENTITY_TRIES }, "en")).toBe(HOST_ID_WORDS.inEmailNoTries);
    expect(BOOKING_EMAIL_TERMS.idAgeRefused).toBe(ID_CHECK_EMAILS.inEmailAgeRefused);
    expect([ID_CHECK_EMAILS.inEmail, ID_CHECK_EMAILS.inEmailPending, ID_CHECK_EMAILS.inEmailNoTries]).toEqual([HOST_ID_WORDS.inEmail, HOST_ID_WORDS.inEmailPending, HOST_ID_WORDS.inEmailNoTries]);
  });

  it("what already stood in another area is read from there: \"your host\", \"your customer\" and the sentence that joins two", () => {
    expect(ENGLISH_BOOKING_EMAIL.two).toBe("{first} {second}");
    expect(ENGLISH_BOOKING_EMAIL.two).toBe(AREAS["member-time"].two);
    expect([AREAS.membership.yourHost, AREAS["delete-account"].yourCustomer]).toEqual(["your host", "your customer"]);
    // No sentence of these two areas stands in another area as well.
    const mine = new Set([...sentencesOf(BOOKING_EMAIL), ...sentencesOf(BOOKING_EMAIL_TERMS)].map((one) => one.english));
    const twice = Object.entries(AREAS).flatMap(([area, sentences]) => (area.startsWith("booking-email") ? [] : sentencesOf(sentences).filter((one) => mine.has(one.english)).map((one) => `${area}.${one.name}`)));
    expect(twice).toEqual([]);
    expect(sentencesOf(BOOKING_EMAIL).filter((one) => sentencesOf(BOOKING_EMAIL_TERMS).some((term) => term.english === one.english))).toEqual([]);
    expect([YOUR_HOST, YOUR_CUSTOMER].map((standIn) => (typeof standIn === "function" ? standIn("en") : standIn))).toEqual(["your host", "your customer"]);
    expect(otherNamedInside("Maya Lopez", "host")).toBe("Maya Lopez");
    expect(otherNamedInside("maya@example.test", "host")).toBe(YOUR_HOST);
    expect(otherNamedInside("", "customer")).toBe(YOUR_CUSTOMER);
    expect(otherNamedInside("Sam (sam@example.test)", "customer")).toBe(YOUR_CUSTOMER);
  });
});

describe("a sentence filled for the one who receives the email", () => {
  const english = bookingEmailTo(SAM, ENGLISH_BOOKING_EMAIL);

  it("in English: the sentence as written, the moment in the receiver's time zone", () => {
    expect(english.say("bookedFor", (inside) => ({ minutes: 30, name: "Maya Lopez", when: inside.when(AT) }))).toBe("Your 30-minute call with Maya Lopez is booked for Monday, December 21 at 2:00 PM EST.");
    expect(bookingEmailTo({ timeZone: null }, ENGLISH_BOOKING_EMAIL).say("hostCancelled", (inside) => ({ when: inside.when(AT), host: "Maya Lopez" }))).toBe("Your call on Monday, December 21 at 2:00 PM EST was cancelled by Maya Lopez.");
    expect(bookingEmailTo({ timeZone: "Asia/Kolkata" }, ENGLISH_BOOKING_EMAIL).term("unpaidHost", (inside) => ({ when: inside.when(AT) }))).toBe(
      "The price of the call on Tuesday, December 22 at 12:30 AM GMT+5:30 could not be held on the customer's card in time, so the call was cancelled.",
    );
    expect(english.say("timeOpenAgain")).toBe("That time is open again.");
    expect(english.term("memberUses", () => ({ minutes: 1 }))).toBe("It uses 1 minute of your membership. Nothing more is charged for it.");
    expect(english.term("memberUses", () => ({ minutes: 45 }))).toBe("It uses 45 minutes of your membership. Nothing more is charged for it.");
    expect(english.say("requestsSubject", () => ({ count: 1 }))).toBe("You have a new call request");
    expect(english.say("requestsSubject", () => ({ count: 17 }))).toBe("You have 17 new call requests");
    expect(english.say("ownCancelSubject", (inside) => ({ name: inside.name(YOUR_HOST), when: inside.when(AT) }))).toBe("Cancelled: your call with your host, Monday, December 21 at 2:00 PM EST");
  });

  it("whole sentences that are chosen one by one stand together as one paragraph", () => {
    expect(english.together("One.")).toBe("One.");
    expect(english.together("One.", "Two.")).toBe("One. Two.");
    expect(english.together("One.", "Two.", "Three.")).toBe("One. Two. Three.");
    // A name is put in as it is, whatever it holds.
    expect(english.together(english.say("nowDeclined", () => ({ host: "{Maya} #1" })), english.term("nothingHeld"))).toBe("{Maya} #1 could not take your call right now. Nothing was held or charged.");
  });

  const GERMAN = {
    words: translated(BOOKING_EMAIL, {
      bookedFor: [BOOKING_EMAIL.bookedFor, "Am {when} ist dein Anruf mit {name} gebucht ({minutes, plural, one {# Minute} other {# Minuten}})."],
      ownCancelSubject: [BOOKING_EMAIL.ownCancelSubject, "Abgesagt: {when}, dein Anruf mit {name}"],
      // Made from an English sentence that has changed since: not used.
      timeOpenAgain: ["That time is free again.", "Diese Zeit ist wieder frei."],
    }),
    terms: translated(BOOKING_EMAIL_TERMS, { youPayNothing: [BOOKING_EMAIL_TERMS.youPayNothing, "Du zahlst nichts."] }),
    // (No language would join two sentences with a dash: it only shows that the receiver's own joining sentence is read.)
    two: "{first} – {second}" as typeof ENGLISH_BOOKING_EMAIL.two,
    language: "de" as const,
  };
  const german = bookingEmailTo(SAM, GERMAN);
  const YOUR_HOST_HERE = (inside: string) => (inside === "de" ? "deine Gastgeberin" : "your host");

  it("in German: the translator's sentence, with the moment and the number's form in German, where the translator put them", () => {
    const when = momentWritten(SAM, "de", AT);
    expect(when).toContain("Montag");
    expect(german.say("bookedFor", (inside) => ({ minutes: 30, name: "Maya Lopez", when: inside.when(AT) }))).toBe(`Am ${when} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`);
    expect(german.say("bookedFor", (inside) => ({ minutes: 1, name: "Maya Lopez", when: inside.when(AT) }))).toBe(`Am ${when} ist dein Anruf mit Maya Lopez gebucht (1 Minute).`);
    expect(german.say("ownCancelSubject", (inside) => ({ name: inside.name(YOUR_HOST_HERE), when: inside.when(AT) }))).toBe(`Abgesagt: ${when}, dein Anruf mit deine Gastgeberin`);
    expect(german.together("Eins.", german.term("youPayNothing"))).toBe("Eins. – Du zahlst nichts.");
  });

  it("a sentence that still waits for its translation is English whole: its moment, its stand-in and its number's form too", () => {
    expect(german.say("hostCancelled", (inside) => ({ when: inside.when(AT), host: "Maya Lopez" }))).toBe("Your call on Monday, December 21 at 2:00 PM EST was cancelled by Maya Lopez.");
    expect(german.say("calendarSubject", (inside) => ({ name: inside.name(YOUR_HOST_HERE), when: inside.when(AT) }))).toBe("Call with your host, Monday, December 21 at 2:00 PM EST");
    expect(german.term("expiring", (inside) => ({ minutes: 30, when: inside.when(AT), by: inside.when(AT) }))).toBe(
      "A request for a 30-minute call on Monday, December 21 at 2:00 PM EST needs your answer by Monday, December 21 at 2:00 PM EST. If you do not answer by then, it ends by itself.",
    );
    expect(german.term("memberUses", () => ({ minutes: 1 }))).toBe("It uses 1 minute of your membership. Nothing more is charged for it.");
    expect(german.say("timeOpenAgain")).toBe("That time is open again.");
    // On a test server that marks what waits, the mark is around the English sentence, and its day stays English.
    const marked = bookingEmailTo(SAM, { words: translated(BOOKING_EMAIL, {}, true), terms: translated(BOOKING_EMAIL_TERMS, {}, true), two: ENGLISH_BOOKING_EMAIL.two, language: "de" });
    expect(marked.say("hostCancelled", (inside) => ({ when: inside.when(AT), host: "Maya Lopez" }))).toBe(shownWaiting("Your call on Monday, December 21 at 2:00 PM EST was cancelled by Maya Lopez."));
  });
});
