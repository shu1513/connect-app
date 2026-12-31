import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Payment } from "@/db/schema";
import type { Part } from "@/lib/booking/book-words";
import { BOOKING_REFUSALS } from "@/lib/booking/refusal-words";
import { BookingError, refused } from "@/lib/booking/refused";
import { ENGLISH_REQUEST, endedWords, requestPrice, requestTitle, stageWords, type RequestSaid } from "@/lib/booking/request-words";
import { MEMBER_END_NOW_RULE, PASSED_OVER } from "@/lib/booking/rules";
import { ENGLISH_RECEIPT, moneyLine, receiptWords, type ReceiptInput, type ReceiptSaid } from "@/lib/call-page/results-words";
import { ENGLISH_CALL, cancelWords, cancelledWords, paidHowWords, payPoints, type CallSaid } from "@/lib/call-page/words";
import { APP_NAME } from "@/lib/home/app-name";
import { HOME_CALENDAR_WORDS, ownBlockSaid, ownLineSaid } from "@/lib/home/home-calendar-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { MEMBER_BOOK_APP_WORDS } from "@/lib/home/member-book-app-words";
import { HOST_REQUESTS_WORDS, requestLineSaid } from "@/lib/home/host-requests-words";
import type { NameIn } from "@/lib/home/person-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { acceptSureParts, HOST_REQUEST_TERMS } from "@/lib/booking/host-request-terms";
import { memberUnusedBack, membershipLinkWords, membershipStateWords } from "@/lib/profiles/host-page-words";
import { AREAS } from "@/words/areas";
import { MEMBER_BOOK_PAGE, MEMBER_BOOK_REFUSALS, MEMBER_BOOK_TERMS, type MemberBookPage, type MemberBookRefusals, type MemberBookTerms } from "./book-sentences";
import { ENGLISH_MEMBER_BOOK, MEMBER_BOOK_WORDS, bookReasonSaid, memberBookSaid, paidButTooSoon, type MemberBookSet } from "./book-words";
import { partChargeLabel, partOfferLine, partPrice, partPriceInside } from "./part-words";
import { MEMBER_RECEIPT_WORDS, MEMBER_TIME_TERMS, MEMBER_TIME_WORDS, type MemberReceiptWords, type MemberTimeTerms, type MemberTimeWords } from "./time-sentences";
import { ENGLISH_MEMBER_TIME, memberTimeIn, twoSaid, wentWhere, type MemberTimeSaid } from "./time-words";

/** A sentence in parts as plain words: a moment as <its ISO time>, stressed words between stars. */
const plain = (parts: Part[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : `<${part.time}>`)).join("");
const later = new Date("2026-12-31T10:00:00.000Z");
const L = "<2026-12-31T10:00:00.000Z>";

/**
 * A made-up translation of a few sentences, each with its blanks and marks in another order than the English one has.
 * Every other sentence is left as the English object has it: that is how a sentence reaches a reader while it still
 * waits for its translation.
 */
