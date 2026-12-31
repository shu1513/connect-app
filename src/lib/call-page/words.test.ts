import { describe, expect, it } from "vitest";
import { approveWords, CALL_WORDS, callTitle, CARD_KEPT_RULE, cancelledWords, cancelRuleSentence, cancelWords, cardName, dayWords, ENGLISH_CALL, heldSaid, hostCancelMemberWords, inCalendarSaid, owedForHostSaid, owedPoints, paidHowWords, payPoints, tooEarlyWords, youAreWords, type CallSaid } from "./words";
import { APP_NAME } from "@/lib/home/app-name";
import { END_NOW_RULE } from "@/lib/booking/rules";
import { notesWithSaid, PERSON_WORDS } from "@/lib/home/person-words";
import { AREAS } from "@/words/areas";
import { HOST_CANCEL_TERMS, type HostCancelTerms } from "./host-cancel-terms";
import { say } from "@/lib/home/say";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { sentencesOf, translated } from "@/lib/home/translated";

/** The page's words in English, as every function here is handed them. */
const E = ENGLISH_CALL;

describe("the confirm-and-pay step, where a card is typed in by hand", () => {
  const step = { minutes: 30, bookedPrice: "$40.00", cancelRule: "You can cancel for free until the call starts." };

  it("says that the card entered there is kept for the call, as its last point, when the booking's words say a card is kept", () => {
    const points = payPoints(E, { ...step, cardKept: true });
    expect(points.at(-1)).toEqual([CARD_KEPT_RULE]);
    expect(CARD_KEPT_RULE).toBe("The card you enter here is kept for this call only: if you ask for more time during the call, the price of that time is held on it. The card is removed once the call is over.");
  });

  it("says nothing of it for a booking made under the earlier words, whose typed card is used once", () => {
    expect(JSON.stringify(payPoints(E, step))).not.toContain("is kept");
    expect(payPoints(E, { ...step, cardKept: false })).toHaveLength(payPoints(E, { ...step, cardKept: true }).length - 1);
  });
});

describe("approving the hold with the saved card, in place of typing a card again (plans/65-approve-with-the-saved-card.md)", () => {
  it("names the card by its brand and last 4 digits, and by nothing else", () => {
    expect(cardName(SMALL_WORDS, "visa", "4242", "en")).toBe("Visa ending 4242");
    expect(cardName(SMALL_WORDS, "amex", "0005", "en")).toBe("American Express ending 0005");
    expect(cardName(SMALL_WORDS, "mastercard", "4444", "en")).toBe("Mastercard ending 4444");
    // A brand Stripe names that this list does not know, or does not name at all.
    expect(cardName(SMALL_WORDS, "cartes_bancaires", "1001", "en")).toBe("Card ending 1001");
    expect(cardName(SMALL_WORDS, "unknown", "1001", "en")).toBe("Card ending 1001");
  });

  it("says which card, with one button to approve and the way to the card form", () => {
    const step = approveWords(E, { brand: "visa", last4: "3184" });
    expect(step.words).toBe("Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.");
    expect(step.button).toBe("Approve with my bank");
    expect(step.otherCard).toBe("Use a different card");
    expect(step.notApproved).toBe("Your bank did not approve the hold. Please try again, or use a different card.");
    expect(step.givenUp).toBe("You closed your bank's approval before the hold was placed. Nothing is held.");
  });
});

