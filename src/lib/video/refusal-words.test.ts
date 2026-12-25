import { describe, expect, it } from "vitest";
import { Refusal, isRefusal } from "@/lib/home/refusal";
import { translated } from "@/lib/home/translated";
import { say } from "@/lib/home/say";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid, saidIn } from "@/words/said";
import { ROOM_REFUSALS } from "./refusal-words";

describe("what the server refuses with when someone asks to enter a call's room (plans/171, piece 2l)", () => {
  it("each sentence reads in English as the join check said it before", () => {
    expect(ROOM_REFUSALS).toEqual({
      notOpenYet: "This room is not open yet.",
      ended: "This call has ended.",
      notNow: "You cannot join this call right now.",
      notPaid: "The price of this call is not held.",
      holdEnded: "The payment hold for this call is no longer valid.",
      paused: "Your account is paused, so you cannot join calls.",
      switchedOff: "Calls are paused across {app} right now. Please try again shortly.",
      failed: "Could not connect you just now. Please try again.",
    });
  });

  it("a refusal knows its sentence and its values, and its message is the English one", () => {
    const refusal = new Refusal(ROOM_REFUSALS.switchedOff, { app: "Creator Blvd" });
    expect(refusal.message).toBe("Calls are paused across Creator Blvd right now. Please try again shortly.");
    expect(isRefusal(refusal, ROOM_REFUSALS.switchedOff)).toBe(true);
    expect(isRefusal(refusal, ROOM_REFUSALS.paused)).toBe(false);
    expect(refusalSaid(refusal, "en")).toBe(refusal.message);
  });

  it("it is an area made for refusals, so the call's screen and the apps' door find its sentences", () => {
    expect(refusalAreas()).toContain("room-refusals");
    expect(AREAS["room-refusals"]).toBe(ROOM_REFUSALS);
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new Refusal(ROOM_REFUSALS.notPaid), "de")).toBe("The price of this call is not held.");
    // Every sentence is found under its own English, and none is said two ways.
    const german = saidIn(["room-refusals"], "de");
    for (const english of Object.values(ROOM_REFUSALS)) expect(german.get(english), english).toBe(english);
  });

  it("a translated sentence puts the app's name where its language has it", () => {
    // A made-up translation in another order: the app's name at the end.
    const madeUp = translated(ROOM_REFUSALS, { switchedOff: [ROOM_REFUSALS.switchedOff, "Bitte gleich noch einmal versuchen: Anrufe pausieren gerade überall bei {app}."] });
    expect(say(madeUp.switchedOff, { app: "Creator Blvd" }, "de")).toBe("Bitte gleich noch einmal versuchen: Anrufe pausieren gerade überall bei Creator Blvd.");
    expect(madeUp.failed).toBe("Could not connect you just now. Please try again.");
  });
});