const germanBook: MemberBookSet = {
  page: {
    ...MEMBER_BOOK_PAGE,
    title: "Mit {host} einen Anruf buchen",
    booked: "Dein Anruf ist gebucht.",
    ended: {
      ...MEMBER_BOOK_PAGE.ended,
      membershipGone: "Aus deiner Mitgliedschaft konnte nicht mehr gebucht werden.",
      paidTooSoonDays: "Diese Zeit beginnt zu bald: bis {days, plural, one {# Tag} other {# Tage}} vorher nimmt {host} Anfragen an. Die Zahlung für deinen Monat ist durchgegangen.",
    },
  } as unknown as MemberBookPage,
  terms: {
    ...MEMBER_BOOK_TERMS,
    paid: "Von den {left}, die du noch hast, {amount}: {minutes, plural, one {# Minute} other {# Minuten}} deiner Mitgliedschaft",
    bookedAtOnce: "{host} muss nicht zusagen. <b>Der Anruf ist sofort gebucht.</b>",
    monthEnds: "Bis <when></when> muss der Anruf enden: dann endet dein Monat.",
    cancel1Hour: "Bis 1 Stunde vor dem Anruf ist Absagen kostenlos.",
  } as unknown as MemberBookTerms,
  refusals: { ...MEMBER_BOOK_REFUSALS, pastMonth: "Ein Anruf mit deiner Mitgliedschaft muss enden, bevor dein bezahlter Monat endet." } as unknown as MemberBookRefusals,
  booking: {
    ...BOOKING_REFUSALS,
    tooSoonHoursMinutes: "Bis {hours, plural, one {# Stunde} other {# Stunden}} {minutes, plural, one {# Minute} other {# Minuten}} vorher nimmt {host} Anfragen an: diese Zeit beginnt zu bald.",
    takenThen: "Innerhalb von {minutes, plural, one {# Minute} other {# Minuten}} um diese Zeit hast du schon etwas.",
  } as unknown as typeof BOOKING_REFUSALS,
  hostToo: "<b>Du bist auch Gastgeber:</b> niemand kann dich währenddessen buchen.",
};
const germanTime: MemberTimeSaid = {
  words: {
    ...MEMBER_TIME_WORDS,
    homeLeft: "Bis <when></when> noch <b>{time}</b>",
    partOffer: "Deine {minutes, plural, one {# Mitgliedsminute} other {# Mitgliedsminuten}} + {amount}: {length, plural, one {# Minute} other {# Minuten}}",
    partPrice: "{amount} + {minutes, plural, one {# Min.} other {# Min.}} Mitgliedszeit",
    partChargeMember: "Die {minutes, plural, one {# Minute} other {# Minuten}} Mitgliedszeit",
    requestTitle: "Dein Anruf mit {name}",
    stage: { ...MEMBER_TIME_WORDS.stage, accepted: "Mit deiner Mitgliedschaft gebucht." },
    nothingUsed: "Dafür wurde keine Mitgliedszeit genutzt.",
    paidLabel: "Aus der Mitgliedschaft bezahlt",
    paidWords: "({amount}) {minutes, plural, one {# Minute} other {# Minuten}} Mitgliedszeit",
    callFromYours: "bis zu {upTo}, aus deiner Mitgliedschaft bezahlt",
    link: { ...MEMBER_TIME_WORDS.link, paused: "Meine Mitgliedschaft ansehen oder fortsetzen" },
    state: { ...MEMBER_TIME_WORDS.state, paused: "Deine Mitgliedschaft ist pausiert." },
    ownSaidPaying: "{name}: {day}, {time}, die Zahlung für diesen Monat läuft",
    two: "{second} {first}",
  } as unknown as MemberTimeWords,
  terms: {
    ...MEMBER_TIME_TERMS,
    unusedBack: "Am <when></when> geht ungenutzte Mitgliedszeit auf deine Karte zurück.",
    partCosts: "{minutes, plural, one {# Minute davon ist Mitgliedszeit.} other {# Minuten davon sind Mitgliedszeit.}} Der Rest kostet <b>{price}</b> per Karte.",
    cancelLate: "({price}) Die ganze gebuchte Mitgliedszeit wird genutzt.",
    cancelledLate: { ...MEMBER_TIME_TERMS.cancelledLate, back: "Nach der kostenlosen Frist abgesagt. Die Zeit ist zurück." },
  } as unknown as MemberTimeTerms,
  receipt: {
    ...MEMBER_RECEIPT_WORDS,
    line: { ...MEMBER_RECEIPT_WORDS.line, earnedOwnMonth: "Teil des Monats des Mitglieds · {amount} verdient" },
    nothingUsedCall: "Für diesen Anruf wurde nichts genutzt.",
    setAsideWent: { ...MEMBER_RECEIPT_WORDS.setAsideWent, toYourCard: "Auf deine Karte zurückgezahlt: die zurückgelegten {amount}." },
    usedOfSetAside: "Von den zurückgelegten {booked} genutzt: {charged}.",
    toBeAsked: "Spätestens am <when></when> aus der Mitgliedschaft genutzt: <b>{amount}</b>.",
    notUsed: { ...MEMBER_RECEIPT_WORDS.notUsed, asTime: "Als Zeit zurück in der Mitgliedschaft: {amount}" },
    refundByApp: { ...MEMBER_RECEIPT_WORDS.refundByApp, beingPaidMember: "Von {app} zurückgegeben, auf dem Weg zur Karte des Mitglieds: {amount}" },
  } as unknown as MemberReceiptWords,
  book: germanBook,
  payNow: "Jetzt bezahlen",
  lengths: { ...LENGTH_WORDS, hours: "{hours, plural, one {# Stunde} other {# Stunden}}", minutes: "{minutes, plural, one {# Minute} other {# Minuten}}" } as unknown as typeof LENGTH_WORDS,
  language: "de",
};
const G = memberBookSaid(germanBook, "de");

