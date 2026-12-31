import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// The sentences write money with a helper whose file also reads the database: these tests need no database.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { cancelQuestion, REQUEST_PAGE_WORDS } from "@/lib/home/request-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { ENGLISH_NOW } from "./now-words";
import { onwardFrom } from "./request-onward";
import { BOOKING_REFUSALS } from "./refusal-words";
import { REQUEST_REFUSALS } from "./request-refusals";
import { COULD_NOT_GO_AHEAD, endedWords, ENGLISH_REQUEST, KNOWN_REASONS, REQUEST_WORDS, requestPrice, requestTitle, stageWords, type RequestSaid } from "./request-words";
import { AFTER_CALL_MINUTES, HOST_AWAY, NOT_ANSWERED, PASSED_OVER, TIME_TAKEN } from "./rules";

/**
 * The page of one request (plans/171, piece 2i; the areas "request" and "request-refusals"): in English word for
 * word what the website and the apps said before the move, and in another language whole sentences that may order
 * their blanks their own way.
 */
const asked = { source: "customer", stage: "waiting", endedReason: null as string | null, keptTimeId: null as string | null, totalCents: 2000, lengthMinutes: 30 };

describe("the request's page, in English as before", () => {
  it("the page's own sentences", () => {
    expect(REQUEST_PAGE_WORDS).toEqual({
      pageTitle: "My request",
      backHome: "← Home",
      title: "Call request to {host}",
      titleNoName: "A request for a call",
      noLongerAvailable: "This request is no longer available.",
      noLength: "no fixed length",
      noLengthInBrackets: "(no fixed length)",
      stage: {
        waiting: "Sent. Waiting for the host's answer.",
        accepted: "Accepted. Your call is booked.",
        declined: "The host could not take this request.",
        passed_over: "The host is no longer available at that time.",
        ran_out: "This request ended without an answer.",
        taken_back: "You cancelled this request.",
        cancelled: "This call was cancelled.",
      },
      nowPassedOver: "The host is no longer available.",
      proposed: "The host proposed another time.",
      keptOver: "The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.",
      cardTooLate: "The time to enter a card for this request has passed. Nothing was sent.",
      cardStillNeeded: "This request has not been sent yet. It still needs your card.",
      keptNotBooked: "This call was not booked.",
      hearBy: "You will hear by",
      takeBack: "Cancel request",
      takeBackAskTitle: "Cancel this request?",
      takeBackAsk: "Are you sure you want to cancel this request with {host}? Cancelling this request is free.",
      takeBackAskNobody: "Are you sure you want to cancel this request with this person? Cancelling this request is free.",
      takeBackYes: "Cancel request",
      takeBackNo: "Keep it",
      takeBackSure: "The host will no longer be able to accept it. This cannot be undone.",
      takenBack: "Your request was cancelled. Nothing was held or charged.",
      cardTitle: "My card",
      cardButton: "Request to book",
      keptCardButton: "Save card and book the call",
      cardNotLoaded: "The card form could not be loaded just now. Nothing was sent and nothing is held.",
      cardReload: "Reload this page in a moment, or <again>choose the time again</again>. An unfinished request disappears by itself.",
      chooseAgain: "Choose the time again",
      cardGivenUp: "You closed the card form before a card was saved. Nothing was sent.",
      cardNotSaved: "Your card could not be saved. Nothing was sent. Please try again, or try another card.",
      cardNotConfirmed: "Your card could not be confirmed yet. Please try again in a moment.",
      cardNotConfirmedWeb: "Your card could not be confirmed yet. Please reload the page in a moment.",
      cardSaving: "Saving your card…",
      cardCheckAgain: "Check again",
      thisHost: "This host",
      app: {
        notFound: "Not found",
        notYours: "There is no request here, or it is not yours.",
        openTheirPage: "{name}: open their page",
        labelled: "{label}: {words}",
      },
      host: {
        title: "Request from {name}",
        answerBy: "Answer by",
        stage: {
          waiting: "Waiting for my answer.",
          accepted: "You accepted. The call is booked.",
          declined: "You declined this request.",
          passed_over: "You accepted another request for that time.",
          ran_out: "This request ended because it was not answered in time.",
          taken_back: "The customer cancelled this request.",
          cancelled: "This call was cancelled.",
        },
        ownCall: "A call you booked yourself took this time.",
        proposed: "You proposed another time.",
        ended: "This request has ended.",
        keptBooked: "They booked the time you kept for them. The call is booked.",
        proposedBooked: "They booked a time you proposed. The call is booked.",
      },
    });
  });

  it("the heading, for each of the two", () => {
    expect(requestTitle(asked, "customer", "Maya")).toBe("Call request to Maya");
    expect(requestTitle(asked, "host", "Sam")).toBe("Request from Sam");
    // A member's booking (the area "member-time": plans/171, part 4, piece 4c).
    expect(requestTitle({ ...asked, source: "member" }, "customer", "Maya")).toBe("Your call with Maya");
    expect(requestTitle({ ...asked, source: "member" }, "host", "Sam")).toBe("Call with Sam");
  });

  it("where the request stands, at every stage, for its customer and for its host", () => {
    const customer = (over: object) => stageWords({ ...asked, ...over }, "customer");
    const host = (over: object) => stageWords({ ...asked, ...over }, "host");
    expect(customer({ stage: "card" })).toBe("");
    expect(customer({})).toBe("Sent. Waiting for the host's answer.");
    expect(customer({ stage: "accepted" })).toBe("Accepted. Your call is booked.");
    expect(customer({ stage: "declined", endedReason: "declined by the host" })).toBe("The host could not take this request.");
    expect(customer({ stage: "passed_over", endedReason: PASSED_OVER.anotherRequest })).toBe("The host is no longer available at that time.");
    expect(customer({ stage: "passed_over", endedReason: PASSED_OVER.ownCall })).toBe("The host is no longer available at that time.");
    expect(customer({ stage: "declined", endedReason: TIME_TAKEN })).toBe("The host is no longer available at that time.");
    expect(customer({ source: "now", stage: "passed_over", endedReason: PASSED_OVER.taken })).toBe("The host is no longer available.");
    expect(customer({ stage: "passed_over", endedReason: PASSED_OVER.proposed })).toBe("The host proposed another time.");
    expect(customer({ stage: "passed_over", endedReason: PASSED_OVER.memberTime })).toBe("Your member time for this request was no longer there.");
    expect(customer({ stage: "ran_out", endedReason: NOT_ANSWERED })).toBe("This request ended without an answer.");
    expect(customer({ stage: "taken_back" })).toBe("You cancelled this request.");
    expect(customer({ stage: "cancelled" })).toBe("This call was cancelled.");
    expect(customer({ stage: "card", keptTimeId: "k", keptOver: true })).toBe("The host is no longer keeping this time, so this request cannot be completed. Nothing was held or charged.");
    // A stage this list does not know is shown as the database names it, as before.
    expect(customer({ stage: "paying" })).toBe("paying");

    expect(host({})).toBe("Waiting for my answer.");
    expect(host({ stage: "accepted" })).toBe("You accepted. The call is booked.");
    expect(host({ stage: "declined" })).toBe("You declined this request.");
    expect(host({ stage: "passed_over", endedReason: PASSED_OVER.anotherRequest })).toBe("You accepted another request for that time.");
    expect(host({ stage: "passed_over", endedReason: PASSED_OVER.ownCall })).toBe("A call you booked yourself took this time.");
    expect(host({ stage: "passed_over", endedReason: PASSED_OVER.proposed })).toBe("You proposed another time.");
    expect(host({ stage: "passed_over", endedReason: PASSED_OVER.memberTime })).toBe("This request could no longer be accepted.");
    expect(host({ stage: "ran_out", endedReason: NOT_ANSWERED })).toBe("This request ended because it was not answered in time.");
    expect(host({ stage: "ran_out", endedReason: COULD_NOT_GO_AHEAD })).toBe("This request has ended.");
    expect(host({ stage: "declined", endedReason: HOST_AWAY })).toBe("This request has ended.");
    expect(host({ stage: "taken_back" })).toBe("The customer cancelled this request.");
    expect(host({ stage: "cancelled" })).toBe("This call was cancelled.");
    expect(host({ stage: "accepted", keptTimeId: "k" })).toBe("They booked the time you kept for them. The call is booked.");
    expect(host({ stage: "accepted", keptTimeId: "k", keptProposed: true })).toBe("They booked a time you proposed. The call is booked.");
    expect(host({ stage: "card" })).toBe("card");
  });

  it("a member's booking says what it said (the area \"member-time\": plans/171, part 4, piece 4c)", () => {
    const member = { ...asked, source: "member" };
    expect(stageWords({ ...member, stage: "paying" }, "customer")).toBe("We are taking this month's payment. Your call is booked as soon as that is done.");
    expect(stageWords({ ...member, stage: "accepted" }, "customer")).toBe("Booked with your membership.");
    expect(stageWords({ ...member, stage: "ran_out" }, "customer")).toBe("This call was not booked.");
    expect(stageWords({ ...member, stage: "accepted" }, "host")).toBe("Booked by a member of yours. There is nothing for you to accept.");
    expect(stageWords({ ...member, stage: "cancelled" }, "host")).toBe("This call was cancelled.");
    expect(endedWords({ ...member, stage: "ran_out", endedReason: "The month's payment did not go through." }, "customer")).toBe("The month's payment did not go through. No membership time was used for it.");
    expect(requestPrice(member, "customer")).toEqual({ label: "Paid from the membership", words: "30 minutes of membership time ($20.00)" });
  });

  it("why a request ended before an answer: each kept reason as its sentence, to the letter what the page glued before", () => {
    const why = (endedReason: string) => endedWords({ ...asked, stage: "ran_out", endedReason }, "customer");
    // What the page said before: "Reason: " and the kept reason, with one full stop.
    const before = (endedReason: string) => `Reason: ${endedReason.replace(/\.$/, "")}.`;
    for (const reason of KNOWN_REASONS) expect(why(reason), reason).toBe(before(reason));
    expect(why("the card was not entered in time")).toBe("Reason: the card was not entered in time.");
    const ownTaken = `you already have a request or a call at that time, or within ${AFTER_CALL_MINUTES} minutes of it`;
    expect(why(ownTaken)).toBe(before(ownTaken));
    // A reason the list does not know (what booking refused the sending with) is shown as it was kept.
    expect(why("This time is no longer open.")).toBe("Reason: This time is no longer open.");
    // Nothing is added for the host, for a request that did not run out, or when her time was taken (plans/135).
    expect(endedWords({ ...asked, stage: "ran_out", endedReason: NOT_ANSWERED }, "host")).toBeNull();
    expect(endedWords({ ...asked, stage: "declined", endedReason: "declined by the host" }, "customer")).toBeNull();
    expect(why(TIME_TAKEN)).toBeNull();
  });

  it("every reason the list knows is one the code really writes", () => {
    // Read from the code of booking and of blocking, wherever in it a reason is written; not from the list itself.
    const files = [...readdirSync(__dirname).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && !file.startsWith("request-")).map((file) => path.join(__dirname, file)), path.resolve(__dirname, "../safety/blocks.ts")];
    const written = files.map((file) => readFileSync(file, "utf8")).join("\n");
    for (const reason of KNOWN_REASONS) expect(written.includes(`"${reason}"`), reason).toBe(true);
    expect(written).toContain("`you already have a request or a call at that time, or within ${AFTER_CALL_MINUTES} minutes of it`");
    expect(KNOWN_REASONS.length).toBe(Object.keys(REQUEST_REFUSALS.reason).length - 2);
  });

  it("the price line", () => {
    expect(requestPrice(asked, "customer")).toEqual({ label: "Price", words: "$20.00" });
    expect(requestPrice({ ...asked, totalCents: 0 }, "host")).toEqual({ label: "Price", words: "Free" });
  });

  it("\"Cancel request\" and its question", () => {
    expect(cancelQuestion(REQUEST_PAGE_WORDS, "Maya Chen", "en")).toEqual({ label: "Cancel request", title: "Cancel this request?", words: "Are you sure you want to cancel this request with Maya Chen? Cancelling this request is free.", yes: "Cancel request", no: "Keep it" });
    for (const nobody of [undefined, null, ""]) expect(cancelQuestion(REQUEST_PAGE_WORDS, nobody, "en").words).toBe("Are you sure you want to cancel this request with this person? Cancelling this request is free.");
  });

  it("what a step is refused with", () => {
    expect(REQUEST_REFUSALS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(REQUEST_REFUSALS.cardNotNeeded).toBe("This request does not need a card any more.");
    expect(BOOKING_REFUSALS.cardCheckFailed).toBe("Could not check your card. Please try again.");
    expect("cardNotChecked" in REQUEST_REFUSALS).toBe(false);
  });

  it("the old form of each, for the screens that are not moved yet, says the same", () => {
    expect(REQUEST_WORDS.hearBy("customer")).toBe("You will hear by");
    expect(REQUEST_WORDS.hearBy("host")).toBe("Answer by");
    expect(REQUEST_WORDS.takeBackAsk("Maya")).toBe("Are you sure you want to cancel this request with Maya? Cancelling this request is free.");
    expect(REQUEST_WORDS.sent).toBe("Your request was sent.");
    expect(REQUEST_WORDS.sentLater).toBe("Your request was sent. You will get an email when the host accepts.");
    expect(REQUEST_WORDS.cardNotNeeded).toBe("This request does not need a card any more.");
    expect(REQUEST_WORDS.cardNotSaved).toBe("Your card could not be saved. Nothing was sent. Please try again, or try another card.");
    expect([REQUEST_WORDS.nobody, REQUEST_WORDS.nobodyFirst]).toEqual(["this person", "This person"]);
    for (const name of ["cardTitle", "cardNotLoaded", "cardButton", "noLength", "keptCardButton", "cardStillNeeded", "keptNotBooked", "cardGivenUp", "cardNotConfirmed", "cardCheckAgain", "takeBack", "takeBackSure", "takeBackAskTitle", "takeBackYes", "takeBackNo", "cardTooLate", "takenBack", "noLongerAvailable", "titleNoName"] as const) {
      expect(REQUEST_WORDS[name], name).toBe(REQUEST_PAGE_WORDS[name]);
    }
  });

  it("every sentence is sound English for a translating round", () => {
    for (const area of [REQUEST_PAGE_WORDS, REQUEST_REFUSALS]) for (const { name, english } of sentencesOf(area)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("to a customer: never \"declined\", never that another request was chosen, never \"pay\" before a call, and no call is called free", () => {
    const customers = Object.fromEntries(Object.entries(REQUEST_PAGE_WORDS).filter(([name]) => name !== "host"));
    for (const { name, english } of [...sentencesOf(customers), ...sentencesOf(REQUEST_REFUSALS)]) {
      expect(/declin/i.test(english), name).toBe(false);
      expect(/another request|other request|someone else/i.test(english), name).toBe(false);
      expect(/\bpa(y|ys|id|yment)\b/i.test(english), name).toBe(false);
      // ("Cancelling this request is free" is about cancelling, not about a call.)
      if (!name.startsWith("takeBackAsk")) expect(/\bfree\b/i.test(english), name).toBe(false);
    }
  });
});

describe("the request's page in another language", () => {
  // A made-up German, with the blanks where German puts them.
  const german: RequestSaid = {
    request: translated(REQUEST_PAGE_WORDS, {
      title: [REQUEST_PAGE_WORDS.title, "{host}: Anfrage für ein Gespräch"],
      "host.title": [REQUEST_PAGE_WORDS.host.title, "{name} fragt an"],
      "host.stage.declined": [REQUEST_PAGE_WORDS.host.stage.declined, "Sie haben diese Anfrage abgelehnt."],
      "stage.declined": [REQUEST_PAGE_WORDS.stage.declined, "Diese Anfrage konnte nicht angenommen werden."],
      "stage.ran_out": [REQUEST_PAGE_WORDS.stage.ran_out, "Diese Anfrage endete ohne Antwort."],
      proposed: [REQUEST_PAGE_WORDS.proposed, "Es wurde eine andere Zeit vorgeschlagen."],
      takeBackAsk: [REQUEST_PAGE_WORDS.takeBackAsk, "Das Stornieren ist kostenlos. Möchten Sie diese Anfrage bei {host} wirklich stornieren?"],
      takeBackAskNobody: [REQUEST_PAGE_WORDS.takeBackAskNobody, "Das Stornieren ist kostenlos. Möchten Sie diese Anfrage wirklich stornieren?"],
      takeBack: [REQUEST_PAGE_WORDS.takeBack, "Anfrage stornieren"],
      "app.labelled": [REQUEST_PAGE_WORDS.app.labelled, "{words} ({label})"],
    }),
    refusals: translated(REQUEST_REFUSALS, {
      "reason.cardNotInTime": [REQUEST_REFUSALS.reason.cardNotInTime, "Grund: Die Karte wurde nicht rechtzeitig eingegeben."],
      "reason.ownTaken": [REQUEST_REFUSALS.reason.ownTaken, "Grund: Im Abstand von {minutes, plural, one {# Minute} other {# Minuten}} haben Sie schon etwas."],
      "reason.other": [REQUEST_REFUSALS.reason.other, "Grund: „{reason}“."],
    }),
    book: translated(BOOKING_WORDS, { priceLabel: [BOOKING_WORDS.priceLabel, "Preis"], priceNone: [BOOKING_WORDS.priceNone, "Kostenlos"], sentLater: [BOOKING_WORDS.sentLater, "Ihre Anfrage wurde gesendet. Sie bekommen eine E-Mail."] }),
    language: "de",
  };

  it("fills each blank where the translation puts it", () => {
    expect(requestTitle(asked, "customer", "Maya", german)).toBe("Maya: Anfrage für ein Gespräch");
    expect(requestTitle(asked, "host", "Sam", german)).toBe("Sam fragt an");
    expect(cancelQuestion(german.request, "Maya", "de")).toEqual({ label: "Anfrage stornieren", title: "Cancel this request?", words: "Das Stornieren ist kostenlos. Möchten Sie diese Anfrage bei Maya wirklich stornieren?", yes: "Cancel request", no: "Keep it" });
    expect(cancelQuestion(german.request, "", "de").words).toBe("Das Stornieren ist kostenlos. Möchten Sie diese Anfrage wirklich stornieren?");
    expect(say(german.request.app.labelled, { label: "Preis", words: "$20.00" }, "de")).toBe("$20.00 (Preis)");
    expect(requestPrice(asked, "customer", german)).toEqual({ label: "Preis", words: "$20.00" });
    expect(requestPrice({ ...asked, totalCents: 0 }, "customer", german)).toEqual({ label: "Preis", words: "Kostenlos" });
  });

  it("where it stands and why it ended, in that language; a kept reason nobody knows stays as it was kept", () => {
    expect(stageWords({ ...asked, stage: "declined" }, "customer", german)).toBe("Diese Anfrage konnte nicht angenommen werden.");
    expect(stageWords({ ...asked, stage: "passed_over", endedReason: PASSED_OVER.proposed }, "customer", german)).toBe("Es wurde eine andere Zeit vorgeschlagen.");
    const why = (endedReason: string) => endedWords({ ...asked, stage: "ran_out", endedReason }, "customer", german);
    expect(why("the card was not entered in time")).toBe("Grund: Die Karte wurde nicht rechtzeitig eingegeben.");
    expect(why("you already have a request or a call at that time, or within 2 minutes of it")).toBe("Grund: Im Abstand von 2 Minuten haben Sie schon etwas.");
    expect(why("you already have a request or a call at that time, or within 1 minutes of it")).toBe("Grund: Im Abstand von 1 Minute haben Sie schon etwas.");
    expect(why("This time is no longer open.")).toBe("Grund: „This time is no longer open“.");
    // A sentence with no translation yet stays English.
    expect(why(NOT_ANSWERED)).toBe("Reason: not answered in time.");
    expect(stageWords(asked, "customer", german)).toBe("Sent. Waiting for the host's answer.");
  });

  it("what the home page is told is written in the customer's language before it travels, and what her list of requests is told in the host's (part 3, piece 3k)", () => {
    const ended = { ...asked, callId: null, stage: "ran_out", endedReason: "the card was not entered in time" };
    expect(onwardFrom(ended, "customer", null, german)).toEqual({ path: "/", notice: "Diese Anfrage endete ohne Antwort. Grund: Die Karte wurde nicht rechtzeitig eingegeben." });
    expect(onwardFrom(ended, "customer", null)).toEqual({ path: "/", notice: "This request ended without an answer. Reason: the card was not entered in time." });
    expect(onwardFrom({ ...asked, callId: null }, "customer", null, german)).toEqual({ path: "/", notice: "Ihre Anfrage wurde gesendet. Sie bekommen eine E-Mail." });
    expect(onwardFrom({ ...asked, callId: null, source: "now" }, "customer", null, german)).toEqual({ path: "/", notice: "Your request was sent." });
    expect(onwardFrom({ ...asked, callId: null, stage: "declined" }, "host", null, german)).toEqual({ path: "/host/requests", notice: "Sie haben diese Anfrage abgelehnt." });
    expect(onwardFrom({ ...asked, callId: null, stage: "declined" }, "host", null)).toEqual({ path: "/host/requests", notice: "You declined this request." });
    // A sentence of hers with no translation yet stays English, and a request that still waits says nothing.
    expect(onwardFrom({ ...asked, callId: null, stage: "taken_back" }, "host", null, german)).toEqual({ path: "/host/requests", notice: "The customer cancelled this request." });
    expect(onwardFrom({ ...asked, callId: null }, "host", null, german)).toEqual({ path: "/host/requests", notice: null });
    expect(ENGLISH_REQUEST.language).toBe("en");
  });

  it("the price of a call now that is paid for afterwards is said in the reader's language to its host too (part 3, piece 3k)", () => {
    const now = { ...asked, source: "now", payAfter: true, pricePer15Cents: 2000 };
    const said: RequestSaid = { ...german, now: { ...ENGLISH_NOW, language: "de", now: translated(CALL_NOW_WORDS, { priceHost: [CALL_NOW_WORDS.priceHost, "{perHour} pro Stunde."], customerPays: [CALL_NOW_WORDS.customerPays, "Der Kunde zahlt die gesprochenen Minuten."] }) } };
    expect(requestPrice(now, "host", said)).toEqual({ label: "Preis", words: "$80.00 pro Stunde. Der Kunde zahlt die gesprochenen Minuten." });
    // The customer of the same request reads the price by the minute only (plans/194, part 5).
    expect(requestPrice(now, "customer", ENGLISH_REQUEST)).toEqual({ label: "Price", words: "$1.33 a minute. You pay for the minutes you talk." });
    // In English: her price per hour, four times the stored price for 15 minutes.
    expect(requestPrice(now, "host", ENGLISH_REQUEST)).toEqual({ label: "Price", words: "$80.00 per hour. The customer pays for the minutes you talk." });
    // A reader whose words of "Call now" were not handed reads them in English.
    expect(requestPrice(now, "host", german).words).toBe("$80.00 per hour. The customer pays for the minutes you talk.");
  });
});
