import { describe, expect, it } from "vitest";
import { say } from "./home/say";
import { faultsOfEnglish } from "./home/translation-rules";
import { sentencesOf, translated } from "./home/translated";
import { resetEmail, SIGN_IN_EMAILS } from "./sign-in-emails";

describe("the three emails of signing up and signing in", () => {
  it("say in English what they said before they were sentences", () => {
    expect(say(SIGN_IN_EMAILS.confirmSubject, { app: "Connect" }, "en")).toBe("Confirm your email address for Connect");
    expect(say(SIGN_IN_EMAILS.confirmText, { app: "Connect", url: "https://connect.example/c/1" }, "en")).toBe(
      "Welcome to Connect.\n\nTo confirm this email address, open this link within one hour:\nhttps://connect.example/c/1\n\nIf you did not sign up, ignore this email.",
    );
    expect(say(SIGN_IN_EMAILS.existsSubject, { app: "Connect" }, "en")).toBe("You already have a Connect account");
    expect(say(SIGN_IN_EMAILS.existsText, { app: "Connect" }, "en")).toBe(
      'Someone tried to create a Connect account with this email address, but it already has one.\n\nIf this was you, sign in instead. If you forgot your password, or never finished signing up, use "Forgot password" on the sign-in page.\n\nIf this was not you, you can ignore this email.',
    );
    expect(resetEmail(SIGN_IN_EMAILS, { app: "Connect", url: "https://connect.example/r/1", facebook: false, button: "x", switchName: "y" }, "en")).toEqual({
      subject: "Reset your Connect password",
      text: "Someone asked to reset the password for this Connect account.\n\nTo choose a new password, open this link within one hour:\nhttps://connect.example/r/1\n\nIf this was not you, ignore this email. Your password stays the same.",
    });
  });

  it("the link is in every text that needs one, in another language too", () => {
    const german = translated(SIGN_IN_EMAILS, { resetText: [SIGN_IN_EMAILS.resetText, "Neues Passwort für {app}:\n{url}"] });
    expect(resetEmail(german, { app: "Connect", url: "https://connect.example/r/1", facebook: false, button: "x", switchName: "y" }, "de").text).toBe("Neues Passwort für Connect:\nhttps://connect.example/r/1");
    // A sentence without a translation is the English one.
    expect(resetEmail(german, { app: "Connect", url: "u", facebook: false, button: "x", switchName: "y" }, "de").subject).toBe("Reset your Connect password");
    const facebook = resetEmail(SIGN_IN_EMAILS, { app: "Connect", url: "https://connect.example/r/1", facebook: true, button: "Continue with Facebook", switchName: "Also sign in with Facebook" }, "en").text;
    expect(facebook).toContain('press "Continue with Facebook".');
    expect(facebook).toContain("\nhttps://connect.example/r/1\n");
    expect(facebook).toContain('"Also sign in with Facebook".');
  });

  it("every English sentence is sound", () => {
    for (const { name, english } of sentencesOf(SIGN_IN_EMAILS)) expect(faultsOfEnglish(english), name).toEqual([]);
  });
});