describe("what stands inside a sentence follows that sentence (a made-up partial German)", () => {
  it("a host with no name to show: \"your host\" is said in the language of each sentence it stands in", () => {
    // Her stand-in as a door hands it over: a function that gives it in the language it is asked for.
    const yourHost: NameIn = (inside) => (inside === "de" ? "deine Gastgeberin" : "your host");
    // The title and "booked at once" have their German; "used" and "cancelPassed" still wait.
    const set: MemberBookSet = {
      ...ENGLISH_MEMBER_BOOK,
      page: translated(MEMBER_BOOK_PAGE, { title: [MEMBER_BOOK_PAGE.title, "Anruf buchen: {host}"] }),
      terms: translated(MEMBER_BOOK_TERMS, { bookedAtOnce: [MEMBER_BOOK_TERMS.bookedAtOnce, "<b>Der Anruf ist sofort gebucht.</b> Zusagen muss {host} nicht."] }),
    };
    const said = memberBookSaid(set, "de");
    const points = (hostName: NameIn) => said.points({ hostName, minutes: 30, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: false, cancelPassed: true }).map(plain);
    expect(said.title(yourHost)).toBe("Anruf buchen: deine Gastgeberin");
    expect(points(yourHost)).toEqual([
      "*Der Anruf ist sofort gebucht.* Zusagen muss deine Gastgeberin nicht.",
      // These two still wait: English whole, with the English stand-in.
      "After the call, your membership time is used for the time your host was in the call during the booked time, never more than these 30 minutes. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.",
      MEMBER_END_NOW_RULE,
      "This call starts sooner than your host's time for free cancelling. Cancelling it uses all the time you booked.",
      `The call must end before your month ends, on ${L}.`,
    ]);
    // Nothing translated at all: every sentence English, and not one German word in it.
    const waiting = memberBookSaid({ ...ENGLISH_MEMBER_BOOK, page: translated(MEMBER_BOOK_PAGE, {}), terms: translated(MEMBER_BOOK_TERMS, {}) }, "de");
    expect(waiting.title(yourHost)).toBe("Book a call with your host");
    expect(waiting.points({ hostName: yourHost, minutes: 30, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: false }).map(plain).join(" ")).not.toContain("Gastgeberin");
    expect(plain(waiting.points({ hostName: yourHost, minutes: 30, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: false })[0])).toBe("*The call is booked at once.* your host does not need to accept it.");
    // A real name is the name in every sentence, and English says what it said.
    expect(points("Maya")[0]).toBe("*Der Anruf ist sofort gebucht.* Zusagen muss Maya nicht.");
    expect(points("Maya")[3]).toBe("This call starts sooner than Maya's time for free cancelling. Cancelling it uses all the time you booked.");
    expect(MEMBER_BOOK_WORDS.title(yourHost)).toBe("Book a call with your host");
  });

  it("a price with member time in it, inside a host's acceptance question and a request's line", () => {
    const parts = { memberMinutes: 10, cardCents: 667 };
    const startsAt = "2026-12-30T18:00:00.000Z";
    const sure = (terms: typeof HOST_REQUEST_TERMS) => plain(acceptSureParts(terms, { minutes: 15, startsAt, price: partPriceInside(parts, germanTime, terms.acceptSure, HOST_REQUEST_TERMS.acceptSure), perHour: null }, "de"));
    const line = (own: typeof HOST_REQUESTS_WORDS) => requestLineSaid(own, 15, partPriceInside(parts, germanTime, own.line, HOST_REQUESTS_WORDS.line), "de");
    // Member time has its German; the question she accepts with and the list's line still wait: wholly English.
    expect(sure(translated(HOST_REQUEST_TERMS, {}))).toBe(`Accept a 15-minute call on <${startsAt}> for 10 min member time + $6.67?`);
    expect(line(translated(HOST_REQUESTS_WORDS, {}))).toBe("15 minutes, 10 min member time + $6.67");
    expect(line(translated(HOST_REQUESTS_WORDS, {}, true))).toBe("‹15 minutes, 10 min member time + $6.67›");
    // Once they are translated, the price inside them is the reader's.
    expect(sure(translated(HOST_REQUEST_TERMS, { acceptSure: [HOST_REQUEST_TERMS.acceptSure, "Für {price} einen Anruf von {minutes, plural, one {# Minute} other {# Minuten}} am <when></when> annehmen?"] }))).toBe(`Für $6.67 + 10 Min. Mitgliedszeit einen Anruf von 15 Minuten am <${startsAt}> annehmen?`);
    expect(line(translated(HOST_REQUESTS_WORDS, { line: [HOST_REQUESTS_WORDS.line, "{price} für {minutes, plural, one {# Minute} other {# Minuten}}"] }))).toBe("$6.67 + 10 Min. Mitgliedszeit für 15 Minuten");
    // Drawn alone it is the reader's at once, and an English reader gets what there always was.
    expect(partPrice(parts, germanTime)).toBe("$6.67 + 10 Min. Mitgliedszeit");
    expect(partPriceInside(parts, ENGLISH_MEMBER_TIME, HOST_REQUEST_TERMS.acceptSure, HOST_REQUEST_TERMS.acceptSure)).toBe("10 min member time + $6.67");
  });

  it("one minute \"is used\", more \"are used\"; \"this 1 minute\", \"these 30 minutes\"", () => {
    const late = (memberMinutes: number) => cancelWords(ENGLISH_CALL, { member: false, outcome: "late_charge", bookedPrice: "$6.67", memberMinutes });
    expect(late(1)).toBe("Cancelling now is past the free period: the full $6.67 is charged, and the 1 minute of member time booked for this call is used. The host may choose to refund you.");
    expect(late(2)).toBe("Cancelling now is past the free period: the full $6.67 is charged, and the 2 minutes of member time booked for this call are used. The host may choose to refund you.");
    expect(late(10)).toBe("Cancelling now is past the free period: the full $6.67 is charged, and the 10 minutes of member time booked for this call are used. The host may choose to refund you.");
    const used = (minutes: number) => plain(MEMBER_BOOK_WORDS.points({ hostName: "Maya", minutes, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: false })[1]);
    expect(used(1)).toBe("After the call, your membership time is used for the time Maya was in the call during the booked time, never more than this 1 minute. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.");
    expect(used(30)).toBe("After the call, your membership time is used for the time Maya was in the call during the booked time, never more than these 30 minutes. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.");
  });
});

