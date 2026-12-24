import { beforeEach, describe, expect, it, vi } from "vitest";

// The gate itself, with the two things it asks (the switches, and who is logged in) stood in for.
vi.mock("server-only", () => ({}));
const switches = vi.fn();
const signedInFrom = vi.fn();
vi.mock("@/lib/safety/switches", () => ({ switches: () => switches() }));
vi.mock("@/lib/session", () => ({ signedInFrom: (headers: Headers) => signedInFrom(headers) }));
// The one thing the gate may read from the database itself: whether an account is a founder's (for a language still closed).
const founders = vi.fn();
vi.mock("@/db", async () => ({ db: { select: () => ({ from: () => ({ where: () => founders() }) }) }, schema: await vi.importActual("@/db/schema") }));

import { APP_NAME } from "../home/app-name";
import { appRequest, refuse } from "./gate";
import { APP_HEADER, LANGUAGE_HEADER, SIGN_IN_HEADER } from "./rules";

const person = { id: "u1", name: "Maria", email: "maria@example.test", kept: { language: null, languageChosen: false }, timeZone: null, paused: false, emailVerified: true, welcomed: true, closed: false, twoFactorEnabled: false, sessionCreatedAt: new Date() };
const ask = (headers: Record<string, string>) => new Request("https://connect.example/api/app/anything", { headers });
const app = (more: Record<string, string> = {}) => ask({ [APP_HEADER]: "android 1.0.0", ...more });
/** The refusal's code; or "let in" for a real answer of the gate (one that names the app that asked), and never for anything else. */
const code = async (result: unknown) => {
  if (result instanceof Response) return ((await result.json()) as { error: { code: string } }).error.code;
  const asked = result as { client?: { platform?: string; version?: string }; switches?: unknown; updateNeeded?: unknown; person?: unknown } | undefined;
  const whole =
    asked?.client?.platform === "android" && asked.client.version === "1.0.0" && typeof asked.switches === "object" && asked.switches !== null && typeof asked.updateNeeded === "boolean" && "person" in asked;
  return whole ? "let in" : "neither a refusal nor an answer";
};

beforeEach(() => {
  switches.mockReset().mockResolvedValue({ appOldestVersion: "", openLanguages: [] });
  signedInFrom.mockReset().mockResolvedValue(null);
  founders.mockReset().mockResolvedValue([]);
});

describe("the language the gate answers in (plans/171)", () => {
  const languageOf = async (headers: Record<string, string>, who: "anyone" | "member" = "anyone") => {
    const result = await appRequest(app(headers), who);
    return result instanceof Response ? "refused" : result.language;
  };
  const kept = (language: string | null, languageChosen: boolean) => ({ ...person, kept: { language, languageChosen } });

  it("is the phone's first language that the founder has opened, and English otherwise", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de", "ja"] });
    expect(await languageOf({ [LANGUAGE_HEADER]: "de-CH,de,en" })).toBe("de");
    expect(await languageOf({ [LANGUAGE_HEADER]: "fr-FR,ja-JP" })).toBe("ja");
    expect(await languageOf({ [LANGUAGE_HEADER]: "fr-FR" })).toBe("en");
    expect(await languageOf({ [LANGUAGE_HEADER]: "not a language at all {}" })).toBe("en");
  });

  it("a copy of the app from before this plan says nothing, and gets English", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    expect(await languageOf({})).toBe("en");
    // What a browser would say is not the app's mark, and is not read.
    expect(await languageOf({ "accept-language": "de" })).toBe("en");
    // Also for someone signed in who chose German on the website: the old copy's own screens are English.
    signedInFrom.mockResolvedValue(kept("de", true));
    expect(await languageOf({ [SIGN_IN_HEADER]: "s=1", "accept-language": "de" }, "member")).toBe("en");
    expect(await languageOf({ [SIGN_IN_HEADER]: "s=1", [LANGUAGE_HEADER]: "ja" }, "member")).toBe("de");
  });

  it("nothing is open until the founder ticks a language", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: [] });
    expect(await languageOf({ [LANGUAGE_HEADER]: "de" })).toBe("en");
    expect(founders).not.toHaveBeenCalled();
  });

  it("the person's own choice comes before the phone's language; a language the account only learned does not", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de", "ja"] });
    const signedIn = { [SIGN_IN_HEADER]: "s=1", [LANGUAGE_HEADER]: "de" };
    signedInFrom.mockResolvedValue(kept("ja", true));
    expect(await languageOf(signedIn, "member")).toBe("ja");
    signedInFrom.mockResolvedValue(kept("en", true));
    expect(await languageOf(signedIn, "member")).toBe("en");
    signedInFrom.mockResolvedValue(kept("ja", false));
    expect(await languageOf(signedIn, "member")).toBe("de");
    expect(founders).not.toHaveBeenCalled();
  });

  it("a chosen language that is closed does not count, except for a founder's account", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    const signedIn = { [SIGN_IN_HEADER]: "s=1", [LANGUAGE_HEADER]: "de" };
    signedInFrom.mockResolvedValue(kept("ja", true));
    // Not a founder: the closed choice does not count, and the phone's open language does.
    expect(await languageOf(signedIn, "member")).toBe("de");
    founders.mockResolvedValue([{ userId: "u1" }]);
    expect(await languageOf(signedIn, "member")).toBe("ja");
  });

  it("never keeps a request out: when the language cannot be worked out, the answer is in English", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    signedInFrom.mockResolvedValue(kept("ja", true));
    founders.mockRejectedValue(new Error("the database did not answer"));
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    // "End call now", a report and a block come through this gate.
    expect(await languageOf({ [SIGN_IN_HEADER]: "s=1", [LANGUAGE_HEADER]: "de" }, "member")).toBe("en");
    expect(said).toHaveBeenCalledTimes(1);
    said.mockRestore();
  });
});

