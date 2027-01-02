/**
 * Testing tool: Hosting from the phone app (plans/45-phone-apps/14-becoming-a-host.md, first
 * piece): the Hosting screen's answer, applying to host, changing a profile, the box for a host
 * who still owes an answer, hiding, and the two rules a host sets. It asks the app running on
 * this computer the way the phone app does.
 *
 * It checks each rule with its sentence, that what only the website's form itself checked is
 * checked for the app too, that a paused account can read and cannot change, and that nothing
 * about a project, a contribution, a diary or a tip, and no reason typed by a person at Connect,
 * is in any answer.
 *
 * It empties the table of attempt limits as it goes, so it only runs against a database made for
 * checking (its name must end in "_check"). It removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-hosting-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, isNull, like, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppAddressStand, AppHosting, AppHostingDone, AppHostPage, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

/** Thrown to end the run early, on purpose: what was made is still removed, and the checks so far still count. */
class Enough extends Error {}

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; headers: http.IncomingHttpHeaders };

/**
 * One request sent exactly as given, with nothing added. (The usual `fetch` of this tool adds a
 * browser-like mark of its own to every request, which a phone app does not send, and which the
 * door rightly refuses.)
 */
function plain(path: string, options: { body?: unknown; /** A body sent as it is (a file form), with its own kind. */ raw?: { bytes: Buffer; kind: string }; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.raw ? options.raw.bytes : options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = options.raw ? options.raw.kind : "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: payload !== undefined ? "POST" : "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        for (const cookie of response.headers["set-cookie"] ?? []) {
          const [pair, ...attributes] = cookie.split(";");
          const at = pair.indexOf("=");
          const name = pair.slice(0, at).trim();
          const value = pair.slice(at + 1);
          if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
          else options.jar?.set(name, value);
        }
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json, text, headers: response.headers });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** Everything the Hosting addresses answered in this run, a refusal too, to be read at the end for words the apps must not have. */
const answered: Array<{ path: string; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; raw?: { bytes: Buffer; kind: string }; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { ...options, headers });
  if (path.startsWith("/api/app/hosting")) answered.push({ path, text: reply.text });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;


