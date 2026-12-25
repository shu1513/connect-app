import { describe, expect, it } from "vitest";
import { approveWords, CALL_WORDS, CARD_KEPT_RULE, cancelledWords, cancelWords, cardName, dayWords, hostCancelMemberWords, owedPoints, paidHowWords, payPoints } from "./words";
import { APP_NAME } from "@/lib/home/app-name";
import { SMALL_WORDS } from "@/lib/home/small-words";

describe("the confirm-and-pay step, where a card is typed in by hand", () => {
  const step = { pricePer15: "$20.00", bookedPrice: "$40.00", cancelRule: "You can cancel for free until the call starts." };

  it("says that the card entered there is kept for the call, as its last point, when the booking's words say a card is kept", () => {
    const points = payPoints({ ...step, cardKept: true });
    expect(points.at(-1)).toEqual([CARD_KEPT_RULE]);
    expect(CARD_KEPT_RULE).toBe("The card you enter here is kept for this call only: if you ask for more time during the call, the price of that time is held on it. The card is removed once the call is over.");
  });

  it("says nothing of it for a booking made under the earlier words, whose typed card is used once", () => {
    expect(JSON.stringify(payPoints(step))).not.toContain("is kept");
    expect(payPoints({ ...step, cardKept: false })).toHaveLength(payPoints({ ...step, cardKept: true }).length - 1);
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
    const step = approveWords({ brand: "visa", last4: "3184" });
    expect(step.words).toBe("Your bank wants you to approve this hold yourself. Your saved card: Visa ending 3184.");
    expect(step.button).toBe("Approve with your bank");
    expect(step.otherCard).toBe("Use a different card");
    expect(step.notApproved).toBe("Your bank did not approve the hold. Please try again, or use a different card.");
    expect(step.givenUp).toBe("You closed your bank's approval before the hold was placed. Nothing is held.");
  });
});

