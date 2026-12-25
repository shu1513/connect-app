import { describe, expect, it } from "vitest";
import { Refusal, isRefusal } from "@/lib/home/refusal";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid, saidIn } from "@/words/said";
import { CALL_REFUSALS } from "./refusal-words";

describe("what the server refuses with when a card is confirmed for a call or a call is cancelled (plans/171, piece 2k)", () => {
  it("each sentence reads in English as it was thrown before", () => {
    expect(CALL_REFUSALS).toEqual({
      onlyCustomer: "Only the customer can pay for this call.",
      wasCancelled: "This call was cancelled.",
      noLongerPaid: "This call can no longer be paid for.",
      endedNoCard: "This call was ended, so a card can no longer be confirmed for it.",
      payTimePassed: "The time to confirm your card for this call has passed.",
      tooEarly: "You can confirm your card for this call from 2 days before it starts.",
      over: "This call is over.",
      noCardForm: "Stripe did not return a card form. Please try again.",
      paidAfter: "This call is paid for after the call. There is nothing to pay now.",
      cardTriedFirst: "Your saved card is being tried first. If it cannot be held, you can enter a card here in a moment.",
      alreadyCancelled: "This call was already cancelled.",
      noLongerCancelled: "This call can no longer be cancelled.",
      started: "This call has started, so it can no longer be cancelled.",
      cancelChanged: "Cancelling this call is no longer free: it would now be charged in full. Nothing was cancelled. Please read what cancelling means now.",
    });
  });

  it("a refusal knows its sentence, and its message is the English one", () => {
    const refusal = new Refusal(CALL_REFUSALS.cancelChanged);
    expect(refusal.message).toBe(CALL_REFUSALS.cancelChanged);
    expect(isRefusal(refusal, CALL_REFUSALS.cancelChanged)).toBe(true);
    expect(isRefusal(refusal, CALL_REFUSALS.started)).toBe(false);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
  });

  it("it is an area made for refusals, so the call's page and the apps' door find its sentences", () => {
    expect(refusalAreas()).toContain("call-refusals");
    expect(AREAS["call-refusals"]).toBe(CALL_REFUSALS);
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new Refusal(CALL_REFUSALS.tooEarly), "de")).toBe("You can confirm your card for this call from 2 days before it starts.");
    // Every sentence is found under its own English, and none is said two ways.
    const german = saidIn(["call-refusals"], "de");
    for (const english of Object.values(CALL_REFUSALS)) expect(german.get(english), english).toBe(english);
  });
});
