import { describe, expect, it } from "vitest";
import { APP_NAME } from "./app-name";
import { CALL_WORDS } from "./call-words";
import { FRAME_WORDS } from "./frame-words";
import { PHONE_NOTICE_APP_WORDS, whySaid } from "./phone-notice-app-words";
import { SIGN_IN_WORDS } from "./sign-in-words";
import { translated } from "./translated";
import { AREAS } from "@/words/areas";

describe("what the phone apps say by themselves about notifications (plans/171, part 5, piece 5m)", () => {
  it("English is to the letter what the apps said before there were languages", () => {
    expect(whySaid(PHONE_NOTICE_APP_WORDS, "host", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when someone asks you for a call, and when a call is about to start.`);
    expect(whySaid(PHONE_NOTICE_APP_WORDS, "customer", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when your request is answered, and when your call is about to start.`);
    expect(whySaid(PHONE_NOTICE_APP_WORDS, "writer", "en")).toBe(`Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when you have a new message, and when a call is about to start.`);
    expect([PHONE_NOTICE_APP_WORDS.title, PHONE_NOTICE_APP_WORDS.over, PHONE_NOTICE_APP_WORDS.channelNow, PHONE_NOTICE_APP_WORDS.askingNow]).toEqual(["Notifications", "That notification is no longer open.", "Calls right now", "Someone is asking for a call now."]);
  });

  it("a sentence stands once: Android's two other channels and the box's button are other areas' words", () => {
    expect([CALL_WORDS.myCalls, FRAME_WORDS.messages, SIGN_IN_WORDS.goOn]).toEqual(["My calls", "Messages", "Continue"]);
    const own: string[] = Object.values(PHONE_NOTICE_APP_WORDS);
    for (const other of ["My calls", "Messages", "Continue"]) expect(own).not.toContain(other);
    expect(AREAS["phone-notice-app"]).toBe(PHONE_NOTICE_APP_WORDS);
  });

  it("each sentence before the phone asks says what the notifications are for, and nothing about money", () => {
    for (const who of ["host", "customer", "writer"] as const) {
      const said = whySaid(PHONE_NOTICE_APP_WORDS, who, "en");
      expect(said).toMatch(/^Your phone will now ask/);
      expect(said.toLowerCase()).not.toMatch(/tip|contribut|project|diary|\$/);
    }
    // Nor does anything else the apps carry in this area.
    expect(Object.values(PHONE_NOTICE_APP_WORDS).join(" ").toLowerCase()).not.toMatch(/\btips?\b|contribut|project|diary|donat|\$/);
  });

  it("in another language the app's name stands where that language's sentence puts it, and a sentence that waits is English", () => {
    // Made up: no language has a translation of this area yet.
    const german = translated(PHONE_NOTICE_APP_WORDS, {
      whyHost: [PHONE_NOTICE_APP_WORDS.whyHost, "Benachrichtigungen sagen dir, wenn jemand ein Gespräch möchte und wenn eines gleich beginnt. Gleich fragt dein Telefon, ob {app} sie senden darf."],
      title: [PHONE_NOTICE_APP_WORDS.title, "Benachrichtigungen"],
    });
    expect(whySaid(german, "host", "de")).toBe(`Benachrichtigungen sagen dir, wenn jemand ein Gespräch möchte und wenn eines gleich beginnt. Gleich fragt dein Telefon, ob ${APP_NAME} sie senden darf.`);
    expect(german.title).toBe("Benachrichtigungen");
    expect(whySaid(german, "customer", "de")).toBe(whySaid(PHONE_NOTICE_APP_WORDS, "customer", "en"));
    expect(german.over).toBe("That notification is no longer open.");
  });
});