describe("a refusal is said in the asker's language (plans/171, piece 1c)", () => {
  const said = async (result: unknown) => (result instanceof Response ? ((await result.json()) as { error: { message: string } }).error.message : "let in");
  const german = { [LANGUAGE_HEADER]: "de-DE,en" };

  it("in English while German is closed, and for a copy of the app that names no language", async () => {
    expect(await said(await appRequest(app(german), "member"))).toBe("Please sign in.");
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    expect(await said(await appRequest(app(), "member"))).toBe("Please sign in.");
  });

  it("in German once it is open: each of the gate's own refusals", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    expect(await said(await appRequest(app(german), "member"))).toBe("Bitte melde dich an.");
    const signed = () => app({ ...german, [SIGN_IN_HEADER]: "s=1" });
    signedInFrom.mockResolvedValue({ ...person, emailVerified: false });
    expect(await said(await appRequest(signed(), "member"))).toBe("Bitte bestätige zuerst deine E-Mail-Adresse. Öffne den Link in der E-Mail, die wir dir geschickt haben.");
    signedInFrom.mockResolvedValue({ ...person, welcomed: false });
    expect(await said(await appRequest(signed(), "member"))).toBe("Bitte stimme den aktuellen Bedingungen zu, um weiterzumachen.");
    signedInFrom.mockResolvedValue({ ...person, paused: true });
    expect(await said(await appRequest(signed(), "active"))).toBe("Dein Konto ist pausiert.");
  });

  it("\"please update\" in the phone's own language, with the app's name put in", async () => {
    switches.mockResolvedValue({ appOldestVersion: "1.0.1", openLanguages: ["de"] });
    expect(await said(await appRequest(app(german), "anyone"))).toBe(`Diese Version der App von ${APP_NAME} ist zu alt. Bitte aktualisiere die App, um weiterzumachen.`);
    expect(await said(await appRequest(app(), "anyone"))).toBe(`This version of the ${APP_NAME} app is too old. Please update the app to carry on.`);
  });

  it("the person's own choice decides, not the phone: someone who chose English reads English on a German phone", async () => {
    switches.mockResolvedValue({ appOldestVersion: "", openLanguages: ["de"] });
    signedInFrom.mockResolvedValue({ ...person, paused: true, kept: { language: "en", languageChosen: true } });
    expect(await said(await appRequest(app({ ...german, [SIGN_IN_HEADER]: "s=1" }), "active"))).toBe("Your account is paused.");
  });

  it("an address's own refusal is said in the language it hands over, and in English when it hands over none", async () => {
    expect(((await refuse("not_found", undefined, undefined, "de").json()) as { error: { message: string } }).error.message).toBe("Nicht gefunden.");
    expect(((await refuse("not_found").json()) as { error: { message: string } }).error.message).toBe("Not found.");
    expect(((await refuse("not_valid", "Its own sentence.", undefined, "de").json()) as { error: { message: string } }).error.message).toBe("Its own sentence.");
  });
});

