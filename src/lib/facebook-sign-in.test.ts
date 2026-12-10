import { describe, expect, it } from "vitest";
import {
  FACEBOOK_NEEDS_SIGN_IN,
  facebookAddressTrusted,
  facebookJoinProblem,
  facebookSwitchProblem,
  isFacebookSwitchOn,
  outsideSignInProblem,
  resetEmailText,
  withoutFacebookKeys,
} from "./facebook-sign-in";

describe("facebookAddressTrusted", () => {
  it("takes an address Facebook gives as the person's own, since Facebook does not say more", () => {
    expect(facebookAddressTrusted({ email: "sam@example.test" })).toBe(true);
    expect(facebookAddressTrusted({ email: "sam@example.test", email_verified: true })).toBe(true);
  });

  it("does not when there is no address, or Facebook itself says it is not confirmed", () => {
    expect(facebookAddressTrusted({})).toBe(false);
    expect(facebookAddressTrusted({ email: "" })).toBe(false);
    expect(facebookAddressTrusted({ email: 7 })).toBe(false);
    expect(facebookAddressTrusted({ email: "sam@example.test", email_verified: false })).toBe(false);
    expect(facebookAddressTrusted({ email: "sam@example.test", email_verified: "false" })).toBe(false);
  });
});

describe("facebookJoinProblem", () => {
  it("lets only the person signed in to the account join Facebook to it", () => {
    expect(facebookJoinProblem("anna", "anna")).toBeUndefined();
  });

  it("refuses everyone else: signed out, signed in as someone else, or an account with no id", () => {
    expect(facebookJoinProblem(null, "anna")?.error).toBe(FACEBOOK_NEEDS_SIGN_IN);
    expect(facebookJoinProblem("mark", "anna")?.error).toBe(FACEBOOK_NEEDS_SIGN_IN);
    expect(facebookJoinProblem("anna", undefined)?.error).toBe(FACEBOOK_NEEDS_SIGN_IN);
    expect(facebookJoinProblem(null, null)?.error).toBe(FACEBOOK_NEEDS_SIGN_IN);
  });
});

describe("isFacebookSwitchOn", () => {
  const press = { provider: "facebook", callbackURL: "/account?notice=facebook-on", errorCallbackURL: "/account?via=facebook" };

  it("is the Account page's press, while Facebook sign-in is set up", () => {
    expect(isFacebookSwitchOn("/link-social", press, true)).toBe(true);
    expect(isFacebookSwitchOn("/link-social", { ...press, disableRedirect: true, scopes: undefined }, true)).toBe(true);
  });

  it("is nothing else", () => {
    expect(isFacebookSwitchOn("/link-social", press, false)).toBe(false);
    expect(isFacebookSwitchOn("/unlink-account", press, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social/more", press, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", { ...press, provider: "google" }, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", { ...press, idToken: { token: "x" } }, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", { ...press, scopes: ["user_friends"] }, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", { ...press, additionalParams: { auth_type: "rerequest" } }, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", undefined, true)).toBe(false);
    expect(isFacebookSwitchOn("/link-social", "facebook", true)).toBe(false);
  });
});

describe("withoutFacebookKeys", () => {
  it("empties every key of a Facebook row and leaves the rest", () => {
    const row = withoutFacebookKeys({ providerId: "facebook", accountId: "1", userId: "sam", accessToken: "a", refreshToken: "r", idToken: "i", accessTokenExpiresAt: new Date(), scope: "email" });
    expect(row).toMatchObject({ providerId: "facebook", accountId: "1", userId: "sam", accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scope: null });
  });

  it("leaves a Google row and a password row as they are", () => {
    const google = { providerId: "google", accessToken: "a", idToken: "i" };
    expect(withoutFacebookKeys(google)).toBe(google);
    const password = { providerId: "credential", password: "hash" };
    expect(withoutFacebookKeys(password)).toBe(password);
  });
});

describe("the sentences", () => {
  it("names the button that was pressed", () => {
    expect(outsideSignInProblem("anything", "facebook")).toBe("Signing in with Facebook did not work. Please try again.");
    expect(outsideSignInProblem("anything", undefined)).toBe("Signing in with Google did not work. Please try again.");
    expect(outsideSignInProblem("anything", ["facebook"])).toBe("Signing in with Google did not work. Please try again.");
    expect(outsideSignInProblem("email_not_verified", "facebook")).toContain("Facebook says");
    expect(outsideSignInProblem("email_not_verified", undefined)).toContain("Google says");
    expect(outsideSignInProblem("email_not_found", "facebook")).toContain("Facebook gave us no email address");
  });

  it("tells a person whose address has an account to sign in the old way, and where the switch is", () => {
    const words = outsideSignInProblem(FACEBOOK_NEEDS_SIGN_IN, "facebook");
    expect(words).toContain("Please sign in the way you did before.");
    expect(words).toContain('"Also sign in with Facebook" on your Account page');
    expect(outsideSignInProblem("account_not_linked", "facebook")).toContain('Use "Forgot password" to make it yours');
  });

  it("never shows the address bar's own words", () => {
    expect(outsideSignInProblem("<b>hello</b>", "<i>x</i>")).toBe("Signing in with Google did not work. Please try again.");
    expect(facebookSwitchProblem("<b>hello</b>")).toBe("Connecting Facebook did not work. Please try again.");
  });

  it("has a sentence for each way the switch can fail", () => {
    expect(facebookSwitchProblem("email_does_not_match")).toContain("a different email address");
    expect(facebookSwitchProblem("account_already_linked_to_different_user")).toContain("another account");
    expect(facebookSwitchProblem("email_not_found")).toContain("no email address");
  });
});

describe("resetEmailText", () => {
  it("is the email it always was for an account without Facebook", () => {
    expect(resetEmailText("Connect", "https://connect.example/r/1", false)).toBe(
      "Someone asked to reset the password for this Connect account.\n\nTo choose a new password, open this link within one hour:\nhttps://connect.example/r/1\n\nIf this was not you, ignore this email. Your password stays the same.",
    );
  });

  it("tells an account that signs in with Facebook that it needs no password, and what setting one does", () => {
    const text = resetEmailText("Connect", "https://connect.example/r/1", true);
    expect(text).toContain('This account signs in with Facebook, so you need no password: on the sign-in page, press "Continue with Facebook".');
    expect(text).toContain("If you want a password anyway, open this link within one hour:\nhttps://connect.example/r/1");
    expect(text).toContain("Setting a password switches signing in with Facebook off for this account.");
    expect(text).toContain("If this was not you, ignore this email. Nothing changes.");
  });
});
