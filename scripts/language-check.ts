/**
 * Testing tool: the groundwork of "the app in your language" (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1a), against a database made for checking. It makes its own people, signs them up and in through the
 * login tool itself with real requests, touches no others, needs neither Stripe nor the running app, and removes
 * what it made. The founder's list of open languages is put back as it was.
 *
 * It empties the login tool's count of presses as it goes, so it only runs against a database on this
 * computer whose name ends in "_check".
 *
 * With `--app=http://localhost:<port>` (the website running on the same database) also the two pages of piece 1b's
 * second half, as a browser gets them: the welcome step and the account page in German, the "Language" row, a notice
 * that travelled in the address, and all of it in English again once the language is closed. And what the phone
 * app is answered (piece 1c): the opening answer, the sign-up and welcome steps, the Account screen with its
 * "Language" row, and choosing a language.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/language-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const SITE = "http://localhost:3000";
process.env.BETTER_AUTH_URL = SITE;
process.env.PUBLIC_APP_URL = SITE;

/** The running website, when its pages are to be read too. Only this computer's own. */
const APP = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? null;
if (APP && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(APP)) throw new Error(`--app must be this computer's own website (http://localhost:<port>), not "${APP}".`);

const RUN = randomUUID().slice(0, 8);
const PASSWORD = `check-${RUN}-not-a-real-password`;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail !== "" ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);

  // The list of leaked passwords is the one thing sign-up asks outside: nothing is on it. Nothing else may leave this computer.
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (url.hostname === "api.pwnedpasswords.com") return new Response("", { status: 200 });
    // (The website under `--app`, on this computer.)
    if (APP && url.origin === APP) return realFetch(input, init);
    throw new Error(`The check tried to reach ${url.hostname}: nothing may leave this computer.`);
  }) as typeof fetch;

  const { db, schema } = await import("../src/db");
  const { learnLanguage, learnLanguageQuietly, languageToldBy, languageToWriteIn, languageOfAsker, LANGUAGE_COOKIE } = await import("../src/lib/language-kept");
  const { APP_HEADER, LANGUAGE_HEADER } = await import("../src/lib/app-door/rules");
  const { APP_ORIGIN } = await import("../src/lib/auth-rules");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { auth } = await import("../src/lib/auth");

  const address = (kind: string) => `language-${RUN}-${kind}@example.test`;
  const ids: string[] = [];
  /** A person written straight in: for the checks that are not about signing up. */
  async function person(kind: string): Promise<string> {
    const id = `lang-${RUN}-${kind}`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Language ${kind}`, email: address(kind), emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    return id;
  }
  const keptOf = async (id: string) => {
    const [row] = await db.select({ language: schema.user.language, chosen: schema.user.languageChosen }).from(schema.user).where(eq(schema.user.id, id));
    return `${row.language} ${row.chosen}`;
  };
  /** The login tool starts the writing and does not wait for it: the check waits until the account says `want`, two seconds at most. */
  const becomes = async (id: string, want: string) => {
    for (let tries = 0; tries < 40 && (await keptOf(id)) !== want; tries++) await new Promise((done) => setTimeout(done, 50));
    return (await keptOf(id)) === want;
  };
  /** And where nothing may be written: long enough for a write to have landed. */
  const stays = async (id: string, want: string) => {
    await new Promise((done) => setTimeout(done, 400));
    return (await keptOf(id)) === want;
  };
  const browser = (language: string, cookie?: string) => languageToldBy(new Headers({ "accept-language": language, ...(cookie ? { cookie: `${LANGUAGE_COOKIE}=${cookie}` } : {}) }));

  /** A browser or a phone: its cookies, what it says about itself, and one request to the login tool. */
  type Device = { jar: Map<string, string>; says: Record<string, string> };
  const device = (says: Record<string, string>): Device => ({ jar: new Map(), says });
  async function ask(from: Device, method: "GET" | "POST", path: string, body?: unknown): Promise<Response> {
    // A browser names the site it is on; the phone app names itself instead (src/lib/auth-rules.ts).
    const headers = new Headers({ ...(from.says["expo-origin"] ? {} : { origin: SITE }), ...from.says });
    const cookies = [...from.jar].map(([name, value]) => `${name}=${value}`);
    if (from.says.cookie) cookies.push(from.says.cookie);
    if (cookies.length > 0) headers.set("cookie", cookies.join("; "));
    if (body !== undefined) headers.set("content-type", "application/json");
    // The login tool counts presses; the check presses faster than a person.
    await db.delete(schema.rateLimit);
    const response = await auth.handler(new Request(`${SITE}/api/auth${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" }));
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      if (pair.slice(at + 1) === "" || /max-age=0/i.test(cookie)) from.jar.delete(pair.slice(0, at));
      else from.jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    return response;
  }
  const idOf = async (kind: string) => {
    const [row] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, address(kind)));
    if (row && !ids.includes(row.id)) ids.push(row.id);
    return row?.id ?? "";
  };
  /** The link in the newest "confirm your address" email to this person, as a path of the login tool. */
  const confirmLink = async (kind: string) => {
    const [email] = await db.select({ body: schema.emailOutbox.body }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, address(kind)), eq(schema.emailOutbox.kind, "confirm"))).orderBy(desc(schema.emailOutbox.createdAt)).limit(1);
    const found = /https?:\/\/\S+\/api\/auth(\/verify-email\?\S+)/.exec(email?.body ?? "");
    return found?.[1] ?? "";
  };
  const signUp = (from: Device, kind: string) => ask(from, "POST", "/sign-up/email", { name: `Language ${kind}`, email: address(kind), password: PASSWORD, callbackURL: "/welcome" });
  const signIn = (from: Device, kind: string) => ask(from, "POST", "/sign-in/email", { email: address(kind), password: PASSWORD });
  /** Someone with an account and a password, made the real way from a device that says nothing about itself: the account has no language. */
  async function joined(kind: string): Promise<string> {
    const quiet = device({});
    await signUp(quiet, kind);
    await ask(quiet, "GET", await confirmLink(kind));
    const id = await idOf(kind);
    await new Promise((done) => setTimeout(done, 300));
    await db.delete(schema.session).where(eq(schema.session.userId, id));
    return id;
  }

  const [before] = await db.select({ open: schema.siteSwitches.openLanguages }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));

  try {
    console.log("\n1. The writing itself");
    {
      const maria = await person("maria");
      check("a new account has no language, and none chosen", (await keptOf(maria)) === "null false");
      await learnLanguage(maria, browser("de-CH,de;q=0.9,en;q=0.8"), { at: "still here" });
      check("a German browser: German, not chosen", (await keptOf(maria)) === "de false", await keptOf(maria));
      await learnLanguage(maria, browser("ja"), { at: "still here" });
      check("another device later: it follows", (await keptOf(maria)) === "ja false", await keptOf(maria));
      await learnLanguage(maria, browser("tlh"), { at: "still here" });
      check("a language that is not one of ours changes nothing", (await keptOf(maria)) === "ja false", await keptOf(maria));
      await learnLanguage(maria, browser("ja", "fr"), { at: "still here" });
      await learnLanguage(maria, browser("ja", "fr"), { at: "made" });
      check("a choice made while signed out is not taken when a sign-in is only extended, or an account only made", (await keptOf(maria)) === "ja false", await keptOf(maria));
      await learnLanguage(maria, browser("de", "fr"), { at: "signed in", secondStepOpen: true });
      check("it becomes the account's own at a sign-in", (await keptOf(maria)) === "fr true", await keptOf(maria));
      await learnLanguage(maria, browser("ja"), { at: "signed in", secondStepOpen: true });
      await learnLanguage(maria, browser("ja", "ko"), { at: "signed in", secondStepOpen: true });
      check("after that neither a device nor another cookie moves it", (await keptOf(maria)) === "fr true", await keptOf(maria));

      const nora = await person("nora");
      await learnLanguage(nora, browser("sv"), { at: "still here" });
      const began = Date.now();
      await db.transaction(async (tx) => {
        await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, nora)).for("update");
        await learnLanguageQuietly(nora, new Headers({ "accept-language": "da" }), { at: "still here" });
      });
      const took = Date.now() - began;
      check("a row that someone else holds: the quiet write gives up after about two seconds and stops nothing", took >= 1_500 && took < 6_000 && (await keptOf(nora)) === "sv false", `${took} ms`);
    }

    console.log("\n2. Signing up with the form, and the emailed link");
    {
      // Tom's browser reads German; he picked French with the small link before he signed up.
      const toms = device({ "accept-language": "de-DE,de;q=0.9", cookie: `${LANGUAGE_COOKIE}=fr` });
      const made = await signUp(toms, "tom");
      const tom = await idOf("tom");
      check("the sign-up is answered", made.status === 200 && tom !== "", made.status);
      check("the new account keeps what the browser says, and not yet the choice", await becomes(tom, "de false"), await keptOf(tom));
      const link = await confirmLink("tom");
      const confirmed = await ask(toms, "GET", link);
      check("the emailed link signs him in", link !== "" && confirmed.status === 302 && [...toms.jar.keys()].some((name) => name.includes("session_token")), confirmed.status);
      check("and that sign-in takes his choice over: French, chosen", await becomes(tom, "fr true"), await keptOf(tom));
    }

    console.log("\n3. Another person's link, opened in a browser where someone is signed in");
    {
      // Alice is signed in on a shared browser that reads Japanese and carries the choice "Korean". Her sign-in is due to be extended.
      const shared = device({ "accept-language": "ja", cookie: `${LANGUAGE_COOKIE}=ko` });
      const alice = await joined("alice");
      const elsewhere = device({});
      const first = await signIn(elsewhere, "alice");
      check("(Alice signs in with her password; a browser that says nothing teaches the account nothing)", first.status === 200 && (await stays(alice, "null false")), `${first.status} ${await keptOf(alice)}`);
      // The same sign-in, now in the shared browser, and due to be extended: its end is less than 29 days away.
      for (const [name, value] of elsewhere.jar) shared.jar.set(name, value);
      await db.update(schema.session).set({ expiresAt: new Date(Date.now() + 20 * 24 * 3_600_000) }).where(eq(schema.session.userId, alice));

      // Bob signed up elsewhere and opens his link here.
      await signUp(device({ "accept-language": "sv" }), "bob");
      const bob = await idOf("bob");
      check("(Bob's new account keeps Swedish)", await becomes(bob, "sv false"), await keptOf(bob));
      const opened = await ask(shared, "GET", await confirmLink("bob"));
      check("Bob's link signs Bob in", opened.status === 302, opened.status);
      check("Bob's account takes the browser's choice: it is his sign-in", await becomes(bob, "ko true"), await keptOf(bob));
      const alices = await keptOf(alice);
      check("Alice's account never takes it: at most what the browser reads, not chosen", (await stays(alice, alices)) && ["ja false", "null false"].includes(alices), await keptOf(alice));
    }

    console.log("\n4. A password alone, for an account with a second step");
    {
      const dana = await joined("dana");
      await db.update(schema.user).set({ twoFactorEnabled: true }).where(eq(schema.user.id, dana));
      const stranger = device({ "accept-language": "ar", cookie: `${LANGUAGE_COOKIE}=ar` });
      const answer = await signIn(stranger, "dana");
      const said = (await answer.json().catch(() => null)) as { twoFactorRedirect?: boolean } | null;
      const left = await db.select({ id: schema.session.id }).from(schema.session).where(eq(schema.session.userId, dana));
      check("the login tool asks for the code, and leaves no sign-in behind", answer.status === 200 && said?.twoFactorRedirect === true && left.length === 0, `${answer.status} ${JSON.stringify(said)} ${left.length}`);
      check("the account's language is untouched: neither the choice nor what the browser reads", await stays(dana, "null false"), await keptOf(dana));
      await db.update(schema.user).set({ twoFactorEnabled: false }).where(eq(schema.user.id, dana));
      await signIn(stranger, "dana");
      check("(the same press for an account without a second step is a sign-in, and does write)", await becomes(dana, "ar true"), await keptOf(dana));
    }

    console.log("\n5. The phone app");
    {
      const eve = await joined("eve");
      // A copy of the app from before this plan: it names itself, and its phone adds a browser's header by itself.
      const old = await signIn(device({ "expo-origin": APP_ORIGIN, "accept-language": "ja" }), "eve");
      check("an old copy signs in as before, and the account's language is untouched", old.status === 200 && (await stays(eve, "null false")), `${old.status} ${await keptOf(eve)}`);
      const fresh = await signIn(device({ "expo-origin": APP_ORIGIN, [LANGUAGE_HEADER]: "pt-PT,en", "accept-language": "ja" }), "eve");
      check("a new copy says its phone's languages in its own mark: the account follows", fresh.status === 200 && (await becomes(eve, "pt-PT false")), `${fresh.status} ${await keptOf(eve)}`);
      check("(the app's mark on its own addresses is read the same way)", languageToldBy(new Headers({ [APP_HEADER]: "ios 1.0.0", "accept-language": "ja" })).detected === null);
    }

    console.log("\n6. The founder's list of open languages");
    {
      const maria = ids[0];
      await setSwitches({ openLanguages: [] });
      check("an emptied list is empty: nothing is open", (await switches()).openLanguages.length === 0);
      await setSwitches({ openLanguages: ["de", "ja", "de", "en", "klingon" as never] });
      const open = (await switches()).openLanguages;
      check("it keeps our codes once each, and never English or anything unknown", open.join(",") === "de,ja", open.join(","));
      await setSwitches({ tipsOff: (await switches()).tipsOff });
      check("saving another switch leaves the list alone", (await switches()).openLanguages.join(",") === "de,ja");

      check("an email to a person goes in their language while it is open, and in English otherwise", languageToWriteIn({ language: "de" }, open) === "de" && languageToWriteIn({ language: "pt-PT" }, open) === "en");
      const chosen = (id: string, language: string) => ({ id, kept: { language, languageChosen: true } });
      check("a closed language someone chose does not count: they get their phone's open one", (await languageOfAsker({ person: chosen(maria, "ar"), tags: ["ja"], open })) === "ja");
      await db.insert(schema.admins).values({ userId: maria });
      check("and it is shown to a founder's account that chose it", (await languageOfAsker({ person: chosen(maria, "ar"), tags: ["ja"], open })) === "ar");
      await db.delete(schema.admins).where(eq(schema.admins.userId, maria));
    }

    console.log("\n7. The three emails (piece 1b)");
    {
      /** The subject of the newest email of one kind to a person, written after `since`. An email is written a moment after the answer. */
      const subjectOf = async (kind: string, what: string, since: Date) => {
        for (let tries = 0; tries < 60; tries++) {
          const [email] = await db.select({ subject: schema.emailOutbox.subject, at: schema.emailOutbox.createdAt }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, address(kind)), eq(schema.emailOutbox.kind, what))).orderBy(desc(schema.emailOutbox.createdAt)).limit(1);
          if (email && email.at >= since) return email.subject;
          await new Promise((done) => setTimeout(done, 50));
        }
        return "(no email)";
      };
      const forgot = (from: Device, kind: string) => ask(from, "POST", "/request-password-reset", { email: address(kind), redirectTo: "/reset-password" });
      await setSwitches({ openLanguages: ["de"] });

      let since = new Date();
      await signUp(device({ "accept-language": "de-DE,de;q=0.9,en;q=0.5" }), "greta");
      let subject = await subjectOf("greta", "confirm", since);
      check("\"confirm your address\" is in the language of the sign-up: German from a German browser", subject.startsWith("Bestätige deine E-Mail-Adresse für "), subject);
      since = new Date();
      await signUp(device({ "accept-language": "ja,en;q=0.5" }), "hiro");
      subject = await subjectOf("hiro", "confirm", since);
      check("a language that is not open: English", subject.startsWith("Confirm your email address for "), subject);
      since = new Date();
      await signUp(device({ "accept-language": "en-US", cookie: `${LANGUAGE_COOKIE}=de` }), "kim");
      subject = await subjectOf("kim", "confirm", since);
      check("the language chosen on that browser comes before what the browser says", subject.startsWith("Bestätige deine E-Mail-Adresse für "), subject);

      since = new Date();
      await signUp(device({ "accept-language": "fr-CA,de;q=0.9,en;q=0.8" }), "lea");
      subject = await subjectOf("lea", "confirm", since);
      check("a browser whose first language is closed: the first that is open, as on the page", subject.startsWith("Bestätige deine E-Mail-Adresse für "), subject);

      const ivan = await joined("ivan");
      await db.update(schema.user).set({ language: "de" }).where(eq(schema.user.id, ivan));
      since = new Date();
      await forgot(device({ "accept-language": "fr-FR" }), "ivan");
      subject = await subjectOf("ivan", "reset", since);
      check("\"reset your password\" is in the language of the account, whoever asked", subject.startsWith("Setze dein Passwort für ") && subject.endsWith(" zurück"), subject);
      await joined("jo");
      since = new Date();
      await forgot(device({ "accept-language": "de-DE" }), "jo");
      subject = await subjectOf("jo", "reset", since);
      check("a stranger with a German browser gets an account without a language no German email", subject.startsWith("Reset your "), subject);
      since = new Date();
      await signUp(device({ "accept-language": "fr-FR" }), "ivan");
      subject = await subjectOf("ivan", "notice", since);
      check("\"you already have an account\" too is in the account's language", subject.startsWith("Du hast schon ein "), subject);

      await setSwitches({ openLanguages: [] });
      since = new Date();
      await forgot(device({ "accept-language": "de-DE" }), "ivan");
      subject = await subjectOf("ivan", "reset", since);
      check("with German closed again, the same account is written to in English", subject.startsWith("Reset your "), subject);
    }

    if (APP) {
      console.log("\n8. The welcome step and the account page, as a browser gets them (piece 1b, second half)");
      const { acceptGeneralAgreements, readShown, shownValue } = await import("../src/legal/accept");
      const { agreementsToAccept } = await import("../src/legal/versions");
      const { withNotice } = await import("../src/lib/notice");
      const { ACCOUNT_WORDS } = await import("../src/lib/account/account-words");
      /** A page of the website, asked for by a device with its cookies; what it says as plain words, and its marks. */
      const page = async (from: Device, path: string) => {
        const cookies = [...from.jar].map(([name, value]) => `${name}=${value}`);
        const response = await fetch(`${APP}${path}`, { headers: { ...(from.says["accept-language"] ? { "accept-language": from.says["accept-language"] } : {}), cookie: cookies.join("; ") }, redirect: "manual" });
        const html = await response.text();
        const said = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
        return { status: response.status, to: response.headers.get("location") ?? "", html, said };
      };
      /** The emailed link, once the email is written (a moment after sign-up answers). */
      const linkFor = async (kind: string) => {
        for (let tries = 0; tries < 60; tries++) {
          const link = await confirmLink(kind);
          if (link) return link;
          await new Promise((done) => setTimeout(done, 50));
        }
        return "";
      };
      /** The step is finished with what the page itself carried as "shown", as its form would send it. */
      const shownBy = (html: string) => (/name="shown" value="([^"]*)"/.exec(html)?.[1] ?? "").replace(/&amp;/g, "&");
      const welcome = async (id: string, html: string) => acceptGeneralAgreements({ userId: id, adult: true, shown: readShown(shownBy(html)), timeZone: "Europe/Berlin" });
      /** Each link of the sentence as drawn: the document and version it stands for, and where it leads. */
      const linksOf = (sentence: string) => [...sentence.matchAll(/<a\b([^>]*)>/g)].map((found) => `${/data-agreement="([^"]*)"/.exec(found[1])?.[1]} ${(/href="([^"]*)"/.exec(found[1])?.[1] ?? "").replace(/&amp;/g, "&")}`);
      const due = agreementsToAccept("sign_up", new Date());
      const dueLinks = due.map((one) => `${one.name}@${one.version} ${one.href}`);
      await setSwitches({ openLanguages: ["de"] });

      // Petra signs up in a German browser and opens the emailed link there: signed in, with the last step still to do.
      const petras = device({ "accept-language": "de-DE,de;q=0.9,en;q=0.5" });
      await signUp(petras, "petra");
      await ask(petras, "GET", await linkFor("petra"));
      const petra = await idOf("petra");
      let got = await page(petras, "/welcome");
      check("the welcome step in German: its title, its greeting with her name, the tick", got.status === 200 && got.said.includes("Ein letzter Schritt") && got.said.includes("Willkommen, Language petra. Deine E-Mail-Adresse ist bestätigt.") && got.said.includes("Ich bin 18 Jahre oder älter."), `${got.status} ${got.to}`);
      const sentence = /<span[^>]*data-agreement-sentence[^>]*>([\s\S]*?)<\/span>/.exec(got.html)?.[1] ?? "";
      const sentenceSaid = sentence.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "");
      check("the sentence beside the button names the button's own German words and the three documents", sentenceSaid === "Wenn du auf „Registrierung abschließen“ drückst, stimmst du diesen Dokumenten zu: Terms of Service, Payment Terms und Community Rules.", sentenceSaid);
      const linked = linksOf(sentence);
      check("each document's name is a link to the exact version due today, and the button says those words", due.length === 3 && linked.join(" | ") === dueLinks.join(" | ") && />Registrierung abschließen<\/button>/.test(got.html), linked.join(" | "));
      check("the form carries exactly those versions as what it showed", shownBy(got.html) === shownValue(due), shownBy(got.html));
      check("\"Not you?\" and \"Sign out\" in German; nothing of the step is left in English", got.said.includes("Nicht du?") && got.said.includes("Abmelden") && !got.said.includes("One last step") && !got.said.includes("By pressing"), "");

      check("she finishes the step, with what the page carried", (await welcome(petra, got.html)) === "done");
      got = await page(petras, "/account");
      check("the account page in German: its title, its parts, the password form, \"Sign out\"", got.status === 200 && ["Mein Konto", "Meine Angaben", /* "Display name": its German waits for the founder's word "translate" (plans/204) */ "Display name", "Zeitzone", "Speichern", "Meine Bewertungen", "Mein Ausweis", "Passwort ändern", "Aktuelles Passwort", "Benachrichtigungen", "Abmelden"].every((piece) => got.said.includes(piece)), `${got.status} ${got.to}`);
      // (From the page's own title on: the bar on top moves in part 4 of the plan. The photo part and the names of the time zones move with the pages that share them.)
      const own = got.said.slice(got.said.indexOf("Mein Konto Meine Angaben"));
      const left = ["My account", "My details", "Change password", "Notifications", "My ratings", "My ID", "Save", "Time zone", "Sign out", "Hosting", "Password"].filter((piece) => own.includes(piece));
      check("nothing of the page's own sentences is left in English", own.length > 500 && left.length === 0, left.join(" | "));
      check("the \"Language\" row: \"Deutsch\", and the way to the page \"Language\", which leads back to the row", /data-account-language="de"/.test(got.html) && /<span lang="de">Deutsch<\/span>/.test(got.html) && got.html.includes('href="/language?next=%2Faccount%23language"') && got.said.includes("Sprache") && got.said.includes("Ändern"), "");
      got = await page(petras, "/account?notice=saved");
      check("what a step answers by a short name is said in German", got.said.includes("Deine Angaben wurden gespeichert."), "");
      got = await page(petras, withNotice("/account", ACCOUNT_WORDS.unblocked));
      check("a notice that travelled in the address as English is said in German", got.said.includes("Blockierung aufgehoben. Ihr könnt wieder Anrufe miteinander haben.") && !got.said.includes("Unblocked."), "");
      got = await page(petras, `/account?notice=${encodeURIComponent(ACCOUNT_WORDS.unblocked)}&ns=made-up`);
      check("a notice we did not sign is not shown, in any language", !got.said.includes("Blockierung aufgehoben.") && !got.said.includes("Unblocked."), "");
      got = await page(petras, withNotice("/account", "A sentence of no page."));
      check("a signed notice that is none of the page's sentences is shown as it came", got.said.includes("A sentence of no page."), "");

      // Olaf's browser says English.
      const olafs = device({ "accept-language": "en-US,en;q=0.9" });
      await signUp(olafs, "olaf");
      await ask(olafs, "GET", await linkFor("olaf"));
      const olaf = await idOf("olaf");
      got = await page(olafs, "/welcome");
      const englishDrawn = /<span[^>]*data-agreement-sentence[^>]*>([\s\S]*?)<\/span>/.exec(got.html)?.[1] ?? "";
      const english = englishDrawn.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"');
      check("an English browser: the welcome step word for word as before, with the same three links", got.said.includes("One last step") && got.said.includes("Welcome, Language olaf. Your email address is confirmed.") && english === 'By pressing "Finish sign-up" you agree to the Terms of Service, the Payment Terms and the Community Rules.' && linksOf(englishDrawn).join(" | ") === dueLinks.join(" | "), english);
      check("he finishes the step, with what the page carried", (await welcome(olaf, got.html)) === "done");
      got = await page(olafs, "/account");
      check("his account page is in English, and has the \"Language\" row while a language is open", got.said.includes("My account") && got.said.includes("Change password") && /data-account-language="en"/.test(got.html) && /<span lang="en">English<\/span>/.test(got.html), `${got.status} ${got.to}`);

      await setSwitches({ openLanguages: [] });
      got = await page(olafs, "/account");
      check("with no language open there is no \"Language\" row", got.status === 200 && !got.html.includes("data-account-language"), "");
      got = await page(petras, "/account");
      check("and Petra's page is in English again, at once", got.said.includes("My account") && !got.said.includes("Mein Konto") && !got.html.includes("data-account-language"), "");
      console.log("\n9. What the phone app is answered (piece 1c): the opening answer, sign-up, the welcome step, the Account screen, choosing a language");
      const { SIGN_IN_HEADER } = await import("../src/lib/app-door/rules");
      const { agreementPieces } = await import("../src/lib/home/welcome-words");
      const { SUPPORT_EMAIL } = await import("../src/lib/terms");
      const GERMAN_PHONE = "de-DE,en-US";
      /** One request the way the phone app sends it to its own addresses: its mark, its sign-in in its own header, its phone's languages or none. */
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers of many shapes, read loosely by a check
      const asApp = async (from: Device | null, path: string, options: { language?: string; body?: unknown } = {}): Promise<{ status: number; json: any }> => {
        const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
        if (options.language) headers[LANGUAGE_HEADER] = options.language;
        const kept = from ? [...from.jar].map(([name, value]) => `${name}=${value}`).join("; ") : "";
        if (kept) headers[SIGN_IN_HEADER] = kept;
        if (options.body !== undefined) headers["content-type"] = "application/json";
        // Sent with Node's plain sender: its `fetch` adds a browser's marks, and the door refuses a request that carries them.
        const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
        if (payload !== undefined) headers["content-length"] = String(Buffer.byteLength(payload));
        return new Promise((resolve, reject) => {
          const request = http.request(new URL(`${APP}/api/app/${path}`), { method: payload === undefined ? "GET" : "POST", headers }, (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => {
              let json: unknown = null;
              try {
                json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
              } catch {
                // not JSON
              }
              resolve({ status: response.statusCode ?? 0, json });
            });
          });
          request.on("error", reject);
          if (payload !== undefined) request.write(payload);
          request.end();
        });
      };
      const dueSent = due.map(({ name, title, version, href }) => ({ name, title, version, href }));
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

      // (The section before this one ends with German closed.)
      await setSwitches({ openLanguages: ["de"] });

      // Nobody signed in, on a German phone: the sign-up form's step.
      let app = await asApp(null, "start", { language: GERMAN_PHONE });
      check("the opening answer names the language in effect: German on a German phone", app.status === 200 && app.json?.language === "de" && app.json?.me === null, app.json?.language);
      app = await asApp(null, "start");
      check("a copy of the app that names no language is told English", app.json?.language === "en", app.json?.language);
      app = await asApp(null, "sign-up", { language: GERMAN_PHONE });
      check("the sign-up step in German: the tick, the button, and the whole sentence with the button's own words", app.json?.adult === "Ich bin 18 Jahre oder älter." && app.json?.button === "Konto erstellen" && app.json?.whole === "Wenn du auf „Konto erstellen“ drückst, stimmst du diesen Dokumenten zu: <first>Terms of Service</first>, <second>Payment Terms</second> und <third>Community Rules</third>.", app.json?.whole);
      check("the sentence can be drawn: each of today's three documents has its place marked once", same(app.json?.agreements, dueSent) && same(agreementPieces(app.json?.whole ?? "", 3)?.filter((piece) => typeof piece !== "string"), [{ document: 0 }, { document: 1 }, { document: 2 }]), "");
      app = await asApp(null, "sign-up");
      check("with no language named, the step word for word as copies of the app from before read it", app.json?.adult === "I am 18 or older." && app.json?.button === "Create account" && app.json?.sentence === 'By pressing "Create account" you agree to the' && same(app.json?.agreements, dueSent), app.json?.sentence);
      app = await asApp(null, "account", { language: GERMAN_PHONE });
      check("the door's own refusal in German: \"please sign in\"", app.status === 401 && app.json?.error?.code === "not_signed_in" && app.json?.error?.message === "Bitte melde dich an.", app.json?.error?.message);
      app = await asApp(null, "account");
      check("and in English for a copy that names no language", app.status === 401 && app.json?.error?.message === "Please sign in.", app.json?.error?.message);

      // Rita signs up in the app on a German phone, confirms her address in a browser, and signs in on the phone.
      const ritas = device({ "expo-origin": APP_ORIGIN, [APP_HEADER]: "android 1.0.0", [LANGUAGE_HEADER]: GERMAN_PHONE });
      await signUp(ritas, "rita");
      await ask(device({}), "GET", await linkFor("rita"));
      await signIn(ritas, "rita");
      const rita = await idOf("rita");
      check("her account learned German from the phone, as a language she did not choose", await becomes(rita, "de false"), await keptOf(rita));
      app = await asApp(ritas, "account", { language: GERMAN_PHONE });
      check("before the last step, the Account screen is refused in German", app.status === 403 && app.json?.error?.code === "welcome_needed" && app.json?.error?.message === "Bitte stimme den aktuellen Bedingungen zu, um weiterzumachen.", app.json?.error?.message);
      app = await asApp(ritas, "welcome", { language: GERMAN_PHONE });
      check("the welcome step in German: its title, her name, the button, the whole sentence", app.status === 200 && app.json?.title === "Ein letzter Schritt" && app.json?.words === "Willkommen, Language rita. Deine E-Mail-Adresse ist bestätigt." && app.json?.button === "Registrierung abschließen" && app.json?.whole === "Wenn du auf „Registrierung abschließen“ drückst, stimmst du diesen Dokumenten zu: <first>Terms of Service</first>, <second>Payment Terms</second> und <third>Community Rules</third>." && app.json?.adult === true, `${app.json?.title} / ${app.json?.whole}`);
      check("it names today's three documents, each with its version", same(app.json?.agreements, dueSent), "");
      const shownToRita = (app.json?.agreements ?? []).map(({ name, version }: { name: string; version: string }) => ({ name, version }));
      app = await asApp(ritas, "welcome", { language: GERMAN_PHONE, body: { adult: false, agreements: shownToRita, timeZone: "Europe/Berlin" } });
      const adultOf = async () => (await db.select({ at: schema.user.adultConfirmedAt }).from(schema.user).where(eq(schema.user.id, rita)))[0]?.at ?? null;
      check("without the tick it is refused in German, and nothing is written", app.status === 400 && app.json?.error?.message === "Bitte kreuze das Kästchen an, um weiterzumachen." && (await adultOf()) === null, app.json?.error?.message);
      app = await asApp(ritas, "welcome", { language: GERMAN_PHONE, body: { adult: true, agreements: [{ name: "terms-of-service", version: "1999-01-01" }], timeZone: "Europe/Berlin" } });
      check("with versions that are not today's it is refused in German, and nothing is written", app.status === 400 && app.json?.error?.message === "Die Dokumente haben sich geändert, während diese Seite offen war. Bitte lies sie noch einmal." && (await adultOf()) === null, app.json?.error?.message);
      app = await asApp(ritas, "welcome", { language: GERMAN_PHONE, body: { adult: true, agreements: shownToRita, timeZone: "Europe/Berlin" } });
      check("with the tick and what was shown, the step is done", app.status === 200 && app.json?.done === true, app.status);

      // Her Account screen.
      app = await asApp(ritas, "account", { language: GERMAN_PHONE });
      const screen = app.json ?? {};
      check("the Account screen in German: every sentence of the account page's own", app.status === 200 && screen.details?.title === "Meine Angaben" && screen.details?.save === "Speichern" && screen.identity?.words?.startsWith("Nicht bestätigt.") && screen.password?.button === "Passwort ändern" && screen.blocked?.unblock === "Blockierung aufheben" && screen.close === `Um dein Konto zu schließen, schreibe an ${SUPPORT_EMAIL}.`, JSON.stringify([screen.details?.title, screen.identity?.words, screen.password?.button, screen.close]));
      const englishLeft = ["My details", "Save", "My ratings", "My ID", "Change password", "Notifications", "People I have blocked", "To close your account", "Not confirmed", "Email me"].filter((piece) => JSON.stringify(screen).includes(piece));
      check("none of those sentences is left in English", englishLeft.length === 0, englishLeft.join(" | "));
      check("the \"Language\" row: its name, \"Deutsch\", and \"Change\", all in German", same(screen.language, { title: "Sprache", name: "Deutsch", change: "Ändern" }), JSON.stringify(screen.language));
      check("the photo card's name too, as the website's heading over the same part", screen.photo?.title === "Mein Foto", String(screen.photo?.title));
      app = await asApp(ritas, "account/reminders", { language: GERMAN_PHONE, body: { on: true } });
      check("a step answers in German", app.status === 200 && app.json?.said === "Deine Auswahl für Benachrichtigungen wurde gespeichert.", app.json?.said);
      app = await asApp(ritas, "account/details", { language: GERMAN_PHONE, body: { name: "R", timeZone: "Europe/Berlin" } });
      check("and refuses in German", app.status === 400 && app.json?.error?.message === "Dein Name muss 2 bis 50 Zeichen lang sein.", app.json?.error?.message);
      app = await asApp(ritas, "account/nothing-like-this", { language: GERMAN_PHONE, body: {} });
      check("a step that does not exist: \"Not found.\" in German", app.status === 404 && app.json?.error?.message === "Nicht gefunden.", app.json?.error?.message);
      app = await asApp(ritas, "account");
      check("the same account, asked by a copy of the app that names no language: English, with the row", app.json?.details?.title === "My details" && app.json?.photo?.title === "My photo" && same(app.json?.language, { title: "Language", name: "English", change: "Change" }), JSON.stringify(app.json?.language));

      // The "Language" screen.
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE });
      check("the languages to choose from: English and what is open, each under its own name, German marked", app.status === 200 && app.json?.title === "Sprache" && same(app.json?.languages, [{ code: "en", name: "English", chosen: false }, { code: "de", name: "Deutsch", chosen: true }]), JSON.stringify(app.json));
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "fr" } });
      check("a closed language cannot be chosen: refused, and nothing is written", app.status === 400 && app.json?.error?.code === "not_valid" && (await keptOf(rita)) === "de false", `${app.status} ${await keptOf(rita)}`);
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "Deutsch, bitte" } });
      check("nor something that is no language", app.status === 400 && (await keptOf(rita)) === "de false", app.status);
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "en" } });
      check("she chooses English on her German phone: kept on her account as her own choice", app.status === 200 && app.json?.language === "en" && (await keptOf(rita)) === "en true", `${app.json?.language} ${await keptOf(rita)}`);
      app = await asApp(ritas, "start", { language: GERMAN_PHONE });
      check("from then on the opening answer says English, whatever the phone says", app.json?.language === "en" && app.json?.me?.id === rita, app.json?.language);
      app = await asApp(ritas, "account", { language: GERMAN_PHONE });
      check("and her Account screen is in English, with the row still there", app.json?.details?.title === "My details" && same(app.json?.language, { title: "Language", name: "English", change: "Change" }), JSON.stringify(app.json?.language));
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "de" } });
      check("she chooses German again", app.json?.language === "de" && (await keptOf(rita)) === "de true", await keptOf(rita));

      // A calendar try she walked away from (she closed Google's page): what the app is told about it is one of the
      // Account page's own sentences, so it is said in her language. An installed copy is told in English.
      const [tried] = await db.insert(schema.calendarConnectTries).values({ userId: rita, stateHash: `language-check-${RUN}`, expiresAt: new Date(Date.now() + 600_000) }).returning({ id: schema.calendarConnectTries.id });
      app = await asApp(ritas, "account/google-calendar/done", { language: GERMAN_PHONE, body: { tryId: tried.id } });
      check("a calendar try she closed the page on: she is told so in German", app.status === 200 && app.json?.said === "Du hast Google Kalender nicht verbunden. Nichts wurde geändert." && app.json?.again === false, JSON.stringify(app.json));
      app = await asApp(ritas, "account/google-calendar/done", { body: { tryId: tried.id } });
      check("an installed copy asking about the same try is told in English", app.json?.said === "You did not connect Google Calendar. Nothing was changed." && app.json?.again === false, JSON.stringify(app.json));
      app = await asApp(ritas, "account/apple-calendar/nothing-like-this", { language: GERMAN_PHONE, body: {} });
      check("a step on Apple's Calendar that does not exist is refused in German", app.status === 404 && app.json?.error?.message === "Nicht gefunden.", app.json?.error?.message);

      // The founder closes German: everything is English again, and there is nothing to choose.
      await setSwitches({ openLanguages: [] });
      app = await asApp(ritas, "start", { language: GERMAN_PHONE });
      check("German closed again: the opening answer says English, also to someone who chose German", app.json?.language === "en", app.json?.language);
      app = await asApp(ritas, "account", { language: GERMAN_PHONE });
      check("her Account screen in English, word for word, and without the \"Language\" row", app.json?.details?.title === "My details" && app.json?.close === `To close your account, write to ${SUPPORT_EMAIL}.` && app.json?.language === undefined, JSON.stringify(app.json?.language));
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "de" } });
      check("and German cannot be chosen", app.status === 400 && app.json?.error?.message === "That could not be used. Please try again.", app.json?.error?.message);
      // Nor English: while nothing is open nobody's account is marked as having chosen English, or the day German
      // opens their German phone would stay English. (Her account is put back to having no choice of its own first.)
      await db.update(schema.user).set({ language: "en", languageChosen: false }).where(eq(schema.user.id, rita));
      app = await asApp(ritas, "account/language", { language: GERMAN_PHONE, body: { language: "en" } });
      check("nor English, while nothing is open: refused, and her account is not marked as having chosen", app.status === 400 && app.json?.error?.code === "not_valid" && (await keptOf(rita)) === "en false", `${app.status} ${await keptOf(rita)}`);
      app = await asApp(null, "account", { language: GERMAN_PHONE });
      check("the door refuses in English", app.json?.error?.message === "Please sign in.", app.json?.error?.message);

    } else console.log("\n8. and 9. (The pages as a browser gets them, and what the phone app is answered: not tried without --app.)");
  } finally {
    if (before) await db.update(schema.siteSwitches).set({ openLanguages: before.open }).where(eq(schema.siteSwitches.id, 1));
    else await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    for (const kind of ["tom", "bob", "alice", "dana", "eve", "greta", "hiro", "kim", "lea", "ivan", "jo", "petra", "olaf", "rita"]) await idOf(kind);
    if (ids.length > 0) {
      await db.delete(schema.admins).where(inArray(schema.admins.userId, ids));
      await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await db.delete(schema.session).where(inArray(schema.session.userId, ids));
      await db.delete(schema.account).where(inArray(schema.account.userId, ids));
    }
    if (ids.length > 0) {
      // The login tool keeps two notes of its own for a second step that is still open: the question, which holds
      // the person's id, and a count of tries named after the question. Only this run's own are removed.
      const questions = await db.select({ identifier: schema.verification.identifier }).from(schema.verification).where(inArray(schema.verification.value, ids));
      const names = questions.flatMap(({ identifier }) => [identifier, `2fa-attempts-${identifier}`]);
      if (names.length > 0) await db.delete(schema.verification).where(inArray(schema.verification.identifier, names));
      await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `language-${RUN}-%@example.test`));
      await db.delete(schema.user).where(inArray(schema.user.id, ids));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
