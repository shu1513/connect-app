/**
 * Testing tool: the home page and "Past calls" (plans/36), what a host sees on the home page
 * (plans/38), what the calendar is handed (plans/43) and the home page in order (plans/69, part 2: the card only
 * for an urgent call, requests newest first, a person's own requests on the calendar, member time, the rating on
 * "Past calls", the email about new requests that waits), read from the running app the way a browser gets them,
 * against the local database.
 *
 * What is real and what is pretended:
 *   real       sign-up and the confirmation link (so each person has a real login), and every
 *              page, fetched with that person's login.
 *   pretended  the two tick boxes of the welcome step; the hosts, calls, follows, projects, posts
 *              and pictures, which are written straight to the database.
 *
 * It makes its own people, touches no other account, needs no Stripe, and removes what it made.
 * It clears the local "too many attempts" counters at the start and the end, because every
 * request here comes from one network address.
 *
 * It reads the page as the server sends it. What only happens in the browser (the seconds moving,
 * the calendar's days and blocks in the person's own time zone, asking again at zero) is covered
 * by the tests of the plain rules and, for the calendar's blocks, rows and links, by scripts/home-browser-check.ts. For the calendar this script
 * checks what the server hands to it: which calls, and which words and numbers with each.
 *
 * Usage: npx tsx scripts/home-check.ts            (the app on http://localhost:3000)
 *        npx tsx scripts/home-check.ts --app=http://localhost:3210
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, like, ne, or, sql } from "drizzle-orm";
import { acceptNeedsOf } from "../src/lib/profiles/accept-needs";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
/** Whether a page shows a handle as a bare "@handle", the way a social media account is written. Her page's own address, "/@handle" (since 28 December 2026), does not count, nor does what the framework keeps in its own script blocks (the address of the page itself). */
const bareAt = (html: string, handle: string) => new RegExp(`(?<!/)@${handle}`).test(html.replace(/<script[\s\S]*?<\/script>/g, ""));
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { body?: unknown; jar?: Jar; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { origin: BASE, ...options.headers };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, {
    method: options.body !== undefined ? "POST" : "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    redirect: "manual",
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const text = await response.text();
  return { status: response.status, text, location: response.headers.get("location") };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const unescape = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** What a person reads on a page: the text, without the markup. */
const words = (html: string) => unescape(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const count = (text: string, piece: string) => text.split(piece).length - 1;
// Since plans/171 (pieces 3o, 3s, 3t) every page carries the empty SENTENCES of the calendar and of the lines about
// a customer, for the parts that run in the browser: "My member", "{count} calls before…", "You earned {amount}".
// A sentence is nobody's data. What a customer's page must not hold is the data: how many calls, whether an ID is
// confirmed, an amount earned. These two look for that, in the whole reply.
const aboutHanded = (text: string) => /callsBefore\\?":\s*\d/.test(text) || /idConfirmed\\?":\s*(true|false)/.test(text);
const earnedHanded = (text: string) => /earned\\?":\s*\{/.test(text) || /\$[\d,.]+(<\/b>)? earned/.test(text) || /earned \$\d/.test(text);
/** The page without its scripts: the data the browser part is given is in there a second time. */
const markup = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ");

/**
 * The page as a browser has it once every part has arrived. A part that is sent after the first bytes (a host's numbers
 * on her home page, plans/161-post-results.md, part 5) comes at the end of the page in hidden boxes, each with a mark
 * where it belongs, and the page's own script moves it there. This does the same, so that a check reads the page as
 * she does. `raw` is the answer with its scripts: a box is only moved when the page really carries the instruction
 * that moves it ("B:0","S:0" for a part, "S:1","P:1" for a piece of one). Without it the box stays where it is,
 * hidden, as in a browser, and a check that looks for its words in their place fails.
 */
function settled(raw: string): string {
  const instructed = (from: string, to: string) => new RegExp(`\\(\\s*"${from}"\\s*,\\s*"${to}"`).test(raw);
  const html = raw.replace(/<script[\s\S]*?<\/script>/g, " ");
  const starts = [...html.matchAll(/<div hidden id="S:([0-9a-f]+)">/g)];
  if (starts.length === 0) return html;
  const parts = new Map<string, string>();
  starts.forEach((start, i) => {
    const chunk = html.slice((start.index ?? 0) + start[0].length, i + 1 < starts.length ? starts[i + 1].index : html.length);
    // Up to the box's own end: the first "</div>" that the page's end or the next box follows. (A part holds no script of its own.)
    const end = chunk.search(/<\/div>\s*(?:<\/body>|$)/);
    parts.set(start[1], end < 0 ? chunk : chunk.slice(0, end));
  });
  const filled = (piece: string, depth = 0): string => (depth > 20 ? piece : piece.replace(/<template id="P:([0-9a-f]+)"><\/template>/g, (mark, id: string) => (parts.has(id) && instructed(`S:${id}`, `P:${id}`) ? filled(parts.get(id) ?? "", depth + 1) : mark)));
  return filled(html.slice(0, starts[0].index)).replace(/<!--\$\?--><template id="B:([0-9a-f]+)"><\/template>([\s\S]*?)<!--\/\$-->/g, (waiting, id: string) => (parts.has(id) && instructed(`B:${id}`, `S:${id}`) ? filled(parts.get(id) ?? "") : waiting));
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const { FOLLOW } = await import("../src/lib/follows/rules");
  const { HOME } = await import("../src/lib/home/rules");
  const { firstLines } = await import("../src/lib/projects/rules");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");

  const up = await send("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  const calls: string[] = [];
  const projects: string[] = [];
  // "News from my hosts" needs projects switched on, and the founder's switch starts off (plans/69, decision 6).
  // Unless it is on for everyone, the one host with a diary here is named on it for this run; what was found is put back at the end.
  const switchBefore = await switches();
  // (Off keeps the founder's old list of named hosts. It is only carried along when the switch already stood at "named": from Off, nobody else's project is opened.)
  const namedBefore = switchBefore.projects === "named" ? switchBefore.projectsHosts : [];

  const page = async (path: string, jar?: Jar) => {
    const reply = await send(path, { jar });
    return { ...reply, html: markup(reply.text), words: words(reply.text) };
  };

  /**
   * Sends a form of a page the way a browser without scripts does: the form's own hidden fields (the step it runs is
   * named by one of them), to the page's own address. For a button that only a script presses (plans/143: "Cancel request").
   */
  async function sendForm(path: string, form: string, jar: Jar) {
    const body = new FormData();
    for (const [input] of form.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
      const name = input.match(/ name="([^"]*)"/)?.[1];
      if (name) body.set(unescape(name), unescape(input.match(/ value="([^"]*)"/)?.[1] ?? ""));
    }
    const response = await fetch(`${BASE}${path}`, { method: "POST", headers: { origin: BASE, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }, body, redirect: "manual" });
    await response.text();
    return { status: response.status, location: response.headers.get("location") };
  }

  /** Signs up the way the form does, opens the link in the confirmation email, and ticks the welcome step (pretended). */
  async function signUp(name: string) {
    const person = { name: `Home ${name} ${RUN}`, email: `homecheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: "/welcome" } });
    let link = "";
    for (let i = 0; i < 25 && !link; i++) {
      const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, person.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
      link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
      if (!link) await pause(200);
    }
    if (!link) throw new Error(`No confirmation email for ${person.email}`);
    await send(link, { jar: person.jar });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, person.email));
    made.push(row.id);
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    return { ...person, id: row.id };
  }
  /** A person who never logs in here, written straight to the database. */
  async function person(name: string) {
    const id = `hm-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Account ${name} ${RUN}`, email: `homecheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return { id, name: `Account ${name} ${RUN}` };
  }
  /** Makes someone a host whose page is open to everyone. */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string) {
    const handle = `hm${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    return { ...who, handle, displayName };
  }
  const host = async (name: string, displayName: string) => asHost(await person(name), name, displayName);
  /** A host who can be asked for a call right now: free calls, a calendar open all week, "Available now" on. */
  async function goOnline(hostId: string) {
    await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
    const at = new Date();
    await db.update(schema.hostCalendars).set({ availableUntil: new Date(at.getTime() + 60 * MINUTE), availableSeenAt: at }).where(eq(schema.hostCalendars.userId, hostId));
  }
  /** A call of 30 minutes that starts so many minutes from now (a negative number: it started that long ago). */
  async function call(input: { hostId: string; customerId: string; startsInMinutes: number; cancelled?: boolean; safetyEnded?: boolean }) {
    const startsAt = new Date(Math.floor((Date.now() + input.startsInMinutes * MINUTE) / 1000) * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
    const [row] = await db
      .insert(schema.calls)
      .values({
        hostId: input.hostId,
        customerId: input.customerId,
        startsAt,
        endsAt,
        roomName: `home-${randomUUID()}`,
        closedAt: endsAt.getTime() < Date.now() ? new Date(endsAt.getTime() + 1000) : null,
        cancelledAt: input.cancelled ? now : null,
        cancelledBy: input.cancelled ? "host" : null,
        safetyEndedAt: input.safetyEnded ? now : null,
      })
      .returning();
    calls.push(row.id);
    return row;
  }
  const listed = (html: string, callId: string) => html.includes(`data-call="${callId}"`);
  /** Moves a call, with its 30 minutes, to start so many minutes from now. */
  async function moveTo(callId: string, startsInMinutes: number) {
    const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
    await db.update(schema.calls).set({ startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE) }).where(eq(schema.calls.id, callId));
  }
  /** Takes a call away again, so that what follows finds the page as it was. */
  const remove = (callId: string) => db.delete(schema.calls).where(eq(schema.calls.id, callId));

  // --- for part 8 (plans/38) ---
  /** The request a call came from, sent to the host and accepted, as a real booking leaves it. */
  async function requestOf(row: { id: string; hostId: string; customerId: string; startsAt: Date; endsAt: Date }, more: { words?: string; source?: string } = {}) {
    await db.insert(schema.bookings).values({ hostId: row.hostId, customerId: row.customerId, startsAt: row.startsAt, endsAt: row.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: more.words ?? "", stage: "accepted", source: more.source ?? "customer", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id });
  }
  /** A request that waits for the host's answer. */
  async function waitingRequest(hostId: string, customerId: string, startsInMinutes: number, words: string) {
    const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
    const [row] = await db
      .insert(schema.bookings)
      .values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: words, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) })
      .returning();
    return row;
  }
  /** The video service's word that these people joined the call. */
  async function joined(callId: string, who: string[]) {
    await db.insert(schema.attendanceEvents).values(who.map((id) => ({ provider: "homecheck", providerEventId: randomUUID(), callId, type: "participant_joined", participantIdentity: id, providerTime: now, payload: "{}" })));
  }
  /** The details a host is shown about the customer of one call: that part of the page, or "" when there is none. */
  const detailsOf = (html: string, callId: string) => {
    const from = html.indexOf(`data-customer-details="${callId}"`);
    if (from < 0) return "";
    const rest = html.slice(from + 30);
    const ends = [rest.indexOf("data-customer-details="), rest.indexOf("data-call="), rest.indexOf("data-countdown="), rest.indexOf("</section>")].filter((at) => at >= 0);
    return html.slice(from, from + 30 + Math.min(...ends, 6000));
  };
  try {
    // ----------------------------------------------------------------------
    console.log("\n1. Someone new, and someone who is not logged in");
    const cust = await signUp("cust");
    {
      const home = await page("/", cust.jar);
      check("a new person gets the home page, with their first name", home.status === 200 && home.words.includes("Hello, Home"), String(home.status));
      const welcome = home.html.match(/<section[^>]*data-welcome[\s\S]*?<\/section>/)?.[0] ?? "";
      check('nothing yet: the search box alone, with the hint "Search creator by name or @handle" and no line over it, and no card of a call', welcome.includes('action="/search"') && welcome.includes('placeholder="Search creator by name or @handle"') && !welcome.includes("<p") && !home.words.includes("Welcome to") && !home.html.includes("data-next-call"));
      check("nothing of what they do not have is shown, and no calendar for someone who never had a call", !home.html.includes("data-calendar") && !home.html.includes("data-followed-hosts") && !home.html.includes("data-diary-news") && !home.html.includes("data-requests-to-answer") && !home.html.includes("data-member-time"));
      check("the top bar says Home", /<nav[\s\S]*?>\s*Home\s*<[\s\S]*?<\/nav>/.test(home.html) && !(home.html.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? "").includes("My calls"));
      // "My calls" (plans/177, part 2): the list's new name, on the home page's link and as the page's title.
      const emptyList = await page("/calls", cust.jar);
      check('the link at the foot of the home page reads "My calls", not "Past calls"', /<a[^>]*data-my-calls[^>]*>\s*My calls\s*<\/a>/.test(home.html) && !home.words.includes("Past calls"));
      check('their "My calls" page is empty: the title and "No past calls yet.", with no "Coming calls" and no heading "Past calls"', /<h1[^>]*>\s*My calls\s*<\/h1>/.test(emptyList.html) && emptyList.words.includes("No past calls yet.") && !emptyList.html.includes('data-calls="coming"') && !emptyList.words.includes("Coming calls") && !emptyList.words.includes("Past calls"));
      const visitor = await page("/");
      check("a visitor still gets the front page", visitor.status === 200 && visitor.words.includes("Go from following to talking."));
      check("past calls need a login", [302, 303, 307].includes((await page("/calls")).status));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. The card of the next call, only while that call is urgent (plans/69, decision 1)");
    const anna = await host("anna", `Anna Display ${RUN}`);
    const cancelledSoon = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: 10, cancelled: true });
    const reported = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: -5, safetyEnded: true });
    const over = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: -90 });
    const twoHours = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: 120 });
    const threeDays = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: 3 * 24 * 60 });
    {
      const home = await page("/", cust.jar);
      check("a call two hours away brings no card, and no welcome line either", !home.html.includes("data-next-call") && !home.html.includes("data-welcome"));
      check("nor does a cancelled call ten minutes away, or one ended with a report that would still be under way", !home.html.includes(cancelledSoon.id) && !home.html.includes(reported.id));
      check("the host is shown by the name on their page, never their account name", home.words.includes(anna.displayName) && !home.words.includes(anna.name));
      check("the list holds the calls that are not over", listed(home.html, twoHours.id) && listed(home.html, threeDays.id));
      check("and none that is cancelled, ended with a report, or over", !listed(home.html, cancelledSoon.id) && !listed(home.html, reported.id) && !listed(home.html, over.id));
      const past = await page("/calls", cust.jar);
      check("past calls hold exactly the others", listed(past.html, cancelledSoon.id) && listed(past.html, reported.id) && listed(past.html, over.id) && !listed(past.html, twoHours.id) && !listed(past.html, threeDays.id));
      check("with what became of each: \"Cancelled\" is said, an ordinary finished call says nothing", past.words.includes("Cancelled") && !past.words.includes("Finished") && past.words.includes(anna.displayName));
      // "My calls" (plans/177, part 2): the coming calls stand on top, the soonest first, each with the way to its own page.
      const comingPart = past.html.match(/<section[^>]*data-calls="coming"[\s\S]*?<\/section>/)?.[0] ?? "";
      check('on top "Coming calls" holds the two that are not over, the soonest first, and none that is over', count(comingPart, "data-coming-call=") === 2 && comingPart.indexOf(twoHours.id) > -1 && comingPart.indexOf(twoHours.id) < comingPart.indexOf(threeDays.id) && ![cancelledSoon, reported, over].some((c) => comingPart.includes(c.id)), String(count(comingPart, "data-coming-call=")));
      check('the three headings are "My calls", "Coming calls" and, under them, "Past calls"', /<h1[^>]*>\s*My calls\s*<\/h1>/.test(past.html) && /<h2[^>]*>\s*Coming calls\s*<\/h2>/.test(comingPart) && past.html.indexOf("</section>") < past.html.search(/<h2[^>]*>\s*Past calls\s*<\/h2>/));
      check("a coming call names the host by her page's name and leads to its own page; a past call leads to its results; both say they come from the list", comingPart.includes(anna.displayName) && !comingPart.includes(anna.name) && comingPart.includes(`href="/calls/${twoHours.id}?from=calls"`) && past.html.includes(`href="/calls/${over.id}/results?from=calls"`));
      // The way back at the top of a call's page (rule 11): to the list when the list's link opened it, home otherwise.
      const wayBack = async (path: string) => (await page(path, cust.jar)).html.match(/<a[^>]*data-way-back="[^"]*"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
      const [fromListBefore, fromHomeBefore, fromListAfter, fromHomeAfter] = [await wayBack(`/calls/${twoHours.id}?from=calls`), await wayBack(`/calls/${twoHours.id}`), await wayBack(`/calls/${over.id}/results?from=calls`), await wayBack(`/calls/${over.id}/results`)];
      const leads = (link: string, to: string, said: string) => link.includes(`href="${to}"`) && words(link).replace("←", "").trim() === said;
      check('a call opened from the list leads back to "My calls", before the call and after it', leads(fromListBefore, "/calls", "My calls") && leads(fromListAfter, "/calls", "My calls"), `${words(fromListBefore)} | ${words(fromListAfter)}`);
      check('opened from anywhere else it leads "Home", and no longer says "My calls"', leads(fromHomeBefore, "/", "Home") && leads(fromHomeAfter, "/", "Home"), `${words(fromHomeBefore)} | ${words(fromHomeAfter)}`);

      const near = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: 16 });
      check("16 minutes before a call there is no card", !(await page("/", cust.jar)).html.includes("data-next-call"));
      await moveTo(near.id, 15);
      const atFifteen = await page("/", cust.jar);
      check("15 minutes before it the card is there, about that call", atFifteen.html.includes(`data-next-call="${near.id}"`) && count(atFifteen.html, "data-next-call=") === 1 && atFifteen.words.includes("Your call starts soon"), atFifteen.html.match(/data-next-call="[^"]*"/)?.[0] ?? "no card");
      check("it counts down to the moment the room opens, five minutes before the start, as it did", atFifteen.html.includes('data-countdown="waiting"') && /You can enter in 9:[0-5]\d/.test(atFifteen.words), atFifteen.words.match(/You can enter[^.]*/)?.[0].slice(0, 40) ?? "");
      check("and does not offer to enter yet", atFifteen.html.includes('data-enter="not-open"') && !atFifteen.words.includes("Enter the room") && atFifteen.words.includes("The room opens 5 minutes before the start."));
      await moveTo(near.id, -5);
      const during = await page("/", cust.jar);
      check("during the call the card stays, with the way in; its heading says that it is time, not that anyone has joined", during.html.includes(`data-next-call="${near.id}"`) && during.words.includes("It is time for your call") && !during.words.includes("has started") && during.words.includes("The booked start was") && during.html.includes('data-countdown="open"') && during.html.includes('data-enter="open"'));
      await moveTo(near.id, -31);
      check("after its booked end the card is gone", !(await page("/", cust.jar)).html.includes("data-next-call"));
      await remove(near.id);
    }

    // ----------------------------------------------------------------------
    console.log("\n3. A room that is open, and a call whose price is not held yet");
    const soon = await call({ hostId: anna.id, customerId: cust.id, startsInMinutes: 3 });
    {
      let home = await page("/", cust.jar);
      check("a call whose room is open becomes the next call", home.html.includes(`data-next-call="${soon.id}"`));
      check("with the way in instead of a countdown", home.html.includes('data-countdown="open"') && home.html.includes('data-enter="open"') && home.words.includes("The room is open") && home.words.includes("Enter the room"));
      check("the way in is a link to the call's own page", new RegExp(`<a[^>]*href="/calls/${soon.id}"[^>]*data-enter="open"|<a[^>]*data-enter="open"[^>]*href="/calls/${soon.id}"`).test(home.html));
      check("it says when the booked start is, not that anyone has joined", /The call starts in [0-2]:\d\d\./.test(home.words), home.words.match(/The call starts[^.]*\./)?.[0] ?? "");
      await db.insert(schema.payments).values({ callId: soon.id, coversFrom: soon.startsAt, coversUntil: soon.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 });
      home = await page("/", cust.jar);
      check("a call whose price is not held yet says so in place of the open room, and its button leads the customer to the card step", home.html.includes('data-countdown="not-held"') && home.html.includes('data-enter="not-held"') && !home.words.includes("Enter the room") && !home.words.includes("The room is open") && home.words.includes("$40.00, not held yet") && home.words.includes("Your card is not confirmed yet") && home.words.includes("Confirm my card"));
      await db.delete(schema.payments).where(eq(schema.payments.callId, soon.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Someone who hosts");
    const hostess = await asHost(await signUp("hostess"), "hostess", `Hanna Display ${RUN}`);
    const hosted = await call({ hostId: hostess.id, customerId: cust.id, startsInMinutes: 300 });
    {
      const hers = await page("/", hostess.jar);
      check("a host with a call five hours away has no card: the call is in her calendar's list, with no label while she only hosts", !hers.html.includes("data-next-call") && listed(hers.html, hosted.id) && !hers.words.includes("I host this call"));
      check("and the customer by their account name", hers.words.includes(cust.name));
      const hostedSoon = await call({ hostId: hostess.id, customerId: cust.id, startsInMinutes: 12 });
      const cardOf = (html: string) => html.match(/<section[^>]*data-next-call[\s\S]*?<\/section>/)?.[0] ?? "";
      const soonHers = await page("/", hostess.jar);
      check("a call she hosts that starts in 12 minutes brings the card, with no label while she only hosts", soonHers.html.includes(`data-next-call="${hostedSoon.id}"`) && !words(cardOf(soonHers.html)).includes("I host this call") && words(cardOf(soonHers.html)).includes(cust.name));
      // The price of that call is not held on the customer's card yet: she can only wait, and is told for whom.
      await db.insert(schema.payments).values({ callId: hostedSoon.id, coversFrom: hostedSoon.startsAt, coversUntil: hostedSoon.endsAt, pricePer15Cents: 2000, bookedCents: 4000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 });
      const waitsHers = words(cardOf((await page("/", hostess.jar)).html));
      check(
        "while its price is not held on the customer's card, her card says whom she waits for, in place of a countdown or an open room, and never speaks of paying",
        waitsHers.includes(`Waiting for ${cust.name} to confirm their card`) && waitsHers.includes("Nobody can enter until the price of the call is held on their card.") && waitsHers.includes("$40.00, not held yet") && waitsHers.includes("Open the call") && !waitsHers.includes("You can enter") && !waitsHers.includes("The room is open") && !waitsHers.includes("Confirm my card") && !/\bpa(y|id|yment)/i.test(waitsHers),
        waitsHers,
      );
      await db.delete(schema.payments).where(eq(schema.payments.callId, hostedSoon.id));
      const bookedSooner = await call({ hostId: anna.id, customerId: hostess.id, startsInMinutes: 8 });
      const both = await page("/", hostess.jar);
      check("someone with both, a call she hosts and a call she booked, sees one card: the sooner call", both.html.includes(`data-next-call="${bookedSooner.id}"`) && count(both.html, "data-next-call=") === 1 && words(cardOf(both.html)).includes(anna.displayName) && !words(cardOf(both.html)).includes("I host this call") && both.words.includes("I host this call"));
      await remove(hostedSoon.id);
      await remove(bookedSooner.id);
      const his = await page("/", cust.jar);
      check("the customer sees the same call in their list, under the host's display name", listed(his.html, hosted.id) && his.words.includes(hostess.displayName));
      check("and no host label on a call they do not host", count(his.html, "data-hosting") === 0);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Hosts I follow");
    const online = await host("online", `Online Olga ${RUN}`);
    const blocker = await host("blocker", `Blocking Bea ${RUN}`);
    await goOnline(online.id);
    await goOnline(blocker.id);
    await db.insert(schema.follows).values([online, blocker, anna].map((h) => ({ followerId: cust.id, hostId: h.id, how: "self" })));
    await db.insert(schema.blocks).values({ blockerId: blocker.id, blockedId: cust.id });
    {
      const home = await page("/", cust.jar);
      const section = home.html.match(/<section[^>]*data-followed-hosts[\s\S]*?<\/section>/)?.[0] ?? "";
      const row = (name: string) => section.match(new RegExp(`<li[^>]*data-followed="(\\w+)"(?:(?!<li)[\\s\\S])*?${name}`))?.[1] ?? "missing";
      check("the hosts a person follows are there", [online, blocker, anna].every((h) => section.includes(h.displayName)));
      check("a host who is available now shows as available: \"Available now\" leads to her page, and there is no Call now", row(online.displayName) === "available" && (section.match(/<a\b[^>]*data-followed-available[^>]*>/)?.[0] ?? "").includes(`href="/@${online.handle}"`) && !words(section).includes("Call now"), row(online.displayName));
      check("a host who has blocked the follower never shows as available to them", row(blocker.displayName) === "not", row(blocker.displayName));
      check("the available host comes first", section.indexOf(online.displayName) < section.indexOf(anna.displayName) && section.indexOf(online.displayName) < section.indexOf(blocker.displayName));
      check("there is one Available now, and a way to the whole list", count(words(section), "Available now") === 1 && section.includes('href="/following"'));
      // The week bars (plans/154). Olga is available now ("Call now" stands there), Anna has no hours, and Bea, open all week, has blocked
      // this follower, so her page offers him no times: none of the three has bars.
      check("no week bars for a host who is available now, for one with no hours, or for one who has blocked the follower", !section.includes("data-followed-week"));
      // Wanda is open all week and not available now.
      const weekly = await host("weekly", `Weekly Wanda ${RUN}`);
      await goOnline(weekly.id);
      await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(eq(schema.hostCalendars.userId, weekly.id));
      await db.insert(schema.follows).values({ followerId: cust.id, hostId: weekly.id, how: "self" });
      try {
        const withWeek = (await page("/", cust.jar)).html.match(/<section[^>]*data-followed-hosts[\s\S]*?<\/section>/)?.[0] ?? "";
        const bars = withWeek.match(/<a[^>]*data-followed-week[\s\S]*?<\/a>/g) ?? [];
        check("a followed host who is not available now and has times to book has her week: seven bars, the open days marked, leading to where she is booked", bars.length === 1 && bars[0].includes(`href="/@${weekly.handle}#ask"`) && count(bars[0], "data-week-day=") === 7 && count(bars[0], 'data-week-day="open"') >= 5 && bars[0].includes('aria-label="Open times: '), `${bars.length} ${bars[0]?.slice(0, 200) ?? ""}`);
        // A day is marked only when the call length her page opens with (30 of "15,30") fits: with 20 minutes a day, no day is open and she has no bars.
        await db.update(schema.weeklyHours).set({ startMinute: 600, endMinute: 620 }).where(eq(schema.weeklyHours.hostId, weekly.id));
        check("a day counts only when the call length her page opens with fits on it", !((await page("/", cust.jar)).html.match(/<section[^>]*data-followed-hosts[\s\S]*?<\/section>/)?.[0] ?? "data-followed-week").includes("data-followed-week"));
      } finally {
        await db.delete(schema.follows).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, weekly.id)));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n5b. The heading: a host's name as the big line, her confirmed account below it (15 December 2026; plans/62, part 3)");
    {
      // Two hosts who typed the very same name. Olga proved a YouTube account; her namesake an Instagram account first and a TikTok account later.
      const twin = await host("twin", online.displayName);
      const proven = (userId: string, network: string, nameKey: string, confirmedAt: Date) => ({ userId, network, nameTyped: nameKey, nameKey, url: `https://example.test/${network}/${nameKey}`, code: "check", codeExpiresAt: new Date(Date.now() + 86_400_000), claimedAt: confirmedAt, confirmedAt });
      const at = new Date();
      await db.insert(schema.socialAccounts).values([proven(online.id, "youtube", `hcolga${RUN}`, at), proven(twin.id, "tiktok", `hctwinlater${RUN}`, new Date(at.getTime() + 60_000)), proven(twin.id, "instagram", `hctwin${RUN}`, at)]);
      const found = await page(`/search?q=${encodeURIComponent(online.displayName)}`);
      const cardOf = (handle: string) => found.html.match(new RegExp(`<li[^>]*data-found-host="${handle}"[\\s\\S]*?</li>`))?.[0] ?? "";
      const headingOf = (handle: string) => cardOf(handle).match(/<a[^>]*data-host-heading[^>]*>([^<]*)</)?.[1] ?? "";
      const belowOf = (handle: string) => cardOf(handle).match(/data-host-account[^>]*>([^<]*)</)?.[1] ?? null;
      check("the search finds both hosts who typed the same name, and each card's big line is that name, which leads to her Connect page", headingOf(online.handle) === online.displayName && headingOf(twin.handle) === online.displayName && cardOf(online.handle).includes(`href="/@${online.handle}"`), `${headingOf(online.handle)} | ${headingOf(twin.handle)}`);
      check("they are told apart by the line below it, each her own confirmed account; the account proven later is listed, not put there", belowOf(online.handle) === `YouTube @hcolga${RUN}` && belowOf(twin.handle) === `Instagram @hctwin${RUN}` && words(cardOf(twin.handle)).includes(`TikTok: @hctwinlater${RUN}`), `${belowOf(online.handle)} | ${belowOf(twin.handle)}`);
      check("no card shows a Connect handle as \"@handle\"", !bareAt(found.html, online.handle) && !bareAt(found.html, twin.handle));
      // The list under the search box while someone types (the founder, 15 December 2026): what the typed words found leads.
      type Line = { handle: string; name: string; main: string; below: string | null; photoId: string | null };
      const listed = async (typed: string) => ((await (await fetch(`${BASE}/api/search?q=${encodeURIComponent(typed)}`)).json()) as { hosts: Line[] }).hosts;
      const lineOf = async (typed: string, handle: string) => (await listed(typed)).find((line) => line.handle === handle);
      const byName = await listed(online.displayName);
      check("the list under the search box, for her name: her name leads, and her first confirmed account stands below it", byName.find((line) => line.handle === online.handle)?.main === online.displayName && byName.find((line) => line.handle === online.handle)?.below === `YouTube @hcolga${RUN}` && byName.find((line) => line.handle === twin.handle)?.below === `Instagram @hctwin${RUN}`, JSON.stringify(byName));
      const byHandle = await lineOf(`@hcolga${RUN}`, online.handle);
      check("for \"@\" and her account's name: the account leads, with its network, and her name stands below it", byHandle?.main === `YouTube @hcolga${RUN}` && byHandle.below === online.displayName, JSON.stringify(byHandle));
      const byLater = await lineOf(`hctwinlater${RUN}`, twin.handle);
      check("for an account that is not her first, typed without \"@\": that very account leads", byLater?.main === `TikTok @hctwinlater${RUN}` && byLater.below === online.displayName, JSON.stringify(byLater));
      const byConnect = await lineOf(`@${twin.handle}`, twin.handle);
      check("for her Connect handle: her name leads, and the handle is nowhere written as \"@handle\"", byConnect?.main === online.displayName && byConnect.below === `Instagram @hctwin${RUN}` && !JSON.stringify(byConnect).includes(`@${twin.handle}`), JSON.stringify(byConnect));
      check("every line carries the keys the box reads, and an account never stands without its network", [...byName, byHandle, byLater, byConnect].every((line) => line !== undefined && Object.keys(line).sort().join(",") === "below,handle,main,name,photoId" && [line.main, line.below].every((text) => text === null || !text.includes("@") || /^(YouTube|Instagram|TikTok) @/.test(text))));
      const noAccount = await page(`/search?q=${encodeURIComponent(anna.displayName)}`);
      const annaCard = noAccount.html.match(new RegExp(`<li[^>]*data-found-host="${anna.handle}"[\\s\\S]*?</li>`))?.[0] ?? "";
      check("a host with no confirmed account keeps the name she typed as the big line, with nothing below it", annaCard.match(/data-host-heading[^>]*>([^<]*)</)?.[1] === anna.displayName && !annaCard.includes("data-host-account"));
      // Her own page: her name is the heading, and the account stands right below it, as a link to the account itself.
      const own = await page(`/@${online.handle}`);
      check("on her own page her name is the heading, the account right below it leads to the account itself, and the page's title names her with her account too (after \"Talk with\" when her page invites to book, plans/165)", new RegExp(`data-host-heading[^>]*>${online.displayName}<`).test(own.html) && new RegExp(`data-socials[^>]*><li[^>]*><a [^>]*href="https://example.test/youtube/hcolga${RUN}"[^>]*>YouTube @hcolga${RUN}</a>`).test(own.html) && new RegExp(`<title>(?:Talk with )?${online.displayName} \\(YouTube @hcolga${RUN}\\)`).test(own.html) && !bareAt(own.html, online.handle));
      // The lists of hosts a person already follows keep the typed name (the plan's open point 2a).
      const followedNow = (await page("/", cust.jar)).html.match(/<section[^>]*data-followed-hosts[\s\S]*?<\/section>/)?.[0] ?? "";
      check("the list of hosts a person already follows keeps the typed name", followedNow.includes(online.displayName) && !followedNow.includes(`hcolga${RUN}`));
      await db.update(schema.hostProfiles).set({ status: "suspended" }).where(eq(schema.hostProfiles.userId, twin.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. News from your hosts");
    {
      const [project] = await db.insert(schema.projects).values({ hostId: anna.id, name: `Album ${RUN}`, startedAt: new Date(now.getTime() - 60 * DAY) }).returning();
      projects.push(project.id);
      if (switchBefore.projects !== "everyone") await setSwitches({ projects: "named", projectsHosts: [...namedBefore, anna.id] });
      const post = async (minutesAgo: number, text: string, more: Partial<typeof schema.projectPosts.$inferInsert> = {}) => {
        const at = new Date(now.getTime() - minutesAgo * MINUTE);
        return (await db.insert(schema.projectPosts).values({ projectId: project.id, text, createdAt: at, updatedAt: at, ...more }).returning())[0];
      };
      const removed = await post(1, `Removed ${RUN}`, { removedAt: now });
      const hidden = await post(2, `Hidden ${RUN}`, { hiddenAt: now });
      // Older than the old limit of a week, and inside the new one.
      const weeksOld = await post(20 * 24 * 60, `Twenty days old ${RUN}`);
      const tooOld = await post((FOLLOW.newsDays + 1) * 24 * 60, `Too old ${RUN}`);
      const news = async () => {
        const home = await page("/", cust.jar);
        const section = home.html.match(/<section[^>]*data-diary-news[\s\S]*?<\/section>/)?.[0] ?? "";
        return { home, section, ids: [...section.matchAll(/data-news-post="([^"]+)"/g)].map((m) => m[1]) };
      };
      {
        // With only these four, nothing is cut by the number: what is missing is missing by its own rule.
        const { home, ids } = await news();
        check(`a post from the last ${FOLLOW.newsDays} days is there, also one older than a week`, ids.join() === weeksOld.id, ids.join());
        check("never a removed post, a hidden post, or one older than the limit", !ids.includes(removed.id) && !ids.includes(hidden.id) && !ids.includes(tooOld.id) && !home.words.includes(`Removed ${RUN}`) && !home.words.includes(`Hidden ${RUN}`) && !home.words.includes(`Too old ${RUN}`));
      }
      const normal = [];
      for (let i = 0; i < FOLLOW.newsPosts + 1; i++) normal.push(await post(10 + i, `Post ${i} of ${RUN}. ${"More words. ".repeat(40)}`));
      const picture = (postId: string, state: string, uploadedAt = now) => db.insert(schema.projectPictures).values({ postId, hostId: anna.id, width: 800, height: 600, byteLength: 1, sha256: randomUUID(), uploadedAt, state, level: state === "shown" ? "full" : null }).returning();
      const [shown] = await picture(normal[0].id, "shown");
      const [second] = await picture(normal[0].id, "shown", new Date(now.getTime() + MINUTE));
      const [waiting] = await picture(normal[1].id, "waiting");

      const { section, ids } = await news();
      check(`at most ${FOLLOW.newsPosts} posts, the newest first`, ids.join() === normal.slice(0, FOLLOW.newsPosts).map((p) => p.id).join(), `${ids.length} posts`);
      check("with the host's name, the project and the way to the diary", words(section).includes(anna.displayName) && words(section).includes(`Album ${RUN}`) && section.includes(`href="/@${anna.handle}/project/${project.id}"`));
      const excerpt = firstLines(normal[0].text, HOME.newsLetters);
      const shownText = words(section.match(new RegExp(`data-news-post="${normal[0].id}"[\\s\\S]*?<p[^>]*data-news-text[^>]*>([\\s\\S]*?)</p>`))?.[1] ?? "").trim();
      check(`the first ${HOME.newsLetters} letters of a long post, and no more`, excerpt.length > 200 && excerpt.length <= HOME.newsLetters + 1 && shownText === excerpt, `${shownText.length} shown, ${excerpt.length} expected`);
      // The pictures here have no file behind them: these two look at what the page asks for, not at what the picture address answers (scripts/project-check.ts does that).
      check("the page asks for the post's first picture that everyone may see, and only that one", section.includes(`/pictures/${shown.id}"`) && !section.includes(`/pictures/${second.id}"`));
      check("and never for a picture that is still being checked", !section.includes(`/pictures/${waiting.id}"`));

      await db.update(schema.follows).set({ unfollowedAt: now }).where(and(eq(schema.follows.followerId, cust.id), eq(schema.follows.hostId, anna.id)));
      check("a host who is no longer followed is gone from the news", !(await page("/", cust.jar)).html.includes("data-diary-news"));
    }

    // ----------------------------------------------------------------------
    console.log("\n7. Nobody sees anyone else's calls, and a long list of past calls");
    const other = await signUp("other");
    {
      const home = await page("/", other.jar);
      check("another person's home page has none of these calls or names", ![twoHours, threeDays, soon, hosted].some((c) => home.html.includes(c.id)) && !home.words.includes(anna.displayName) && !home.words.includes(cust.name));
      const past = await page("/calls", other.jar);
      check("and their past calls have none of them", ![cancelledSoon, reported, over].some((c) => past.html.includes(c.id)) && past.words.includes("No past calls yet."));
      check("nor their coming calls: with none of their own, \"Coming calls\" is not drawn", ![twoHours, threeDays].some((c) => past.html.includes(c.id)) && !past.html.includes('data-calls="coming"'));

      // One call an hour from nine days ago: the oldest is outside what the calendar loads (seven days and two hours
      // either side of now, `viewRange`), and the newest, 50 hours later, is inside it.
      const start = Date.now() - 9 * DAY;
      const many = await db
        .insert(schema.calls)
        .values(
          Array.from({ length: HOME.pastPerPage + 1 }, (_, i) => {
            const startsAt = new Date(Math.floor((start + i * 60 * MINUTE) / 1000) * 1000);
            const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
            return { hostId: anna.id, customerId: other.id, startsAt, endsAt, roomName: `home-${randomUUID()}`, closedAt: endsAt };
          }),
        )
        .returning({ id: schema.calls.id });
      calls.push(...many.map((c) => c.id));
      const first = await page("/calls", other.jar);
      check(`${HOME.pastPerPage} to a page, the newest first, with a way to the older ones`, count(first.html, "data-call=") === HOME.pastPerPage && listed(first.html, many[many.length - 1].id) && !listed(first.html, many[0].id) && first.html.includes('href="/calls?page=2"'), String(count(first.html, "data-call=")));
      const secondPage = await page("/calls?page=2", other.jar);
      check("the rest on the next page, with a way back", count(secondPage.html, "data-call=") === 1 && listed(secondPage.html, many[0].id) && secondPage.html.includes('href="/calls"'));
      check("a page number that is not one is read as the first page", count((await page("/calls?page=abc", other.jar)).html, "data-call=") === HOME.pastPerPage);
      {
        // Two lists, two page numbers (plans/177, rule 9): one more coming call than a page holds, one an hour from ten days ahead.
        const ahead = Date.now() + 10 * DAY;
        const comingMany = await db
          .insert(schema.calls)
          .values(
            Array.from({ length: HOME.pastPerPage + 1 }, (_, i) => {
              const startsAt = new Date(Math.floor((ahead + i * 60 * MINUTE) / 1000) * 1000);
              return { hostId: anna.id, customerId: other.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), roomName: `home-${randomUUID()}` };
            }),
          )
          .returning({ id: schema.calls.id });
        calls.push(...comingMany.map((c) => c.id));
        try {
          /** Where one page-turning link leads, found by its own mark: a link with the right address in the wrong place is a fault. */
          const turnsTo = (html: string, mark: string) => html.match(new RegExp(`<a\\b[^>]*\\b${mark}\\b[^>]*>`))?.[0].match(/href="([^"]*)"/)?.[1] ?? null;
          const comingFirst = await page("/calls", other.jar);
          check(`${HOME.pastPerPage} coming calls to a page, the soonest first, with a way to the later ones`, count(comingFirst.html, "data-coming-call=") === HOME.pastPerPage && comingFirst.html.includes(`data-coming-call="${comingMany[0].id}"`) && !comingFirst.html.includes(`data-coming-call="${comingMany[comingMany.length - 1].id}"`) && turnsTo(comingFirst.html, "data-coming-later") === "/calls?coming=2" && turnsTo(comingFirst.html, "data-coming-earlier") === null, String(count(comingFirst.html, "data-coming-call=")));
          const both = (await page("/calls?coming=2&page=2", other.jar)).html.replaceAll("&amp;", "&");
          check("on the second page of both lists, each has its last call", count(both, "data-coming-call=") === 1 && both.includes(`data-coming-call="${comingMany[comingMany.length - 1].id}"`) && count(both, "data-call=") === 1 && listed(both, many[0].id));
          check("turning a page of one list leaves the other where it was", turnsTo(both, "data-coming-earlier") === "/calls?page=2" && turnsTo(both, "data-past-newer") === "/calls?coming=2" && turnsTo(both, "data-coming-later") === null && turnsTo(both, "data-past-older") === null, both.match(/href="\/calls[^"/]*"/g)?.join(" ") ?? "");
          const pastSecond = (await page("/calls?page=2", other.jar)).html.replaceAll("&amp;", "&");
          check("from the first page of coming calls and the second of past ones: later calls keep the past page, newer calls keep the coming page", turnsTo(pastSecond, "data-coming-later") === "/calls?coming=2&page=2" && turnsTo(pastSecond, "data-past-newer") === "/calls");
        } finally {
          await db.delete(schema.calls).where(inArray(schema.calls.id, comingMany.map((c) => c.id)));
        }
      }
      const theirs = await page("/", other.jar);
      check("someone with only past calls gets the calendar, and no row for a call that is over", theirs.html.includes("data-calendar") && count(theirs.html, "data-call=") === 0);
      check("the calendar is handed the past calls of the days around today, and not older ones", theirs.text.includes(many[many.length - 1].id) && !theirs.text.includes(many[0].id));
    }

    // ----------------------------------------------------------------------
    console.log("\n8. What a host sees about her customers (plans/38)");
    {
      const { contactsOf, hasAskedHost, haveAskedHost, hostNotesAbout } = await import("../src/lib/people/contacts");
      const bri = await asHost(await signUp("bri"), "bri", `Bri Display ${RUN}`);
      const regular = await signUp("regular");
      const first = await person("first");
      const pausedMember = await person("pausedm");
      const tester = await person("tester");
      const seller = await host("seller", `Seller Display ${RUN}`);
      const stranger = await person("stranger");

      // Two calls that count, one cancelled, and one the customer never joined.
      const before1 = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: -3 * 24 * 60 });
      const before2 = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: -2 * 24 * 60 });
      const beforeCancelled = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: -4 * 24 * 60, cancelled: true });
      const beforeMissed = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: -5 * 24 * 60 });
      for (const row of [before1, before2, beforeCancelled, beforeMissed]) await requestOf(row);
      await joined(before1.id, [bri.id, regular.id]);
      await joined(before2.id, [bri.id, regular.id]);
      await joined(beforeCancelled.id, [bri.id, regular.id]);
      await joined(beforeMissed.id, [bri.id]);

      const noteText = `Likes short answers ${RUN}`;
      const legalName = `Legal Name ${RUN}`;
      await db.insert(schema.hostNotes).values({ hostId: bri.id, customerId: regular.id, text: noteText });
      await db.insert(schema.identityChecks).values({ userId: regular.id, stripeSessionId: `vs_homecheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: legalName, checkedAt: now });
      await db.insert(schema.memberships).values([
        { hostId: bri.id, customerId: regular.id, status: "active", since: now },
        { hostId: bri.id, customerId: pausedMember.id, status: "paused", since: now },
      ]);

      // Twelve minutes away: urgent, so its card is on the page (plans/69).
      const withRegular = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: 12 });
      await requestOf(withRegular, { words: `Advice on my first video ${RUN}` });
      const withFirst = await call({ hostId: bri.id, customerId: first.id, startsInMinutes: 200 });
      await requestOf(withFirst, { words: `Sponsors question ${RUN}` });
      const withPaused = await call({ hostId: bri.id, customerId: pausedMember.id, startsInMinutes: 300 });
      await requestOf(withPaused, { source: "now" });
      const testCall = await call({ hostId: bri.id, customerId: tester.id, startsInMinutes: 400 });
      await requestOf(testCall, { words: `Words of a test call ${RUN}`, source: "admin" });
      // The same person is also a real customer of hers, with a past call, a note and a photo: still nothing on the test call.
      const testersReal = await call({ hostId: bri.id, customerId: tester.id, startsInMinutes: -6 * 24 * 60 });
      await requestOf(testersReal);
      await joined(testersReal.id, [bri.id, tester.id]);
      await db.insert(schema.hostNotes).values({ hostId: bri.id, customerId: tester.id, text: `A note about the tester ${RUN}` });
      const photo = (userId: string) => ({ userId, network: "upload", width: 8, height: 8, byteLength: 1, sha256: randomUUID(), bytes: Buffer.from("x"), takenAt: now, checkedBy: "homecheck", rulesVersion: "homecheck" });
      const [testersPhoto, regularsPhoto] = await db.insert(schema.hostPhotos).values([photo(tester.id), photo(regular.id)]).returning({ id: schema.hostPhotos.id });
      const sheBooked = await call({ hostId: seller.id, customerId: bri.id, startsInMinutes: 500 });
      await requestOf(sheBooked, { words: `Her own words as a customer ${RUN}` });

      const hers = await page("/", bri.jar);
      const card = detailsOf(hers.html, withRegular.id);
      check("the card is about the call she hosts next", hers.html.includes(`data-next-call="${withRegular.id}"`));
      check("with what the customer wrote", words(card).includes(`Advice on my first video ${RUN}`), words(card).slice(0, 160));
      check("the details of the next call are on the page once: in the card, not again in the list", count(hers.html, `data-customer-details="${withRegular.id}"`) === 1 && listed(hers.html, withRegular.id), String(count(hers.html, `data-customer-details="${withRegular.id}"`)));
      check("ID confirmed and Your member", card.includes("data-customer-id") && card.includes("data-customer-member"));
      check("the calls before: the two that count, not the cancelled one nor the one the customer never joined", card.includes('data-customer-before="2"') && card.includes('data-we-talked="2"'), card.match(/data-customer-before="\d+"/)?.[0] ?? "none");
      // plans/164-we-talked.md: the count in the founder's words. Neither has a photo here, so the sentence names him and no photos stand together.
      check('in words: "{name} and I talked twice", since when, and "Last time"', words(card).includes(`${regular.name} and I talked twice · Since `) && words(card).includes("Last time ") && !words(card).includes("calls before"), words(card).slice(0, 260));
      check("no two photos together while either has none", !hers.html.includes("data-two-photos"));
      const contact = (await contactsOf(bri.id, new Date())).find((c) => c.userId === regular.id);
      check('the same number as "People I have talked to"', contact?.calls === 2, String(contact?.calls));
      check("her own note, folded", card.includes('data-host-note="folded"') && words(card).includes(noteText) && words(card).includes(`My notes with ${regular.name}`));
      check("never the customer's email or the name from their ID", !hers.text.includes(regular.email) && !hers.text.includes(legalName));
      check("no star rating beside a booked call", !card.includes("data-rating") && !/ratings?\b/.test(words(card)), words(card).slice(0, 200));

      const firstRow = detailsOf(hers.html, withFirst.id);
      check("a first-time customer: their words and \"First call with me\", nothing else", words(firstRow).includes(`Sponsors question ${RUN}`) && firstRow.includes('data-customer-before="0"') && words(firstRow).includes("First call with me") && !firstRow.includes("data-customer-id") && !firstRow.includes("data-customer-member") && !firstRow.includes("data-host-note"), words(firstRow).slice(0, 160));
      const pausedRow = detailsOf(hers.html, withPaused.id);
      check("a paused membership is not \"My member\", and a call right now has no words", pausedRow !== "" && !pausedRow.includes("data-customer-member") && !pausedRow.includes("data-customer-words"), words(pausedRow).slice(0, 160));
      check("a test call shows no details", listed(hers.html, testCall.id) && detailsOf(hers.html, testCall.id) === "" && !hers.text.includes(`Words of a test call ${RUN}`));
      check("also when its customer is a real customer of hers too: not their note, nor their photo", !hers.text.includes(`A note about the tester ${RUN}`) && !hers.text.includes(testersPhoto.id));
      check("the photo of a real customer is asked for beside their call", hers.html.includes(`/host-photos/${regularsPhoto.id}`));
      check("a call she booked as a customer is on the same page, without details", listed(hers.html, sheBooked.id) && detailsOf(hers.html, sheBooked.id) === "" && !hers.text.includes(`Her own words as a customer ${RUN}`));
      check("the shortcuts for a host are there, and under them her page's address, which leads to her page", hers.html.includes("data-host-shortcuts") && new RegExp(`data-home-address[^>]*>[^<]*/@${bri.handle}<`).test(markup(hers.html)) && new RegExp(`href="[^"]*/@${bri.handle}"`).test(hers.html) && hers.html.includes('href="/host#paid"'));
      // "Available now" is a slide beside the greeting in the top bar of every page, with an "i" that opens what it is
      // (plans/89-available-now-everywhere.md; first plans/88-available-now-on-home.md). The home page has no greeting of its own.
      // (She has set up no calendar yet, so she cannot switch it on: the slide is drawn greyed, and the reason is behind the "i".)
      check('"Available now" is a slide beside her greeting in the top bar, greyed while she has no calendar, with the "i" for what it is, and no link to a page of its own', hers.html.includes('data-site-now="locked"') && hers.html.includes('role="switch"') && hers.html.includes('aria-label="What is Available now?"') && hers.html.includes('class="warm-hello"') && !hers.html.includes('href="/host/now"'));
      const herAccount = await page("/account", bri.jar);
      check("and it is in the top bar of another page too, without the greeting (only the home page greets)", herAccount.status === 200 && herAccount.html.includes('data-site-now="locked"') && !herAccount.html.includes('class="warm-hello"'));
      // The top bar says whom it is showing with every question. A tab left open while someone else signed in in the same
      // browser names the person before, and is told "please sign in": it is shown nothing of the other person, and changes nothing.
      const place = randomUUID();
      const forHer = await send(`/api/host/now?place=${place}`, { jar: bri.jar, headers: { "x-connect-for": bri.id } });
      const forAnother = await send(`/api/host/now?place=${place}`, { jar: bri.jar, headers: { "x-connect-for": regular.id } });
      const hereForAnother = await send("/api/host/now", { jar: bri.jar, body: { heartbeat: true, place }, headers: { "x-connect-for": regular.id } });
      check('a question that names her is answered; one that names someone else is told "please sign in", for a look and for a sign of life', forHer.status === 200 && forAnother.status === 401 && hereForAnother.status === 401, `${forHer.status}, ${forAnother.status}, ${hereForAnother.status}`);

      // plans/164-we-talked.md, part 5: on her page her customer sees how often they talked; a visitor does not.
      const herPageForHim = await page(`/@${bri.handle}`, regular.jar);
      check('on her page her customer sees "We talked twice", since when, and "Last time"', herPageForHim.status === 200 && herPageForHim.html.includes('data-we-talked="2"') && words(herPageForHim.html).includes("We talked twice · Since ") && words(herPageForHim.html).includes("Last time "), herPageForHim.html.match(/data-we-talked="\d+"/)?.[0] ?? "none");
      check("never her note about him, and no photo of his on hers while either has none", !herPageForHim.text.includes(noteText) && !herPageForHim.html.includes("data-own-photo"));
      const herPageForGuest = await page(`/@${bri.handle}`);
      check("someone not signed in sees her page without any of it", herPageForGuest.status === 200 && herPageForGuest.html.includes("data-host-heading") && !herPageForGuest.html.includes("data-we-talked"), String(herPageForGuest.status));
      const his = await page("/", regular.jar);
      check("the customer of that call gets none of it on their own home page", listed(his.html, withRegular.id) || his.html.includes(`data-next-call="${withRegular.id}"`) ? !his.text.includes("data-customer-") && !his.text.includes(noteText) && !words(his.text).includes("My member") && !/\d calls? before/.test(his.text) : false);
      check("and no shortcuts and no slide for someone who only books calls, who is greeted in the top bar all the same", !his.html.includes("data-host-shortcuts") && !his.html.includes("data-site-now") && his.html.includes('class="warm-hello"'));
      // What a page hands to the parts that run in the browser travels inside the page itself. So the whole reply is
      // searched, not only what is drawn. The minute's refresh is made by the same code with the same data, but it is
      // not fetched here: that, and a note staying open over it, is tried in a real browser.
      check("nor in what the first page hands to the parts that run in the browser; the host's page does hold it there", !aboutHanded(his.text) && aboutHanded(hers.text) && hers.text.includes(noteText));
      const sellers = await signUp("sellerlogin");
      const sellersCall = await call({ hostId: sellers.id, customerId: regular.id, startsInMinutes: 600 });
      await requestOf(sellersCall);
      const another = await page("/", sellers.jar);
      check("another host, with a call of the same customer, sees nothing of this host's note or count", detailsOf(another.html, sellersCall.id).includes('data-customer-before="0"') && !another.text.includes(noteText) && !detailsOf(another.html, sellersCall.id).includes("data-customer-member"));

      // The check for several people at once against the single check, person by person.
      const abandoned = await person("abandoned");
      await db.insert(schema.bookings).values({ hostId: bri.id, customerId: abandoned.id, startsAt: new Date(Date.now() + DAY), endsAt: new Date(Date.now() + DAY + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "card", requestKey: randomUUID() });
      const onlyTest = await person("onlytest");
      const onlyTestCall = await call({ hostId: bri.id, customerId: onlyTest.id, startsInMinutes: 700 });
      await requestOf(onlyTestCall, { source: "admin" });
      const everyone = [regular.id, first.id, pausedMember.id, tester.id, onlyTest.id, seller.id, stranger.id, abandoned.id, bri.id];
      /** The single check as it was before plans/38, written out here on its own: what the new code is compared with. */
      const asBefore = async (hostId: string, customerId: string) => {
        if (hostId === customerId) return false;
        const b = schema.bookings;
        const [asked] = await db.select({ id: b.id }).from(b).where(and(eq(b.hostId, hostId), eq(b.customerId, customerId), ne(b.source, "admin"), isNotNull(b.requestedAt), or(ne(b.source, "member"), isNotNull(b.callId)))).limit(1);
        if (!asked) return false;
        const [customer] = await db.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, customerId));
        if (!customer || customer.closedAt) return false;
        const [block] = await db.select({ blockerId: schema.blocks.blockerId }).from(schema.blocks).where(or(and(eq(schema.blocks.blockerId, hostId), eq(schema.blocks.blockedId, customerId)), and(eq(schema.blocks.blockerId, customerId), eq(schema.blocks.blockedId, hostId)))).limit(1);
        return !block;
      };
      const same = async () => {
        const many = await haveAskedHost(bri.id, everyone);
        const single = await Promise.all(everyone.map((id) => hasAskedHost(bri.id, id)));
        const before = await Promise.all(everyone.map((id) => asBefore(bri.id, id)));
        return { ok: everyone.every((id, i) => many.has(id) === before[i] && single[i] === before[i]), many };
      };
      const open = await same();
      check("the check for several customers at once, and the single check, answer as the old single check did for each", open.ok);
      check("yes for her real customers, also one who has a test call as well", [regular.id, first.id, pausedMember.id, tester.id].every((id) => open.many.has(id)) && open.many.size === 4, String(open.many.size));
      check("never for a customer of a test call only, a host she booked herself, a stranger, a request abandoned at the card step, or herself", ![onlyTest.id, seller.id, stranger.id, abandoned.id, bri.id].some((id) => open.many.has(id)));
      check("an empty list and a list with the same person twice are answered plainly", (await haveAskedHost(bri.id, [])).size === 0 && (await haveAskedHost(bri.id, [regular.id, regular.id])).size === 1);
      const inside = await db.transaction(async (tx) => {
        await tx.insert(schema.blocks).values({ blockerId: regular.id, blockedId: bri.id });
        const seen = [(await haveAskedHost(bri.id, [regular.id], tx)).has(regular.id), await hasAskedHost(bri.id, regular.id, tx)];
        await tx.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, regular.id), eq(schema.blocks.blockedId, bri.id)));
        return seen;
      });
      check("asked inside a change that is not finished yet, both see that change", inside.every((answer) => answer === false));

      // A block, in either direction, with the call still on the list (a block cancels only calls that have not started, and that can fail).
      for (const [blockerId, blockedId, which] of [
        [bri.id, regular.id, "the host blocked the customer"],
        [regular.id, bri.id, "the customer blocked the host"],
      ] as const) {
        await db.insert(schema.blocks).values({ blockerId, blockedId });
        const blocked = await page("/", bri.jar);
        check(`${which}: the call that is still listed shows no details at all`, (listed(blocked.html, withRegular.id) || blocked.html.includes(`data-next-call="${withRegular.id}"`)) && detailsOf(blocked.html, withRegular.id) === "" && !blocked.text.includes(noteText) && !blocked.text.includes(`Advice on my first video ${RUN}`));
        check("  and the two checks still agree", (await same()).ok && !(await same()).many.has(regular.id) && (await hostNotesAbout(bri.id, [regular.id])).size === 0);
        await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, blockerId), eq(schema.blocks.blockedId, blockedId)));
      }
      check("unblocked, the details are back", detailsOf((await page("/", bri.jar)).html, withRegular.id).includes("data-host-note"));
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, first.id));
      const closed = await page("/", bri.jar);
      check("a customer whose account is closed: the call that is still listed shows no details", listed(closed.html, withFirst.id) && detailsOf(closed.html, withFirst.id) === "" && !closed.text.includes(`Sponsors question ${RUN}`) && (await same()).ok);
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, first.id));

      // A customer paused during a call that is under way (plans/45-phone-apps/09a-what-is-built-put-right.md, decision
      // 6): a pause cancels only calls that have not started, so the call stays on the host's home page. His words, his
      // ID mark, her note about him and his photo are gone from it, and the photo's own address refuses her. (The
      // website's home page and the phone app's Home and Calls read the same function, src/lib/home/customer-details.ts.
      // The website's own calls page lists only calls that are over, which never carry a customer's details.)
      {
        const underWay = await call({ hostId: bri.id, customerId: regular.id, startsInMinutes: -5 });
        await requestOf(underWay, { words: `Words during the call ${RUN}` });
        const photoAddress = () => send(`/host-photos/${regularsPhoto.id}`, { jar: bri.jar });
        const shown = (page0: { html: string }) => listed(page0.html, underWay.id) || page0.html.includes(`data-next-call="${underWay.id}"`);
        try {
          const asItIs = await page("/", bri.jar);
          check("(as things stand, the call under way carries his words, his ID mark and his photo on the host's home page)", asItIs.status === 200 && shown(asItIs) && words(detailsOf(asItIs.html, underWay.id)).includes(`Words during the call ${RUN}`) && detailsOf(asItIs.html, underWay.id).includes("data-customer-id") && asItIs.html.includes(`/host-photos/${regularsPhoto.id}`) && (await photoAddress()).status === 200, `${asItIs.status}`);
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, regular.id));
          const during = await page("/", bri.jar);
          check("the row of the call under way stays on her home page, without the paused customer's words, ID mark, note or photo", during.status === 200 && shown(during) && detailsOf(during.html, underWay.id) === "" && !during.text.includes(`Words during the call ${RUN}`) && !during.text.includes(noteText) && !during.text.includes(regularsPhoto.id), `${during.status} ${words(detailsOf(during.html, underWay.id)).slice(0, 120)}`);
          check("nor do his other calls with her show anything of him while he is paused", detailsOf(during.html, withRegular.id) === "" && !during.text.includes(`Advice on my first video ${RUN}`));
          check("and the photo's own address refuses the host", (await photoAddress()).status === 404);
          await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, regular.id));
          // A host whose own pause is the only thing in the way keeps what is hers.
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, bri.id));
          const hers = await page("/", bri.jar);
          check("a paused host keeps what is hers while her own pause is the only thing in the way: the details and the photo", shown(hers) && words(detailsOf(hers.html, underWay.id)).includes(`Words during the call ${RUN}`) && (await photoAddress()).status === 200, `${hers.status}`);
        } finally {
          await db.update(schema.user).set({ pausedAt: null }).where(inArray(schema.user.id, [regular.id, bri.id]));
          // The call under way goes again, so that what follows finds the home page as it was.
          await db.delete(schema.bookings).where(eq(schema.bookings.callId, underWay.id));
          await db.delete(schema.calls).where(eq(schema.calls.id, underWay.id));
        }
        check("with the pause lifted and that call gone, the details of her next call are back", detailsOf((await page("/", bri.jar)).html, withRegular.id).includes("data-host-note"));
      }

      // Requests, to answer on the home page.
      const asking = [await person("ask1"), await person("ask2")];
      const sameTime = await Promise.all(asking.map((who, i) => waitingRequest(bri.id, who.id, 3 * 24 * 60, `Request words ${i} ${RUN}`)));
      const fromRegular = await waitingRequest(bri.id, regular.id, 4 * 24 * 60, `A request from the regular ${RUN}`);
      const withRequests = await page("/", bri.jar);
      const list = withRequests.html.slice(withRequests.html.indexOf('data-request-list="home"'));
      check("the requests are on the home page, each with Accept and Decline that come back to it", [...sameTime, fromRegular].every((b) => list.includes(`data-request="${b.id}"`)) && count(list, 'name="from" value="home"') === 6 && count(list, ">Accept</button>") === 3 && count(list, ">Decline</button>") === 6, `${count(list, 'name="from" value="home"')} return fields, ${count(list, ">Accept</button>")} Accept, ${count(list, ">Decline</button>")} Decline (two a request since plans/155 part 5: the button, and the one in the box that asks first)`);
      // (plans/69, choice O3: Accept ends the other requests for a time at once, so she proposes first and accepts last.)
      // That line is gone (plans/135-a-clashing-request-stays.md): accepting one no longer ends the others.
      check("where two people asked for one time, no line says any more that accepting one ends the others", count(list, "data-propose-first") === 0 && !words(list).includes("Accepting one ends the others"));
      check("people who asked for the same time sit together", words(list).includes("2 people asked for this time. Choose one."));
      // (plans/100: the regular has had two calls with her that count; the two who share a time have had none.)
      check("a request from someone she has talked with says how often, and only that one does", count(list, "data-calls-before=") === 1 && list.slice(list.indexOf(`data-request="${fromRegular.id}"`)).includes('data-calls-before="2"') && words(list).includes("2 calls before, the last on"), `${count(list, "data-calls-before=")} lines`);
      check("with the customer's words, and her note folded", words(list).includes(`Request words 0 ${RUN}`) && list.slice(list.indexOf(`data-request="${fromRegular.id}"`)).includes('data-host-note="folded"'));
      const more = await Promise.all([5, 6, 7, 8, 9].map((days, i) => waitingRequest(bri.id, asking[0].id, days * 24 * 60 + i, `More ${i} ${RUN}`)));
      const many = await page("/", bri.jar);
      check(`only the first ${HOME.requestTimesShown} times asked for are shown, with the way to all of them`, count(many.html, "data-request=") === HOME.requestTimesShown + 1 && !many.html.includes(`data-request="${more[4].id}"`) && many.words.includes("See all 8 requests") && many.html.includes('href="/host/requests"'), `${count(many.html, "data-request=")} shown`);
      const requestsPage = await page("/host/requests", bri.jar);
      check("the requests page shows all of them, with its own return field, and the note folded", count(requestsPage.html, "data-request=") === 8 && count(requestsPage.html, 'name="from" value="requests"') === 16 && !requestsPage.html.includes('name="from" value="home"') && requestsPage.html.includes('data-host-note="folded"'), `${count(requestsPage.html, "data-request=")} shown`);
      check("the customer who asked sees no list of requests to answer", !(await page("/", regular.jar)).html.includes("data-request-list"));

      // Newest first (plans/69, choice E). Until here every request was sent in the same instant, which reads as "the sooner call first".
      {
        await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() + 2 * MINUTE) }).where(eq(schema.bookings.id, more[4].id));
        await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() + MINUTE) }).where(eq(schema.bookings.id, sameTime[1].id));
        const shownOn = async (path: string) => {
          const html = (await page(path, bri.jar)).html;
          return { html, order: [...html.slice(html.indexOf("data-request-list=")).matchAll(/data-request="([^"]+)"/g)].map((m) => m[1]) };
        };
        const home = await shownOn("/");
        check(`with seven times asked for, the time with the newest request is the first of the ${HOME.requestTimesShown} shown, though it is the latest by date; the time that was fifth is no longer shown`, home.order[0] === more[4].id && home.order.length === HOME.requestTimesShown + 1 && !home.order.includes(more[2].id) && !home.order.includes(more[3].id), home.order.map((id) => id.slice(0, 4)).join());
        // (plans/100: inside a time, whoever has had the most calls with her; these two have had none, so whoever asked first.)
        check("one new request moves its whole time up, and inside a time two new people stand in the order they asked", home.order[1] === sameTime[0].id && home.order[2] === sameTime[1].id);
        const list = home.html.slice(home.html.indexOf("data-request-list="));
        check("each with who asked", [asking[0].name, asking[1].name, regular.name].every((name) => words(list).includes(name)));
        check('under the heading "Requests for me", above the calendar', home.html.includes("data-requests-to-answer") && words(home.html).includes("Requests for me") && home.html.indexOf("data-requests-to-answer") < home.html.indexOf("data-calendar") && home.html.indexOf("data-next-call") < home.html.indexOf("data-requests-to-answer") && home.html.indexOf("data-next-call") >= 0);
        const all = await shownOn("/host/requests");
        check("the requests page uses the same order, for all eight", all.order.length === 8 && all.order.slice(0, 3).join() === [more[4].id, sameTime[0].id, sameTime[1].id].join() && all.order.slice(3).join() === [fromRegular.id, more[0].id, more[1].id, more[2].id, more[3].id].join(), all.order.map((id) => id.slice(0, 4)).join());
        await db.update(schema.bookings).set({ requestedAt: now }).where(inArray(schema.bookings.id, [more[4].id, sameTime[1].id]));
      }
      // A request that is still waiting although the account was closed, or a block was made (ending it can fail). Its
      // two people may no longer act, so it is not on a list at all, nor in its number, as if it had been ended
      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6). Until that part, this check expected both
      // requests to stay on the two lists with the customer's name and nothing else; that is turned round here.
      await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, asking[1].id));
      await db.insert(schema.blocks).values({ blockerId: regular.id, blockedId: bri.id });
      for (const [path, where] of [
        ["/", "the home page"],
        ["/host/requests", "the requests page"],
      ] as const) {
        const shown = await page(path, bri.jar);
        const html = shown.html;
        const rowOf = (id: string) => html.slice(html.indexOf(`data-request="${id}"`), html.indexOf("Decline", html.indexOf(`data-request="${id}"`)));
        const openRow = rowOf(sameTime[0].id);
        check(`${where}: a request of a closed account, and one across a block, are not on the list at all`, !html.includes(`data-request="${sameTime[1].id}"`) && !html.includes(`data-request="${fromRegular.id}"`) && !html.includes(`Request words 1 ${RUN}`) && !html.includes(`A request from the regular ${RUN}`) && !html.includes(asking[1].name), `${count(html, "data-request=")} shown`);
        // Eight requests waited; six are left. (The time two people asked for is now one person's.)
        // The number the page itself says (the home page in its link to all of them, the requests page in its heading), and on the requests page the rows drawn.
        check("  nor in its number", (path === "/" ? shown.words.includes("See all 6 requests") : shown.words.includes("Requests for calls (6)") && count(html, "data-request=") === 6) && !shown.words.includes("2 people asked for this time. Choose one."), `${count(html, "data-request=")} shown`);
        check("  and the open request beside them is still there, with its details", html.includes(`data-request="${sameTime[0].id}"`) && words(openRow).includes(`Request words 0 ${RUN}`) && openRow.includes("Rating: New"));
      }
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, asking[1].id));
      await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, regular.id), eq(schema.blocks.blockedId, bri.id)));

      // Accept and Decline do what they did (the buttons call these two steps).
      {
        const { accept, decline } = await import("../src/lib/booking/bookings");
        const hostHome = async () => (await page("/", bri.jar)).html;
        await decline({ bookingId: more[0].id, hostId: bri.id, now: new Date() });
        const afterDecline = await hostHome();
        check("Decline ends that one request, and the others stay", !afterDecline.includes(`data-request="${more[0].id}"`) && afterDecline.includes(`data-request="${sameTime[0].id}"`) && afterDecline.includes(`data-request="${sameTime[1].id}"`));
        const accepted = await accept({ bookingId: sameTime[0].id, hostId: bri.id, now: new Date() });
        calls.push(accepted.callId);
        const afterAccept = await hostHome();
        const [other] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, sameTime[1].id));
        // The other request stays, without Accept (plans/135-a-clashing-request-stays.md).
        check("Accept books the call, which is on her calendar's list; the other request for that time stays, with a line in place of Accept", listed(afterAccept, accepted.callId) && !afterAccept.includes(`data-request="${sameTime[0].id}"`) && afterAccept.includes(`data-request="${sameTime[1].id}"`) && afterAccept.includes(`data-time-taken="${sameTime[1].id}"`) && afterAccept.includes("You are no longer free at this time.") && other.stage === "waiting", other.stage);
      }

      // A host whose profile waits for approval again still has hosting to do.
      await db.update(schema.hostProfiles).set({ status: "pending" }).where(eq(schema.hostProfiles.userId, bri.id));
      const pending = await page("/", bri.jar);
      check("a host waiting for approval again keeps the shortcuts and the details, without the link to a page nobody can open", pending.html.includes("data-host-shortcuts") && !pending.html.includes(`href="/@${bri.handle}"`) && detailsOf(pending.html, withRegular.id) !== "");
      check('and no slide for "Available now", which is only for a host whose profile is approved', !pending.html.includes("data-site-now"));
    }

    // ----------------------------------------------------------------------
    console.log("\n9. What the calendar is handed (plans/43)");
    {
      const { splitAfterRefunds } = await import("../src/lib/payments/pricing");
      const { formatMoney } = await import("../src/lib/payments/access");
      const cal = await asHost(await signUp("cal"), "cal", `Cal Display ${RUN}`);
      const guest = await signUp("guest");
      const seller = await host("calseller", `Calseller Display ${RUN}`);
      const outsider = await signUp("outsider");
      /** A charge that went through: 4.9% and 30 cents are Connect's, the rest the host's. */
      const charge = async (row: { id: string; startsAt: Date; endsAt: Date }, cents: number, refundedCents = 0) => {
        const fee = Math.round(cents * 0.049) + 30;
        await db.insert(schema.payments).values({ callId: row.id, coversFrom: row.startsAt, coversUntil: row.endsAt, pricePer15Cents: 2000, bookedCents: cents, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: cents, chargedAt: row.endsAt, originalFeeCents: fee, originalHostShareCents: cents - fee, refundedCents });
        return formatMoney(splitAfterRefunds({ chargeCents: cents, refundedCents, originalHostShareCents: cents - fee }).hostShareCents);
      };
      const paid = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: -2 * 24 * 60 });
      const earnedPaid = await charge(paid, 4137);
      // What the customer wrote when asking for that finished call belongs to no call that is over.
      await requestOf(paid, { words: `Words of a finished call ${RUN}` });
      // A second customer, whose only call with her is over, with a photo she would be handed for a call that is not.
      const pastGuest = await person("pastguest");
      const pastOnly = await call({ hostId: cal.id, customerId: pastGuest.id, startsInMinutes: -6 * 24 * 60 });
      await requestOf(pastOnly, { words: `Words of the past guest ${RUN}` });
      const [pastGuestsPhoto] = await db.insert(schema.hostPhotos).values({ userId: pastGuest.id, network: "upload", width: 8, height: 8, byteLength: 1, sha256: randomUUID(), bytes: Buffer.from("x"), takenAt: now, checkedBy: "homecheck", rulesVersion: "homecheck" }).returning({ id: schema.hostPhotos.id });
      const halfBack = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: -3 * 24 * 60 });
      const earnedHalf = await charge(halfBack, 4263, 2100);
      const held = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: -4 * 24 * 60 });
      await db.insert(schema.payments).values({ callId: held.id, coversFrom: held.startsAt, coversUntil: held.endsAt, pricePer15Cents: 2000, bookedCents: 4391, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "held" });
      const cancelled = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: -24 * 60, cancelled: true });
      const longAgo = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: -30 * 24 * 60 });
      const coming = await call({ hostId: cal.id, customerId: guest.id, startsInMinutes: 26 * 60 });
      await requestOf(coming, { words: `Calendar words ${RUN}` });
      const sheBooked = await call({ hostId: seller.id, customerId: cal.id, startsInMinutes: -5 * 24 * 60 });
      const sellersShare = await charge(sheBooked, 2519);

      const hers = await page("/", cal.jar);
      check("a host's home page has the calendar", hers.html.includes("data-calendar"));
      check("it is handed her finished calls of the days around today, the coming one, and the call she booked", [paid, halfBack, held, coming, sheBooked].every((c) => hers.text.includes(c.id)));
      check("never a cancelled call, and not one from a month ago", !hers.text.includes(cancelled.id) && !hers.text.includes(longAgo.id));
      check("a finished call she hosted comes with what it earned: her share of the charge", hers.text.includes(earnedPaid) && earnedPaid === "$39.04", earnedPaid);
      check("a refund in part lowers it", hers.text.includes(earnedHalf) && earnedHalf !== formatMoney(4263 - Math.round(4263 * 0.049) - 30), earnedHalf);
      check("a call with nothing charged comes with no figure, only its own words", hers.text.includes("$43.91 held") && count(hers.text, "$43.91") === count(hers.text, "$43.91 held"));
      check("a call she booked comes with what she was charged, never with what its host earned", hers.text.includes("Charged $25.19") && !hers.text.includes(sellersShare), sellersShare);
      // Her next call is tomorrow, so there is no card. The call's row keeps the customer's details then (plans/69, choice F4).
      const plainList = hers.html.match(/<ul[^>]*data-days="plain"[\s\S]*?<\/ul>/)?.[0] ?? "";
      check("a host with a call tomorrow and no card still sees that customer's details, once, in the calendar's row", !hers.html.includes("data-next-call") && count(hers.html, "data-customer-details=") === 1 && plainList.includes(`data-customer-details="${coming.id}"`) && words(plainList).includes(`Calendar words ${RUN}`));
      // Searched in everything the page hands over, not only in what is drawn before the calendar is laid out.
      check("a finished call is handed over without what its customer wrote, and without their photo", hers.text.includes(pastOnly.id) && !hers.text.includes(`Words of a finished call ${RUN}`) && !hers.text.includes(`Words of the past guest ${RUN}`) && !hers.text.includes(pastGuestsPhoto.id));

      // Part two: the times people asked her for, and the figures behind the total.
      const askedAt = new Date(Math.floor((Date.now() + 50 * 60 * MINUTE) / 1000) * 1000);
      const ask = (customerId: string, minutes: number, words: string) =>
        db.insert(schema.bookings).values({ hostId: cal.id, customerId, startsAt: askedAt, endsAt: new Date(askedAt.getTime() + minutes * MINUTE), lengthMinutes: minutes, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: words, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) });
      await ask(guest.id, 30, `Ask words one ${RUN}`);
      await ask(outsider.id, 15, `Ask words two ${RUN}`);
      /**
       * What the calendar is handed, read back from the page: the page's data arrives in pieces, each
       * written as a string inside a script. The pieces are put together again and the calendar's own
       * part (it starts with its calls) is read as what it is, so each call and each time asked for
       * can be looked at field by field. Null when the page hands the calendar nothing. (In that
       * data, words that begin with a dollar sign are written with two: "$$39.04" is "$39.04".)
       */
      type Handed = { allTimeCents?: number; calls: Array<Record<string, unknown> & { id: string }>; asks: Array<Record<string, unknown>>; own: Array<Record<string, unknown>>; kept: Array<Record<string, unknown>> };
      const handedTo = (raw: string): Handed | null => {
        const data = [...raw.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((piece) => JSON.parse(piece[1]) as string).join("");
        // The calendar is handed its words first since plans/171, piece 2d (`"said":{…}`), then the calls.
  const calls = data.indexOf('"calls":[');
  const from = calls < 0 ? -1 : data[calls - 1] === "{" ? calls - 1 : data.lastIndexOf('{"said":{', calls);
        if (from < 0) return null;
        let depth = 0;
        let inWords = false;
        for (let at = from; at < data.length; at++) {
          const letter = data[at];
          if (inWords) {
            if (letter === "\\") at++;
            else if (letter === '"') inWords = false;
          } else if (letter === '"') inWords = true;
          else if (letter === "{" || letter === "[") depth++;
          else if ((letter === "}" || letter === "]") && --depth === 0) return JSON.parse(data.slice(from, at + 1)) as Handed;
        }
        return null;
      };
      const callIn = (handed: Handed | null, id: string) => handed?.calls.find((one) => one.id === id) as (Record<string, unknown> & { earned?: { text: string; cents: number; soFar: boolean } }) | undefined;
      /** One time asked for, and nothing else in it: exactly these three fields with these values. */
      const isAsk = (ask: Record<string, unknown> | undefined, minutes: number, count: number) =>
        Boolean(ask) && Object.keys(ask!).sort().join() === "count,endsAt,startsAt" && ask!.startsAt === askedAt.toISOString() && ask!.endsAt === new Date(askedAt.getTime() + minutes * MINUTE).toISOString() && ask!.count === count;
      const withAsks = await page("/", cal.jar);
      const hersHanded = handedTo(withAsks.text);
      check("a time two people asked her for is handed to the calendar as one block: its start, the end of the longer call, the number 2, and nothing else", hersHanded?.asks.length === 1 && isAsk(hersHanded.asks[0], 30, 2), JSON.stringify(hersHanded?.asks ?? "nothing handed over"));
      const paidHanded = callIn(hersHanded, paid.id);
      check("a finished call she hosted is handed over with what it earned, as words and as a number, and its money is settled", paidHanded?.earned?.cents === 3904 && paidHanded.earned.text.replace(/^\$\$/, "$") === earnedPaid && paidHanded.earned.soFar === false && !("moneyOpen" in paidHanded), JSON.stringify(paidHanded?.earned ?? null));
      const heldHanded = callIn(hersHanded, held.id);
      check("a finished call whose money is still held comes with no figure, and marked as not settled", heldHanded !== undefined && !("earned" in heldHanded) && heldHanded.moneyOpen === true, JSON.stringify(heldHanded ?? null).slice(0, 200));
      // The line over the calendar (plans/95-calendar-week-line.md): what is still to come, and the all-time total.
      const scheduledOf = (one: Record<string, unknown> | undefined) => (one?.scheduled as { cents: number } | undefined)?.cents;
      check('her share of the money still held for that call is handed over as "scheduled": $43.91 less 4.9% and 30 cents', scheduledOf(heldHanded) === 4146, JSON.stringify(heldHanded?.scheduled ?? null));
      check("a call that is charged, and a free call that is coming, come with nothing scheduled", paidHanded !== undefined && !("scheduled" in paidHanded) && callIn(hersHanded, coming.id) !== undefined && !("scheduled" in callIn(hersHanded, coming.id)!));
      // More time asked for during that call and not answered yet has a payment already: it adds nothing. Then the call is
      // stopped with its red button 12 minutes in: at most those 12 minutes can still be charged ($16.00, so $14.92 for her).
      {
        const [more] = await db.insert(schema.callExtensions).values({ callId: held.id, minutes: 15, oldEndsAt: held.endsAt, newEndsAt: new Date(held.endsAt.getTime() + 15 * MINUTE), priceCents: 2000 }).returning({ id: schema.callExtensions.id });
        await db.insert(schema.payments).values({ callId: held.id, extensionId: more.id, coversFrom: held.endsAt, coversUntil: new Date(held.endsAt.getTime() + 15 * MINUTE), pricePer15Cents: 2000, bookedCents: 2000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "held" });
        const withMore = scheduledOf(callIn(handedTo((await page("/", cal.jar)).text), held.id));
        await db.update(schema.calls).set({ safetyEndedAt: new Date(held.startsAt.getTime() + 12 * MINUTE) }).where(eq(schema.calls.id, held.id));
        const stopped = scheduledOf(callIn(handedTo((await page("/", cal.jar)).text), held.id));
        await db.update(schema.calls).set({ safetyEndedAt: null }).where(eq(schema.calls.id, held.id));
        await db.delete(schema.payments).where(eq(schema.payments.extensionId, more.id));
        await db.delete(schema.callExtensions).where(eq(schema.callExtensions.id, more.id));
        check("more time that was asked for and not accepted adds nothing to what is scheduled", withMore === 4146, `${withMore}`);
        check("for a call stopped with its red button, only the price of the time before the stop is scheduled", stopped === 1492, `${stopped}`);
      }
      // Her share of the two charges, the refund in part taken off. The call a month ago and the cancelled one were never charged; the call she booked earned its own host, not her.
      const centsOf = (money: string) => Math.round(Number(money.replace(/[$,]/g, "")) * 100);
      check("the all-time total she is handed is her share of every charge for calls she hosted, after refunds, and nothing of a call she booked", hersHanded?.allTimeCents === centsOf(earnedPaid) + centsOf(earnedHalf), `${hersHanded?.allTimeCents} against ${centsOf(earnedPaid)} + ${centsOf(earnedHalf)}`);
      // "Count everything" (the founder, 7 December 2026): a tip for one of her calls ($5.00 for her) and a member's unused
      // time of a month ($12.34 for her) are in the all-time total too. Pretended: written straight into the database.
      {
        const allTimeBefore = hersHanded?.allTimeCents ?? -1;
        const takenAt = new Date(Date.now() - 3 * DAY);
        const noFee = { feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0 };
        let withAll = -1;
        let givers = -1;
        try {
          const [tip] = await db.insert(schema.contributions).values({ hostId: cal.id, contributorId: guest.id, amountCents: 546, status: "ended", endedAt: takenAt, endedHow: "paid", requestKey: randomUUID(), kind: "tip", callId: paid.id, tipCents: 500 }).returning({ id: schema.contributions.id });
          const charge = `ch_homecheck${randomUUID().replace(/-/g, "")}`;
          const [tipPayment] = await db.insert(schema.contributionPayments).values({ contributionId: tip.id, number: 1, originKey: `homecheck-${randomUUID()}`, amountCents: 546, ...noFee, stripeChargeId: charge, status: "taken", takenAt, takenCents: 546 }).returning({ id: schema.contributionPayments.id });
          await db.insert(schema.payments).values({ kind: "contribution", contributionPaymentId: tipPayment.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 0, bookedCents: 546, ...noFee, status: "charged", chargedCents: 546, chargedAt: takenAt, originalFeeCents: 46, originalHostShareCents: 500, stripeChargeId: charge });
          const [membership] = await db.insert(schema.memberships).values({ hostId: cal.id, customerId: guest.id, status: "ended", period: 1 }).returning({ id: schema.memberships.id });
          const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 40 * DAY) }).returning({ id: schema.membershipAgreements.id });
          const [month] = await db
            .insert(schema.membershipMonths)
            .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `homecheck-${randomUUID()}`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, ...noFee, startsAt: new Date(Date.now() - 35 * DAY), endsAt: new Date(Date.now() - 5 * DAY) } as typeof schema.membershipMonths.$inferInsert)
            .returning({ id: schema.membershipMonths.id });
          await db.insert(schema.payments).values({ kind: "member_expired", monthId: month.id, coversFrom: takenAt, coversUntil: takenAt, pricePer15Cents: 750, bookedCents: 1300, ...noFee, status: "charged", chargedCents: 1300, chargedAt: takenAt, originalFeeCents: 66, originalHostShareCents: 1234 });
          withAll = handedTo((await page("/", cal.jar)).text)?.allTimeCents ?? -1;
          // The one who gave the tip and paid for the month hosted nothing: none of it is theirs.
          givers = handedTo((await page("/", guest.jar)).text)?.allTimeCents ?? -1;
        } finally {
          // Whatever of it was written, found again by whose it is: this host's tips and her members' months, and nothing else.
          const tips = (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(eq(schema.contributions.hostId, cal.id))).map((row) => row.id);
          const tipPayments = tips.length ? (await db.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, tips))).map((row) => row.id) : [];
          const memberships = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(eq(schema.memberships.hostId, cal.id))).map((row) => row.id);
          const months = memberships.length ? (await db.select({ id: schema.membershipMonths.id }).from(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships))).map((row) => row.id) : [];
          if (tipPayments.length) await db.delete(schema.payments).where(inArray(schema.payments.contributionPaymentId, tipPayments));
          if (months.length) await db.delete(schema.payments).where(inArray(schema.payments.monthId, months));
          if (tipPayments.length) await db.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, tipPayments));
          if (tips.length) await db.delete(schema.contributions).where(inArray(schema.contributions.id, tips));
          if (months.length) await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, months));
          if (memberships.length) {
            await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships));
            await db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships));
          }
        }
        check("the all-time total counts everything she earned: with a tip and a member's unused month it is $17.34 more", allTimeBefore >= 0 && withAll === allTimeBefore + 500 + 1234, `${allTimeBefore} then ${withAll}`);
        check("and the person who gave the tip and paid for the month is handed a total of nothing", givers === 0, `${givers}`);
      }
      const bookedHanded = callIn(hersHanded, sheBooked.id);
      check("the call she booked with another host comes with neither, and without anything about its customer", bookedHanded !== undefined && !("earned" in bookedHanded) && !("moneyOpen" in bookedHanded) && !("about" in bookedHanded) && bookedHanded.hosting === false);

      // A host whose first requests wait before she has had any call still gets the calendar, with them on it.
      const firstTimer = await asHost(await signUp("firsttimer"), "firsttimer", `Firsttimer Display ${RUN}`);
      await db.insert(schema.bookings).values({ hostId: firstTimer.id, customerId: guest.id, startsAt: askedAt, endsAt: new Date(askedAt.getTime() + 15 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) });
      const firstTimers = await page("/", firstTimer.jar);
      const firstHanded = handedTo(firstTimers.text);
      check("a host with a request and no call yet has the calendar, with that time on it and no call", firstTimers.html.includes("data-calendar") && firstHanded?.calls.length === 0 && firstHanded.asks.length === 1 && isAsk(firstHanded.asks[0], 15, 1), JSON.stringify(firstHanded ?? "nothing handed over"));

      // A time she keeps for one person, a proposed one included, is on her calendar (plans/69, part 4, choice H); and
      // "Propose another time" is on a waiting request (choice O). (She is given a calendar of her own: the form needs its time zone.)
      {
        await db.insert(schema.hostCalendars).values({ userId: firstTimer.id, timeZone: "America/New_York", lengths: "15,30" }).onConflictDoNothing();
        const keptAt = new Date(askedAt.getTime() + 2 * 60 * MINUTE);
        const [keptTime] = await db.insert(schema.keptTimes).values({ hostId: firstTimer.id, customerId: guest.id, startsAt: keptAt, lengthMinutes: 30, expiresAt: new Date(Date.now() + DAY) }).returning();
        const [rightNow] = await db.insert(schema.bookings).values({ hostId: firstTimer.id, customerId: guest.id, source: "now", startsAt: new Date(Date.now() + 5 * MINUTE), endsAt: new Date(Date.now() + 20 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) }).returning();
        try {
          const [booked] = await db.select({ id: schema.bookings.id }).from(schema.bookings).where(and(eq(schema.bookings.hostId, firstTimer.id), eq(schema.bookings.startsAt, askedAt)));
          const keepers = await page("/", firstTimer.jar);
          const kept = handedTo(keepers.text)?.kept ?? [];
          check("a time she proposed is handed to her calendar: its id, the person's name, its start and end, and nothing else", kept.length === 1 && Object.keys(kept[0]).sort().join() === "endsAt,id,name,startsAt" && kept[0].id === keptTime.id && kept[0].name === guest.name && kept[0].startsAt === keptAt.toISOString() && kept[0].endsAt === new Date(keptAt.getTime() + 30 * MINUTE).toISOString(), JSON.stringify(kept));
          const theirs = await page("/", guest.jar);
          check("the person it is kept for is handed no kept time on their own calendar", handedTo(theirs.text)?.kept.length === 0 && !theirs.text.includes(keptTime.id));
          for (const [path, from] of [["/", "home"], ["/host/requests", "requests"]] as const) {
            const html = (await page(path, firstTimer.jar)).html;
            const form = html.slice(html.indexOf(`data-propose-fold="${booked.id}"`), html.indexOf("</form>", html.indexOf(`data-propose="${booked.id}"`)));
            check(`"Propose another time" is on a waiting request (${path}), with the calendar of plan 131 in her calendar's time zone and the way back to this page; not on a request for a call right now`, html.includes(`data-request="${rightNow.id}"`) && !html.includes(`data-propose="${rightNow.id}"`) && !html.includes(`data-propose-fold="${rightNow.id}"`) && html.includes(`data-propose="${booked.id}"`) && words(form).includes("Propose another time") && words(form).includes("Times are in your calendar's time zone, America/New York.") && form.includes(`name="id" value="${booked.id}"`) && form.includes(`name="from" value="${from}"`) && form.includes('name="zone" value="America/New_York"'), words(form).slice(0, 200));
          }
          // The link in the customer's message, opened as the customer, while the proposal is open and after it has expired.
          // (For that she must be bookable, and he past the identity check a free call needs: both only for these lines.)
          await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: firstTimer.id, weekday, startMinute: 0, endMinute: 1440 })));
          const [passed] = await db.insert(schema.identityChecks).values({ userId: guest.id, stripeSessionId: `vs_homecheck_${randomUUID()}`, status: "verified", adult: true, checkedAt: now }).returning({ id: schema.identityChecks.id });
          const [{ handle }] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, firstTimer.id));
          const link = `/@${handle}/book?kept=${keptTime.id}`;
          // For these two lines she has a confirmed account: it stands right under the page's title, which says her name (15 December 2026).
          await db.insert(schema.socialAccounts).values({ userId: firstTimer.id, network: "youtube", nameTyped: `hckept${RUN}`, nameKey: `hckept${RUN}`, url: `https://example.test/youtube/hckept${RUN}`, code: "check", codeExpiresAt: new Date(Date.now() + DAY), claimedAt: now, confirmedAt: now });
          const openLink = await page(link, guest.jar);
          await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, firstTimer.id));
          check("the page that books a kept time shows her confirmed account right under its title, and does not write her name a second time", new RegExp(`</h1><p[^>]*data-host-account[^>]*>YouTube @hckept${RUN}</p>`).test(openLink.html) && !openLink.html.includes("data-host-heading"), openLink.html.match(/<h1[\s\S]{0,300}/)?.[0] ?? "");
          check("while the proposal is open, its link offers the customer the booking of that very time", openLink.html.includes('data-request-box="ok"') && words(openLink.html).includes("Book this call") && words(openLink.html).includes("kept for you") && !words(openLink.html).includes("That time is no longer open"), words(openLink.html).slice(0, 200));
          // The box on her page says until when a proposed time is kept (plans/69, part 6: the same sentence the phone apps are sent).
          const hostPage = await page(`/@${handle}`, guest.jar);
          check('the box on her page says "Kept for me until" and the moment it expires, for him and for nobody signed out', hostPage.html.includes("data-kept-until") && words(hostPage.html).includes("Kept for me until") && !(await page(`/@${handle}`)).html.includes("data-kept-until"), words(hostPage.html).slice(0, 200));
          await db.update(schema.keptTimes).set({ expiresAt: new Date(Date.now() - MINUTE) }).where(eq(schema.keptTimes.id, keptTime.id));
          const expiredLink = await page(link, guest.jar);
          check('once it has expired, the same link says "That time is no longer open", with no booking form and no button', words(expiredLink.html).includes("That time is no longer open") && !expiredLink.html.includes('data-request-box="ok"') && !expiredLink.html.includes("data-request-send") && !words(expiredLink.html).includes("Book this call"), words(expiredLink.html).slice(0, 200));
          await db.delete(schema.identityChecks).where(eq(schema.identityChecks.id, passed.id));
          await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, firstTimer.id));
          check("once it has expired it is no longer on her calendar", handedTo((await page("/", firstTimer.jar)).text)?.kept.length === 0);
        } finally {
          await db.delete(schema.bookings).where(eq(schema.bookings.id, rightNow.id));
          await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, keptTime.id));
          await db.delete(schema.hostCalendars).where(eq(schema.hostCalendars.userId, firstTimer.id));
        }
      }

      const his = await page("/", guest.jar);
      const hisHanded = handedTo(his.text);
      const theirCalls = [paid, halfBack, held, coming].map((c) => callIn(hisHanded, c.id));
      check("and no call of theirs with anything scheduled, and an all-time total of nothing: they hosted none", theirCalls.every((one) => one !== undefined && !("scheduled" in one)) && hisHanded?.allTimeCents === 0, `${hisHanded?.allTimeCents}`);
      check("the person who asked is handed an empty list of times", hisHanded !== null && hisHanded.asks.length === 0, JSON.stringify(hisHanded?.asks ?? "nothing handed over"));
      check("and their own two requests, which the host who was asked is not handed", hisHanded?.own.length === 2 && hersHanded?.own.length === 0, JSON.stringify(hisHanded?.own ?? "nothing handed over").slice(0, 200));
      check("and each of their calls, finished or coming, without what it earned, whether its money is open, or anything a host is told about a customer", theirCalls.every((one) => one !== undefined && one.hosting === false && !("earned" in one) && !("moneyOpen" in one) && !("about" in one)), JSON.stringify(theirCalls.map((one) => (one ? Object.keys(one).sort().join() : "missing"))).slice(0, 300));
      check("the customer of those calls is handed the same calls, and nothing a host earned", [paid, halfBack, held, coming].every((c) => his.text.includes(c.id)) && !his.text.includes(earnedPaid) && !his.text.includes(earnedHalf) && !earnedHanded(his.text) && !his.text.includes(`Calendar words ${RUN}`));
      check("and never the call their host booked with someone else", !his.text.includes(sheBooked.id));
      const nobody = await page("/", outsider.jar);
      // (They asked her for a call themselves, so they have a calendar now: with that one request of their own, and no call.)
      const nobodyHanded = handedTo(nobody.text);
      check("someone else is handed none of them", ![paid, halfBack, held, coming, sheBooked, longAgo].some((c) => nobody.text.includes(c.id)) && nobodyHanded?.calls.length === 0 && nobodyHanded.own.length === 1 && nobodyHanded.asks.length === 0);

      const day = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
      const then = await page(`/?day=${day(30)}`, cal.jar);
      check("asked for a day a month ago, the calendar is handed the calls around that day instead", then.text.includes(longAgo.id) && !then.text.includes(paid.id) && then.status === 200);
      check("the coming call is still handed to the page then, though no card is shown for a call tomorrow", listed(then.html, coming.id) && !then.html.includes("data-next-call"));
      for (const bad of ["2026-02-31", "yesterday", "2026-11-23%27%3B--", ""]) {
        const read = await page(`/?day=${bad}`, cal.jar);
        if (!(read.status === 200 && read.text.includes(paid.id) && !read.text.includes(longAgo.id))) check(`a day that is not a day ("${bad}") is read as today`, false, String(read.status));
      }
      check("a day in the address that is not a real day is read as today", true);
      check("someone else asking for that day is still handed none of her calls", !(await page(`/?day=${day(30)}`, outsider.jar)).text.includes(longAgo.id));

      // ----------------------------------------------------------------------
      console.log("\n10. Her own requests on the calendar (plans/69, choices F to F3)");
      {
        // Ten people have signed up from this one network address by now: the counters are cleared again for the ones that follow.
        await db.delete(schema.rateLimit);
        const asked = await host("asked", `Asked Display ${RUN}`);
        const asker = await signUp("asker");
        /** A request of the asker's to that host, at some stage. */
        const ownRequest = async (startsInMinutes: number, more: Partial<typeof schema.bookings.$inferInsert> = {}) => {
          const startsAt = new Date(Math.floor((Date.now() + startsInMinutes * MINUTE) / 1000) * 1000);
          const [row] = await db
            .insert(schema.bookings)
            .values({ hostId: asked.id, customerId: asker.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: `Asker words ${RUN}`, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY), ...more })
            .returning();
          return row;
        };
        const waits = await ownRequest(2 * 24 * 60);
        const atCard = await ownRequest(3 * 24 * 60, { stage: "card", requestedAt: null, respondBy: null });
        const paying = await ownRequest(4 * 24 * 60, { stage: "paying", source: "member", requestedAt: null, respondBy: null });
        const farOff = await ownRequest(20 * 24 * 60);
        const ended = await ownRequest(5 * 24 * 60, { stage: "declined", endedAt: new Date(), endedReason: "declined by host" });
        // A time the host keeps for her (plans/56), which she began to book: her request for it waits for her card.
        const [kept] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, startsAt: new Date(Math.floor((Date.now() + 6 * DAY) / 1000) * 1000), lengthMinutes: 30 }).returning();
        const forKept = await ownRequest(6 * 24 * 60, { stage: "card", requestedAt: null, respondBy: null, keptTimeId: kept.id });

        const home = await page("/", asker.jar);
        const handed = handedTo(home.text);
        const ownOf = (id: string) => handed?.own.find((one) => one.id === id);
        check("someone who has nothing but requests of their own gets the calendar, with no call on it, and no welcome line", home.html.includes("data-calendar") && handed?.calls.length === 0 && !home.html.includes("data-welcome") && !home.html.includes("data-next-call"));
        const one = ownOf(waits.id);
        check("it is handed her waiting request: the host's name as on her page, the time, how it stands, where it stands (plans/141), and nothing else", Boolean(one) && Object.keys(one!).sort().join() === "answerBy,endsAt,id,name,stage,standing,startsAt,words" && (one as { standing?: string }).standing === "waiting" && one!.stage === "waiting" && one!.answerBy === null && one!.name === asked.displayName && one!.startsAt === waits.startsAt.toISOString() && one!.endsAt === waits.endsAt.toISOString() && one!.words === "waiting for the host's answer", JSON.stringify(one ?? null));
        check("also one that waits for her card, and a member's booking that waits for its month's payment", ownOf(atCard.id)?.words === "card details needed to send it" && ownOf(paying.id)?.words === "this month's payment is being taken; open it to finish the booking", `${ownOf(atCard.id)?.words} | ${ownOf(paying.id)?.words}`);
        // (plans/141-requests-on-the-home-page.md: a request the host declined stays in the list "My requests" for 24 hours, and is never on the calendar.)
        const endedRow = home.html.match(new RegExp(`<li[^>]*data-own-ended="${ended.id}"[\\s\\S]*?</li>`))?.[0] ?? "";
        check('one that the host declined is not on the calendar; "My requests" holds it for a day, with what happened and no link (plans/142)', !ownOf(ended.id) && handed?.own.length === 5 && words(endedRow).includes(asked.displayName) && words(endedRow).includes("The host could not take it") && !words(endedRow).includes("Choose another time") && !endedRow.includes("<a ") && !endedRow.includes("Cancel request"), `${handed?.own.length} | ${words(endedRow).slice(0, 120)}`);
        check("a request at the card step for a time the host keeps for her says that a card books it, as the phone app does", ownOf(forKept.id)?.words === "card details needed to book it", String(ownOf(forKept.id)?.words));
        check("a request on a day far from the days in view is handed over too, so the calendar can name it under itself with its link", Boolean(ownOf(farOff.id)));
        const rowOf = (id: string) => home.html.match(new RegExp(`<li[^>]*data-own-ask="${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
        check("the plain list, shown before the calendar is drawn, holds each of them, without a link (plans/141)", [waits, atCard, paying, farOff].every((b) => rowOf(b.id) !== "" && !rowOf(b.id).includes("/bookings/")) && words(rowOf(waits.id)).includes(asked.displayName) && words(rowOf(waits.id)).includes("My request: waiting for the host's answer"), words(rowOf(waits.id)).slice(0, 120));
        // plans/141: the list "My requests" over the calendar, where each request has what can be done with it.
        const listRow = (id: string) => home.html.match(new RegExp(`<li[^>]*data-own-request="${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
        // plans/143, rules C1 and C2: a request that waits says "Pending" after its time, and has "Open" where "Cancel request" stood.
        check('"My requests" holds every request that is alive; one that waits reads "Pending" after its time, its whole row is the way to the request with no word "Open" on it (the founder, 23 December 2026), and no "Cancel request" on the row (plans/143)', home.words.includes("My requests") && [waits, atCard, paying, farOff].every((b) => listRow(b.id) !== "") && [waits, farOff].every((b) => /<\/time>[^<]*· Pending/.test(unescape(listRow(b.id))) && !words(listRow(b.id)).includes("Open") && listRow(b.id).includes("warm-row") && listRow(b.id).includes("data-row-link") && listRow(b.id).includes(`href="/bookings/${b.id}?open=1"`) && !words(listRow(b.id)).includes("Cancel request") && !listRow(b.id).includes("data-cancel-request-sure")) && !words(listRow(atCard.id)).includes("Pending") && !words(listRow(paying.id)).includes("Pending"), words(listRow(waits.id)).slice(0, 160));
        check('one at its card step says "Not finished yet" and has "Finish", the way to the card step; a member\'s month that is being paid has "Finish booking"; neither has "Cancel request"', words(listRow(atCard.id)).includes("Not finished yet") && listRow(atCard.id).includes(`href="/bookings/${atCard.id}"`) && words(listRow(paying.id)).includes("This month's payment is being taken") && words(listRow(paying.id)).includes("Finish booking") && !listRow(atCard.id).includes("data-cancel-request-sure") && !listRow(paying.id).includes("data-cancel-request-sure"), `${words(listRow(atCard.id)).slice(0, 80)} | ${words(listRow(paying.id)).slice(0, 80)}`);
        check("the host is never named by her account name", !home.text.includes(asked.name));
        // plans/141, part 2: a request's old address sends its customer on to the home page. (The card step that stays on
        // it is opened by scripts/journey-check.ts, and the host's way on by scripts/photo-check.ts.)
        const oldOfWaiting = await page(`/bookings/${waits.id}`, asker.jar);
        const oldOfPaying = await page(`/bookings/${paying.id}`, asker.jar);
        const oldOfEnded = await page(`/bookings/${ended.id}`, asker.jar);
        const sentOn = oldOfWaiting.location ?? "";
        check("the old address of a request that waits sends its customer to the home page, which says it was sent", oldOfWaiting.status === 307 && sentOn.split("?")[0] === "/" && (await page(sentOn, asker.jar)).words.includes("Your request was sent. You will get an email when the host accepts."), `${oldOfWaiting.status} ${sentOn.slice(0, 80)}`);
        const endedOn = (oldOfEnded.location ?? "").split("?")[0] === "/" ? (await page(oldOfEnded.location ?? "/", asker.jar)).html : "";
        const endedSaid = endedOn.match(/<p role="status"[^>]*>([^<]*)</)?.[1] ?? "";
        check("of a member's month being paid it sends on to the home page with no message, and of one that ended the home page says how it ended", oldOfPaying.status === 307 && oldOfPaying.location === "/" && oldOfEnded.status === 307 && endedSaid.length > 10 && !endedSaid.includes("was sent"), `${oldOfPaying.status} ${oldOfPaying.location} ${oldOfEnded.status} said: ${endedSaid}`);
        // plans/143, rule C1: "Open" shows the request, with "Cancel request" under it. Only that link shows it.
        {
          const opened = await page(`/bookings/${waits.id}?open=1`, asker.jar);
          const box = opened.html.match(/<section[^>]*data-opened-request[\s\S]*?<\/section>/)?.[0] ?? "";
          check('"Open" shows the request: the host by the name on her page, when, how long, the price and "Pending"', opened.status === 200 && opened.words.includes(`Call request to ${asked.displayName}`) && opened.html.includes(`dateTime="${waits.startsAt.toISOString()}"`) && opened.words.includes("(30 minutes)") && opened.words.includes("Free") && words(box).includes("Pending") && !opened.words.includes("My card") && !opened.text.includes(asked.name), opened.words.slice(0, 240));
          check('under them "Cancel request", which asks first, by the host\'s name, says that cancelling is free, and leads to the home page', words(box).includes("Cancel request") && box.includes("data-cancel-request-sure") && words(box).includes(`Are you sure you want to cancel this request with ${asked.displayName}?`) && words(box).includes("Cancelling this request is free.") && /<input[^>]*name="from"[^>]*value="home"/.test(box), words(box).slice(0, 240));
          // The small week of the request (plans/143; the founder, 17 December 2026): the home page's own picture, above
          // "Pending", and not hidden on a phone as the home page hides it (its holder there has the class "hidden").
          const week = box.match(/<div[^>]*data-opened-week[^>]*>/)?.[0] ?? "";
          const strip = box.indexOf(`data-slot-strip="${waits.startsAt.toISOString()}"`);
          check('the opened request has the small picture of its week, above "Pending", at every width', week !== "" && !/\bhidden\b/.test(week) && strip > box.indexOf(week) && strip < box.indexOf("Pending"), week.slice(0, 160));
          // Not opened by "Open", the address leads on as before (the check above). Nor does "Open" show anything else:
          // a request that has ended, another person's request, or the request to its host. (A request at its card step
          // is not opened here: its page asks Stripe for the card form, and this script needs no Stripe.)
          const toHost = await waitingRequest(cal.id, asker.id, 12 * 24 * 60, "");
          const [openEnded, openOther, openHost] = [await page(`/bookings/${ended.id}?open=1`, asker.jar), await page(`/bookings/${waits.id}?open=1`, guest.jar), await page(`/bookings/${toHost.id}?open=1`, cal.jar)];
          await db.delete(schema.bookings).where(eq(schema.bookings.id, toHost.id));
          check("only a request that waits is shown so, and only to the person who sent it: an ended one leads home, a stranger finds nothing, and its host is sent to her list", openEnded.status === 307 && (openEnded.location ?? "").split("?")[0] === "/" && openOther.status === 404 && openHost.status === 307 && (openHost.location ?? "").split("?")[0] === "/host/requests", `${openEnded.status} ${openOther.status} ${openHost.status} ${openHost.location}`);
          // A request whose details are held back (plans/143, rule C1), here because its host is paused: the row it had
          // before, "Cancel request" and no "Pending" or "Open", and its address leads on even with `?open=1`.
          await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, asked.id));
          const heldRow = (await page("/", asker.jar)).html.match(new RegExp(`<li[^>]*data-own-request="${waits.id}"[\\s\\S]*?</li>`))?.[0] ?? "";
          const heldOpen = await page(`/bookings/${waits.id}?open=1`, asker.jar);
          await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, asked.id));
          check('while her host is paused the request has "Cancel request" on its row, no "Pending" and no "Open", and its address with "?open=1" leads home', words(heldRow).includes("Cancel request") && heldRow.includes("data-cancel-request-sure") && !words(heldRow).includes("Pending") && !words(heldRow).includes("Open") && !heldRow.includes("open=1") && heldOpen.status === 307 && (heldOpen.location ?? "").split("?")[0] === "/", `${words(heldRow).slice(0, 120)} | ${heldOpen.status} ${(heldOpen.location ?? "").slice(0, 40)}`);
          // Cancelling from the request's page: the form is sent as the box's own "Cancel request" sends it.
          const toCancel = await ownRequest(9 * 24 * 60);
          const cancelPage = await page(`/bookings/${toCancel.id}?open=1`, asker.jar);
          const cancelled = await sendForm(`/bookings/${toCancel.id}?open=1`, cancelPage.html.match(/<section[^>]*data-opened-request[\s\S]*?<\/section>/)?.[0] ?? "", asker.jar);
          const [after] = await db.select({ stage: schema.bookings.stage }).from(schema.bookings).where(eq(schema.bookings.id, toCancel.id));
          const backHome = (cancelled.location ?? "").split("?")[0] === "/" ? await page(cancelled.location ?? "/", asker.jar) : null;
          check("cancelling from the request's page ends the request and leads to the home page, which says so and no longer lists it", cancelled.status === 303 && after?.stage === "taken_back" && Boolean(backHome) && backHome!.words.includes("Your request was cancelled. Nothing was held or charged.") && !backHome!.html.includes(`data-own-request="${toCancel.id}"`), `${cancelled.status} ${(cancelled.location ?? "").slice(0, 40)} ${after?.stage}`);
          check("an address of a cancelled request, opened again, leads home and shows no request", (await page(`/bookings/${toCancel.id}?open=1`, asker.jar)).status === 307);
        }
        // The host removes the kept time while that request is still at the card step: it can no longer be booked.
        await db.update(schema.keptTimes).set({ endedAt: new Date(), endedHow: "removed" }).where(eq(schema.keptTimes.id, kept.id));
        const afterRemoval = await page("/", asker.jar);
        check("once the host no longer keeps that time, its request is off the calendar: nothing of it is on the home page, and the other four stay", !afterRemoval.text.includes(forKept.id) && handedTo(afterRemoval.text)?.own.length === 4 && [waits, atCard, paying, farOff].every((b) => afterRemoval.text.includes(b.id)), String(handedTo(afterRemoval.text)?.own.length));
        // plans/142, rule C: what waits for a person's own choice is the top row of the list they already have.
        {
          const openAllWeek = async (hostId: string) => {
            await db.insert(schema.hostCalendars).values({ userId: hostId, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 }).onConflictDoNothing();
            if ((await db.select({ id: schema.weeklyHours.id }).from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, hostId)).limit(1)).length === 0) await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId, weekday, startMinute: 0, endMinute: 1440 })));
          };
          await openAllWeek(asked.id);
          const choiceRow = (html: string, id: string) => html.match(new RegExp(`<li[^>]*data-waiting-choice="${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
          // A time a host set aside for her: a row of its own near the top, one link (the founder, 24 December 2026).
          const setAsideRow = (html: string, id: string) => html.match(new RegExp(`<a[^>]*data-set-aside="${id}"[\\s\\S]*?</a>`))?.[0] ?? "";
          // A second time the host keeps for her, which she has not begun to book, and times the host proposed in place of the request that ended.
          const [keptOpen] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, startsAt: new Date(Math.floor((Date.now() + 7 * DAY) / 1000) * 1000), lengthMinutes: 30 }).returning();
          const [proposal] = await db.insert(schema.timeProposals).values({ hostId: asked.id, customerId: asker.id, proposedBy: "host", bookingId: ended.id, lengthMinutes: 30, expiresAt: new Date(Date.now() + DAY) }).returning();
          const withChoices = await page("/", asker.jar);
          const ownList = withChoices.html.match(/<section[^>]*data-own-requests[\s\S]*?<\/section>/)?.[0] ?? "";
          const order = [...ownList.matchAll(/data-(waiting-choice|own-request|own-ended)="/g)].map((m) => m[1]);
          const proposedRow = choiceRow(withChoices.html, proposal.id);
          const keptRow = setAsideRow(withChoices.html, keptOpen.id);
          check('times a host proposed are the top row of "My requests": her name, "Cannot do" with the time that was asked for, and the link "Proposed other times" to the page for choosing (plans/143, rule C3)', order[0] === "waiting-choice" && words(proposedRow).includes(asked.displayName) && /Cannot do <time dateTime="[^"]*"[^>]*>[^<]*<\/time>\./.test(unescape(proposedRow).replace(/<!--.*?-->/g, "")) && proposedRow.includes(`dateTime="${ended.startsAt.toISOString()}"`) && words(proposedRow).includes("Proposed other times") && !words(proposedRow).includes("See the times") && !words(proposedRow).includes("Choose a time") && proposedRow.includes(`href="/proposals/${proposal.id}"`), `${order.slice(0, 3).join()} | ${words(proposedRow).slice(0, 120)}`);
          check(
            'a time a host keeps for her is a row of its own above her calls and requests, not one of "My requests": her name, "set aside", the time, "just for you", and the whole row leads to its booking page',
            words(keptRow).includes(asked.displayName) && words(keptRow).includes("set aside") && words(keptRow).includes("just for you") && keptRow.includes(`dateTime="${keptOpen.startsAt.toISOString()}"`) && keptRow.includes(`href="/@${asked.handle}/book?kept=${keptOpen.id}"`) && !words(withChoices.html).includes("Book it") && !ownList.includes(keptOpen.id) && choiceRow(withChoices.html, keptOpen.id) === "" && count(withChoices.html, `data-set-aside="${keptOpen.id}"`) === 1 && ["data-upcoming-calls", "data-own-requests", "data-calendar-days"].every((mark) => !withChoices.html.includes(mark) || withChoices.html.indexOf(`data-set-aside="${keptOpen.id}"`) < withChoices.html.indexOf(mark)),
            words(keptRow).slice(0, 160),
          );
          // She chooses one of the proposed times and leaves at its card step: that request is in the list already.
          const [chosen] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, proposalId: proposal.id, startsAt: new Date(Math.floor((Date.now() + 8 * DAY) / 1000) * 1000), lengthMinutes: 30, expiresAt: new Date(Date.now() + 30 * MINUTE) }).returning();
          const forChosen = await ownRequest(8 * 24 * 60, { stage: "card", requestedAt: null, respondBy: null, keptTimeId: chosen.id });
          const begun = await page("/", asker.jar);
          check("never twice: once she chose a time and stands at its card step, that request is the row, and the proposal has none", choiceRow(begun.html, proposal.id) === "" && choiceRow(begun.html, chosen.id) === "" && begun.html.includes(`data-own-request="${forChosen.id}"`) && setAsideRow(begun.html, chosen.id) === "" && setAsideRow(begun.html, keptOpen.id) !== "");
          await db.delete(schema.bookings).where(eq(schema.bookings.id, forChosen.id));
          await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, chosen.id));
          // Only while something can still be chosen: the proposal's time to choose is over, and the host no longer keeps the other time.
          await db.update(schema.timeProposals).set({ expiresAt: new Date(Date.now() - MINUTE) }).where(eq(schema.timeProposals.id, proposal.id));
          await db.update(schema.keptTimes).set({ endedAt: new Date(), endedHow: "removed" }).where(eq(schema.keptTimes.id, keptOpen.id));
          const nothingLeft = (await page("/", asker.jar)).html;
          check("both rows go once nothing can be chosen any more", !nothingLeft.includes("data-waiting-choice") && !nothingLeft.includes("data-set-aside"));
          // A time she chose from it and never finished booking, with no request at its card step: still hers to book, so it has a row.
          const [left] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, proposalId: proposal.id, startsAt: new Date(Math.floor((Date.now() + 8 * DAY) / 1000) * 1000), lengthMinutes: 30, expiresAt: new Date(Date.now() + 30 * MINUTE) }).returning();
          const leftRow = setAsideRow((await page("/", asker.jar)).html, left.id);
          check("a chosen time with neither its proposal's row nor a request at the card step keeps a row of its own", words(leftRow).includes("set aside") && leftRow.includes(`/@${asked.handle}/book?kept=${left.id}`), words(leftRow).slice(0, 120));
          await db.delete(schema.keptTimes).where(eq(schema.keptTimes.id, left.id));
          // Someone whose list would be empty but for proposed times still gets the list, and no welcome box.
          const onlyChoice = await signUp("onlychoice");
          const [alone] = await db.insert(schema.timeProposals).values({ hostId: asked.id, customerId: onlyChoice.id, proposedBy: "host", bookingId: null, lengthMinutes: 30, expiresAt: new Date(Date.now() + DAY) }).returning();
          const [answered] = await db.insert(schema.bookings).values({ hostId: asked.id, customerId: onlyChoice.id, startsAt: new Date(Date.now() + 3 * DAY), endsAt: new Date(Date.now() + 3 * DAY + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "passed_over", endedAt: new Date(), endedReason: "the host proposed another time", requestKey: randomUUID(), requestedAt: now }).returning();
          await db.update(schema.timeProposals).set({ bookingId: answered.id }).where(eq(schema.timeProposals.id, alone.id));
          const onlyHome = await page("/", onlyChoice.jar);
          check('a list with only such a row is not empty: "My requests" is drawn for it, and the welcome box is not', choiceRow(onlyHome.html, alone.id) !== "" && onlyHome.words.includes("My requests") && !onlyHome.html.includes("data-welcome"), words(choiceRow(onlyHome.html, alone.id)).slice(0, 120));
          // plans/143, rule A: times a customer proposed for a booked call are on that call, under "Upcoming calls", and in neither box of requests.
          const callRow = (html: string, id: string) => html.match(new RegExp(`<li[^>]*data-upcoming-call="${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
          await openAllWeek(cal.id);
          const [toMove] = await db.insert(schema.timeProposals).values({ hostId: cal.id, customerId: guest.id, proposedBy: "customer", callId: coming.id, lengthMinutes: Math.round((coming.endsAt.getTime() - coming.startsAt.getTime()) / MINUTE), expiresAt: new Date(coming.startsAt.getTime() - 60 * MINUTE) }).returning();
          // (A customer's proposal offers only the times the customer marked: two hours, three days on.)
          const marked = new Date(Math.ceil((Date.now() + 3 * DAY) / (15 * MINUTE)) * 15 * MINUTE);
          await db.insert(schema.timeProposalStretches).values({ proposalId: toMove.id, startsAt: marked, endsAt: new Date(marked.getTime() + 120 * MINUTE) });
          const countOn = async () => Number((await page("/host/requests", cal.jar)).words.match(/Requests for calls \((\d+)\)/)?.[1] ?? NaN);
          await db.update(schema.timeProposals).set({ endedAt: new Date(), endedHow: "taken_back" }).where(eq(schema.timeProposals.id, toMove.id));
          const countBefore = await countOn();
          await db.update(schema.timeProposals).set({ endedAt: null, endedHow: null }).where(eq(schema.timeProposals.id, toMove.id));
          const hostHome = await page("/", cal.jar);
          const forYou = hostHome.html.match(/<section[^>]*data-requests-to-answer[\s\S]*?<\/section>/)?.[0] ?? "";
          const movedRow = callRow(hostHome.html, coming.id);
          check('a host finds times a customer proposed for a booked call on that call, under "Upcoming calls": "… asks to move this call" as the link to the page for choosing, and the whole row as the way to the call, with no word "Open" (plans/143; the founder, 23 December 2026)', words(movedRow).includes(`${guest.name} asks to move this call`) && !words(movedRow).includes("See the times") && movedRow.includes(`data-call-move="${toMove.id}"`) && movedRow.includes(`href="/proposals/${toMove.id}"`) && movedRow.includes(`href="/calls/${coming.id}"`) && movedRow.includes("data-row-link") && !words(movedRow).includes("Open"), words(movedRow).slice(0, 200));
          check('it is not in "Requests for me", nor a row of its own anywhere on her home page', forYou !== "" && !forYou.includes(toMove.id) && !hostHome.html.includes(`data-waiting-choice="${toMove.id}"`) && count(hostHome.html, `href="/proposals/${toMove.id}"`) === 1, words(forYou).slice(0, 200));
          const requestsPage = await page("/host/requests", cal.jar);
          check("nor on her requests page, whose title counts only requests: the same number as without it", !requestsPage.html.includes(toMove.id) && !requestsPage.html.includes("data-waiting-choice") && countBefore >= 0 && (await countOn()) === countBefore, `${countBefore} | ${requestsPage.words.slice(0, 120)}`);
          // A kept time at which she already has a request of her own: its booking page would have no button, so it gets no row.
          const [clashing] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, startsAt: waits.startsAt, lengthMinutes: 30 }).returning();
          const [apart] = await db.insert(schema.keptTimes).values({ hostId: asked.id, customerId: asker.id, startsAt: new Date(waits.startsAt.getTime() + 5 * 60 * MINUTE), lengthMinutes: 30 }).returning();
          // (What a sent request takes of her own time, as the sending writes it.)
          await db.insert(schema.busyEntries).values({ bookingId: waits.id, userId: asker.id, startsAt: waits.startsAt, endsAt: waits.endsAt });
          const withClash = (await page("/", asker.jar)).html;
          check("a time kept for her when she is already taken herself has no row; one at a free time has", setAsideRow(withClash, clashing.id) === "" && choiceRow(withClash, clashing.id) === "" && setAsideRow(withClash, apart.id) !== "");
          await db.delete(schema.keptTimes).where(inArray(schema.keptTimes.id, [clashing.id, apart.id]));
          await db.delete(schema.busyEntries).where(eq(schema.busyEntries.bookingId, waits.id));
          const proposer = (await page("/", guest.jar)).html;
          check("the customer who proposed has no such line and no such row: only the one who chooses", callRow(proposer, coming.id) !== "" && !proposer.includes("data-call-move") && !proposer.includes(`data-waiting-choice="${toMove.id}"`));
          await db.delete(schema.timeProposals).where(eq(schema.timeProposals.id, toMove.id));
          // The other way round: the host proposes to move the call (her open hours are what she offers), and the customer finds it on the call.
          const [hostMove] = await db.insert(schema.timeProposals).values({ hostId: cal.id, customerId: guest.id, proposedBy: "host", callId: coming.id, lengthMinutes: Math.round((coming.endsAt.getTime() - coming.startsAt.getTime()) / MINUTE), expiresAt: new Date(coming.startsAt.getTime() - 60 * MINUTE) }).returning();
          const chooser = (await page("/", guest.jar)).html;
          const chooserRow = callRow(chooser, coming.id);
          const chooserOwn = chooser.match(/<section[^>]*data-own-requests[\s\S]*?<\/section>/)?.[0] ?? "";
          check('the same the other way round: the customer finds "… asks to move this call" on the call, by the name on the host\'s page, and nothing in "My requests"', words(chooserRow).includes(`${cal.displayName} asks to move this call`) && !words(chooserRow).includes("See the times") && chooserRow.includes(`href="/proposals/${hostMove.id}"`) && !chooserOwn.includes(hostMove.id) && !chooser.includes(`data-waiting-choice="${hostMove.id}"`) && !chooser.includes(cal.name), words(chooserRow).slice(0, 200));
          check("and the host who proposed has no such line", callRow((await page("/", cal.jar)).html, coming.id) !== "" && !(await page("/", cal.jar)).html.includes("data-call-move"));
          await db.delete(schema.timeProposals).where(eq(schema.timeProposals.id, hostMove.id));
          check("with no proposal left, the call's row is as it was: no line about a move", !(await page("/", guest.jar)).html.includes("data-call-move"));
          // A call with a move waiting is among the rows also when it is later than the few that are shown, and than the
          // six calls and the days the home page reads: seven calls far from today, the last one with a proposal.
          {
            const soon = [];
            for (let i = 0; i < 6; i++) soon.push(await call({ hostId: asked.id, customerId: asker.id, startsInMinutes: (10 + i) * 24 * 60 }));
            const later = await call({ hostId: asked.id, customerId: asker.id, startsInMinutes: 40 * 24 * 60 });
            await requestOf(later);
            const before = (await page("/", asker.jar)).html;
            const [laterMove] = await db.insert(schema.timeProposals).values({ hostId: asked.id, customerId: asker.id, proposedBy: "host", callId: later.id, lengthMinutes: 30, expiresAt: new Date(Date.now() + DAY) }).returning();
            const withLater = await page("/", asker.jar);
            const rows = [...(withLater.html.match(/<section[^>]*data-upcoming-calls[\s\S]*?<\/section>/)?.[0] ?? "").matchAll(/data-upcoming-call="([^"]+)"/g)].map((m) => m[1]);
            check("without a move, the seventh call is not among the upcoming rows: the five soonest, and the line about more calls", callRow(before, later.id) === "" && count(before, "data-upcoming-call=") === 5 && words(before).includes("More calls are on your calendar."));
            check('a later call with a move waiting is among the upcoming rows, under the five soonest, with its line; the sixth is still left out, and "More calls" is said as before', rows.join() === [...soon.slice(0, 5), later].map((one) => one.id).join() && words(callRow(withLater.html, later.id)).includes(`${asked.displayName} asks to move this call`) && callRow(withLater.html, later.id).includes(`href="/proposals/${laterMove.id}"`) && withLater.words.includes("More calls are on your calendar."), `${rows.length} rows | ${words(callRow(withLater.html, later.id)).slice(0, 160)}`);
            // Taken away again, so that what follows finds the page as it was.
            await db.delete(schema.timeProposals).where(eq(schema.timeProposals.id, laterMove.id));
            await db.delete(schema.bookings).where(eq(schema.bookings.callId, later.id));
            for (const one of [...soon, later]) await remove(one.id);
          }
        }
        // The plain list is in the order of time, calls and requests together: a request of the guest's for a time before
        // their call tomorrow stands above that call, and their two later requests below it.
        const [early] = await db
          .insert(schema.bookings)
          .values({ hostId: seller.id, customerId: guest.id, startsAt: new Date(coming.startsAt.getTime() - 6 * 60 * MINUTE), endsAt: new Date(coming.startsAt.getTime() - 6 * 60 * MINUTE + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "waiting", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + DAY) })
          .returning();
        const guestList = (await page("/", guest.jar)).html.match(/<ul[^>]*data-days="plain"[\s\S]*?<\/ul>/)?.[0] ?? "";
        const rowOrder = [...guestList.matchAll(/data-(own-ask|call)="([^"]+)"/g)].map((m) => (m[2] === early.id ? "early request" : m[2] === coming.id ? "call" : m[1] === "own-ask" ? "later request" : "other"));
        check("the plain list is in the order of time: a request for an earlier time stands above a call, later ones below it", rowOrder.join() === "early request,call,later request,later request", rowOrder.join());
        // Someone whose only request has ended has nothing on the calendar: they keep the search box, with the line for someone who has asked before.
        const turnedDown = await signUp("turneddown");
        await db.insert(schema.bookings).values({ hostId: asked.id, customerId: turnedDown.id, startsAt: new Date(Date.now() + 2 * DAY), endsAt: new Date(Date.now() + 2 * DAY + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "declined", requestKey: randomUUID(), requestedAt: now, endedAt: new Date(), endedReason: "declined by host" });
        const afterNo = await page("/", turnedDown.jar);
        const searchBox = afterNo.html.match(/<section[^>]*data-welcome[\s\S]*?<\/section>/)?.[0] ?? "";
        check("someone whose only request was declined has no calendar, and still gets the search box, without \"Welcome\"", !afterNo.html.includes("data-calendar") && searchBox.includes('action="/search"') && words(searchBox).includes("You have no call coming up. Find a host to ask for one.") && !words(searchBox).includes(`Welcome to ${APP_NAME}`), words(searchBox).slice(0, 80));
        // Nobody's calendar holds anything of another person.
        const others = [await page("/", cal.jar), await page("/", guest.jar), await page("/", outsider.jar)];
        check("nobody else's home page holds any of her requests", others.every((other) => ![waits, atCard, paying, farOff, ended, forKept].some((b) => other.text.includes(b.id))) && ![paid, coming].some((c) => home.text.includes(c.id)));
      }

      // ----------------------------------------------------------------------
      console.log("\n11. My member time (plans/69, choice X)");
      {
        const club = await host("club", `Club Display ${RUN}`);
        await goOnline(club.id);
        const member = await signUp("member");
        const monthEnds = new Date(Math.floor((Date.now() + 25 * DAY) / 1000) * 1000);
        const [membership] = await db.insert(schema.memberships).values({ hostId: club.id, customerId: member.id, status: "active", period: 1, since: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.memberships.id });
        const [agreement] = await db.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 750, minutes: 120, firstMonthNumber: 1, at: new Date(Date.now() - 5 * DAY) }).returning({ id: schema.membershipAgreements.id });
        // A running month of $60.00 at $7.50 per 15 minutes, with $22.50 still free: 45 minutes.
        const [month] = await db
          .insert(schema.membershipMonths)
          .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `homecheck-${RUN}-month`, pricePer15Cents: 750, includedMinutes: 120, totalCents: 6000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "running", freeCents: 2250, usedCents: 3750, startsAt: new Date(Date.now() - 5 * DAY), endsAt: monthEnds } as typeof schema.membershipMonths.$inferInsert)
          .returning({ id: schema.membershipMonths.id });
        await db.update(schema.memberships).set({ currentMonthId: month.id, agreementId: agreement.id }).where(eq(schema.memberships.id, membership.id));
        const setMonth = (values: Partial<typeof schema.membershipMonths.$inferInsert>) => db.update(schema.membershipMonths).set(values).where(eq(schema.membershipMonths.id, month.id));
        const asItWas = { status: "running", freeCents: 2250, usedCents: 3750, dispute: "none", endsAt: monthEnds };
        const memberTime = async (jar: Jar = member.jar) => {
          const home = await page("/", jar);
          const section = home.html.match(/<section[^>]*data-member-time[\s\S]*?<\/section>/)?.[0] ?? "";
          return { home, section, said: words(section) };
        };
        // Her name, the time left and the day, then "Book" and nothing after it (the founder, 23 December 2026: a row like one of "Upcoming calls", and "Book" for "Book a time").
        const line = new RegExp(`${club.displayName}\\s*45 minutes left until\\s*${monthEnds.toISOString().slice(0, 10)}\\s*Book\\s*$`);
        const shown = await memberTime();
        check("a member with 45 minutes left has one line: the host by the name on her page, the minutes, the day the month ends, and the way to her page to book", count(shown.section, "data-member-line=") === 1 && shown.section.includes(`data-member-line="${club.handle}"`) && line.test(shown.said) && shown.section.includes(`href="/@${club.handle}"`), shown.said.slice(0, 160));
        check("it is under the calendar's place and has nothing of the host's account", !shown.home.text.includes(club.id) && !shown.home.text.includes(club.name));
        await setMonth({ status: "held", freeCents: 0, usedCents: 0 });
        check("a month whose money is only held shows all of its time", (await memberTime()).said.includes("2 hours left until"));
        await setMonth(asItWas);
        for (const [blockerId, blockedId, which] of [
          [member.id, club.id, "the member blocked the host"],
          [club.id, member.id, "the host blocked the member"],
        ] as const) {
          await db.insert(schema.blocks).values({ blockerId, blockedId });
          check(`across a block (${which}) there is no line`, !(await memberTime()).home.html.includes("data-member-time"));
          await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, blockerId), eq(schema.blocks.blockedId, blockedId)));
        }
        await setMonth({ freeCents: 700, usedCents: 5300 });
        check("with $7.00 left, none of her lengths fits any more: no line", !(await memberTime()).home.html.includes("data-member-time"));
        await setMonth(asItWas);
        // Only for a month that can be booked from.
        await setMonth({ dispute: "open" });
        const frozen = !(await memberTime()).home.html.includes("data-member-time");
        await setMonth({ ...asItWas, endsAt: new Date(Date.now() - MINUTE) });
        const monthOver = !(await memberTime()).home.html.includes("data-member-time");
        await setMonth(asItWas);
        await db.update(schema.memberships).set({ status: "paused" }).where(eq(schema.memberships.id, membership.id));
        const paused = !(await memberTime()).home.html.includes("data-member-time");
        await db.update(schema.memberships).set({ status: "active" }).where(eq(schema.memberships.id, membership.id));
        check("no line for a month that cannot be booked from: one with a bank dispute, one that is over, a paused membership", frozen && monthOver && paused, `${frozen} ${monthOver} ${paused}`);
        check("with all of that put back, the line is there again; nobody else has one", line.test((await memberTime()).said) && !(await memberTime(outsider.jar)).home.html.includes("data-member-time") && !(await memberTime(cal.jar)).home.html.includes("data-member-time"));
      }

      // ----------------------------------------------------------------------
      console.log("\n12. The rating is on \"Past calls\", not on the home page (plans/69, decision 5)");
      {
        const { rateCall } = await import("../src/lib/ratings/ratings");
        const rated = await asHost(await signUp("rated"), "rated", `Rated Display ${RUN}`);
        const rater = await signUp("rater");
        /** A call of theirs that happened: both were in it from its start to its end, and the room is closed. */
        const happened = async (startsInMinutes: number, more: { cancelled?: boolean } = {}) => {
          const row = await call({ hostId: rated.id, customerId: rater.id, startsInMinutes, ...more });
          await requestOf(row);
          for (const identity of [rated.id, rater.id]) {
            const event = (type: string, providerTime: Date) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: row.id, type, roomSessionId: `RM_home_${RUN}`, participantIdentity: identity, participantSessionId: `PA_${row.id.slice(0, 8)}_${identity.slice(-6)}`, providerTime, payload: "{}" });
            await db.insert(schema.attendanceEvents).values([event("participant_joined", row.startsAt), event("participant_left", row.endsAt)]);
          }
          return row;
        };
        const both = await happened(-2 * 60);
        const onlyHost = await happened(-4 * 60);
        const open = await happened(-6 * 60);
        const cancelled = await happened(-8 * 60, { cancelled: true });
        const tooLate = await happened(-8 * 24 * 60);
        await rateCall({ callId: both.id, raterId: rater.id, stars: 5, now: new Date() });
        await rateCall({ callId: both.id, raterId: rated.id, stars: 2, now: new Date() });
        await rateCall({ callId: onlyHost.id, raterId: rated.id, stars: 3, now: new Date() });

        const home = await page("/", rater.jar);
        check("the home page says nothing about rating, and has no link to a call's results", !home.words.includes("Waiting for your rating") && !home.words.includes("Rate your call") && !/\bRate\b/.test(home.words) && !home.html.includes("/results"));
        const ratingCell = (html: string, callId: string) => {
          const row = html.match(new RegExp(`<tr[^>]*data-call="${callId}"[\\s\\S]*?</tr>`))?.[0] ?? "";
          return { mark: row.match(/data-own-rating="([^"]*)"/)?.[1] ?? "missing", said: words(row.match(/<td[^>]*data-own-rating[\s\S]*?<\/td>/)?.[0] ?? "").trim(), row };
        };
        const his = (await page("/calls", rater.jar)).html;
        check('"Past calls" has the column "My rating"', words(his).includes("My rating"));
        check("a call he rated shows the stars he gave, never the 2 stars the host gave him", ratingCell(his, both.id).mark === "5" && ratingCell(his, both.id).said === "5 stars" && !words(ratingCell(his, both.id).row).includes("2 stars"), ratingCell(his, both.id).said);
        check('a call he can still rate says "Rate", which leads to the call\'s results', ratingCell(his, open.id).mark === "open" && ratingCell(his, open.id).said === "Rate" && new RegExp(`<td[^>]*data-own-rating[^>]*>\\s*<a[^>]*href="/calls/${open.id}/results\\?from=calls"`).test(ratingCell(his, open.id).row));
        check('a call only the host has rated says "Rate" to him too, and nothing of her 3 stars', ratingCell(his, onlyHost.id).mark === "open" && !words(his).includes("3 stars"));
        check("a cancelled call, and one whose 7 days are over, show nothing there", ratingCell(his, cancelled.id).mark === "" && ratingCell(his, cancelled.id).said === "" && ratingCell(his, tooLate.id).mark === "" && ratingCell(his, tooLate.id).said === "");
        const hers = (await page("/calls", rated.jar)).html;
        check("the host sees her own stars on the same calls, never his 5", ratingCell(hers, both.id).said === "2 stars" && ratingCell(hers, onlyHost.id).said === "3 stars" && ratingCell(hers, open.id).said === "Rate" && !words(hers).includes("5 stars"));
        await rateCall({ callId: open.id, raterId: rater.id, stars: 1, now: new Date() });
        check('once rated, "Rate" gives way to what he gave', ratingCell((await page("/calls", rater.jar)).html, open.id).said === "1 star");
      }

      // ----------------------------------------------------------------------
      console.log("\n13. The email about a new request waits while a call is near or under way (plans/69, decision 2)");
      {
        const { tellHostsAboutNewRequests } = await import("../src/lib/booking/jobs");
        const { decline, endUnanswered } = await import("../src/lib/booking/bookings");
        const sender = await person("sender");
        const other = await person("othercaller");
        /** A host with a phone, so the alert that is written with the email can be counted. */
        const hostWithPhone = async (name: string) => {
          const made = await host(name, `${name} Display ${RUN}`);
          await db.insert(schema.appPhones).values({ userId: made.id, sessionId: `homecheck-${RUN}`, address: `ExponentPushToken[homecheck-${RUN}-${name}]`, platform: "ios" });
          return { ...made, email: `homecheck-${RUN}-${name}@example.test` };
        };
        const told = async (who: { id: string; email: string }) => {
          const [emails] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), like(schema.emailOutbox.subject, "%new call request%")));
          const [alerts] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.phoneNotices).where(and(eq(schema.phoneNotices.userId, who.id), eq(schema.phoneNotices.kind, "requests_waiting")));
          return `${emails.n} email, ${alerts.n} alert`;
        };
        const untold = async (bookingId: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId)))[0].hostNotifiedAt === null;
        const afterEnd = (row: { endsAt: Date }) => new Date(row.endsAt.getTime() + MINUTE);

        // Her call as a host starts in 10 minutes.
        const busy = await hostWithPhone("busy");
        const hersSoon = await call({ hostId: busy.id, customerId: other.id, startsInMinutes: 10 });
        const arrives = await waitingRequest(busy.id, sender.id, 2 * 24 * 60, "");
        await tellHostsAboutNewRequests(new Date(), busy.id);
        check("a request that arrives 10 minutes before her call brings no email and no phone alert, and stays \"not yet told\"", (await told(busy)) === "0 email, 0 alert" && (await untold(arrives.id)), await told(busy));
        await tellHostsAboutNewRequests(new Date(hersSoon.startsAt.getTime() + 10 * MINUTE), busy.id);
        check("nor during the call", (await told(busy)) === "0 email, 0 alert" && (await untold(arrives.id)), await told(busy));
        await tellHostsAboutNewRequests(afterEnd(hersSoon), busy.id);
        await tellHostsAboutNewRequests(new Date(afterEnd(hersSoon).getTime() + MINUTE), busy.id);
        check("after the call's end one email goes out, with one alert, as the request still waits; and no second one", (await told(busy)) === "1 email, 1 alert" && !(await untold(arrives.id)), await told(busy));

        // Answered, or run out, in the meantime.
        const answers = await hostWithPhone("answers");
        const theirCall = await call({ hostId: answers.id, customerId: other.id, startsInMinutes: 10 });
        const declined = await waitingRequest(answers.id, sender.id, 2 * 24 * 60, "");
        const ranOut = await waitingRequest(answers.id, other.id, 3 * 24 * 60, "");
        await tellHostsAboutNewRequests(new Date(), answers.id);
        // By the steps that really do it: her own Decline, and the helper's step for requests whose time to answer has
        // passed, which runs just before this one in every round (`runBookingJobs`). Nothing is set by hand but the deadline.
        await decline({ bookingId: declined.id, hostId: answers.id, now: new Date() });
        await db.update(schema.bookings).set({ respondBy: new Date(Date.now() - MINUTE) }).where(eq(schema.bookings.id, ranOut.id));
        await endUnanswered(new Date(), answers.id);
        const stagesNow = (await db.select({ stage: schema.bookings.stage }).from(schema.bookings).where(inArray(schema.bookings.id, [declined.id, ranOut.id])).orderBy(schema.bookings.stage)).map((row) => row.stage).join();
        await tellHostsAboutNewRequests(afterEnd(theirCall), answers.id);
        check("none goes out after the call when the request was answered, or its time to answer ran out, meanwhile", stagesNow === "declined,ran_out" && (await told(answers)) === "0 email, 0 alert", `${stagesNow}: ${await told(answers)}`);

        // She is the customer of the call that is near.
        const booker = await hostWithPhone("booker");
        const sheBooked = await call({ hostId: anna.id, customerId: booker.id, startsInMinutes: 10 });
        const toBooker = await waitingRequest(booker.id, sender.id, 2 * 24 * 60, "");
        await tellHostsAboutNewRequests(new Date(), booker.id);
        const waited = (await told(booker)) === "0 email, 0 alert" && (await untold(toBooker.id));
        await tellHostsAboutNewRequests(afterEnd(sheBooked), booker.id);
        check("the same when she is the customer of that call: nothing before its end, one email after it", waited && (await told(booker)) === "1 email, 1 alert", `${waited} ${await told(booker)}`);

        // No call near: a call 16 minutes away is not near, and a cancelled one 10 minutes away does not count.
        const free = await hostWithPhone("free");
        await call({ hostId: free.id, customerId: other.id, startsInMinutes: 16 });
        await call({ hostId: free.id, customerId: other.id, startsInMinutes: 10, cancelled: true });
        await waitingRequest(free.id, sender.id, 2 * 24 * 60, "");
        await tellHostsAboutNewRequests(new Date(), free.id);
        check("with no call near (one 16 minutes away, and a cancelled one), the email goes out at once, as before", (await told(free)) === "1 email, 1 alert", await told(free));
        const idle = await hostWithPhone("idle");
        await waitingRequest(idle.id, sender.id, 2 * 24 * 60, "");
        await tellHostsAboutNewRequests(new Date(), idle.id);
        check("and for a host with no call at all", (await told(idle)) === "1 email, 1 alert", await told(idle));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n14. A host's numbers on her home page (plans/161-post-results.md, part 5)");
    {
      const { dayOf } = await import("../src/lib/home/rules");
      const NY = "America/New_York";
      /** Her home page once all of it has arrived (`settled`). */
      const whole = async (jar: Jar) => {
        const html = settled((await page("/", jar)).text);
        return { html, words: words(html) };
      };
      /** Her numbers: that part alone ("" when it is not there). */
      const numbersOf = (html: string) => markup(html).match(/<section[^>]*data-home-numbers="true"[\s\S]*?<\/section>/)?.[0] ?? "";
      const topOf = (html: string) => words(markup(html).match(/<nav[^>]*data-host-shortcuts[\s\S]*?<\/nav>/)?.[0] ?? "").trim();
      /** Her address with "Share my link" beside it, at the top of the page since 29 December 2026 ("" when it is not there). */
      const shareOf = (html: string) => words(markup(html).match(/<p[^>]*data-home-share[\s\S]*?<\/p>/)?.[0] ?? "").trim();
      /** Whether that row stands under the links at the top and before the requests, the search box, the calendar and her numbers. */
      const shareFirst = (html: string) => {
        const [row, top] = [html.indexOf("data-home-share"), html.indexOf("data-host-shortcuts")];
        return row > top && top >= 0 && ["data-requests-to-answer", "data-welcome", "data-calendar", 'data-home-numbers="true"'].every((mark) => html.indexOf(mark) < 0 || html.indexOf(mark) > row);
      };
      /** Whether the markup has an opening tag that carries all these pieces, in whatever order, and (when given) exactly these words inside. */
      const tagWith = (html: string, pieces: string[], inside?: string) => [...html.matchAll(/<([a-z0-9]+)\b[^>]*>/g)].some((tag) => pieces.every((piece) => tag[0].includes(piece)) && (inside === undefined || html.slice((tag.index ?? 0) + tag[0].length).startsWith(`${inside}</${tag[1]}>`)));
      const postsOf = (part: string) => [...part.matchAll(/<li[^>]*data-result-post[\s\S]*?<\/li>/g)].map((one) => words(one[0]).trim());
      /** The box for writing a post: on the page once, right after her numbers and before the hosts beside. */
      const boxPlaced = (html: string) => {
        const [numbers, box] = [html.indexOf('data-home-numbers="true"'), html.indexOf("data-home-write")];
        if (count(html, "data-home-write") !== 1 || box > html.indexOf("data-home-side")) return false;
        // A host with no numbers yet has no such part (29 December 2026: "Share my link" left it for the top of the page): the box stands in the main column all the same.
        if (numbers < 0) return box > html.indexOf("data-home-main");
        if (box < numbers) return false;
        // Between the end of her numbers and the box there is one opening of a part: the box's own.
        return count(html.slice(html.indexOf("</section>", numbers), box), "<section") === 1;
      };
      const nina = await asHost(await signUp("numbers"), "numbers", `Nina Display ${RUN}`);
      await db.update(schema.hostProfiles).set({ pricePer15Cents: 3000 }).where(eq(schema.hostProfiles.userId, nina.id));
      await setSwitches({ textPosts: true, postResults: true });
      try {
        // A new host: nothing to draw.
        const fresh = await whole(nina.jar);
        check(
          'a new host with no follower and no request has no graph, no heading and no "Insights": no part for her numbers at all, and the box for writing a post is there',
          // (While visits to host pages are counted, her page "Insights" has lines to read, and the link stands alone in the part.)
          words(numbersOf(fresh.html)).trim() === (switchBefore.pageVisitsOnAt ? "Insights" : "") && fresh.html.includes('data-home-numbers="true"') === Boolean(switchBefore.pageVisitsOnAt) && !fresh.words.includes("Last 30 days") && fresh.html.includes('data-insights="true"') === Boolean(switchBefore.pageVisitsOnAt) && !fresh.words.includes("Nobody follows you yet") && boxPlaced(fresh.html),
          words(numbersOf(fresh.html)),
        );
        check('the links at the top are her three ways and nothing else: no "Your page", no "Share my link", no number of followers, no "Insights"', topOf(fresh.html) === "Hosting Available hours Earnings Hosting settings", topOf(fresh.html));
        check('under them her page\'s address, written out, with "Share my link" beside it: before everything else on the page, and the address leads to her page', new RegExp(`^[^/ ]+/@${nina.handle} Share my link$`).test(shareOf(fresh.html)) && shareFirst(fresh.html) && new RegExp(`<a[^>]*href="https?://[^/"]+/@${nina.handle}"[^>]*data-home-address|<a[^>]*data-home-address[^>]*href="https?://[^/"]+/@${nina.handle}"`).test(fresh.html), shareOf(fresh.html));
        // What she still needs to accept a call (plans/176, part 3): the one button, over her address, exactly when something is open; and none once nothing is.
        const open = (await acceptNeedsOf(nina.id)).button;
        const topButton = (html: string) => html.match(/data-home-accept="([a-z]+)"/)?.[1] ?? null;
        check("over it the one button for what she still needs before she can accept a call, when something is open", topButton(fresh.html) === open && (open === null || fresh.html.indexOf("data-home-accept") < fresh.html.indexOf("data-home-share")), `${topButton(fresh.html)} / ${open}`);
        // (She has no settings of her own here: the row is pretended for this one look, and taken away again.)
        await db.insert(schema.hostSettings).values({ userId: nina.id, payoutsReady: true });
        const settled = await whole(nina.jar);
        await db.delete(schema.hostSettings).where(eq(schema.hostSettings.userId, nina.id));
        check("a host with nothing left to set up, and no request waiting, has no such button", (await acceptNeedsOf(nina.id)).button === open && topButton(settled.html) === null && !settled.html.includes("data-accept-setup"), String(topButton(settled.html)));

        // Six followers (two of them new), three requests in these days of which two came from a post, five posts, and a new price.
        const fans = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => person(`fan${n}`)));
        for (const [i, fan] of fans.entries()) await db.insert(schema.follows).values({ followerId: fan.id, hostId: nina.id, how: "self", createdAt: new Date(Date.now() - (i < 4 ? 40 : 3) * DAY) });
        // All three at one moment, and the day of that moment: so the check does not depend on the hour it runs at.
        const sentAt = new Date(Date.now() - 5 * MINUTE);
        for (const [i, fan] of fans.slice(0, 3).entries()) {
          const startsAt = new Date(Math.floor((Date.now() + (2 + i) * DAY) / 1000) * 1000);
          await db.insert(schema.bookings).values({ hostId: nina.id, customerId: fan.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 3000, totalCents: 6000, freeCancelMinutes: 0, stage: "ran_out", source: "customer", requestKey: randomUUID(), requestedAt: sentAt, respondBy: new Date(Date.now() - MINUTE) });
        }
        await db.insert(schema.postRequestDays).values({ hostId: nina.id, day: dayOf(sentAt, NY), timeZone: NY, requests: 2 });
        const wrote = [["Post A", 5, 2], ["Post B", 3, 0], ["Post C", 1, 0], ["Post D", 2, 1], ["Post E", 0, 0]] as const;
        for (const [i, [name, requests, fresh]] of wrote.entries()) await db.insert(schema.textPosts).values({ userId: nina.id, words: `${name} ${RUN}`, createdAt: new Date(Date.now() - (i + 1) * 60 * MINUTE), resultViews: 100 + i, resultOpens: 10, resultRequests: requests, resultNewRequests: fresh });
        await db.insert(schema.hostPriceChanges).values({ hostId: nina.id, changedAt: new Date(Date.now() - 3 * DAY), wasPer15Cents: 2500, nowPer15Cents: 3000, lengthMinutes: 30 });
        for (const fan of fans.slice(0, 2)) await db.insert(schema.timeWaits).values({ customerId: fan.id, hostId: nina.id, hours: [38, 39], timeZone: NY, lengthMinutes: 30, lookedUntil: new Date(Date.now() + 14 * DAY) });

        const full = await whole(nina.jar);
        const part = numbersOf(full.html);
        const said = words(part).trim();
        check('her numbers: "Last 30 days" with the link "Insights" beside it, and nowhere else on the page', said.startsWith("Last 30 days Insights") && count(markup(full.html), 'data-insights="true"') === 1 && tagWith(part, ['href="/host/insights"', 'data-insights="true"'], "Insights"), said.slice(0, 60));
        check("the graph is there, with a bar for the day of her requests and the part of it that came from a post", count(part, "data-insights-graph") === 1 && tagWith(part, ["data-graph-day=", 'data-from-posts="2"']), said.slice(0, 200));
        check('"6 followers" opens her list of followers', tagWith(part, ['href="/host/followers"', "data-followers-line"], "6 followers") && !full.html.includes("data-follower-count"), said);
        check('"3 requests" with "2 from posts", and no word about "Available now" when none came that way', said.includes("3 requests") && said.includes("2 from posts") && !said.includes("from Available now") && !/\b0 /.test(said), said);
        check('the change of her price: one mark under its day, and the line "… · $50.00 → $60.00 for 30 minutes"', count(part, "data-price-mark=") === 1 && count(part, "data-price-line") === 1 && said.includes("· $50.00 → $60.00 for 30 minutes") && said.includes("your price changed from $50.00 to $60.00 for 30 minutes"), said);
        check('"Share my link" is on the page once, beside her address at the top: not in that part, and not among the links; and every part of the page has arrived', count(said, "Share my link") === 0 && count(full.words, "Share my link") === 1 && shareOf(full.html).endsWith(" Share my link") && shareFirst(full.html) && !full.html.includes('<template id="B:') && !topOf(full.html).includes("Share my link"), `${count(full.words, "Share my link")} on the page / ${topOf(full.html)}`);
        const posts = postsOf(part);
        check("under it her three posts that brought the most requests, the best first; the fourth and the one without a request are not there", posts.length === 3 && posts[0].startsWith(`Post A ${RUN}`) && posts[0].includes("5 requests · 2 from new people") && posts[1].startsWith(`Post B ${RUN}`) && posts[2].startsWith(`Post D ${RUN}`) && posts[2].includes("2 requests · 1 from a new person") && !said.includes("Post C") && !said.includes("Post E"), posts.join(" | "));
        check("the box for writing a post is on the page once, right after her numbers, in the main column", boxPlaced(full.html));

        // "2 people are waiting for a time with you": out of the top, right under "Requests for me", as a row of its own.
        // (Not looked at while "tell me when a time opens" is switched off: the line is then not there at all.)
        if (!switchBefore.timeWaitsOff) {
          const clean = markup(full.html);
          check('"2 people are waiting for a time with you" left the top: it stands below it, also while she has no calendar yet, the count in bold, and leads to her hours with the people on them', count(clean, "data-waiting-count=") === 1 && tagWith(clean, ['href="/host/calendar?waiting=1"', 'data-waiting-count="2"']) && tagWith(clean.match(/<a\b[^>]*data-waiting-count="2"[\s\S]*?<\/a>/)?.[0] ?? "", ["data-waiting-words"], "<strong>2 people</strong> are waiting for a time with you") && !topOf(full.html).includes("waiting") && !clean.includes('data-calendar="true"'), `${count(clean, "data-waiting-count=")} / ${clean.includes('data-calendar="true"')} / ${clean.slice(clean.indexOf("data-waiting-count=") - 200, clean.indexOf("data-waiting-count=") + 120)}`);
          const hers = await call({ hostId: nina.id, customerId: cust.id, startsInMinutes: 300 });
          const withCalendar = markup((await whole(nina.jar)).html);
          const at = (html: string, mark: string) => html.indexOf(mark);
          check('with a call on her calendar, the line stands above "Upcoming calls", and those above the calendar', at(withCalendar, "data-waiting-count=") > withCalendar.indexOf("</nav>", at(withCalendar, "data-host-shortcuts")) && at(withCalendar, "data-waiting-count=") < at(withCalendar, "data-upcoming-calls") && at(withCalendar, "data-upcoming-calls") < at(withCalendar, 'data-calendar="true"'), `${at(withCalendar, "data-waiting-count=")} / ${at(withCalendar, "data-upcoming-calls")} / ${at(withCalendar, 'data-calendar="true"')}`);
          // With a request for her and one she sent herself, the line stands right under "Requests for me" (the founder,
          // 24 December 2026: both are people who want a time with her), above "Upcoming calls" and "My requests".
          const dana = await asHost(await signUp("numbers2"), "numbers2", `Dana Display ${RUN}`);
          const own = await waitingRequest(dana.id, nina.id, 6 * 24 * 60, "");
          const forHer = await waitingRequest(nina.id, dana.id, 7 * 24 * 60, "");
          const withOwn = markup((await whole(nina.jar)).html);
          const [asked, line, coming, ownList, calendarAt] = [at(withOwn, "data-requests-to-answer"), at(withOwn, "data-waiting-count="), at(withOwn, "data-upcoming-calls"), at(withOwn, "data-own-requests"), at(withOwn, 'data-calendar="true"')];
          // Where the part "Requests for me" really ends: its own closing tag, whatever parts are inside it (Astra, 24 December 2026).
          const partEnd = (html: string, from: number) => {
            let depth = 0;
            for (const tag of html.slice(html.lastIndexOf("<section", from)).matchAll(/<section\b|<\/section>/g)) {
              depth += tag[0] === "</section>" ? -1 : 1;
              if (depth === 0) return html.lastIndexOf("<section", from) + tag.index + "</section>".length;
            }
            return -1;
          };
          const askedEnd = partEnd(withOwn, asked);
          // Between that end and the row's own link there is nothing: no other part, no other element.
          const between = withOwn.slice(askedEnd, line).replace(/<!--[\s\S]*?-->/g, "").trim();
          check('the line stands right under "Requests for me": above "Upcoming calls", "My requests" and her calendar, with nothing between the requests and the line', asked > 0 && askedEnd > asked && askedEnd < line && line < coming && coming < ownList && ownList < calendarAt && /^<a\b[^<>]*$/.test(between), `${asked} / ${askedEnd} / ${line} / ${coming} / ${ownList} / ${calendarAt} / ${between.slice(0, 160)}`);
          await db.delete(schema.bookings).where(eq(schema.bookings.id, forHer.id));
          await db.delete(schema.bookings).where(eq(schema.bookings.id, own.id));
          await remove(hers.id);
        }

        // The founder's switch for the counting off: her requests and her price stay, nothing is said about posts.
        await setSwitches({ postResults: false });
        const off = numbersOf((await whole(nina.jar)).html);
        await setSwitches({ postResults: true });
        check("with the counting switched off: the graph, her requests and her price change stay; no word about posts and no list of posts", words(off).includes("3 requests") && !words(off).includes("from posts") && postsOf(off).length === 0 && !off.includes("data-home-posts") && words(off).includes("$50.00 → $60.00") && !words(off).includes("Share my link"), words(off));

        // Her page hidden: her numbers, and nothing that sends people to her page.
        await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, nina.id));
        const hidden = await whole(nina.jar);
        await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, nina.id));
        check('with her page hidden: her numbers and "Insights", no "Share my link" and no address anywhere, no posts, no box for writing', words(numbersOf(hidden.html)).includes("6 followers") && numbersOf(hidden.html).includes("data-insights") && !hidden.words.includes("Share my link") && shareOf(hidden.html) === "" && postsOf(numbersOf(hidden.html)).length === 0 && !markup(hidden.html).includes("data-home-write"), words(numbersOf(hidden.html)));

        // Her account paused: her numbers, her address with its button at the top, and nothing about posting.
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, nina.id));
        const paused = await whole(nina.jar);
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, nina.id));
        check('with her account paused: her numbers and, at the top, "Share my link"; no posts, no box for writing', words(numbersOf(paused.html)).includes("6 followers") && !words(numbersOf(paused.html)).includes("Share my link") && shareOf(paused.html).endsWith(" Share my link") && postsOf(numbersOf(paused.html)).length === 0 && !markup(paused.html).includes("data-home-write"), words(numbersOf(paused.html)));

        // Only posts, nothing to draw: the link stands alone.
        await db.delete(schema.follows).where(eq(schema.follows.hostId, nina.id));
        await db.delete(schema.bookings).where(eq(schema.bookings.hostId, nina.id));
        const onlyPosts = numbersOf((await whole(nina.jar)).html);
        check('with posts but no follower and no request: no graph and no heading, the link "Insights" alone', words(onlyPosts).trim() === "Insights" && !onlyPosts.includes("data-insights-graph") && !onlyPosts.includes("data-price-line"), words(onlyPosts));

        // Someone who does not host has no such part.
        const his = await whole(cust.jar);
        check("someone who does not host has no such part, and no box for writing", !his.html.includes("data-home-numbers") && !markup(his.html).includes("data-home-write"));
      } finally {
        await setSwitches({ textPosts: switchBefore.textPosts, postResults: switchBefore.postResults }).catch((error) => check("afterwards: the switches for posts could be put back", false, String(error)));
        await db.delete(schema.textPosts).where(eq(schema.textPosts.userId, nina.id));
        await db.delete(schema.postRequestDays).where(eq(schema.postRequestDays.hostId, nina.id));
        await db.delete(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, nina.id));
        await db.delete(schema.timeWaits).where(eq(schema.timeWaits.hostId, nina.id));
      }
    }
  } finally {
    await setSwitches({ projects: switchBefore.projects, projectsHosts: switchBefore.projectsHosts }).catch((error) => check("afterwards: the projects switch could be put back", false, String(error)));
    const ids = made.length ? made : ["-"];
    const callIds = calls.length ? calls : [randomUUID()];
    // Part 8: what hangs on the calls and the people.
    await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
    await db.delete(schema.ratings).where(inArray(schema.ratings.callId, callIds));
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.userId, ids));
    await db.delete(schema.timeProposals).where(or(inArray(schema.timeProposals.hostId, ids), inArray(schema.timeProposals.customerId, ids)));
    await db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids)));
    await db.delete(schema.keptTimes).where(or(inArray(schema.keptTimes.hostId, ids), inArray(schema.keptTimes.customerId, ids)));
    await db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids)));
    const membershipIds = (await db.select({ id: schema.memberships.id }).from(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)))).map((m) => m.id);
    if (membershipIds.length) {
      await db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, membershipIds));
      await db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, membershipIds));
    }
    await db.delete(schema.memberships).where(or(inArray(schema.memberships.hostId, ids), inArray(schema.memberships.customerId, ids)));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.hostPhotos).where(inArray(schema.hostPhotos.userId, ids));
    const projectIds = projects.length ? projects : [randomUUID()];
    const posts = (await db.select({ id: schema.projectPosts.id }).from(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds))).map((p) => p.id);
    if (posts.length) await db.delete(schema.projectPictures).where(inArray(schema.projectPictures.postId, posts));
    await db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds));
    await db.delete(schema.projects).where(inArray(schema.projects.id, projectIds));
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids)));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
    await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `homecheck-${RUN}-%`));
    await removeTestsOf(ids);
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