describe("the gate for the app's addresses", () => {
  it("refuses what does not come the app's way, before anything is read", async () => {
    expect(await code(await appRequest(ask({}), "anyone"))).toBe("not_the_app");
    expect(await code(await appRequest(app({ "sec-fetch-site": "same-origin" }), "anyone"))).toBe("not_the_app");
    expect(switches).not.toHaveBeenCalled();
    expect(signedInFrom).not.toHaveBeenCalled();
  });

  it("refuses a copy that is too old, at every address but the opening one", async () => {
    switches.mockResolvedValue({ appOldestVersion: "1.0.1", openLanguages: [] });
    signedInFrom.mockResolvedValue(person);
    const refused = await appRequest(app({ [SIGN_IN_HEADER]: "s=1" }), "member");
    expect(refused instanceof Response && refused.status).toBe(426);
    expect(await code(refused)).toBe("update_needed");
    // An address for anyone is no exception: only the opening address answers a copy that is too old.
    expect(await code(await appRequest(app(), "anyone"))).toBe("update_needed");
    const opening = await appRequest(app(), "anyone", { opening: true });
    expect(opening instanceof Response).toBe(false);
    expect(!(opening instanceof Response) && opening.updateNeeded).toBe(true);
  });

  it("answers a safety address for a member also with terms still to accept, and nothing else (plans/91)", async () => {
    const owing = { ...person, welcomed: false };
    const signedIn = app({ [SIGN_IN_HEADER]: "s=1" });
    signedInFrom.mockResolvedValue(owing);
    expect(await code(await appRequest(signedIn, "member"))).toBe("welcome_needed");
    expect(await code(await appRequest(signedIn, "member", { safety: true }))).toBe("let in");
    // An address for someone who may act stays shut, safety or not; and a paused person is let in as before.
    expect(await code(await appRequest(signedIn, "active", { safety: true }))).toBe("welcome_needed");
    signedInFrom.mockResolvedValue({ ...owing, paused: true });
    expect(await code(await appRequest(signedIn, "member", { safety: true }))).toBe("let in");
    // Still not for nobody, a closed account, or an email address that is not confirmed.
    signedInFrom.mockResolvedValue({ ...owing, emailVerified: false });
    expect(await code(await appRequest(signedIn, "member", { safety: true }))).toBe("confirm_email");
    signedInFrom.mockResolvedValue({ ...owing, closed: true });
    expect(await code(await appRequest(signedIn, "member", { safety: true }))).toBe("not_signed_in");
    signedInFrom.mockResolvedValue(null);
    expect(await code(await appRequest(signedIn, "member", { safety: true }))).toBe("not_signed_in");
  });

  it("reads the sign-in from the app's own header, never from a cookie that came along", async () => {
    signedInFrom.mockResolvedValue(person);
    // A browser's cookie, with the app's header added by a page: nobody is read at all.
    expect(await code(await appRequest(app({ cookie: "better-auth.session_token=stolen" }), "member"))).toBe("not_signed_in");
    expect(signedInFrom).not.toHaveBeenCalled();

    const result = await appRequest(app({ cookie: "better-auth.session_token=ambient", [SIGN_IN_HEADER]: "better-auth.session_token=mine" }), "member");
    expect(result instanceof Response).toBe(false);
    expect(!(result instanceof Response) && result.person?.id).toBe("u1");
    const [handed] = signedInFrom.mock.calls[0] as [Headers];
    expect(handed.get("cookie")).toBe("better-auth.session_token=mine");
    expect([...handed.keys()]).toEqual(["cookie"]);
    // (Reading a login never extends it, here or anywhere: src/lib/session.ts. Only the phone's own request to the login tool does.)
  });

  it("does not read a sign-in that could not be one", async () => {
    signedInFrom.mockResolvedValue(person);
    for (const value of ["", "no-pairs-here", "a=\u00fc", "x".repeat(5000) + "=1"]) {
      signedInFrom.mockClear();
      expect(await code(await appRequest(app({ [SIGN_IN_HEADER]: value }), "member")), JSON.stringify(value.slice(0, 20))).toBe("not_signed_in");
      expect(signedInFrom).not.toHaveBeenCalled();
    }
  });

  it("lets in whom the address is for, and names what is missing for the others", async () => {
    const signed = () => app({ [SIGN_IN_HEADER]: "s=1" });
    expect(await code(await appRequest(app(), "member"))).toBe("not_signed_in");
    const guest = await appRequest(app(), "anyone");
    expect(await code(guest)).toBe("let in");
    expect(!(guest instanceof Response) && guest.person).toBeNull();

    signedInFrom.mockResolvedValue({ ...person, welcomed: false });
    expect(await code(await appRequest(signed(), "confirmed"))).toBe("let in");
    expect(await code(await appRequest(signed(), "member"))).toBe("welcome_needed");

    signedInFrom.mockResolvedValue({ ...person, paused: true });
    expect(await code(await appRequest(signed(), "member"))).toBe("let in");
    expect(await code(await appRequest(signed(), "active"))).toBe("paused");
  });

  it("answers a closed account exactly as it answers nobody", async () => {
    const nobody = await appRequest(app(), "member");
    signedInFrom.mockResolvedValue({ ...person, closed: true });
    const closed = await appRequest(app({ [SIGN_IN_HEADER]: "s=1" }), "member");
    expect(closed instanceof Response && nobody instanceof Response).toBe(true);
    expect((closed as Response).status).toBe((nobody as Response).status);
    expect(await (closed as Response).text()).toBe(await (nobody as Response).text());
    const open = await appRequest(app({ [SIGN_IN_HEADER]: "s=1" }), "anyone");
    expect(!(open instanceof Response) && open.person).toBeNull();
  });

  it("marks every answer as not to be kept", async () => {
    const refused = (await appRequest(ask({}), "anyone")) as Response;
    expect(refused.headers.get("cache-control")).toBe("private, no-store");
  });
});
