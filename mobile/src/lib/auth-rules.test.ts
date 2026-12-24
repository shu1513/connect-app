import { changeOutcome, CODE_RAN_OUT, CODE_TOO_MANY, CODE_WRONG, codeProblem, emailLinks, GENERIC, newPasswordProblem, NO_MATCH, NOT_REACHED, notReachedIn, passwordProblem, signInOutcome, signUpProblem, TOO_MANY, typedCode, type AuthWords } from "./auth-rules";
import { wordsIn } from "./words";
import { APP_NAME } from "../../../src/lib/home/app-name";

describe("what signing in led to", () => {
  it("is signed in when the login tool says so", () => {
    expect(signInOutcome({ data: { token: "t", user: {} }, error: null })).toEqual({ kind: "in" });
  });

  it("asks for the two-step code when the login tool asks for it", () => {
    expect(signInOutcome({ data: { twoFactorRedirect: true }, error: null })).toEqual({ kind: "code" });
  });

  it("leads to 'check your email' when the address is not confirmed", () => {
    expect(signInOutcome({ data: null, error: { status: 403, code: "EMAIL_NOT_VERIFIED" } })).toEqual({ kind: "confirm" });
  });

  it("gives one sentence for a wrong password, no account, and a closed account", () => {
    for (const error of [{ status: 401, code: "INVALID_EMAIL_OR_PASSWORD" }, { status: 400, code: "INVALID_EMAIL" }, { status: 500 }, { status: 403, code: "SOMETHING_ELSE" }]) {
      expect(signInOutcome({ data: null, error })).toEqual({ kind: "problem", words: NO_MATCH });
    }
  });

  it("says so when there were too many attempts, or Connect was not reached", () => {
    expect(signInOutcome({ data: null, error: { status: 429 } })).toEqual({ kind: "problem", words: TOO_MANY });
    expect(signInOutcome({ data: null, error: {} })).toEqual({ kind: "problem", words: NOT_REACHED });
    expect(signInOutcome({ data: null, error: { status: 0, message: "Network request failed" } })).toEqual({ kind: "problem", words: NOT_REACHED });
  });
});

