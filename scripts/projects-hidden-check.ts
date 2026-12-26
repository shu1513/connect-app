/**
 * Testing tool: projects switched off and out of sight (plans/69-home-page-in-order.md, part 1).
 * A visitor, a follower, a past customer and the host herself open their pages while the
 * founder's projects switch is off, and find no project, diary or contribution anywhere; every
 * project address answers "not found"; the tip offer after a call is still there; the founder's
 * page still opens and still shows a picture that waits for a look; the yearly statement names
 * contributions only when there is money on them. Then the switch at "only the hosts I name",
 * and on for everyone again, where everything is back and nothing was deleted.
 *
 * What is real and what is pretended:
 *   real       sign-up and the confirmation link; every page, fetched from the running app with
 *              that person's login; the "Save" button on "Following", posted as the page drew it.
 *   pretended  the welcome step's tick boxes; the hosts' approval, their projects, posts and
 *              pictures, a follow, a call with a final record, and a contribution's line in the
 *              books (each written straight to the database); the founder's switch (set here
 *              with the function behind it, and put back at the end as it was found).
 *
 * It needs the app running, started with FOLLOW_EMAILS_ADDRESS set (the "Following" page only
 * has its email choices then), and the Stripe test key (the box after a call and the tip offer
 * are only drawn with it). The founder's own view needs the test admin's second login step
 * (npx tsx scripts/secure-test-admin.ts); without it that part fails. It works
 * on this computer's test database only, changes the founder's projects switch while it runs
 * (so no other check that reads it may run beside it), and removes what it made (people whose
 * email starts "phidden-").
 *
 * Usage: npx tsx scripts/projects-hidden-check.ts                              (the app on http://localhost:3000)
 *        npx tsx scripts/projects-hidden-check.ts --app=http://localhost:3210  (the app somewhere else)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 500)})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; text: string; words: string; location: string; type: string; cache: string };

const unescape = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
/** The page without its scripts: the data the browser part is given is in there a second time. */
const markup = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ");
/** What a person reads on a page: the text, without the markup. */
const words = (html: string) => unescape(markup(html).replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { json?: unknown; form?: FormData; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin" };
  if (options.json !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const body = options.form ?? (options.json !== undefined ? JSON.stringify(options.json) : undefined);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: body !== undefined ? "POST" : "GET", headers, body, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attributes.some((a) => /^\s*max-age=0\s*$/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const type = response.headers.get("content-type") ?? "";
  // A picture is not read as text.
  const text = type.startsWith("image/") ? "" : await response.text();
  return { status: response.status, text, words: words(text), location: (response.headers.get("location") ?? "").replace(BASE, ""), type, cache: response.headers.get("cache-control") ?? "" };
}

/** A form as a page drew it: its buttons and every field a browser would send (hidden ones, ticked boxes, chosen options), in order. */
type Form = { buttons: string[]; fields: Array<[string, string]>; html: string };
const attribute = (tag: string, name: string): string | null => {
  const found = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
  return found ? unescape(found[1]) : null;
};
function formsOf(html: string): Form[] {
  return [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].map(([, inner]) => {
    const fields: Array<[string, string]> = [];
    for (const [tag, , selectAttributes, options] of inner.matchAll(/<input\b[^>]*>|<(select)\b([^>]*)>([\s\S]*?)<\/select>/g)) {
      if (selectAttributes !== undefined) {
        const name = attribute(selectAttributes, "name");
        const all = [...options.matchAll(/<option\b([^>]*)>/g)].map((m) => m[1]);
        const chosen = all.find((o) => /(?:^|\s)selected(?:=|\s|$)/.test(o)) ?? all[0];
        if (name && chosen !== undefined) fields.push([name, attribute(chosen, "value") ?? ""]);
        continue;
      }
      const name = attribute(tag, "name");
      if (!name) continue;
      const type = attribute(tag, "type") ?? "text";
      if ((type === "checkbox" || type === "radio") && !/\schecked(?:=|\s|\/|>)/.test(tag)) continue;
      fields.push([name, attribute(tag, "value") ?? (type === "checkbox" ? "on" : "")]);
    }
    return { buttons: [...inner.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => words(m[1]).trim()), fields, html: inner };
  });
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const { FOLLOWING_WORDS } = await import("../src/lib/home/following-words");
  // (The statement's sentences are an area since plans/171, piece 3j; the test server's pages are read in English.)
  const { STATEMENT_WORDS } = await import("../src/lib/payments/statement-words");
  const { publicPost } = await import("../src/lib/projects/posts");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");

  const up = await send("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  type Person = { id: string; name: string; email: string; jar: Jar };
  type Host = Person & { handle: string; displayName: string };
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const page = (path: string, who?: Person) => send(path, { jar: who?.jar });
  const now = new Date();

  /** Signs up the way the form does and opens the link in the confirmation email. The welcome step's tick boxes are pretended. */
  async function signUp(name: string): Promise<Person> {
    const person = { name: `Hidden ${name} ${RUN}`, email: `phidden-${RUN}-${name.toLowerCase()}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }
  /** Pretended: a host whose page is approved and who can be paid, with a running project, one post, and amounts she suggests. */
  async function newHost(name: string, postWords: string): Promise<Host & { projectId: string; projectName: string; postId: string }> {
    const person = await signUp(name);
    const handle = `ph${RUN}${name.toLowerCase()}`;
    const displayName = `${name} Hidden ${RUN}`;
    await db.insert(schema.hostProfiles).values({ userId: person.id, handle, handleKey: handle, displayName, pricePer15Cents: 1000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.hostSettings).values({ userId: person.id, payoutsReady: true }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: person.id, timeZone: "America/New_York", lengths: "30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    const projectName = `Garden of ${name} ${RUN}`;
    const [project] = await db.insert(schema.projects).values({ hostId: person.id, name: projectName, description: `About the garden of ${name}.`, suggestedOnce: "1000", startedAt: new Date(now.getTime() - 10 * DAY) }).returning();
    const written = new Date(now.getTime() - 60 * MIN);
    // Marked as announced: no email about it is ever due.
    const [post] = await db.insert(schema.projectPosts).values({ projectId: project.id, text: postWords, createdAt: written, updatedAt: written, announcedAt: written }).returning();
    return { ...person, handle, displayName, projectId: project.id, projectName, postId: post.id };
  }
  /** Pretended: a picture of a post, with a file behind it (a few bytes: the address hands them out as they are). */
  async function picture(host: Host, postId: string, state: "shown" | "waiting"): Promise<string> {
    const [row] = await db.insert(schema.projectPictures).values({ postId, hostId: host.id, width: 800, height: 600, byteLength: 4, sha256: randomUUID(), uploadedAt: now, state, level: state === "shown" ? "full" : null }).returning();
    await db.insert(schema.projectPictureFiles).values({ pictureId: row.id, bytes: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) });
    return row.id;
  }
  /** Pretended: these two had a call two days ago, written with a final record: both were in the room for 20 minutes, and the room is confirmed closed. */
  async function hadCall(host: Person, customer: Person): Promise<string> {
    const startsAt = new Date(now.getTime() - 2 * DAY);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [call] = await db.insert(schema.calls).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, roomName: `phidden-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(endsAt.getTime() + MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: host.id, customerId: customer.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [host.id, customer.id]) {
      const event = (type: string, minutes: number) => ({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type, roomSessionId: "RM_phidden", participantIdentity: who, participantSessionId: `PA_${who.slice(-6)}_${call.id.slice(0, 6)}`, providerTime: new Date(startsAt.getTime() + minutes * MIN), payload: "{}" });
      await db.insert(schema.attendanceEvents).values([event("participant_joined", 0), event("participant_left", 20)]);
    }
    return call.id;
  }

  /** Removes everything this script ever made: the people whose email starts "phidden-", and all that hangs on them. */
  async function wipe() {
    const ids = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "phidden-%"))).map((row) => row.id);
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, "phidden-%"));
    if (ids.length === 0) return;
    const contributionIds = (await db.select({ id: schema.contributions.id }).from(schema.contributions).where(or(inArray(schema.contributions.hostId, ids), inArray(schema.contributions.contributorId, ids)))).map((row) => row.id);
    const cpIds = contributionIds.length > 0 ? (await db.select({ id: schema.contributionPayments.id }).from(schema.contributionPayments).where(inArray(schema.contributionPayments.contributionId, contributionIds))).map((row) => row.id) : [];
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.hostId, ids), inArray(schema.calls.customerId, ids)))).map((row) => row.id);
    const projectIds = (await db.select({ id: schema.projects.id }).from(schema.projects).where(inArray(schema.projects.hostId, ids))).map((row) => row.id);
    const pictureIds = (await db.select({ id: schema.projectPictures.id }).from(schema.projectPictures).where(inArray(schema.projectPictures.hostId, ids))).map((row) => row.id);
    const steps: Array<() => Promise<unknown>> = [
      async () => cpIds.length > 0 && (await db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.contributionPaymentId, cpIds))),
      async () => cpIds.length > 0 && (await db.delete(schema.contributionPayments).where(inArray(schema.contributionPayments.id, cpIds))),
      async () => contributionIds.length > 0 && (await db.delete(schema.contributions).where(inArray(schema.contributions.id, contributionIds))),
      () => db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))),
      () => db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))),
      async () => calls.length > 0 && (await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls))),
      async () => calls.length > 0 && (await db.delete(schema.calls).where(inArray(schema.calls.id, calls))),
      async () => pictureIds.length > 0 && (await db.delete(schema.projectPictureFiles).where(inArray(schema.projectPictureFiles.pictureId, pictureIds))),
      () => db.delete(schema.projectPictures).where(inArray(schema.projectPictures.hostId, ids)),
      async () => projectIds.length > 0 && (await db.delete(schema.projectPosts).where(inArray(schema.projectPosts.projectId, projectIds))),
      () => db.delete(schema.projects).where(inArray(schema.projects.hostId, ids)),
      () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)),
      () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)),
      () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)),
      () => removeTestsOf(ids),
      () => db.delete(schema.session).where(inArray(schema.session.userId, ids)),
      () => db.delete(schema.account).where(inArray(schema.account.userId, ids)),
      () => db.delete(schema.user).where(inArray(schema.user.id, ids)),
    ];
    // A step that fails is a failed check: what it should have removed may still be there.
    for (const step of steps) await step().catch((error) => check("clean-up: each step could remove what it is for", false, error instanceof Error ? error.message.split("\n")[0] : String(error)));
  }

  const atStart = await switches();
  console.log(`(The founder's projects switch is "${atStart.projects}"${atStart.projectsHosts.length > 0 ? ` with ${atStart.projectsHosts.length} named` : ""}; it is put back at the end.)`);

  try {
    await wipe();
    // Attempt limits are per network address, and every request here comes from the same one.
    await db.delete(schema.rateLimit);

    const HANA_WORDS = `Tomatoes-${RUN} are planted on the roof.`;
    const OLGA_WORDS = `Beehives-${RUN} arrived this morning.`;
    const hana = await newHost("Hana", HANA_WORDS);
    const olga = await newHost("Olga", OLGA_WORDS);
    const shown = await picture(hana, hana.postId, "shown");
    const waiting = await picture(hana, hana.postId, "waiting");
    const fay = await signUp("Fay");
    const cory = await signUp("Cory");
    // Fay follows both, with the diary tick; Cory had a call with Hana.
    await db.insert(schema.follows).values([hana, olga].map((host) => ({ followerId: fay.id, hostId: host.id, how: "self", createdAt: now, tellPosts: true })));
    const call = await hadCall(hana, cory);
    const newContribution = (host: typeof hana) => `/contributions/new?project=${host.projectId}&kind=once&amount=10.00`;
    const diaryTick = (reply: Reply, host: Host) => formsOf(reply.text).find((form) => form.fields.some(([name, value]) => name === "hostId" && value === host.id) && form.buttons.includes(FOLLOWING_WORDS.save));
    const followLine = async (host: Host) => (await db.select().from(schema.follows).where(and(eq(schema.follows.followerId, fay.id), eq(schema.follows.hostId, host.id))))[0];
    /** Everything of the two projects as the database has it, to compare before and after. */
    const stored = async () =>
      JSON.stringify([
        await db.select().from(schema.projects).where(inArray(schema.projects.id, [hana.projectId, olga.projectId])).orderBy(schema.projects.id),
        await db.select().from(schema.projectPosts).where(inArray(schema.projectPosts.projectId, [hana.projectId, olga.projectId])).orderBy(schema.projectPosts.id),
        await db.select({ id: schema.projectPictures.id, state: schema.projectPictures.state }).from(schema.projectPictures).where(eq(schema.projectPictures.hostId, hana.id)).orderBy(schema.projectPictures.id),
        await db.select({ id: schema.projectPictureFiles.pictureId }).from(schema.projectPictureFiles).where(inArray(schema.projectPictureFiles.pictureId, [shown, waiting])).orderBy(schema.projectPictureFiles.pictureId),
      ]);
    const storedAtStart = await stored();

    // The founder, if the test admin's second login step is set up.
    const accounts = existsSync("test-accounts.local.md") ? readFileSync("test-accounts.local.md", "utf8").split("\n") : [];
    const adminSecret = accounts.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
    const adminPassword = accounts.find((l) => l.includes("admin@test.local"))?.split("|").map((c) => c.trim())[3];
    const admin: Person = { id: "", name: "admin", email: "admin@test.local", jar: new Map() };
    if (adminSecret && adminPassword) {
      await send("/api/auth/sign-in/email", { json: { email: "admin@test.local", password: adminPassword }, jar: admin.jar });
      await send("/api/auth/two-factor/verify-totp", { json: { code: totpCode(adminSecret), trustDevice: false }, jar: admin.jar });
    }

    // ----------------------------------------------------------------------
    console.log("\n1. Switched on for everyone: the project is there to be seen (so that \"gone\" below means something)");
    // (Tips have a switch of their own. It is set to on for this run, so the tip offer below does not depend on what was saved here before.)
    await setSwitches({ projects: "everyone", projectsHosts: [], tipsOff: false });
    {
      const hostPage = await page(`/h/${hana.handle}`);
      const diary = await page(`/h/${hana.handle}/project`);
      check("a visitor sees the box on her page, her diary with its post, and its picture", hostPage.text.includes("data-project-box") && diary.status === 200 && diary.words.includes(HANA_WORDS) && (await page(`/pictures/${shown}`)).status === 200, `${hostPage.status} ${diary.status}`);
      const home = await page("/", fay);
      const following = await page("/following", fay);
      check("her follower has the news on the home page", home.text.includes("data-diary-news") && home.words.includes(HANA_WORDS) && home.words.includes(OLGA_WORDS));
      check("and the diary tick on \"Following\", ticked (the app must be started with FOLLOW_EMAILS_ADDRESS set)", Boolean(diaryTick(following, hana)?.fields.some(([name]) => name === "posts")) && following.words.includes("When they write in their diary"), following.text.includes("data-email-choices") ? "" : "the page has no email choices: start the app with FOLLOW_EMAILS_ADDRESS set");
      const results = await page(`/calls/${call}/results`, cory);
      check("her past customer sees the project's box after the call, and no tip offer beside it (the Stripe test key must be set)", results.text.includes("data-project-ask") && !results.text.includes("data-tip-ask") && !results.text.includes("data-tip-link"), String(results.status));
      check("and can open the page that starts a contribution, and the form to report her post", (await page(newContribution(hana), cory)).status === 200 && (await page(`/report?post=${hana.postId}`, cory)).status === 200);
      const hosting = await page("/host", hana);
      check("the host has \"My project\" in her hosting settings, and her own project page", hosting.words.includes("My project") && hosting.text.includes('href="/host/project"') && (await page("/host/project", hana)).words.includes(HANA_WORDS) && (await page(`/host/project/posts/${hana.postId}`, hana)).status === 200);
      check("the unsubscribe page names the diary", (await page("/unsubscribe?what=follows&token=x")).words.includes("or writes in their diary"));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Switched off: nobody finds a project, a diary or a contribution on any page they can open");
    await setSwitches({ projects: "off" });
    /** Nothing of a project on a page that opened: none of the two projects' own words, none of the marks, no link to a project address, and none of the three words. */
    const nothingOn = (reply: Reply): string => {
      if (reply.status !== 200) return `it answered ${reply.status}`;
      const html = markup(reply.text);
      for (const own of [HANA_WORDS, OLGA_WORDS, hana.projectName, olga.projectName]) if (reply.text.includes(own)) return `it has "${own}"`;
      for (const mark of ["data-project-box", "data-project-ask", "data-diary-news", "data-contribute", "data-own-line", "/project", "/contributions/new", `/pictures/`]) if (html.includes(mark)) return `it has ${mark}`;
      const word = reply.words.match(/\b(projects?|diary|diaries|contribut\w*)\b/i)?.[0];
      return word ? `it says "${word}"` : "";
    };
    const walk = async (who: string, person: Person | undefined, paths: string[]) => {
      const found: string[] = [];
      for (const path of paths) {
        const problem = nothingOn(await page(path, person));
        if (problem) found.push(`${path}: ${problem}`);
      }
      check(`${who}: nothing of a project on ${paths.length} pages (${paths.map((path) => path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, "…")).join(", ")})`, found.length === 0, found.join(" | "));
    };
    const allNotFound = async (who: string, person: Person | undefined, paths: string[]) => {
      const answers = await Promise.all(paths.map(async (path) => `${(await page(path, person)).status}`));
      check(`${who}: every project address answers "not found" (${paths.length} addresses)`, answers.every((status) => status === "404"), answers.join(" "));
    };
    const diaryAddresses = [`/h/${hana.handle}/project`, `/h/${hana.handle}/project/${hana.projectId}`, `/h/${hana.handle}/project/${hana.projectId}?page=2`, `/h/${olga.handle}/project`, `/pictures/${shown}`];
    await walk("a visitor", undefined, ["/", `/h/${hana.handle}`, `/h/${olga.handle}`, `/search?q=${encodeURIComponent(hana.displayName)}`, "/unsubscribe?what=follows&token=x"]);
    await allNotFound("a visitor", undefined, diaryAddresses);
    await walk("a follower", fay, ["/", "/following", `/h/${hana.handle}`, "/account", "/calls", "/contacts"]);
    await allNotFound("a follower", fay, [...diaryAddresses, newContribution(hana)]);
    await walk("a past customer", cory, ["/", "/calls", `/calls/${call}`, `/calls/${call}/results`, `/h/${hana.handle}`, "/account", "/contacts"]);
    await allNotFound("a past customer", cory, [...diaryAddresses, newContribution(hana), newContribution(olga)]);
    await walk("the host herself", hana, ["/", "/host", `/h/${hana.handle}`, "/account", "/calls", `/calls/${call}`, `/calls/${call}/results`, "/contacts", "/host/calendar"]);
    await allNotFound("the host herself", hana, [...diaryAddresses, "/host/project", `/host/project?project=${hana.projectId}`, `/host/project/posts/${hana.postId}`, `/pictures/${waiting}`]);
    check("a post cannot be reported: the report form's own lookup follows the switch, and the form for it is \"not found\"", (await publicPost(hana.postId)) === null && (await page(`/report?post=${hana.postId}`, cory)).status === 404);
    {
      const results = await page(`/calls/${call}/results`, cory);
      // (Somebody who has not rated has the small link "Send a thank-you" in the box's place: plans/157.)
      check("the tip offer after a call is still there, now that no project box stands before it", results.status === 200 && results.text.includes("data-tip-link") && !results.text.includes("data-project-ask"), String(results.status));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Switched off: the founder's page");
    {
      check("the founder's page is \"not found\" for the host and for a customer", (await page("/admin/projects", hana)).status === 404 && (await page("/admin/projects", cory)).status === 404);
      const founder = await page("/admin/projects", admin);
      if (founder.status === 200) {
        const waitingPart = markup(founder.text).match(/data-admin-picture="waiting"[\s\S]*?<\/form>/g)?.find((part) => part.includes(`/pictures/${waiting}`));
        // The switch itself stands on "Settings" (plans/178-admin-for-a-support-team.md, part 2).
        const switchForm = (await page("/admin/settings", admin)).text.split('data-setting="projects"')[1]?.split("</form>")[0] ?? "";
        check("it still opens, with her post in its list, and \"Settings\" shows the switch at \"off\"", /<option[^>]*value="off"[^>]*selected/.test(switchForm) && founder.words.includes(HANA_WORDS), "the switch is not shown as off, or the post is missing");
        check("its list of projects has her project, without the link to the diary \"as visitors see it\", which would be \"not found\" now", founder.words.includes(hana.projectName) && founder.text.includes(`/admin/projects?project=${hana.projectId}`) && !markup(founder.text).includes(`/h/${hana.handle}/project/`));
        check("it still shows the picture that waits for a look, from the picture's own address", Boolean(waitingPart));
        const handed = await page(`/pictures/${waiting}`, admin);
        const shownOne = await page(`/pictures/${shown}`, admin);
        check("and that address still hands the picture to the founder's signed-in admin session, and the shown one too", handed.status === 200 && handed.type === "image/jpeg" && shownOne.status === 200, `${handed.status} ${handed.type}`);
        check("neither answer may be kept by the browser: only the founder gets these now", handed.cache === "no-store" && shownOne.cache === "no-store", `${handed.cache} / ${shownOne.cache}`);
        await send("/api/auth/sign-out", { json: {}, jar: admin.jar });
      } else {
        // Never skipped: without the founder's own view this part proves nothing.
        check("the founder's page opens for the test admin's login", false, adminSecret && adminPassword ? `it answered ${founder.status}` : "the test admin's second login step is not set up: npx tsx scripts/secure-test-admin.ts");
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Switched off: the yearly statement");
    {
      const year = now.getUTCFullYear();
      const named = STATEMENT_WORDS.paidFor.contribution;
      const before = await page(`/host/statement?year=${year}`, hana);
      const fileBefore = await page(`/host/statement/csv?year=${year}`, hana);
      check("with no contribution money it does not name contributions among what customers paid for, on the page or in the file", before.status === 200 && before.text.includes("data-paid-by=\"call\"") && !before.text.includes("data-paid-by=\"contribution\"") && !before.words.includes(named) && fileBefore.status === 200 && !fileBefore.text.includes(named), `${before.status} ${fileBefore.status}`);
      // Pretended: Cory once gave $25.00 to her project, and the charge is in the books.
      const [gift] = await db.insert(schema.contributions).values({ projectId: hana.projectId, hostId: hana.id, contributorId: cory.id, kind: "once", amountCents: 2500, status: "ended", endedAt: now, endedHow: "paid", requestKey: randomUUID() }).returning({ id: schema.contributions.id });
      const [giftPayment] = await db.insert(schema.contributionPayments).values({ contributionId: gift.id, number: 1, originKey: `phidden-${RUN}-gift`, amountCents: 2500, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150 }).returning({ id: schema.contributionPayments.id });
      await db.insert(schema.ledgerEntries).values({ contributionPaymentId: giftPayment.id, kind: "customer_charge", amountCents: 2500, createdAt: now });
      const after = await page(`/host/statement?year=${year}`, hana);
      const fileAfter = await page(`/host/statement/csv?year=${year}`, hana);
      check("with money on it the line stays, also while projects are off, with its sum", after.words.includes(`${named}: $25.00`) && fileAfter.text.includes(`"${named}",25.00`), `${after.status} ${fileAfter.status}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Switched off: a follower saves her email hours, and her diary tick is not lost");
    /** Hana's form on "Following" as it was drawn while projects were off, to send again later, as a tab left open would. */
    let drawnWhileOff: Array<[string, string]> = [];
    {
      const drawn = await page("/following", fay);
      const form = diaryTick(drawn, hana);
      drawnWhileOff = form?.fields ?? [];
      check("the form for Hana is there without the diary's tick box", Boolean(form) && !form!.fields.some(([name]) => name === "posts") && !form!.html.includes('name="posts"'), drawn.text.includes("data-email-choices") ? "" : "the page has no email choices: start the app with FOLLOW_EMAILS_ADDRESS set");
      if (form) {
        // As the browser sends it: every field of the form as drawn, with the two hours chosen and "available now" ticked.
        const data = new FormData();
        for (const [name, value] of form.fields) if (!["from", "to", "online"].includes(name)) data.append(name, value);
        data.append("online", "on");
        data.append("from", "9");
        data.append("to", "17");
        const saved = await send("/following", { form: data, jar: fay.jar });
        const line = await followLine(hana);
        check("\"Save\" saves the hours and the other tick", saved.status === 303 && line.hoursFrom === 9 * 60 && line.hoursTo === 17 * 60 && line.tellOnline === true, `${saved.status} ${line.hoursFrom} ${line.hoursTo}`);
        check("and leaves the diary tick as it was", line.tellPosts === true && (await followLine(olga)).tellPosts === true);
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n6. \"Only the hosts I name\": the named host's project shows, and nobody else's");
    await setSwitches({ projects: "named", projectsHosts: [hana.id] });
    {
      const hostPage = await page(`/h/${hana.handle}`);
      const diary = await page(`/h/${hana.handle}/project`, cory);
      check("the named host: the box on her page, her diary, its picture, the way to contribute, and her own project page", hostPage.text.includes("data-project-box") && diary.status === 200 && diary.words.includes(HANA_WORDS) && diary.text.includes("data-contribute") && (await page(`/pictures/${shown}`)).status === 200 && (await page(newContribution(hana), cory)).status === 200 && (await page("/host/project", hana)).status === 200, `${hostPage.status} ${diary.status}`);
      check("and the box after a call with her, before the tip offer as always", (await page(`/calls/${call}/results`, cory)).text.includes("data-project-ask"));
      const other = await page(`/h/${olga.handle}`);
      check("a host who is not named: no box, no diary, no way to contribute, no project page of her own", other.status === 200 && nothingOn(other) === "" && (await page(`/h/${olga.handle}/project`)).status === 404 && (await page(newContribution(olga), cory)).status === 404 && (await page("/host/project", olga)).status === 404 && nothingOn(await page("/host", olga)) === "", nothingOn(other));
      const home = await page("/", fay);
      check("the follower of both has the named host's news and nothing of the other's", home.text.includes("data-diary-news") && home.words.includes(HANA_WORDS) && !home.text.includes(OLGA_WORDS) && !home.text.includes(olga.projectName));
      const following = await page("/following", fay);
      const ticked = (host: Host) => Boolean(diaryTick(following, host)?.fields.some(([name]) => name === "posts"));
      check("\"Following\" has the diary tick for the named host only, still ticked", ticked(hana) && !ticked(olga) && Boolean(diaryTick(following, olga)));
      // A tab left open: the form drawn while projects were off has no diary box, and is sent now that they are on for her.
      const sendForm = async (fields: Array<[string, string]>) => {
        const data = new FormData();
        for (const [name, value] of fields) data.append(name, value);
        return send("/following", { form: data, jar: fay.jar });
      };
      const stale = await sendForm(drawnWhileOff);
      check("a form drawn while projects were off, sent after they were switched on, still leaves the diary tick as it was", drawnWhileOff.length > 0 && stale.status === 303 && (await followLine(hana)).tellPosts === true, String(stale.status));
      // And the box still works when it is on the form: unticked it is saved as off, ticked again as on.
      const withBox = diaryTick(following, hana)?.fields ?? [];
      await sendForm(withBox.filter(([name]) => name !== "posts"));
      const unticked = (await followLine(hana)).tellPosts;
      await sendForm(withBox);
      check("a form drawn with the box saves the diary tick both ways: unticked, and ticked again", withBox.some(([name]) => name === "postsShown") && unticked === false && (await followLine(hana)).tellPosts === true, `unticked: ${unticked}`);
    }

    // ----------------------------------------------------------------------
    console.log("\n7. Switched on again: everything is back, and nothing was deleted");
    await setSwitches({ projects: "everyone", projectsHosts: [] });
    {
      const hostPage = await page(`/h/${hana.handle}`);
      const diary = await page(`/h/${olga.handle}/project`);
      check("the boxes, the diaries and the picture are back for a visitor", hostPage.text.includes("data-project-box") && diary.status === 200 && diary.words.includes(OLGA_WORDS) && (await page(`/h/${hana.handle}/project/${hana.projectId}`)).words.includes(HANA_WORDS) && (await page(`/pictures/${shown}`)).status === 200);
      const home = await page("/", fay);
      const following = await page("/following", fay);
      check("the news is back for the follower", home.text.includes("data-diary-news") && home.words.includes(HANA_WORDS) && home.words.includes(OLGA_WORDS));
      check("she still has her diary tick for both hosts, as she left it before projects were switched off", [hana, olga].every((host) => diaryTick(following, host)?.fields.some(([name]) => name === "posts")) && (await followLine(hana)).tellPosts === true && (await followLine(olga)).tellPosts === true);
      check("the host has \"My project\" and her project page again, with her post and both pictures", (await page("/host", hana)).words.includes("My project") && (await page("/host/project", hana)).words.includes(HANA_WORDS) && (await page(`/pictures/${waiting}`, hana)).status === 200);
      check("the unsubscribe page names the diary again", (await page("/unsubscribe?what=follows&token=x")).words.includes("or writes in their diary"));
      check("nothing of the two projects was changed or deleted in the database: projects, posts, pictures and their files", (await stored()) === storedAtStart);
    }

    // ----------------------------------------------------------------------
    console.log("\n8. Off is where the switch starts");
    {
      const [column] = (await db.execute(sql`select column_default as start from information_schema.columns where table_schema = current_schema() and table_name = 'site_switches' and column_name = 'projects'`)) as unknown as { start: string | null }[];
      const start = column?.start ?? "";
      check("on a fresh database: the column itself starts at \"off\"", /^'off'/.test(start), start);
      // A database where no switch was ever saved has no line: read here through a reader that finds none.
      const noLine = { select: () => ({ from: () => ({ where: async () => [] }) }) } as unknown as Parameters<typeof switches>[0];
      const unsaved = await switches(noLine);
      check("where no switch was ever saved: projects are off, and memberships and tips are as they were (on)", unsaved.projects === "off" && unsaved.memberships === "everyone" && unsaved.tipsOff === false, JSON.stringify(unsaved));
    }
  } finally {
    await setSwitches({ projects: atStart.projects, projectsHosts: atStart.projectsHosts, tipsOff: atStart.tipsOff }).catch((error) => check("afterwards: the switches could be put back", false, String(error)));
    await wipe().catch((error) => check("afterwards: what this run made could be removed", false, String(error)));
    await db.delete(schema.rateLimit);
  }

  const left = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, "phidden-%"));
  const atEnd = await switches();
  check("the script's own test data was cleaned up, and the founder's switches are as they were before the script", left.length === 0 && atEnd.projects === atStart.projects && atEnd.projectsHosts.join(",") === atStart.projectsHosts.join(",") && atEnd.tipsOff === atStart.tipsOff, `${left.length} people left; ${atEnd.projects}`);
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
