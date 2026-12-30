/**
 * Testing tool: a host's intro video, from the phone app (plans/136-host-intro-video.md, part 3): the video on a
 * host's page, the part "My intro video" on her accounts screen, and the two addresses the app sends to. It asks
 * the app running on this computer the way the phone app does. YouTube is not asked: the video is saved here with
 * YouTube pretended, and the app's own "Save" is only tried with what is refused before YouTube would be asked.
 *
 * It checks who gets the video (a guest, someone signed in, the host herself, someone blocked), that the app's own
 * readers take the server's answers, that only her own video can be saved or removed, and that "Remove" takes it
 * off everywhere.
 *
 * It empties the table of attempt limits as it goes, so it only runs against a database made for checking (its
 * name must end in "_check"). It removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-intro-video-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppHosting, AppHostingDone, AppHostPage, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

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
function plain(path: string, options: { body?: unknown; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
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
type Person = { id: string; name: string; email: string; jar: Jar };
/** Everything the door answered in this run, a refusal too, with who asked: read at the end for what the apps must not have. */
const answered: Array<{ path: string; who: string | null; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; who?: Person | null } = {}): Promise<Reply> {
  const jar = options.who?.jar;
  const kept = jar?.size ? asCookie(jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { body: options.body, jar, headers });
  if (path.startsWith("/api/app/") && path !== "/api/app/start") answered.push({ path, who: options.who?.id ?? null, text: reply.text });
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

const DAY = 24 * 3_600_000;

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { setSwitches } = await import("../src/lib/safety/switches");
  const I = await import("../src/lib/intro/intro");
  const { INTRO_WORDS } = await import("../src/lib/intro/words");
  // "Add my intro video": the words of the link her own page gives her while she has none (the founder, 28 December 2026).
  const ADD: string = (await import("../src/lib/intro/intro-words")).INTRO_VIDEO_WORDS.addMine;
  // The app's own readers of these answers: what the server sends must be what the app takes.
  const { isHostPage } = await import("../mobile/src/lib/host-rules");
  const { isHosting } = await import("../mobile/src/lib/hosting-rules");
  const { isIntro, isHostingIntro, isIntroInPlace, introPage } = await import("../mobile/src/lib/intro-rules");

  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Introcheck ${name} ${RUN}`, email: `appintro-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, who: { id: row.id, name: person.name, email: person.email, jar: person.jar } });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  /** A video's number and a channel's number of the right shape, this run's own. */
  const videoKey = `${RUN}i01`;
  const channelId = `UC${RUN}introcheck0000`;
  const handle = `ai${RUN}anna`;

  try {
    const anna = await newPerson("anna");
    const sam = await newPerson("sam");
    await db.insert(schema.hostProfiles).values({ userId: anna.id, handle, handleKey: handle, displayName: "Anna Introcheck", pricePer15Cents: 500, status: "approved", usConfirmedAt: now });
    await db.insert(schema.socialAccounts).values({ userId: anna.id, network: "instagram", nameTyped: `ai${RUN}ig`, nameKey: `ai${RUN}ig`, url: "https://example.test/ig", code: "", codeExpiresAt: now, confirmedAt: new Date(now.getTime() - DAY) });
    const page = async (who: Person | null) => (await asApp(`/api/app/hosts/${handle}`, { who })).json as AppHostPage | null;
    const hosting = async (who: Person) => (await asApp("/api/app/hosting", { who })).json as AppHosting | null;
    const save = (who: Person | null, link: unknown) => asApp("/api/app/hosting/intro/save", { who, body: { link } });
    const said = (reply: Reply) => (reply.json as Refusal | null)?.error?.message ?? (reply.json as AppHostingDone | null)?.said ?? "";

    console.log("\nA host with no YouTube channel");
    const before = await hosting(anna);
    const partBefore = before?.accounts?.introVideo;
    check("the app takes her Hosting answer, with the part in it", isHosting(before) && isHostingIntro(partBefore));
    check("the part says to connect YouTube first, and has no box for a link", partBefore?.form === null && Boolean(partBefore?.note?.includes("Connect your YouTube channel first")) && partBefore?.set === null);
    const noChannel = await save(anna, `https://youtu.be/${videoKey}`);
    check("a link she sends is refused with the website's sentence", refusal(noChannel) === "not_valid" && (said(noChannel) === INTRO_WORDS.outcome("no_channel", "") || said(noChannel) === INTRO_WORDS.outcome("not_open", "")), said(noChannel));
    check("her page has no intro video", (await page(null))?.intro === null);
    // What her own page gives her now, with no channel: looked at further down, once this script knows whether intro
    // videos can be saved at all (it cannot see the app's switches, only what her screens say).
    const firstPage = await page(anna);
    const offeredFirst = firstPage?.addIntro ?? null;
    // What a press on it opens right there (the founder, 29 December 2026): with no channel, the sentence of her accounts screen and "Cancel".
    check(
      "with the link comes what it opens in place: no box for a link, her accounts screen's sentence about connecting YouTube first, and \"Cancel\"; without the link, nothing",
      offeredFirst === null ? firstPage?.addIntroPart === null : firstPage?.addIntroPart?.form === null && firstPage.addIntroPart.note === partBefore?.note && firstPage.addIntroPart.cancel === "Cancel" && isIntroInPlace(firstPage.addIntroPart) && isHostPage(firstPage),
      JSON.stringify(firstPage?.addIntroPart ?? null),
    );
    const signInOn = !partBefore?.note?.includes(INTRO_WORDS.connectNotOpen);
    // (Each a page the app takes, so that an answer that is no page at all does not pass for "nothing given".)
    const nothingGiven = (one: AppHostPage | null) => isHostPage(one) && one.addIntro === null && one.addIntroPart === null;
    check('"Add my intro video" is given to no visitor, and nothing to open', nothingGiven(await page(null)) && nothingGiven(await page(sam)));

    console.log("\nHer video is set");
    await db.insert(schema.socialAccounts).values({ userId: anna.id, network: "youtube", nameTyped: `ai${RUN}yt`, nameKey: `ai${RUN}yt`, url: "https://example.test/yt", code: "", codeExpiresAt: now, confirmedAt: now, providerAccountId: channelId, hasPublicVideo: true, publicVideoLookAt: new Date(now.getTime() + DAY) });
    // Saved here with YouTube pretended: the app's own "Save" would ask the real one.
    const outcome = await I.saveIntroVideo({ userId: anna.id, link: `https://youtu.be/${videoKey}`, ask: async () => ({ kind: "ok" }) });
    check("saved", outcome.outcome === "saved");
    const guest = await page(null);
    check("the app takes the page's answer", isHostPage(guest) && isIntro(guest?.intro, handle));
    check("a guest gets the video's number, its picture's path and the sentences", guest?.intro?.videoKey === videoKey && guest.intro.picture === `/h/${handle}/intro-picture?v=${videoKey}` && guest.intro.play === INTRO_WORDS.play("Anna Introcheck"));
    check("no line about YouTube stands under the box any more (the founder, 16 December 2026)", !("note" in (guest?.intro ?? {})));
    check("the app can build its player's page from it", Boolean(introPage(guest?.intro?.videoKey ?? "", true)?.includes(`videoId:'${videoKey}'`)));
    check("only she is given the sentence for a video that cannot be played", guest?.intro?.cannotPlay === null && (await page(sam))?.intro?.cannotPlay === null && (await page(anna))?.intro?.cannotPlay === INTRO_WORDS.ownCannotPlayApp);
    const set = (await hosting(anna))?.accounts?.introVideo;
    check("her accounts screen says it is set, with its button", isHostingIntro(set) && set?.set?.words === INTRO_WORDS.isSet && set.set.remove === INTRO_WORDS.remove);
    check('with a video, her own page gives her no "Add my intro video" and nothing to open', nothingGiven(await page(anna)));
    check("the box for a link is there, or the line that says why not", (set?.form === null) !== (set?.note === null), JSON.stringify({ form: set?.form !== null, note: set?.note }));

    console.log("\nWho is not given it");
    await db.insert(schema.blocks).values({ blockerId: anna.id, blockedId: sam.id });
    check("someone she blocked", (await page(sam))?.intro == null);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna.id));
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, anna.id));
    check("nobody, while her page is hidden", (await page(sam))?.intro == null && (await page(null))?.intro == null);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, anna.id));
    check("afterwards it is there again", (await page(sam))?.intro?.videoKey === videoKey);

    console.log("\nThe two addresses");
    const badLink = await save(anna, "my video");
    check("something that is no link is refused with the website's sentence", refusal(badLink) === "not_valid" && [INTRO_WORDS.outcome("bad_link", ""), INTRO_WORDS.outcome("not_open", "")].includes(said(badLink)), said(badLink));
    check("and nothing that is no text is taken", refusal(await save(anna, { a: 1 })) === "not_valid" && (await page(null))?.intro?.videoKey === videoKey);
    check("nobody who is not signed in can save or remove", refusal(await save(null, "x")) === "not_signed_in" && refusal(await asApp("/api/app/hosting/intro/remove", { who: null, body: {} })) === "not_signed_in");
    const others = await asApp("/api/app/hosting/intro/remove", { who: sam, body: {} });
    check("someone else's \"Remove\" touches only their own (none): hers stays", others.status === 200 && (await page(null))?.intro?.videoKey === videoKey);
    check("an address that is not one of the two is not found", refusal(await asApp("/api/app/hosting/intro/else", { who: anna, body: {} })) === "not_found");
    const removed = await asApp("/api/app/hosting/intro/remove", { who: anna, body: {} });
    check('her own "Remove" says so', removed.status === 200 && said(removed) === INTRO_WORDS.removed);
    check("and it is off her page and her accounts screen", (await page(null))?.intro === null && (await hosting(anna))?.accounts?.introVideo?.set === null);
    // She has a channel with its lasting number now. So her accounts screen has the box for a link exactly while
    // intro videos can be saved, and exactly then her page gives her the link.
    const canPaste = (await hosting(anna))?.accounts?.introVideo?.form != null;
    const pageAgain = await page(anna);
    const offeredAgain = pageAgain?.addIntro ?? null;
    const boxOnAccounts = (await hosting(anna))?.accounts?.introVideo?.form ?? null;
    check(
      "with a channel, what the link opens in place is the box of her accounts screen: the same label, hint, \"Save\" and longest link, with \"Cancel\"; and no visitor is sent it",
      (offeredAgain === null ? pageAgain?.addIntroPart === null : JSON.stringify(pageAgain?.addIntroPart) === JSON.stringify({ form: boxOnAccounts, note: null, cancel: "Cancel" }) && boxOnAccounts?.button === "Save" && isIntroInPlace(pageAgain?.addIntroPart) && isHostPage(pageAgain)) && nothingGiven(await page(sam)) && nothingGiven(await page(null)),
      JSON.stringify(pageAgain?.addIntroPart ?? null),
    );
    check('without a video, her own page gives her "Add my intro video" again exactly where she can paste a link, and still no visitor', offeredAgain === (canPaste ? ADD : null) && (await page(sam))?.addIntro == null && (await page(null))?.addIntro == null, JSON.stringify({ canPaste, offeredAgain }));
    check("and before she had a channel, exactly where she could also sign in with YouTube", offeredFirst === (canPaste && signInOn ? ADD : null), JSON.stringify({ canPaste, signInOn, offeredFirst }));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna.id));
    const whilePaused = await page(anna);
    check("a paused account still gets her own page, without the link and with nothing to open", whilePaused?.own === true && nothingGiven(whilePaused));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna.id));
    const picture = await asBrowser(`/h/${handle}/intro-picture`);
    check("there is no picture any more", picture.status === 404);

    console.log("\nNothing that must not be in the apps");
    const hostIds = [anna.id, sam.id];
    check("no answer holds an account id", answered.every((one) => hostIds.every((id) => !one.text.includes(id))));
    check("no answer speaks of a project, a contribution, a diary or a tip", answered.every((one) => !/project|contribut|diary|\btip\b|\btips\b/i.test(one.text)));
  } finally {
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("attempt limits", () => db.delete(schema.rateLimit));
      await step("posts", () => db.delete(schema.networkPosts).where(inArray(schema.networkPosts.userId, ids)));
      await step("sources", () => db.delete(schema.postSources).where(inArray(schema.postSources.userId, ids)));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appintro-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
      await step("logins", () => db.delete(schema.account).where(inArray(schema.account.userId, ids)));
      await step("people", () => db.delete(schema.user).where(inArray(schema.user.id, ids)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
