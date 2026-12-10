/**
 * Testing tool: "Continue with Facebook" (plans/107-continue-with-facebook.md).
 *
 * The rules it tries, each through the login tool's own addresses, the way a browser would:
 *   - a new person joins with Facebook and is in at once, with no confirmation email;
 *   - the Facebook button never opens an account that already exists under the same address;
 *   - only the person signed in to an account can switch Facebook on for it;
 *   - a password set by "Forgot password?" switches Facebook off, and the email says so;
 *   - Connect keeps no key to a Facebook account and no picture from it.
 *
 * What is real and what is pretended:
 *   real       the login tool with Connect's settings, the database, the emails written to the outbox.
 *   pretended  Facebook (its three answers are made up here; nothing is asked of Meta), Google (its one
 *              answer, for the rule about an account that only Facebook opens), the list of leaked
 *              passwords (always "not on the list"), and the browsers (a jar of cookies each).
 *
 * It makes its own people (their email is "fb-<run>-<name>@example.test") and removes them at the end.
 * Nothing leaves this computer. It only runs against a database on this computer whose name ends in "_check".
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/facebook-sign-in-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const SITE = "http://localhost:3000";
// Made-up values: the pretended Facebook below is the only one that ever sees them.
const APP_ID = "1234567890";
process.env.FACEBOOK_CLIENT_ID = APP_ID;
process.env.FACEBOOK_CLIENT_SECRET = "pretend-not-a-secret";
// Google too, for the one rule that is about Google: the pretended Google below answers for it.
process.env.GOOGLE_CLIENT_ID = "made-up-google-id";
process.env.GOOGLE_CLIENT_SECRET = "pretend-not-a-secret";
process.env.BETTER_AUTH_URL = SITE;
process.env.PUBLIC_APP_URL = SITE;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}

type FacebookPerson = { id: string; name: string; email?: string; email_verified?: boolean };

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);

  const RUN = randomBytes(3).toString("hex");
  const address = (name: string) => `fb-${RUN}-${name}@example.test`;

  // The pretended Facebook: who each "code" stands for. Everything else that tries to leave this computer is refused.
  const atFacebook = new Map<string, FacebookPerson>();
  const atGoogle = new Map<string, { id: string; name: string; email: string; nonce?: string }>();
  let askedFacebook = 0;
  const answer = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.hostname === "graph.facebook.com") {
      askedFacebook++;
      if (url.pathname.endsWith("/oauth/access_token")) {
        const sent = new URLSearchParams(typeof init?.body === "string" ? init.body : init?.body instanceof URLSearchParams ? init.body.toString() : url.search);
        return answer({ access_token: `key-for-${sent.get("code")}`, token_type: "bearer", expires_in: 5_000_000 });
      }
      if (url.pathname === "/debug_token") {
        const who = atFacebook.get((url.searchParams.get("input_token") ?? "").replace("key-for-", ""));
        return answer({ data: who ? { is_valid: true, app_id: APP_ID, user_id: who.id } : { is_valid: false } });
      }
      if (url.pathname === "/me") {
        const key = (new Headers(init?.headers).get("authorization") ?? "").replace("Bearer key-for-", "");
        const who = atFacebook.get(key);
        if (!who) return new Response("{}", { status: 400 });
        return answer({ ...who, picture: { data: { height: 50, width: 50, is_silhouette: false, url: "https://pictures.example.test/face.jpg" } } });
      }
    }
    // The pretended Google: one answer, saying who signed in, with a confirmed address.
    if (url.hostname === "oauth2.googleapis.com") {
      const sent = new URLSearchParams(typeof init?.body === "string" ? init.body : init?.body instanceof URLSearchParams ? init.body.toString() : "");
      const who = atGoogle.get(sent.get("code") ?? "");
      if (!who) return new Response("{}", { status: 400 });
      const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
      const now = Math.floor(Date.now() / 1000);
      const claims = { iss: "https://accounts.google.com", aud: process.env.GOOGLE_CLIENT_ID, sub: who.id, email: who.email, email_verified: true, name: who.name, nonce: who.nonce, iat: now, exp: now + 600 };
      return answer({ access_token: "made-up", token_type: "Bearer", expires_in: 600, id_token: `${part({ alg: "RS256", typ: "JWT" })}.${part(claims)}.made-up` });
    }
    // The list of leaked passwords: nothing on it.
    if (url.hostname === "api.pwnedpasswords.com") return new Response("", { status: 200 });
    throw new Error(`The check tried to reach ${url.hostname}: nothing may leave this computer.`);
  }) as typeof fetch;

  const { db, schema } = await import("../src/db");
  const { auth, facebookSignInConfigured } = await import("../src/lib/auth");
  const { FACEBOOK, FACEBOOK_NEEDS_SIGN_IN, FACEBOOK_ONLY_ACCOUNT } = await import("../src/lib/facebook-sign-in");
  const { signInStands, signInWaysOf, stopFacebookFor } = await import("../src/lib/facebook-sign-in-store");
  check("Facebook sign-in is on while its two settings are there", facebookSignInConfigured);

  /** A browser: its cookies, and one request to the login tool. */
  type Browser = Map<string, string>;
  const browser = (): Browser => new Map();
  async function ask(jar: Browser, method: "GET" | "POST", path: string, body?: unknown): Promise<Response> {
    const headers = new Headers({ origin: SITE });
    if (jar.size > 0) headers.set("cookie", [...jar].map(([name, value]) => `${name}=${value}`).join("; "));
    if (body !== undefined) headers.set("content-type", "application/json");
    // The login tool counts presses (three sign-ins in ten seconds, and with no network address here, for everyone
    // together). The check presses faster than a person, so the count is emptied before each press.
    await db.delete(schema.rateLimit);
    const response = await auth.handler(new Request(`${SITE}/api/auth${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" }));
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      const [name, value] = [pair.slice(0, at), pair.slice(at + 1)];
      if (value === "" || /max-age=0/i.test(cookie)) jar.delete(name);
      else jar.set(name, value);
    }
    return response;
  }
  const signedInAs = async (jar: Browser): Promise<string | null> => {
    const response = await ask(jar, "GET", "/get-session");
    const session = (await response.json().catch(() => null)) as { user?: { id?: string } } | null;
    return session?.user?.id ?? null;
  };
  /** The page a press ended on, as path and question part. A page on any other site is given whole, so that it matches nothing. */
  const landing = (response: Response) => {
    const to = response.headers.get("location");
    if (!to) return `(no page: ${response.status})`;
    const url = new URL(to, SITE);
    return url.origin === SITE ? `${url.pathname}${url.search}` : url.href;
  };
  /** Goes to the pretended Facebook (or Google) as `who` and comes back, from a button's own first answer. */
  async function throughFacebook(jar: Browser, start: Response, who: string, company: "facebook" | "google" = "facebook"): Promise<string> {
    const begun = (await start.json().catch(() => null)) as { url?: string } | null;
    if (!begun?.url) return `(not begun: ${start.status})`;
    const sent = new URL(begun.url).searchParams;
    const person = atGoogle.get(who);
    if (company === "google" && person) person.nonce = sent.get("nonce") ?? undefined;
    return landing(await ask(jar, "GET", `/callback/${company}?code=${encodeURIComponent(who)}&state=${encodeURIComponent(sent.get("state") ?? "")}`));
  }
  /** "Continue with Google" on the sign-in page. */
  const pressGoogle = async (jar: Browser, who: string) => throughFacebook(jar, await ask(jar, "POST", "/sign-in/social", { provider: "google", callbackURL: "/", errorCallbackURL: "/login", disableRedirect: true }), who, "google");
  const waysOf = async (userId: string) => (await signInWaysOf(userId)).sort().join();
  /** "Continue with Facebook" on the sign-in page. */
  const pressFacebook = async (jar: Browser, who: string) =>
    throughFacebook(jar, await ask(jar, "POST", "/sign-in/social", { provider: FACEBOOK, callbackURL: "/", errorCallbackURL: `/login?via=${FACEBOOK}`, disableRedirect: true }), who);
  /** "Also sign in with Facebook" on the Account page. */
  const pressSwitch = async (jar: Browser, who: string) =>
    throughFacebook(jar, await ask(jar, "POST", "/link-social", { provider: FACEBOOK, callbackURL: "/account?notice=facebook-on", errorCallbackURL: `/account?via=${FACEBOOK}`, disableRedirect: true }), who);

  const userOf = async (email: string) => (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0];
  const facebookRowsOf = async (userId: string) => db.select().from(schema.account).where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, FACEBOOK)));
  const emailsTo = async (email: string, kind: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), eq(schema.emailOutbox.kind, kind))).orderBy(desc(schema.emailOutbox.createdAt));
  const PASSWORD = `pw-${randomBytes(12).toString("base64url")}`;
  /** A person who joined with an email address and a password. `confirmed` says whether they opened the link. */
  async function withPassword(name: string, confirmed: boolean) {
    await ask(browser(), "POST", "/sign-up/email", { name: `Check ${name}`, email: address(name), password: PASSWORD, callbackURL: "/welcome" });
    const person = await userOf(address(name));
    if (confirmed) await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, person.id));
    return person;
  }
  const signInWithPassword = async (jar: Browser, name: string, password = PASSWORD) => (await ask(jar, "POST", "/sign-in/email", { email: address(name), password })).status;
  /** "Forgot password?" as far as the email; gives the email's words and the key in its link. */
  async function forgot(name: string) {
    await ask(browser(), "POST", "/request-password-reset", { email: address(name), redirectTo: "/reset-password" });
    let body = "";
    for (let tries = 0; tries < 40 && !body; tries++) {
      body = (await emailsTo(address(name), "reset"))[0]?.body ?? "";
      if (!body) await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const link = body.match(/https?:\/\/\S+/)?.[0] ?? "";
    const token = link ? (new URL(link).pathname.split("/").pop() ?? "") : "";
    return { body, token };
  }

  try {
    console.log("\nA new person joins with Facebook");
    atFacebook.set("sam", { id: `fb-${RUN}-1`, name: "Sam Check", email: address("sam") });
    const samsBrowser = browser();
    check("Sam lands on the page he was heading for", (await pressFacebook(samsBrowser, "sam")) === "/", "");
    const sam = await userOf(address("sam"));
    check("Sam has an account, and its address counts as confirmed", Boolean(sam?.emailVerified), sam);
    check("Sam is signed in", (await signedInAs(samsBrowser)) === sam?.id);
    check("no confirmation email was written for Sam", (await emailsTo(address("sam"), "confirm")).length === 0);
    check("Facebook's picture is not kept", sam?.image === null || sam?.image === undefined, sam?.image);
    const samsRow = (await facebookRowsOf(sam.id))[0];
    check("no key to Sam's Facebook account is kept", Boolean(samsRow) && samsRow.accessToken === null && samsRow.refreshToken === null && samsRow.idToken === null && samsRow.accessTokenExpiresAt === null, samsRow);
    const samAgain = browser();
    check("Sam signs in again with one press, on another browser", (await pressFacebook(samAgain, "sam")) === "/" && (await signedInAs(samAgain)) === sam.id);
    const samsRowAfter = (await facebookRowsOf(sam.id))[0];
    check("still no key after the second sign-in", samsRowAfter.accessToken === null && samsRowAfter.idToken === null, samsRowAfter);

    console.log("\nThe Facebook button never opens an account that already exists");
    const anna = await withPassword("anna", true);
    atFacebook.set("mark-as-anna", { id: `fb-${RUN}-2`, name: "Mark Stranger", email: address("anna") });
    const marksBrowser = browser();
    check("a stranger whose Facebook reports Anna's address is sent back to the sign-in page", (await pressFacebook(marksBrowser, "mark-as-anna")) === `/login?via=${FACEBOOK}&error=${FACEBOOK_NEEDS_SIGN_IN}&error_description=${encodeURIComponent("This address already has an account. Sign in to it first.").replace(/%20/g, "+")}`, await pressFacebook(browser(), "mark-as-anna"));
    check("he is not signed in", (await signedInAs(marksBrowser)) === null);
    check("nothing was joined to Anna's account", (await facebookRowsOf(anna.id)).length === 0);
    // Signed in to an account of his own, he fares no better.
    atFacebook.set("mark", { id: `fb-${RUN}-3`, name: "Mark Stranger", email: address("mark") });
    const marksOwn = browser();
    const marksLanding = await pressFacebook(marksOwn, "mark");
    const mark = await userOf(address("mark"));
    check("(the stranger has an account of his own)", marksLanding === "/" && Boolean(mark), marksLanding);
    check("signed in to his own account, the stranger is refused as well", (await pressFacebook(marksOwn, "mark-as-anna")).startsWith(`/login?via=${FACEBOOK}&error=${FACEBOOK_NEEDS_SIGN_IN}`) && (await facebookRowsOf(anna.id)).length === 0);
    check("and he is still signed in as himself only", (await signedInAs(marksOwn)) === mark.id);

    const vera = await withPassword("vera", false);
    atFacebook.set("vera", { id: `fb-${RUN}-4`, name: "Vera Check", email: address("vera") });
    check("an account that never confirmed its address is not opened either", (await pressFacebook(browser(), "vera")).startsWith(`/login?via=${FACEBOOK}&error=account_not_linked`) && (await facebookRowsOf(vera.id)).length === 0);

    console.log("\nOnly the person signed in to an account switches Facebook on for it");
    atFacebook.set("anna", { id: `fb-${RUN}-5`, name: "Anna Check", email: address("anna") });
    atFacebook.set("anna-other-address", { id: `fb-${RUN}-6`, name: "Anna Check", email: address("anna-elsewhere") });
    const annasBrowser = browser();
    check("Anna signs in with her password", (await signInWithPassword(annasBrowser, "anna")) === 200);
    check("a Facebook account under another address is not joined", (await pressSwitch(annasBrowser, "anna-other-address")).startsWith(`/account?via=${FACEBOOK}&error=email_does_not_match`) && (await facebookRowsOf(anna.id)).length === 0, await pressSwitch(annasBrowser, "anna-other-address"));
    check("her own Facebook account is joined, and she is back on the Account page", (await pressSwitch(annasBrowser, "anna")) === "/account?notice=facebook-on");
    const annasRows = await facebookRowsOf(anna.id);
    check("one Facebook account signs in to Anna's account, with no key kept", annasRows.length === 1 && annasRows[0].accessToken === null && annasRows[0].idToken === null, annasRows);
    const annaLater = browser();
    check("from then on the Facebook button opens her account", (await pressFacebook(annaLater, "anna")) === "/" && (await signedInAs(annaLater)) === anna.id);
    check("the stranger's Facebook account still does not", (await pressFacebook(browser(), "mark-as-anna")).includes("error="));
    // Anna's Facebook account, after its address there was changed to Mark's: the address now fits Mark's account,
    // so what refuses it is that it already signs in to Anna's.
    atFacebook.set("anna-with-marks-address", { id: `fb-${RUN}-5`, name: "Anna Check", email: address("mark") });
    check("a Facebook account that signs in to one account is not joined to a second", (await pressSwitch(marksOwn, "anna-with-marks-address")).startsWith(`/account?via=${FACEBOOK}&error=account_already_linked_to_different_user`), await pressSwitch(marksOwn, "anna-with-marks-address"));
    const annasStill = await facebookRowsOf(anna.id);
    check("it still signs in to the first, and the second has only its own", annasStill.length === 1 && annasStill[0].accountId === `fb-${RUN}-5` && (await facebookRowsOf(mark.id)).length === 1 && (await facebookRowsOf(mark.id))[0].accountId === `fb-${RUN}-3`);
    check("nobody who is signed out can press the switch", (await ask(browser(), "POST", "/link-social", { provider: FACEBOOK, callbackURL: "/account", disableRedirect: true })).status === 401);

    console.log("\nThe switch is the only thing that address does");
    const refused = async (path: string, body: unknown) => (await ask(annasBrowser, "POST", path, body)).status;
    check("joining Google is still switched off", (await refused("/link-social", { provider: "google", callbackURL: "/account" })) === 404);
    check("a token handed in by the browser is refused", (await refused("/link-social", { provider: FACEBOOK, callbackURL: "/account", idToken: { token: "made-up" } })) === 404);
    check("asking Facebook for more than name and address is refused", (await refused("/link-social", { provider: FACEBOOK, callbackURL: "/account", scopes: ["user_friends"] })) === 404);
    check("the login tool's own unlinking stays switched off", (await refused("/unlink-account", { providerId: FACEBOOK })) === 404);
    const tokenBrowser = browser();
    const withToken = await ask(tokenBrowser, "POST", "/sign-in/social", { provider: FACEBOOK, idToken: { token: "made-up", accessToken: "key-for-sam" } });
    const tokenAnswer = (await withToken.json().catch(() => null)) as { code?: string } | null;
    check("a token handed in at sign-in is refused as a way that is switched off, though it names a real person", withToken.status !== 200 && tokenAnswer?.code === "ID_TOKEN_NOT_SUPPORTED" && (await signedInAs(tokenBrowser)) === null, tokenAnswer);

    console.log("\n\"Forgot password?\" on an account that signs in with Facebook");
    const samsEmail = await forgot("sam");
    check("the email tells Sam he needs no password", samsEmail.body.includes("signs in with Facebook") && samsEmail.body.includes("Continue with Facebook"), samsEmail.body);
    check("and that setting one switches Facebook off", samsEmail.body.includes("switches signing in with Facebook off"));
    check("Facebook still works for Sam while he has only asked", (await pressFacebook(browser(), "sam")) === "/");
    const newPassword = `pw-${randomBytes(12).toString("base64url")}`;
    check("Sam sets a password anyway", (await ask(browser(), "POST", "/reset-password", { newPassword, token: samsEmail.token })).status === 200);
    check("Facebook is switched off for his account", (await facebookRowsOf(sam.id)).length === 0);
    check("every browser of his is signed out", (await signedInAs(samsBrowser)) === null && (await signedInAs(samAgain)) === null);
    check("the Facebook button no longer opens his account", (await pressFacebook(browser(), "sam")).startsWith(`/login?via=${FACEBOOK}&error=${FACEBOOK_NEEDS_SIGN_IN}`));
    const samWithPassword = browser();
    check("he is in with his new password", (await signInWithPassword(samWithPassword, "sam", newPassword)) === 200);
    check("and switches Facebook on again from his Account page", (await pressSwitch(samWithPassword, "sam")) === "/account?notice=facebook-on" && (await facebookRowsOf(sam.id)).length === 1);
    const plain = await withPassword("paula", true);
    const paulasEmail = await forgot("paula");
    check("an account without Facebook gets the email it always got", paulasEmail.body.includes("To choose a new password") && !paulasEmail.body.includes("Facebook"), paulasEmail.body);

    console.log("\nSomeone joined with another person's address before she ever came");
    atFacebook.set("mark-as-zoe", { id: `fb-${RUN}-7`, name: "Mark Stranger", email: address("zoe") });
    const squatter = browser();
    await pressFacebook(squatter, "mark-as-zoe");
    const zoe = await userOf(address("zoe"));
    check("(the stranger holds an account under Zoe's address)", (await signedInAs(squatter)) === zoe?.id);
    const zoesEmail = await forgot("zoe");
    check("Zoe sets her own password", (await ask(browser(), "POST", "/reset-password", { newPassword, token: zoesEmail.token })).status === 200);
    check("the stranger is signed out", (await signedInAs(squatter)) === null);
    check("and his Facebook account no longer opens her account", (await pressFacebook(squatter, "mark-as-zoe")).includes(`error=${FACEBOOK_NEEDS_SIGN_IN}`) && (await signedInAs(squatter)) === null && (await facebookRowsOf(zoe.id)).length === 0);

    console.log("\nThe same, when she comes with Google instead");
    atFacebook.set("mark-as-yara", { id: `fb-${RUN}-10`, name: "Mark Stranger", email: address("yara") });
    await pressFacebook(browser(), "mark-as-yara");
    const yara = await userOf(address("yara"));
    atGoogle.set("yara", { id: `g-${RUN}-1`, name: "Yara Check", email: address("yara") });
    const yarasBrowser = browser();
    check("Google is not joined to an account that only Facebook opens", (await pressGoogle(yarasBrowser, "yara")).startsWith(`/login?error=${FACEBOOK_ONLY_ACCOUNT}`), await pressGoogle(browser(), "yara"));
    check("she is not signed in to it, and it has no Google sign-in", (await signedInAs(yarasBrowser)) === null && (await waysOf(yara.id)) === FACEBOOK);
    const yarasEmail = await forgot("yara");
    check("she sets a password, which puts the stranger's Facebook out", (await ask(browser(), "POST", "/reset-password", { newPassword, token: yarasEmail.token })).status === 200 && (await waysOf(yara.id)) === "credential");
    check("and now Google is joined, as for any account with a confirmed address", (await pressGoogle(yarasBrowser, "yara")) === "/" && (await signedInAs(yarasBrowser)) === yara.id && (await waysOf(yara.id)) === "credential,google");
    atGoogle.set("anna", { id: `g-${RUN}-2`, name: "Anna Check", email: address("anna") });
    check("an account with a password and Facebook still takes Google as before", (await pressGoogle(browser(), "anna")) === "/" && (await waysOf(anna.id)) === "credential,facebook,google");

    console.log("\nWhat Facebook may answer");
    atFacebook.set("no-address", { id: `fb-${RUN}-8`, name: "Phone Only" });
    check("no email address from Facebook: no account, and a sentence for it", (await pressFacebook(browser(), "no-address")) === `/login?via=${FACEBOOK}&error=email_not_found`);
    atFacebook.set("not-confirmed", { id: `fb-${RUN}-9`, name: "Not Confirmed", email: address("notconfirmed"), email_verified: false });
    check("an address Facebook itself calls not confirmed: refused", (await pressFacebook(browser(), "not-confirmed")).startsWith(`/login?via=${FACEBOOK}&error=email_not_verified`));
    check("and no account was made for it", (await userOf(address("notconfirmed"))) === undefined);
    check("someone Facebook does not know: no account", (await pressFacebook(browser(), "nobody")).includes("error="));

    console.log("\nAn admin, and the person's own \"Stop signing in with Facebook\"");
    await db.insert(schema.admins).values({ userId: mark.id });
    check("an admin cannot sign in with Facebook (it would skip the second step)", (await pressFacebook(browser(), "mark")).includes("error="));
    await db.delete(schema.admins).where(eq(schema.admins.userId, mark.id));
    // The second look at a joined Facebook row asks the database whether the sign-in is still there.
    const [marksSignIn] = await db.select({ id: schema.session.id }).from(schema.session).where(eq(schema.session.userId, mark.id)).limit(1);
    check("a sign-in that is in the database stands, for its own account only", Boolean(marksSignIn) && (await signInStands(marksSignIn.id, mark.id)) === true && (await signInStands(marksSignIn.id, anna.id)) === false);
    await db.update(schema.session).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.session.id, marksSignIn.id));
    check("one that has run out does not", (await signInStands(marksSignIn.id, mark.id)) === false);
    await db.delete(schema.session).where(eq(schema.session.id, marksSignIn.id));
    check("and one that was removed does not", (await signInStands(marksSignIn.id, mark.id)) === false);
    check("Facebook as the only way in cannot be stopped", (await stopFacebookFor(mark.id, true)) === false && (await facebookRowsOf(mark.id)).length === 1);
    // Google beside Facebook, and no password: Google counts as a way in only while Google sign-in is set up.
    atFacebook.set("gina", { id: `fb-${RUN}-11`, name: "Gina Check", email: address("gina") });
    atGoogle.set("gina", { id: `g-${RUN}-3`, name: "Gina Check", email: address("gina") });
    const ginasBrowser = browser();
    await pressGoogle(ginasBrowser, "gina");
    const gina = await userOf(address("gina"));
    await db.insert(schema.account).values({ id: `fb-${RUN}-gina`, accountId: `fb-${RUN}-11`, providerId: FACEBOOK, userId: gina.id });
    check("with only a Google sign-in beside it, and Google not set up, it cannot be stopped either", (await waysOf(gina.id)) === "facebook,google" && (await stopFacebookFor(gina.id, false)) === false && (await facebookRowsOf(gina.id)).length === 1);
    check("with Google set up, it can", (await stopFacebookFor(gina.id, true)) === true && (await waysOf(gina.id)) === "google");
    check("with a password beside it, it can", (await stopFacebookFor(anna.id, false)) === true && (await facebookRowsOf(anna.id)).length === 0 && (await waysOf(anna.id)) === "credential,google");
    check("stopping what is not on changes nothing", (await stopFacebookFor(plain.id, false)) === true && (await waysOf(plain.id)) === "credential");
    check("Facebook was asked only by this check's own presses", askedFacebook > 0);
  } finally {
    const made = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `fb-${RUN}-%@example.test`))).map((row) => row.id);
    if (made.length > 0) {
      await db.delete(schema.admins).where(inArray(schema.admins.userId, made));
      await db.delete(schema.user).where(inArray(schema.user.id, made));
    }
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `fb-${RUN}-%@example.test`));
    const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `fb-${RUN}-%@example.test`));
    check("the check's own people are removed", left.length === 0, left);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
