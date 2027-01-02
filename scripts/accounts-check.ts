/**
 * Testing tool: runs real sign-up, login and profile journeys against the app
 * running on this computer (npm run dev) and the local database, and checks
 * every result. It cleans up the accounts it made.
 *
 * Usage: npx tsx scripts/accounts-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import type { InstagramAccounts, InstagramLookup, InstagramSettings } from "../src/lib/profiles/instagram";
import type { TikTokAccount, TikTokLookup, TikTokSettings } from "../src/lib/profiles/tiktok";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = "http://localhost:3000";
// TikTok's sign-in is switched off for this script, whatever the settings file holds: the checks of the
// by-hand way need it off, and section 6d switches it on for itself with pretended keys.
const TIKTOK_AS_SET = { key: process.env.TIKTOK_CLIENT_KEY, secret: process.env.TIKTOK_CLIENT_SECRET, site: process.env.PUBLIC_APP_URL };
delete process.env.TIKTOK_CLIENT_KEY;
delete process.env.TIKTOK_CLIENT_SECRET;
const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: Record<string, unknown> | null; text: string; location: string | null; setCookies: string[] };

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. */
async function send(path: string, options: { method?: string; body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    const gone = !value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a));
    if (gone) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const text = await response.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON (a page)
  }
  return { status: response.status, json, text, location: response.headers.get("location"), setCookies: response.headers.getSetCookie() };
}