async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { COUNTRY_WORDS } = await import("../src/lib/profiles/hosting-words");
  const { HOSTING_WORDS, ACCOUNT_WORDS } = await import("../src/lib/profiles/hosting-words");
  // Her profile, the cancelling rule and "Who can ask me for a call" say their sentences from areas of their own (plans/171, piece 3d); this check asks in English.
  const { HOST_PROFILE_WORDS } = await import("../src/lib/home/host-profile-words");
  const { HOST_PROFILE_REFUSALS } = await import("../src/lib/profiles/host-profile-refusals");
  const { HOST_PROFILE_TERMS } = await import("../src/lib/profiles/host-profile-terms");
  const { hostProfileLines } = await import("../src/lib/profiles/host-profile-lines");
  const PROFILE_SAID = hostProfileLines(HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "en");
  const { tiktokSignInOn } = await import("../src/lib/profiles/tiktok");
  const { youtubeSignInOn } = await import("../src/lib/profiles/youtube");
  const { instagramSignInOn } = await import("../src/lib/profiles/instagram");
  const { LAST_CONFIRMED_ACCOUNT } = await import("../src/lib/profiles/profiles");
  const { handleKey, handleProblem, suggestedHandle } = await import("../src/lib/profiles/handles");
  const { currentVersion, versionHref } = await import("../src/legal/versions");
  const { STALE_AGREEMENTS } = await import("../src/legal/accept");

  // Is the app that is running at BASE really working on this same database? A wrong port would otherwise let this
  // script make accounts in one database and clean up in another. A row only this run knows is written here, and
  // the app is asked to sign in as it: it can only say "wrong password" (and not "no such account" in other words)
  // by reading this database. Nobody is signed up before this has passed.
  {
    const probe = `apphosting-${RUN}-probe@example.test`;
    await db.insert(schema.user).values({ id: `ah-${RUN}-probe`, name: "Probe", email: probe, emailVerified: true });
    const { rateLimit } = schema;
    const before = (await db.select({ key: rateLimit.key }).from(rateLimit)).length;
    await asApp("/api/auth/sign-in/email", { body: { email: probe, password: randomBytes(12).toString("base64url") } });
    const counted = (await db.select({ key: rateLimit.key }).from(rateLimit)).length > before;
    await db.delete(schema.user).where(eq(schema.user.id, `ah-${RUN}-probe`));
    await db.delete(rateLimit);
    if (!counted) throw new Error(`The app at ${BASE} does not write to the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  const NO_PROFILE_WORDS = ACCOUNT_WORDS.needsProfile;
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    await db.delete(schema.rateLimit);
    const person = { name: `Hoster ${name} ${RUN}`, email: `apphosting-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await asBrowser(link, { jar: new Map() });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { ...person, id: row.id };
  }
  type Person = Awaited<ReturnType<typeof newPerson>>;
  const read = async (who: Person) => (await asApp("/api/app/hosting", { jar: who.jar })).json as AppHosting;
  const step = (who: Person | null, name: string, body: Record<string, unknown>) => asApp(`/api/app/hosting/${name}`, { jar: who?.jar, body });
  const said = (reply: Reply) => (reply.status === 200 ? (reply.json as AppHostingDone).said : `refused: ${(reply.json as Refusal | null)?.error?.message ?? reply.status}`);
  const profileOf = async (who: Person) => (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, who.id)))[0];
  const settingsOf = async (who: Person) => (await db.select().from(schema.hostSettings).where(eq(schema.hostSettings.userId, who.id)))[0];

  try {
    const hana = await newPerson("hana");
    const other = await newPerson("other");
    const handle = `Ah${RUN}hana`;
    const today = currentVersion("host-agreement", new Date()).version;

    // ----------------------------------------------------------------------
    console.log("\n1. The Hosting screen, for someone who is not a host yet");
    const empty = await read(hana);
    check("someone who is not signed in is refused", (await asApp("/api/app/hosting")).status !== 200);
    check("no profile, and \"Getting started\" with five steps, none done, the ID check after the page going live (plans/82)", empty.profile === null && empty.start?.steps.map((one) => one.key).join(",") === "profile,account,approval,identity,calendar" && empty.start.steps.every((one) => !one.done));
    check("the profile, the ID check, the account and the calendar are done in the app; approval is Connect's own", empty.start?.steps.map((one) => one.where).join(",") === "profile,accounts,,identity,calendar" && empty.start.onWebsite === HOSTING_WORDS.onWebsite);
    // The two steps (plans/176-two-steps-to-start.md), beside the steps of before, which a copy of the app from before then draws.
    const two = empty.start?.two;
    check("beside them the two steps of today: her page, and what she needs to accept; only her profile to go to, no link and no button yet", two?.intro === "" && two.steps.map((one) => one.key).join(",") === "page,accept" && two.steps.every((one) => !one.done) && two.steps[0].line === "1. Set up your page: your profile, your price, your hours, and one Instagram, TikTok or YouTube account." && two.steps[1].line === "2. Confirm who you are and set up how you get paid with Stripe." && two.steps[0].missing.join(",") === "profile" && two.link === null && two.accept === null, JSON.stringify(two));
    // The three large steps (plans/180-three-large-steps.md): her account is made, her page is the step she is on.
    const three = empty.start?.three;
    check("and the three large steps: her account done, \"Set up my profile\" the one she is on, the third to come", three?.map((one) => `${one.key} ${one.state} ${one.name}`).join(" | ") === "account done Create my account | page now Set up my profile | accept later Verify who I am and set up payouts" && three[0].says === "Done: Create my account" && three[1].says === "To do: Set up my profile", JSON.stringify(three));
    check("the Host Agreement to accept: its name, today's version and the link to exactly that version", empty.agreements.length === 1 && empty.agreements[0].name === "host-agreement" && empty.agreements[0].version === today && empty.agreements[0].href === versionHref("host-agreement", today) && empty.box === null);
    check("the form's limits and sentences are the server's: the name starts as the person's own, the price at $80 per hour (plans/194, part 2)", empty.form.name.start === hana.name && empty.form.price.start === "80.00" && empty.form.price.label === "Price per hour, in US dollars" && empty.form.price.box?.perMinute === "{amount} per minute" && empty.form.price.box.takenAs === "Taken as {amount} per hour." && empty.form.price.box.atLeast === "Your price must be at least {amount} per hour." && empty.form.price.box.upTo === "Your price can be up to {amount} per hour." && empty.form.price.limits?.usd?.min === 4 && empty.form.price.limits.usd.max === 4000 && empty.form.price.label === PROFILE_SAID.priceLabel && empty.form.handle.min === 3 && empty.form.handle.max === 30 && empty.form.countries.length > 20 && empty.form.languages.length > 40 && empty.form.languagesMost === 5, JSON.stringify({ start: empty.form.price.start, label: empty.form.price.label, box: empty.form.price.box, usd: empty.form.price.limits?.usd }));
    // Her page's address comes filled in (plans/181-steps-on-their-own-pages.md): made from her name, valid, and nobody's.
    const offered = empty.form.handle.start ?? "";
    check("her page's address starts filled in: made from her name, allowed as an address, and one that nobody has", handleProblem(offered) === null && [1, 2, 3, 4, 5, 6, 7, 8, 9].some((count) => suggestedHandle(hana.name, count) === offered) && (await db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.handleKey, handleKey(offered)))).length === 0, offered);
    // No box is ticked (plans/181, part 2): the line above the app's own button, whose words the app puts in.
    check("the form carries the line above the button, with a place for the button's own words and the Host Agreement's name marked; the tick's sentence is still sent for an app from before", empty.form.pressWhole === 'By pressing "{button}" you agree to the <first>Host Agreement</first>.' && empty.form.tickWhole === "I have read and accept the <first>Host Agreement</first>.", String(empty.form.pressWhole));
    check("the two rules as they stand for someone new: free cancelling any time, anyone may ask", empty.rules.cancel.chosen === 0 && empty.rules.cancel.choices.length === 4 && empty.rules.verified.on === false);
    check("reading wrote nothing: no settings row was made", (await settingsOf(hana)) === undefined);
    // Her own country is shown first on the form (the founder, 4 December 2026): from her time zone, as her phone reported it.
    check("the form starts on the United States for a time zone there, with the sentence that asks her to check it", empty.form.countryStart === "US" && empty.form.countryStartNote === HOST_PROFILE_WORDS.countryGuessed, String(empty.form.countryStart));
    await db.update(schema.user).set({ timeZone: "America/Toronto" }).where(eq(schema.user.id, hana.id));
    check("on Canada for a time zone in Canada", (await read(hana)).form.countryStart === "CA");
    await db.update(schema.user).set({ timeZone: "Asia/Kolkata" }).where(eq(schema.user.id, hana.id));
    check("and on no country for a time zone where hosts cannot be paid", (await read(hana)).form.countryStart === null);
    await db.update(schema.user).set({ timeZone: "America/New_York" }).where(eq(schema.user.id, hana.id));
    check("the answer has these parts and no other", Object.keys(empty).sort().join(",") === "accounts,agreements,box,callsPause,coming,form,hold,paused,photo,profile,rules,seller,start" && empty.accounts === null && empty.photo === null && empty.hold === null);

    // ----------------------------------------------------------------------
    console.log("\n2. Applying");
    check(
      "\"business or private\" comes with its two choices and its small \"i\": one short line",
      empty.seller.choices.map((one) => one.label).join(" | ") === "As an individual (most common) | As a business" && empty.seller.about?.label === "About this question" && empty.seller.about.lines.join(" | ") === "EU rules require a business to give customers its real name and a contact address.",
      JSON.stringify(empty.seller.about),
    );
    check("the price field comes with the mark of each money, to stand before the number", empty.form.price.money?.signs?.usd === "$" && empty.form.price.money.signs.aud === "A$" && empty.form.price.money.signs.eur === "€" && empty.form.price.money.signs.gbp === "£" && empty.form.price.money.signs.sek === "SEK" && Object.keys(empty.form.price.money.signs).length === 15, JSON.stringify(empty.form.price.money?.signs));
    const form = { displayName: `Hana Hosting ${RUN}`, handle, about: "I talk about gardens.", price: "80", country: "US", languages: ["en"], sellerKind: "private", agreed: true, agreements: empty.agreements.map(({ name, version }) => ({ name, version })) };
    check("without the tick: refused, also when a version was sent along", said(await step(hana, "apply", { ...form, agreed: false })) === "refused: Please tick the box to accept the Host Agreement.");
    const stale = said(await step(hana, "apply", { ...form, agreements: [{ name: "host-agreement", version: "2001-01-01" }] }));
    check("with a version that is not today's: refused, and told that the documents have changed", stale === `refused: ${STALE_AGREEMENTS}`, stale);
    check("a tick with no version at all: refused", said(await step(hana, "apply", { ...form, agreements: [] })).startsWith("refused: "));
    check("without \"business or private\": refused", said(await step(hana, "apply", { ...form, sellerKind: undefined })) === "refused: Please say whether you offer calls as a business or as a private person.");
    check("a handle with a leading @ or a space, as the website's form would not send it: refused as typed", said(await step(hana, "apply", { ...form, handle: `@${handle}` })) === `refused: ${HOST_PROFILE_REFUSALS.handleAsTyped}` && said(await step(hana, "apply", { ...form, handle: ` ${handle}` })) === `refused: ${HOST_PROFILE_REFUSALS.handleAsTyped}`);
    check("a price under $4 per hour, and one with a fraction of a cent: refused", said(await step(hana, "apply", { ...form, price: "3.97" })) === "refused: Your price must be at least $4.00 per hour." && said(await step(hana, "apply", { ...form, price: "20.005" })) === "refused: The price must be a whole number of cents.");
    check("no language, a country that is not on the list, a name that is too long as typed: each refused", said(await step(hana, "apply", { ...form, languages: [] })) === "refused: Choose at least one language you can hold a call in." && said(await step(hana, "apply", { ...form, country: "ZZ" })).startsWith("refused: Choose the country") && said(await step(hana, "apply", { ...form, displayName: `${"a".repeat(50)}   ` })).startsWith("refused: Your display name must be"));
    check("nothing was written by any of these", (await profileOf(hana)) === undefined);
    // "Free" or "Taken" inside the field, while she types (the founder, 27 December 2026).
    const standOf = async (who: Person | null, sent: Record<string, unknown>) => {
      const reply = await step(who, "address", sent);
      const got = reply.json as AppAddressStand | null;
      return reply.status === 200 && got ? `${got.stand}|${got.said}` : `refused ${reply.status}`;
    };
    check("the address she is typing: \"Free\" for one nobody has, also typed with capitals", (await standOf(hana, { handle })) === "free|Free" && (await standOf(hana, { handle: handle.toUpperCase() })) === "free|Free");
    check("\"Taken\" for one nobody may take; no word for what is no address yet, or for nothing sent", (await standOf(hana, { handle: "admin" })) === "taken|Taken" && (await standOf(hana, { handle: "ab" })) === "|" && (await standOf(hana, { handle: "has space" })) === "|" && (await standOf(hana, {})) === "|");
    check("no word either for what the form would refuse as typed (a leading @, a space around it), or for a text far too long", (await standOf(hana, { handle: `@${handle}` })) === "|" && (await standOf(hana, { handle: ` ${handle} ` })) === "|" && (await standOf(hana, { handle: "a".repeat(5000) })) === "|" && (await standOf(hana, { handle: 7 })) === "|");
    check("nobody signed out is told (401), and asking wrote nothing", (await standOf(null, { handle })) === "refused 401" && (await profileOf(hana)) === undefined && (await profileOf(other)) === undefined);
    check("a paused account cannot apply", await (async () => {
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
      const reply = await step(hana, "apply", form);
      // (Nor is she told whether an address is free.)
      if (refusal(await step(hana, "address", { handle })) !== "paused") return false;
      const view = await read(hana);
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
      return refusal(reply) === "paused" && view.paused === HOSTING_WORDS.paused && (await profileOf(hana)) === undefined;
    })());
    // Her call lengths go with the form (plans/198-call-lengths-on-my-price.md): the screen is handed the rows, and
    // a wrong length makes nothing.
    const rows = empty.form.lengths;
    const lengthsOf = async (who: { id: string }) => (await db.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, who.id)))[0]?.lengths ?? "none";
    check("someone who applies is handed the rows of her call lengths: 15, 30 and 60 to begin with, the limits, and the words", rows?.label === "Call lengths I offer" && rows.offered.join(",") === "15,30,60" && rows.most === 3 && rows.min === 5 && rows.max === 360 && rows.minutesLabel === "Minutes" && rows.minutesWord === "minutes" && rows.add === "Add call length" && rows.remove === "Remove this length", JSON.stringify(rows));
    for (const [what, lengths] of [["a length that is too short", [3, 30]], ["no length at all", []], ["four lengths", [10, 20, 30, 40]], ["lengths that are no numbers", ["15"]], ["something that is no list", "15"]] as const) {
      const reply = said(await step(hana, "apply", { ...form, lengths }));
      check(`applying with ${what}: refused, and no profile is made`, reply.startsWith("refused: ") && (await profileOf(hana)) === undefined, reply);
    }
    const applied = await step(hana, "apply", { ...form, lengths: [45, 20] });
    check("her call lengths are saved with her profile, as the app sent them", (await lengthsOf(hana)) === "20,45", await lengthsOf(hana));
    const written = await profileOf(hana);
    const [accepted] = await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, hana.id), eq(schema.agreementAcceptances.document, "host-agreement")));
    // One display name (plans/204-one-display-name.md): the name she gave when applying is her account's name too,
    // and the name she signed up with is kept beside it.
    const [named] = await db.select({ name: schema.user.name, signupName: schema.user.signupName }).from(schema.user).where(eq(schema.user.id, hana.id));
    check("the display name she applied with is her one name: her account carries it too, and the name she signed up with is kept", written?.displayName === form.displayName && named?.name === form.displayName && named.signupName === hana.name, `${named?.name} | ${named?.signupName}`);
    check("applied: the short sentence, a profile that is not live yet, the handle in small letters", said(applied) === HOSTING_WORDS.appliedLive && written?.status === "pending" && written.handle === handle.toLowerCase() && written.pricePer15Cents === 2000 && written.country === "US" && written.sellerKind === "private");
    check("the Host Agreement is recorded as accepted, in the version the app was shown", accepted?.version === today && accepted.occasion === "host_application");
    const after = await read(hana);
    check("the screen now shows the profile, not live yet, with step 1 done", after.profile?.status === "pending" && after.profile.words === HOST_PROFILE_WORDS.pending && after.profile.reason === null && after.profile.page === null && after.profile.shareUrl === null && after.start?.steps[0].done === true && after.seller.chosen === "private" && after.box === null);
    const twoAfter = after.start?.two;
    // (Without a Stripe key the app offers no payout set-up, so the one button is the ID check's alone: CodeRabbit, pull request 688.)
    const withStripe = Boolean(process.env.STRIPE_SECRET_KEY);
    // (Where no network's sign-in is switched on, a missing account is not sent as something to do: plans/183, Astra's check.)
    const canConnect = (await import("../src/lib/profiles/tiktok")).tiktokSignInOn() || (await import("../src/lib/profiles/instagram")).instagramSignInOn() || (await import("../src/lib/profiles/youtube")).youtubeSignInOn();
    check("the two steps now lead to her hours and her accounts (where one can be connected), and step 2 has the one button with its small line", twoAfter?.steps[0].missing.join(",") === (canConnect ? "calendar,accounts" : "calendar") && twoAfter.steps[0].done === false && twoAfter.link === null && twoAfter.accept?.does === (withStripe ? "both" : "identity") && twoAfter.accept.button === (withStripe ? "Confirm my ID and set up payouts" : "Verify who I am") && twoAfter.accept.agree?.line === "By continuing you agree to the <notice>Identity Check Notice</notice>." && twoAfter.accept.agree.name === "identity-check-notice" && twoAfter.accept.agree.href === versionHref("identity-check-notice", currentVersion("identity-check-notice", new Date()).version), JSON.stringify(twoAfter));
    // The founder, 29 December 2026: she agreed to the notice with the Host Agreement, so the app draws no line under the button.
    check("she agreed to the Identity Check Notice with the Host Agreement: the app is told so, and draws no small line", twoAfter?.accept?.agreed === true, JSON.stringify(twoAfter?.accept));
    // plans/62-stand-in-hosts.md, decision 27: no person approves a page, and the list says what is missing. Since
    // plans/82-id-check-before-the-first-call.md that is the proven account alone: the ID check comes after it.
    const third = after.start?.steps.find((one) => one.key === "approval");
    check("the third step is \"Your page goes live\", and says that a proven account is what is missing, never that someone will look", after.start?.steps[2]?.key === "approval" && third?.words === "Your page goes live." && third.note === "It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2)." && !/approv|look at/i.test(`${HOST_PROFILE_WORDS.pending} ${HOSTING_WORDS.applied} ${third.note}`), third?.note ?? "");
    const idStep = after.start?.steps.find((one) => one.key === "identity");
    check("the fourth step is the ID check, and says what it is needed for", after.start?.steps[3]?.key === "identity" && idStep?.words === "Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call." && idStep.note === "You can do it now, so you can accept your first request right away.", `${idStep?.words} | ${idStep?.note}`);
    check("applying a second time, and another person asking for the same handle: refused", said(await step(hana, "apply", form)) === "refused: You already have a host profile." && said(await step(other, "apply", { ...form, displayName: `Other ${RUN}` })) === "refused: That handle is not available.");
    check("applying a second time with other call lengths changes none of hers, and a host is handed no rows on this form any more", said(await step(hana, "apply", { ...form, lengths: [15] })) === "refused: You already have a host profile." && (await lengthsOf(hana)) === "20,45" && after.form.lengths === undefined, await lengthsOf(hana));
    check("an application that is refused (her handle is taken, or its lengths are a null) writes no call lengths", said(await step(other, "apply", { ...form, displayName: `Other ${RUN}`, lengths: [45] })) === "refused: That handle is not available." && said(await step(other, "apply", { ...form, handle: `o_${RUN}`.slice(0, 30), displayName: `Other ${RUN}`, lengths: null })).startsWith("refused: ") && (await lengthsOf(other)) === "none" && (await profileOf(other)) === undefined, await lengthsOf(other));

    check("her address is now \"Taken\" for anyone else typing it, also with an underscore more or capitals; she herself, a host now, is told nothing", (await standOf(other, { handle })) === "taken|Taken" && (await standOf(other, { handle: handle.toUpperCase() })) === "taken|Taken" && (await standOf(other, { handle: `Ah_${RUN}_hana` })) === "taken|Taken" && (await standOf(hana, { handle: `free_${RUN}`.slice(0, 30) })) === "|");

    // ----------------------------------------------------------------------
    // plans/83-a-host-changes-her-country.md, part 1: a wrong country, changed by the host herself in the app.
    check("a host's form has no address to start with: hers is made and fixed", after.form.handle.start === "");
    console.log("\n2b. A wrong country, while nobody has asked her for a call");
    check("the screen offers the change, with every country but her own, and her form has no country to start on", Boolean(after.profile?.countryChange) && after.profile!.countryChange!.countries.some((one) => one.value === "CA") && !after.profile!.countryChange!.countries.some((one) => one.value === "US") && after.form.countryStart === null, JSON.stringify(after.profile?.countryChange).slice(0, 200));
    check("a country that is not on the list, her own country, and no country at all: each refused with its sentence", said(await step(hana, "country", { country: "BR" })) === `refused: ${COUNTRY_WORDS.notInList}` && said(await step(hana, "country", { country: "US" })) === `refused: ${COUNTRY_WORDS.same}` && said(await step(hana, "country", {})) === `refused: ${COUNTRY_WORDS.notInList}`);
    check("someone with no host profile is refused", said(await step(other, "country", { country: "CA" })) === `refused: ${NO_PROFILE_WORDS}`);
    const toCanada = said(await step(hana, "country", { country: "CA" }));
    check("changed to Canada: the sentence, her profile, and the screen", toCanada === "Your country is now Canada." && (await profileOf(hana)).country === "CA" && (await read(hana)).profile?.country === "Canada", toCanada);
    check("and back, so that the rest of this script finds her where it expects her", said(await step(hana, "country", { country: "US" })) === "Your country is now the United States." && (await profileOf(hana)).country === "US");
    {
      // Someone asked her for a call and she declined. She has no payout account yet, so there is no account to
      // leave and nothing for Stripe to check: she can still change her country at once. (With a payout account
      // it is a move: section 8b.)
      const start = new Date(Date.now() + 48 * 3_600_000);
      const [asked] = await db
        .insert(schema.bookings)
        .values({ hostId: hana.id, customerId: other.id, startsAt: start, endsAt: new Date(start.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `ah-${RUN}-country` })
        .returning({ id: schema.bookings.id });
      check("after her first request, with no payout account to leave, the screen still offers the change at once", (await read(hana)).profile?.countryChange?.open === COUNTRY_WORDS.open);
      check("and the step changes it at once", said(await step(hana, "country", { country: "CA" })) === "Your country is now Canada." && (await profileOf(hana)).country === "CA" && said(await step(hana, "country", { country: "US" })) === "Your country is now the United States." && (await profileOf(hana)).country === "US");
      await db.delete(schema.bookings).where(eq(schema.bookings.id, asked.id));
    }
    check("a paused account is not offered it and cannot do it", await (async () => {
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
      const view = await read(hana);
      const reply = await step(hana, "country", { country: "CA" });
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
      return view.profile?.countryChange === null && refusal(reply) === "paused" && (await profileOf(hana)).country === "US";
    })());

    // ----------------------------------------------------------------------
    console.log("\n3. Changing the profile");
    const change = { displayName: form.displayName, about: "Gardens, and tomatoes.", price: "102.00", languages: ["en", "fr"], sellerKind: "business" };
    check("without \"business or private\": refused (the app's form always asks it)", said(await step(hana, "profile", { ...change, sellerKind: undefined })) === "refused: Please say whether you offer calls as a business or as a private person.");
    check("a change is saved with the website's sentence; a handle or a country sent along changes neither", said(await step(hana, "profile", { ...change, handle: "somethingelse", country: "FR" })) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).pricePer15Cents === 2550 && (await profileOf(hana)).handle === handle.toLowerCase() && (await profileOf(hana)).country === "US" && (await profileOf(hana)).sellerKind === "business" && (await profileOf(hana)).languages.join(",") === "en,fr");
    check("a price above the top price: refused with the server's sentence", /^refused: Your price can be up to \$/.test(said(await step(hana, "profile", { ...change, price: "999999" }))));
    await db.update(schema.hostProfiles).set({ status: "approved" }).where(eq(schema.hostProfiles.userId, hana.id));
    const approved = await read(hana);
    check("approved: her page is named, and the button offers to hide it", approved.profile?.page === `/@${handle.toLowerCase()}` && approved.profile.words === HOST_PROFILE_WORDS.approvedPublic && approved.profile.hide === HOST_PROFILE_WORDS.hide);
    // "Share my link" (plans/70-open-times-calendar.md, part 3): the site's public address, which need not be the one this script was started with (choice N2).
    // It is read from `.env.local`, as the server reads it: a server started with another PUBLIC_APP_URL fails this line though its answer is right.
    const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
    check("approved: with her page's full address to share, the one the website's \"Share my link\" gives", approved.profile?.shareUrl === `${site}/@${handle.toLowerCase()}`, String(approved.profile?.shareUrl));
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hana.id));
    const whileHidden = (await read(hana)).profile;
    check("while her page is hidden there is no page named and no address to share", whileHidden?.page === null && whileHidden.shareUrl === null, `${whileHidden?.page} ${whileHidden?.shareUrl}`);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, hana.id));
    check("a change that keeps the name is saved and leaves an approved profile approved", said(await step(hana, "profile", { ...change, about: "Only the text changed." })) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).about === "Only the text changed." && (await profileOf(hana)).status === "approved");
    check("a change with a value of the wrong kind is refused, and wipes nothing", said(await step(hana, "profile", { ...change, about: 7 })) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && said(await step(hana, "profile", { ...change, languages: "en" })) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && (await profileOf(hana)).about === "Only the text changed." && (await profileOf(hana)).languages.join(",") === "en,fr");
    check("a price that is no plain amount is refused, never read as another number", said(await step(hana, "profile", { ...change, price: "0x20" })) === "refused: The price must be a whole number of cents." && said(await step(hana, "profile", { ...change, price: "20.000000001" })) === "refused: The price must be a whole number of cents." && (await profileOf(hana)).pricePer15Cents === 2550);
    // plans/62-stand-in-hosts.md, decision 26: an edit never changes where a page stands.
    // Her name is not changed by "Save profile" any more (plans/204-one-display-name.md): it is changed on her
    // Account screen. A copy of the app from before still sends one; it is not taken.
    const nameBefore = (await profileOf(hana)).displayName;
    const staleSave = await step(hana, "profile", { ...change, displayName: `Hana Renamed ${RUN}`, about: "Saved with an older name." });
    check("a display name sent with a change is not taken, and the rest of the change is saved: her name stays, her new text is kept, an approved profile stays approved, and its page stays named", said(staleSave) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).about === "Saved with an older name." && (await profileOf(hana)).status === "approved" && (await profileOf(hana)).displayName === nameBefore && (await read(hana)).profile?.page === `/@${handle.toLowerCase()}`, said(staleSave));
    // A name from before a rule (an "@" in it) must not stop a save on a form that has no name field (CodeRabbit's read).
    await db.update(schema.hostProfiles).set({ displayName: "@older_name" }).where(eq(schema.hostProfiles.userId, hana.id));
    const olderName = await step(hana, "profile", { ...change, displayName: undefined, about: "Saved under a name from before." });
    check("a host whose name is from before a rule still saves her text and price: the name is left as it is and is not looked at", said(olderName) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).about === "Saved under a name from before." && (await profileOf(hana)).displayName === "@older_name", said(olderName));
    await db.update(schema.hostProfiles).set({ displayName: nameBefore }).where(eq(schema.hostProfiles.userId, hana.id));
    check("a change that sends no name at all is saved too", said(await step(hana, "profile", { ...change, displayName: undefined })) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).displayName === nameBefore);
    check("the name's hint no longer says that a rename is sent for approval", (await read(hana)).form.name.hint === "");
    const TYPED = `typed-by-the-team-${RUN}`;
    await db.update(schema.hostProfiles).set({ status: "declined", decidedReason: TYPED }).where(eq(schema.hostProfiles.userId, hana.id));
    const declined = await asApp("/api/app/hosting", { jar: hana.jar });
    check("declined with a reason: the app is told where the reason can be read, never the reason itself", (declined.json as AppHosting).profile?.reason === HOST_PROFILE_WORDS.reasonElsewhere && (declined.json as AppHosting).profile?.words === HOST_PROFILE_WORDS.declined && !declined.text.includes(TYPED));
    const declinedSave = await step(hana, "profile", { ...change, displayName: `Hana Renamed Again ${RUN}`, about: "Saved after a decline." });
    const stillDeclined = await read(hana);
    check(
      "an edit after a decline is saved and changes nothing else: the page stays declined with its reason, and she is told to contact support, not that it will be looked at again",
      (await profileOf(hana)).status === "declined" && said(declinedSave) === HOST_PROFILE_WORDS.saved && (await profileOf(hana)).about === "Saved after a decline." && (await profileOf(hana)).decidedReason === TYPED && (await profileOf(hana)).displayName === nameBefore && stillDeclined.profile?.words === HOST_PROFILE_WORDS.declined && stillDeclined.profile.reason === HOST_PROFILE_WORDS.reasonElsewhere && /Contact support/.test(HOST_PROFILE_WORDS.declined) && stillDeclined.start?.steps.find((one) => one.key === "approval")?.note === "Your page was not approved. Contact support if you think this is a mistake.",
    );

    // ----------------------------------------------------------------------
    console.log("\n4. The box for a host who still owes an answer");
    await db.update(schema.hostProfiles).set({ sellerKind: null }).where(eq(schema.hostProfiles.userId, hana.id));
    const owing = await read(hana);
    check("a host who has not said \"business or private\" is asked in the box", owing.box?.title === "Two things we need from you" && owing.box.words === "" && owing.seller.chosen === null);
    check("the box without the tick: refused", said(await step(hana, "box", { sellerKind: "private", agreed: false, agreements: owing.agreements })) === "refused: Please tick the box to accept the Host Agreement.");
    check("answered: saved, and the box is gone", said(await step(hana, "box", { sellerKind: "private", agreed: true, agreements: owing.agreements.map(({ name, version }) => ({ name, version })) })) === HOSTING_WORDS.boxSaved && (await read(hana)).box === null && (await profileOf(hana)).sellerKind === "private");
    // plans/62-stand-in-hosts.md, part 2: the box alone is also for a paused account (a host paused after a report must still be able to accept the new Identity Check Notice).
    check("a paused host can still answer the box, and can change nothing else", await (async () => {
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
      const box = await step(hana, "box", { sellerKind: "private", agreed: true, agreements: owing.agreements.map(({ name, version }) => ({ name, version })) });
      const elsewhere = await step(hana, "hidden", { hidden: true });
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
      return said(box) === HOSTING_WORDS.boxSaved && refusal(elsewhere) === "paused" && (await profileOf(hana)).hidden === false;
    })());
    check("someone with no profile cannot answer the box", said(await step(other, "box", { sellerKind: "private", agreed: true, agreements: owing.agreements.map(({ name, version }) => ({ name, version })) })) === "refused: You do not have a host profile yet.");

    // ----------------------------------------------------------------------
    console.log("\n5. Hiding, and the two rules");
    check("hide without a plain yes or no: refused, nothing changed", said(await step(hana, "hidden", {})) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && said(await step(hana, "hidden", { hidden: "yes" })) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && (await profileOf(hana)).hidden === false);
    check("hidden, and shown again, each with the website's sentence", said(await step(hana, "hidden", { hidden: true })) === HOST_PROFILE_WORDS.nowHidden && (await profileOf(hana)).hidden === true && (await read(hana)).profile?.hide === HOST_PROFILE_WORDS.stopHiding && said(await step(hana, "hidden", { hidden: false })) === HOST_PROFILE_WORDS.nowShown && (await profileOf(hana)).hidden === false);
    // The three ways her page can stand (plans/188-unlisted-page.md): the line, the three choices, and the step behind "Save".
    const bar = (await read(hana)).profile?.visibility;
    check("her page's line and its three choices, with the one she stands at chosen", bar?.label === HOST_PROFILE_WORDS.visLabel && bar.chosen === "public" && bar.choices.map((one) => `${one.value}: ${one.label}`).join(", ") === "public: Public, unlisted: Unlisted, hidden: Hidden", JSON.stringify(bar));
    check('the line reads "My page: Public" with "Change", each choice has its one line, and the button reads "Save"', bar?.stands === "My page: Public" && bar.change === HOST_PROFILE_WORDS.visChange && bar.save === HOST_PROFILE_WORDS.visSave && bar.choices.map((one) => one.line).join(" | ") === [HOST_PROFILE_WORDS.visPublicLine, HOST_PROFILE_WORDS.visUnlistedLine, HOST_PROFILE_WORDS.visHiddenLine].join(" | "), JSON.stringify(bar));
    check("a choice that is none of the three: refused, nothing changed", said(await step(hana, "visibility", {})) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && said(await step(hana, "visibility", { to: "private" })) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && (await profileOf(hana)).hidden === false && (await profileOf(hana)).unlisted === false);
    // (Her page is declined at this point of the script, so the line about where it stands is not looked at here:
    // scripts/unlisted-page-check.ts looks at an approved one.)
    check("unlisted: said, written, and shown as chosen; the old button of an installed app still reads as for a page that is not hidden", await (async () => {
      const answer = said(await step(hana, "visibility", { to: "unlisted" }));
      const [row, page] = [await profileOf(hana), await read(hana)];
      return answer === HOST_PROFILE_WORDS.nowUnlisted && row.hidden === false && row.unlisted === true && page.profile?.visibility?.chosen === "unlisted" && page.profile.visibility.stands === "My page: Unlisted" && page.profile.hidden === false && page.profile.hide === HOST_PROFILE_WORDS.hide;
    })());
    check("hidden, then public, each with its sentence; the two fields are never both set", await (async () => {
      const hid = said(await step(hana, "visibility", { to: "hidden" }));
      const whileHidden = await profileOf(hana);
      const shown = said(await step(hana, "visibility", { to: "public" }));
      const after = await profileOf(hana);
      return hid === HOST_PROFILE_WORDS.nowHidden && whileHidden.hidden === true && whileHidden.unlisted === false && shown === HOST_PROFILE_WORDS.nowPublic && after.hidden === false && after.unlisted === false;
    })());
    check("someone with no profile cannot choose one either", said(await step(other, "visibility", { to: "unlisted" })) === "refused: You do not have a host profile yet.");
    check("someone with no profile cannot hide one, and is not told that they did", said(await step(other, "hidden", { hidden: true })) === "refused: You do not have a host profile yet.");
    check("a cancelling rule that is not on the list, or none: refused", said(await step(hana, "cancel-rule", { minutes: 45 })) === `refused: ${HOST_PROFILE_REFUSALS.cancelRuleChoose}` && said(await step(hana, "cancel-rule", {})) === `refused: ${HOST_PROFILE_REFUSALS.cancelRuleChoose}` && said(await step(hana, "cancel-rule", { minutes: "60" })) === `refused: ${HOST_PROFILE_REFUSALS.cancelRuleChoose}`);
    check("a listed one is saved, and shown as chosen", said(await step(hana, "cancel-rule", { minutes: 60 })) === HOST_PROFILE_WORDS.cancelRuleSaved && (await settingsOf(hana)).freeCancelMinutes === 60 && (await read(hana)).rules.cancel.chosen === 60);
    check("\"verified customers only\" without a plain yes or no: refused; with one: saved both ways", said(await step(hana, "verified-only", {})) === `refused: ${HOST_PROFILE_REFUSALS.somethingMissing}` && said(await step(hana, "verified-only", { on: true })) === HOST_PROFILE_WORDS.verifiedOn && (await read(hana)).rules.verified.on === true && said(await step(hana, "verified-only", { on: false })) === HOST_PROFILE_WORDS.verifiedOff && (await settingsOf(hana)).verifiedOnly === false);
    check("the two rules can be set before applying, as on the website", said(await step(other, "cancel-rule", { minutes: 720 })) === HOST_PROFILE_WORDS.cancelRuleSaved && said(await step(other, "verified-only", { on: true })) === HOST_PROFILE_WORDS.verifiedOn && (await read(other)).rules.cancel.chosen === 720 && (await read(other)).rules.verified.on === true);
    check("a step that does not exist, and a step by nobody: refused", refusal(await step(hana, "project", {})) === "not_found" && (await step(null, "hidden", { hidden: true })).status !== 200);

    // ----------------------------------------------------------------------
    console.log("\n6. Social media accounts: connected by signing in on the website, and in no other way (plans/106-sign-in-only.md)");
    {
      const account = (who: Person | null, path: string, body: Record<string, unknown> = {}) => asApp(`/api/app/hosting/accounts${path}`, { jar: who?.jar, body });
      const rowsOf = (who: Person) => db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, who.id)).orderBy(schema.socialAccounts.network);
      const profiles = await import("../src/lib/profiles/profiles");
      const lia = await newPerson("lia");
      check("someone with no profile has no accounts part", (await read(lia)).accounts === null);
      const none = (await read(hana)).accounts;
      // Which sign-ins are on is read from this script's own settings, which are the running app's.
      const anyOn = instagramSignInOn() || tiktokSignInOn() || youtubeSignInOn();
      check("a host with no account yet: an empty list, the introduction, and one account per network", none?.list.length === 0 && none.intro === (anyOn ? ACCOUNT_WORDS.introApp : ACCOUNT_WORDS.none) && none.elsewhere.length === 0 && none.hint === "");
      check("an app from before this change still gets its card for adding, with no network to choose and no letter to type, so that it can read the answer", none?.add?.networks.length === 0 && none.add.nameMost === 0 && none.add.network === ACCOUNT_WORDS.onWebsiteOnly && none.add.name === "" && none.add.hint === "" && none.add.button === ACCOUNT_WORDS.title);
      check("the app says in one line where an account is connected (on the website), or that it is not possible now, and no line more", none?.intro === (anyOn ? ACCOUNT_WORDS.introApp : "Connecting an account is not possible at the moment. Please try again later, or write to us.") && ACCOUNT_WORDS.introApp.endsWith('website, under "My account".') && JSON.stringify(none?.elsewhere) === "[]", JSON.stringify({ intro: none?.intro, elsewhere: none?.elsewhere }));
      check("nothing takes a typed name any more: the request an older app sends is not answered, and nothing is written", (await account(hana, "", { network: "instagram", name: `h${RUN}` })).status !== 200 && (await rowsOf(hana)).length === 0);
      // She connects her TikTok account by signing in there, on the website (what the return from the sign-in calls).
      const ttName = `h.${RUN}`;
      await profiles.confirmSocialByLogin({ userId: hana.id, network: "tiktok", accountId: `open-ahh-${RUN}`, username: ttName });
      const [added] = await rowsOf(hana);
      await db.update(schema.hostProfiles).set({ status: "approved" }).where(eq(schema.hostProfiles.userId, hana.id));
      const confirmed = (await read(hana)).accounts?.list.find((one) => one.id === added.id);
      check("the screen shows it as confirmed, with no code and nothing to press but \"Remove\", and the step \"prove one account\" is done", confirmed?.name === `TikTok: @${ttName}` && JSON.stringify(confirmed.lines) === JSON.stringify([[ACCOUNT_WORDS.confirmed]]) && confirmed.remove === ACCOUNT_WORDS.remove && confirmed.code === null && confirmed.ready === null && (await read(hana)).start?.steps.find((one) => one.key === "account")?.done === true);
      // (For another person the entry does not exist: the step says what the website says of an account that is not on their profile, and changes nothing.)
      check("another person cannot remove it", said(await account(lia, `/${added.id}/remove`)) === ACCOUNT_WORDS.removed && (await rowsOf(hana)).length === 1);
      check("an id that is none, a step that is none (the old \"I've done it\" too), and nobody: refused", refusal(await account(hana, "/not-an-id/remove")) === "not_found" && refusal(await account(hana, `/${added.id}/confirm`)) === "not_found" && refusal(await account(hana, `/${added.id}/ready`)) === "not_found" && refusal(await account(null, `/${added.id}/remove`)) === "not_signed_in" && (await rowsOf(hana)).length === 1);
      // The last confirmed account: an approved host keeps one, someone not approved may remove it.
      check("an approved host cannot remove her last confirmed account", said(await account(hana, `/${added.id}/remove`)) === `refused: ${LAST_CONFIRMED_ACCOUNT}` && (await rowsOf(hana)).some((one) => one.id === added.id));
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, hana.id));
      check("a host who is not approved can: removed, with the website's sentence, and no word about a photo she never had", JSON.stringify((await account(hana, `/${added.id}/remove`)).json) === JSON.stringify({ said: "TikTok unlinked." }) && (await rowsOf(hana)).length === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n6b. Becoming a host with no person approving (plans/62, part 3)");
    {
      const account = (who: Person, path: string, body: Record<string, unknown> = {}) => asApp(`/api/app/hosting/accounts${path}`, { jar: who.jar, body });
      const profiles = await import("../src/lib/profiles/profiles");
      const { saveAdultResult } = await import("../src/lib/safety/identity");
      const { liftPause } = await import("../src/lib/safety/reports");
      const noteOf = async (who: Person) => (await read(who)).start?.steps.find((one) => one.key === "approval")?.note ?? null;
      const mia = await newPerson("mia");
      const miaHandle = `ah${RUN}mia`;
      const sent = await read(mia);
      await step(mia, "apply", { displayName: `Mia ${RUN}`, handle: miaHandle, about: "", price: "80", country: "US", languages: ["en"], sellerKind: "private", agreed: true, agreements: sent.agreements.map(({ name, version }) => ({ name, version })) });
      // An Instagram account from the days of the code, which a person on staff confirmed by reading its bio. Such an account is
      // an extra (the founder, 30 November 2026): it is shown as confirmed, and does not count for the page going live.
      const xName = `m${RUN}`;
      const [claim] = await db.insert(schema.socialAccounts).values({ userId: mia.id, network: "instagram", nameTyped: xName, nameKey: xName, url: `https://www.instagram.com/${xName}`, code: "", codeExpiresAt: new Date(), confirmedAt: new Date(Date.now() - 86_400_000), confirmedBy: mia.id }).returning();
      const withExtra = await read(mia);
      check(
        "an account that a person once confirmed is shown as confirmed and said not to count: step 2 is still open, and the list still asks for an Instagram, TikTok or YouTube account",
        withExtra.accounts?.list.find((one) => one.id === claim.id)?.lines[0]?.[0] === ACCOUNT_WORDS.confirmedByHand && withExtra.start?.steps.find((one) => one.key === "account")?.done === false && withExtra.start.steps.find((one) => one.key === "account")?.words === "Prove one Instagram, TikTok or YouTube account." && (await noteOf(mia)) === "It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2).",
        String(await noteOf(mia)),
      );
      // Then her YouTube channel, confirmed by nobody (a line from the days of the code, which counts). Her account is paused:
      // a paused account cannot connect anything, so the line is written here as it would stand.
      const ytName = `mia${RUN}`;
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, mia.id));
      const [tube] = await db.insert(schema.socialAccounts).values({ userId: mia.id, network: "youtube", nameTyped: ytName, nameKey: ytName, url: `https://www.youtube.com/@${ytName}`, code: "", codeExpiresAt: new Date(), confirmedAt: new Date(Date.now() - 3_600_000) }).returning();
      check("an account confirmed automatically on a paused account: not live, and the list says that the pause is what it waits for", (await profileOf(mia)).status === "pending" && (await read(mia)).start?.steps.find((one) => one.key === "account")?.done === true && (await noteOf(mia)) === "Step 2 is done. Your page goes live when your account is no longer paused.", String(await noteOf(mia)));
      await liftPause({ adminId: mia.id, userId: mia.id });
      const live = await read(mia);
      check("the pause lifted: her page is live with nobody approving it and before her ID check, and the app names it", (await profileOf(mia)).status === "approved" && (await profileOf(mia)).decidedBy === null && live.profile?.page === `/@${miaHandle}` && live.profile.words === HOST_PROFILE_WORDS.approvedPublic && live.start?.steps.find((one) => one.key === "approval")?.done === true && live.start.steps.find((one) => one.key === "identity")?.done === false);
      // Her identity result arrives afterwards: it is needed before her first call, not for the page (plans/82).
      const [started] = await db.insert(schema.identityChecks).values({ userId: mia.id, stripeSessionId: `vs_apphosting_${RUN}`, status: "started" }).returning();
      await saveAdultResult(mia.id, started.id, { status: "verified", adult: true, verifiedName: mia.name, checkedAt: new Date() });
      check("with the result \"a real adult\" that step is done too", ((await read(mia)).start?.steps.find((one) => one.key === "identity")?.done ?? true) === true);
      const opened = await asApp(`/api/app/hosts/${miaHandle}`, {});
      // (The Instagram account was confirmed first, by a person: an extra never is the heading. The heading is the account her page stands on.)
      check("and anyone can open it in the app, under the account her page stands on as the heading, with the other account listed as well", opened.status === 200 && (opened.json as AppHostPage).heading.main === `YouTube @${ytName}` && (opened.json as AppHostPage).heading.below === `Mia ${RUN}` && (opened.json as AppHostPage).socials.length === 2, `${opened.status} ${JSON.stringify((opened.json as AppHostPage | null)?.heading)}`);

      // "Use as my heading" (plans/62-stand-in-hosts.md, "Heading choice"): with two or more accounts that count, she picks.
      const listed = async () => ((await read(mia)).accounts?.list ?? []).map((one) => `${one.name.split(":")[0]}:${one.heading === ACCOUNT_WORDS.isHeading ? "heading" : one.heading === null ? "" : "?"}${one.asHeading === ACCOUNT_WORDS.asHeading ? "button" : one.asHeading === null ? "" : "?"}`).join(" ");
      const headingInApp = async () => ((await asApp(`/api/app/hosts/${miaHandle}`, {})).json as AppHostPage | null)?.heading.main ?? "no page";
      check("with one account that counts and one a person once confirmed, the app is sent no button and no line about the heading", (await listed()) === "Instagram: YouTube:", await listed());
      check("the account a person once confirmed cannot be picked: refused in the server's words", said(await account(mia, `/${claim.id}/heading`)) === `refused: ${profiles.HEADING_MUST_COUNT}` && (await headingInApp()) === `YouTube @${ytName}`);
      // A second account that counts: her TikTok account, proven by signing in.
      const ttName = `mia.tt.${RUN}`;
      await profiles.confirmSocialByLogin({ userId: mia.id, network: "tiktok", accountId: `open-ah-${RUN}`, username: ttName });
      const tiktok = (await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, mia.id))).find((one) => one.network === "tiktok")!;
      check("with two that count: the account proven first carries the line, the other one the button, the account a person once confirmed neither", (await listed()) === "Instagram: TikTok:button YouTube:heading" && (await headingInApp()) === `YouTube @${ytName}`, await listed());
      check("someone else cannot pick her account, and nobody can without signing in", said(await account(hana, `/${tiktok.id}/heading`)) === "refused: That account is no longer on your profile." && refusal(await account({ ...mia, jar: new Map() }, `/${tiktok.id}/heading`)) === "not_signed_in" && (await headingInApp()) === `YouTube @${ytName}`);
      const picked = said(await account(mia, `/${tiktok.id}/heading`));
      check("she presses \"Use as my heading\" beside her TikTok account: said in the website's sentence, and her page in the app is under it", picked === ACCOUNT_WORDS.headingChanged && (await headingInApp()) === `TikTok @${ttName}` && (await listed()) === "Instagram: TikTok:heading YouTube:button", `${picked} / ${await headingInApp()} / ${await listed()}`);
      check("she can pick the other one back, and switch again", said(await account(mia, `/${tube.id}/heading`)) === ACCOUNT_WORDS.headingChanged && (await headingInApp()) === `YouTube @${ytName}` && said(await account(mia, `/${tiktok.id}/heading`)) === ACCOUNT_WORDS.headingChanged && (await headingInApp()) === `TikTok @${ttName}`, await headingInApp());
      // The question before unlinking (the founder, 30 December 2026): that people can no longer find her by the handle,
      // and her photo is named only where it came from that account. Unlinking then says so, and tells the app that her photo went.
      const linesOf = async (id: string) => ((await read(mia)).accounts?.list ?? []).find((one) => one.id === id)?.askLines ?? [];
      check("the question under \"Unlink TikTok?\" says what it takes away, and no photo she does not have", JSON.stringify(await linesOf(tiktok.id)) === JSON.stringify(["People can no longer find you by your TikTok handle."]), JSON.stringify(await linesOf(tiktok.id)));
      await db.insert(schema.hostPhotos).values({ userId: mia.id, network: "tiktok", sourceNameKey: ttName, sourceAccountId: `open-ah-${RUN}`, sha256: `unlink-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3 });
      check("with her photo from TikTok, the question names it, and only under that account", JSON.stringify(await linesOf(tiktok.id)) === JSON.stringify(["People can no longer find you by your TikTok handle.", "This also removes your profile photo, which came from TikTok."]) && JSON.stringify(await linesOf(tube.id)) === JSON.stringify(["People can no longer find you by your YouTube handle."]), `${JSON.stringify(await linesOf(tiktok.id))} / ${JSON.stringify(await linesOf(tube.id))}`);
      const unlinked = await account(mia, `/${tiktok.id}/remove`);
      check("unlinking it says \"TikTok unlinked.\", her photo is gone, and the app is told so (it opens her photo screen)", JSON.stringify(unlinked.json) === JSON.stringify({ said: "TikTok unlinked.", photoGone: true }) && (await db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, mia.id))).length === 0, JSON.stringify(unlinked.json));
      check("the heading falls back to the account that is left, and the button is gone", (await headingInApp()) === `YouTube @${ytName}` && (await listed()) === "Instagram: YouTube:", `${await headingInApp()} / ${await listed()}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. The photo");
    {
      // (No picture is really taken here: a picture that reaches the checking would be sent to an outside service.
      // What is played is everything before that, and what the answer says. The checking itself is photo-check's.)
      const { PHOTO_WORDS, photoNotice } = await import("../src/lib/profiles/photo-words");
      const photo = (who: Person | null, path: string, options: { body?: unknown; raw?: { bytes: Buffer; kind: string } } = { body: {} }) => asApp(`/api/app/hosting/photo${path}`, { jar: who?.jar, ...options });
      const form = (field: string, bytes = Buffer.from("not a picture")) => {
        const boundary = `----check${RUN}`;
        return { bytes: Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="picture"\r\nContent-Type: image/jpeg\r\n\r\n`), bytes, Buffer.from(`\r\n--${boundary}--\r\n`)]), kind: `multipart/form-data; boundary=${boundary}` };
      };
      const triesOf = (who: Person) => db.select().from(schema.hostPhotoTries).where(eq(schema.hostPhotoTries.userId, who.id));
      const shown = (await read(hana)).photo;
      check("a host with no photo: said so, with the way to upload one and the yes that is asked first", shown?.id === null && shown.locked === null && shown.from[0] === PHOTO_WORDS.none && shown.upload?.fromPictures === PHOTO_WORDS.fromPictures && shown.remove === null && shown.after === null && shown.consent.words === PHOTO_WORDS.consent && shown.consent.words.includes("Sightengine"));
      check("someone with no profile has no photo part here, and cannot upload through Hosting (the steps for a picture from an account serve everyone since plans/129: \"Remove\" says there is none)", (await read(other)).photo === null && said(await photo(other, "", { raw: form("picture") })) === `refused: ${PHOTO_WORDS.needsProfile}` && said(await photo(other, "/remove")) === PHOTO_WORDS.noneToRemove);
      check("what is no file form is refused, and no try is counted", said(await photo(hana, "", { body: { picture: "x" } })) === `refused: ${PHOTO_WORDS.choosePicture}` && (await triesOf(hana)).length === 0);
      check("a form that says it is larger than a picture may be is refused, and no try is counted", said(await photo(hana, "", { raw: form("picture", Buffer.alloc(10 * 1024 * 1024 + 70 * 1024)) })) === `refused: ${PHOTO_WORDS.tooLarge}` && (await triesOf(hana)).length === 0);
      const wrongField = said(await photo(hana, "", { raw: form("file") }));
      // (With no checking service set up, a try is refused before the form is read, and this case cannot be played.)
      if (wrongField === photoNotice({ outcome: "no_checker" }, "upload")) console.log("  SKIPPED: no checking service is set up here, so the form's own reading was not reached");
      else check("a form whose file is not in the field \"picture\": told so in the server's sentence, and nothing is taken", wrongField === photoNotice({ outcome: "unusable", detail: PHOTO_WORDS.chooseOne }, "upload"), wrongField);
      check("there is no photo afterwards", (await read(hana)).photo?.id === null && (await db.select().from(schema.hostPhotos).where(eq(schema.hostPhotos.userId, hana.id))).length === 0);
      check("removing with no photo says so; a step that is none is not found; nobody is refused", said(await photo(hana, "/remove")) === PHOTO_WORDS.noneToRemove && refusal(await photo(hana, "/nothing")) === "not_found" && refusal(await photo(null, "/remove")) === "not_signed_in");
      const triesBefore = (await triesOf(hana)).length;
      const noInstagram = said(await photo(hana, "/instagram"));
      check("\"Use my Instagram photo\" without a confirmed Instagram account: the website's sentence, no try counted, nothing taken", noInstagram === photoNotice({ outcome: "no_account" }, "instagram") && (await triesOf(hana)).length === triesBefore && (await read(hana)).photo?.id === null, noInstagram);
      // A photo Connect removed and locked: said as that, with no button at all.
      await db.insert(schema.hostPhotos).values({ userId: hana.id, network: "upload", sha256: `locked-${RUN}`, bytes: Buffer.from([255, 216, 255]), takenAt: new Date(), checkedBy: "a check", rulesVersion: "a check", width: 1, height: 1, byteLength: 3, lockedAt: new Date() });
      const locked = (await read(hana)).photo;
      check("a locked photo: the sentence, no picture, and no way to upload, take or remove one", locked?.locked === PHOTO_WORDS.locked && locked.id === null && locked.upload === null && locked.instagram === null && locked.remove === null);
      const lockedTry = said(await photo(hana, "", { raw: form("picture") }));
      check("and an upload is answered with \"removed by Connect\"", lockedTry === photoNotice({ outcome: "locked" }, "upload"), lockedTry);
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
      check("a paused account cannot upload or remove", refusal(await photo(hana, "", { raw: form("picture") })) === "paused" && refusal(await photo(hana, "/remove")) === "paused");
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. The payout account at Stripe (Stripe's test mode)");
    {
      const { PAYOUT_WORDS } = await import("../src/lib/payments/payout-words");
      const payouts = async (who: Person | null) => asApp("/api/app/hosting/payouts", { jar: who?.jar });
      const start = (who: Person | null) => asApp("/api/app/hosting/payouts/start", { jar: who?.jar, body: {} });
      const shape = (reply: Reply) => Object.keys((reply.json ?? {}) as object).sort().join(",");
      const view = async (who: Person) => (await payouts(who)).json as { words: string; lastKnown: string | null; paused: string | null; button: string | null };
      const stripeUrl = (reply: Reply) => {
        const url = reply.status === 200 ? (reply.json as { url?: unknown } | null)?.url : null;
        return typeof url === "string" && new URL(url).origin === "https://connect.stripe.com" ? url : "";
      };
      check("someone with no profile is told to send their profile first, with no button, and cannot start", (await view(other)).words === PAYOUT_WORDS.needsProfile && (await view(other)).button === null && said(await start(other)).startsWith("refused: Send your host profile first.") && (await settingsOf(other)).stripeAccountId === null);
      if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) console.log("  SKIPPED: the rest needs a Stripe test key, and none is set here");
      else {
        const before = await payouts(hana);
        check("a host with no payout account yet: the website's sentence and \"Set up payouts\"; no account was opened and no check was written down", (before.json as { words: string }).words === PAYOUT_WORDS.notStarted && (before.json as { button: string }).button === PAYOUT_WORDS.setUp && shape(before) === "button,earlier,lastKnown,paused,title,words" && (await settingsOf(hana)).stripeAccountId === null && (await settingsOf(hana)).payoutsCheckedAt === null);
        await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
        const whilePaused = await view(hana);
        check("a paused account can look, is told so and gets no button, and cannot start", whilePaused.words === PAYOUT_WORDS.notStarted && whilePaused.paused === PAYOUT_WORDS.paused && whilePaused.button === null && refusal(await start(hana)) === "paused" && (await settingsOf(hana)).stripeAccountId === null);
        await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
        check("nobody is refused", refusal(await payouts(null)) === "not_signed_in" && refusal(await start(null)) === "not_signed_in");
        const started = await start(hana);
        const url = stripeUrl(started);
        check("\"Set up payouts\": answered with Stripe's own page and nothing else", url !== "" && shape(started) === "url", `${started.status} ${url.slice(0, 40)}`);
        const linked = await settingsOf(hana);
        const { stripe } = await import("../src/lib/payments/stripe");
        const atStripe = linked.stripeAccountId ? await stripe().accounts.retrieve(linked.stripeAccountId) : null;
        check("a payout account was opened at Stripe for her, and Stripe has it under her email address", typeof linked.stripeAccountId === "string" && linked.stripeAccountId.startsWith("acct_") && atStripe?.email === hana.email, String(atStripe?.email));
        const after = await view(hana);
        check("asked again: Stripe says not ready yet, with \"Continue payout setup\"; what Stripe said was written down", after.words === PAYOUT_WORDS.notReady && after.button === PAYOUT_WORDS.goOn && after.lastKnown === null && (await settingsOf(hana)).payoutsCheckedAt !== null && (await settingsOf(hana)).payoutsReady === false);
        const again = stripeUrl(await start(hana));
        check("each press gives a fresh link for the same account", url !== "" && again !== "" && again !== url && (await settingsOf(hana)).stripeAccountId === linked.stripeAccountId);
        await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
        const pausedLater = await view(hana);
        check("paused with an account begun: where it stands is still shown, with the pause said and no button", pausedLater.words === PAYOUT_WORDS.notReady && pausedLater.paused === PAYOUT_WORDS.paused && pausedLater.button === null);
        await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));

        // --------------------------------------------------------------------
        // plans/83-a-host-changes-her-country.md, part 2: with a payout account and a first request, a change of country is a move.
        console.log("\n8b. A move to another country (Stripe's test mode)");
        const { MOVE_WORDS, moveAlready, moveUnderWay, earlierAccountWords } = await import("../src/lib/profiles/hosting-words");
        const countryAtStripe = async (accountId: string) => {
          const account = (await stripe().v2.core.accounts.retrieve(accountId, { include: ["identity"] } as never)) as unknown as { closed?: boolean; identity?: { country?: string | null } | null };
          return { country: account.identity?.country?.toUpperCase() ?? null, closed: account.closed === true };
        };
        const begin = new Date(Date.now() + 48 * 3_600_000);
        const [request] = await db
          .insert(schema.bookings)
          .values({ hostId: hana.id, customerId: other.id, startsAt: begin, endsAt: new Date(begin.getTime() + 15 * 60_000), lengthMinutes: 15, breakMinutes: 0, pricePer15Cents: 2000, totalCents: 2000, freeCancelMinutes: 0, stage: "declined", requestedAt: new Date(), endedAt: new Date(), requestKey: `apphosting-${RUN}-move` })
          .returning({ id: schema.bookings.id });
        const offered = (await read(hana)).profile;
        check("the screen offers a move with the move's own words, to every country but her own", offered?.countryChange?.open === MOVE_WORDS.open && offered.countryChange.button === MOVE_WORDS.button && offered.countryChange.sure === MOVE_WORDS.sure && offered.countryChange.countries.some((one) => one.value === "CA") && !offered.countryChange.countries.some((one) => one.value === "US") && !offered.move, offered?.countryChange?.open);
        // (plans/83, part 3, piece 3c: a move can also go into one of the six countries where the card is charged in the host's name, while the founder has them open.)
        const { sixCountriesOpen } = await import("../src/lib/safety/switches");
        check("the list of a move has the six countries of plans/78 on it exactly while the founder has them open", (offered?.countryChange?.countries.some((one) => one.value === "AU") ?? false) === (await sixCountriesOpen()) && (offered?.countryChange?.countries.length ?? 0) === ((await sixCountriesOpen()) ? 38 : 32), String(offered?.countryChange?.countries.length));
        // (plans/189: every country abroad but Hungary is paid in her own name and has its fee note; Hungary names the currency only.)
// (29 December 2026, the founder: no paragraph under the country. The currency sentence stands there for a price in US dollars abroad, and the line that says what she gets of her price comes with the numbers that fill it.)
        check("and it carries what a host reads when she picks a country: the currency in Hungary, and for every country the line that follows her price, with both cuts (Hungary's names the United States, whose cards are the cheap ones there)", (await sixCountriesOpen()) ? /^If a 1-hour call costs \{price\}, you get \{share\}: Creator Blvd's fee for hosting is 2% \(\{hostingFee\}\) and Stripe's payment processing fee is /.test(offered?.countryChange?.feeLines?.AU?.text ?? "") && (offered?.countryChange?.feeLines?.AU?.percentBps ?? 0) > 200 && /^\d+\.\d\d$/.test(offered?.countryChange?.priceNow ?? "") && !/European Economic Area|fee is different|For example/.test(JSON.stringify(offered?.countryChange ?? {})) && /^You'll be paid in your own currency, the Hungarian forint\./.test(offered?.countryChange?.notes?.HU ?? "") && (offered?.countryChange?.feeLines?.HU?.text ?? "").endsWith("A card from outside the United States costs another 1.5%.") : !offered?.countryChange?.notes?.AU, JSON.stringify(offered?.countryChange?.notes ?? {}).slice(0, 200));
        const moved = await step(hana, "country", { country: "CA" });
        const moveUrl = stripeUrl(moved);
        check("\"Start my move\": answered with the move's sentence and Stripe's own page; nothing about her has changed", said(moved) === MOVE_WORDS.started && moveUrl !== "" && (await profileOf(hana)).country === "US" && (await settingsOf(hana)).stripeAccountId === linked.stripeAccountId, `${said(moved)} ${moveUrl.slice(0, 40)}`);
        const [under] = await db.select().from(schema.hostMoves).where(eq(schema.hostMoves.userId, hana.id));
        const second = under?.accountId ? await countryAtStripe(under.accountId) : null;
        check("a second account was opened at Stripe, in Canada, and is written on her move", Boolean(under?.accountId?.startsWith("acct_")) && under.accountId !== linked.stripeAccountId && second?.country === "CA" && !second.closed, JSON.stringify(second));
        const during = (await read(hana)).profile;
        check("while it is under way the screen says so, and offers to continue at Stripe and to cancel", during?.countryChange === null && during.countryFixed === moveUnderWay("United States", "Canada") && during.move?.goOn === MOVE_WORDS.goOn && during.move.cancel === MOVE_WORDS.cancel && during.move.cancelSure === MOVE_WORDS.cancelSure, during?.countryFixed);
        const linkAgain = await step(hana, "move-link", {});
        check("\"Continue at Stripe\" gives a fresh link for the same account", stripeUrl(linkAgain) !== "" && stripeUrl(linkAgain) !== moveUrl && (await db.select().from(schema.hostMoves).where(eq(schema.hostMoves.userId, hana.id)))[0].accountId === under.accountId);
        check("a move to yet another country meanwhile is refused; the same country again starts no second move", said(await step(hana, "country", { country: "GB" })) === `refused: ${moveAlready("Canada")}` && said(await step(hana, "country", { country: "CA" })) === MOVE_WORDS.started && (await db.select().from(schema.hostMoves).where(eq(schema.hostMoves.userId, hana.id))).length === 1);
        check("someone else has no move to continue or cancel", said(await step(other, "move-link", {})) === `refused: ${MOVE_WORDS.noMove}` && said(await step(other, "move-cancel", {})) === MOVE_WORDS.noMove);
        await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: "a check" }).where(eq(schema.user.id, hana.id));
        const pausedMove = (await read(hana)).profile?.move;
        check("a paused account is offered only the cancel, cannot continue, and can cancel", pausedMove?.goOn === null && pausedMove.cancel === MOVE_WORDS.cancel && refusal(await step(hana, "move-link", {})) === "paused" && said(await step(hana, "move-cancel", {})) === MOVE_WORDS.cancelled);
        await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, hana.id));
        const [ended] = await db.select().from(schema.hostMoves).where(eq(schema.hostMoves.userId, hana.id));
        check("the move is cancelled and its account closed at Stripe; her own payout account and her country are untouched", ended.outcome === "cancelled" && ended.accountClosedAt !== null && (await countryAtStripe(ended.accountId!)).closed === true && (await settingsOf(hana)).stripeAccountId === linked.stripeAccountId && (await profileOf(hana)).country === "US" && !(await countryAtStripe(linked.stripeAccountId!)).closed);
        const afterCancel = (await read(hana)).profile;
        check("the screen offers a move again, and a second cancel says that none is under way", afterCancel?.countryChange?.open === MOVE_WORDS.open && !afterCancel.move && said(await step(hana, "move-cancel", {})) === MOVE_WORDS.noMove);

        // An account she had before a move stays open, and its bank details are hers to keep right. (Pretended: the
        // line a finished move writes; her own account stands in for the earlier one, so that Stripe has a form for it.)
        const [kept] = await db.insert(schema.hostCountryChanges).values({ userId: hana.id, fromCountry: "GB", toCountry: "US", fromAccountId: linked.stripeAccountId, fromAccountKept: true }).returning({ id: schema.hostCountryChanges.id });
        const withEarlier = (await payouts(hana)).json as { earlier?: { id: string; words: string; button: string }[] };
        check("\"My payout account\" lists her earlier payout account, with its country and its own button", withEarlier.earlier?.length === 1 && withEarlier.earlier[0].id === kept.id && withEarlier.earlier[0].words === earlierAccountWords("United Kingdom") && withEarlier.earlier[0].button === MOVE_WORDS.earlierButton, JSON.stringify(withEarlier.earlier));
        const earlierStart = (who: Person, earlier: unknown) => asApp("/api/app/hosting/payouts/start", { jar: who.jar, body: { earlier } });
        check("its button opens Stripe's own page for that account", stripeUrl(await earlierStart(hana, kept.id)) !== "");
        check("an ID that is not hers, and her ID in someone else's hands, open nothing", said(await earlierStart(hana, randomUUID())) === `refused: ${MOVE_WORDS.notStarted}` && said(await earlierStart(other, kept.id)).startsWith("refused: "));
        check("someone who never moved has no such list entry", (((await payouts(other)).json as { earlier?: unknown[] }).earlier ?? []).length === 0);
        await db.delete(schema.hostCountryChanges).where(eq(schema.hostCountryChanges.id, kept.id));
        await db.delete(schema.bookings).where(eq(schema.bookings.id, request.id));
      }
      const done = await asBrowser("/host/payouts-done", { jar: new Map() });
      const doneWith = await asBrowser("/host/payouts-done?again=1&next=https%3A%2F%2Fexample.test", { jar: new Map() });
      // (The framework writes the address it was asked for into the page's own bookkeeping; what counts is that no
      // link, no forwarding and no sentence of the page is made from it.)
      const links = (text: string) => [...text.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((found) => found[1]).join(",");
      const shown = (text: string) => /<main[\s\S]*?<\/main>/.exec(text)?.[0] ?? "";
      check("the page Stripe sends her back to needs no sign-in, and what it shows and where it leads are the same whatever its address carries", done.status === 200 && shown(done.text).includes(PAYOUT_WORDS.back) && links(done.text) === "connect://hosting/payouts" && doneWith.status === 200 && shown(doneWith.text) === shown(done.text) && links(doneWith.text) === "connect://hosting/payouts" && !doneWith.headers.location && !/http-equiv="refresh"/i.test(doneWith.text));
    }

    // ----------------------------------------------------------------------
    console.log("\n9. What no answer holds");
    // Without the site's own address, which the answers carry since "Share my link": a word in the site's name is not a word about a project.
    const all = answered.map((one) => one.text).join("\n").split(site).join("");
    check("no answer of this run, a refusal included, says anything about a project, a contribution, a diary or a tip", answered.length > 40 && !/project|contribut|diary|\btips?\b/i.test(all));
    // (One field may begin with "fee": `feeLines`, the line under a price field that says what she gets of the price she typed, since 29 December 2026. It is a sentence and its rates, not her earnings.)
    check("and none has a field for earnings or for a membership", !/"(earnings|membership|memberships|collect[a-zA-Z]*|fee(?!Lines")[a-zA-Z]*|statement)"\s*:/.test(all));
    // The fee in its two parts is said under the price since plans/78, part 1. A collection and the statement stay with the earnings screen.
    check("and none says anything about a collection or a statement", !/25 cents|collect your earnings|yearly statement/i.test(all));
    check("and none holds what a person at Connect typed", !all.includes(TYPED));
  } catch (error) {
    if (!(error instanceof Enough)) throw error;
    console.log(`\n(${error.message})`);
  } finally {
    // Everyone this run signed up, also one whose sign-up stopped half-way: found by this run's own email addresses.
    const mine = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `apphosting-${RUN}-%`));
    const ids = [...new Set([...made, ...mine.map((one) => one.id), "-"])];
    // The test payout accounts this run opened at Stripe go too (test mode only).
    const opened = [
      ...(await db.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids))),
      // (And the account of a move that this run did not get to cancel.)
      ...(await db.select({ accountId: schema.hostMoves.accountId }).from(schema.hostMoves).where(and(inArray(schema.hostMoves.userId, ids), isNull(schema.hostMoves.accountClosedAt)))),
    ];
    for (const one of opened) {
      if (one.accountId && process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
        const { stripe } = await import("../src/lib/payments/stripe");
        await stripe()
          .accounts.del(one.accountId)
          .catch(() => check(`the test payout account ${one.accountId} this run opened at Stripe was removed again`, false));
      }
    }
    await db.delete(schema.hostPhotoTries).where(inArray(schema.hostPhotoTries.userId, ids));
    // Section 6b: an identity result, and the pause that a test person "lifted" for herself.
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.adminActions).where(inArray(schema.adminActions.targetUserId, ids));
    // (And the line Connect's own reading of a bio writes.)
    await db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids));
    await db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids));
    await db.delete(schema.bookings).where(like(schema.bookings.requestKey, `apphosting-${RUN}-%`));
    await db.delete(schema.hostMoves).where(inArray(schema.hostMoves.userId, ids));
    await db.delete(schema.hostCountryChanges).where(inArray(schema.hostCountryChanges.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    // (Applying with call lengths makes her calendar: plans/198.)
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apphosting-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  // The error's own words, never the whole error: it can carry what was sent, or a line of the database's.
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
