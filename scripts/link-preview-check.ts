/**
 * Testing tool: the card a chat app makes when a host's link is posted (plans/71-link-preview.md).
 * A host's page is read the way Facebook's, WhatsApp's, X's and Slack's readers name themselves,
 * and the card's tags and its picture are checked; then every kind of page that cannot be shown,
 * a member on a hidden page, a paused host, a locked photo, names the picture cannot draw, and a
 * changed price. Last, what a search engine and an AI reader are handed
 * (plans/165-found-by-google-and-ai.md): the title and the line in the head, the main address, the
 * facts for machines, and the pages that say "do not list".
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
import { and, desc, eq, inArray, isNull, like, or } from "drizzle-orm";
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
/**
 * How the readers of search engines and of AI name themselves (plans/165, rule 12). The framework sends a page's
 * title late to a reader it does not know, and it knows none of the AI readers: each must still get it in the head.
 */
const FINDERS = {
  Googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  Bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  GPTBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  "OAI-SearchBot": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  "ChatGPT-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  ClaudeBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  "Claude-SearchBot": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +searchbot@anthropic.com)",
  "Claude-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  PerplexityBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "Perplexity-User": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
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
/** The page's main address, as its head names it (plans/165, rule 13). */
const mainAddressOf = (html: string) => unescape(html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "");
/** The facts for machines a page carries (plans/165, rule 11), read as a machine reads them; null when the page has none. */
function factsOf(html: string): { "@graph"?: Array<Record<string, unknown>> } & Record<string, unknown> | null {
  const text = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  return text ? JSON.parse(text) : null;
}
/** The description every page has that gives none of its own (src/app/layout.tsx). */
const GENERAL_DESCRIPTION = "Private one-on-one video calls.";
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
  async function host(name: string, displayName: string, options: { photo?: boolean; status?: string; hidden?: boolean; closed?: boolean; about?: string; channel?: string } = {}): Promise<Host> {
    const id = randomUUID();
    const handle = `lp${RUN}${name}`;
    const account = `lp-${name}-${RUN}`;
    await db.insert(schema.user).values({ id, name: displayName, email: emailOf(name), emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York", closedAt: options.closed ? now : null });
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName, pricePer15Cents: 2000, status: options.status ?? "approved", hidden: options.hidden ?? false, languages: ["en"], usConfirmedAt: now, about: options.about ?? "" });
    await db.insert(schema.socialAccounts).values({ userId: id, network: "youtube", nameTyped: account, nameKey: account, url: `https://example.test/youtube/${account}`, code: `connect-${randomUUID().slice(0, 10)}`, codeExpiresAt: new Date(now.getTime() + 86_400_000), confirmedAt: now, providerAccountId: options.channel ?? null });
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
      () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))),
      () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)),
      () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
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

  const page = (handle: string, options: { agent?: string; jar?: Jar } = {}) => send(`/@${handle}`, options);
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
    const title = `${maya.displayName} (YouTube @${maya.account})`;
    const description = `Book a video call with ${maya.displayName}. $20.00 for 15 minutes.`;
    // The page's plain description is the line for search engines (plans/165, rules 7 and 8), no longer the card's
    // sentence. Maya has no open hours here, so it does not invite to book and names no price.
    const foundLine = `${title} on ${APP_NAME}, for private one-on-one video calls.`;
    const publicAddress = `${PUBLIC}/@${maya.handle}`;
    let pictureAddress = "";
    for (const [reader, agent] of Object.entries(READERS)) {
      const reply = await page(maya.handle, { agent });
      const head = headOf(reply.text);
      const tags = tagsOf(head);
      const picture = tags.get("og:image") ?? "";
      pictureAddress ||= picture;
      check(`${reader}: the page opens, and its tab title is as before`, reply.status === 200 && titleOf(head) === `${title} — ${APP_NAME}`, `${reply.status} ${titleOf(reply.text)}`);
      check(`${reader}: the card's title (without " — Connect"), description, kind and site name are in the head`, tags.get("og:title") === title && tags.get("og:description") === description && tags.get("description") === foundLine && tags.get("og:type") === "website" && tags.get("og:site_name") === APP_NAME && tags.get("og:url") === publicAddress, Object.fromEntries(tags));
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
    const bensPicture = await isCardPicture(await pictureAt(bensAddress || `/@${noPhoto.handle}/preview`));
    check("without a photo: the same", bensAddress !== "" && bensPicture.ok, bensPicture.seen);
    check("the address without its code answers the same picture", (await send(`/@${maya.handle}/preview`)).bytes.equals(withPhoto.bytes));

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
        check(`${kind}, read by ${reader}: tells a search engine not to list it, and carries no facts for machines`, /noindex/.test(tagsOf(reply.text).get("robots") ?? "") && factsOf(reply.text) === null, tagsOf(reply.text).get("robots"));
        // Nothing of the host anywhere, whichever tag it might sit in: not her name, not her account, not a price.
        const given = [one?.displayName, one?.account, "for 15 minutes"].filter((fact) => fact && reply.text.includes(fact));
        check(`${kind}, read by ${reader}: a title that names nobody, the site's general description, and nothing of the host in the page`, pageTitle !== "" && tagsOf(reply.text).get("description") === GENERAL_DESCRIPTION && given.length === 0, { title: pageTitle, description: tagsOf(reply.text).get("description"), given });
      }
      const picture = await send(`/@${handle}/preview`);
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
    check("it tells a search engine not to list it, and carries no facts for machines and no main address (plans/165, rule 2)", /noindex/.test(tagsOf(asMember.text).get("robots") ?? "") && factsOf(asMember.text) === null && mainAddressOf(asMember.text) === "", tagsOf(asMember.text).get("robots"));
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
        const answer = await pictureRoute(new Request(`${BASE}/@${one.handle}/preview`), { params: Promise.resolve({ handle: one.handle }) });
        const bytes = Buffer.from(await answer.arrayBuffer());
        const { format, width, height } = answer.status === 200 ? await sharp(bytes).metadata() : { format: undefined, width: undefined, height: undefined };
        check(`${label}: the picture is made, and nothing was fetched from outside`, answer.status === 200 && format === "jpeg" && width === 1200 && height === 630 && asked.length === 0, { status: answer.status, format, asked });
      }
      // That the recording door works: a Korean text handed straight to the drawing tool is caught (and refused, so nothing leaves).
      asked.length = 0;
      console.error = () => undefined;
      await drawPreview({ letter: null, main: null, below: null, price: "$20.00 for 15 minutes", call: "마야" }, null).catch(() => undefined);
      check("the recording door itself: a Korean text given straight to the drawing tool is caught", asked.some((address) => address.includes("fonts.googleapis.com")), asked);
    } finally {
      globalThis.fetch = realFetch;
      console.error = realError;
    }
    for (const [label, one] of [["the Korean name with a photo", korean], ["the Korean name without one", koreanPlain], ["the name with an emoji", emoji]] as const) {
      const reply = await page(one.handle, { agent: READERS.Facebook });
      const tags = tagsOf(headOf(reply.text));
      const picture = await isCardPicture(await pictureAt(tags.get("og:image") ?? `/@${one.handle}/preview`));
      check(`${label}: the text under the picture still has the full name, and the running app makes the picture`, tags.get("og:title") === `${one.displayName} (YouTube @${one.account})` && tags.get("og:description") === `Book a video call with ${one.displayName}. $20.00 for 15 minutes.` && picture.ok, { title: tags.get("og:title"), picture: picture.seen });
    }

    console.log("\n9. Maya changes her price");
    const before = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text));
    await db.update(schema.hostProfiles).set({ pricePer15Cents: 2500 }).where(eq(schema.hostProfiles.userId, maya.id));
    const after = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text));
    check("the description says the new price", after.get("og:description") === `Book a video call with ${maya.displayName}. $25.00 for 15 minutes.` && after.get("twitter:description") === after.get("og:description"), after.get("og:description"));
    check("the picture's code changed, and nothing else in its address", Boolean(after.get("og:image")) && after.get("og:image") !== before.get("og:image") && after.get("og:image")?.split("?")[0] === before.get("og:image")?.split("?")[0], { before: before.get("og:image"), after: after.get("og:image") });
    check("the title did not change", after.get("og:title") === title);

    // Her card names her shortest real call and what it costs (plans/194, part 1). Until here she had saved no
    // calendar, so the lengths a new one starts with stood in: 15 minutes.
    await db
      .insert(schema.hostCalendars)
      .values({ userId: maya.id, timeZone: "America/New_York", lengths: "30,60", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 })
      .onConflictDoUpdate({ target: schema.hostCalendars.userId, set: { lengths: "30,60" } });
    const longer = tagsOf(headOf((await page(maya.handle, { agent: READERS.Facebook })).text));
    check("Maya offers 30 minutes and 1 hour only: the description names the call of 30 minutes and its price, never 15 minutes", longer.get("og:description") === `Book a video call with ${maya.displayName}. $50.00 for 30 minutes.`, longer.get("og:description"));
    check("and the picture's code changed with her shortest length", Boolean(longer.get("og:image")) && longer.get("og:image") !== after.get("og:image"), { after: after.get("og:image"), longer: longer.get("og:image") });

    console.log("\n10. Found by Google and by AI (plans/165): Nora, who can be asked for a call");
    // Pretended: a host with a channel number from her sign-in, open hours every day, two lengths, and payouts ready.
    // Two things outside her decide whether her page invites to book, so they are asked first and said plainly:
    // the app must have Stripe's key (it reads .env.local, as this script does), and requests must not be switched off.
    if (!process.env.STRIPE_SECRET_KEY) throw new Error("Sections 10 to 12 need STRIPE_SECRET_KEY (a test key) in .env.local, for the app and for this script: without it no host \"can be paid\", and no page invites to book.");
    const [siteSwitches] = await db.select({ requestsOff: schema.siteSwitches.requestsOff }).from(schema.siteSwitches);
    if (siteSwitches?.requestsOff) throw new Error("\"No new requests\" is switched on in this database: no page invites to book. Switch it off first.");
    const channel = `UC${randomUUID().replace(/-/g, "").slice(0, 22)}`;
    const about = "I teach beginners how to cook Japanese food at home.\nSushi rice, ingredients, and your first dinner for friends, step by step and at your own speed.";
    const nora = await host("nora", `Nora ${RUN}`, { photo: true, about, channel });
    await db.insert(schema.hostSettings).values({ userId: nora.id, stripeAccountId: `acct_lp${RUN}`, payoutsReady: true, payoutsCheckedAt: now });
    await db.insert(schema.hostCalendars).values({ userId: nora.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: nora.id, weekday, startMinute: 0, endMinute: 1440 })));
    const norasName = `${nora.displayName} (YouTube @${nora.account})`;
    // The whole title: nothing stands after it, not the site's name either.
    const norasTitle = `Talk with ${norasName} one-on-one`;
    const norasStart = `Book a private one-on-one video call with ${norasName} on ${APP_NAME}. $40.00 for 30 minutes. I teach beginners`;
    const norasAddress = `${PUBLIC}/@${nora.handle}`;
    for (const [reader, agent] of Object.entries({ ...FINDERS, "a browser": BROWSER })) {
      const reply = await page(nora.handle, { agent });
      const head = headOf(reply.text);
      const tags = tagsOf(head);
      const line = tags.get("description") ?? "";
      check(`${reader}: the page opens, with the title that invites to book in its head`, reply.status === 200 && titleOf(head) === norasTitle, `${reply.status} head: "${titleOf(head)}" page: "${titleOf(reply.text)}"`);
      check(`${reader}: the line in the head invites, says the price of her first length, begins her about text on one line, and is 160 characters at most`, line.startsWith(norasStart) && !line.includes("\n") && Array.from(line).length <= 160 && line.endsWith("…"), line);
      check(`${reader}: the main address in the head is her page on the public address, and no "do not list"`, mainAddressOf(head) === norasAddress && !tags.has("robots"), { main: mainAddressOf(head), robots: tags.get("robots") });
      check(`${reader}: the card keeps its own title and sentence`, tags.get("og:title") === norasName && tags.get("og:description") === `Book a video call with ${nora.displayName}. $20.00 for 15 minutes.` && tags.get("twitter:title") === norasName, { title: tags.get("og:title"), description: tags.get("og:description") });
    }
    const norasPage = await page(nora.handle, { agent: FINDERS.GPTBot });
    const [profilePage, service] = factsOf(norasPage.text)?.["@graph"] ?? [];
    const person = (profilePage?.mainEntity ?? {}) as Record<string, unknown>;
    check("the facts: a profile page about one person, named as on the page, with her account's name as her other name", profilePage?.["@type"] === "ProfilePage" && profilePage?.url === norasAddress && person["@type"] === "Person" && person.name === nora.displayName && JSON.stringify(person.alternateName) === JSON.stringify([nora.account]) && person.url === norasAddress, person);
    check("the facts: her about text on one line, and her photo at a full address on the public address", person.description === about.replace("\n", " ") && typeof person.image === "string" && person.image.startsWith(`${PUBLIC}/host-photos/`), { description: person.description, image: person.image });
    check("the facts: \"the same as\" her channel's lasting address, not the address with her name in it", JSON.stringify(person.sameAs) === JSON.stringify([`https://www.youtube.com/channel/${channel}`]), person.sameAs);
    check("the facts: the service is given by that person, with one offer for each length and the sum her page shows", service?.["@type"] === "Service" && service?.name === `One-on-one video call with ${nora.displayName}` && JSON.stringify(service?.provider) === JSON.stringify({ "@id": person["@id"] }) && JSON.stringify(service?.offers) === JSON.stringify([{ "@type": "Offer", name: "15 minutes", price: "20.00", priceCurrency: "USD", url: norasAddress }, { "@type": "Offer", name: "30 minutes", price: "40.00", priceCurrency: "USD", url: norasAddress }]), service);
    check("the facts name nothing the page keeps back: no rating, no language, no time, no number of ours", !/aggregateRating|knowsLanguage|availab|startDate/i.test(JSON.stringify([profilePage, service])) && !JSON.stringify([profilePage, service]).includes(nora.id));
    // The link itself leads to the channel's lasting address too: a name on YouTube can pass to someone else, and "this is me" must not point there.
    check("her account link under her name leads to her channel's lasting address, says \"this is me\", no longer asks not to be followed, and still shows her account's name", new RegExp(`<a href="https://www\\.youtube\\.com/channel/${channel}"[^>]*rel="me noopener noreferrer"[^>]*>YouTube @${nora.account}</a>`).test(norasPage.text) && !norasPage.text.includes(`href="https://example.test/youtube/${nora.account}"`), norasPage.text.match(/<a href="[^"]*"[^>]*rel="me[^>]*>[^<]*/)?.[0]);
    /** The rows of the lengths a stranger chooses from, as the page shows them: "15 minutes $20.00". Empty when the page shows none. */
    const lengthRows = (html: string) => [...(html.match(/<div[^>]*data-lengths="ask"[\s\S]*?<\/div><\/div>/)?.[0] ?? "").matchAll(/<span>([^<]*)<\/span><span[^>]*>([^<]*)<\/span>/g)].map((row) => `${row[1]} ${unescape(row[2])}`);
    check("the page shows the same lengths at the same sums as the facts", JSON.stringify(lengthRows(norasPage.text)) === JSON.stringify(["15 minutes $20.00", "30 minutes $40.00"]), lengthRows(norasPage.text));
    const withLength = await page(`${nora.handle}?length=15&start=${encodeURIComponent(new Date(now.getTime() + 3 * 86_400_000).toISOString())}`, { agent: FINDERS.Googlebot });
    check("opened with a chosen length and time: the same main address, the same title, and the line still names her first length", mainAddressOf(headOf(withLength.text)) === norasAddress && titleOf(headOf(withLength.text)) === norasTitle && (tagsOf(headOf(withLength.text)).get("description") ?? "").startsWith(norasStart), { main: mainAddressOf(headOf(withLength.text)), line: tagsOf(headOf(withLength.text)).get("description") });

    console.log("\n11. \"Book\" is said only when her page offers it (plans/165, rules 8 and 9)");
    const plain = (reply: Reply) => {
      const [itsPage, itsService] = factsOf(reply.text)?.["@graph"] ?? [];
      return { title: titleOf(headOf(reply.text)), line: tagsOf(headOf(reply.text)).get("description") ?? "", person: (itsPage?.mainEntity as Record<string, unknown> | undefined)?.name, service: itsService?.["@type"], offers: itsService?.offers, lengthsShown: lengthRows(reply.text).length > 0 };
    };
    // The person and the service stay in the facts; only the offers go.
    const noInvitation = (seen: ReturnType<typeof plain>) => seen.title === `${norasName} — ${APP_NAME}` && seen.line.startsWith(`${norasName} on ${APP_NAME}, for private one-on-one video calls. I teach beginners`) && seen.person === nora.displayName && seen.service === "Service" && seen.offers === undefined && !seen.line.includes("$");
    // Someone she has blocked, signed in: the page shows him no lengths, and neither do the title, the line or the facts.
    await db.insert(schema.blocks).values({ blockerId: nora.id, blockedId: member.id });
    const blockedSees = plain(await page(nora.handle, { jar: member.jar }));
    check("someone she has blocked: no lengths on the page, no invitation in the title or the line, no offers in the facts", noInvitation(blockedSees) && !blockedSees.lengthsShown, blockedSees);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, nora.id));
    await db.update(schema.hostSettings).set({ payoutsReady: false }).where(eq(schema.hostSettings.userId, nora.id));
    check("she cannot be paid yet: no invitation, no offers", noInvitation(plain(await page(nora.handle, { agent: FINDERS.GPTBot }))), plain(await page(nora.handle, { agent: FINDERS.GPTBot })));
    await db.update(schema.hostSettings).set({ payoutsReady: true }).where(eq(schema.hostSettings.userId, nora.id));
    await db.update(schema.weeklyHours).set({ membersOnly: true }).where(eq(schema.weeklyHours.hostId, nora.id));
    check("all her hours are for her members: no invitation, no offers", noInvitation(plain(await page(nora.handle, { agent: FINDERS.GPTBot }))), plain(await page(nora.handle, { agent: FINDERS.GPTBot })));
    await db.update(schema.weeklyHours).set({ membersOnly: false }).where(eq(schema.weeklyHours.hostId, nora.id));
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, nora.id));
    const pausedNora = await page(nora.handle, { agent: FINDERS.GPTBot });
    check("her account is paused: the page still opens with no invitation and no offers, and with no mark of its own (rule 3)", pausedNora.status === 200 && noInvitation(plain(pausedNora)) && !tagsOf(pausedNora.text).has("robots") && mainAddressOf(headOf(pausedNora.text)) === norasAddress, { ...plain(pausedNora), robots: tagsOf(pausedNora.text).get("robots") });
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, nora.id));
    check("afterwards the invitation is back", plain(await page(nora.handle, { agent: FINDERS.GPTBot })).title === norasTitle);

    console.log("\n12. The pages around her page (plans/165, rules 15 and 19)");
    const results = await send(`/search?q=${encodeURIComponent(nora.account)}`, { agent: FINDERS.Googlebot });
    check("a list of search results finds her and says \"do not list\"", results.status === 200 && results.text.includes(nora.displayName) && /noindex/.test(tagsOf(results.text).get("robots") ?? ""), tagsOf(results.text).get("robots"));
    check("the empty search page does not", !(tagsOf((await send("/search", { agent: FINDERS.Googlebot })).text).has("robots")));
    const front = factsOf((await send("/", { agent: FINDERS.GPTBot })).text);
    check("the home page says what the site is, for machines", front?.["@type"] === "WebSite" && front?.name === APP_NAME && front?.url === PUBLIC && front?.description === "Book a private one-on-one video call with a creator.", front);

    console.log("\n13. The list of pages and the robots file (plans/165, rules 1 and 16 to 18)");
    /** The addresses the list names, in its order. */
    const listed = async (options: { jar?: Jar } = {}) => {
      const reply = await send("/sitemap.xml", { agent: FINDERS.Googlebot, ...options });
      // An answer that failed has no addresses in it, and would pass every "she is not in the list".
      if (reply.status !== 200) check("the list answers", false, `${reply.status} ${reply.text.slice(0, 120)}`);
      return { reply, addresses: [...reply.text.matchAll(/<loc>([^<]*)<\/loc>/g)].map((one) => unescape(one[1])) };
    };
    const isHostPage = (address: string) => address.startsWith(`${PUBLIC}/@`) && /^[^/?#]+$/.test(address.slice(`${PUBLIC}/@`.length));
    const ours = (addresses: string[]) => addresses.filter((address) => address.startsWith(`${PUBLIC}/@lp${RUN}`));
    const list = await listed();
    // The framework sends its own line for such a file: "public, max-age=0, must-revalidate". A copy may be stored, and must be asked for anew before every use.
    check("the list answers as XML, and no copy of it may be used without asking again", list.reply.status === 200 && /xml/.test(list.reply.type) && (/no-store/.test(list.reply.cache) || (/max-age=0/.test(list.reply.cache) && /must-revalidate/.test(list.reply.cache) && !/s-maxage|stale-/.test(list.reply.cache))), { status: list.reply.status, type: list.reply.type, cache: list.reply.cache });
    check("it begins with the home page and the page for creators", list.addresses[0] === PUBLIC && list.addresses[1] === `${PUBLIC}/creators`, list.addresses.slice(0, 2));
    // The page's address until 28 December 2026: it, its link card's picture and its pictures lead on for good (next.config.ts).
    for (const [old, now] of [["/become-a-host", "/creators"], ["/become-a-host/preview", "/creators/preview"], ["/become-a-host/week.png", "/creators/week.png"]]) {
      const answer = await fetch(`${BASE}${old}`, { redirect: "manual" });
      const to = answer.headers.get("location");
      check(`the old address ${old} leads on to ${now}, for good`, answer.status === 308 && to !== null && new URL(to, BASE).origin === new URL(BASE).origin && new URL(to, BASE).pathname === now, { status: answer.status, to });
      check(`${now} answers`, (await send(now)).status === 200);
    }
    check("it names Maya and Nora, by their pages' main addresses", list.addresses.includes(`${PUBLIC}/@${maya.handle}`) && list.addresses.includes(norasAddress), ours(list.addresses));
    // Said once more here, apart from the app's own rule: approved, not hidden, the account neither closed nor paused.
    const open = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId)).where(and(like(schema.hostProfiles.handle, `lp${RUN}%`), eq(schema.hostProfiles.status, "approved"), eq(schema.hostProfiles.hidden, false), isNull(schema.user.closedAt), isNull(schema.user.pausedAt)));
    check("of this run's hosts it names every one whose page is open to all, and no other", open.length >= 2 && JSON.stringify(ours(list.addresses).sort()) === JSON.stringify(open.map((one) => `${PUBLIC}/@${one.handle}`).sort()), { listed: ours(list.addresses), open: open.map((one) => one.handle) });
    const mustNot = cannot.flatMap(([kind, one]) => (one ? [[kind, `${PUBLIC}/@${one.handle}`]] : []));
    check("and none of the five whose page cannot be shown: the hidden one, the two not approved, the suspended one, the closed account", mustNot.length === 5 && mustNot.every(([, address]) => !list.addresses.includes(address)), mustNot.filter(([, address]) => list.addresses.includes(address)));
    check("every address in it is the home page, \"Become a host\" or a host's page, and none is named twice", list.addresses.every((address, at) => at < 2 || isHostPage(address)) && new Set(list.addresses).size === list.addresses.length, list.addresses.filter((address, at) => at >= 2 && !isHostPage(address)).slice(0, 5));
    check("it gives no dates and no ranks: we hold none that would be true", !/<lastmod>|<priority>|<changefreq>/.test(list.reply.text));
    // The list is for readers who are not signed in: who asks changes nothing, not even a block (Maya blocks the member here).
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: member.id });
    check("someone signed in, whom Maya has blocked, is handed the same list", JSON.stringify((await listed({ jar: member.jar })).addresses) === JSON.stringify(list.addresses));
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, maya.id));
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, nora.id));
    const afterHiding = (await listed()).addresses;
    check("Nora hides her page: she is gone from the very next list, and Maya is still in it", !afterHiding.includes(norasAddress) && afterHiding.includes(`${PUBLIC}/@${maya.handle}`), ours(afterHiding));
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, nora.id));
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, nora.id));
    const whilePaused = (await listed()).addresses;
    check("her account is paused: not in the list either, and Maya still is (rule 3)", !whilePaused.includes(norasAddress) && whilePaused.includes(`${PUBLIC}/@${maya.handle}`), ours(whilePaused));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, nora.id));
    check("afterwards she is back", ours((await listed()).addresses).includes(norasAddress));
    // The same people our own search finds, for someone who is not signed in.
    /** The handles our search answers with; "failed" when it did not answer, which must never read as "nobody found". */
    const found = async (typed: string) => {
      const reply = await send(`/api/search?q=${encodeURIComponent(typed)}`);
      return reply.status === 200 ? (JSON.parse(reply.text) as { hosts: Array<{ handle: string }> }).hosts.map((one) => one.handle).join(" ") : "failed";
    };
    const searched = { maya: await found(maya.account), nora: await found(nora.account), hidden: await found(cannot[1][1]!.account), closed: await found(cannot[5][1]!.account) };
    check("our own search finds the two listed, each by her own handle, and not the hidden one or the closed account", searched.maya === maya.handle && searched.nora === nora.handle && searched.hidden === "" && searched.closed === "", searched);

    const robots = await send("/robots.txt", { agent: FINDERS.GPTBot });
    const lines = robots.text.split("\n").map((line) => line.trim()).filter(Boolean);
    check("the robots file: everyone may read the pages, nobody need read /api/, and here is the list of pages", robots.status === 200 && robots.type.startsWith("text/plain") && JSON.stringify(lines) === JSON.stringify(["User-Agent: *", "Allow: /", "Disallow: /api/", `Sitemap: ${PUBLIC}/sitemap.xml`]), lines);
    check("nobody is named in it: AI readers of every kind are let in (rule 18)", lines.filter((line) => /^user-agent:/i.test(line)).length === 1);
    check("a host's photo and her card's picture are not under /api/", !new URL(pictureAddress).pathname.startsWith("/api/") && !new URL(String(person.image)).pathname.startsWith("/api/"), { pictureAddress, photo: person.image });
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