const api = (path: string, body: unknown, jar?: Jar) => send(`/api/auth${path}`, { body, jar });
const strongPassword = () => randomBytes(12).toString("base64url");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const { sendEmail, EMAIL_LIMITS } = await import("../src/lib/email");
  const { withNotice } = await import("../src/lib/notice");
  const profiles = await import("../src/lib/profiles/profiles");
  const social = await import("../src/lib/profiles/social");
  // What a person applying to host sends besides the profile (plans/46): business or private, and the Host Agreement as the form showed it.
  const consent = { sellerKind: "private", agreements: (await import("../src/legal/accept")).hostAgreementShown(new Date()) };
  const closing = await import("../src/lib/profiles/closing");
  const { createPaymentForCall } = await import("../src/lib/payments/hold");
  const { ProfileError } = profiles;

  const up = await send("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error("The app is not running. Start it with `npm run dev` first.");

  const address = (name: string) => `check-${RUN}-${name}@example.test`;
  const userByEmail = async (email: string) => (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0];
  /** Attempt limits are per network address, and every request here comes from the same one. Start each journey clean. */
  const freshLimits = () => db.delete(schema.rateLimit);

  /** The newest email to an address whose subject contains some words. Emails are sent in the background, so wait a little. */
  async function email(to: string, subject: string): Promise<{ body: string; link: string } | null> {
    for (let i = 0; i < 25; i++) {
      const [found] = await db
        .select()
        .from(schema.emailOutbox)
        .where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))
        .orderBy(desc(schema.emailOutbox.createdAt))
        .limit(1);
      if (found) return { body: found.body, link: found.body.match(/https?:\/\/\S+/)?.[0] ?? "" };
      await pause(200);
    }
    return null;
  }

  /** Signs up, confirms the email and finishes the welcome step. Returns a logged-in person. */
  async function newPerson(name: string) {
    const person = { name: `Check ${name}`, email: address(name), password: strongPassword(), jar: new Map() as Jar };
    await api("/sign-up/email", { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" });
    const mail = await email(person.email, "Confirm your email");
    if (!mail) throw new Error(`No confirmation email for ${person.email}`);
    await send(mail.link, { jar: person.jar });
    const row = await userByEmail(person.email);
    // What the welcome page's form does.
    const now = new Date();
    await db
      .update(schema.user)
      .set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" })
      .where(eq(schema.user.id, row.id));
    return { ...person, id: row.id };
  }
  /** "in", "out", or "error" when the app did not give a clear answer. */
  const sessionOf = async (jar: Jar) => {
    const reply = await send("/api/auth/get-session", { jar });
    if (reply.status !== 200) return "error";
    return reply.json?.user ? "in" : "out";
  };
  const loggedIn = async (jar: Jar) => (await sessionOf(jar)) === "in";
  const loggedOut = async (jar: Jar) => (await sessionOf(jar)) === "out";

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Sign up, confirm the email address, finish the welcome step");
    await freshLimits();
    {
      const a = { name: "Check One", email: address("one"), password: strongPassword() };
      const signUp = await api("/sign-up/email", { ...a, callbackURL: "/welcome" });
      check("sign-up is accepted", signUp.status === 200, String(signUp.status));
      check("signing up does not log you in", signUp.json?.token === null);
      const early = await api("/sign-in/email", { email: a.email, password: a.password, callbackURL: "/welcome" });
      check("cannot log in before confirming", early.status === 403 && early.json?.code === "EMAIL_NOT_VERIFIED", `${early.status} ${early.json?.code}`);
      check("the account is recorded as not confirmed", (await userByEmail(a.email))?.emailVerified === false);

      const mail = await email(a.email, "Confirm your email");
      check("a confirmation email was sent", Boolean(mail?.link));
      const link = new URL(mail!.link);
      const forged = new URL(link);
      forged.searchParams.set("token", `${link.searchParams.get("token")!.slice(0, -6)}abcdef`);
      const bad = await send(forged.toString(), { jar: new Map() });
      check("a tampered link confirms nothing", (bad.location ?? "").includes("error=") && (await userByEmail(a.email))?.emailVerified === false, bad.location ?? "");

      const jar: Jar = new Map();
      const good = await send(link.toString(), { jar });
      check("the real link confirms the address and logs in", (await userByEmail(a.email))?.emailVerified === true && (await loggedIn(jar)), good.location ?? "");
      check("and leads to the welcome step", (good.location ?? "").endsWith("/welcome"), good.location ?? "");

      const home = await send("/", { jar });
      const hosting = await send("/host", { jar });
      check("nothing else can be used before the welcome step is done", (home.location ?? "").includes("/welcome") && (hosting.location ?? "").includes("/welcome"), `${home.location} ${hosting.location}`);

      const row = await userByEmail(a.email);
      const now = new Date();
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
      check("after the welcome step the app opens", (await send("/", { jar })).status === 200);
      const again = await api("/sign-in/email", { email: a.email, password: a.password }, new Map());
      check("and logging in with the password works", again.status === 200, String(again.status));

      console.log("   …someone signs up again with the same address");
      const other = strongPassword();
      const fresh = await api("/sign-up/email", { name: "Brand New", email: address("fresh"), password: strongPassword(), callbackURL: "/welcome" });
      const repeat = await api("/sign-up/email", { name: "Someone Else", email: a.email, password: other, callbackURL: "/welcome" });
      const shape = (r: Reply) => JSON.stringify([r.status, Object.keys(r.json ?? {}).sort(), Object.keys((r.json?.user as object) ?? {}).sort(), r.json?.token]);
      check("the answer looks the same as for a new address", shape(repeat) === shape(fresh), `${shape(repeat)} vs ${shape(fresh)}`);
      const rows = await db.select().from(schema.user).where(eq(schema.user.email, a.email));
      check("no second account, and the name is unchanged", rows.length === 1 && rows[0].name === a.name);
      check("the second password does not work", (await api("/sign-in/email", { email: a.email, password: other }, new Map())).status === 401);
      check("the first password still works", (await api("/sign-in/email", { email: a.email, password: a.password }, new Map())).status === 200);
      check("the owner of the address is told by email", Boolean(await email(a.email, "already have")));

      console.log("   …a password that is too short, or known from a leak");
      const short = await api("/sign-up/email", { name: "Short", email: address("short"), password: "abc123" });
      const leaked = await api("/sign-up/email", { name: "Leaked", email: address("leaked"), password: "password1234" });
      check("a short password is refused", short.status === 400 && short.json?.code === "PASSWORD_TOO_SHORT", `${short.status} ${short.json?.code}`);
      check("a leaked password is refused", leaked.status === 400 && leaked.json?.code === "PASSWORD_COMPROMISED", `${leaked.status} ${leaked.json?.code}`);
      check("neither created an account", !(await userByEmail(address("short"))) && !(await userByEmail(address("leaked"))));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Forgotten password");
    await freshLimits();
    {
      const p = await newPerson("reset");
      const secondDevice: Jar = new Map();
      await api("/sign-in/email", { email: p.email, password: p.password }, secondDevice);
      check("logged in on two devices", (await loggedIn(p.jar)) && (await loggedIn(secondDevice)));

      const unknown = await api("/request-password-reset", { email: address("nobody"), redirectTo: "/reset-password" });
      const known = await api("/request-password-reset", { email: p.email, redirectTo: "/reset-password" });
      check("the answer is the same whether or not the address has an account", unknown.status === 200 && unknown.text === known.text, `${unknown.text} vs ${known.text}`);
      check("no email goes to an address without an account", !(await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, address("nobody"))))[0]);

      const mail = await email(p.email, "Reset your");
      check("a reset email was sent", Boolean(mail?.link));
      const landing = await send(mail!.link);
      const token = new URL(landing.location ?? "", BASE).searchParams.get("token") ?? "";
      check("the link leads to the new-password page with a one-time token", (landing.location ?? "").includes("/reset-password") && token.length > 10, landing.location ?? "");

      const leaked = await api("/reset-password", { newPassword: "password1234", token });
      check("a leaked password is refused here too", leaked.status === 400 && leaked.json?.code === "PASSWORD_COMPROMISED", `${leaked.status} ${leaked.json?.code}`);
      const next = strongPassword();
      const done = await api("/reset-password", { newPassword: next, token });
      check("the new password is saved", done.status === 200, String(done.status));
      check("every device is logged out", (await loggedOut(p.jar)) && (await loggedOut(secondDevice)));
      check("the old password no longer works", (await api("/sign-in/email", { email: p.email, password: p.password }, new Map())).status === 401);
      check("the new one does", (await api("/sign-in/email", { email: p.email, password: next }, new Map())).status === 200);
      const reuse = await api("/reset-password", { newPassword: strongPassword(), token });
      check("the link cannot be used a second time", reuse.status === 400, String(reuse.status));

      console.log("   …someone else registered your address first, with their own password, and never confirmed it");
      const yours = address("yours");
      const theirPassword = strongPassword();
      await api("/sign-up/email", { name: "Somebody Else", email: yours, password: theirPassword });
      // You cannot sign up (the address is taken), so you use "Forgot password", which only the owner of the address can finish.
      await api("/request-password-reset", { email: yours, redirectTo: "/reset-password" });
      const resetMail = await email(yours, "Reset your");
      const yourToken = new URL((await send(resetMail!.link)).location ?? "", BASE).searchParams.get("token") ?? "";
      const yourPassword = strongPassword();
      check("the owner of the address can set their own password", (await api("/reset-password", { newPassword: yourPassword, token: yourToken })).status === 200);
      check("the other person's password no longer works", (await api("/sign-in/email", { email: yours, password: theirPassword }, new Map())).status === 401);
      const yourJar: Jar = new Map();
      const first = await api("/sign-in/email", { email: yours, password: yourPassword, callbackURL: "/welcome" }, yourJar);
      if (first.status === 403) {
        // The address still has to be confirmed; logging in sent the link.
        await pause(300);
        const confirm = await email(yours, "Confirm your email");
        await send(confirm!.link, { jar: yourJar });
      }
      check("the owner ends up logged in, with the address confirmed", (await loggedIn(yourJar)) && (await userByEmail(yours))?.emailVerified === true, String(first.status));
      check("and the other person is still locked out", (await api("/sign-in/email", { email: yours, password: theirPassword }, new Map())).status === 401);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Changing the password logs out every other device");
    await freshLimits();
    {
      const p = await newPerson("change");
      const other: Jar = new Map();
      await api("/sign-in/email", { email: p.email, password: p.password }, other);
      const wrong = await api("/change-password", { currentPassword: "not-my-password", newPassword: strongPassword() }, p.jar);
      check("the current password is needed", wrong.status === 400, String(wrong.status));
      // The browser asks to keep the other devices logged in. The server must not listen.
      const changed = await api("/change-password", { currentPassword: p.password, newPassword: strongPassword(), revokeOtherSessions: false }, p.jar);
      check("the password is changed", changed.status === 200, String(changed.status));
      check("this device stays logged in", await loggedIn(p.jar));
      check("the other device is logged out, whatever the browser asked", await loggedOut(other));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Repeated attempts are slowed down");
    await freshLimits();
    {
      const statuses: number[] = [];
      for (let i = 0; i < 7; i++) statuses.push((await api("/request-password-reset", { email: address(`flood${i}`), redirectTo: "/reset-password" })).status);
      check("the sixth request for reset emails in an hour is refused", statuses.slice(0, 5).every((s) => s === 200) && statuses[5] === 429 && statuses[6] === 429, statuses.join(" "));
      await freshLimits();

      const max = EMAIL_LIMITS.confirm.max;
      const target = address("mailbox");
      for (let i = 0; i < max + 3; i++) await sendEmail({ to: target, kind: "confirm", subject: `Check ${i}`, text: "check" });
      const sentTo = async (to: string, kind: string) =>
        (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), eq(schema.emailOutbox.kind, kind)))).length;
      check(`one address gets at most ${max} confirmation emails an hour, whoever asks`, (await sentTo(target, "confirm")) === max, String(await sentTo(target, "confirm")));
      const burst = address("burst");
      await Promise.all(Array.from({ length: 12 }, (_, i) => sendEmail({ to: burst, kind: "confirm", subject: `Burst ${i}`, text: "check" })));
      check("also when many are asked for at the same moment", (await sentTo(burst, "confirm")) === max, String(await sentTo(burst, "confirm")));

      // Someone "signs up" with a known address again and again to flood it and use up its allowance.
      for (let i = 0; i < 6; i++) await sendEmail({ to: target, kind: "notice", subject: "You already have an account", text: "check" });
      check("the \"you already have an account\" notice goes out at most once a day", (await sentTo(target, "notice")) === EMAIL_LIMITS.notice.max, String(await sentTo(target, "notice")));
      await sendEmail({ to: target, kind: "reset", subject: "Reset", text: "check" });
      check("and none of that uses up the owner's password-reset emails", (await sentTo(target, "reset")) === 1);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Host profiles and handles");
    await freshLimits();
    const refused = async (work: Promise<unknown>) => (await work.then(() => null).catch((e) => e)) instanceof ProfileError;
    const handle = `chk_${RUN}`;
    const page = (h: string) => send(`/@${h}`);
    /** Approves a profile the way the admin page does: naming what was on screen. */
    const approve = async (userId: string) => {
      const [seen] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
      await profiles.decideProfile({ userId, decision: "approved", by: userId, seen: { displayName: seen.displayName, about: seen.about } });
    };
    const host = await newPerson("host");
    const copycat = await newPerson("copycat");
    // Approval needs a passed identity check (safety module); test people get one directly.
    const passId = (person: { id: string; name: string }) =>
      db.insert(schema.identityChecks).values({ userId: person.id, stripeSessionId: `vs_acct_${randomUUID()}`, status: "verified", adult: true, verifiedName: person.name, checkedAt: new Date() });
    await passId(host);
    // Approval also needs one confirmed social media account; this writes one as the founder's "confirm" would leave it.
    const prove = (userId: string, network: string, nameKey: string) =>
      db.insert(schema.socialAccounts).values({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: new Date(), confirmedAt: new Date() });
    /**
     * Pretended: an account from the days of a code in the bio, which a person on staff confirmed by reading it
     * (plans/106-sign-in-only.md). None is made any more. One still in the table is shown as an extra and does not count.
     */
    const byHand = (userId: string, network: string, nameKey: string) =>
      db.insert(schema.socialAccounts).values({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: "", codeExpiresAt: new Date(), claimedAt: null, confirmedAt: new Date(), confirmedBy: host.id });
    /** Pretended: a host from before 19 November 2026, when a host could still set a price of zero. Their calls skip payment, which keeps these checks away from Stripe. */
    const freeFromBefore = (userId: string) => db.update(schema.hostProfiles).set({ pricePer15Cents: 0 }).where(eq(schema.hostProfiles.userId, userId));
    const refusedWith = async (work: Promise<unknown>, words: string) => {
      const problem = await work.then(() => null).catch((e) => e);
      return problem instanceof ProfileError && problem.message.includes(words);
    };
    {
      const details = { displayName: "Check Host", about: "Testing only.", pricePer15Cents: 2000, country: "US", languages: ["en"], ...consent };
      check("a blocked handle is refused", await refused(profiles.createHostProfile(host.id, { ...details, handle: "admin" })));
      check("a blocked handle with underscores is refused", await refused(profiles.createHostProfile(host.id, { ...details, handle: "sup_port" })));
      check("a handle with other alphabets is refused", await refused(profiles.createHostProfile(host.id, { ...details, handle: "jаne_doe" })));
      check("a display name with \"@\" in it is refused in the form's own sentence: it would read like an account nobody confirmed", (await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, displayName: "@famousperson" }), 'cannot contain "@"')) && (await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, displayName: "＠famousperson" }), 'cannot contain "@"')));
      check("a price under $1 is refused", await refused(profiles.createHostProfile(host.id, { ...details, handle, pricePer15Cents: 99 })));
      check("so is a price of zero: a host cannot offer free calls", await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, pricePer15Cents: 0 }), "at least $4.00 per hour"));
      // Where a host can be based: only the countries Connect can pay in (plans/27-hosts-abroad.md). Never guessed.
      check("a host in a country that cannot be paid (Brazil) is refused", await refused(profiles.createHostProfile(host.id, { ...details, handle, country: "BR" })));
      check("so is a host who gives no country, or one that is not written as its two capital letters", (await refused(profiles.createHostProfile(host.id, { ...details, handle, country: "" }))) && (await refused(profiles.createHostProfile(host.id, { ...details, handle, country: "gb" }))) && (await refused(profiles.createHostProfile(host.id, { ...details, handle, country: "United Kingdom" }))));

      // The languages a host can hold a call in (plans/34-host-languages.md): one to five, from the list. Never guessed, never trimmed.
      const six = ["en", "es", "fr", "de", "it", "pt"];
      check("a host who ticks no language is refused", await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, languages: [] }), "at least one language"));
      check("so is one who ticks six", await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, languages: six }), "up to 5 languages"));
      check("and one who sends a language that is not in the list, also beside a good one", await refusedWith(profiles.createHostProfile(host.id, { ...details, handle, languages: ["en", "klingon"] }), "from the list"));
      check("none of the three wrote a profile", (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id))).length === 0);

      await profiles.createHostProfile(host.id, { ...details, handle: `  @${handle.toUpperCase()} ` });
      const [made] =await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
      check("the profile is saved, waiting for approval", made?.handle === handle && made.status === "pending", `${made?.handle} ${made?.status}`);
      const abroad = await newPerson("abroad");
      await profiles.createHostProfile(abroad.id, { ...details, handle: `uk_${RUN}`, country: "GB", languages: ["cy", "en", "cy"] });
      const [madeAbroad] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, abroad.id));
      check("each profile keeps the languages its host ticked: each once, in the list's order", made?.languages.join() === "en" && madeAbroad?.languages.join() === "en,cy", `${made?.languages} / ${madeAbroad?.languages}`);
      check("a host in the United Kingdom is accepted, and each profile keeps the country its host gave", madeAbroad?.country === "GB" && made?.country === "US" && madeAbroad.usConfirmedAt !== null, `${madeAbroad?.country} ${made?.country}`);
      check("one profile per account", await refused(profiles.createHostProfile(host.id, { ...details, handle: `${handle}_two` })));

      check("the same handle cannot be taken twice", await refused(profiles.createHostProfile(copycat.id, { ...details, handle })));
      check("nor a look-alike that differs only by underscores", await refused(profiles.createHostProfile(copycat.id, { ...details, handle: handle.replace("_", "") })));

      const racerA = await newPerson("racer-a");
      const racerB = await newPerson("racer-b");
      const raced = await Promise.allSettled([
        profiles.createHostProfile(racerA.id, { ...details, handle: `race_${RUN}` }),
        profiles.createHostProfile(racerB.id, { ...details, handle: `race${RUN}` }),
      ]);
      check("two people grabbing look-alike handles at the same moment: exactly one gets it", raced.filter((r) => r.status === "fulfilled").length === 1);

      check("not public while waiting for approval", (await page(handle)).status === 404);
      check("with the ID check passed but no confirmed account, it cannot be approved", (await refusedWith(approve(host.id), "no Instagram, YouTube or TikTok account that was confirmed automatically")) && (await page(handle)).status === 404);
      await prove(host.id, "youtube", `chk-yt-${RUN}`);
      await approve(host.id);
      const shown = await page(handle);
      check("public once approved, without logging in", shown.status === 200 && shown.text.includes("Check Host"), String(shown.status));
      check("the page never shows the email address", !shown.text.includes(host.email));
      check("capital letters in the address still find it", (await page(handle.toUpperCase())).status === 200);

      await profiles.setProfileHidden(host.id, true);
      check("hidden by the host: not found", (await page(handle)).status === 404);
      await profiles.setProfileHidden(host.id, false);

      await profiles.updateHostProfile(host.id, { displayName: "Check Host", about: "A new about text.", pricePer15Cents: 2500, languages: ["en"] });
      check("editing the about text and price keeps it public", (await page(handle)).status === 200);

      // Languages: changing them is saved at once and needs no new approval; a refused save changes nothing.
      const edit = (languages: string[]) => profiles.updateHostProfile(host.id, { displayName: "Check Host", about: "A new about text.", pricePer15Cents: 2500, languages });
      const savedLanguages = async (userId: string) => (await db.select({ languages: schema.hostProfiles.languages }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0]?.languages.join();
      await edit(["es", "en"]);
      const withLanguages = await page(handle);
      check("changing the languages saves them, and the approved page stays public", (await savedLanguages(host.id)) === "en,es" && withLanguages.status === 200, await savedLanguages(host.id));
      check("the page does not name them for now (the founder, 15 December 2026)", !withLanguages.text.includes("Languages:"));
      // Each refusal is its own check, in its own words, and each is followed by a look at what is saved.
      for (const [label, languages, words] of [
        ["saving with no language is refused, and what was saved stays", [], "at least one language"],
        ["so is saving with six", six, "up to 5 languages"],
        ["and saving with one that is not in the list", ["es", "klingon"], "from the list"],
      ] as const) {
        const refusedInItsWords = await refusedWith(edit([...languages]), words);
        check(label, refusedInItsWords && (await savedLanguages(host.id)) === "en,es", await savedLanguages(host.id));
      }
      const { searchHosts } = await import("../src/lib/profiles/search");
      const found = await searchHosts(handle, null, new Date());
      check("the public reader and the search give the host's languages", (await profiles.publicProfile(handle))?.languages.join() === "en,es" && found.find((h) => h.handle === handle)?.languages.join() === "en,es");
      // A host from before languages existed, and every host a script writes straight into the database: no languages.
      const earlier = await newPerson("earlier");
      const earlierHandle = `old_${RUN}`;
      await db.insert(schema.hostProfiles).values({ userId: earlier.id, handle: earlierHandle, handleKey: earlierHandle.replace(/_/g, ""), displayName: "Check Earlier", pricePer15Cents: 0, status: "approved", usConfirmedAt: new Date() });
      const earlierPage = await page(earlierHandle);
      const earlierFound = (await searchHosts(earlierHandle, null, new Date())).find((h) => h.handle === earlierHandle);
      check(
        "a host written without languages has none, and is still found and shown, with no line about languages",
        (await savedLanguages(earlier.id)) === "" && (await profiles.publicProfile(earlierHandle))?.languages.length === 0 && earlierFound?.languages.length === 0 && earlierPage.status === 200 && !earlierPage.text.includes("Languages:"),
        `${earlierPage.status} ${JSON.stringify(earlierFound?.languages)}`,
      );
      // A rename changes nothing about where the page stands (plans/62-stand-in-hosts.md, decision 26): the confirmed
      // account is the heading a customer reads, and the typed name only sits below it.
      await profiles.updateHostProfile(host.id, { displayName: "A Famous Person", about: "A new about text.", pricePer15Cents: 2500, languages: ["en"] });
      const renamed = await page(handle);
      const [afterRename] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id));
      check("a new display name changes nothing: the page stays approved and public", renamed.status === 200 && afterRename.status === "approved", `${renamed.status} ${afterRename.status}`);
      check(
        "its heading is the new name, with the confirmed account right below it as a link, and the Connect handle is nowhere shown as \"@handle\"",
        /data-host-heading[^>]*>A Famous Person</.test(renamed.text) && new RegExp(`data-socials[^>]*><li[^>]*><a [^>]*href="https://example.test/youtube/chk-yt-${RUN}"[^>]*>YouTube @chk-yt-${RUN}</a>`).test(renamed.text) && new RegExp(`<title>(?:Talk with )?A Famous Person \\(YouTube @chk-yt-${RUN}\\)`).test(renamed.text) && !new RegExp(`(?<!/)@${handle}`).test(renamed.text.replace(/<script[\s\S]*?<\/script>/g, "")),
      );
      const stale = profiles.decideProfile({ userId: host.id, decision: "approved", by: host.id, seen: { displayName: "Check Host", about: "A new about text." } });
      check("an approval that names the old name (an admin page left open) is still refused", await refused(stale));
      await approve(host.id);

      await profiles.decideProfile({ userId: host.id, decision: "suspended", by: host.id, reason: { ruleKey: "scam", note: "Made up for this check." } });
      await profiles.updateHostProfile(host.id, { displayName: "Check Host", about: "", pricePer15Cents: 2500, languages: ["en"] });
      await profiles.setProfileHidden(host.id, false);
      check("suspended: not found, and the host cannot undo it", (await page(handle)).status === 404);
      const reasonOf = async () => (await db.select({ decidedReason: schema.hostProfiles.decidedReason }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, host.id)))[0]?.decidedReason;
      const whileSuspended = await reasonOf();
      await approve(host.id);
      check("a suspension keeps its reason, and approving the page again clears it (plans/46)", whileSuspended === "No scams. Made up for this check." && (await reasonOf()) === null, String(whileSuspended));

      check("a handle nobody has: not found", (await page(`nobody_${RUN}`)).status === 404);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Social media accounts: connected by signing in, and in no other way (plans/106-sign-in-only.md)");
    await freshLimits();
    {
      const name = `chk.${RUN}`;
      const number = `open-chk-${RUN}`;
      const entry = async (userId: string) =>
        (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, "tiktok"))))[0];
      // What the return from TikTok's sign-in calls, with the account TikTok named.
      const signIn = (userId: string, accountId: string, username: string) => profiles.confirmSocialByLogin({ userId, network: "tiktok", accountId, username });
      const TAKEN = "already confirmed for another person";

      const gone = ["addSocialName", "socialNameReady", "markSocialNameReady", "confirmSocialName", "rejectSocialName"];
      check("the code way is gone: nothing takes a typed name, and nothing checks or confirms a code", gone.every((one) => !(one in profiles)));
      check("X is not one of the networks", !social.isNetwork("x") && Object.keys(social.NETWORKS).join() === "instagram,tiktok,youtube");

      await signIn(host.id, number, name.toUpperCase());
      const first = await entry(host.id);
      check("the name is cleaned up and the link is our own", first.nameKey === name && first.url === `https://www.tiktok.com/@${name}`, `${first.nameKey} ${first.url}`);
      check("it is confirmed at once, by nobody, under the network's own number, and carries no code", first.confirmedAt !== null && first.confirmedBy === null && first.providerAccountId === number && first.code === "" && first.claimedAt === null);
      const shown = await page(handle);
      check("it is shown publicly (without the words \"account confirmed\", which left the page on 14 December 2026)", shown.text.includes(first.url) && !shown.text.includes("account confirmed"));

      // A second host signs in with the same account.
      const rival = await newPerson("rival");
      await profiles.createHostProfile(rival.id, { handle: `rival_${RUN}`, displayName: "Check Rival", about: "", pricePer15Cents: 500, country: "US", languages: ["en"], ...consent });
      await freeFromBefore(rival.id);
      check("the same account cannot be connected for a second host: not under its number", await refusedWith(signIn(rival.id, number, `renamed.${RUN}`), TAKEN));
      check("nor under its name", await refusedWith(signIn(rival.id, `open-other-${RUN}`, name), TAKEN));
      const [rivalProfile] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, rival.id));
      check("and the second host has nothing, and her page is not live", (await entry(rival.id)) === undefined && rivalProfile.status === "pending");
      check("a name the network could not have is not taken", (await refused(signIn(rival.id, `open-bad-${RUN}`, "no spaces allowed"))) && (await entry(rival.id)) === undefined);

      await signIn(host.id, `open-chk2-${RUN}`, `other.${RUN}`);
      const changed = await entry(host.id);
      check("connecting a different account replaces the old one, confirmed in the same step", changed.id === first.id && changed.nameKey === `other.${RUN}` && changed.confirmedAt !== null && changed.providerAccountId === `open-chk2-${RUN}`);
      check("and the old name is no longer shown", !(await page(handle)).text.includes(first.url));
      await profiles.removeSocialName(host.id, changed.id);
      check("she can remove it again while another account holds her page", (await entry(host.id)) === undefined && (await page(handle)).status === 200);
    }

    // ----------------------------------------------------------------------
    console.log("\n6b. One confirmed account, before approval and after");
    await freshLimits();
    {
      const LAST = "needs one confirmed Instagram, TikTok or YouTube account";
      const statusOf = async (userId: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0].status;
      const accounts = (userId: string) => db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId)).orderBy(schema.socialAccounts.network);
      const confirmedOf = async (userId: string) => (await accounts(userId)).filter((a) => a.confirmedAt !== null);
      const newHost = async (label: string) => {
        const person = await newPerson(label);
        await profiles.createHostProfile(person.id, { handle: `${label}_${RUN}`, displayName: `Check ${label}`, about: "", pricePer15Cents: 500, country: "US", languages: ["en"], ...consent });
        await freeFromBefore(person.id);
        return person;
      };

      const accountOnly = await newHost("acct");
      await prove(accountOnly.id, "youtube", `acct-${RUN}`);
      check("a confirmed account but no ID check: cannot be approved", (await refusedWith(approve(accountOnly.id), "identity check")) && (await statusOf(accountOnly.id)) === "pending");

      const ana = await newHost("ana");
      await passId(ana);
      const NONE = "no Instagram, YouTube or TikTok account that was confirmed automatically";
      check("with no account at all, staff cannot approve her page", (await refusedWith(approve(ana.id), NONE)) && (await statusOf(ana.id)) === "pending");
      // An account from the days of the code, which a person at Connect confirmed by reading its bio, is an extra (the
      // founder, 30 November 2026): it is shown, and does not count for the page being live, by itself or by staff's "Approve".
      await byHand(ana.id, "tiktok", `wait.${RUN}`);
      const [waitingClaim] = await accounts(ana.id);
      check("an account a person on staff once confirmed does not count: with the ID check passed the page is not live, and staff cannot approve it", (await confirmedOf(ana.id)).length === 1 && (await statusOf(ana.id)) === "pending" && (await refusedWith(approve(ana.id), NONE)));
      // She then signs in at TikTok with that same account: confirmed automatically, and that is the last thing missing.
      await profiles.confirmSocialByLogin({ userId: ana.id, network: "tiktok", accountId: `open-ana-${RUN}`, username: `wait.${RUN}` });
      check("once the same account is confirmed automatically (she signs in at TikTok), the page is live by itself", (await statusOf(ana.id)) === "approved" && (await confirmedOf(ana.id)).length === 1);
      // An extra beside it: an Instagram account from the days of the code, which a person confirmed. It can always be removed, and the page does not stand on it.
      await byHand(ana.id, "instagram", `xa${RUN}`);
      const extra = (await accounts(ana.id)).find((a) => a.network === "instagram")!;
      check("with an account a person once confirmed beside it, she still cannot remove the one her page stands on", (await confirmedOf(ana.id)).length === 2 && (await refusedWith(profiles.removeSocialName(ana.id, waitingClaim.id), LAST)) && (await confirmedOf(ana.id)).length === 2);
      await profiles.removeSocialName(ana.id, extra.id);
      check("the extra can always be removed", (await confirmedOf(ana.id)).length === 1 && (await statusOf(ana.id)) === "approved");

      check("an approved host cannot remove their last confirmed account, and is told why", (await refusedWith(profiles.removeSocialName(ana.id, waitingClaim.id), LAST)) && (await confirmedOf(ana.id)).length === 1);
      await profiles.removeSocialName(ana.id, randomUUID());
      await profiles.removeSocialName(host.id, waitingClaim.id);
      check("removing an account that is not there, or someone else's, changes nothing", (await confirmedOf(ana.id)).length === 1);

      await prove(ana.id, "youtube", `ana-${RUN}`);
      const two = await confirmedOf(ana.id);
      const both = await Promise.allSettled(two.map((a) => profiles.removeSocialName(ana.id, a.id)));
      const refusedAsLast = (r: PromiseSettledResult<unknown>) => r.status === "rejected" && r.reason instanceof ProfileError && r.reason.message.includes(LAST);
      check("with two confirmed accounts, two removals at the same moment: one goes, one is refused as the last one", both.filter((r) => r.status === "fulfilled").length === 1 && both.filter(refusedAsLast).length === 1 && (await confirmedOf(ana.id)).length === 1, both.map((r) => r.status).join(" "));

      await prove(ana.id, "instagram", `ig2.${RUN}`);
      const [toGo] = await confirmedOf(ana.id);
      await profiles.removeSocialName(ana.id, toGo.id);
      check("with two confirmed accounts, one can be removed", (await confirmedOf(ana.id)).length === 1 && (await accounts(ana.id)).length === 1);

      await profiles.decideProfile({ userId: ana.id, decision: "declined", by: host.id, reason: { ruleKey: "scam", note: "Made up for this check." } });
      const [lastOne] = await confirmedOf(ana.id);
      await profiles.removeSocialName(ana.id, lastOne.id);
      check("a host who is not approved can remove their last confirmed account", (await confirmedOf(ana.id)).length === 0);
      check("and then cannot be approved again, also from the list of other profiles", (await refusedWith(approve(ana.id), "no Instagram, YouTube or TikTok account that was confirmed automatically")) && (await statusOf(ana.id)) === "declined");
      // A declined page that is edited stays declined, with its reason (plans/62-stand-in-hosts.md, decision 26): otherwise an edit would make it live again by itself.
      await profiles.updateHostProfile(ana.id, { displayName: "Check ana again", about: "Changed.", pricePer15Cents: 500, languages: ["en"] });
      const [anaEdited] = await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, ana.id));
      check("a declined page that its host edits stays declined, and keeps the reason it was given", anaEdited.status === "declined" && anaEdited.decidedReason === "No scams. Made up for this check." && anaEdited.displayName === "Check ana again", `${anaEdited.status} ${anaEdited.decidedReason}`);

      // An approval and the removal of the only confirmed account at the same moment, several times over.
      // Whichever gets there first wins, and the other is refused for exactly that reason. (Which one is
      // first is left to chance here; the rule itself is that both wait for the same locks.)
      const outcomes: string[] = [];
      for (let round = 0; round < 4; round++) {
        const racer = await newHost(`race${round}`);
        await passId(racer);
        await prove(racer.id, "youtube", `race${round}-${RUN}`);
        const [only] = await confirmedOf(racer.id);
        const [approval, removal] = await Promise.allSettled([approve(racer.id), profiles.removeSocialName(racer.id, only.id)]);
        const because = (r: PromiseSettledResult<unknown>, words: string) => r.status === "rejected" && r.reason instanceof ProfileError && r.reason.message.includes(words);
        const status = await statusOf(racer.id);
        const left = (await confirmedOf(racer.id)).length;
        if (approval.status === "fulfilled" && because(removal, LAST) && status === "approved" && left === 1) outcomes.push("approved, the account kept");
        else if (removal.status === "fulfilled" && because(approval, "no Instagram, YouTube or TikTok account that was confirmed automatically") && status === "pending" && left === 0) outcomes.push("removed, not approved");
        else outcomes.push(`UNEXPECTED ${approval.status} ${removal.status} ${status} ${left}`);
      }
      check("an approval and a removal at the same moment: one wins, the other is refused for that reason, and no approved host is left without an account", outcomes.every((o) => !o.startsWith("UNEXPECTED")), outcomes.join("; "));
      // Connecting an account on another network while the founder approves: both go through (this deadlocked before the person's row was locked the gentler way).
      const adder = await newHost("adder");
      await passId(adder);
      await prove(adder.id, "youtube", `adder-${RUN}`);
      const together = await Promise.allSettled([approve(adder.id), profiles.confirmSocialByLogin({ userId: adder.id, network: "tiktok", accountId: `open-adder-${RUN}`, username: `adder.${RUN}` })]);
      check("connecting an account while the founder approves: both go through", together.every((r) => r.status === "fulfilled") && (await statusOf(adder.id)) === "approved" && (await accounts(adder.id)).length === 2, together.map((r) => r.status).join(" "));
    }
    // ----------------------------------------------------------------------
    console.log("\n6d. TikTok is proven by signing in at TikTok");
    await freshLimits();
    {
      // TikTok's side, the settings and the time are pretended here. Nothing is asked of TikTok.
      const tiktok = await import("../src/lib/profiles/tiktok");
      const tiktokLogin = await import("../src/lib/profiles/tiktok-login");
      const ON: TikTokSettings = { clientKey: "pretend", clientSecret: "pretend", returnUrl: "https://connect.example/api/social/tiktok/return", signingSecret: "pretend-note-secret" };
      const BOTH = "user.info.basic,user.info.profile";
      const switchOn = () => Object.assign(process.env, { TIKTOK_CLIENT_KEY: "pretend", TIKTOK_CLIENT_SECRET: "pretend", PUBLIC_APP_URL: "https://connect.example" });
      const switchOff = () => {
        delete process.env.TIKTOK_CLIENT_KEY;
        delete process.env.TIKTOK_CLIENT_SECRET;
        if (TIKTOK_AS_SET.site === undefined) delete process.env.PUBLIC_APP_URL;
        else process.env.PUBLIC_APP_URL = TIKTOK_AS_SET.site;
      };
      const time = Date.now();
      const now = () => new Date(time);
      let asked = 0;
      const says = (answer: TikTokAccount): TikTokLookup => async () => (asked++, answer);
      const account = (openId: string, username: string): TikTokAccount => ({ kind: "account", openId, username });
      // Every name and account number here carries this run's own tag, so runs never meet each other's leftovers.
      const tag = RUN.slice(0, 6);
      const open = (name: string) => `open-${name}-${RUN}`;
      /** One sign-in from start to return, as the two addresses would run it. `change` alters what comes back. */
      const signIn = (userId: string, accountFor: TikTokLookup, change: (r: Parameters<typeof tiktokLogin.finishTikTokLogin>[0]) => void = () => undefined) => {
        const started = tiktokLogin.startTikTokLogin({ userId, now: now(), settings: ON });
        const request = { settings: ON as TikTokSettings | null, code: "one-time-code" as string | null, state: new URL(started.url).searchParams.get("state"), scopes: BOTH as string | null, refused: false, note: started.note as string | undefined, userId, now: now(), accountFor };
        change(request);
        return tiktokLogin.finishTikTokLogin(request);
      };
      const entryOf = async (userId: string, network = "tiktok") =>
        (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network))))[0];
      const confirmedOf = async (userId: string) => (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId))).filter((a) => a.confirmedAt !== null);
      const onFoundersList = async (userId: string) =>
        (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId))).filter((a) => a.claimedAt !== null && a.confirmedAt === null && a.codeExpiresAt > new Date()).length;
      const statusOf = async (userId: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0].status;
      const refusedRows = async (userId: string) => (await db.select().from(schema.bioChecks).where(eq(schema.bioChecks.userId, userId))).filter((c) => c.network === "tiktok" && c.result === "refused").length;
      const newHost = async (label: string) => {
        const person = await newPerson(label);
        await profiles.createHostProfile(person.id, { handle: `${label}_${RUN}`, displayName: `Check ${label}`, about: "", pricePer15Cents: 500, country: "US", languages: ["en"], ...consent });
        await freeFromBefore(person.id);
        return person;
      };

      // Switched off.
      const kim = await newHost("kim");
      await passId(kim);
      check("switched off (a key missing, or the site's address not https): nothing is asked and nothing saved", tiktok.tiktokSettings() === null && (await signIn(kim.id, says(account(open("kim"), `kim.${tag}`)), (r) => (r.settings = null))) === tiktokLogin.TIKTOK_OFF && asked === 0 && (await entryOf(kim.id)) === undefined);
      switchOn();
      const onNow = tiktok.tiktokSettings() !== null;
      process.env.PUBLIC_APP_URL = "http://localhost:3000";
      check("it is on with both keys and an https address, and off again when the address is not https", onNow && tiktok.tiktokSettings() === null);
      switchOff();

      // The return: Connect's own checks come first.
      const stranger = await newHost("ole");
      const wrong: Array<[string, (r: Parameters<typeof tiktokLogin.finishTikTokLogin>[0]) => void]> = [
        ["no note", (r) => (r.note = undefined)],
        ["a note that was changed", (r) => (r.note = `${r.note}x`)],
        ["a note out of date", (r) => (r.now = new Date(time + 11 * 60_000))],
        ["a value that does not match", (r) => (r.state = "another-value")],
        ["no value", (r) => (r.state = null)],
        ["started as one person, returned as another", (r) => (r.userId = stranger.id)],
        ["TikTok returns a refusal", (r) => (r.refused = true)],
        ["no code", (r) => (r.code = null)],
        ["one permission missing", (r) => (r.scopes = "user.info.basic")],
      ];
      const stopped: string[] = [];
      for (const [label, change] of wrong) {
        const message = await signIn(kim.id, says(account(open("kim"), `kim.${tag}`)), change);
        if (message.includes("is confirmed") || asked !== 0 || (await entryOf(kim.id)) !== undefined || (await entryOf(stranger.id)) !== undefined) stopped.push(label);
      }
      check(`the return is stopped by Connect's own checks, before anything is asked of TikTok (${wrong.length} cases)`, stopped.length === 0, stopped.join("; "));

      // Saving.
      const first = await signIn(kim.id, says(account(open("kim"), `Kim.${tag}`)));
      const kimEntry = await entryOf(kim.id);
      check("a good return: confirmed at once, with TikTok's number, by nobody's hand, never on the founder's list", first === `TikTok @kim.${tag} is confirmed.` && asked === 1 && kimEntry.confirmedAt !== null && kimEntry.providerAccountId === open("kim") && kimEntry.confirmedBy === null && kimEntry.claimedAt === null && kimEntry.codeExpiresAt <= now() && (await onFoundersList(kim.id)) === 0, first);
      await approve(kim.id);
      check("a host whose only account was confirmed by signing in can be approved, and then cannot remove it", (await statusOf(kim.id)) === "approved" && (await refusedWith(profiles.removeSocialName(kim.id, kimEntry.id), "needs one confirmed Instagram, TikTok or YouTube account")));
      check("the same account under a new name: the name is updated, the proof kept", (await signIn(kim.id, says(account(open("kim"), `kimr.${tag}`)))) === `TikTok @kimr.${tag} is confirmed.` && (await entryOf(kim.id)).id === kimEntry.id && (await entryOf(kim.id)).nameKey === `kimr.${tag}` && (await confirmedOf(kim.id)).length === 1);
      check("a different account replaces the old one in one step: the approved host is never without a confirmed account", (await signIn(kim.id, says(account(open("kim-2"), `kim2.${tag}`)))) === `TikTok @kim2.${tag} is confirmed.` && (await entryOf(kim.id)).providerAccountId === open("kim-2") && (await confirmedOf(kim.id)).length === 1 && (await statusOf(kim.id)) === "approved");

      const lee = await newHost("lee");
      await byHand(lee.id, "tiktok", `lee.${tag}`);
      const leeByHand = await entryOf(lee.id);
      check("an account from the days of the code, which a person confirmed, stays confirmed and gets TikTok's number", (await signIn(lee.id, says(account(open("lee"), `lee.${tag}`)))) === `TikTok @lee.${tag} is confirmed.` && (await entryOf(lee.id)).id === leeByHand.id && (await entryOf(lee.id)).providerAccountId === open("lee") && (await entryOf(lee.id)).confirmedAt !== null && (await entryOf(lee.id)).confirmedBy === null);

      const max = await newHost("max");
      const byName = await signIn(max.id, says(account(open("max"), `kim2.${tag}`)));
      const byNumber = await signIn(max.id, says(account(open("kim-2"), `brand.new.${tag}`)));
      check("a name or a number that is confirmed for another host is refused, and nothing is saved for this host", byName.includes("already confirmed for another person") && byNumber.includes("already confirmed for another person") && (await entryOf(max.id)) === undefined, `${byName} | ${byNumber}`);

      const ned = await newHost("ned");
      const oli = await newHost("oli");
      const both = await Promise.all([signIn(ned.id, says(account(open("same"), `same.${tag}`))), signIn(oli.id, says(account(open("same"), `same.${tag}`)))]);
      check("two hosts connect the same account at the same moment: one gets it, the other is told it is taken", both.filter((m) => m.includes("is confirmed")).length === 1 && both.filter((m) => m.includes("already confirmed for another person")).length === 1 && (await confirmedOf(ned.id)).length + (await confirmedOf(oli.id)).length === 1, both.join(" | "));

      // A replacement at the same moment as a removal, and as an approval: the approved host always keeps one.
      const kimNow = await entryOf(kim.id);
      const swapAndRemove = await Promise.allSettled([signIn(kim.id, says(account(open("kim-3"), `kim3.${tag}`))), profiles.removeSocialName(kim.id, kimNow.id)]);
      // The sign-in gives its answer as a message also when it fails, so the message and the saved number are read.
      const said = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? String(r.value) : `refused: ${r.reason instanceof Error ? r.reason.message : r.reason}`);
      check("a replacement and a removal at the same moment: the replacement goes through, the removal is refused, and the approved host has the new account", said(swapAndRemove[0]) === `TikTok @kim3.${tag} is confirmed.` && swapAndRemove[1].status === "rejected" && (await entryOf(kim.id)).providerAccountId === open("kim-3") && (await confirmedOf(kim.id)).length === 1 && (await statusOf(kim.id)) === "approved", swapAndRemove.map(said).join(" | "));
      const tom = await newHost("tom");
      await passId(tom);
      await signIn(tom.id, says(account(open("tom"), `tom.${tag}`)));
      const swapAndApprove = await Promise.allSettled([approve(tom.id), signIn(tom.id, says(account(open("tom-2"), `tom2.${tag}`)))]);
      check("a replacement and an approval at the same moment: both go through, and the approved host has the new account", swapAndApprove[0].status === "fulfilled" && said(swapAndApprove[1]) === `TikTok @tom2.${tag} is confirmed.` && (await entryOf(tom.id)).providerAccountId === open("tom-2") && (await statusOf(tom.id)) === "approved" && (await confirmedOf(tom.id)).length === 1, swapAndApprove.map(said).join(" | "));

      await freshLimits(); // this section signs up many people
      const pia = await newHost("pia");
      const pausedMeanwhile = await signIn(pia.id, async () => {
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, pia.id));
        return account(open("pia"), `pia.${tag}`);
      });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, pia.id));
      const closedMeanwhile = await signIn(pia.id, async () => {
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, pia.id));
        return account(open("pia"), `pia.${tag}`);
      });
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, pia.id));
      const noProfile = await newPerson("quin");
      check("an account paused or closed while TikTok was answering: nothing is saved", pausedMeanwhile.includes("cannot do this at the moment") && closedMeanwhile.includes("cannot do this at the moment") && (await entryOf(pia.id)) === undefined);
      // Since plans/129-customers-connect-accounts.md a person with no host profile connects an account too.
      const asCustomer = await signIn(noProfile.id, says(account(open("quin"), `quin.${tag}`)));
      check("a person with no host profile connects an account as a host does: it is confirmed for them", asCustomer === `TikTok @quin.${tag} is confirmed.` && Boolean((await entryOf(noProfile.id))?.confirmedAt), asCustomer);

      // The founder's warning: only when TikTok refuses our own keys or permissions.
      const before = await refusedRows(pia.id);
      const notOurs = await signIn(pia.id, says({ kind: "failed", reason: "the code was not accepted" }));
      const broke = await signIn(pia.id, async () => {
        throw new Error("boom");
      });
      const afterOthers = await refusedRows(pia.id);
      const ours = await signIn(pia.id, says({ kind: "refused", reason: "invalid_client" }));
      check("a code TikTok will not take, or a request that breaks, is not blamed on our keys", !notOurs.includes("is confirmed") && !broke.includes("is confirmed") && afterOthers === before && (await entryOf(pia.id)) === undefined);
      check("when TikTok refuses our own keys, the host is told to try later and it shows up for the founder's page", ours.includes("try again later") && (await refusedRows(pia.id)) === before + 1 && (await profiles.refusedBioChecks(now())).some((r) => r.network === "tiktok" && r.count >= 1) && (await entryOf(pia.id)) === undefined);

      await freshLimits(); // this section signs up many people
      const sam = await newHost("sam");
      // Through the running app, as a browser would. A note that is not ours is sent along. Whether the app
      // has TikTok's keys (then the note is refused) or not (then it is switched off), nothing may be saved,
      // and the note must be removed: read from the cookie line the app really sends.
      const returnAddress = "/api/social/tiktok/return?code=one-time-code&state=some-value&scopes=user.info.basic,user.info.profile";
      const noteRemoved = (reply: Reply) =>
        reply.setCookies.some((line) => line.startsWith(`${tiktok.TIKTOK_COOKIE}=;`) && /;\s*path=\/api\/social\/tiktok(;|$)/i.test(line) && (/;\s*max-age=0(;|$)/i.test(line) || /;\s*expires=thu, 01 jan 1970/i.test(line)));
      const visitor = await send(returnAddress, { jar: new Map([[tiktok.TIKTOK_COOKIE, "a-note-from-before"]]) });
      check("the return address without being logged in: the note is removed, and the person is sent to log in and then to the Account page", noteRemoved(visitor) && (visitor.location ?? "").includes("/login?next=%2Faccount"), `${visitor.location} | ${visitor.setCookies.join(" || ").slice(0, 160)}`);
      sam.jar.set(tiktok.TIKTOK_COOKIE, "a-note-from-before");
      const reply = await send(returnAddress, { jar: sam.jar });
      const landed = decodeURIComponent(reply.location ?? "");
      check("logged in, with a note that is not ours: the note is removed, back in \"My social media accounts\" on the Account page with a plain message, nothing saved", noteRemoved(reply) && landed.includes("/account?notice=") && landed.endsWith("#social") && (landed.includes(tiktokLogin.TIKTOK_OFF) || landed.includes("TikTok was not connected")) && (await entryOf(sam.id)) === undefined, `${landed.slice(0, 110)} | ${reply.setCookies.join(" || ").slice(0, 160)}`);
      // The same as someone with no host profile: back on the Account page, in the photo part.
      const quinBefore = JSON.stringify(await entryOf(noProfile.id));
      noProfile.jar.set(tiktok.TIKTOK_COOKIE, "a-note-from-before");
      const customerReply = await send(returnAddress, { jar: noProfile.jar });
      const customerLanded = decodeURIComponent(customerReply.location ?? "");
      check("logged in with no host profile, with a note that is not ours: the note is removed, back in \"My social media accounts\" on the Account page, nothing changed", noteRemoved(customerReply) && customerLanded.includes("/account?notice=") && customerLanded.endsWith("#social") && (customerLanded.includes(tiktokLogin.TIKTOK_OFF) || customerLanded.includes("TikTok was not connected")) && JSON.stringify(await entryOf(noProfile.id)) === quinBefore, `${customerLanded.slice(0, 110)} | ${customerReply.setCookies.join(" || ").slice(0, 160)}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n6e. Instagram is connected by signing in at Meta");
    await freshLimits();
    {
      // Meta's side, the settings and the time are pretended here. Nothing is asked of Meta.
      const instagram = await import("../src/lib/profiles/instagram");
      const instagramLogin = await import("../src/lib/profiles/instagram-login");
      const { writeNote } = await import("../src/lib/profiles/login-note");
      const ON: InstagramSettings = { appId: "20193060", appSecret: "pretend", configId: "25986641", returnUrl: "https://connect.example/api/social/instagram/return", signingSecret: "pretend-note-secret" };
      const time = Date.now();
      const now = () => new Date(time);
      let asked = 0;
      const says = (answer: InstagramAccounts): InstagramLookup => async () => (asked++, answer);
      // Every name and account number here carries this run's own tag, so runs never meet each other's leftovers.
      const tag = RUN.slice(0, 6);
      const base = String(parseInt(RUN, 16));
      const num = (n: number) => `${base}${String(n).padStart(3, "0")}`;
      const name = (label: string) => `ig.${label}.${tag}`;
      const shared = (...accounts: Array<[number, string]>): InstagramAccounts => ({ kind: "accounts", accounts: accounts.map(([n, username]) => ({ accountId: num(n), username })) });
      type Return = Parameters<typeof instagramLogin.finishInstagramLogin>[0];
      /** One sign-in from start to return, as the two addresses would run it. `change` alters what comes back. */
      const signIn = (userId: string, accountsFor: InstagramLookup, change: (r: Return) => void = () => undefined) => {
        const started = instagramLogin.startInstagramLogin({ userId, now: now(), settings: ON });
        const request: Return = { settings: ON, code: "one-time-code", state: new URL(started.url).searchParams.get("state"), refused: false, note: started.note, userId, now: now(), accountsFor };
        change(request);
        return instagramLogin.finishInstagramLogin(request);
      };
      const entryOf = async (userId: string, network = "instagram") =>
        (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network))))[0];
      const confirmedOf = async (userId: string) => (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId))).filter((a) => a.confirmedAt !== null);
      const onFoundersList = async (userId: string) =>
        (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId))).filter((a) => a.claimedAt !== null && a.confirmedAt === null && a.codeExpiresAt > new Date()).length;
      const statusOf = async (userId: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0].status;
      /** Everything about an entry that a proof touches, as one text, to see that nothing changed. */
      const proofOf = async (userId: string) => {
        const e = await entryOf(userId);
        return e ? JSON.stringify([e.id, e.nameKey, e.nameTyped, e.url, e.code, e.codeExpiresAt, e.claimedAt, e.confirmedAt, e.confirmedBy, e.providerAccountId]) : "none";
      };
      const signInRows = async (userId: string) => (await db.select().from(schema.bioChecks).where(eq(schema.bioChecks.userId, userId))).filter((c) => c.network === profiles.INSTAGRAM_SIGN_IN && c.result === "refused").length;
      const newHost = async (label: string) => {
        const person = await newPerson(label);
        await profiles.createHostProfile(person.id, { handle: `${label}_${RUN}`, displayName: `Check ${label}`, about: "", pricePer15Cents: 500, country: "US", languages: ["en"], ...consent });
        await freeFromBefore(person.id);
        return person;
      };
      /**
       * Pretended: an account from the days of a code in the bio, which Connect confirmed by reading it
       * (plans/106-sign-in-only.md). None is made any more; one still in the table is confirmed, with no number.
       */
      const byCode = (userId: string, typed: string) => prove(userId, "instagram", typed);

      // Switched off, and the return's own checks.
      const ivo = await newHost("ivo");
      await passId(ivo);
      check("switched off: nothing is asked and nothing saved", (await signIn(ivo.id, says(shared([1, name("ivo")])), (r) => (r.settings = null))) === instagramLogin.INSTAGRAM_OFF && asked === 0 && (await entryOf(ivo.id)) === undefined);
      const stranger = await newHost("jon");
      const wrong: Array<[string, (r: Return) => void]> = [
        ["no note", (r) => (r.note = undefined)],
        ["a note that was changed", (r) => (r.note = `${r.note}x`)],
        ["a note out of date", (r) => (r.now = new Date(time + 11 * 60_000))],
        ["a value that does not match", (r) => (r.state = "another-value")],
        ["no value", (r) => (r.state = null)],
        ["started as one person, returned as another", (r) => (r.userId = stranger.id)],
        ["a note of TikTok's sign-in, for the same person and value", (r) => (r.note = writeNote("tiktok-login", { state: r.state ?? "", userId: r.userId, expiresAt: new Date(time + 600_000) }, ON.signingSecret))],
        ["Meta returns a refusal", (r) => (r.refused = true)],
        ["no code", (r) => (r.code = null)],
      ];
      const stopped: string[] = [];
      for (const [label, change] of wrong) {
        const message = await signIn(ivo.id, says(shared([1, name("ivo")])), change);
        if (message.includes("is confirmed") || asked !== 0 || (await entryOf(ivo.id)) !== undefined || (await entryOf(stranger.id)) !== undefined) stopped.push(label);
      }
      check(`the return is stopped by Connect's own checks, before anything is asked of Meta (${wrong.length} cases)`, stopped.length === 0, stopped.join("; "));

      // One account shared.
      const first = await signIn(ivo.id, says(shared([1, `IG.Ivo.${tag}`])));
      const ivoEntry = await entryOf(ivo.id);
      check("one account shared, no entry yet: confirmed at once, with Meta's number, by nobody's hand, never on the founder's list", first === `Instagram @${name("ivo")} is confirmed.` && asked === 1 && ivoEntry.confirmedAt !== null && ivoEntry.providerAccountId === num(1) && ivoEntry.confirmedBy === null && ivoEntry.claimedAt === null && ivoEntry.codeExpiresAt <= now() && (await onFoundersList(ivo.id)) === 0, first);
      await approve(ivo.id);
      check("a host whose only account was confirmed by signing in can be approved, and then cannot remove it", (await statusOf(ivo.id)) === "approved" && (await refusedWith(profiles.removeSocialName(ivo.id, ivoEntry.id), "needs one confirmed Instagram, TikTok or YouTube account")));
      check("the same account under a new name: the name is updated, the proof kept", (await signIn(ivo.id, says(shared([1, name("ivor")])))) === `Instagram @${name("ivor")} is confirmed.` && (await entryOf(ivo.id)).id === ivoEntry.id && (await entryOf(ivo.id)).nameKey === name("ivor") && (await confirmedOf(ivo.id)).length === 1);
      check("only a different account shared: it replaces the old one in one step, and the approved host is never without a confirmed account", (await signIn(ivo.id, says(shared([2, name("ivo2")])))) === `Instagram @${name("ivo2")} is confirmed.` && (await entryOf(ivo.id)).providerAccountId === num(2) && (await confirmedOf(ivo.id)).length === 1 && (await statusOf(ivo.id)) === "approved");

      // The code and the sign-in, for one entry.
      const kai = await newHost("kai");
      await byCode(kai.id, name("kai"));
      const kaiByCode = await entryOf(kai.id);
      check("an account confirmed with the code stays confirmed and gains Meta's number", (await signIn(kai.id, says(shared([3, name("kai")])))) === `Instagram @${name("kai")} is confirmed.` && (await entryOf(kai.id)).id === kaiByCode.id && (await entryOf(kai.id)).providerAccountId === num(3) && (await entryOf(kai.id)).confirmedAt !== null);
      const kip = await newHost("kip");
      await byCode(kip.id, name("kip.x"));
      await passId(kip);
      await approve(kip.id);
      check("an approved host whose account was confirmed with the code shares only a different account: it replaces the old one in one step", (await signIn(kip.id, says(shared([5, name("kip.y")])))) === `Instagram @${name("kip.y")} is confirmed.` && (await entryOf(kip.id)).providerAccountId === num(5) && (await confirmedOf(kip.id)).length === 1 && (await statusOf(kip.id)) === "approved");

      // Several accounts shared: the rule, case by case.
      await freshLimits(); // this section signs up many people
      const mia = await newHost("mia");
      const none = await signIn(mia.id, says(shared()));
      const severalNoEntry = await signIn(mia.id, says(shared([10, name("mia.a")], [11, name("mia.b")])));
      check("none shared, and several shared by a host with no entry: nothing is taken, each with its own sentence", none === profiles.NO_INSTAGRAM_SHARED && severalNoEntry === profiles.SEVERAL_INSTAGRAM_SHARED && (await entryOf(mia.id)) === undefined, `${none} | ${severalNoEntry}`);
      // Her page carries an account from the days of the code: a name, and no number.
      await byCode(mia.id, name("mia.b"));
      const miaTyped = await entryOf(mia.id);
      const noMatch = await signIn(mia.id, says(shared([10, name("mia.a")], [12, name("mia.c")])));
      const afterNoMatch = await entryOf(mia.id);
      check("several shared, and none has the name on the host's page: nothing is taken, and the entry is as it was", noMatch === profiles.SEVERAL_INSTAGRAM_SHARED && afterNoMatch.nameKey === miaTyped.nameKey && afterNoMatch.providerAccountId === null && afterNoMatch.confirmedAt?.getTime() === miaTyped.confirmedAt?.getTime());
      check("several shared, and exactly one has that name: that one", (await signIn(mia.id, says(shared([10, name("mia.a")], [11, `IG.Mia.B.${tag}`])))) === `Instagram @${name("mia.b")} is confirmed.` && (await entryOf(mia.id)).providerAccountId === num(11) && (await entryOf(mia.id)).id === miaTyped.id);
      // Her account (number 11) is renamed, and another shared account now carries its old name.
      const renamed = await signIn(mia.id, says(shared([13, name("mia.b")], [11, name("mia.new")])));
      check("several shared, and one has the number on the host's entry: that one, although another now carries its old name", renamed === `Instagram @${name("mia.new")} is confirmed.` && (await entryOf(mia.id)).providerAccountId === num(11) && (await entryOf(mia.id)).nameKey === name("mia.new"), renamed);
      const numberGone = await signIn(mia.id, says(shared([13, name("mia.new")], [14, name("mia.d")])));
      check("several shared, and none has that number: nothing is taken, also when one carries the entry's name", numberGone === profiles.SEVERAL_INSTAGRAM_SHARED && (await entryOf(mia.id)).providerAccountId === num(11));
      const tooMany = await signIn(mia.id, says({ kind: "failed", reason: "the list of accounts goes on" }));
      const broken = await signIn(mia.id, says({ kind: "failed", reason: "the list of accounts could not be read" }));
      check("a list that goes on, or cannot be read, is refused whole", tooMany.includes("more Instagram accounts than we can look through") && broken.includes("was not connected") && (await entryOf(mia.id)).providerAccountId === num(11));

      // One owner for an account.
      await freshLimits(); // this section signs up many people
      const noa = await newHost("noa");
      await byCode(noa.id, name("noa"));
      const noaOwn = await proofOf(noa.id);
      const byName = await signIn(noa.id, says(shared([20, name("kai")])));
      const afterByName = await proofOf(noa.id);
      const byNumber = await signIn(noa.id, says(shared([3, name("brand.new")])));
      const afterByNumber = await proofOf(noa.id);
      check("a name or a number that is confirmed for another host is refused, and after each refusal the host's own entry is exactly as it was", byName.includes("already confirmed for another person") && byNumber.includes("already confirmed for another person") && afterByName === noaOwn && afterByNumber === noaOwn, `${byName} | ${byNumber}`);
      const pickedIsHers = await signIn(noa.id, says(shared([21, name("noa")], [22, name("free")])));
      check("with several shared, the name on her page picks her own account", pickedIsHers === `Instagram @${name("noa")} is confirmed.` && (await entryOf(noa.id)).providerAccountId === num(21), pickedIsHers);
      // The same for an entry that is already confirmed: a refusal leaves the old proof whole.
      const kaiProof = await proofOf(kai.id);
      const kaiRefused = await signIn(kai.id, says(shared([21, name("noa")])));
      check("a confirmed host who shares an account that belongs to another host keeps their own confirmed account, untouched", kaiRefused.includes("already confirmed for another person") && (await proofOf(kai.id)) === kaiProof, kaiRefused);
      const pat = await newHost("pat");
      const quy = await newHost("quy");
      const both = await Promise.all([signIn(pat.id, says(shared([30, name("same")]))), signIn(quy.id, says(shared([30, name("same")])))]);
      check("two hosts connect the same account at the same moment: one gets it, the other is told it is taken", both.filter((m) => m.includes("is confirmed")).length === 1 && both.filter((m) => m.includes("already confirmed for another person")).length === 1 && (await confirmedOf(pat.id)).length + (await confirmedOf(quy.id)).length === 1, both.join(" | "));

      // The entry changes while Meta is answering: the choice is made on the entry as it is when it is saved.
      await freshLimits(); // this section signs up many people
      const rex = await newHost("rex");
      await byCode(rex.id, name("rex.a"));
      const changedMeanwhile = await signIn(rex.id, async () => {
        // While Meta is answering she signs in once more, in another window, with another account.
        await profiles.confirmInstagramBySignIn({ userId: rex.id, shared: [{ accountId: num(41), username: name("rex.b") }] });
        return shared([40, name("rex.a")], [41, name("rex.b")]);
      });
      check("the account on her page changes while Meta is answering: the account is chosen by the page as it is then", changedMeanwhile === `Instagram @${name("rex.b")} is confirmed.` && (await entryOf(rex.id)).providerAccountId === num(41), changedMeanwhile);
      const sue = await newHost("sue");
      await byCode(sue.id, name("sue"));
      const removedMeanwhile = await signIn(sue.id, async () => {
        await profiles.removeSocialName(sue.id, (await entryOf(sue.id)).id);
        return shared([42, name("sue.a")], [43, name("sue")]);
      });
      check("the host removes the account from their page while Meta is answering: with several shared, nothing is taken", removedMeanwhile === profiles.SEVERAL_INSTAGRAM_SHARED && (await entryOf(sue.id)) === undefined, removedMeanwhile);
      // One return, sent twice at the same moment and once more afterwards (as with its cookie put back): the very same note and value each time.
      const oneStart = instagramLogin.startInstagramLogin({ userId: sue.id, now: now(), settings: ON });
      const oneReturn = (): Return => ({ settings: ON, code: "one-time-code", state: new URL(oneStart.url).searchParams.get("state"), refused: false, note: oneStart.note, userId: sue.id, now: now(), accountsFor: says(shared([44, name("sue.x")])) });
      const sameMoment = await Promise.all([instagramLogin.finishInstagramLogin(oneReturn()), instagramLogin.finishInstagramLogin(oneReturn())]);
      const again = await instagramLogin.finishInstagramLogin(oneReturn());
      const asOther = await instagramLogin.finishInstagramLogin({ ...oneReturn(), userId: rex.id });
      check("one return sent twice at the same moment, and once more later: the same person's same account, confirmed once", [...sameMoment, again].every((m) => m === `Instagram @${name("sue.x")} is confirmed.`) && (await confirmedOf(sue.id)).length === 1 && (await entryOf(sue.id)).providerAccountId === num(44), [...sameMoment, again].join(" | "));
      check("that same return, sent while logged in as someone else, attaches nothing to them", asOther.includes("was not connected") && (await entryOf(rex.id)).providerAccountId === num(41), asOther);
      const tia = await newHost("tia");
      await passId(tia);
      await signIn(tia.id, says(shared([45, name("tia")])));
      const said = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? String(r.value) : `refused: ${r.reason instanceof Error ? r.reason.message : r.reason}`);
      const swapAndApprove = await Promise.allSettled([approve(tia.id), signIn(tia.id, says(shared([46, name("tia2")])))]);
      check("a replacement and an approval at the same moment: both go through, and the approved host has the new account", swapAndApprove[0].status === "fulfilled" && said(swapAndApprove[1]) === `Instagram @${name("tia2")} is confirmed.` && (await entryOf(tia.id)).providerAccountId === num(46) && (await statusOf(tia.id)) === "approved" && (await confirmedOf(tia.id)).length === 1, swapAndApprove.map(said).join(" | "));
      const tiaNow = await entryOf(tia.id);
      const swapAndRemove = await Promise.allSettled([signIn(tia.id, says(shared([47, name("tia3")]))), profiles.removeSocialName(tia.id, tiaNow.id)]);
      check("a replacement and a removal at the same moment: the replacement goes through, the removal is refused, and the approved host has the new account", said(swapAndRemove[0]) === `Instagram @${name("tia3")} is confirmed.` && swapAndRemove[1].status === "rejected" && swapAndRemove[1].reason instanceof ProfileError && /needs one confirmed Instagram, TikTok or YouTube account/.test(swapAndRemove[1].reason.message) && (await entryOf(tia.id)).providerAccountId === num(47) && (await confirmedOf(tia.id)).length === 1 && (await statusOf(tia.id)) === "approved", swapAndRemove.map(said).join(" | "));

      // The person.
      await freshLimits(); // this section signs up many people
      const uma = await newHost("uma");
      const pausedMeanwhile = await signIn(uma.id, async () => {
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, uma.id));
        return shared([50, name("uma")]);
      });
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, uma.id));
      const closedMeanwhile = await signIn(uma.id, async () => {
        await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, uma.id));
        return shared([50, name("uma")]);
      });
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, uma.id));
      const noProfile = await newPerson("val");
      check("an account paused or closed while Meta was answering: nothing is saved", pausedMeanwhile.includes("cannot do this at the moment") && closedMeanwhile.includes("cannot do this at the moment") && (await entryOf(uma.id)) === undefined);
      // Since plans/129-customers-connect-accounts.md a person with no host profile connects an account too.
      const asCustomer = await signIn(noProfile.id, says(shared([51, name("val")])));
      check("a person with no host profile connects an account as a host does: it is confirmed for them", asCustomer === `Instagram @${name("val")} is confirmed.` && Boolean((await entryOf(noProfile.id))?.confirmedAt), asCustomer);

      // The founder's warning.
      const before = await signInRows(uma.id);
      const notOurs = await signIn(uma.id, says({ kind: "failed", reason: "the code was not accepted" }));
      const broke = await signIn(uma.id, async () => {
        throw new Error("boom");
      });
      const afterOthers = await signInRows(uma.id);
      const ours = await signIn(uma.id, says({ kind: "refused" }));
      const forFounder = await profiles.refusedBioChecks(now());
      check("a code Meta will not take, or a request that breaks, is not blamed on our set-up", !notOurs.includes("is confirmed") && !broke.includes("is confirmed") && afterOthers === before && (await entryOf(uma.id)) === undefined);
      check("when Meta refuses our own set-up, the host is told to try later, and it shows up for the founder's page under its own name", ours.includes("try again later") && !ours.includes("code") && (await signInRows(uma.id)) === before + 1 && forFounder.some((r) => r.network === profiles.INSTAGRAM_SIGN_IN && r.count >= 1) && (await entryOf(uma.id)) === undefined, ours);
      // (An account from the days of the code, for the checks through the running app below.)
      await byCode(uma.id, name("uma"));

      // Through the running app, as a browser would. A note that is not ours is sent along. Whether the app
      // has Meta's settings (then the note is refused) or not (then it is switched off), nothing may be saved,
      // and the note must be removed: read from the cookie line the app really sends.
      const returnAddress = "/api/social/instagram/return?code=one-time-code&state=some-value";
      const noteRemoved = (reply: Reply) =>
        reply.setCookies.some((line) => line.startsWith(`${instagram.INSTAGRAM_COOKIE}=;`) && /;\s*path=\/api\/social\/instagram(;|$)/i.test(line) && (/;\s*max-age=0(;|$)/i.test(line) || /;\s*expires=thu, 01 jan 1970/i.test(line)));
      const visitor = await send(returnAddress, { jar: new Map([[instagram.INSTAGRAM_COOKIE, "a-note-from-before"]]) });
      check("the return address without being logged in: the note is removed, and the person is sent to log in and then to the Account page", noteRemoved(visitor) && (visitor.location ?? "").includes("/login?next=%2Faccount"), `${visitor.location} | ${visitor.setCookies.join(" || ").slice(0, 160)}`);
      // (The app the script talks to has the sign-in switched on or off by its own settings file; the message tells which check ran.)
      const on = instagram.instagramSignInOn();
      const umaBefore = await proofOf(uma.id);
      uma.jar.set(instagram.INSTAGRAM_COOKIE, "a-note-from-before");
      const reply = await send(returnAddress, { jar: uma.jar });
      const landed = decodeURIComponent(reply.location ?? "");
      check(`logged in, with a note that is not ours (the sign-in is ${on ? "on: the note is refused" : "off"}): the note is removed, back in "My social media accounts" on the Account page with a plain message, and the entry is exactly as it was`, noteRemoved(reply) && landed.includes("/account?notice=") && landed.endsWith("#social") && landed.includes(on ? "Instagram was not connected" : instagramLogin.INSTAGRAM_OFF) && (await proofOf(uma.id)) === umaBefore, `${landed.slice(0, 110)} | ${reply.setCookies.join(" || ").slice(0, 160)}`);
      // The same as someone with no host profile: back on the Account page, in the photo part.
      const valBefore = JSON.stringify(await entryOf(noProfile.id));
      noProfile.jar.set(instagram.INSTAGRAM_COOKIE, "a-note-from-before");
      const customerReply = await send(returnAddress, { jar: noProfile.jar });
      const customerLanded = decodeURIComponent(customerReply.location ?? "");
      check("logged in with no host profile, with a note that is not ours: the note is removed, back in \"My social media accounts\" on the Account page, nothing changed", noteRemoved(customerReply) && customerLanded.includes("/account?notice=") && customerLanded.endsWith("#social") && customerLanded.includes(on ? "Instagram was not connected" : instagramLogin.INSTAGRAM_OFF) && JSON.stringify(await entryOf(noProfile.id)) === valBefore, `${customerLanded.slice(0, 110)} | ${customerReply.setCookies.join(" || ").slice(0, 160)}`);
      // "My social media accounts", on her Account page since plans/206 (plans/106-sign-in-only.md): no code and no field for a name; a button for each network whose sign-in is on.
      const wes = await newHost("wes");
      const hosting = await send("/account", { jar: wes.jar });
      const button = /<button[^>]*type="submit"[^>]*>\s*Connect my Instagram\s*<\/button>/.test(hosting.text);
      // (The part itself, up to its end.)
      const section = hosting.text.match(/<section id="social"[\s\S]*?<\/section>/)?.[0] ?? "";
      const onHosting = await send("/host", { jar: wes.jar });
      check("her Hosting page has no row for her accounts any more, and no button to connect one (the founder, 1 January 2027)", onHosting.status === 200 && !onHosting.text.includes('id="social"') && !/data-connect-(none|instagram|tiktok)/.test(onHosting.text) && !onHosting.text.includes("data-account="), String(onHosting.status));
      check(
        `"My social media accounts" has no code, no "Check now" and no field for an account's name; the Instagram button is ${on ? "there, as a real button, with the note about Creator accounts" : "not there"} (the sign-in is ${on ? "on" : "off"} for the app)`,
        hosting.status === 200 && section.length > 0 && !/connect-[a-z0-9]{10}|Check now|I(&#x27;|')ve done it|Account name|name="network"/.test(section) && button === on && section.includes("Instagram requires a Creator or Business account.") === on && !section.includes("We never see your") && !section.includes("view your YouTube account"),
        String(hosting.status),
      );
      // (Asked of the page itself: this script switches its own TikTok settings off, so they do not say what the running app shows.)
      const noneOn = !/<button[^>]*>\s*Connect my (Instagram|TikTok|YouTube)\s*<\/button>/.test(section);
      check(`the page says that connecting is not possible at the moment exactly when it shows no button to connect (here: ${noneOn ? "no button" : "at least one"})`, section.includes("Connecting an account is not possible at the moment") === noneOn);
    }

    // ----------------------------------------------------------------------
    console.log("\n6f. A page goes live by itself, with no person approving it (plans/62, part 3)");
    await freshLimits();
    {
      const R = await import("../src/lib/safety/reports");
      const I = await import("../src/lib/safety/identity");
      const profileOf = async (userId: string) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)))[0];
      const statusOf = async (userId: string) => (await profileOf(userId)).status;
      const accountsOf = (userId: string) => db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId));
      const confirmedOf = async (userId: string) => (await accountsOf(userId)).filter((a) => a.confirmedAt !== null);
      /** The emails "your page is approved" this person was sent. */
      const liveMails = async (to: string) => (await db.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%Your ${APP_NAME} page is approved%`)))).length;
      const newHost = async (label: string) => {
        const person = await newPerson(label);
        await profiles.createHostProfile(person.id, { handle: `${label}_${RUN}`, displayName: `Check ${label}`, about: "", pricePer15Cents: 500, country: "US", languages: ["en"], ...consent });
        return { ...person, handle: `${label}_${RUN}` };
      };
      /** Stripe's answer "a real person, 18 or older", saved as the app saves it: a check that was started, then its result. */
      const adultResult = async (person: { id: string; name: string }) => {
        const [started] = await db.insert(schema.identityChecks).values({ userId: person.id, stripeSessionId: `vs_acct_${randomUUID()}`, status: "started" }).returning();
        await I.saveAdultResult(person.id, started.id, { status: "verified", adult: true, verifiedName: person.name, checkedAt: new Date() });
      };
      /** An Instagram account from the days of the code, which a person on staff confirmed by reading its bio. An extra: it does not count. */
      const staffConfirms = (userId: string, name: string) => byHand(userId, "instagram", name);
      /**
       * An account confirmed automatically: she signs in at Google, and Google names her channel (what the return from
       * the sign-in calls, plans/104-connect-your-youtube.md). "refused" when Connect does not take it.
       *
       * The return from the sign-in then looks at her channel at once, and here that look finds a public video
       * (a pretended YouTube): without one her YouTube name is not shown to other people, and cannot be her heading
       * (plans/136-host-intro-video.md, rule 12; scripts/youtube-name-check.ts checks the empty channel).
       */
      const { lookAtChannelNow } = await import("../src/lib/profiles/public-video");
      const withVideo = { list: async () => ({ kind: "listed" as const, videos: [{ itemKey: `${RUN}v01`, title: "A video", publishedAt: new Date() }] }) };
      const connectReads = (userId: string, name: string) =>
        profiles.confirmSocialByLogin({ userId, network: "youtube", accountId: `UC${`${name}${RUN}`.replace(/[^A-Za-z0-9]/g, "").padEnd(22, "0").slice(-22)}`, username: name }).then(
          async () => {
            await lookAtChannelNow(userId, { reader: withVideo });
            return "confirmed";
          },
          (error) => {
            if (error instanceof ProfileError) return "refused";
            throw error;
          },
        );
      const details = (name: string) => ({ displayName: name, about: "", pricePer15Cents: 500, languages: ["en"] });
      const reason = { ruleKey: "scam", note: "Made up for this check." };

      // An account that counts is what makes a page live; the identity check is not needed for it, and comes before
      // the first call (plans/82-id-check-before-the-first-call.md). In either order.
      const idFirst = await newHost("gl1");
      await adultResult(idFirst);
      check("the identity check alone does not make a page live", (await statusOf(idFirst.id)) === "pending" && (await page(idFirst.handle)).status === 404);
      // The founder, 30 November 2026: only an account confirmed automatically counts. One that a person once confirmed by reading a code is an extra.
      await staffConfirms(idFirst.id, `g1${RUN}`);
      check("an account that a person on staff once confirmed does not make it live: it is confirmed, and the page stays hidden", (await confirmedOf(idFirst.id)).length === 1 && (await statusOf(idFirst.id)) === "pending" && (await page(idFirst.handle)).status === 404 && (await liveMails(idFirst.email)) === 0);
      const second = await connectReads(idFirst.id, `gl1-${RUN}`);
      const liveNow = await profileOf(idFirst.id);
      check("the second step, a YouTube channel she signs in with at Google, makes it live at once, with no person deciding", second === "confirmed" && liveNow.status === "approved" && liveNow.decidedBy === null && liveNow.decidedAt !== null && (await page(idFirst.handle)).status === 200, `${second} ${liveNow.status}`);
      check("and the host gets the email that exists, once", (await liveMails(idFirst.email)) === 1, String(await liveMails(idFirst.email)));

      const accountFirst = await newHost("gl2");
      const early = await connectReads(accountFirst.id, `gl2-${RUN}`);
      check("a confirmed account alone makes a page live: the identity check is not needed for that", early === "confirmed" && (await statusOf(accountFirst.id)) === "approved" && (await page(accountFirst.handle)).status === 200 && (await liveMails(accountFirst.email)) === 1 && !(await I.identityState(accountFirst.id)).passed);
      await adultResult(accountFirst);
      check("the adult identity result afterwards changes nothing about the page, and sends no second email", (await statusOf(accountFirst.id)) === "approved" && (await page(accountFirst.handle)).status === 200 && (await liveMails(accountFirst.email)) === 1);

      // Each of the other ways an account is proven.
      const byBio = await newHost("gl3");
      await adultResult(byBio);
      await profiles.confirmInstagramBySignIn({ userId: byBio.id, shared: [{ accountId: `17841${Date.now()}`, username: `gl3.${RUN}` }] });
      check("an Instagram account she signs in with at Meta makes the page live", (await statusOf(byBio.id)) === "approved" && (await liveMails(byBio.email)) === 1);
      const byTikTok = await newHost("gl4");
      await adultResult(byTikTok);
      await profiles.confirmSocialByLogin({ userId: byTikTok.id, network: "tiktok", accountId: `open-gl4-${RUN}`, username: `gl4.${RUN}` });
      const byMeta = await newHost("gl5");
      await adultResult(byMeta);
      await profiles.confirmInstagramBySignIn({ userId: byMeta.id, shared: [{ accountId: `1784${RUN}5`, username: `gl5.${RUN}` }] });
      check("so does an account proven by signing in, at TikTok and at Meta", (await statusOf(byTikTok.id)) === "approved" && (await statusOf(byMeta.id)) === "approved" && (await liveMails(byTikTok.email)) === 1 && (await liveMails(byMeta.email)) === 1);

      // Someone who has both already when the profile is made (the identity check can be passed as a customer).
      const both = await newPerson("gl6");
      await passId(both);
      await prove(both.id, "youtube", `gl6-${RUN}`);
      await profiles.createHostProfile(both.id, { handle: `gl6_${RUN}`, country: "US", ...details("Check gl6"), ...consent });
      check("someone who has both when the profile is made is live at once", (await statusOf(both.id)) === "approved" && (await page(`gl6_${RUN}`)).status === 200);

      // A paused account: she cannot connect an account while paused. With one from before, lifting the pause is the last step.
      const paused = await newHost("gl7");
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "Made up for this check." }).where(eq(schema.user.id, paused.id));
      const whilePaused = await connectReads(paused.id, `gl7-${RUN}`);
      check("a paused account cannot connect an account: nothing is saved", whilePaused === "refused" && (await confirmedOf(paused.id)).length === 0, whilePaused);
      await prove(paused.id, "youtube", `gl7-${RUN}`);
      await adultResult(paused);
      check("not for a paused account: her account is proven, and the page stays hidden", (await statusOf(paused.id)) === "pending" && (await page(paused.handle)).status === 404 && (await liveMails(paused.email)) === 0);
      const lifted = await R.liftPause({ adminId: host.id, userId: paused.id });
      check("lifting the pause is then the last step, and makes it live", lifted && (await statusOf(paused.id)) === "approved" && (await page(paused.handle)).status === 200 && (await liveMails(paused.email)) === 1);

      // A declined page and a suspended one stay so, whatever is proven afterwards: only staff bring those back.
      const declined = await newHost("gl8");
      await profiles.decideProfile({ userId: declined.id, decision: "declined", by: host.id, reason });
      await adultResult(declined);
      const forDeclined = await connectReads(declined.id, `gl8-${RUN}`);
      await profiles.updateHostProfile(declined.id, details("Check gl8 again"));
      const suspendedHost = await newHost("gl9");
      // (Staff can suspend a page that is not live yet: decision 27.)
      await profiles.decideProfile({ userId: suspendedHost.id, decision: "suspended", by: host.id, reason });
      await adultResult(suspendedHost);
      const forSuspended = await connectReads(suspendedHost.id, `gl9-${RUN}`);
      check(
        "not for a declined page, also after its host edits it, and not for a suspended one",
        forDeclined === "confirmed" && (await statusOf(declined.id)) === "declined" && forSuspended === "confirmed" && (await statusOf(suspendedHost.id)) === "suspended" && (await page(declined.handle)).status === 404 && (await page(suspendedHost.handle)).status === 404 && (await liveMails(declined.email)) + (await liveMails(suspendedHost.email)) === 0,
        `${await statusOf(declined.id)} ${await statusOf(suspendedHost.id)}`,
      );
      // Not while the account is paused: a page never goes live then, by itself or by staff. The pause is lifted first.
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "Made up for this check." }).where(eq(schema.user.id, suspendedHost.id));
      check("staff cannot approve a suspended page while its owner's account is paused, and are told to lift the pause first", (await refusedWith(approve(suspendedHost.id), "This account is paused. Lift the pause before approving its profile.")) && (await statusOf(suspendedHost.id)) === "suspended" && (await page(suspendedHost.handle)).status === 404);
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, suspendedHost.id));
      await approve(suspendedHost.id);
      check("staff's \"Approve\" still brings a suspended page back", (await statusOf(suspendedHost.id)) === "approved" && (await profileOf(suspendedHost.id)).decidedBy !== null);

      // The last account that counts taken off hides the page, and a new one brings it back, unless staff suspended the waiting page.
      const standsOn = async () => (await confirmedOf(idFirst.id)).find((a) => a.network === "youtube")!;
      const only = await standsOn();
      const off = await profiles.takeAccountOff({ id: only.id, nameKey: only.nameKey, by: host.id });
      check("staff take off the one account her page stands on: the page is hidden, although the account a person once confirmed is still there", off.hidden && (await confirmedOf(idFirst.id)).map((a) => a.network).join() === "instagram" && (await statusOf(idFirst.id)) === "pending" && (await page(idFirst.handle)).status === 404);
      const back = await connectReads(idFirst.id, `gl1b-${RUN}`);
      check("a newly, automatically confirmed account brings it back by itself", back === "confirmed" && (await statusOf(idFirst.id)) === "approved" && (await page(idFirst.handle)).status === 200);
      const again = await standsOn();
      await profiles.takeAccountOff({ id: again.id, nameKey: again.nameKey, by: host.id });
      await profiles.decideProfile({ userId: idFirst.id, decision: "suspended", by: host.id, reason });
      const kept = await connectReads(idFirst.id, `gl1c-${RUN}`);
      check("unless staff suspended the waiting page: then a newly confirmed account changes nothing", kept === "confirmed" && (await statusOf(idFirst.id)) === "suspended" && (await page(idFirst.handle)).status === 404);

      // Which account is the heading: the one proven first, and signing in again with the same account keeps its day.
      const mia = await newHost("gl10");
      await adultResult(mia);
      const firstDay = new Date(Date.now() - 3 * 86_400_000);
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-mia-${RUN}`, username: `mia.${RUN}`, now: firstDay });
      await prove(mia.id, "youtube", `mia-yt-${RUN}`);
      const headingOf = async () => {
        const shown = await profiles.publicProfile(mia.handle);
        return shown ? `${shown.socials[0]?.label} @${shown.socials[0]?.name}` : "no page";
      };
      const tiktokDay = async () => (await accountsOf(mia.id)).find((a) => a.network === "tiktok")!.confirmedAt!.getTime();
      const before = await headingOf();
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-mia-${RUN}`, username: `mia.new.${RUN}` });
      check("the account proven first is the heading, also after a later one is added", before === `TikTok @mia.${RUN}`, before);
      check("signing in again with the same account (under a new name) keeps the day it was first proven, and the heading stays with it", (await tiktokDay()) === firstDay.getTime() && (await headingOf()) === `TikTok @mia.new.${RUN}`, await headingOf());
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-other-${RUN}`, username: `other.${RUN}` });
      // An account a person on staff confirmed, and that she then proves by signing in, counts from the sign-in, not from the
      // day staff read its bio: it must not take the heading from an account that was proven automatically before it.
      await freshLimits();
      const lia = await newHost("gl11");
      await adultResult(lia);
      await byHand(lia.id, "tiktok", `lia.${RUN}`);
      const byHandDay = (await accountsOf(lia.id)).find((a) => a.network === "tiktok")!.confirmedAt!.getTime();
      await connectReads(lia.id, `lia-yt-${RUN}`);
      await profiles.confirmSocialByLogin({ userId: lia.id, network: "tiktok", accountId: `open-lia-${RUN}`, username: `lia.${RUN}`, now: new Date(Date.now() + 60 * 60_000) });
      const liaTikTok = (await accountsOf(lia.id)).find((a) => a.network === "tiktok")!;
      const liaShown = await profiles.publicProfile(lia.handle);
      check("an account staff had confirmed, proven by signing in afterwards, counts from the sign-in: the account proven automatically before it keeps the heading", liaTikTok.confirmedBy === null && liaTikTok.confirmedAt!.getTime() > byHandDay && liaShown?.socials.map((one) => one.label).join() === "YouTube,TikTok", `${liaShown?.socials.map((one) => one.label).join()}`);
      check("a different account on that network gets a new day, and the heading goes to the account that is now the first", (await tiktokDay()) > firstDay.getTime() && (await headingOf()) === `YouTube @mia-yt-${RUN}`, await headingOf());
      const miaPage = await page(mia.handle);
      check("her page lists them all under her name, the first one first", miaPage.text.includes(`@other.${RUN}`) && !miaPage.text.includes("account confirmed") && new RegExp(`data-socials[^>]*><li[^>]*><a [^>]*>YouTube @mia-yt-${RUN}</a>`).test(miaPage.text));

      // "Use as my heading" (plans/62-stand-in-hosts.md, "Heading choice"): with two or more accounts that count, she picks.
      const { searchHosts } = await import("../src/lib/profiles/search");
      const NOT_HERS = "That account is no longer on your profile.";
      /** Her own Account page, where her accounts are (plans/206): how many "Use as my heading" buttons it has, and how often it says which account is the heading. */
      const hostingPage = async (who: { jar: Jar }) => {
        const { text } = await send("/account", { jar: who.jar });
        // Only the markup is counted: the page carries every attribute a second time, in the data Next sends along for the browser.
        return `${text.split("data-use-as-heading=").length - 1} button(s), ${text.split("data-heading-now=").length - 1} line(s)`;
      };
      const marked = async (userId: string) => (await accountsOf(userId)).filter((a) => a.isHeading).map((a) => a.network).join();
      const mine = async (network: string) => (await accountsOf(mia.id)).find((a) => a.network === network)!;
      // Someone with one account that counts and one a person once confirmed: nothing to choose.
      const solo = await newHost("gl12");
      await adultResult(solo);
      await connectReads(solo.id, `gl12-${RUN}`);
      await staffConfirms(solo.id, `gl12x${RUN}`);
      const soloX = (await accountsOf(solo.id)).find((a) => a.network === "instagram")!;
      check("with one account that counts (and one a person once confirmed beside it), her Hosting page has no \"Use as my heading\" button", (await statusOf(solo.id)) === "approved" && (await hostingPage(solo)) === "0 button(s), 0 line(s)", await hostingPage(solo));
      check("an account a person once confirmed cannot be picked: refused in the server's words, and nothing is marked", (await refusedWith(profiles.chooseHeading(solo.id, soloX.id), profiles.HEADING_MUST_COUNT)) && (await marked(solo.id)) === "" && (await profiles.publicProfile(solo.handle))?.socials[0]?.label === "YouTube");
      // Mia has two that count (YouTube, proven first, and TikTok), and gets an Instagram account that a person once confirmed as well.
      await staffConfirms(mia.id, `miax${RUN}`);
      check("with two accounts that count, the page says which one is the heading and has one button, beside the other; the account a person once confirmed has none", (await hostingPage(mia)) === "1 button(s), 1 line(s)", await hostingPage(mia));
      check("that account cannot be picked either, and an account that is not hers is not found", (await refusedWith(profiles.chooseHeading(mia.id, (await mine("instagram")).id), profiles.HEADING_MUST_COUNT)) && (await refusedWith(profiles.chooseHeading(solo.id, (await mine("tiktok")).id), NOT_HERS)) && (await marked(mia.id)) === "" && (await headingOf()) === `YouTube @mia-yt-${RUN}`, await headingOf());
      await profiles.chooseHeading(mia.id, (await mine("tiktok")).id);
      const pickedPage = await page(mia.handle);
      const pickedFound = (await searchHosts(mia.handle, null, new Date())).find((h) => h.handle === mia.handle);
      check(
        "she picks her TikTok account: it stands first under her name on her page, and is the heading in the page's title and in the search; the account proven first is listed after it",
        (await headingOf()) === `TikTok @other.${RUN}` && new RegExp(`data-socials[^>]*><li[^>]*><a [^>]*>TikTok @other\\.${RUN}</a>`).test(pickedPage.text) && new RegExp(`<title>[^<]*TikTok @other\\.${RUN}`).test(pickedPage.text) && pickedPage.text.includes(`href="https://example.test/youtube/mia-yt-${RUN}"`) && pickedFound?.socials[0]?.name === `other.${RUN}` && pickedFound.socials.length === 3 && pickedFound.socials[2].network === "instagram",
        `${await headingOf()} / ${pickedFound?.socials.map((one) => `${one.network}:${one.name}`).join()} / ${pickedPage.text.match(/<title>([^<]*)/)?.[1]}`,
      );
      check("her Hosting page then has the button beside the other account, still one", (await hostingPage(mia)) === "1 button(s), 1 line(s)" && (await marked(mia.id)) === "tiktok", `${await hostingPage(mia)} ${await marked(mia.id)}`);
      await profiles.chooseHeading(mia.id, (await mine("youtube")).id);
      const backToFirst = `${await headingOf()} ${await marked(mia.id)}`;
      await profiles.chooseHeading(mia.id, (await mine("tiktok")).id);
      check("she can switch back and again, as often as she likes; one account is marked at a time", backToFirst === `YouTube @mia-yt-${RUN} youtube` && (await headingOf()) === `TikTok @other.${RUN}` && (await marked(mia.id)) === "tiktok", `${backToFirst} / ${await headingOf()} ${await marked(mia.id)}`);
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-other-${RUN}`, username: `other.new.${RUN}` });
      check("signing in again with the picked account (under a new name) keeps it the heading", (await headingOf()) === `TikTok @other.new.${RUN}` && (await marked(mia.id)) === "tiktok", await headingOf());
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-third-${RUN}`, username: `third.${RUN}` });
      check("a different account on that network replaces the picked one: the choice is cleared, and the heading falls back to the account proven first", (await headingOf()) === `YouTube @mia-yt-${RUN}` && (await marked(mia.id)) === "", `${await headingOf()} ${await marked(mia.id)}`);
      await profiles.chooseHeading(mia.id, (await mine("tiktok")).id);
      const beforeRemoval = await headingOf();
      await profiles.removeSocialName(mia.id, (await mine("tiktok")).id);
      check("she removes the picked account: the heading falls back, and with one account that counts the button is gone", beforeRemoval === `TikTok @third.${RUN}` && (await headingOf()) === `YouTube @mia-yt-${RUN}` && (await marked(mia.id)) === "" && (await hostingPage(mia)) === "0 button(s), 0 line(s)", `${beforeRemoval} / ${await headingOf()} / ${await hostingPage(mia)}`);
      // She connects another channel in place of the picked one: a different account does not inherit the choice.
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-fourth-${RUN}`, username: `fourth.${RUN}` });
      await profiles.chooseHeading(mia.id, (await mine("youtube")).id);
      const pickedFirst = await marked(mia.id);
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "youtube", accountId: `UC${`miatwo${RUN}`.padEnd(22, "0")}`, username: `mia-yt-two-${RUN}`, now: new Date(Date.now() + 2 * 3_600_000) });
      check("she connects another channel in place of the picked account: the choice is cleared, and the heading is the account that was proven first", pickedFirst === "youtube" && (await marked(mia.id)) === "" && (await headingOf()) === `TikTok @fourth.${RUN}` && (await mine("youtube")).nameKey === `mia-yt-two-${RUN}`, `${pickedFirst} | ${await headingOf()}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. Doors that must stay shut");
    await freshLimits();
    {
      const visitor = await newPerson("visitor");
      const statuses = await Promise.all(["/calls/new", "/admin", "/admin/people", "/admin/reports", "/admin/outbox"].map(async (path) => (await send(path, { jar: visitor.jar })).status));
      check("a normal user cannot open the admin pages or the sent emails, and the old test-call page is gone", statuses.every((s) => s === 404), statuses.join(" "));
      const stranger = await send("/account", { jar: new Map() });
      check("someone who is not logged in is sent to the login page, with the way back", (stranger.location ?? "").includes("/login?next=%2Faccount"), stranger.location ?? "");
      const front = await send("/", { jar: new Map() });
      check("at the front address they see the visitor's page, not anyone's calls", front.status === 200 && front.text.includes("Go from following to talking.") && front.text.includes("Create an account") && !front.text.includes("My calls"), String(front.status));
      const token = await send(`/api/calls/${randomUUID()}/token`, { method: "POST", jar: new Map() });
      check("and cannot ask for a call entry pass", token.status === 401, String(token.status));

      // "My calendar" on the Account page (plans/145-calls-in-your-own-calendar, part 3). Whether connecting is open
      // for the visitor is read from this script's own settings, which are the website's own when both read the same
      // settings file: closed, unless the founder switched it on.
      const { calendarConnectOpenFor } = await import("../src/lib/calendar/google");
      const open = calendarConnectOpenFor(visitor.email);
      const own = await send("/account", { jar: visitor.jar });
      const part = own.text.match(/<section id="calendar"[\s\S]*?<\/section>/)?.[0] ?? null;
      check(open ? "connecting a calendar is open: the Account page has the part \"My calendar\" with its button" : "connecting a calendar is not open for them: the Account page has no part \"My calendar\"", own.status === 200 && (open ? part !== null && part.includes("Connect Google Calendar") && !part.includes("Unlink") : part === null && !own.text.includes("Google Calendar")));
      if (!open) {
        const pressed = await send("/api/calendar/google/start", { method: "POST", jar: visitor.jar });
        check("and the address that starts connecting only sends them back to the Account page, with no note", pressed.status === 303 && pressed.location === "/account" && !pressed.setCookies.some((cookie) => cookie.startsWith("connect_calendar_google=")), `${pressed.status} ${pressed.location}`);
      }
      const unsigned = await send("/api/calendar/google/start", { method: "POST", jar: new Map() });
      const returned = await send("/api/calendar/google/return?code=a-code&state=a-value", { jar: new Map() });
      check("someone who is not logged in is sent to log in, from the start address and from the return address", (unsigned.location ?? "").startsWith("/login?next=") && (returned.location ?? "").includes("/login?next=%2Faccount"), `${unsigned.location} ${returned.location}`);

      const rename = await api("/update-user", { name: "x".repeat(500) }, visitor.jar);
      check("parts of the login tool we do not use are switched off", rename.status === 404 && (await userByEmail(visitor.email))?.name === visitor.name, String(rename.status));

      const words = `Words-from-a-stranger-${RUN}`;
      // On `/start`: the page someone with no host profile is shown in place of the Hosting page (plans/181).
      const forged = await send(`/start?notice=${words}&ns=aaaaaaaaaaaaaaaaaaaaaa`, { jar: visitor.jar });
      const genuine = await send(withNotice("/start", words), { jar: visitor.jar });
      // The words must not appear in the message box (the page address itself is always somewhere in the page's code).
      const inMessageBox = (html: string) => new RegExp(`<p role="status"[^>]*>[^<]*${words}`).test(html);
      check("a message put in a link by someone else is not shown on our pages", forged.status === 200 && !inMessageBox(forged.text), String(forged.status));
      check("our own messages are shown", inMessageBox(genuine.text));
      const moved = await send(withNotice("/admin", words).replace("/admin", "/start"), { jar: visitor.jar });
      check("but not when moved from the page they were made for to another page", moved.status === 200 && !inMessageBox(moved.text));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Closing an account");
    await freshLimits();
    {
      const [admin] = await db.select().from(schema.admins);
      if (!admin) throw new Error("No admin account. Run `npm run seed` first.");
      check("an admin account cannot be closed", await refused(closing.closeAccount({ userId: admin.userId, by: admin.userId })));

      // Two calls of this host that have not started: a free one, and a paid one not paid for yet.
      const startsAt = new Date(Date.now() + 3_600_000);
      const upcoming = { hostId: host.id, customerId: copycat.id, startsAt, endsAt: new Date(startsAt.getTime() + 600_000) };
      const [freeCall] = await db.insert(schema.calls).values({ ...upcoming, roomName: `acctcheck-${randomUUID()}`, pricePer15Cents: 0 }).returning();
      const paidCall = await db.transaction(async (tx) => {
        const [call] = await tx.insert(schema.calls).values({ ...upcoming, roomName: `acctcheck-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
        await createPaymentForCall(tx, call);
        return call;
      });

      const password = host.password;
      check("before: logged in, profile public", (await loggedIn(host.jar)) && (await page(handle)).status === 200);
      const closed = await closing.closeAccount({ userId: host.id, by: admin.userId });
      check("the founder is told every call was ended", closed.callsNotEnded === 0, String(closed.callsNotEnded));
      check("logged out everywhere", await loggedOut(host.jar));
      check("the app sends them to the login page", ((await send("/account", { jar: host.jar })).location ?? "").includes("/login"));
      const attempt = await api("/sign-in/email", { email: host.email, password }, new Map());
      check("cannot log in again", attempt.status === 401 && attempt.json?.token === undefined, String(attempt.status));
      check("their page is gone", (await page(handle)).status === 404);
      const after = await db.select().from(schema.calls).where(eq(schema.calls.hostId, host.id));
      check("their calls that had not started are cancelled", after.length === 2 && after.every((c) => c.cancelledAt !== null && c.cancelledBy === "admin" && c.cancelledLate === false));
      const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, paidCall.id));
      check("and nobody is charged for them", payment.status === "closed_uncharged" && freeCall.pricePer15Cents === 0, payment.status);
      check("closing twice is refused", await refused(closing.closeAccount({ userId: host.id, by: admin.userId })));

      check("a closed account's profile cannot be approved", (await refusedWith(approve(host.id), "account is closed")) && (await page(handle)).status === 404);
      await closing.reopenAccount(host.id);
      check("after opening it again they can log in", (await api("/sign-in/email", { email: host.email, password }, new Map())).status === 200);
      check("but the profile stays suspended until approved again", (await page(handle)).status === 404);
    }
  } finally {
    // Remove everything this run made. Calls first: they point to two people each.
    const mine = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `check-${RUN}-%`));
    const ids = mine.map((person) => person.id);
    if (ids.length > 0) {
      const calls = await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)));
      for (const call of calls) {
        await db.delete(schema.payments).where(eq(schema.payments.callId, call.id));
        await db.delete(schema.calls).where(eq(schema.calls.id, call.id));
      }
    }
    // First, for everyone: an account one test person confirmed for another, and a profile one decided
    // on for another, point at that person.
    if (ids.length > 0) {
      await db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids));
      // A sign-in at Google opens the channel's source for posts (section 6f).
      await db.delete(schema.postSources).where(inArray(schema.postSources.userId, ids));
      await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
      // The Host Agreement's line that applying to host writes (plans/46).
      await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
      await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      // What staff's steps wrote down in section 6f (an account taken off, a pause lifted): made by a test person, about a test person.
      await db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids)));
    }
    for (const id of ids) {
      await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, id));
      await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, id));
      await removeTestsOf([id]);
      await db.delete(schema.user).where(eq(schema.user.id, id));
    }
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `check-${RUN}-%`));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