describe("what cancelling would mean, said before it", () => {
  it("an ordinary call: free, or the booked price", () => {
    expect(cancelWords({ member: false, outcome: "free", bookedPrice: "$40.00" })).toBe("Cancelling now is free. Nothing is charged.");
    expect(cancelWords({ member: false, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("Cancelling now is past the free period: the full $40.00 is charged. The host may choose to refund you.");
  });

  it("a member's call: the time is given back, or used", () => {
    expect(cancelWords({ member: true, outcome: "free", bookedPrice: "$40.00" })).toBe("Cancelling now is free. The membership time booked for this call is given back.");
    expect(cancelWords({ member: true, outcome: "late_charge", bookedPrice: "$40.00" })).toContain("all the membership time booked for this call ($40.00) is used");
  });

  it("a member's call in a frozen month: the time stays where it is, and what becomes of it afterwards is said", () => {
    for (const outcome of ["free", "late_charge"] as const) {
      const words = cancelWords({ member: true, outcome, bookedPrice: "$40.00", frozen: true });
      expect(words).toContain("frozen because of a dispute at the bank");
      expect(words).toContain("stays where it is");
      expect(words).toContain("If the month is freed again");
    }
    // What is agreed to, with its amount, for the day the month is freed again.
    expect(cancelWords({ member: true, outcome: "late_charge", bookedPrice: "$40.00", frozen: true })).toContain("all the membership time booked for this call ($40.00) is used");
    expect(cancelWords({ member: true, outcome: "free", bookedPrice: "$40.00", frozen: true })).toContain("the time booked for this call is given back");
    expect(cancelWords({ member: true, outcome: "free", bookedPrice: "$40.00", frozen: true })).not.toContain("is used");
  });
});

describe("what a host is told before she cancels a member's call (plans/130)", () => {
  it("while the member can still book from the month: the time is his again, and what is left at the month's end goes to his card", () => {
    expect(hostCancelMemberWords({ name: "Sam", amount: "$15.00", monthEnds: "Wednesday, January 14" })).toBe(
      "Sam gets this time back. If Sam has time left when the month ends on Wednesday, January 14, up to $15.00 can go back to Sam's card, and you are not paid for that part.",
    );
  });

  it("once he can no longer book from it: straight to his card", () => {
    expect(hostCancelMemberWords({ name: "Sam", amount: "$15.00", monthEnds: null })).toBe("$15.00 goes back to Sam's card, and you are not paid for it.");
  });

  it("a member whose name is not known is still a whole sentence", () => {
    expect(hostCancelMemberWords({ name: null, amount: "$15.00", monthEnds: "Wednesday, January 14" })).toBe(
      "The member gets this time back. If the member has time left when the month ends on Wednesday, January 14, up to $15.00 can go back to the member's card, and you are not paid for that part.",
    );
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
    expect(cancelledWords({ member: false, outcome: "free" })).toBe("The call was cancelled. Nothing is charged.");
    expect(cancelledWords({ member: false, outcome: "late_charge" })).toBe("The call was cancelled after the free period, so the booked price is charged.");
  });

  it("a hold that is being let go is said to be on its way, not gone", () => {
    expect(cancelledWords({ member: false, outcome: "free", holdLetGo: true })).toBe("The call was cancelled. Nothing is charged, and the hold on the card is being let go.");
  });

  it("a member's call says what really became of the time", () => {
    expect(cancelledWords({ member: true, outcome: "free", memberMoney: "free" })).toBe("The call was cancelled. The time booked for it is back in the membership.");
    expect(cancelledWords({ member: true, outcome: "free", memberMoney: "card" })).toBe("The call was cancelled. What was set aside for it from the membership will be paid back to the card.");
    expect(cancelledWords({ member: true, outcome: "late_charge", memberMoney: "used" })).toBe("The call was cancelled after the free period, so all the membership time booked for it is used.");
    expect(cancelledWords({ member: true, outcome: "late_charge", memberMoney: "kept" })).toContain("stays where it is while that lasts");
    // Nothing was settled (the money waits for a review, say): nothing is promised.
    expect(cancelledWords({ member: true, outcome: "free", memberMoney: null })).toBe("The call was cancelled.");
  });

  it("never points at a part of a page that the phone app does not have", () => {
    for (const member of [true, false]) for (const outcome of ["free", "late_charge"] as const) for (const memberMoney of ["free", "card", "used", "kept", null] as const) expect(cancelledWords({ member, outcome, memberMoney })).not.toContain("below");
  });
});

describe("what the customer reads once the hold is in place", () => {
  it("one line with the real amount", () => {
    expect(CALL_WORDS.held("$40.00")).toBe("$40.00 is held on your card. You are charged after the call.");
  });
});

describe("a call now that is paid for afterwards (plans/85-call-now-pay-after.md)", () => {
  it("the line under the title names the price by the minute, and no \"up to\"", () => {
    expect(paidHowWords({ kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$20.00", perMinute: "$1.33" })).toBe("$20.00 per 15 minutes ($1.33 a minute), for the time you are both in the call");
    expect(paidHowWords({ kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$40.00" })).toBe("up to $40.00");
    // With member time and the rest by card (plans/169): cancelling says both parts, in time and late.
    expect(cancelWords({ member: false, outcome: "free", bookedPrice: "$6.67", memberMinutes: 10 })).toBe("Cancelling now is free. Nothing is charged, and the member time booked for this call is given back.");
    expect(cancelWords({ member: false, outcome: "late_charge", bookedPrice: "$6.67", memberMinutes: 10 })).toBe("Cancelling now is past the free period: the full $6.67 is charged, and the 10 minutes of member time booked for this call are used. The host may choose to refund you.");
    expect(cancelWords({ member: false, outcome: "late_charge", bookedPrice: "$40.00" })).toBe("Cancelling now is past the free period: the full $40.00 is charged. The host may choose to refund you.");
    // With member time and the rest by card (plans/169): both parts.
    expect(paidHowWords({ kind: "card", role: "customer", pricePer15: "$20.00", upTo: "$6.67", memberMinutes: 10 })).toBe("10 min member time + up to $6.67");
  });

  it("what is owed: the customer reads the amount, what stops until it is paid and that it lifts by itself; the host that Connect does not pay it", () => {
    const points = JSON.stringify(owedPoints({ amount: "$16.00", pricePer15: "$20.00", hostName: "Anna" }));
    expect(points).toContain("$16.00");
    expect(points).toContain("you cannot ask for or book a new call");
    expect(points).toContain("As soon as the payment has gone through, you can ask for and book calls again.");
    expect(CALL_WORDS.owedTitle("$16.00")).toBe("You owe $16.00 for this call");
    expect(CALL_WORDS.owedButton("$16.00")).toBe("Pay $16.00");
    expect(CALL_WORDS.owedForHost("$16.00", "Ben")).toBe(`Ben's payment of $16.00 for this call did not go through. They cannot ask for or book a new call until they pay, and you are paid for it when they do. ${APP_NAME} does not pay it in their place.`);
  });
});
