/**
 * Testing tool: the card a chat app makes when a host's link is posted (plans/71-link-preview.md).
 * A host's page is read the way Facebook's, WhatsApp's, X's and Slack's readers name themselves,
 * and the card's tags and its picture are checked; then every kind of page that cannot be shown,
 * a member on a hidden page, a paused host, a locked photo, names the picture cannot draw, and a
 * changed price.
 *
 * What is real and what is pretended:
 *   real       every page and every picture, fetched from the running app; the member's sign-up
 *              and confirmation link; the picture's drawing for the names that cannot be drawn,
 *              called here with the network's door replaced by one that records and refuses.
 *   pretended  the hosts (profile, confirmed account, photo, approval) and the membership, each
 *              written straight to the database; the welcome step's tick boxes.
 *
 * It needs the app running on the SAME database and with the same PUBLIC_APP_URL and
 * BETTER_AUTH_URL as this script (both read .env.local; a value given on the command line wins,
 * so give it to both). It only runs on a scratch database of your own, named on the command
 * line: it refuses the database of .env.local, which other sessions share, an address without a
 * database's name, and a run where .env.local's own database cannot be read. It makes its own
 * people (emails starting "linkpreview-") and removes them, also those of an earlier run that was
 * stopped. Give PUBLIC_APP_URL an address that is not the app's own, as below: only then does a
 * card that pointed at the app's own address fail.
 *
 * Usage (the same two values for the app and for this script):
 *   DATABASE_URL=postgres://localhost/<scratch> PUBLIC_APP_URL=https://connect.example npx next dev -p 3271
 *   DATABASE_URL=postgres://localhost/<scratch> PUBLIC_APP_URL=https://connect.example npx tsx scripts/link-preview-check.ts --app=http://localhost:3271
 */
import { config } from "dotenv";
// The database named on the command line, read before .env.local is: that file's own one is never used here.
const GIVEN_DATABASE = process.env.DATABASE_URL;
const SHARED_DATABASE = config({ path: ".env.local", quiet: true }).parsed?.DATABASE_URL;

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import sharp from "sharp";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
/**
 * The site's public address as the plan states it, written out here on its own and not taken from the app's code:
 * PUBLIC_APP_URL first, the sign-in address when that is not set, and "localhost" when neither is.
 */
const PUBLIC = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");

/** How each app's reader names itself when it fetches a page. */
const READERS = {
  Facebook: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  WhatsApp: "WhatsApp/2.23.20.0",
  X: "Twitterbot/1.0",
  Slack: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
} as const;
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; bytes: Buffer; text: string; type: string; cache: string };

const unescape = (text: string) => text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** One request to the app. `agent`: how the reader names itself. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { agent?: string; json?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "user-agent": options.agent ?? BROWSER };
  if (options.json !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.json !== undefined ? "POST" : "GET", headers, body: options.json !== undefined ? JSON.stringify(options.json) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const type = response.headers.get("content-type") ?? "";
  const bytes = Buffer.from(await response.arrayBuffer());
  return { status: response.status, bytes, text: type.startsWith("image/") ? "" : bytes.toString("utf8"), type, cache: response.headers.get("cache-control") ?? "" };
}

/** The part of a page a preview reader looks at. */
const headOf = (html: string) => html.slice(0, Math.max(0, html.indexOf("</head>")));
const titleOf = (html: string) => unescape(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
/** The tags of a card in a piece of a page, by name: "og:title", "twitter:card", "description". A name given twice keeps its first value. */
function tagsOf(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/g)) {
    const name = tag.match(/\s(?:property|name)="([^"]*)"/)?.[1];
    const content = tag.match(/\scontent="([^"]*)"/)?.[1];
    if (name && content !== undefined && !tags.has(name)) tags.set(name, unescape(content));
  }
  return tags;
}
/** The description every page has that gives none of its own (src/app/layout.tsx). */
const GENERAL_DESCRIPTION = "Private one-to-one video calls.";
/** Whether anything of a card is anywhere in a page: in its head, in its body, or in what the page hands its own script. */
const hasCard = (html: string) => /(?<![a-z])(?:og|twitter):[a-z]/i.test(html);

