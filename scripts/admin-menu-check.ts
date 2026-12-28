/**
 * Testing tool: the admin menu, the first page "To do", and the pages "Payments", "Posts", "Settings" and "History"
 * (plans/178-admin-for-a-support-team.md, part 2), against a private database and the running app. It makes its own
 * people, calls, payments, refund request, report and text post, changes nobody else's rows, needs no Stripe, and
 * removes what it made. It puts every switch it turns back as it was. (Like the other checks that log in, it
 * empties this computer's counts of sign-ups and logins.)
 *
 * What it proves:
 *   1. The new pages are for staff only: a visitor is sent to the login, a customer gets "not found".
 *   2. Every admin page has the menu, with the plan's lines in order and the line of the open page marked.
 *   3. "To do" has one row per kind that waits, with the count the lists themselves give, and no row for a kind
 *      with nothing; each row leads to the page with its list; the lists themselves are no longer on that page.
 *   4. "Payments": the call waiting for a decision, with "I am sure" on "Release the hold" (a press without the
 *      tick changes nothing and writes nothing down); the table shows every payment once, 50 a page; a charged
 *      payment has the link to "Refund a call" with its call filled in, and no refund in one press; "Run a final
 *      collection" for a closed host asks for the tick too.
 *   5. "Close this request without an answer" on a call's page asks for the tick: without it the request stays.
 *   6. "Settings" has every switch and the old pages have none; a switch saved there answers there, is saved, and
 *      is written into the history.
 *   7. "Posts" has the three lists and "Reports" has none of them; "Take down" on a text post answers on "Posts".
 *   8. "History" lists the steps newest first, 50 a page, and names the person a step was done to, with a link.
 *   9. The paragraphs that explained a rule are gone from the pages, and the handbook has them.
 *
 * Not tried here (they need Stripe): releasing a hold or closing a request WITH the tick, and a final collection.
 *
 * Needs: the app running against the same database, the test accounts (npm run seed, then
 * scripts/secure-test-admin.ts), and test-accounts.local.md in this folder.
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/admin-menu-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, desc, eq, gte, inArray, like, or } from "drizzle-orm";
import { ADMIN_MENU } from "../src/lib/admin/menu";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

type Jar = Map<string, string>;
type Reply = { status: number; text: string; to: string };
/** A request the way a browser on our own site sends it. `form`: a form of one of our pages. */
async function send(path: string, options: { body?: unknown; form?: FormData; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, { method: options.body !== undefined || options.form ? "POST" : "GET", headers, body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined), redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  return { status: response.status, text: await response.text(), to: response.headers.get("location") ?? "" };
}
/** A page's words as a person reads them. */
const words = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
/** The sentence a redirect carries to its page. */
const noticeOf = (to: string) => new URL(to, BASE).searchParams.get("notice") ?? "";
/** The page a redirect leads to, without what it carries. */
const pathOf = (to: string) => new URL(to, BASE).pathname;
/** The forms of a page that hold every one of `marks`. */
const formsWith = (html: string, marks: string[]) => (html.match(/<form[\s\S]*?<\/form>/g) ?? []).filter((one) => marks.every((mark) => one.includes(mark)));
/**
 * Presses the one form of the page at `path` that holds every one of `marks`, with its hidden fields as a browser
 * without scripts would send them, and these fields besides.
 */
async function press(path: string, marks: string[], fields: Record<string, string>, jar: Jar): Promise<Reply> {
  const forms = formsWith((await send(path, { jar })).text, marks);
  if (forms.length !== 1) throw new Error(`${forms.length} forms with ${marks.join(" and ")} on ${path}, not one.`);
  const data = new FormData();
  for (const [, name, , value] of forms[0].matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return send(path.split("#")[0], { form: data, jar });
}
/** The menu of a page: its links in order, and the one that is marked as open. */
function menuOf(html: string) {
  const nav = html.match(/<nav[^>]*data-admin-menu[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? "";
  const links = [...nav.matchAll(/<a [^>]*>/g)].map(([tag]) => ({ href: tag.match(/href="([^"]*)"/)?.[1] ?? "", open: tag.includes('aria-current="page"') }));
  return { hrefs: links.map((link) => link.href), open: links.filter((link) => link.open).map((link) => link.href) };
}

async function main() {
  requireLocalDatabase();
  if (!/_check(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("This check makes payments and reports: run it against a private database whose name ends in _check.");
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema: s } = await import("../src/db");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const Lists = await import("../src/lib/admin/money-lists");
  const Requests = await import("../src/lib/refunds/requests");
  const Reports = await import("../src/lib/safety/reports");
  const Posts = await import("../src/lib/posts/text");
  const Disputes = await import("../src/lib/disputes/record");
  const Health = await import("../src/lib/membership/health");
  const Photos = await import("../src/lib/profiles/photo");
  const Kept = await import("../src/lib/kept-for-case");

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  if (!adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");
  const [admin] = await db.select().from(s.user).where(eq(s.user.email, "admin@test.local"));
  if (!admin) throw new Error("Run `npm run seed` first.");

  const now = new Date();
  const people: string[] = [];
  const made = { calls: [] as string[], payments: [] as string[], requests: [] as string[], reports: [] as string[], posts: [] as string[], actions: [] as string[] };
  const before = await switches();
  const Connection = await import("../src/lib/quality-member/switch");
  const beforeConnection = await Connection.qualityMemberSwitch();
  /** This run's own lines in the record of staff actions: written after it began. */
  const sinceRun = () => gte(s.adminActions.createdAt, now);
  await db.delete(s.rateLimit).where(or(like(s.rateLimit.key, "%/sign-in/email"), like(s.rateLimit.key, "%/sign-up/email")));
  /** A person who can log in: signed up through the website, then confirmed and welcomed straight in the database. */
  async function person(name: string) {
    const one = { name: `Menu ${name} ${RUN}`, email: `menucheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password: one.password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(s.user).where(eq(s.user.email, one.email));
    if (!row) throw new Error(`Could not sign up ${one.email}.`);
    people.push(row.id);
    await db.update(s.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(s.user.id, row.id));
    const signIn = await send("/api/auth/sign-in/email", { body: { email: one.email, password: one.password }, jar: one.jar });
    if (signIn.status !== 200) throw new Error(`Could not log in as ${one.email}: ${signIn.status}`);
    return { ...one, id: row.id };
  }
  /** A call of 15 minutes that ended `hoursAgo` hours ago, with one payment of 20 dollars in the state given. */
  async function callWithPayment(hostId: string, customerId: string, hoursAgo: number, payment: Partial<typeof s.payments.$inferInsert>) {
    const endsAt = new Date(now.getTime() - hoursAgo * HOUR);
    const startsAt = new Date(endsAt.getTime() - 900_000);
    const [call] = await db.insert(s.calls).values({ hostId, customerId, startsAt, endsAt, closedAt: endsAt, roomName: `menucheck-${randomUUID()}`, pricePer15Cents: 2000 }).returning({ id: s.calls.id });
    made.calls.push(call.id);
    const [row] = await db
      .insert(s.payments)
      .values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: 2000, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "held", ...payment })
      .returning({ id: s.payments.id });
    made.payments.push(row.id);
    return { callId: call.id, paymentId: row.id };
  }
  const paymentNow = async (id: string) => (await db.select().from(s.payments).where(eq(s.payments.id, id)))[0];
  const actionsAbout = (targetId: string) => db.select().from(s.adminActions).where(eq(s.adminActions.targetId, targetId));

  try {
    const hana = await person("hana");
    const cory = await person("cory");
    const gone = await person("gone");
    const handle = `menu${RUN}`;
    await db.insert(s.hostProfiles).values({ userId: hana.id, handle, handleKey: handle, displayName: `Host Hana ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    // She has passed the ID check: a host must have, to write a post.
    await db.insert(s.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_menucheck_${RUN}`, status: "verified", adult: true, verifiedName: hana.name, checkedAt: now });

    // 1. A call whose record did not add up: it waits for a decision.
    const waiting = await callWithPayment(hana.id, cory.id, 2, { needsReview: true, reviewReason: `MENUCHECK${RUN} the record is incomplete.`, holdExpiresAt: new Date(now.getTime() + 96 * HOUR) });
    // 2. A call that was charged and not collected.
    const charged = await callWithPayment(hana.id, cory.id, 30, { status: "charged", chargedCents: 2000, originalFeeCents: 226, originalHostShareCents: 1774, transferDueAt: new Date(now.getTime() - HOUR) });
    // 3. A call on hold with a refund request nobody has answered.
    const asked = await callWithPayment(hana.id, cory.id, 3, { holdExpiresAt: new Date(now.getTime() + 96 * HOUR) });
    const [request] = await db.insert(s.refundRequests).values({ callId: asked.callId, customerId: cory.id, reason: "other", note: `MENUCHECK${RUN} it was too short`, askedAt: now }).returning({ id: s.refundRequests.id });
    made.requests.push(request.id);
    // 4. A host whose account is closed, with a charged payment she never collected.
    const left = await callWithPayment(gone.id, cory.id, 50, { status: "charged", chargedCents: 2000, transferDueAt: new Date(now.getTime() - HOUR) });
    await db.update(s.user).set({ closedAt: now }).where(eq(s.user.id, gone.id));
    // More calls than one page of the table holds, each with a payment that was closed without a charge.
    for (let at = 0; at < 55; at++) await callWithPayment(hana.id, cory.id, 100 + at, { status: "closed_uncharged" });
    // 5. An urgent open report.
    const [report] = await db
      .insert(s.reports)
      .values({ reporterId: cory.id, reportedId: hana.id, context: "call", contextId: charged.callId, reason: "threats", text: `MENUCHECK${RUN} report`, urgent: true })
      .returning({ id: s.reports.id, reference: s.reports.reference });
    made.reports.push(report.id);
    // 6. A step that was done to Hana, as the history keeps it.
    const [step] = await db.insert(s.adminActions).values({ adminId: admin.id, action: `MENUCHECK${RUN} a step`, targetUserId: hana.id, targetId: `menucheck-${RUN}`, detail: "a detail" }).returning({ id: s.adminActions.id });
    made.actions.push(step.id);
    // More steps than one page of the history holds, all older than that one.
    const older = await db
      .insert(s.adminActions)
      .values(Array.from({ length: 55 }, (_, at) => ({ adminId: admin.id, action: `MENUCHECK${RUN} an older step`, targetId: `menucheck-${RUN}`, createdAt: new Date(now.getTime() - (at + 1) * 60_000) })))
      .returning({ id: s.adminActions.id });
    made.actions.push(...older.map((row) => row.id));

    const staff: Jar = new Map();
    const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: staff });
    const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staff });
    if (first.status !== 200 || second.status !== 200) throw new Error(`Could not log in as staff: ${first.status}, ${second.status}`);

    console.log("\n1. The new pages are for staff only");
    const fresh = ["/admin/payments", "/admin/posts", "/admin/settings", "/admin/history"];
    const asVisitor = await Promise.all(fresh.map((path) => send(path)));
    check("a visitor who is not signed in is sent to the login from each", asVisitor.every((reply) => reply.status === 307 && reply.to.startsWith("/login")), asVisitor.map((reply) => `${reply.status} ${reply.to}`).join(", "));
    const asCustomer = await Promise.all(fresh.map((path) => send(path, { jar: cory.jar })));
    check('a signed-in customer gets "not found" for each', asCustomer.every((reply) => reply.status === 404), asCustomer.map((reply) => reply.status).join(", "));

    console.log("\n2. The menu on every admin page");
    const menuPages = ADMIN_MENU.map((line) => line.href);
    const drawn = new Map(await Promise.all(menuPages.map(async (path) => [path, await send(path, { jar: staff })] as const)));
    check("every page of the menu opens for staff", [...drawn.values()].every((reply) => reply.status === 200), [...drawn].map(([path, reply]) => `${path} ${reply.status}`).join(", "));
    check("each has the menu, with the same lines in the plan's order", [...drawn.values()].every((reply) => JSON.stringify(menuOf(reply.text).hrefs) === JSON.stringify(menuPages)), JSON.stringify(menuOf(drawn.get("/admin")!.text).hrefs));
    check("each marks its own line, and only that one", [...drawn].every(([path, reply]) => JSON.stringify(menuOf(reply.text).open) === JSON.stringify([path])), [...drawn].map(([path, reply]) => `${path}: ${menuOf(reply.text).open.join("+")}`).join(", "));
    const reached = new Map(await Promise.all([`/admin/people/${hana.id}`, "/admin/refund", "/admin/waiting-earnings", "/admin/connection"].map(async (path) => [path, menuOf((await send(path, { jar: staff })).text)] as const)));
    check('a person\'s page marks "People"; "Refund a call", "Earnings that still wait" and "Connection record" mark "Payments"', JSON.stringify([...reached.values()].map((menu) => menu.open)) === JSON.stringify([["/admin/people"], ["/admin/payments"], ["/admin/payments"], ["/admin/payments"]]), JSON.stringify([...reached.values()].map((menu) => menu.open)));
    check('no page has its old row of links back to "Admin"', [...drawn.values()].every((reply) => !words(reply.text).includes("← Admin")));

    console.log('\n3. "To do"');
    const home = drawn.get("/admin")!.text;
    const rowOf = (key: string) => home.match(new RegExp(`<a[^>]*data-to-do-row="${key}"[^>]*>`))?.[0] ?? null;
    const countOf = (key: string) => Number(rowOf(key)?.match(/data-count="(\d+)"/)?.[1] ?? 0);
    const [waitingNow, requestsNow, reportsNow, postsNow, bankNow, membersNow, photosNow, keptNow] = await Promise.all([
      Lists.waitingPayments(),
      Requests.unansweredRequests(),
      Reports.openReports(),
      Posts.textPostsWaiting(),
      Disputes.disputesForFounder(0),
      Health.membershipsToLookAt(new Date()),
      Photos.photosForAdmin(),
      Kept.keptRecords(),
    ]);
    const expected: Record<string, number> = {
      calls: new Set(waitingNow.map(({ call }) => call.id)).size,
      requests: requestsNow.length,
      reports: reportsNow.length,
      posts: postsNow.length,
      disputes: bankNow.open.filter((dispute) => Lists.leftToStaff(dispute) !== null).length,
      memberships: membersNow.withProblem.length + membersNow.disputed.length + membersNow.payBacks.length,
      photos: photosNow.filter((photo) => photo.lockedAt && !photo.reportMadeAt).length,
      kept: keptNow.length,
    };
    check("each row has the count its own list gives, and a kind with nothing has no row", Object.entries(expected).every(([key, count]) => (count === 0 ? rowOf(key) === null : countOf(key) === count)), JSON.stringify(Object.fromEntries(Object.keys(expected).map((key) => [key, [expected[key], rowOf(key) === null ? "no row" : countOf(key)]]))));
    check("this run's waiting call, refund request and report are counted", expected.calls >= 1 && expected.requests >= 1 && expected.reports >= 1 && waitingNow.some(({ payment }) => payment.id === waiting.paymentId) && requestsNow.some((one) => one.request.id === request.id));
    check('the row of calls says "first by", and the row of reports how many are urgent', /Calls waiting for a decision \d+ first by /.test(words(home)) && new RegExp(`Open reports ${expected.reports} ${reportsNow.filter(({ report }) => report.urgent).length} urgent`).test(words(home)), words(home).slice(0, 400));
    check("the rows lead to Payments and Reports", (rowOf("calls") ?? "").includes('href="/admin/payments#waiting"') && (rowOf("requests") ?? "").includes('href="/admin/reports#refund-requests"') && (rowOf("reports") ?? "").includes('href="/admin/reports#open-reports"'));
    // Every row that is drawn: its page opens and has the place the row names.
    const rowLinks = [...home.matchAll(/<a[^>]*data-to-do-row="([^"]+)"[^>]*>/g)].map(([tag, key]) => ({ key, href: tag.match(/href="([^"]+)"/)?.[1] ?? "" }));
    const targets = new Map<string, string>();
    for (const { href } of rowLinks) if (!targets.has(href.split("#")[0])) targets.set(href.split("#")[0], (await send(href.split("#")[0], { jar: staff })).text);
    const lost = rowLinks.filter(({ href }) => !href.includes("#") || !targets.get(href.split("#")[0])!.includes(`id="${href.split("#")[1]}"`));
    check("every row leads to a place that is on its page", rowLinks.length >= 3 && lost.length === 0, lost.map(({ key, href }) => `${key}: ${href}`).join(", "));
    // The counts, against what the pages themselves list (not against the same reading once more).
    const shownOn = (page: string, mark: RegExp) => (targets.get(page) ?? "").match(mark)?.length ?? 0;
    const paymentsHeading = Number(words(targets.get("/admin/payments") ?? "").match(/Calls waiting for a decision \((\d+)\)/)?.[1] ?? -1);
    check('"Calls waiting for a decision" has the number in the heading of its list on Payments', paymentsHeading === expected.calls, `${paymentsHeading} / ${expected.calls}`);
    check('"Memberships to look at" has as many as the list on Memberships shows', expected.memberships === 0 ? rowOf("memberships") === null : shownOn("/admin/memberships", /data-look="/g) === expected.memberships && words(targets.get("/admin/memberships")!).includes(`Memberships to look at (${expected.memberships})`), `${shownOn("/admin/memberships", /data-look="/g)} / ${expected.memberships}`);
    const reportsPage = words(targets.get("/admin/reports") ?? "");
    check("refund requests and open reports have the numbers in the headings of their lists on Reports", reportsPage.includes(`Refund requests waiting for an answer (${expected.requests})`) && reportsPage.includes(`Open reports (${expected.reports})`), reportsPage.slice(0, 300));
    check("the lists themselves are no longer on the first page: no payment form, no table of payments, no sentence about it", !home.includes('name="paymentId"') && !home.includes("<table") && !words(home).includes("Waiting for my decision") && !words(home).includes("Call payments"));

    console.log('\n4. "Payments"');
    const payments = drawn.get("/admin/payments")!.text;
    const release = formsWith(payments, ["data-release", `name="paymentId" value="${waiting.paymentId}"`]);
    check('the call that waits is listed, with "I am sure" on "Release the hold, charge nothing"', release.length === 1 && release[0].includes('type="checkbox" name="sure"') && words(release[0]).includes("I am sure Release the hold, charge nothing"), String(release.length));
    const noTick = await press("/admin/payments", ["data-release", `name="paymentId" value="${waiting.paymentId}"`], {}, staff);
    check("pressed without the tick, it says so on Payments", pathOf(noTick.to) === "/admin/payments" && noticeOf(noTick.to) === "Tick the box to release the hold. Nothing was changed.", `${noTick.status} ${noTick.to}`);
    const still = await paymentNow(waiting.paymentId);
    check("and nothing was changed or written down", still.status === "held" && still.needsReview === true && (await actionsAbout(waiting.paymentId)).length === 0, `${still.status}, ${(await actionsAbout(waiting.paymentId)).length} lines`);
    check("the notice is shown on the page", words((await send(noTick.to, { jar: staff })).text).includes("Tick the box to release the hold. Nothing was changed."));
    const collect = formsWith(payments, ["data-final-collection", `name="hostId" value="${gone.id}"`]);
    check('the closed host\'s money has "Run a final collection", with "I am sure"', collect.length === 1 && collect[0].includes('type="checkbox" name="sure"'), String(collect.length));
    const noTick2 = await press("/admin/payments", ["data-final-collection", `name="hostId" value="${gone.id}"`], {}, staff);
    const collections = await db.select({ id: s.collections.id }).from(s.collections).where(eq(s.collections.hostId, gone.id));
    check("pressed without the tick, nothing is sent and nothing is written down", noticeOf(noTick2.to) === "Tick the box to run a final collection. Nothing was sent." && collections.length === 0 && (await paymentNow(left.paymentId)).transferStatus !== "sent" && (await db.select().from(s.adminActions).where(and(eq(s.adminActions.targetUserId, gone.id), eq(s.adminActions.action, "final collection for a closed account")))).length === 0, noticeOf(noTick2.to));

    // The table, page by page.
    const seen = new Map<string, number>();
    const sizes: number[] = [];
    let refundLink = "";
    let waitingHasRefund = false;
    let pageNumber = 1;
    for (let html = payments; ; ) {
      const table = html.match(/<table[^>]*data-call-payments[^>]*>[\s\S]*?<\/table>/)?.[0] ?? "";
      const rows = table.match(/<tr[^>]*data-payment="[^"]+"[\s\S]*?<\/tr>/g) ?? [];
      sizes.push(rows.length);
      for (const row of rows) {
        const id = row.match(/data-payment="([^"]+)"/)![1];
        seen.set(id, (seen.get(id) ?? 0) + 1);
        if (id === charged.paymentId) refundLink = row.match(/<a[^>]*data-payment-refund[^>]*>/)?.[0] ?? "";
        if (id === waiting.paymentId && /data-payment-refund/.test(row)) waitingHasRefund = true;
      }
      const older = html.match(/<p[^>]*data-payments-pages[^>]*>[\s\S]*?<\/p>/)?.[0].match(/href="([^"]*)"[^>]*>Older/)?.[1];
      if (!older || pageNumber > 400) break;
      pageNumber++;
      html = (await send(older.replace(/&amp;/g, "&").split("#")[0], { jar: staff })).text;
    }
    const [total] = await db.select({ id: s.payments.id }).from(s.payments).innerJoin(s.calls, eq(s.calls.id, s.payments.callId)).then((rows) => [rows.length]);
    check("the table holds every call payment once, over its pages", seen.size === total && [...seen.values()].every((times) => times === 1) && made.payments.every((id) => seen.has(id)), `${seen.size} of ${total} over ${sizes.length} pages`);
    check("there is more than one page", sizes.length > 1, String(sizes.length));
    check("a page holds 50 at most, and only the last one fewer", sizes.every((size, at) => (at < sizes.length - 1 ? size === 50 : size >= 1 && size <= 50)), sizes.join(", "));
    check('the charged payment has "Refund", a link to "Refund a call" with its call filled in', refundLink.includes(`href="/admin/refund?call=${charged.callId}"`), refundLink);
    check("a payment that was not charged has no such link", !waitingHasRefund);
    check("no refund is one press any more", !payments.includes("Full refund by the founder") && formsWith(payments, ['name="reason"']).length === 0);
    const refundPage = await send(`/admin/refund?call=${charged.callId}`, { jar: staff });
    check('"Refund a call" opens with the form for that payment, which asks for the amount, the ground and a sentence', refundPage.status === 200 && formsWith(refundPage.text, [`name="payment" value="${charged.paymentId}"`, 'name="amount"', 'name="ground"']).length === 1, String(refundPage.status));
    check("a page number past the end shows the last page, not an empty table", ((await send("/admin/payments?page=9999", { jar: staff })).text.match(/data-payment="/g) ?? []).length === sizes.at(-1), String(sizes.at(-1)));

    console.log('\n5. "Close this request without an answer"');
    const results = `/calls/${asked.callId}/results`;
    const closing = formsWith((await send(results, { jar: staff })).text, ["data-close-request"]);
    check('staff see the button on the call\'s page, with "I am sure"', closing.length === 1 && closing[0].includes('type="checkbox" name="sure"') && words(closing[0]).includes("I am sure Close this request without an answer"), String(closing.length));
    check("the customer and the host do not", formsWith((await send(results, { jar: cory.jar })).text, ["data-close-request"]).length === 0 && formsWith((await send(results, { jar: hana.jar })).text, ["data-close-request"]).length === 0);
    const noTick3 = await press(results, ["data-close-request"], {}, staff);
    const [requestNow] = await db.select().from(s.refundRequests).where(eq(s.refundRequests.id, request.id));
    check("pressed without the tick, the request stays, the money stays on hold, and nothing is written down", noticeOf(noTick3.to) === "Tick the box to close this request. Nothing was changed." && requestNow.status === "asked" && (await paymentNow(asked.paymentId)).status === "held" && (await actionsAbout(asked.callId)).length === 0, `${noticeOf(noTick3.to)} / ${requestNow.status}`);

    console.log('\n6. "Settings"');
    const settings = drawn.get("/admin/settings")!.text;
    const SWITCHES = ["stop", "memberships", "projects", "tips", "video-posts", "text-posts", "post-results", "apps", "languages", "account-deletion", "page-visits", "face-check", "six-countries", "time-waits", "connection", "own-currency", "tip-card-fee"];
    check("it has every switch, each once", SWITCHES.every((name) => formsWith(settings, [`data-setting="${name}"`]).length === 1), SWITCHES.filter((name) => formsWith(settings, [`data-setting="${name}"`]).length !== 1).join(", "));
    const FORM_FIELDS: Record<string, string[]> = {
      stop: ["requestsOff", "joiningOff", "conversationsOff"],
      memberships: ["memberships", "hosts"],
      projects: ["projects", "hosts"],
      tips: ["tips"],
      "text-posts": ["textPosts"],
      "post-results": ["postResults"],
      apps: ["appMemberships", "appTips", "appConversations", "appAvailableNow", "appOldestVersion"],
      languages: ["open"],
      "account-deletion": ["accountDeletion"],
      "page-visits": ["pageVisits"],
      "face-check": ["faceCheck"],
      "six-countries": ["sixCountries"],
      "time-waits": ["timeWaits"],
      connection: ["position"],
    };
    const FIELDS = [...new Set(Object.values(FORM_FIELDS).flat())].filter((name) => name !== "hosts").map((name) => `name="${name}"`);
    const missing = Object.entries(FORM_FIELDS).flatMap(([form, names]) => names.filter((name) => !(formsWith(settings, [`data-setting="${form}"`])[0] ?? "").includes(`name="${name}"`)).map((name) => `${form}: ${name}`));
    check("each form has the fields the old form had", missing.length === 0 && /type="checkbox"/.test(formsWith(settings, ['data-setting="video-posts"'])[0] ?? ""), missing.join(", "));
    const old = [drawn.get("/admin/reports")!.text, drawn.get("/admin/projects")!.text, drawn.get("/admin/posts")!.text, (await send("/admin/connection", { jar: staff })).text];
    check('"Reports", "Projects", "Connection record" and "Posts" have no switch any more', old.every((html) => FIELDS.every((field) => !html.includes(field)) && !html.includes("data-tips-switch")), old.map((html) => FIELDS.filter((field) => html.includes(field)).join("+")).join(" | "));
    // One switch, turned and put back: "Notify me when a time opens".
    const wasOff = before.timeWaitsOff;
    const turned = await press("/admin/settings", ['data-setting="time-waits"'], wasOff ? { timeWaits: "on" } : {}, staff);
    check("a switch saved on Settings answers on Settings, and is saved", turned.status === 303 && pathOf(turned.to) === "/admin/settings" && noticeOf(turned.to).length > 0 && (await switches()).timeWaitsOff === !wasOff, `${turned.status} ${turned.to}`);
    check("the answer is shown there", words((await send(turned.to, { jar: staff })).text).includes(noticeOf(turned.to)));
    const projectsWas = before.projects;
    // Saved as it stands, with the hosts it names: switching projects off gives up contributions that wait, for good, and this check changes nobody else's rows.
    const namedNow = (formsWith(settings, ['data-setting="projects"'])[0] ?? "").match(/<input[^>]*name="hosts"[^>]*value="([^"]*)"/)?.[1] ?? "";
    const projectsTurned = await press("/admin/settings", ['data-setting="projects"'], { projects: projectsWas, hosts: namedNow }, staff);
    check("the projects switch, which stood on Projects, answers on Settings too", pathOf(projectsTurned.to) === "/admin/settings" && noticeOf(projectsTurned.to).startsWith("Projects are ") && (await switches()).projects === projectsWas, projectsTurned.to);
    const connectionTurned = await press("/admin/settings", ['data-setting="connection"'], { position: "record" }, staff);
    check("and so does the switch of the connection record", pathOf(connectionTurned.to) === "/admin/settings" && noticeOf(connectionTurned.to).startsWith("Record only"), connectionTurned.to);

    console.log('\n7. "Posts"');
    const postsPage = drawn.get("/admin/posts")!.text;
    check("it has the three lists", ['id="text-posts"', 'id="video-posts"', 'id="intro-videos"'].every((mark) => postsPage.includes(mark)));
    check('"Reports" has none of them, and no list of the latest steps', ['id="text-posts"', 'id="video-posts"', 'id="intro-videos"', "data-admin-text-posts", "data-admin-video-posts"].every((mark) => !drawn.get("/admin/reports")!.text.includes(mark)) && !words(drawn.get("/admin/reports")!.text).includes("Recent admin actions"));
    await setSwitches({ textPosts: true });
    const written = await Posts.writeTextPost(hana.id, `MENUCHECK${RUN} a post to take down`);
    if (!written.ok) throw new Error(`The text post could not be written: ${written.why}`);
    const postId = written.id;
    made.posts.push(postId);
    const listed = formsWith((await send("/admin/posts", { jar: staff })).text, [`name="postId" value="${postId}"`]);
    check("a host's text post is listed there with its button", listed.length >= 1, String(listed.length));
    const down = await press("/admin/posts", [`name="postId" value="${postId}"`, "Take down"], { note: `MENUCHECK${RUN} rule` }, staff);
    check('"Take down" answers on Posts, in the section of text posts', pathOf(down.to) === "/admin/posts" && down.to.endsWith("#text-posts") && noticeOf(down.to).length > 0, down.to);
    const after = (await send(down.to.split("#")[0], { jar: staff })).text;
    check("the answer is shown in that section, and the post stands under \"Taken down\"", (after.match(/<p[^>]*data-text-posts-notice[^>]*>[\s\S]*?<\/p>/)?.[0] ?? "").includes(noticeOf(down.to).slice(0, 20)) && (after.match(/<div[^>]*data-admin-text-posts="taken-down"[\s\S]*?<\/div>/)?.[0] ?? "").includes(`MENUCHECK${RUN} a post to take down`));

    console.log('\n8. "History"');
    const history = (await send("/admin/history", { jar: staff })).text;
    const historyLines = history.match(/<li[^>]*data-history-line="[^"]+"[\s\S]*?<\/li>/g) ?? [];
    const all = await db.select({ id: s.adminActions.id, createdAt: s.adminActions.createdAt }).from(s.adminActions).orderBy(desc(s.adminActions.createdAt), desc(s.adminActions.id));
    check("it lists the newest steps, 50 a page at most", historyLines.length === Math.min(50, all.length), `${historyLines.length} of ${all.length}`);
    check('with more than 50 it has "Older"', all.length > 50 && /href="\/admin\/history\?page=2"[^>]*>Older/.test(history), String(all.length));
    const inOrder: string[] = [];
    for (let page = 1; page <= Math.ceil(all.length / 50); page++) for (const [, id] of (await send(`/admin/history?page=${page}`, { jar: staff })).text.matchAll(/data-history-line="([^"]+)"/g)) inOrder.push(id);
    check("its pages together hold every step once, the newest first, in the order of the record (steps of one moment by their number)", JSON.stringify(inOrder) === JSON.stringify(all.map((row) => row.id)), `${inOrder.length} of ${all.length}`);
    check("a page number past the end shows the last page", ((await send("/admin/history?page=9999", { jar: staff })).text.match(/data-history-line="([^"]+)"/)?.[1] ?? "") === inOrder[50 * (Math.ceil(all.length / 50) - 1)]);
    const stepLine = historyLines.find((line) => line.includes(`data-history-line="${step.id}"`)) ?? "";
    check("a step names who did it, what, and the person it was done to, with a link to their page", words(stepLine).includes(`${admin.name}: MENUCHECK${RUN} a step (a detail)`) && stepLine.includes(`href="/admin/people/${hana.id}"`) && words(stepLine).includes(hana.name), words(stepLine));
    const switchLine = historyLines.find((line) => words(line).includes("connection record switch set (record only)")) ?? "";
    check("the switch that was just saved is written there, with no person to link to", switchLine !== "" && !switchLine.includes("/admin/people/"));
    check("a page number that makes no sense shows the first page", ((await send("/admin/history?page=abc", { jar: staff })).text.match(/data-history-line="([^"]+)"/)?.[1] ?? "") === (history.match(/data-history-line="([^"]+)"/)?.[1] ?? "x"));

    console.log("\n9. The paragraphs are gone from the pages, and the handbook has them");
    const GONE: [string, string][] = [
      ["/admin/payments", "These calls have an incomplete record"],
      ["/admin/payments", "Hosts collect their earnings themselves"],
      ["/admin/reports", "A host cannot collect the money for a call until"],
      ["/admin/reports", "An account is paused by the app itself"],
      ["/admin/settings", "Off: nobody can invite, join, resume"],
      ["/admin/settings", "These are for the iPhone and Android apps only"],
      ["/admin/posts", "appear on her"],
      ["/admin/people", "Nobody approves a host page"],
      ["/admin/people", "One ID can be linked to one account only"],
      ["/admin/projects", "Every picture is checked before anyone"],
      ["/admin/debts", "What the app has told you to pay somebody by hand"],
      ["/admin/memberships", "the six places its money is in"],
    ];
    const handbook = readFileSync("docs/admin-handbook.md", "utf8").replace(/\s+/g, " ");
    const fromBook = (phrase: string) => handbook.includes(phrase.replace("What the app has told you to pay", "What the app has said to pay").replace("appear on her", "appear on her page"));
    check("none of the old paragraphs is on its page", GONE.every(([path, phrase]) => !words(drawn.get(path)!.text).includes(phrase)), GONE.filter(([path, phrase]) => words(drawn.get(path)!.text).includes(phrase)).map(([path, phrase]) => `${path}: ${phrase}`).join("; "));
    check("each is in docs/admin-handbook.md", GONE.every(([, phrase]) => fromBook(phrase)), GONE.filter(([, phrase]) => !fromBook(phrase)).map(([, phrase]) => phrase).join("; "));
    check('the one line stays beside "Close account"', words(drawn.get("/admin/people")!.text).includes("UK or Europe host: 30 days' notice first (Host Agreement 17.5)"));
  } finally {
    const gone = async (label: string, work: () => Promise<unknown>) => work().catch((error) => console.error(`Could not remove ${label}:`, error));
    await gone("the switches", () => setSwitches({ timeWaitsOff: before.timeWaitsOff, textPosts: before.textPosts }));
    await gone("the connection switch", () => Connection.setQualityMember(beforeConnection));
    if (made.posts.length) await gone("text posts", () => db.delete(s.textPosts).where(inArray(s.textPosts.id, made.posts)));
    if (people.length) await gone("staff actions", () => db.delete(s.adminActions).where(or(inArray(s.adminActions.targetUserId, people), inArray(s.adminActions.id, made.actions.length ? made.actions : ["00000000-0000-4000-8000-000000000000"]))));
    await gone("this run's switch lines", () => db.delete(s.adminActions).where(and(eq(s.adminActions.adminId, admin.id), inArray(s.adminActions.action, ["time waits switch set", "projects switch set", "connection record switch set"]), sinceRun())));
    if (made.reports.length) await gone("reports", () => db.delete(s.reports).where(inArray(s.reports.id, made.reports)));
    if (made.requests.length) await gone("refund requests", () => db.delete(s.refundRequests).where(inArray(s.refundRequests.id, made.requests)));
    if (made.payments.length) await gone("payments", () => db.delete(s.payments).where(inArray(s.payments.id, made.payments)));
    if (made.calls.length) await gone("calls", () => db.delete(s.calls).where(inArray(s.calls.id, made.calls)));
    if (people.length) {
      await gone("identity checks", () => db.delete(s.identityChecks).where(inArray(s.identityChecks.userId, people)));
      await gone("host pages", () => db.delete(s.hostProfiles).where(inArray(s.hostProfiles.userId, people)));
      await gone("host settings", () => db.delete(s.hostSettings).where(inArray(s.hostSettings.userId, people)));
      await gone("emails to this run's people", () => db.delete(s.emailOutbox).where(like(s.emailOutbox.to, `menucheck-${RUN}-%`)));
      await gone("logins", () => db.delete(s.session).where(inArray(s.session.userId, people)));
      await gone("passwords", () => db.delete(s.account).where(inArray(s.account.userId, people)));
      await gone("codes", () => db.delete(s.verification).where(like(s.verification.identifier, `%menucheck-${RUN}-%`)));
      await gone("people", () => db.delete(s.user).where(inArray(s.user.id, people)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
