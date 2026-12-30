/**
 * Testing tool: asks the app running on this computer for the search and for hosts' pages the way
 * the phone app does, and checks them (plans/45-phone-apps/05-search-and-a-hosts-page.md): what
 * the search finds and for whom; a host's page for a stranger, for someone not signed in, for a
 * member and an invited person of a host whose page is hidden, for a blocked pair, for a host
 * waiting for approval; that nothing of a project is in any answer; and following, with the
 * choices about emails, which must leave the choice about diary emails exactly as it was.
 *
 * And "Hosts to explore" (plans/75-easier-to-use.md, part 7): the short list is there while nothing
 * is typed, a typed search answers exactly what it did before, and the list leaves out a blocked
 * pair and the person's own page. (Who fits at all is checked by scripts/look-around-check.ts.)
 *
 * It empties the table of attempt limits as it goes, so it only runs against a database made for
 * checking (its name must end in "_check"). It removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-hosts-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { blockedBy } from "@/lib/safety/blocks";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppFollowDone, AppFollowing, AppHostPage, AppSearch, Refusal } from "../src/lib/app-door/types";
import { NOTIFY_WORDS } from "../src/lib/home/notify-words";
import { markOf } from "../src/lib/home/wait-hours";
import { WAIT_REFUSALS } from "../src/lib/waits/refusal-words";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; json: unknown; text: string; bytes: Buffer; headers: http.IncomingHttpHeaders };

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
        const bytes = Buffer.concat(chunks);
        const text = bytes.toString("utf8");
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
        resolve({ status: response.statusCode ?? 0, json, text, bytes, headers: response.headers });
      });
    });
    request.on("error", reject);
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
function asApp(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  return plain(path, { ...options, headers });
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
/** Every name of a part anywhere in an answer, however deep. */
function namesIn(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) namesIn(item, found);
  else if (value !== null && typeof value === "object") {
    for (const [name, inner] of Object.entries(value)) {
      found.add(name);
      namesIn(inner, found);
    }
  }
  return found;
}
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

  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  // The founder's switches exactly as they were, to put back at the end.
  const [saved] = (await db.execute(sql`select row_to_json(s)::text as row from site_switches s where id = 1`)) as unknown as { row: string }[];
  async function restoreSwitches() {
    await db.transaction(async (tx) => {
      await tx.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      if (saved) await tx.execute(sql`insert into site_switches select * from json_populate_record(null::site_switches, ${saved.row}::json)`);
    });
  }

  const now = new Date();
  const made: string[] = [];
  const projects: string[] = [];
  const search = async (q: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/search?q=${encodeURIComponent(q)}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppSearch) : null };
  };
  const page = async (handle: string, jar?: Jar, query = "") => {
    const reply = await asApp(`/api/app/hosts/${handle}${query}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppHostPage) : null };
  };
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Hosts ${name} ${RUN}`, email: `apphosts-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /** A person who never signs in here, written straight to the database. */
  async function person(name: string) {
    const id = `ao-${RUN}-${name}`;
    const email = `apphosts-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Account ${name} ${RUN}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Account ${name} ${RUN}`, email };
  }
  /** Makes someone a host whose page is open to everyone. */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string) {
    const handle = `ao${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    return { ...who, handle, displayName };
  }
  /** A host who can be asked for a call right now: free calls, a calendar open all week, "Available now" on. */
  async function goOnline(hostId: string) {
    await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
    const at = new Date();
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(at.getTime() + 60 * MINUTE), availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  }
  /** She is still there: her screen says so again, this very moment. */
  const stillOnline = (hostId: string) => db.update(schema.hostCalendars).set({ availableSeenAt: new Date() }).where(eq(schema.hostCalendars.userId, hostId));
  /** "Hosts to explore": the cards in the answer to a search with nothing typed. */
  const explore = async (jar?: Jar) => (await search("", jar)).body?.explore?.hosts ?? [];
  const photoOf = async (userId: string) =>
    (await db.insert(schema.hostPhotos).values({ userId, network: "upload", width: 8, height: 8, byteLength: 5, sha256: randomUUID(), bytes: Buffer.from("photo"), takenAt: now, checkedBy: "apphomecheck", rulesVersion: "apphomecheck" }).returning({ id: schema.hostPhotos.id }))[0].id;

  try {
    // What the apps are shown is the founder's to switch. The checks below start from "everything shown", whatever
    // was saved before (it is put back at the end); the checks of a switch turn it off themselves.
    await setSwitches({ appAvailableNow: true, appMemberships: "on", timeWaitsOff: false });
    // ----------------------------------------------------------------------
    console.log("\n1. The search");
    const cust = await newPerson("cust");
    const maya = await asHost(await person("maya"), "maya", `Maya Makes ${RUN}`);
    await goOnline(maya.id);
    const mayaPhoto = await photoOf(maya.id);
    await db.update(schema.hostProfiles).set({ about: "I make things by hand." }).where(eq(schema.hostProfiles.userId, maya.id));
    // One social account she has confirmed, and one she only claimed.
    await db.insert(schema.socialAccounts).values([
      { userId: maya.id, network: "instagram", nameTyped: `@maya${RUN}`, nameKey: `maya${RUN}`, url: `https://www.instagram.com/maya${RUN}/`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: now },
      { userId: maya.id, network: "tiktok", nameTyped: `@unproven${RUN}`, nameKey: `unproven${RUN}`, url: `https://www.tiktok.com/@unproven${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now },
    ]);
    {
      const one = await search("m");
      check("one letter is too little, and says so", one.body?.searched === false && one.body.hosts.length === 0 && one.body.hint === "Type at least 2 letters or numbers.", one.body?.hint ?? "");
      // "Hosts to explore" (plans/75, part 7). The database may hold other hosts, so only Maya is looked for by name:
      // she is available now, and whoever is available stands at the front.
      await stillOnline(maya.id);
      const nothing = await search("");
      const cards = nothing.body?.explore?.hosts ?? [];
      const mayaCard = cards.find((card) => card.handle === maya.handle);
      check('with nothing typed the answer carries "Hosts to explore": up to six cards, no found hosts and no hint', nothing.reply.status === 200 && nothing.body?.searched === false && nothing.body.hosts.length === 0 && nothing.body.hint === null && nothing.body.explore?.title === "Hosts to explore" && nothing.body.explore.available === "Available now" && cards.length >= 1 && cards.length <= 6, `${nothing.reply.status}, ${cards.length} cards`);
      check("a card is the short form: no about text, no languages, no social accounts, and no account id", cards.every((card) => Object.keys(card).sort().join(",") === "availableNow,handle,heading,name,photoId,price,rating") && !nothing.reply.text.includes(maya.id) && !nothing.reply.text.includes("I make things by hand."), Object.keys(cards[0] ?? {}).sort().join(","));
      check("Maya, who is available now, is in it and marked so, with her heading, photo and price", mayaCard?.availableNow === true && mayaCard.heading.main === maya.displayName && mayaCard.heading.below === `Instagram @maya${RUN}` && mayaCard.photoId === mayaPhoto && mayaCard.price === "Free calls" && mayaCard.name === maya.displayName, JSON.stringify(mayaCard));
      check("everyone available now stands before everyone who is not", cards.every((card, at) => at === 0 || !card.availableNow || cards[at - 1].availableNow), cards.map((card) => card.availableNow).join(","));
      check("one letter typed carries no such part at all", one.body !== null && !("explore" in one.body));
      const none = await search(`nobody${RUN}xyz`);
      check("a search that finds nobody says so", none.body?.searched === true && none.body.hosts.length === 0 && none.body.hint === "Nobody found. Check the spelling, or try their handle or social media name.");
      const byName = await search(`Maya Makes ${RUN}`);
      const found = byName.body?.hosts.find((h) => h.handle === maya.handle);
      check("someone not signed in finds a host by her name", byName.reply.status === 200 && found !== undefined, `${byName.reply.status}`);
      check("a typed search answers exactly the parts it did before, with no hosts to explore", Object.keys(byName.body ?? {}).sort().join(",") === "hint,hosts,more,searched,typed", Object.keys(byName.body ?? {}).sort().join(","));
      check("she is found by her confirmed social media name, and never by one she only claimed", (await search(`maya${RUN}`)).body?.hosts.some((h) => h.handle === maya.handle) === true && (await search(`unproven${RUN}`)).body?.hosts.length === 0);
      check("a result shows the confirmed account and not the other", found?.socials.length === 1 && found.socials[0].name === `maya${RUN}` && !byName.reply.text.includes(`unproven${RUN}`), JSON.stringify(found?.socials));
      check("a result is what a search result shows, and no account id", found !== undefined && Object.keys(found).sort().join(",") === "about,handle,heading,languages,matched,name,photoId,price,rating,socials" && found.photoId === mayaPhoto && found.price === "Free calls" && found.about === "I make things by hand.");
      // The founder, 15 December 2026: the typed name is the big line, her confirmed account sits below it.
      check("its heading is the name she typed, with her confirmed account below it", found?.heading.main === maya.displayName && found.heading.below === `Instagram @maya${RUN}`, JSON.stringify(found?.heading));
      // The short rows while someone types lead with what the typed words found (`matched`).
      const byHandle = (await search(`@maya${RUN}`)).body?.hosts.find((h) => h.handle === maya.handle);
      check("found by her name, a row's two lines are the same: her name, then her account", found?.matched?.main === maya.displayName && found.matched.below === `Instagram @maya${RUN}`, JSON.stringify(found?.matched));
      check("found by \"@\" and her account's name, a row leads with that account and its network, her name below; the card's heading stays name first", byHandle?.matched?.main === `Instagram @maya${RUN}` && byHandle.matched.below === maya.displayName && byHandle.heading.main === maya.displayName, JSON.stringify(byHandle?.matched));
      // Two hosts who typed the very same name: told apart by the heading. And an account proven later does not take the heading.
      const twin = await asHost(await person("twin"), "twin", maya.displayName);
      await db.insert(schema.socialAccounts).values([
        { userId: twin.id, network: "youtube", nameTyped: `@twin${RUN}`, nameKey: `twin${RUN}`, url: `https://www.youtube.com/@twin${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: now },
        { userId: maya.id, network: "youtube", nameTyped: `@mayalater${RUN}`, nameKey: `mayalater${RUN}`, url: `https://www.youtube.com/@mayalater${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: new Date(now.getTime() + 60_000) },
      ]);
      const twins = (await search(maya.displayName)).body?.hosts.filter((h) => h.name === maya.displayName) ?? [];
      const headings = twins.map((h) => h.heading.below).sort().join(" | ");
      check("two hosts who typed the same name are told apart by the account under it, and an account proven later does not take that place", twins.length === 2 && headings === `Instagram @maya${RUN} | YouTube @twin${RUN}` && twins.every((h) => h.heading.main === maya.displayName), headings);
      const later = (await search(`@mayalater${RUN}`)).body?.hosts.find((h) => h.handle === maya.handle);
      check("found by an account that is not her first, a row leads with that very account; the Connect handle is never \"@handle\"", later?.matched?.main === `YouTube @mayalater${RUN}` && later.matched.below === maya.displayName && later.heading.below === `Instagram @maya${RUN}` && !JSON.stringify(later).includes(`@${maya.handle}`), JSON.stringify(later?.matched));
      await db.delete(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, maya.id), eq(schema.socialAccounts.network, "youtube")));
      await db.update(schema.hostProfiles).set({ status: "suspended" }).where(eq(schema.hostProfiles.userId, twin.id));
      check("by her Connect handle too, with or without the @", (await search(maya.handle)).body?.hosts.some((h) => h.handle === maya.handle) === true && (await search(`@${maya.handle}`)).body?.hosts.some((h) => h.handle === maya.handle) === true);
      check("signed in, the same", (await search(maya.handle, cust.jar)).body?.hosts.some((h) => h.handle === maya.handle) === true);
      check("it may not be kept by anything on the way", String(byName.reply.headers["cache-control"]).includes("no-store"));
      check("a browser cannot search through the app's address", refusal(await asBrowser(`/api/app/search?q=${maya.handle}`)) === "not_the_app");
      // More than are shown: the line that asks to type more.
      const many = [];
      for (let i = 0; i < 22; i++) many.push(await asHost(await person(`many${i}`), `many${i}`, `Crowd ${RUN} ${i}`));
      const crowd = await search(`Crowd ${RUN}`);
      check("at most twenty are shown, with a line asking to type more", crowd.body?.hosts.length === 20 && crowd.body.more === "Showing the 20 best matches. Type more to narrow it down.", `${crowd.body?.hosts.length} ${crowd.body?.more}`);
      // A hidden host, and one whose page is not live yet, are not found.
      await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, many[0].id));
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, many[1].id));
      const afterSearch = await search(`Crowd ${RUN}`);
      const afterwards = afterSearch.body?.hosts.map((h) => h.handle) ?? [];
      check("a hidden host and one whose page is not live yet are not found, while the others still are", afterSearch.reply.status === 200 && afterwards.length === 20 && afterwards.includes(many[2].handle) && !afterwards.includes(many[0].handle) && !afterwards.includes(many[1].handle), `${afterSearch.reply.status} ${afterwards.length}`);
      // A block, either way: the pair never find each other. Anyone else still finds her.
      await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: cust.id });
      check("a host who blocked someone is not found by them", (await search(maya.handle, cust.jar)).body?.hosts.some((h) => h.handle === maya.handle) === false);
      check("and is still found by everyone else", (await search(maya.handle)).body?.hosts.some((h) => h.handle === maya.handle) === true);
      await stillOnline(maya.id);
      check('nor is she among the "Hosts to explore" for them, while a visitor has her there', !(await explore(cust.jar)).some((card) => card.handle === maya.handle) && (await explore()).some((card) => card.handle === maya.handle));
      // Someone signed in who has new terms to accept counts as a guest for a typed search, as always. Not for the list:
      // nobody asked for these hosts by name, so the block still holds there.
      await db.update(schema.user).set({ termsVersion: "an-older-version" }).where(eq(schema.user.id, cust.id));
      await stillOnline(maya.id);
      const asGuest = (await search(maya.handle, cust.jar)).body?.hosts.some((h) => h.handle === maya.handle) === true;
      check('with new terms still to accept, a typed search treats them as a guest, and "Hosts to explore" still leaves her out', asGuest && !(await explore(cust.jar)).some((card) => card.handle === maya.handle) && (await explore()).some((card) => card.handle === maya.handle), asGuest ? "" : "the typed search did not treat them as a guest");
      await db.update(schema.user).set({ termsVersion: TERMS_VERSION }).where(eq(schema.user.id, cust.id));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, maya.id));
      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: maya.id });
      check("nor is a host found by someone who blocked her", (await search(maya.handle, cust.jar)).body?.hosts.some((h) => h.handle === maya.handle) === false);
      await stillOnline(maya.id);
      check('nor is she among their "Hosts to explore"', !(await explore(cust.jar)).some((card) => card.handle === maya.handle) && (await explore()).some((card) => card.handle === maya.handle));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, cust.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. A host's page: a stranger, someone not signed in, her own");
    {
      const guest = await page(maya.handle);
      const p = guest.body;
      check("someone not signed in can open an approved, visible host's page", guest.reply.status === 200 && p?.handle === maya.handle && p.name === maya.displayName, `${guest.reply.status}`);
      check(
        // ("intro": her intro video, plans/136-host-intro-video.md. She has set none, so it is empty here; scripts/app-intro-video-check.ts checks one that is set.)
        "it has exactly the parts the app knows, no time kept for anyone (nobody is signed in), and no account id",
        Object.keys(p ?? {}).sort().join(",") === "about,addIntro,addIntroPart,ask,block,callWords,confirmId,follow,handle,heading,intro,kept,languages,membership,message,name,now,own,photoId,price,rating,report,seller,shareUrl,socials,tellVisit,together,verifiedOnly,videos,wait" && p?.kept === null && p.intro === null && p.addIntro === null && p.addIntroPart === null && p.together === null && !guest.reply.text.includes(maya.id),
        Object.keys(p ?? {}).sort().join(","),
      );
      check("with her confirmed social account as a link, and not the one she only claimed", p?.socials.length === 1 && p.socials[0].label === "Instagram" && p.socials[0].url.startsWith("https://") && !guest.reply.text.includes(`unproven${RUN}`), JSON.stringify(p?.socials));
      check("its heading is her confirmed account, which leads to that account, with the name she typed below it", p?.heading.main === `Instagram @maya${RUN}` && p.heading.below === maya.displayName && p.heading.url === `https://www.instagram.com/maya${RUN}/`, JSON.stringify(p?.heading));
      check("with her photo, her price and what a call is", p?.photoId === mayaPhoto && p.price === "Free private video call" && p.callWords === "A private one-on-one video call. Free to cancel any time before the call starts.");
      check("a visitor who is not signed in gets no Follow button (the founder, 18 December 2026)", p?.follow === null && p.own === false);
      // The site's public address, which need not be the one this script was started with (plans/70, choice N2).
      const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
      check("she can be shared, by her page's address on the web", p?.shareUrl === `${site}/@${maya.handle}`, String(p?.shareUrl));
      check("she can be asked for a call: the lengths, the one shown first, and its open times as moments on the world's clock", p?.ask.closed === null && p.ask.title === "Or ask for a call later" && p.ask.titleNotNow === `Book a one-on-one call with ${p.name}` && p.ask.words === null && p.ask.askUntil === null && p.ask.lengths.map((l) => l.minutes).join(",") === "15,30" && p.ask.chosen === 30 && p.ask.starts.length > 0 && p.ask.starts.every((s) => /Z$/.test(s)), JSON.stringify(p?.ask).slice(0, 160));
      check("she is available now, with the lengths for that, and for how long that may be believed", p?.now !== null && p?.now?.answerMinutes === 2 && p.now.paid === false && p.now.lengths.length > 0 && p.now.freshSeconds > 0 && p.now.freshSeconds <= 120, JSON.stringify(p?.now));
      // The apps' own switch for "available now".
      await setSwitches({ appAvailableNow: false });
      const off = (await page(maya.handle)).body;
      check("with 'available now' switched off for the apps, nobody is shown as available, and she can still be asked for a time", off !== null && off.now === null && off.ask.closed === null && off.ask.title === `Book a one-on-one call with ${off.name}`);
      await stillOnline(maya.id);
      const offCards = await explore();
      check('and no card of "Hosts to explore" says "available now", though the list is still there', offCards.length >= 1 && offCards.every((card) => !card.availableNow), offCards.map((card) => card.availableNow).join(","));
      // (Back to "everything shown", where these checks start: memberships in the apps are born off.)
      await setSwitches({ appAvailableNow: true });
      const fifteen = (await page(maya.handle, undefined, "?length=15")).body;
      check("choosing another length shows that length's times", fifteen?.ask.chosen === 15 && fifteen.ask.starts.length >= (p?.ask.starts.length ?? 0));
      check("a length she does not offer is read as none chosen", (await page(maya.handle, undefined, "?length=47")).body?.ask.chosen === 30);
      const stranger = (await page(maya.handle, cust.jar)).body;
      check("a signed-in stranger sees the same, with a Follow button", stranger?.follow === "none" && stranger.own === false && stranger.ask.closed === null && stranger.membership === null);
      check("no page: 'not found', for a handle that does not exist and for one that is not a handle", refusal((await page(`nobody${RUN}`)).reply) === "not_found" && refusal((await page("not%20a%20handle")).reply) === "not_found");
      check("a browser cannot read a page through the app's address", refusal(await asBrowser(`/api/app/hosts/${maya.handle}`)) === "not_the_app");
      // Her own page.
      const hostC = await asHost(await newPerson("hostc"), "hostc", `Host C ${RUN}`);
      const own = (await page(hostC.handle, hostC.jar)).body;
      check("her own page says it is hers, and has no Follow button", own?.own === true && own.follow === null);
      check('nor "Tell me when a time opens" (plans/149, part 3)', own?.wait === null);
      check("anyone signed in can report a page that is not their own; a visitor and the host herself cannot", stranger?.report === "Report this page" && p?.report === null && own?.report === null);
      check("a host with no calendar is 'not taking calls at the moment'", own?.ask.closed === `${hostC.displayName} is not taking calls at the moment.` && own.ask.starts.length === 0 && own.ask.lengths.length === 0 && own.now === null);
      // "Hosts to explore" never shows a person their own page. She goes online, so a visitor has her at the front.
      await goOnline(hostC.id);
      check('a host who is available now is among the "Hosts to explore" for a visitor, and never for herself', (await explore()).some((card) => card.handle === hostC.handle) && !(await explore(hostC.jar)).some((card) => card.handle === hostC.handle));
      await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostC.id));
      await db.delete(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostC.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Who may open which page");
    const hidden = await asHost(await person("hidden"), "hidden", `Hidden Host ${RUN}`);
    await goOnline(hidden.id);
    const hiddenPhoto = await photoOf(hidden.id);
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, hidden.id));
    // She has a confirmed account, which a page hidden from the public does not show (plans/62-stand-in-hosts.md, decision 28).
    await db.insert(schema.socialAccounts).values({ userId: hidden.id, network: "instagram", nameTyped: `@hidden${RUN}`, nameKey: `hidden${RUN}`, url: `https://www.instagram.com/hidden${RUN}/`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: now });
    const member = await newPerson("member");
    const invited = await newPerson("invited");
    {
      check("a hidden host's page is 'not found' for someone not signed in and for a stranger", refusal((await page(hidden.handle)).reply) === "not_found" && refusal((await page(hidden.handle, cust.jar)).reply) === "not_found");
      await db.insert(schema.memberships).values({ hostId: hidden.id, customerId: member.id, status: "active", since: now });
      const forMember = await page(hidden.handle, member.jar);
      check("her member can still open it", forMember.reply.status === 200 && forMember.body?.name === hidden.displayName, `${forMember.reply.status}`);
      // The ordinary way too, at her regular price (the founder, 28 December 2026: a member may pay for more time than
      // his member time while her page is hidden). "Available now" stays closed: a hidden host cannot say she is.
      const hiddenAsk = forMember.body?.ask;
      const hiddenSummary = (jar: Jar) => asApp(`/api/app/hosts/${hidden.handle}/book?length=${hiddenAsk?.chosen ?? 30}&start=${encodeURIComponent(hiddenAsk?.starts[0] ?? now.toISOString())}`, { jar });
      check("and is offered the ordinary way there: her open times, nothing says she takes no calls, and no call now", hiddenAsk?.closed === null && (hiddenAsk.starts.length ?? 0) > 0 && forMember.body?.now === null, JSON.stringify(hiddenAsk).slice(0, 160));
      // (Her calls are free in this script, so the summary may ask for the ID check first: either way the time is there to ask for, never "gone".)
      const memberSummary = await hiddenSummary(member.jar);
      const summaryKind = (memberSummary.json as { kind?: string } | null)?.kind;
      check("the summary of such a request opens for her member with the time still there to ask for, and is 'not found' for a stranger", memberSummary.status === 200 && (summaryKind === "ok" || summaryKind === "confirm_id") && refusal(await hiddenSummary(cust.jar)) === "not_found", `${memberSummary.status} ${summaryKind}`);
      check("without her photo and her social accounts, and it cannot be shared", forMember.body?.photoId === null && forMember.body.socials.length === 0 && forMember.body.shareUrl === null && !forMember.reply.text.includes(hiddenPhoto));
      check("its heading is the name she typed alone, with no account and no link, and her account's name is nowhere in the answer", forMember.body?.heading.main === hidden.displayName && forMember.body.heading.below === null && forMember.body.heading.url === null && !forMember.reply.text.includes(`hidden${RUN}/`) && !forMember.reply.text.includes(`@hidden${RUN}`), JSON.stringify(forMember.body?.heading));
      check("and with no new following offered on a page that is not open to everyone", forMember.body?.follow === null);
      await db.insert(schema.memberships).values({ hostId: hidden.id, customerId: invited.id, status: "invited", inviteId: randomUUID(), invitedAt: now, inviteExpiresAt: new Date(Date.now() + DAY), inviteOfferVersion: 1, inviteMinutes: 120, ownPricePer15Cents: 750, ownMinutes: 120 });
      const forInvited = await page(hidden.handle, invited.jar);
      check("someone she invited can open it, and is told of the invitation and until when", forInvited.reply.status === 200 && typeof forInvited.body?.membership?.invitedUntil === "string", JSON.stringify(forInvited.body?.membership));
      // The invitation runs out: the page closes again.
      await db.update(schema.memberships).set({ inviteExpiresAt: new Date(Date.now() - 1000) }).where(and(eq(schema.memberships.hostId, hidden.id), eq(schema.memberships.customerId, invited.id)));
      check("once the invitation has run out, the page is 'not found' for them again", refusal((await page(hidden.handle, invited.jar)).reply) === "not_found");
      // Not live (her last confirmed account was taken off, say): a member can open it, nobody can book.
      await db.update(schema.hostProfiles).set({ hidden: false, status: "pending" }).where(eq(schema.hostProfiles.userId, hidden.id));
      const waiting = await page(hidden.handle, member.jar);
      check("while her page is not live her member can open it", waiting.reply.status === 200);
      check("and a stranger cannot", refusal((await page(hidden.handle, cust.jar)).reply) === "not_found");
      // Memberships switched off for the apps: nobody is a member there, so a page only a member may open is not opened.
      await db.update(schema.hostProfiles).set({ status: "approved", hidden: true }).where(eq(schema.hostProfiles.userId, hidden.id));
      await setSwitches({ appMemberships: "off" });
      check("with memberships switched off for the apps, her member cannot open the hidden page there either", refusal((await page(hidden.handle, member.jar)).reply) === "not_found");
      check("nor the summary of a request to her", refusal(await hiddenSummary(member.jar)) === "not_found");
      await setSwitches({ appMemberships: "use_only" });
      const useOnly = await page(hidden.handle, member.jar);
      check("with 'use only', her member can open it again", useOnly.reply.status === 200);
      // An invitation leads to a monthly payment: it is only told of where the apps may take one.
      await db.update(schema.memberships).set({ inviteExpiresAt: new Date(Date.now() + DAY) }).where(and(eq(schema.memberships.hostId, hidden.id), eq(schema.memberships.customerId, invited.id)));
      const invitedUseOnly = await page(hidden.handle, invited.jar);
      check("with 'use only', an invited person is not told of the invitation in the app", invitedUseOnly.reply.status === 200 && (invitedUseOnly.body?.membership?.invitedUntil ?? null) === null, JSON.stringify(invitedUseOnly.body?.membership));
      await db.update(schema.memberships).set({ inviteExpiresAt: new Date(Date.now() - 1000) }).where(and(eq(schema.memberships.hostId, hidden.id), eq(schema.memberships.customerId, invited.id)));
      await setSwitches({ appMemberships: "on" });
      // Approved again, and hidden as at first.
      await db.update(schema.hostProfiles).set({ status: "approved", hidden: true }).where(eq(schema.hostProfiles.userId, hidden.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. A blocked pair");
    {
      await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: cust.id });
      const blockedByHost = (await page(maya.handle, cust.jar)).body;
      check("someone the host blocked can still open her page by its address, with nothing to book", blockedByHost !== null && blockedByHost.ask.closed !== null && blockedByHost.ask.starts.length === 0 && blockedByHost.now === null);
      check("and the Follow button is as for anyone, so it does not give the block away", blockedByHost?.follow === "none");
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, maya.id));
      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: maya.id });
      const blockedHer = (await page(maya.handle, cust.jar)).body;
      check("someone who blocked the host sees nothing to book, and no Follow button", blockedHer !== null && blockedHer.ask.closed !== null && blockedHer.follow === null);
      const tried = await asApp(`/api/app/hosts/${maya.handle}/follow`, { body: {}, jar: cust.jar });
      check("and cannot follow her while their own block stands", tried.status === 400 && refusal(tried) === "not_valid" && (tried.json as Refusal).error.message.includes("unblock"), (tried.json as Refusal | null)?.error?.message ?? "");
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, cust.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Nothing of a project");
    {
      const [project] = await db.insert(schema.projects).values({ hostId: maya.id, name: `Album ${RUN}`, startedAt: new Date(now.getTime() - 60 * DAY) }).returning();
      projects.push(project.id);
      await db.insert(schema.projectPosts).values({ projectId: project.id, text: `A diary post ${RUN}`, createdAt: now, updatedAt: now });
      // The founder's projects switch starts off (plans/69, decision 6), and with it off the lines below would pass whatever
      // the app was sent. So she is named on it for this part (the switches are put back at the end), and the website must show her diary.
      const position = await switches();
      if (position.projects !== "everyone") await setSwitches({ projects: "named", projectsHosts: [...(position.projects === "named" ? position.projectsHosts : []), maya.id] });
      const onTheWeb = await asBrowser(`/@${maya.handle}/project`);
      check("(her diary is there to be read on the website, so the lines below mean something)", onTheWeb.status === 200 && onTheWeb.text.includes(`A diary post ${RUN}`), String(onTheWeb.status));
      const withProject = await page(maya.handle, cust.jar);
      const names = [...namesIn(withProject.body)];
      check("a host with a running project and a diary: her page for the app names none of it", withProject.reply.status === 200 && !names.some((name) => /project|diary|post|contribut|tip/i.test(name)), names.filter((name) => /project|diary|post|contribut|tip/i.test(name)).join(","));
      check("and carries none of its words", !withProject.reply.text.includes(`Album ${RUN}`) && !withProject.reply.text.includes(`A diary post ${RUN}`) && !/diary|contribut/i.test(withProject.reply.text));
      const inSearch = await search(maya.handle, cust.jar);
      check("nor does the search, which still finds her", inSearch.reply.status === 200 && inSearch.body?.hosts.some((h) => h.handle === maya.handle) === true && !inSearch.reply.text.includes(`Album ${RUN}`) && ![...namesIn(inSearch.body)].some((name) => /project|diary|post|contribut|tip/i.test(name)));
    }

    // ----------------------------------------------------------------------
    console.log("\n5b. Tell me when a time opens (plans/149-tell-me-when-a-time-opens.md, part 3)");
    {
      const ZONE = "America/Los_Angeles";
      const WED_2 = markOf(3, 14);
      const waitRow = async () => (await db.select().from(schema.timeWaits).where(and(eq(schema.timeWaits.customerId, cust.id), eq(schema.timeWaits.hostId, maya.id))))[0];
      const message = (reply: Reply) => (reply.json as Refusal | null)?.error?.message;
      const offered = (await page(maya.handle, cust.jar)).body?.wait;
      const length = offered?.length;
      check("her page offers it to someone signed in, with nothing marked yet", typeof length === "number" && offered?.mine === null);
      check("and to someone only looking", (await page(maya.handle)).body?.wait?.mine === null);
      check("nobody signed in cannot ask", refusal(await asApp(`/api/app/hosts/${maya.handle}/wait`, { body: { marks: [WED_2], timeZone: ZONE, length } })) === "not_signed_in");
      const none = await asApp(`/api/app/hosts/${maya.handle}/wait`, { body: { marks: [], timeZone: ZONE, length }, jar: cust.jar });
      check("no hour marked is refused in the website's words", none.status === 400 && message(none) === WAIT_REFUSALS.noMarks, `${none.status}`);
      const saved = await asApp(`/api/app/hosts/${maya.handle}/wait`, { body: { marks: [WED_2], timeZone: ZONE, length }, jar: cust.jar });
      check("a marked hour is saved", saved.status === 200 && (saved.json as { words?: string } | null)?.words === NOTIFY_WORDS.nowSaved && (await waitRow())?.hours.join() === String(WED_2), `${saved.status} ${saved.text.slice(0, 120)}`);
      const mine = (await page(maya.handle, cust.jar)).body?.wait?.mine;
      check("her page then carries what he marked", mine?.marks.join() === String(WED_2) && mine?.timeZone === ZONE && mine?.id === (await waitRow())?.id);
      const changed = await asApp(`/api/app/hosts/${maya.handle}/wait`, { body: { marks: [WED_2, WED_2 + 1], timeZone: ZONE, length, waitId: mine?.id }, jar: cust.jar });
      check("a change changes that very row", changed.status === 200 && (await waitRow())?.id === mine?.id && (await waitRow())?.hours.length === 2, `${changed.status}`);
      const list = (await asApp("/api/app/following", { jar: cust.jar })).json as AppFollowing | null;
      check('his Following list has her under "Waiting for a time"', list?.waiting?.title === NOTIFY_WORDS.listTitle && list.waiting.stop === NOTIFY_WORDS.stop && list.waiting.hosts.some((host) => host.handle === maya.handle && host.name === maya.displayName));
      const noHost = await asApp(`/api/app/hosts/nobody${RUN}/wait`, { body: { marks: [WED_2], timeZone: ZONE, length }, jar: cust.jar });
      const hiddenHost = await asApp(`/api/app/hosts/${hidden.handle}/wait`, { body: { marks: [WED_2], timeZone: ZONE, length }, jar: cust.jar });
      check("a hidden host is answered exactly like a page that does not exist", noHost.status === 400 && message(noHost) === WAIT_REFUSALS.notNow && hiddenHost.text === noHost.text, `${noHost.status} ${hiddenHost.status}`);
      const stopNone = await asApp(`/api/app/hosts/nobody${RUN}/wait/stop`, { body: {}, jar: cust.jar });
      const stopped = await asApp(`/api/app/hosts/${maya.handle}/wait/stop`, { body: {}, jar: cust.jar });
      check('"Stop" ends it, and answers the same for a host that does not exist', stopped.status === 200 && (stopped.json as { words?: string } | null)?.words === NOTIFY_WORDS.nowStopped && stopped.text === stopNone.text && (await waitRow()) === undefined, `${stopped.status}`);
      const late = await asApp(`/api/app/hosts/${maya.handle}/wait`, { body: { marks: [WED_2], timeZone: ZONE, length, waitId: mine?.id }, jar: cust.jar });
      check("a change still open on another phone does not bring it back", late.status === 400 && message(late) === WAIT_REFUSALS.notNow && (await waitRow()) === undefined, `${late.status}`);
      check("and the list is gone from Following", ((await asApp("/api/app/following", { jar: cust.jar })).json as AppFollowing | null)?.waiting === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Following, and the choices about emails");
    {
      const line = async () => (await db.select().from(schema.follows).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, maya.id))))[0];
      check("nobody signed in cannot follow", refusal(await asApp(`/api/app/hosts/${maya.handle}/follow`, { body: {} })) === "not_signed_in");
      const followed = await asApp(`/api/app/hosts/${maya.handle}/follow`, { body: {}, jar: cust.jar });
      const done = followed.json as AppFollowDone | null;
      check("following answers with the website's sentence, and how it stands", followed.status === 200 && done?.follow === "following" && done.words === "", `${followed.status}`);
      check("and it is written as her own choice", (await line())?.how === "self" && (await line())?.unfollowedAt === null);
      check("her page now says Following", (await page(maya.handle, cust.jar)).body?.follow === "following");
      const hiddenTry = await asApp(`/api/app/hosts/${hidden.handle}/follow`, { body: {}, jar: cust.jar });
      const noSuch = await asApp(`/api/app/hosts/nobody${RUN}/follow`, { body: {}, jar: cust.jar });
      check("a hidden host cannot be followed, and is answered exactly like a page that does not exist", hiddenTry.status === 400 && (hiddenTry.json as Refusal | null)?.error?.message === "That page cannot be followed at the moment." && noSuch.text === hiddenTry.text, `${hiddenTry.status} ${hiddenTry.text.slice(0, 80)}`);

      // The person chose, on the website, to get emails about new diary posts. Whatever the app does must leave that.
      await db.update(schema.follows).set({ tellPosts: true }).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, maya.id)));
      const on = await asApp(`/api/app/hosts/${maya.handle}/choices`, { body: { tellOnline: true, hours: { from: 9 * 60, to: 17 * 60 } }, jar: cust.jar });
      let now1 = await line();
      // Emails about hosts can be switched off for the whole site (no postal address yet): then the app is told so, and nothing changes.
      if (on.status === 400 && (on.json as Refusal).error.message.includes("not available at the moment")) {
        check("the emails are switched off on this site: the app is told so, and nothing is changed", now1.tellOnline === false && now1.tellPosts === true);
      } else {
        check("the email about 'available now' is switched on, with its hours", on.status === 200 && now1.tellOnline === true && now1.hoursFrom === 9 * 60 && now1.hoursTo === 17 * 60, `${on.status} ${JSON.stringify(on.json)}`);
        check("the diary choice stays exactly as it was", now1.tellPosts === true);
        const off = await asApp(`/api/app/hosts/${maya.handle}/choices`, { body: { tellOnline: false }, jar: cust.jar });
        now1 = await line();
        check("switching it off again changes only that: the hours and the diary choice stay", off.status === 200 && now1.tellOnline === false && now1.tellPosts === true && now1.hoursFrom === 9 * 60);
        const anyTime = await asApp(`/api/app/hosts/${maya.handle}/choices`, { body: { hours: null }, jar: cust.jar });
        now1 = await line();
        check("'any time' clears the hours and nothing else", anyTime.status === 200 && now1.hoursFrom === null && now1.hoursTo === null && now1.tellPosts === true);
      }
      for (const [label, body] of [
        ["nothing to change", {}],
        ["a tick that is not yes or no", { tellOnline: "yes" }],
        ["hours that are the same", { hours: { from: 540, to: 540 } }],
        ["an hour that is not a full hour", { hours: { from: 545, to: 600 } }],
        ["an hour past the end of the day", { hours: { from: 0, to: 1440 } }],
      ] as const) {
        check(`the choices are refused with ${label}`, refusal(await asApp(`/api/app/hosts/${maya.handle}/choices`, { body, jar: cust.jar })) === "not_valid");
      }
      check("a choice named 'tellPosts' is not taken from the app, whatever is sent", (await asApp(`/api/app/hosts/${maya.handle}/choices`, { body: { tellPosts: false }, jar: cust.jar })).status === 400 && (await line()).tellPosts === true);
      check("choices for a host one does not follow are refused", refusal(await asApp(`/api/app/hosts/${hidden.handle}/choices`, { body: { tellOnline: false }, jar: cust.jar })) === "not_valid");

      // A paused person cannot follow, and can still unfollow.
      const other = await asHost(await person("other"), "other", `Other Host ${RUN}`);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, cust.id));
      check("a paused person cannot follow", refusal(await asApp(`/api/app/hosts/${other.handle}/follow`, { body: {}, jar: cust.jar })) === "paused");
      const unfollowed = await asApp(`/api/app/hosts/${maya.handle}/unfollow`, { body: {}, jar: cust.jar });
      check("but can stop following", unfollowed.status === 200 && (unfollowed.json as AppFollowDone).follow === "ended" && (await line()).unfollowedAt !== null);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      check("her page then offers Follow again, as to someone who said no", (await page(maya.handle, cust.jar)).body?.follow === "ended");
      const none = await asApp(`/api/app/hosts/nobody${RUN}/unfollow`, { body: {}, jar: cust.jar });
      check("unfollowing a handle that does not exist is answered exactly the same, to the letter", none.status === 200 && none.text === unfollowed.text, none.text.slice(0, 100));
      const hiddenUnfollow = await asApp(`/api/app/hosts/${hidden.handle}/unfollow`, { body: {}, jar: cust.jar });
      check("and so is unfollowing a hidden host: the answers do not tell which names exist", hiddenUnfollow.status === 200 && hiddenUnfollow.text === none.text);
      const choiceNone = await asApp(`/api/app/hosts/nobody${RUN}/choices`, { body: { tellOnline: false }, jar: cust.jar });
      const choiceHidden = await asApp(`/api/app/hosts/${other.handle}/choices`, { body: { tellOnline: false }, jar: cust.jar });
      check("choices for a name that does not exist and for a host not followed are refused with the same words", choiceNone.status === 400 && choiceNone.text === choiceHidden.text, `${choiceNone.text.slice(0, 80)} / ${choiceHidden.text.slice(0, 80)}`);
      // Blocking her from her page (plans/120, decision 29). Last among these: a block ends what is between the two.
      const offered = (await page(maya.handle, cust.jar)).body?.block;
      check("someone signed in is offered to block her from her page, with the question to ask first", offered?.label === `Block ${maya.displayName}` && offered.sure.startsWith(`You will have no more calls with ${maya.displayName}, and ${maya.displayName} can no longer write to you. Your calls with ${maya.displayName} that are still to come are cancelled as if you had cancelled them yourself`) && offered.yes === "Block" && offered.no === "Not now", JSON.stringify(offered));
      check("someone not signed in is not", (await page(maya.handle)).body?.block === null);
      const blockedNobody = await asApp(`/api/app/hosts/nobody${RUN}/block`, { body: {}, jar: cust.jar });
      const blockedHer = await asApp(`/api/app/hosts/${maya.handle}/block`, { body: {}, jar: cust.jar });
      check("blocking her says what was done", blockedHer.status === 200 && (blockedHer.json as { words?: string }).words?.startsWith("Blocked.") === true, blockedHer.text.slice(0, 120));
      check("and is kept, once", (await db.select({ id: schema.blocks.blockerId }).from(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, maya.id)))).length === 1);
      check("a handle that does not exist is answered exactly the same, to the letter", blockedNobody.status === 200 && blockedNobody.text === blockedHer.text, blockedNobody.text.slice(0, 100));
      const blockedHidden = await asApp(`/api/app/hosts/${hidden.handle}/block`, { body: {}, jar: cust.jar });
      check("and so is a hidden host's handle, and no block is made of her", blockedHidden.status === 200 && blockedHidden.text === blockedHer.text && (await db.select({ id: schema.blocks.blockerId }).from(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, hidden.id)))).length === 0);
      const listed = (await blockedBy(cust.id)).map((one) => one.name);
      check("the list of blocked people names her as her page does, never by her account name", listed.length === 1 && listed[0] === maya.displayName, JSON.stringify(listed));
      check("her page no longer offers to block her", ((await page(maya.handle, cust.jar)).body?.block ?? null) === null);
      check("a browser cannot block through the app's address", refusal(await asBrowser(`/api/app/hosts/${other.handle}/block`, { body: {}, jar: cust.jar })) === "not_the_app");
      check("a step that does not exist is not found", refusal(await asApp(`/api/app/hosts/${maya.handle}/else`, { body: {}, jar: cust.jar })) === "not_found");
      check("a browser cannot follow through the app's address", refusal(await asBrowser(`/api/app/hosts/${maya.handle}/follow`, { body: {}, jar: cust.jar })) === "not_the_app");
    }
  } finally {
    await restoreSwitches();
    const ids = made.length ? made : ["-"];
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    const projectIds = projects.length ? projects : [randomUUID()];
    await db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds));
    await db.delete(schema.projects).where(inArray(schema.projects.id, projectIds));
    await db.delete(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids));
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids)));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `apphosts-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    await db.delete(schema.rateLimit);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