describe("a member's booking (plans/171, part 4, piece 4c)", () => {
  it("says in English what it said, word for word", () => {
    const E = memberBookSaid(ENGLISH_MEMBER_BOOK, "en");
    expect(E.title("Maya")).toBe("Book a call with Maya");
    expect(E.paid(30, 1500, 6000)).toBe("Uses 30 minutes of your membership ($15.00 of the $60.00 you have left)");
    expect(E.points({ hostName: "Maya", minutes: 30, heldCents: 6000, freeCancelMinutes: 60, monthEndsAt: later, hostToo: true }).map(plain)).toEqual([
      "*The call is booked at once.* Maya does not need to accept it.",
      'This is your first booking of this month, so the $60.00 that is held on your card is *taken now*, before the call is booked. After that, "Cancel now" is no longer possible for this month.',
      "After the call, your membership time is used for the time Maya was in the call during the booked time, never more than these 30 minutes. *That includes time they spend waiting if you are late or do not join.* If they are late, leave early or do not show up, that time comes back to you.",
      MEMBER_END_NOW_RULE,
      "You can cancel for free until 1 hour before the call starts, and the time goes back to your membership. After that, cancelling uses all the time you booked.",
      `The call must end before your month ends, on ${L}.`,
      "*You are a host too:* nobody can book you during this call, and you can no longer accept requests for that time.",
    ]);
    expect(plain(E.points({ hostName: "Maya", minutes: 30, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: false, cancelPassed: true })[3])).toBe("This call starts sooner than Maya's time for free cancelling. Cancelling it uses all the time you booked.");
    // The old form, which the check scripts read, is the same object.
    expect(MEMBER_BOOK_WORDS.booked).toBe("Your call is booked.");
    expect(MEMBER_BOOK_WORDS.finish).toBe("Finish booking");
  });

  it("the rule of \"End call now\" a member agrees to is the one the rules keep", () => {
    expect(MEMBER_BOOK_TERMS.endNow).toBe(MEMBER_END_NOW_RULE);
  });

  it("fills a translated sentence in the order the translation has", () => {
    expect(G.title("Maya")).toBe("Mit Maya einen Anruf buchen");
    expect(G.paid(30, 1500, 6000)).toBe("Von den $60.00, die du noch hast, $15.00: 30 Minuten deiner Mitgliedschaft");
    const points = G.points({ hostName: "Maya", minutes: 30, heldCents: null, freeCancelMinutes: 60, monthEndsAt: later, hostToo: true }).map(plain);
    expect(points[0]).toBe("Maya muss nicht zusagen. *Der Anruf ist sofort gebucht.*");
    expect(points[3]).toBe("Bis 1 Stunde vor dem Anruf ist Absagen kostenlos.");
    expect(points[4]).toBe(`Bis ${L} muss der Anruf enden: dann endet dein Monat.`);
    expect(points[5]).toBe("*Du bist auch Gastgeber:* niemand kann dich währenddessen buchen.");
  });

  it("says the English reason a booking keeps in the reader's language, and keeps what is saved as it is", () => {
    // A reason that is one of the sentences, to the letter.
    expect(G.reason(MEMBER_BOOK_PAGE.ended.membershipGone)).toBe("Aus deiner Mitgliedschaft konnte nicht mehr gebucht werden.");
    expect(G.reason(MEMBER_BOOK_REFUSALS.pastMonth)).toBe("Ein Anruf mit deiner Mitgliedschaft muss enden, bevor dein bezahlter Monat endet.");
    // The two with a number in them, as the booking step writes them down.
    expect(G.reason(refused.tooSoon("Hana", 90).message)).toBe("Bis 1 Stunde 30 Minuten vorher nimmt Hana Anfragen an: diese Zeit beginnt zu bald.");
    expect(G.reason(refused.takenThen().message)).toMatch(/^Innerhalb von \d+ Minuten um diese Zeit hast du schon etwas\.$/);
    expect(G.reason(paidButTooSoon(refused.tooSoon("Hana", 2880))!)).toBe("Diese Zeit beginnt zu bald: bis 2 Tage vorher nimmt Hana Anfragen an. Die Zahlung für deinen Monat ist durchgegangen.");
    // A sentence that still waits for its translation, and a text nobody knows, are shown as they were kept.
    expect(G.reason(MEMBER_BOOK_PAGE.ended.paidButTimeGone)).toBe(MEMBER_BOOK_PAGE.ended.paidButTimeGone);
    expect(G.reason("Something nobody wrote down as a sentence.")).toBe("Something nobody wrote down as a sentence.");
    expect(G.reason("This time starts too soon. Hana takes requests until 3 weeks before a time. Please choose a later one.")).toBe("This time starts too soon. Hana takes requests until 3 weeks before a time. Please choose a later one.");
  });

  it("in English, every reason a booking can keep reads back as itself", () => {
    const all = [...sentencesOf(MEMBER_BOOK_PAGE), ...sentencesOf(MEMBER_BOOK_REFUSALS)].map((one) => one.english).filter((text) => !text.includes("{"));
    expect(all.length).toBeGreaterThan(20);
    for (const text of all) expect(bookReasonSaid(ENGLISH_MEMBER_BOOK, text, "en")).toBe(text);
    for (const minutes of [10, 45, 60, 90, 240, 1440, 2880]) {
      const error = refused.tooSoon("Jordan Lee", minutes);
      expect(bookReasonSaid(ENGLISH_MEMBER_BOOK, error.message, "en")).toBe(error.message);
      const paid = paidButTooSoon(error)!;
      expect(paid).toBe(`Your month's payment went through. ${error.message}`);
      expect(bookReasonSaid(ENGLISH_MEMBER_BOOK, paid, "en")).toBe(paid);
    }
    expect(paidButTooSoon(new BookingError(BOOKING_REFUSALS.noLongerOpen))).toBeNull();
  });
});