describe("a typed second-step code", () => {
  it("is from the app when it is six digits, with or without spaces", () => {
    expect(typedCode("123456")).toEqual({ kind: "app", code: "123456" });
    expect(typedCode(" 123 456 ")).toEqual({ kind: "app", code: "123456" });
  });

  it("is a backup code otherwise, and keeps its hyphen", () => {
    expect(typedCode("abcde-fghij")).toEqual({ kind: "backup", code: "abcde-fghij" });
    expect(typedCode("12345")).toEqual({ kind: "backup", code: "12345" });
  });

  it("has the website's words when it is not taken", () => {
    expect(codeProblem({ status: 401, code: "INVALID_CODE" })).toEqual({ words: CODE_WRONG, startOver: false });
    expect(codeProblem({ status: 401, code: "INVALID_BACKUP_CODE" })).toEqual({ words: CODE_WRONG, startOver: false });
    expect(codeProblem({ status: 429 })).toEqual({ words: TOO_MANY, startOver: false });
    expect(codeProblem({})).toEqual({ words: NOT_REACHED, startOver: false });
  });

  it("sends the person back to sign in when the server no longer waits for a code", () => {
    expect(codeProblem({ status: 401, code: "INVALID_TWO_FACTOR_COOKIE" })).toEqual({ words: CODE_RAN_OUT, startOver: true, why: "late" });
    expect(codeProblem({ status: 400, code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE" })).toEqual({ words: CODE_TOO_MANY, startOver: true, why: "many" });
  });
});

describe("a problem with a new password or account", () => {
  it("uses the website's sentences", () => {
    expect(passwordProblem({ status: 400, code: "PASSWORD_TOO_SHORT" })).toBe("Use a password of at least 12 characters.");
    expect(passwordProblem({ status: 400, code: "PASSWORD_TOO_LONG" })).toBe("That password is too long.");
    // Our own sentence, by the code (the login tool's own is English only): the one the server sets for it too.
    expect(passwordProblem({ status: 400, code: "PASSWORD_COMPROMISED", message: "Leaked." })).toBe("This password has appeared in a data leak, so it is not safe. Please choose a different one.");
    expect(passwordProblem({ status: 400, code: "INVALID_EMAIL" })).toBe("That email address does not look right.");
    expect(passwordProblem({ status: 429 })).toBe(TOO_MANY);
    expect(passwordProblem({ status: 500 })).toBe(GENERIC);
    expect(passwordProblem({})).toBe(NOT_REACHED);
  });

  it("is caught on the phone first where that is plain", () => {
    const fine = { name: "Ada Lovelace", email: "ada@example.com", password: "a-long-enough-one" };
    expect(signUpProblem(fine)).toBeNull();
    expect(signUpProblem({ ...fine, name: " A " })).toBe("Your name must be 2 to 50 characters long.");
    expect(signUpProblem({ ...fine, email: "  " })).toMatch(/email/);
    expect(signUpProblem({ ...fine, password: "short" })).toBe("Use a password of at least 12 characters.");
    expect(signUpProblem({ ...fine, password: "x".repeat(129) })).toBe("That password is too long.");
  });
});

describe("the links in the emails", () => {
  it("lead to the website by its full address, never to the app", () => {
    expect(emailLinks("https://connect.example")).toEqual({ afterConfirming: "https://connect.example/welcome", newPassword: "https://connect.example/reset-password" });
  });
});

describe("a new password for someone who is signed in", () => {
  it("was changed when the login tool says so in its own way: with the fresh sign-in and the person", () => {
    expect(changeOutcome({ data: { token: "fresh-sign-in", user: { id: "hana" } }, error: null })).toEqual({ kind: "changed" });
  });

  it("is not known when no answer came back, or one with no error and not the login tool's \"done\": never \"changed\", never \"try again\"", () => {
    expect(changeOutcome({ error: {} })).toEqual({ kind: "unknown" });
    expect(changeOutcome({ error: { status: 0 } })).toEqual({ kind: "unknown" });
    for (const data of [undefined, null, {}, "ok", { token: null, user: { id: "hana" } }, { token: "", user: { id: "hana" } }, { token: "fresh-sign-in" }, { token: "fresh-sign-in", user: null }]) expect(changeOutcome({ data, error: null })).toEqual({ kind: "unknown" });
  });

  it("a wrong current password is its own case: the screen has the server's sentence for it", () => {
    expect(changeOutcome({ error: { status: 400, code: "INVALID_PASSWORD" } })).toEqual({ kind: "wrong" });
  });

  it("everything else gets the sentences signing up already has", () => {
    expect(changeOutcome({ error: { status: 400, code: "PASSWORD_TOO_SHORT" } })).toEqual({ kind: "problem", words: "Use a password of at least 12 characters." });
    expect(changeOutcome({ error: { status: 400, code: "PASSWORD_TOO_LONG" } })).toEqual({ kind: "problem", words: "That password is too long." });
    expect(changeOutcome({ error: { status: 400, code: "PASSWORD_COMPROMISED", message: "Leaked." } })).toEqual({ kind: "problem", words: "This password has appeared in a data leak, so it is not safe. Please choose a different one." });
    // Too many tries, also when the last of them was a wrong password; and no answer at all.
    expect(changeOutcome({ error: { status: 429, code: "INVALID_PASSWORD" } })).toEqual({ kind: "problem", words: TOO_MANY });
    expect(changeOutcome({ error: { status: 500 } })).toEqual({ kind: "problem", words: GENERIC });
  });

  it("the two limits the server hands over are looked at on the phone first, as the website's field does", () => {
    const limits = { min: 12, max: 128 };
    expect(newPasswordProblem("a-long-enough-one", limits)).toBeNull();
    expect(newPasswordProblem("x".repeat(12), limits)).toBeNull();
    expect(newPasswordProblem("x".repeat(128), limits)).toBeNull();
    expect(newPasswordProblem("short", limits)).toBe("Use a password of at least 12 characters.");
    expect(newPasswordProblem("x".repeat(129), limits)).toBe("That password is too long.");
  });
});

describe("the same rules in another language (plans/171)", () => {
  const german: AuthWords = { signIn: wordsIn("de", "sign-in"), app: wordsIn("de", "app"), language: "de" };

  it("answer with that language's sentences, the website's own where the website has them", () => {
    expect(signInOutcome({ error: { status: 401, code: "INVALID_EMAIL_OR_PASSWORD" } }, german)).toEqual({ kind: "problem", words: german.signIn.noMatch });
    expect(german.signIn.noMatch).not.toBe(NO_MATCH);
    expect(signInOutcome({ error: {} }, german)).toEqual({ kind: "problem", words: `${APP_NAME} ist nicht erreichbar. Prüfe deine Verbindung und versuche es noch einmal.` });
    expect(notReachedIn(german)).not.toBe(NOT_REACHED);
    expect(codeProblem({ status: 401, code: "INVALID_TWO_FACTOR_COOKIE" }, german)).toEqual({ words: "Das hat zu lange gedauert. Bitte melde dich noch einmal an.", startOver: true, why: "late" });
    expect(codeProblem({ status: 401, code: "INVALID_CODE" }, german)).toEqual({ words: german.signIn.codeWrong, startOver: false });
    expect(passwordProblem({ status: 400, code: "PASSWORD_COMPROMISED", message: "English from the login tool." }, german)).toBe(german.signIn.passwordLeaked);
    expect(signUpProblem({ name: "A", email: "a@example.com", password: "a-long-enough-one" }, german)).toBe(german.signIn.nameWrong);
    expect(signUpProblem({ name: "Ada", email: "", password: "a-long-enough-one" }, german)).toBe("Bitte gib deine E-Mail-Adresse ein.");
    expect(changeOutcome({ error: { status: 429 } }, german)).toEqual({ kind: "problem", words: german.signIn.tooMany });
  });

  it("the limit the server hands over is put into the sentence", () => {
    expect(newPasswordProblem("short", { min: 14, max: 128 })).toBe("Use a password of at least 14 characters.");
    expect(newPasswordProblem("short", { min: 14, max: 128 }, german)).toBe("Verwende ein Passwort mit mindestens 14 Zeichen.");
  });
});