async function main() {
  const databaseName = (address: string | undefined) => {
    try {
      return new URL(address ?? "").pathname;
    } catch {
      return "";
    }
  };
  // Both names must be there to compare: an address without a database's name could lead anywhere, and without
  // .env.local's own nobody can say which database is the shared one.
  const [given, shared] = [databaseName(GIVEN_DATABASE), databaseName(SHARED_DATABASE)];
  if (given.length < 2 || shared.length < 2 || given === shared) {
    throw new Error("Name a scratch database of your own on the command line (DATABASE_URL=postgres://localhost/<its name> before the command). This script does not run on the database of .env.local, which other sessions share, and not when that file's database cannot be read.");
  }
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { drawPreview } = await import("../src/lib/profiles/preview-picture");
  const { GET: pictureRoute } = await import("../src/app/h/[handle]/preview/route");

  const up = await send("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const now = new Date();
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const emailOf = (name: string) => `linkpreview-${RUN}-${name}@example.test`;
  /** A made-up photo, as Connect keeps one: a square JPEG. */
  const photoBytes = await sharp({ create: { width: 256, height: 256, channels: 3, background: "#0ea5e9" } }).jpeg().toBuffer();

  type Host = { id: string; handle: string; displayName: string; account: string };
  /** Pretended: a host whose page is approved, with one confirmed YouTube account, and a photo when asked. */
  async function host(name: string, displayName: string, options: { photo?: boolean; status?: string; hidden?: boolean; closed?: boolean } = {}): Promise<Host> {
    const id = randomUUID();
    const handle = `lp${RUN}${name}`;
    const account = `lp-${name}-${RUN}`;
    await db.insert(schema.user).values({ id, name: displayName, email: emailOf(name), emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York", closedAt: options.closed ? now : null });
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName, pricePer15Cents: 2000, status: options.status ?? "approved", hidden: options.hidden ?? false, languages: ["en"], usConfirmedAt: now });
    await db.insert(schema.socialAccounts).values({ userId: id, network: "youtube", nameTyped: account, nameKey: account, url: `https://example.test/youtube/${account}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: new Date(now.getTime() + 86_400_000), confirmedAt: now });
    if (options.photo) await givePhoto(id);
    return { id, handle, displayName, account };
  }
  const givePhoto = (userId: string) => db.insert(schema.hostPhotos).values({ userId, network: "upload", width: 256, height: 256, byteLength: photoBytes.length, sha256: randomUUID(), bytes: photoBytes, takenAt: now, checkedBy: "linkpreview", rulesVersion: "linkpreview" });

  /** Signs up the way the form does and opens the link in the confirmation email. The welcome step's tick boxes are pretended. */
  async function signUp(name: string): Promise<{ id: string; jar: Jar }> {
    const person = { name: `Preview ${name} ${RUN}`, email: emailOf(name), password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { json: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" }, jar: person.jar });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await send(link, { jar: person.jar });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    return { id: row.id, jar: person.jar };
  }

  /** Removes everything this script ever made: the people whose email starts "linkpreview-", and all that hangs on them. */
  async function wipe() {
    const ids = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "linkpreview-%@example.test"))).map((row) => row.id);
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, "linkpreview-%@example.test"));
    if (ids.length === 0) return;
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids))),
      () => db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids)),
      () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => db.delete(schema.session).where(inArray(schema.session.userId, ids)),
      () => db.delete(schema.account).where(inArray(schema.account.userId, ids)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    // A step that fails is a failed check: what it should have removed may still be there.
    for (const step of steps) await step().catch((error) => check("clean-up: each step could remove what it is for", false, error instanceof Error ? error.message.split("\n")[0] : String(error)));
  }

  const page = (handle: string, options: { agent?: string; jar?: Jar } = {}) => send(`/h/${handle}`, options);
  /** The picture at an address a page named, fetched from the running app (which may sit on another address than the public one). */
  const pictureAt = (address: string, options: { jar?: Jar } = {}) => send(address.replace(/^https?:\/\/[^/]+/, ""), options);
  const isCardPicture = async (reply: Reply) => {
    const { format, width, height } = reply.status === 200 && reply.type === "image/jpeg" ? await sharp(reply.bytes).metadata() : { format: undefined, width: undefined, height: undefined };
    return { ok: format === "jpeg" && width === 1200 && height === 630 && reply.bytes.length < 300_000 && reply.cache === "private, max-age=300", seen: { status: reply.status, type: reply.type, format, width, height, bytes: reply.bytes.length, cache: reply.cache } };
  };
  const isNotFound = (reply: Reply) => reply.status === 404 && reply.cache === "no-store" && reply.text === "Not found.";

  await wipe();
  try {
    console.log(`\n(The app at ${BASE}. The site's public address: ${PUBLIC}.${process.env.PUBLIC_APP_URL ? "" : " PUBLIC_APP_URL is not set, so another address stands in for it."}${PUBLIC === BASE ? " It is the app's own address here: a card that pointed at the app's own address by mistake would pass." : ""})`);

    console.log("\n1. Maya's page, as each app's reader names itself");
    const maya = await host("maya", `Maya ${RUN}`, { photo: true });
    const title = `YouTube @${maya.account} (${maya.displayName})`;
    const description = `Book a video call with ${maya.displayName}. $20.00 per 15 minutes.`;
    const publicAddress = `${PUBLIC}/h/${maya.handle}`;
    let pictureAddress = "";
    for (const [reader, agent] of Object.entries(READERS)) {
      const reply = await page(maya.handle, { agent });
      const head = headOf(reply.text);
      const tags = tagsOf(head);
      const picture = tags.get("og:image") ?? "";
      pictureAddress ||= picture;
      check(`${reader}: the page opens, and its tab title is as before`, reply.status === 200 && titleOf(head) === `${title} — ${APP_NAME}`, `${reply.status} ${titleOf(reply.text)}`);
      check(`${reader}: the card's title (without " — Connect"), description, kind and site name are in the head`, tags.get("og:title") === title && tags.get("og:description") === description && tags.get("description") === description && tags.get("og:type") === "website" && tags.get("og:site_name") === APP_NAME && tags.get("og:url") === publicAddress, Object.fromEntries(tags));
      check(`${reader}: the picture's address is a full one on the public address, with its size and a describing line`, /^https?:\/\//.test(picture) && picture.startsWith(`${publicAddress}/preview?v=`) && /^[0-9a-f]{12}$/.test(picture.slice(`${publicAddress}/preview?v=`.length)) && tags.get("og:image:width") === "1200" && tags.get("og:image:height") === "630" && tags.get("og:image:alt") === `${title}. ${description}`, { picture, width: tags.get("og:image:width"), height: tags.get("og:image:height"), alt: tags.get("og:image:alt") });
      check(`${reader}: the large card for X, with the same title, description and picture`, tags.get("twitter:card") === "summary_large_image" && tags.get("twitter:title") === title && tags.get("twitter:description") === description && tags.get("twitter:image") === picture, Object.fromEntries([...tags].filter(([name]) => name.startsWith("twitter:"))));
      if (reader === "WhatsApp") {
        const lastTag = Math.max(...[...reply.text.matchAll(/<meta\b[^>]*(?:property|name)="(?:og|twitter):[^>]*>/g)].map((found) => (found.index ?? 0) + found[0].length), 0);
        check("WhatsApp: the tags lie within the first 300 kilobytes of the page", lastTag > 0 && Buffer.byteLength(reply.text.slice(0, lastTag)) < 300_000, lastTag);
      }
    }
    if (!pictureAddress) throw new Error("Maya's page names no picture, so nothing more can be checked.");
    check("the same picture address for every reader", pictureAddress !== "" && (await Promise.all(Object.values(READERS).map(async (agent) => tagsOf(headOf((await page(maya.handle, { agent })).text)).get("og:image")))).every((one) => one === pictureAddress));

    console.log("\n2. The picture");
    const noPhoto = await host("ben", `Ben ${RUN}`);
    const withPhoto = await pictureAt(pictureAddress);
    const mayaPicture = await isCardPicture(withPhoto);
    check("with a photo: 200, a JPEG of 1200 by 630 under 300 kilobytes, kept by a browser for five minutes at most", mayaPicture.ok, mayaPicture.seen);
    const bensAddress = tagsOf(headOf((await page(noPhoto.handle, { agent: READERS.Facebook })).text)).get("og:image") ?? "";
    const bensPicture = await isCardPicture(await pictureAt(bensAddress || `/h/${noPhoto.handle}/preview`));
    check("without a photo: the same", bensAddress !== "" && bensPicture.ok, bensPicture.seen);
    check("the address without its code answers the same picture", (await send(`/h/${maya.handle}/preview`)).bytes.equals(withPhoto.bytes));

    console.log("\n3. A page that cannot be shown");
    const cannot: Array<[string, Host | null]> = [
      ["unknown", null],
      ["hidden", await host("hidden", `Hidden ${RUN}`, { hidden: true, photo: true })],
      ["waiting", await host("waiting", `Waiting ${RUN}`, { status: "pending" })],
      ["declined", await host("declined", `Declined ${RUN}`, { status: "declined" })],
      ["suspended", await host("suspended", `Suspended ${RUN}`, { status: "suspended", photo: true })],
      ["closed", await host("closed", `Closed ${RUN}`, { closed: true, photo: true })],
    ];
    const titles = new Set<string>();
    const answers = new Set<string>();
    for (const [kind, one] of cannot) {
      const handle = one?.handle ?? `lp${RUN}nobody`;
      for (const [reader, agent] of [["Facebook's reader", READERS.Facebook], ["a browser", BROWSER]] as const) {
        const reply = await page(handle, { agent });
        const pageTitle = titleOf(reply.text);
        titles.add(`${reader}: ${pageTitle}`);
        check(`${kind}, read by ${reader}: not found, and nothing of a card anywhere in the page`, reply.status === 404 && !hasCard(reply.text), `${reply.status} ${pageTitle} ${reply.text.match(/.{0,40}(?<![a-z])(?:og|twitter):[a-z].{0,40}/i)?.[0] ?? ""}`);
        // Nothing of the host anywhere, whichever tag it might sit in: not her name, not her account, not a price.
        const given = [one?.displayName, one?.account, "per 15 minutes"].filter((fact) => fact && reply.text.includes(fact));
        check(`${kind}, read by ${reader}: a title that names nobody, the site's general description, and nothing of the host in the page`, pageTitle !== "" && tagsOf(reply.text).get("description") === GENERAL_DESCRIPTION && given.length === 0, { title: pageTitle, description: tagsOf(reply.text).get("description"), given });
      }
      const picture = await send(`/h/${handle}/preview`);
      answers.add(`${picture.status} ${picture.cache} ${picture.type} ${picture.text}`);
      check(`${kind}: the picture's address answers the plain "Not found.", never to be kept`, isNotFound(picture), { status: picture.status, cache: picture.cache, text: picture.text.slice(0, 80) });
    }
    check("all six look the same: one title for each of the two readers, one answer for the picture", titles.size === 2 && answers.size === 1, { titles: [...titles], answers: [...answers] });

    console.log("\n4. Maya hides her page");
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
    check("the very next request for the picture is \"Not found.\"", isNotFound(await pictureAt(pictureAddress)));
    check("and her page carries no card", !hasCard((await page(maya.handle, { agent: READERS.WhatsApp })).text));

    console.log("\n5. A member signed in on the hidden page");
    const member = await signUp("member");
    await db.insert(schema.memberships).values({ hostId: maya.id, customerId: member.id, status: "active", since: now });
    const asMember = await page(maya.handle, { jar: member.jar });
    check("the page opens for her, under the host's typed name", asMember.status === 200 && titleOf(asMember.text) === `${maya.displayName} — ${APP_NAME}`, `${asMember.status} ${titleOf(asMember.text)}`);
    check("nothing of a card anywhere in the page", !hasCard(asMember.text), asMember.text.match(/.{0,40}(?<![a-z])(?:og|twitter):[a-z].{0,40}/i)?.[0] ?? "");
    check("its description is the site's general one, as before: not her name and price", tagsOf(asMember.text).get("description") === GENERAL_DESCRIPTION, tagsOf(asMember.text).get("description"));
    check("the picture's address says \"Not found.\" to her too", isNotFound(await pictureAt(pictureAddress, { jar: member.jar })));
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, maya.id));
    const shownAgain = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text)).get("og:image");
    check("shown again: the same card as before", shownAgain === pictureAddress && (await pictureAt(pictureAddress)).bytes.equals(withPhoto.bytes), shownAgain);

    console.log("\n6. A paused host, and a host with no open hours: the ordinary card");
    const quiet = await page(maya.handle, { agent: READERS.Facebook });
    check("a host with no open hours: her page says she is not taking calls, and carries the whole card", quiet.text.includes("is not taking calls at the moment") && tagsOf(headOf(quiet.text)).get("og:image") === pictureAddress && tagsOf(headOf(quiet.text)).get("og:description") === description);
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, maya.id));
    const paused = await page(maya.handle, { agent: READERS.Facebook });
    check("paused: the same tags, word for word", paused.status === 200 && JSON.stringify([...tagsOf(headOf(paused.text))]) === JSON.stringify([...tagsOf(headOf(quiet.text))]), [...tagsOf(headOf(paused.text))]);
    check("paused: the same picture, byte for byte", (await pictureAt(pictureAddress)).bytes.equals(withPhoto.bytes));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, maya.id));

    console.log("\n7. A locked photo");
    await db.update(schema.hostPhotos).set({ lockedAt: now }).where(eq(schema.hostPhotos.userId, maya.id));
    const lockedAddress = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text)).get("og:image") ?? "";
    const locked = await pictureAt(lockedAddress || pictureAddress);
    check("the picture's code changed with the photo, and the card is still made", lockedAddress !== "" && lockedAddress !== pictureAddress && (await isCardPicture(locked)).ok, lockedAddress);
    check("the old address no longer shows the photo either", (await pictureAt(pictureAddress)).bytes.equals(locked.bytes));
    await db.delete(schema.hostPhotos).where(eq(schema.hostPhotos.userId, maya.id));
    const withLetter = await pictureAt(lockedAddress || pictureAddress);
    check("it is the card with the letter: the same picture as with no photo at all, and not the one with the photo", withLetter.bytes.equals(locked.bytes) && !locked.bytes.equals(withPhoto.bytes));
    await givePhoto(maya.id);
    const newAddress = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text)).get("og:image") ?? "";
    check("a new photo: a new code, and the picture shows a photo again", newAddress !== "" && newAddress !== lockedAddress && newAddress !== pictureAddress && (await pictureAt(newAddress || pictureAddress)).bytes.equals(withPhoto.bytes), newAddress);

    console.log("\n8. Names the picture cannot draw: nobody outside is asked");
    const korean = await host("kphoto", "마야", { photo: true });
    const koreanPlain = await host("kplain", "마야");
    const emoji = await host("emoji", "Maya ✨");
    // The network's door, replaced by one that records and refuses. The drawing tool's own built-in parts ("data:") are let through.
    const realFetch = globalThis.fetch;
    const realError = console.error;
    const asked: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const address = String(input instanceof Request ? input.url : input);
      if (address.startsWith("data:")) return realFetch(input, init);
      asked.push(address);
      throw new Error("The network is blocked here.");
    }) as typeof fetch;
    try {
      for (const [label, one] of [["a Korean name with a photo", korean], ["a Korean name without a photo", koreanPlain], ["a name with an emoji", emoji]] as const) {
        asked.length = 0;
        const answer = await pictureRoute(new Request(`${BASE}/h/${one.handle}/preview`), { params: Promise.resolve({ handle: one.handle }) });
        const bytes = Buffer.from(await answer.arrayBuffer());
        const { format, width, height } = answer.status === 200 ? await sharp(bytes).metadata() : { format: undefined, width: undefined, height: undefined };
        check(`${label}: the picture is made, and nothing was fetched from outside`, answer.status === 200 && format === "jpeg" && width === 1200 && height === 630 && asked.length === 0, { status: answer.status, format, asked });
      }
      // That the recording door works: a Korean text handed straight to the drawing tool is caught (and refused, so nothing leaves).
      asked.length = 0;
      console.error = () => undefined;
      await drawPreview({ letter: null, main: null, below: null, price: "$20.00 per 15 minutes", call: "마야" }, null).catch(() => undefined);
      check("the recording door itself: a Korean text given straight to the drawing tool is caught", asked.some((address) => address.includes("fonts.googleapis.com")), asked);
    } finally {
      globalThis.fetch = realFetch;
      console.error = realError;
    }
    for (const [label, one] of [["the Korean name with a photo", korean], ["the Korean name without one", koreanPlain], ["the name with an emoji", emoji]] as const) {
      const reply = await page(one.handle, { agent: READERS.Facebook });
      const tags = tagsOf(headOf(reply.text));
      const picture = await isCardPicture(await pictureAt(tags.get("og:image") ?? `/h/${one.handle}/preview`));
      check(`${label}: the text under the picture still has the full name, and the running app makes the picture`, tags.get("og:title") === `YouTube @${one.account} (${one.displayName})` && tags.get("og:description") === `Book a video call with ${one.displayName}. $20.00 per 15 minutes.` && picture.ok, { title: tags.get("og:title"), picture: picture.seen });
    }

    console.log("\n9. Maya changes her price");
    const before = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text));
    await db.update(schema.hostProfiles).set({ pricePer15Cents: 2500 }).where(eq(schema.hostProfiles.userId, maya.id));
    const after = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text));
    check("the description says the new price", after.get("og:description") === `Book a video call with ${maya.displayName}. $25.00 per 15 minutes.` && after.get("twitter:description") === after.get("og:description"), after.get("og:description"));
    check("the picture's code changed, and nothing else in its address", Boolean(after.get("og:image")) && after.get("og:image") !== before.get("og:image") && after.get("og:image")?.split("?")[0] === before.get("og:image")?.split("?")[0], { before: before.get("og:image"), after: after.get("og:image") });
    check("the title did not change", after.get("og:title") === title);
  } finally {
    await wipe();
  }
  const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "linkpreview-%@example.test"));
  check("nothing of this run is left behind", left.length === 0, left.length);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