describe("member time on the screens it shares (plans/171, part 4, piece 4c)", () => {
  it("writes member time inside a sentence in that sentence's language", () => {
    expect(memberTimeIn(germanTime, 150, germanTime.words.homeLeft, MEMBER_TIME_WORDS.homeLeft)).toBe("2 Stunden 30 Minuten");
    // A sentence that still waits for its translation is handed out marked as English: the time inside it stays English.
    expect(memberTimeIn(germanTime, 150, `‹${MEMBER_TIME_WORDS.pageLeft}›`, MEMBER_TIME_WORDS.pageLeft)).toBe("2 hours 30 minutes");
    expect(memberTimeIn(ENGLISH_MEMBER_TIME, 45, MEMBER_TIME_WORDS.homeLeft, MEMBER_TIME_WORDS.homeLeft)).toBe("45 minutes");
    expect(twoSaid(ENGLISH_MEMBER_TIME, "One.", "Two.")).toBe("One. Two.");
    expect(twoSaid(germanTime, "Eins.", "Zwei.")).toBe("Zwei. Eins.");
  });

  it("names where an amount of a member's call went", () => {
    expect(wentWhere(undefined, true)).toBe("asTime");
    expect([wentWhere({ status: "done" }, true), wentWhere({ status: "done" }, false)]).toEqual(["toYourCard", "toMembersCard"]);
    expect([wentWhere({ status: "pending" }, true), wentWhere({ status: "failed" }, false)]).toEqual(["beingPaidYou", "beingPaidMember"]);
    expect([wentWhere({ status: "done", byHand: "paid" }, true), wentWhere({ status: "done", byHand: "paid" }, false)]).toEqual(["anotherWayYou", "anotherWayMember"]);
    expect(wentWhere({ status: "done", byHand: "not_owed" }, false)).toBe("notOwed");
  });

  it("the two parts of a call with member time and the rest by card", () => {
    const parts = { lengthMinutes: 15, memberMinutes: 10, cardCents: 667 };
    expect(partOfferLine(parts)).toBe("15 minutes: your 10 member minutes + $6.67");
    expect(partOfferLine(parts, germanTime)).toBe("Deine 10 Mitgliedsminuten + $6.67: 15 Minuten");
    expect(partPrice(parts)).toBe("10 min member time + $6.67");
    expect(partPrice(parts, germanTime)).toBe("$6.67 + 10 Min. Mitgliedszeit");
    const member = { id: "member", extensionId: "e", coversFrom: new Date("2026-12-01T10:00:00.000Z"), coversUntil: new Date("2026-12-01T10:10:00.000Z") };
    expect(partChargeLabel(member, "member")).toBe("The 10 minutes of member time");
    expect(partChargeLabel(member, "member", germanTime)).toBe("Die 10 Minuten Mitgliedszeit");
  });

  it("the page of a member's booking", () => {
    const said: RequestSaid = { ...ENGLISH_REQUEST, member: germanTime };
    const booking = { source: "member", stage: "accepted", endedReason: null, lengthMinutes: 30, totalCents: 2000, freeCancelMinutes: 60 } as unknown as Parameters<typeof stageWords>[0];
    expect(requestTitle(booking, "customer", "Maya", said)).toBe("Dein Anruf mit Maya");
    expect(requestTitle(booking, "host", "Sam", said)).toBe("Call with Sam");
    expect(stageWords(booking, "customer", said)).toBe("Mit deiner Mitgliedschaft gebucht.");
    expect(requestPrice(booking, "customer", said)).toEqual({ label: "Aus der Mitgliedschaft bezahlt", words: "($20.00) 30 Minuten Mitgliedszeit" });
    // The reason a booking keeps is looked up, and the sentence after it follows in the order the language has.
    const ended = { ...booking, stage: "ran_out", endedReason: MEMBER_BOOK_PAGE.ended.membershipGone };
    expect(endedWords(ended, "customer", said)).toBe("Dafür wurde keine Mitgliedszeit genutzt. Aus deiner Mitgliedschaft konnte nicht mehr gebucht werden.");
    expect(endedWords(ended, "customer")).toBe("Your membership could no longer be booked from. No membership time was used for it.");
    // A request with member time that ended because another one of his was waiting keeps that refusal as its reason:
    // said inside "Reason: ….", in that sentence's language.
    const part = { ...booking, source: "booked", stage: "ran_out", endedReason: MEMBER_BOOK_REFUSALS.partOneAtATime };
    expect(endedWords(part, "customer")).toBe("Reason: You already have a request that uses your member time. Wait for its answer first.");
    const translated: RequestSaid = { ...ENGLISH_REQUEST, refusals: { ...ENGLISH_REQUEST.refusals, reason: { ...ENGLISH_REQUEST.refusals.reason, other: "Grund: {reason}." } } as unknown as RequestSaid["refusals"], member: { ...germanTime, book: { ...germanBook, refusals: { ...germanBook.refusals, partOneAtATime: "Du hast schon eine Anfrage mit Mitgliedszeit." } as unknown as MemberBookRefusals } }, language: "de" };
    expect(endedWords(part, "customer", translated)).toBe("Grund: Du hast schon eine Anfrage mit Mitgliedszeit.");
    // While "Reason: …" itself still waits for its translation, the reason inside it stays as it was kept.
    expect(endedWords(part, "customer", { ...translated, refusals: { ...translated.refusals, reason: { ...translated.refusals.reason, other: `‹${ENGLISH_REQUEST.refusals.reason.other}›` } } as unknown as RequestSaid["refusals"] })).toBe("‹Reason: You already have a request that uses your member time. Wait for its answer first.›");
    // Member time that was gone at her yes (plans/169, rule 7).
    const gone = { ...booking, source: "booked", stage: "passed_over", endedReason: PASSED_OVER.memberTime };
    expect([stageWords(gone, "customer"), stageWords(gone, "host")]).toEqual(["Your member time for this request was no longer there.", "This request could no longer be accepted."]);
  });

  it("the page of a call paid with member time", () => {
    const said: CallSaid = { ...ENGLISH_CALL, member: germanTime };
    expect(paidHowWords(said, { kind: "member_call", role: "customer", pricePer15: null, upTo: "$40.00" })).toBe("bis zu $40.00, aus deiner Mitgliedschaft bezahlt");
    expect(paidHowWords(ENGLISH_CALL, { kind: "member_call", role: "host", pricePer15: null, upTo: "$40.00" })).toBe("paid from the customer's membership, up to $40.00");
    expect(paidHowWords(ENGLISH_CALL, { kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$6.67", memberMinutes: 10 })).toBe("10 min member time + up to $6.67");
    const points = payPoints(said, { minutes: 15, bookedPrice: "$6.67", cancelRule: "…", memberMinutes: 10 }).map(plain);
    expect(points).toContain("10 Minuten davon sind Mitgliedszeit. Der Rest kostet *$6.67* per Karte.");
    expect(payPoints(ENGLISH_CALL, { minutes: 15, bookedPrice: "$6.67", cancelRule: "…", memberMinutes: 10 }).map(plain)).toEqual(
      expect.arrayContaining(["10 minutes of this call are from your member time. The rest costs *$6.67* by card.", "A late cancellation also uses your 10 minutes of member time."]),
    );
    expect(cancelWords(said, { member: true, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("($40.00) Die ganze gebuchte Mitgliedszeit wird genutzt.");
    expect(cancelWords(ENGLISH_CALL, { member: false, outcome: "late_charge", bookedPrice: "$6.67", memberMinutes: 10 })).toBe(
      "Cancelling now is past the free period: the full $6.67 is charged, and the 10 minutes of member time booked for this call are used. The host may choose to refund you.",
    );
    expect(cancelledWords(said, { member: true, outcome: "late_charge", memberMoney: "free" })).toBe("Nach der kostenlosen Frist abgesagt. Die Zeit ist zurück.");
    expect(cancelledWords(ENGLISH_CALL, { member: true, outcome: "free", memberMoney: "card" })).toBe("The call was cancelled. What was set aside for it from the membership will be paid back to the card.");
    // A page that hands no member sentences says English.
    expect(cancelledWords({ ...ENGLISH_CALL, member: undefined }, { member: true, outcome: "free", memberMoney: "used" })).toBe("The call was cancelled, so all the membership time booked for it is used.");
  });

  it("the receipt of a call paid with member time", () => {
    const payment = { id: "p1", kind: "member_call", status: "charged", needsReview: false, reviewReason: null, flaggedAfterCharge: false, disputeOpen: false, pricePer15Cents: 2000, bookedCents: 4000, chargedCents: 2500, chargeReason: "attendance", refundedCents: 0, recordCents: null, loweredBy: null, frozenHostSeconds: 1800, frozenTogetherSeconds: 1500, transferStatus: "due", transferDueAt: later, unpaidAt: null, originalFeeCents: 196, originalHostShareCents: 2304, payAfter: false, coversFrom: new Date("2026-11-21T16:00:00.000Z"), coversUntil: new Date("2026-11-21T16:30:00.000Z") } as unknown as Payment;
    const input = (over: Partial<ReceiptInput> = {}, pay: Partial<Payment> = {}): ReceiptInput => ({ payment: { ...payment, ...pay } as Payment, role: "customer", refunds: [], toCard: [], monthFrozen: false, memberCall: true, billing: "host", addedMinutes: null, waiting: null, split: { feeCents: 196, hostShareCents: 2304 }, ...over });
    const said: ReceiptSaid = { ...ENGLISH_RECEIPT, member: germanTime, language: "de" };
    const rowOf = (words: ReturnType<typeof receiptWords>, label: string) => plain(words.rows.find((row) => row.label === label)?.value ?? []);

    const used = receiptWords(input(), said);
    expect(used.headline).toBe("Von den zurückgelegten $40.00 genutzt: $25.00.");
    expect(rowOf(used, "Not used")).toBe("Als Zeit zurück in der Mitgliedschaft: $15.00");
    expect(receiptWords(input()).headline).toBe("Used $25.00 of the $40.00 set aside from the membership.");
    expect(rowOf(receiptWords(input()), "Not used")).toBe("$15.00: it was returned to the membership as time");

    const none = input({ toCard: [{ sourceKey: "callreturn:p1", amountCents: 4000, status: "done" }] }, { status: "closed_uncharged", chargedCents: null });
    expect(receiptWords(none, said).headline).toBe("Auf deine Karte zurückgezahlt: die zurückgelegten $40.00. Für diesen Anruf wurde nichts genutzt.");
    expect(receiptWords(none).headline).toBe("Nothing was used from the membership for this call. The $40.00 set aside was paid back to your card.");
    expect(receiptWords({ ...none, role: "host" }).headline).toBe("Nothing was used from the membership for this call. The $40.00 set aside was paid back to the member's card.");

    const waiting = input({ waiting: { cents: 1500, takeAt: later, decided: false, askedFor: true } }, { status: "held", chargedCents: null });
    expect(plain(receiptWords(waiting, said).toBe ?? [])).toBe(`Spätestens am ${L} aus der Mitgliedschaft genutzt: *$15.00*.`);
    expect(plain(receiptWords(waiting).toBe ?? [])).toBe(`To be used from the membership: *$15.00*, at the latest on ${L}, or sooner when the host answers the refund request (the amount can then be lower).`);

    const back = input({ role: "host", refunds: [{ id: "r1", amountCents: 500, status: "done", decidedAs: "admin" }], toCard: [{ sourceKey: "giveback:r1", amountCents: 500, status: "pending" }] }, { refundedCents: 500 });
    expect(receiptWords(back, said).refunds[0].words).toBe(`Von ${APP_NAME} zurückgegeben, auf dem Weg zur Karte des Mitglieds: $5.00`);
    expect(receiptWords(back).refunds[0].words).toBe(`$5.00 given back by ${APP_NAME}: being paid back to the member's card`);
    // The founder's own view stays English, whatever is handed.
    expect(receiptWords({ ...back, role: "admin" }, said).refunds[0].words).toBe(`$5.00 given back by ${APP_NAME}: being paid back to the member's card`);
    // Without member sentences, a receipt of member time is English, whole.
    expect(receiptWords(input(), { ...said, member: undefined }).headline).toBe("Used $25.00 of the $40.00 set aside from the membership.");

    // The one line about the call's money, for a host whose member's month was charged in her own name.
    const own = { payment: { ...payment, originalFeeCents: 0, originalHostShareCents: 0 }, hostShareCents: 0, monthFrozen: false };
    const other = { payment: { ...payment, kind: "card" }, hostShareCents: 2304, monthFrozen: false };
    expect(moneyLine({ role: "host", payments: [own, other] }, said)?.words).toBe("Teil des Monats des Mitglieds · $23.04 verdient");
    expect(moneyLine({ role: "host", payments: [own, other] })?.words).toBe("You earned $23.04 · Part of the member's month");
    expect(moneyLine({ role: "host", payments: [own] })?.words).toBe("Part of the member's month");
  });

  it("a host's page, for someone with a membership with her", () => {
    expect(membershipStateWords("joining")).toBe("You are at the card step: you are a member once your card is entered.");
    expect(membershipStateWords("paused", germanTime)).toBe("Deine Mitgliedschaft ist pausiert.");
    expect(["joining", "unpaid", "paused", "active", "see"].map((status) => membershipLinkWords(status as "see"))).toEqual(["Go to the card step", "Pay now", "See my membership, or resume it", "Manage membership", "See my membership"]);
    expect(membershipLinkWords("paused", germanTime)).toBe("Meine Mitgliedschaft ansehen oder fortsetzen");
    // "Pay now" stands once, in the area "membership": read from there.
    expect(membershipLinkWords("unpaid", germanTime)).toBe("Jetzt bezahlen");
    expect(MEMBER_TIME_WORDS.link).not.toHaveProperty("unpaid");
    expect(memberUnusedBack(later)).toEqual(["Membership time you have not used by ", { time: later.toISOString() }, " goes back to your card."]);
    expect(memberUnusedBack(later, germanTime)).toEqual(["Am ", { time: later.toISOString() }, " geht ungenutzte Mitgliedszeit auf deine Karte zurück."]);
  });

  it("a member's booking on the calendar, while its month is being paid: the server's own two sentences", () => {
    const ask = { standing: null, words: "this month's payment is being taken; open it to finish the booking" };
    const values = { day: "Friday, November 20", time: "2:00 PM", name: "Maya" };
    // What the calendar glued before, which a server from before still gets.
    expect(ownLineSaid(HOME_CALENDAR_WORDS, ask)).toBe("My request: this month's payment is being taken; open it to finish the booking");
    expect(ownBlockSaid(HOME_CALENDAR_WORDS, ask, values, "en")).toBe("Friday, November 20, 2:00 PM, I asked Maya for a call, this month's payment is being taken; open it to finish the booking");
    // The same two as whole sentences of the area.
    const english = { ...ask, line: MEMBER_TIME_WORDS.ownLinePaying, said: MEMBER_TIME_WORDS.ownSaidPaying };
    expect(ownLineSaid(HOME_CALENDAR_WORDS, english)).toBe(ownLineSaid(HOME_CALENDAR_WORDS, ask));
    expect(ownBlockSaid(HOME_CALENDAR_WORDS, english, values, "en")).toBe(ownBlockSaid(HOME_CALENDAR_WORDS, ask, values, "en"));
    // And in another order.
    expect(ownBlockSaid(HOME_CALENDAR_WORDS, { ...ask, line: "Meine Anfrage", said: germanTime.words.ownSaidPaying }, values, "de")).toBe("Maya: Friday, November 20, 2:00 PM, die Zahlung für diesen Monat läuft");
    // A standing with a name keeps its own sentence.
    expect(ownLineSaid(HOME_CALENDAR_WORDS, { standing: "waiting", words: "x", line: "never said" })).toBe(HOME_CALENDAR_WORDS.ownLine.waiting);
  });
});

describe("where the sentences of piece 4c stand", () => {
  const here = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const all = (area: unknown) => sentencesOf(area).map((one) => one.english);

  it("seven areas, listed together after the areas that were there before", () => {
    const mine = ["member-book", "member-book-terms", "member-book-refusals", "member-time", "member-time-terms", "member-receipt", "member-book-app"];
    const names = Object.keys(AREAS);
    const first = names.indexOf("member-book");
    expect(names.slice(first, first + mine.length)).toEqual(mine);
    expect(first).toBeGreaterThan(names.indexOf("diary-news"));
    expect(AREAS["member-book"]).toBe(MEMBER_BOOK_PAGE);
    expect(AREAS["member-book-terms"]).toBe(MEMBER_BOOK_TERMS);
    expect(AREAS["member-book-refusals"]).toBe(MEMBER_BOOK_REFUSALS);
    expect(AREAS["member-time"]).toBe(MEMBER_TIME_WORDS);
    expect(AREAS["member-time-terms"]).toBe(MEMBER_TIME_TERMS);
    expect(AREAS["member-receipt"]).toBe(MEMBER_RECEIPT_WORDS);
    expect(AREAS["member-book-app"]).toBe(MEMBER_BOOK_APP_WORDS);
  });

  it("the phone apps carry only their own three lines, which name no membership", () => {
    const apps = here("../../../mobile/src/lib/words.ts");
    expect(apps).toContain('"member-book-app": MEMBER_BOOK_APP_WORDS');
    for (const area of ["member-book", "member-book-terms", "member-book-refusals", "member-time", "member-time-terms", "member-receipt"]) expect(apps, area).not.toContain(`"${area}":`);
    expect(apps).not.toMatch(/lib\/membership\//);
    expect(all(MEMBER_BOOK_APP_WORDS)).toEqual(["My booking", "Open my booking", "Your booking may or may not have been made. Try again to find out: it is never made twice, and it is made exactly as shown here."]);
    for (const sentence of all(MEMBER_BOOK_APP_WORDS)) expect(sentence).not.toMatch(/member/i);
    // The door answers in the asker's language.
    expect(here("../../app/api/app/hosts/[handle]/member-book/route.ts")).toContain("asked.language");
  });

  it("no sentence of these areas is about a project, a contribution, a diary or a tip", () => {
    const said = [MEMBER_BOOK_PAGE, MEMBER_BOOK_TERMS, MEMBER_BOOK_REFUSALS, MEMBER_TIME_WORDS, MEMBER_TIME_TERMS, MEMBER_RECEIPT_WORDS, MEMBER_BOOK_APP_WORDS].flatMap(all);
    expect(said.length).toBeGreaterThan(150);
    for (const sentence of said) expect(sentence).not.toMatch(/project|contribut|diary|\btips?\b|gift/i);
  });

  it("a counted thing is written with its plural forms, never by a number alone", () => {
    const said = [MEMBER_BOOK_PAGE, MEMBER_BOOK_TERMS, MEMBER_BOOK_REFUSALS, MEMBER_TIME_WORDS, MEMBER_TIME_TERMS, MEMBER_RECEIPT_WORDS].flatMap(all);
    for (const sentence of said) {
      expect(sentence, sentence).not.toMatch(/=\d/);
      expect(sentence, sentence).not.toMatch(/\{(minutes|hours|days|length)\} (minutes?|hours?|days?)/);
    }
  });

  it("no refusal of a member's booking stands in another area of refusals", () => {
    const mine = new Set(all(MEMBER_BOOK_REFUSALS));
    expect(mine.size).toBe(14);
    for (const [name, area] of Object.entries(AREAS)) {
      if (!name.endsWith("-refusals") || name === "member-book-refusals") continue;
      for (const sentence of all(area)) expect(mine.has(sentence), `${name}: ${sentence}`).toBe(false);
    }
  });
});

describe("a member's booking in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  it("what a call uses and what is held are written in the month's money; US dollars read as before", () => {
    const E = memberBookSaid(ENGLISH_MEMBER_BOOK, "en");
    expect(E.paid(30, 1500, 6000, "aud")).toBe("Uses 30 minutes of your membership (A$15.00 of the A$60.00 you have left)");
    expect(E.paid(30, 1500, 6000, "usd")).toBe(E.paid(30, 1500, 6000));
    const first = { hostName: "Maya", minutes: 30, heldCents: 6000, freeCancelMinutes: 60, monthEndsAt: later, hostToo: true };
    expect(plain(E.points({ ...first, currency: "aud" })[1])).toContain("so the A$60.00 that is held on your card is *taken now*");
    expect(plain(E.points({ ...first, currency: "usd" })[1])).toBe(plain(E.points(first)[1]));
    expect(plain(E.points(first)[1])).toContain("so the $60.00 that is held on your card is *taken now*");
  });
});