describe("what cancelling would mean, said before it", () => {
  it("an ordinary call: free, or the booked price", () => {
    expect(cancelWords(E, { member: false, outcome: "free", bookedPrice: "$40.00" })).toBe("Cancelling now is free. Nothing is charged.");
    expect(cancelWords(E, { member: false, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("Cancelling now is past the free period: the full $40.00 is charged. The host may choose to refund you.");
  });

  it("a member's call: the time is given back, or used", () => {
    expect(cancelWords(E, { member: true, outcome: "free", bookedPrice: "$40.00" })).toBe("Cancelling now is free. The membership time booked for this call is given back.");
    expect(cancelWords(E, { member: true, outcome: "late_charge", bookedPrice: "$40.00" })).toContain("all the membership time booked for this call ($40.00) is used");
  });

  it("a member's call in a frozen month: the time stays where it is, and what becomes of it afterwards is said", () => {
    for (const outcome of ["free", "late_charge"] as const) {
      const words = cancelWords(E, { member: true, outcome, bookedPrice: "$40.00", frozen: true });
      expect(words).toContain("frozen because of a dispute at the bank");
      expect(words).toContain("stays where it is");
      expect(words).toContain("If the month is freed again");
    }
    // What is agreed to, with its amount, for the day the month is freed again.
    expect(cancelWords(E, { member: true, outcome: "late_charge", bookedPrice: "$40.00", frozen: true })).toContain("all the membership time booked for this call ($40.00) is used");
    expect(cancelWords(E, { member: true, outcome: "free", bookedPrice: "$40.00", frozen: true })).toContain("the time booked for this call is given back");
    expect(cancelWords(E, { member: true, outcome: "free", bookedPrice: "$40.00", frozen: true })).not.toContain("is used");
  });
});

describe("what a host is told before she cancels a member's call (plans/130)", () => {
  const T = HOST_CANCEL_TERMS;
  // The month ends at 03:30 UTC on 15 January 2026: still the evening of Wednesday, 14 January in Los Angeles.
  const monthEnds = { at: new Date("2026-01-15T03:30:00Z"), timeZone: "America/Los_Angeles" };

  it("while the member can still book from the month: the time is his again, and what is left at the month's end goes to his card", () => {
    expect(hostCancelMemberWords(T, { name: "Sam", amount: "$15.00", monthEnds }, "en")).toBe(
      "Sam gets this time back. If Sam has time left when the month ends on Wednesday, January 14, up to $15.00 can go back to Sam's card, and you are not paid for that part.",
    );
  });

  it("once he can no longer book from it: straight to his card", () => {
    expect(hostCancelMemberWords(T, { name: "Sam", amount: "$15.00", monthEnds: null }, "en")).toBe("$15.00 goes back to Sam's card, and you are not paid for it.");
  });

  it("a member whose name is not known is still a whole sentence", () => {
    expect(hostCancelMemberWords(T, { name: null, amount: "$15.00", monthEnds }, "en")).toBe(
      "The member gets this time back. If the member has time left when the month ends on Wednesday, January 14, up to $15.00 can go back to the member's card, and you are not paid for that part.",
    );
    expect(hostCancelMemberWords(T, { name: null, amount: "$15.00", monthEnds: null }, "en")).toBe("$15.00 goes back to the member's card, and you are not paid for it.");
  });

  it('is the area "host-cancel-terms": four whole sentences that she agrees to, each with the amount as a blank', () => {
    expect(AREAS["host-cancel-terms"]).toBe(HOST_CANCEL_TERMS);
    expect(HOST_CANCEL_TERMS).toEqual({
      timeBack: "{name} gets this time back. If {name} has time left when the month ends on {day}, up to {amount} can go back to {name}'s card, and you are not paid for that part.",
      timeBackMember: "The member gets this time back. If the member has time left when the month ends on {day}, up to {amount} can go back to the member's card, and you are not paid for that part.",
      toCard: "{amount} goes back to {name}'s card, and you are not paid for it.",
      toCardMember: "{amount} goes back to the member's card, and you are not paid for it.",
    });
    for (const one of sentencesOf(HOST_CANCEL_TERMS)) expect(one.english, one.name).not.toMatch(/\$\d|\d{4}/);
  });

  it("another language says it its own way: the words in another order, and the day as that language writes it", () => {
    const made = {
      timeBack: "Am {day} endet der Monat: bis zu {amount} gehen dann an {name} zurück.",
      timeBackMember: "Am {day} endet der Monat: bis zu {amount} gehen dann an das Mitglied zurück.",
      toCard: "An {name} gehen {amount} zurück.",
      toCardMember: "An das Mitglied gehen {amount} zurück.",
    } as unknown as HostCancelTerms;
    expect(hostCancelMemberWords(made, { name: "Sam", amount: "$15.00", monthEnds }, "de")).toBe("Am Mittwoch, 14. Januar endet der Monat: bis zu $15.00 gehen dann an Sam zurück.");
    expect(hostCancelMemberWords(made, { name: null, amount: "$15.00", monthEnds }, "de")).toBe("Am Mittwoch, 14. Januar endet der Monat: bis zu $15.00 gehen dann an das Mitglied zurück.");
    expect(hostCancelMemberWords(made, { name: "Sam", amount: "$15.00", monthEnds: null }, "de")).toBe("An Sam gehen $15.00 zurück.");
    expect(hostCancelMemberWords(made, { name: null, amount: "$15.00", monthEnds: null }, "de")).toBe("An das Mitglied gehen $15.00 zurück.");
    // While a sentence still waits for its translation it is English whole, with an English day in it.
    expect(hostCancelMemberWords(translated(T, {}), { name: "Sam", amount: "$15.00", monthEnds }, "de")).toBe(hostCancelMemberWords(T, { name: "Sam", amount: "$15.00", monthEnds }, "en"));
  });

  it("the day is the host's own day, not the server's", () => {
    // 03:30 UTC on 15 January is still the evening of 14 January in Los Angeles.
    const end = new Date("2027-01-15T03:30:00Z");
    expect(dayWords(end, "America/Los_Angeles", "en")).toBe("Thursday, January 14");
    expect(dayWords(end, "Europe/London", "en")).toBe("Friday, January 15");
    // Another language writes the day its own way (plans/171, part 2, rule 7).
    expect(dayWords(end, "America/Los_Angeles", "de")).toBe("Donnerstag, 14. Januar");
  });
});

describe("what is said after a call was cancelled", () => {
  it("an ordinary call", () => {
    expect(cancelledWords(E, { member: false, outcome: "free" })).toBe("The call was cancelled. Nothing is charged.");
    expect(cancelledWords(E, { member: false, outcome: "late_charge" })).toBe("The call was cancelled after the free period, so the booked price is charged.");
  });

  it("a hold that is being let go is said to be on its way, not gone", () => {
    expect(cancelledWords(E, { member: false, outcome: "free", holdLetGo: true })).toBe("The call was cancelled. Nothing is charged, and the hold on the card is being let go.");
  });

  it("a member's call says what really became of the time", () => {
    expect(cancelledWords(E, { member: true, outcome: "free", memberMoney: "free" })).toBe("The call was cancelled. The time booked for it is back in the membership.");
    expect(cancelledWords(E, { member: true, outcome: "free", memberMoney: "card" })).toBe("The call was cancelled. What was set aside for it from the membership will be paid back to the card.");
    expect(cancelledWords(E, { member: true, outcome: "late_charge", memberMoney: "used" })).toBe("The call was cancelled after the free period, so all the membership time booked for it is used.");
    expect(cancelledWords(E, { member: true, outcome: "late_charge", memberMoney: "kept" })).toContain("stays where it is while that lasts");
    // Nothing was settled (the money waits for a review, say): nothing is promised.
    expect(cancelledWords(E, { member: true, outcome: "free", memberMoney: null })).toBe("The call was cancelled.");
  });

  it("never points at a part of a page that the phone app does not have", () => {
    for (const member of [true, false]) for (const outcome of ["free", "late_charge"] as const) for (const memberMoney of ["free", "card", "used", "kept", null] as const) expect(cancelledWords(E, { member, outcome, memberMoney })).not.toContain("below");
  });
});

describe("what the customer reads once the hold is in place", () => {
  it("one line with the real amount", () => {
    expect(heldSaid(E, "$40.00")).toBe("$40.00 is held on your card. You are charged after the call.");
  });
});

describe("a call now that is paid for afterwards (plans/85-call-now-pay-after.md)", () => {
  it("the line under the title names the price by the minute, and no \"up to\"", () => {
    expect(paidHowWords(E, { kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$20.00", perMinute: "$1.33", perHour: "$80.00" })).toBe("$1.33 a minute, for the time you are both in the call");
    // Its host reads her price per hour (plans/194, part 5).
    expect(paidHowWords(E, { kind: "card", role: "host", pricePer15: "$20.00", upTo: "$20.00", perMinute: "$1.33", perHour: "$80.00" })).toBe("$80.00 per hour, for the time you are both in the call");
    expect(paidHowWords(E, { kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$40.00" })).toBe("up to $40.00");
    // With member time and the rest by card (plans/169): cancelling says both parts, in time and late.
    expect(cancelWords(E, { member: false, outcome: "free", bookedPrice: "$6.67", memberMinutes: 10 })).toBe("Cancelling now is free. Nothing is charged, and the member time booked for this call is given back.");
    expect(cancelWords(E, { member: false, outcome: "late_charge", bookedPrice: "$6.67", memberMinutes: 10 })).toBe("Cancelling now is past the free period: the full $6.67 is charged, and the 10 minutes of member time booked for this call are used. The host may choose to refund you.");
    expect(cancelWords(E, { member: false, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("Cancelling now is past the free period: the full $40.00 is charged. The host may choose to refund you.");
    // With member time and the rest by card (plans/169): both parts.
    expect(paidHowWords(E, { kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$6.67", memberMinutes: 10 })).toBe("10 min member time + up to $6.67");
  });

  it("what is owed: the customer reads the amount, what stops until it is paid and that it lifts by itself; the host that Connect does not pay it", () => {
    const points = JSON.stringify(owedPoints(E, { amount: "$16.00", pricePer15: "$20.00", hostName: "Anna" }));
    expect(points).toContain("$16.00");
    expect(points).toContain("you cannot ask for or book a new call");
    expect(points).toContain("As soon as the payment has gone through, you can ask for and book calls again.");
    expect(say(CALL_WORDS.owedTitle, { amount: "$16.00" }, "en")).toBe("You owe $16.00 for this call");
    expect(say(CALL_WORDS.owedButton, { amount: "$16.00" }, "en")).toBe("Pay $16.00");
    expect(owedForHostSaid(E, "$16.00", "Ben")).toBe(`Ben's payment of $16.00 for this call did not go through. They cannot ask for or book a new call until they pay, and you are paid for it when they do. ${APP_NAME} does not pay it in their place.`);
  });
});

describe("the page's words as a words object (plans/171, piece 2k)", () => {
  const step = { minutes: 30, bookedPrice: "$40.00", cancelRule: cancelRuleSentence(E, 1440, "$40.00"), wholeBookingSaid: true, cardKept: true, payBy: new Date("2026-12-30T18:00:00.000Z") };

  it("holds sentences only", () => {
    expect(sentencesOf(CALL_WORDS)).toHaveLength(Object.keys(CALL_WORDS).length);
  });

  it("the confirm-and-pay step, to the letter: the call that was booked, never a price for 15 minutes (plans/194, part 6)", () => {
    expect(payPoints(E, step)).toEqual([
      ["Confirm your card by ", { time: "2026-12-30T18:00:00.000Z" }, ". After that this call is cancelled at no cost to you."],
      [{ bold: "$40.00" }, " for 30 minutes."],
      ["$40.00 is held on your card now. Nothing is charged until after the call."],
      ["You pay for the time the host is in the call during the booked time. ", { bold: "That includes time the host spends waiting if you are late or do not join." }],
      ["If the host is late, leaves early or does not show up, you do not pay for that time."],
      [END_NOW_RULE],
      ["You can cancel for free until 24 hours before the call starts. After that, cancelling costs the full $40.00, unless the host chooses to refund you."],
      ["The card you enter here is kept for this call only: if you ask for more time during the call, the price of that time is held on it. The card is removed once the call is over."],
    ]);
    // A call with member time and the rest by card keeps its own lines (still English: part 4 of the plan).
    expect(payPoints(E, { minutes: 15, bookedPrice: "$6.67", cancelRule: "-", memberMinutes: 10 })).toEqual([
      ["10 minutes of this call are from your member time. The rest costs ", { bold: "$6.67" }, " by card."],
      ["$6.67 is held on your card now. Nothing is charged until after the call."],
      ["You pay for the time the host is in the call during the booked time. ", { bold: "That includes time the host spends waiting if you are late or do not join." }],
      ["If the host is late, leaves early or does not show up, you do not pay for that time."],
      ["-"],
      ["A late cancellation also uses your 10 minutes of member time."],
    ]);
  });

  it("the host's cancelling rule, with its hours counted", () => {
    expect(cancelRuleSentence(E, 0, "$40.00")).toBe("You can cancel for free at any time before the call starts.");
    expect(cancelRuleSentence(E, 60, "$40.00")).toBe("You can cancel for free until 1 hour before the call starts. After that, cancelling costs the full $40.00, unless the host chooses to refund you.");
    expect(cancelRuleSentence(E, 720, "$13.33")).toBe("You can cancel for free until 12 hours before the call starts. After that, cancelling costs the full $13.33, unless the host chooses to refund you.");
  });

  it("what is owed, in its three points", () => {
    expect(owedPoints(E, { amount: "$16.00", pricePer15: "$20.00", hostName: "Anna" })).toEqual([
      ["Your card payment for this call did not go through. You owe ", { bold: "$16.00" }, ": the time you and Anna were both in the part of the call that is not paid, at $20.00 per 15 minutes."],
      ["Until it is paid you cannot ask for or book a new call. Calls you have already booked stay as they are."],
      ["You can pay with the same card again, or with another one. As soon as the payment has gone through, you can ask for and book calls again."],
    ]);
    expect(say(CALL_WORDS.owedPaid, { amount: "$16.00" }, "en")).toBe("You have paid the $16.00 you owed for this call. Thank you.");
  });

  it("the title, the line under it and how the call stands", () => {
    expect(callTitle(CALL_WORDS, "Maya Chen", "en")).toBe("Call with Maya Chen");
    expect(youAreWords("host")).toBe("(you are the host)");
    // The heading of a host's notes about a customer stands once, in the area "person" (plans/171, piece 3a).
    expect(notesWithSaid(PERSON_WORDS, "Sam", "en")).toBe("My notes with Sam");
    expect(paidHowWords(E, { kind: null, role: "customer", pricePer15: null, upTo: null })).toBe("Free call");
    expect(paidHowWords(E, { kind: "member_call", role: "customer", pricePer15: "$20.00", upTo: "$40.00" })).toBe("paid from your membership, up to $40.00");
    expect(paidHowWords(E, { kind: "member_call", role: "host", pricePer15: "$20.00", upTo: "$40.00" })).toBe("paid from the customer's membership, up to $40.00");
    expect(say(CALL_WORDS.when, { how: "up to $40.00" }, "en")).toBe("<when></when> · up to $40.00");
    expect(say(CALL_WORDS.callNowWhen, { how: "-" }, "en")).toBe("Call now: <when></when> · -");
    expect(say(CALL_WORDS.hostWaits, { name: "Ben" }, "en")).toBe("Waiting for Ben to confirm their card.");
    expect(say(CALL_WORDS.hostWaitsSmall, { price: "$40.00" }, "en")).toBe("The call can only start once $40.00 is held on their card.");
    // The phone apps' line is the website's and one sentence more.
    expect(CALL_WORDS.hostWaitsSmallApp).toBe(`${CALL_WORDS.hostWaitsSmall} This page updates by itself.`);
    expect(CALL_WORDS.tooEarly).toBe("You can confirm your card for this call from <when></when>.");
    // The amount stands in the line over the button (the founder, 30 December 2026).
    expect(say(CALL_WORDS.payButton, { price: "$13.33" }, "en")).toBe("Confirm the call");
    // An hour is said as an hour, as on the booking page.
    expect(payPoints(E, { minutes: 60, bookedPrice: "$100.00", cancelRule: "-" })[0]).toEqual([{ bold: "$100.00" }, " for 1 hour."]);
    // More than 2 days ahead: with a card on file the app holds it by itself, and says so in the founder's words; without one, from when he can confirm it.
    const opensAt = new Date("2026-12-30T05:00:00.000Z");
    expect(tooEarlyWords(E, { opensAt, bookedPrice: "$80.00", cardOnFile: true })).toEqual({ words: ["$80.00 will be held on your card 2 days before the call starts. Nothing is charged until after the call."], small: null });
    expect(tooEarlyWords(E, { opensAt, bookedPrice: "$80.00", cardOnFile: false })).toEqual({ words: ["You can confirm your card for this call from ", { time: opensAt.toISOString() }, "."], small: "That is 2 days before it starts." });
    expect(tooEarlyWords(E, { opensAt, bookedPrice: null, cardOnFile: true }).small).toBe("That is 2 days before it starts.");
    expect([CALL_WORDS.payNotConfirmedWeb, CALL_WORDS.payNotConfirmedApp]).toEqual(["The hold could not be confirmed yet. Please reload the page in a moment.", "The hold could not be confirmed yet. Please try again in a moment."]);
    expect([CALL_WORDS.owedNotConfirmedWeb, CALL_WORDS.owedNotConfirmedApp]).toEqual(["The payment could not be confirmed yet. Please reload the page in a moment.", "The payment could not be confirmed yet. Please try again in a moment."]);
    expect(say(CALL_WORDS.opensIn, { clock: "12:34" }, "en")).toBe("The room opens in 12:34.");
    expect(say(CALL_WORDS.opensInApp, { clock: "12:34" }, "en")).toBe("The room opens in 12:34");
    expect(CALL_WORDS.opens).toBe("Opens <when></when>");
    expect(say(CALL_WORDS.span, { start: "Nov 20, 5:00 PM PST", end: "Nov 20, 5:30 PM PST" }, "en")).toBe("<b>Nov 20, 5:00 PM PST</b> to Nov 20, 5:30 PM PST");
  });

  it("which calendar holds the call", () => {
    expect(inCalendarSaid(CALL_WORDS, "google")).toBe("In your Google Calendar.");
    expect(inCalendarSaid(CALL_WORDS, "microsoft")).toBe("In your Outlook calendar.");
    expect(inCalendarSaid(CALL_WORDS, "apple")).toBe("In your Apple Calendar.");
  });

  it("the lists of calls", () => {
    expect(say(CALL_WORDS.stars, { stars: 1 }, "en")).toBe("1 star");
    expect(say(CALL_WORDS.stars, { stars: 5 }, "en")).toBe("5 stars");
    expect(say(CALL_WORDS.myRating, { stars: say(CALL_WORDS.stars, { stars: 4 }, "en") }, "en")).toBe("My rating: 4 stars");
    expect(say(CALL_WORDS.openLabel, { name: "Emma" }, "en")).toBe("Call with Emma. Open this call.");
    expect(say(CALL_WORDS.rateLabel, { name: "Emma" }, "en")).toBe("Rate my call with Emma");
    expect([CALL_WORDS.comingTitle, CALL_WORDS.noPast, CALL_WORDS.noMore, CALL_WORDS.statusCancelled]).toEqual(["Coming calls", "No past calls yet.", "No more calls.", "Cancelled"]);
  });

  it("a translation moves the amount, the moment, the hours and the name to where its language puts them", () => {
    const german: CallSaid = {
      ...E,
      language: "de",
      endNow: "Wer selbst auflegt, zahlt die ganze Zeit.",
      call: translated(CALL_WORDS, {
        payBy: [CALL_WORDS.payBy, "Bis <when></when> die Karte bestätigen, sonst wird kostenlos abgesagt."],
        costs: [CALL_WORDS.costs, "{length}: <b>{price}</b>."],
        cancelFreeUntil: [CALL_WORDS.cancelFreeUntil, "Danach kostet es {price}. Kostenlos bis {hours, plural, one {# Stunde} other {# Stunden}} vorher."],
        cancelLate: [CALL_WORDS.cancelLate, "{price} werden abgebucht: die kostenlose Frist ist vorbei."],
        owedWhat: [CALL_WORDS.owedWhat, "Mit {host}: <b>{amount}</b> sind offen, bei {per15} je 15 Minuten."],
        approveWhat: [CALL_WORDS.approveWhat, "{card}: bitte bei der Bank freigeben."],
        held: [CALL_WORDS.held, "Auf der Karte vorgemerkt: {price}."],
        owedForHost: [CALL_WORDS.owedForHost, "{app} zahlt nicht: {amount} von {name} sind offen."],
        title: [CALL_WORDS.title, "{name} am Telefon"],
      }),
    };
    const points = payPoints(german, { ...step, cancelRule: cancelRuleSentence(german, 60, "$40.00") });
    expect(points[0]).toEqual(["Bis ", { time: "2026-12-30T18:00:00.000Z" }, " die Karte bestätigen, sonst wird kostenlos abgesagt."]);
    // (No lengths were handed in German: the length is said with the English words, in the German sentence's place.)
    expect(points[1]).toEqual(["30 minutes: ", { bold: "$40.00" }, "."]);
    // What "End call now" costs is the card terms' sentence, as it is said to this reader.
    expect(points[5]).toEqual(["Wer selbst auflegt, zahlt die ganze Zeit."]);
    expect(points[6]).toEqual(["Danach kostet es $40.00. Kostenlos bis 1 Stunde vorher."]);
    expect(cancelRuleSentence(german, 1440, "$40.00")).toBe("Danach kostet es $40.00. Kostenlos bis 24 Stunden vorher.");
    expect(cancelWords(german, { member: false, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("$40.00 werden abgebucht: die kostenlose Frist ist vorbei.");
    expect(owedPoints(german, { amount: "$16.00", pricePer15: "$20.00", hostName: "Anna" })[0]).toEqual(["Mit Anna: ", { bold: "$16.00" }, " sind offen, bei $20.00 je 15 Minuten."]);
    expect(approveWords(german, { brand: "visa", last4: "3184" }).words).toBe("Visa ending 3184: bitte bei der Bank freigeben.");
    expect(heldSaid(german, "$40.00")).toBe("Auf der Karte vorgemerkt: $40.00.");
    expect(owedForHostSaid(german, "$16.00", "Ben")).toBe(`${APP_NAME} zahlt nicht: $16.00 von Ben sind offen.`);
    expect(callTitle(german.call, "Maya", "de")).toBe("Maya am Telefon");
    // A sentence with no translation yet is English, whole.
    expect(cancelWords(german, { member: false, outcome: "free", bookedPrice: "$40.00" })).toBe("Cancelling now is free. Nothing is charged.");
    expect(cancelledWords(german, { member: false, outcome: "free", holdLetGo: true })).toBe("The call was cancelled. Nothing is charged, and the hold on the card is being let go.");
  });
});
