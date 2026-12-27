/**
 * Testing tool: the two levels of an admin, "master" and "support", the page "Team" and the two choices of
 * "History" (plans/178-admin-for-a-support-team.md, part 3), against a private database and the running app. It
 * makes its own people, calls and payments, changes nobody else's rows, needs no Stripe, and removes what it made.
 * To look at the pages as a support person it turns the test admin into one for a moment, and turns them back into
 * a master whatever happens. (Like the other checks that log in, it empties this computer's counts of sign-ups and
 * logins.)
 *
 * What it proves:
 *   1. A master has everything: the three lines of the menu only a master has, and the pages behind them.
 *   2. "Team": every admin on one line; a support person is added by the email address of an account that exists,
 *      reaches no admin page before the second login step, and is removed with their logins ended at once; nobody
 *      removes themselves; both steps are in the history.
 *   3. A support person's menu has no line for a master's page, those pages are "not found" for them, and the
 *      other pages have no master-only button or link.
 *   4. A master-only step sent anyway (a form drawn for a master, pressed by a support person) is refused by the
 *      server and changes nothing.
 *   5. A support person's refund: the form offers at most $100 of one payment, more is refused, and a payment the
 *      host has collected has no form and is refused when sent anyway.
 *   6. Nobody acts on themselves: not on a call they were in, not on their own account; "I compared: it is her"
 *      closes the other open reports of that kind about the host, and never one the member of staff made.
 *   7. The app's alert emails go to masters only.
 *   8. "History": the two choices (which staff member, which person), the person by an email address that never
 *      stands in the page's address; the download of the earnings list is written down.
 *
 * Not tried here (they need Stripe): a support person's refund of $100 or less going through, a refund of a
 * contribution or tip, and its line in the history. Not tried either: the "To do" row for bank disputes (it needs
 * a dispute at Stripe).
 *
 * Needs: the app running against the same database, the test accounts (npm run seed, then
 * scripts/secure-test-admin.ts), and test-accounts.local.md in this folder.
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/admin-levels-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, gte, inArray, like, or, sql } from "drizzle-orm";
import { OWN_REFUSAL } from "../src/lib/admin/levels";
import { ADMIN_MENU, menuFor } from "../src/lib/admin/menu";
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
/** The forms of a page that hold every one of `marks`. */
const formsWith = (html: string, marks: string[]) => (html.match(/<form[\s\S]*?<\/form>/g) ?? []).filter((one) => marks.every((mark) => one.includes(mark)));
/**
 * The one form of the page at `path` that holds every one of `marks`, as a browser without scripts would send it:
 * its hidden fields, and these fields besides (a field given here replaces a hidden one of the same name).
 */
async function formOf(path: string, marks: string[], fields: Record<string, string>, jar: Jar): Promise<FormData> {
  const forms = formsWith((await send(path, { jar })).text, marks);
  if (forms.length !== 1) throw new Error(`${forms.length} forms with ${marks.join(" and ")} on ${path}, not one.`);
  const data = new FormData();
  for (const [, name, , value] of forms[0].matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) if (!(name in fields)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}
/** The menu of a page: the addresses of its lines, in order. */
const menuOf = (html: string) => [...(html.match(/<nav[^>]*data-admin-menu[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? "").matchAll(/<a [^>]*href="([^"]*)"/g)].map(([, href]) => href);

async function main() {
  requireLocalDatabase();
  if (!/_check(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("This check makes payments and changes an admin's level: run it against a private database whose name ends in _check.");
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema: s } = await import("../src/db");
  // The database itself is asked for its name: an address can end in "_check" and still name another database.
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This check makes payments and changes an admin's level: the database "${database}" is not a private one whose name ends in _check.`);
  const Pictures = await import("../src/lib/projects/picture-steps");
  const Reports = await import("../src/lib/safety/reports");

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  if (!adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");
  const [admin] = await db.select().from(s.user).where(eq(s.user.email, "admin@test.local"));
  if (!admin) throw new Error("Run `npm run seed` first.");
  const levelNow = async (userId: string) => (await db.select({ role: s.admins.role }).from(s.admins).where(eq(s.admins.userId, userId)))[0]?.role ?? null;
  const setLevel = (role: "master" | "support") => db.update(s.admins).set({ role }).where(eq(s.admins.userId, admin.id));

  const now = new Date();
  const people: string[] = [];
  const made = { calls: [] as string[], payments: [] as string[], reports: [] as string[] };
  const staff: Jar = new Map();
  /** This run's own lines in the record of staff actions: written after it began. */
  const sinceRun = () => gte(s.adminActions.createdAt, now);
  const stepsNamed = (action: string) => db.select().from(s.adminActions).where(and(sinceRun(), eq(s.adminActions.action, action)));
  await db.delete(s.rateLimit).where(or(like(s.rateLimit.key, "%/sign-in/email"), like(s.rateLimit.key, "%/sign-up/email")));
  /** A person who can log in: signed up through the website, then confirmed and welcomed straight in the database. */
  async function person(name: string) {
    const one = { name: `Level ${name} ${RUN}`, email: `levelcheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password: one.password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(s.user).where(eq(s.user.email, one.email));
    if (!row) throw new Error(`Could not sign up ${one.email}.`);
    people.push(row.id);
    await db.update(s.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(s.user.id, row.id));
    const signIn = await send("/api/auth/sign-in/email", { body: { email: one.email, password: one.password }, jar: one.jar });
    if (signIn.status !== 200) throw new Error(`Could not log in as ${one.email}: ${signIn.status}`);
    return { ...one, id: row.id };
  }
  /** A call of 15 minutes that ended `hoursAgo` hours ago, with one payment in the state given. */
  async function callWithPayment(hostId: string, customerId: string, hoursAgo: number, cents: number, payment: Partial<typeof s.payments.$inferInsert>) {
    const endsAt = new Date(now.getTime() - hoursAgo * HOUR);
    const startsAt = new Date(endsAt.getTime() - 900_000);
    const [call] = await db.insert(s.calls).values({ hostId, customerId, startsAt, endsAt, closedAt: endsAt, roomName: `levelcheck-${randomUUID()}`, pricePer15Cents: cents }).returning({ id: s.calls.id });
    made.calls.push(call.id);
    const [row] = await db
      .insert(s.payments)
      .values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: cents, bookedCents: cents, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "held", ...payment })
      .returning({ id: s.payments.id });
    made.payments.push(row.id);
    return { callId: call.id, paymentId: row.id };
  }
  const paymentNow = async (id: string) => (await db.select().from(s.payments).where(eq(s.payments.id, id)))[0];
  const refundsOf = (paymentId: string) => db.select().from(s.refunds).where(eq(s.refunds.paymentId, paymentId));

  // Before anything is changed, and outside the tidying up below: a run that did not find a master puts no level back.
  if ((await levelNow(admin.id)) !== "master") throw new Error("The test admin is not a master. Put that right first: this check turns them into a support person and back.");
  try {
    const hana = await person("hana");
    const cory = await person("cory");
    const ben = await person("ben");
    const gone = await person("gone");
    const handle = `level${RUN}`;
    await db.insert(s.hostProfiles).values({ userId: hana.id, handle, handleKey: handle, displayName: `Host Hana ${RUN}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    const charged = (cents: number) => ({ status: "charged", chargedCents: cents, originalFeeCents: Math.round(cents * 0.1), originalHostShareCents: cents - Math.round(cents * 0.1), transferDueAt: new Date(now.getTime() - HOUR) });
    // A small payment and a large one, both charged and not collected; one the host has collected.
    const small = await callWithPayment(hana.id, cory.id, 30, 2000, charged(2000));
    const large = await callWithPayment(hana.id, cory.id, 31, 25000, charged(25000));
    const collected = await callWithPayment(hana.id, cory.id, 32, 2000, { ...charged(2000), transferStatus: "sent", transferCents: 1800, transferredAt: new Date(now.getTime() - HOUR) });
    // A closed host with a charged payment she never collected: "Run a final collection" is offered for her.
    await callWithPayment(gone.id, cory.id, 50, 2000, charged(2000));
    await db.update(s.user).set({ closedAt: now }).where(eq(s.user.id, gone.id));
    // Two calls the test admin was the customer of: one charged, one whose charge waits for a decision.
    const ownCharged = await callWithPayment(hana.id, admin.id, 33, 2000, charged(2000));
    const [aboutAdmin] = await db
      .insert(s.reports)
      .values({ reporterId: cory.id, reportedId: admin.id, context: "call", contextId: ownCharged.callId, reason: "other", text: `LEVELCHECK${RUN} a report about the test admin` })
      .returning({ id: s.reports.id, reference: s.reports.reference });
    made.reports.push(aboutAdmin.id);
    const ownWaiting = await callWithPayment(hana.id, admin.id, 2, 2000, { needsReview: true, reviewReason: `LEVELCHECK${RUN} the record is incomplete.`, holdExpiresAt: new Date(now.getTime() + 96 * HOUR) });

    const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: staff });
    const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staff });
    if (first.status !== 200 || second.status !== 200) throw new Error(`Could not log in as staff: ${first.status}, ${second.status}`);

    const MASTER_PAGES = ["/admin/debts", "/admin/settings", "/admin/team", "/admin/waiting-earnings"];
    const BOTH_PAGES = ["/admin", "/admin/people", "/admin/payments", "/admin/reports", "/admin/posts", "/admin/memberships", "/admin/projects", "/admin/outbox", "/admin/history", "/admin/refund", "/admin/connection", `/admin/people/${hana.id}`];
    const open = async (paths: string[]) => new Map(await Promise.all(paths.map(async (path) => [path, await send(path, { jar: staff })] as const)));

    console.log("\n1. A master has everything");
    const asMaster = await open([...BOTH_PAGES, ...MASTER_PAGES]);
    check("every admin page opens for a master", [...asMaster.values()].every((reply) => reply.status === 200), [...asMaster].map(([path, reply]) => `${path} ${reply.status}`).join(", "));
    check('the menu has every line, with "Money owed", "Settings" and "Team" last', JSON.stringify(menuOf(asMaster.get("/admin")!.text)) === JSON.stringify(ADMIN_MENU.map((line) => line.href)) && ADMIN_MENU.slice(-3).map((line) => line.label).join() === "Money owed,Settings,Team", menuOf(asMaster.get("/admin")!.text).join(" "));
    const masterPayments = asMaster.get("/admin/payments")!.text;
    check('"Payments" has the link to the earnings list and "Run a final collection" for the closed host', masterPayments.includes('href="/admin/waiting-earnings"') && formsWith(masterPayments, ["data-final-collection", `name="hostId" value="${gone.id}"`]).length === 1);
    check('"People" has the form for a higher top price, and "Refund a call" the link to "Money hosts owe back"', asMaster.get("/admin/people")!.text.includes("data-top-price-form") && asMaster.get("/admin/refund")!.text.includes('href="/admin/debts"'));

    console.log('\n2. "Team"');
    const team = asMaster.get("/admin/team")!.text;
    const lineOf = (html: string, id: string) => html.match(new RegExp(`<li[^>]*data-team-line="${id}"[\\s\\S]*?</li>`))?.[0] ?? "";
    const ownLine = words(lineOf(team, admin.id));
    check("the test admin has a line: name, email address, Master, second step set up, the last thing they did", ownLine.includes(admin.name) && ownLine.includes(admin.email) && ownLine.includes("· Master ·") && ownLine.includes("Second step set up") && lineOf(team, admin.id).includes('data-second-step="yes"') && lineOf(team, admin.id).includes(`href="/admin/people/${admin.id}"`), ownLine.slice(0, 200));
    check('a master\'s line has no "Remove"', lineOf(team, admin.id) !== "" && !lineOf(team, admin.id).includes("<form"));
    const unknown = await send("/admin/team", { form: await formOf("/admin/team", ["data-team-add"], { email: `nobody-${RUN}@example.test` }, staff), jar: staff });
    check("an email address no account has adds nobody, and says so", noticeOf(unknown.to) === "No account has that email address. The person signs up first. Nobody was added.", `${unknown.status} ${unknown.to}`);
    const added = await send("/admin/team", { form: await formOf("/admin/team", ["data-team-add"], { email: ` ${ben.email.toUpperCase()} ` }, staff), jar: staff });
    check("an account's email address (typed in capitals, with spaces) makes that person a support person", noticeOf(added.to) === `${ben.name} is a support person now.` && (await levelNow(ben.id)) === "support", `${added.status} ${noticeOf(added.to)}`);
    const again = await send("/admin/team", { form: await formOf("/admin/team", ["data-team-add"], { email: ben.email }, staff), jar: staff });
    check("adding them a second time changes nothing", noticeOf(again.to) === `${ben.name} is on the team already. Nothing was changed.`, noticeOf(again.to));
    const withBen = (await send("/admin/team", { jar: staff })).text;
    check('their line says "Support" and "Second step not set up", and has "Remove"', words(lineOf(withBen, ben.id)).includes("Support · Second step not set up") && words(lineOf(withBen, ben.id)).includes("Nothing done yet") && formsWith(lineOf(withBen, ben.id), ["Remove"]).length === 1, words(lineOf(withBen, ben.id)).slice(0, 200));
    const benBefore = await Promise.all(["/admin", "/admin/people", "/admin/team"].map((path) => send(path, { jar: ben.jar })));
    check("before the second login step no admin page opens for them: they are sent to set it up", benBefore.every((reply) => reply.status === 307 && reply.to.startsWith("/admin/secure")), benBefore.map((reply) => `${reply.status} ${reply.to}`).join(", "));
    const self = await formOf("/admin/team", ["Remove", `name="userId" value="${ben.id}"`], { userId: admin.id }, staff);
    const selfReply = await send("/admin/team", { form: self, jar: staff });
    check("nobody removes themselves, with a changed form either", noticeOf(selfReply.to) === "You cannot remove yourself. Nothing was changed." && (await levelNow(admin.id)) === "master", noticeOf(selfReply.to));
    const removed = await send("/admin/team", { form: await formOf("/admin/team", ["Remove", `name="userId" value="${ben.id}"`], {}, staff), jar: staff });
    check('"Remove" takes them off the team', noticeOf(removed.to) === `${ben.name} is off the team and logged out everywhere.` && (await levelNow(ben.id)) === null, noticeOf(removed.to));
    const benAfter = await send("/account", { jar: ben.jar });
    const benLogins = await db.select({ id: s.session.id }).from(s.session).where(eq(s.session.userId, ben.id));
    check("and their logins are ended at once", benLogins.length === 0 && benAfter.status === 307 && benAfter.to.startsWith("/login"), `${benLogins.length} logins, ${benAfter.status} ${benAfter.to}`);
    const teamSteps = await db.select().from(s.adminActions).where(and(sinceRun(), eq(s.adminActions.targetUserId, ben.id)));
    check("both steps are in the history, about that person, once each", teamSteps.map((step) => step.action).sort().join() === "support person added,support person removed" && teamSteps.every((step) => step.adminId === admin.id), teamSteps.map((step) => step.action).join());

    // Forms a master's page draws, kept to be sent by a support person below.
    const kept = {
      setting: await formOf("/admin/settings", ['data-setting="time-waits"'], {}, staff).catch(() => null),
      finalCollection: await formOf("/admin/payments", ["data-final-collection", `name="hostId" value="${gone.id}"`], {}, staff),
      topPrice: await formOf("/admin/people", ["data-top-price-form"], { userId: hana.id, topPrice: "3000" }, staff),
      teamAdd: await formOf("/admin/team", ["data-team-add"], { email: cory.email }, staff),
    };
    const refundFields = async (path: string, paymentId: string) => {
      const [form] = formsWith((await send(path, { jar: staff })).text, [`name="payment" value="${paymentId}"`]);
      return { form: form ?? "", ground: form?.match(/<option value="([a-z_]+)"/)?.[1] ?? "" };
    };
    const collectedAsMaster = await refundFields(`/admin/refund?call=${collected.callId}`, collected.paymentId);
    const collectedForm = await formOf(`/admin/refund?call=${collected.callId}`, [`name="payment" value="${collected.paymentId}"`], { amount: "5.00", ground: collectedAsMaster.ground, sentence: `LEVELCHECK${RUN} a sentence about it.` }, staff);
    check("a master has the refund form for a payment the host has collected", collectedAsMaster.form.includes('name="collected" value="yes"'));
    const largeAsMaster = await refundFields(`/admin/refund?call=${large.callId}`, large.paymentId);
    check("and is offered all of a large payment", largeAsMaster.form.includes('value="250.00"'), largeAsMaster.form.match(/name="amount"[^>]*/)?.[0] ?? "");

    await setLevel("support");

    console.log("\n3. A support person's menu and pages");
    const asSupport = await open([...BOTH_PAGES, ...MASTER_PAGES, "/admin/waiting-earnings/csv"]);
    check("the pages for both levels open", BOTH_PAGES.every((path) => asSupport.get(path)!.status === 200), BOTH_PAGES.map((path) => `${path} ${asSupport.get(path)!.status}`).join(", "));
    check('the pages only a master has are "not found", the download too', [...MASTER_PAGES, "/admin/waiting-earnings/csv"].every((path) => asSupport.get(path)!.status === 404), MASTER_PAGES.map((path) => `${path} ${asSupport.get(path)!.status}`).join(", "));
    check("the menu has no line for them, on every page", BOTH_PAGES.every((path) => JSON.stringify(menuOf(asSupport.get(path)!.text)) === JSON.stringify(menuFor(false).map((line) => line.href))), menuOf(asSupport.get("/admin")!.text).join(" "));
    const supportPayments = asSupport.get("/admin/payments")!.text;
    check('"Payments" has no link to the earnings list, no "Run a final collection" and no bank disputes', !supportPayments.includes('href="/admin/waiting-earnings"') && !supportPayments.includes("data-final-collection") && !supportPayments.includes('id="bank-disputes"'));
    check('"People" has no form for a higher top price, for moving an ID or for setting an ID check aside', !asSupport.get("/admin/people")!.text.includes("data-top-price-form") && !words(asSupport.get("/admin/people")!.text).includes("move it to them") && !words(asSupport.get("/admin/people")!.text).includes("The ID check was done by someone else"));
    check('"Refund a call" and "Memberships" have no link to a master\'s page', !asSupport.get("/admin/refund")!.text.includes('href="/admin/debts"') && !asSupport.get("/admin/memberships")!.text.includes('href="/admin/settings"'));
    check("no page for both levels links to a page only a master has", BOTH_PAGES.every((path) => MASTER_PAGES.every((page) => !asSupport.get(path)!.text.includes(`href="${page}`))), BOTH_PAGES.filter((path) => MASTER_PAGES.some((page) => asSupport.get(path)!.text.includes(`href="${page}`))).join(", "));
    check("a support person still has the steps of a person's page: warn and pause", ["Send warning", "Pause"].every((label) => words(asSupport.get(`/admin/people/${hana.id}`)!.text).includes(label)));

    console.log("\n4. A master-only step sent anyway is refused");
    const [topBefore] = await db.select().from(s.hostProfiles).where(eq(s.hostProfiles.userId, hana.id));
    const switchesBefore = JSON.stringify(await (await import("../src/lib/safety/switches")).switches());
    const sent = {
      finalCollection: await send("/admin/payments", { form: kept.finalCollection, jar: staff }),
      topPrice: await send("/admin/people", { form: kept.topPrice, jar: staff }),
      teamAdd: await send("/admin/team", { form: kept.teamAdd, jar: staff }),
      ...(kept.setting ? { setting: await send("/admin/settings", { form: kept.setting, jar: staff }) } : {}),
    };
    check('each is answered "not found"', Object.values(sent).every((reply) => reply.status === 404), Object.entries(sent).map(([name, reply]) => `${name} ${reply.status} ${noticeOf(reply.to || "/")}`).join(", "));
    check("a switch's form was among them", kept.setting !== null);
    const [topAfter] = await db.select().from(s.hostProfiles).where(eq(s.hostProfiles.userId, hana.id));
    check("the switches are as they were", JSON.stringify(await (await import("../src/lib/safety/switches")).switches()) === switchesBefore);
    check("nothing changed: no support person added, the host's top price as it was, nothing written down", (await levelNow(cory.id)) === null && JSON.stringify(topAfter) === JSON.stringify(topBefore) && (await stepsNamed("final collection for a closed account")).length === 0 && (await stepsNamed("earnings list downloaded")).length === 0);

    console.log("\n5. A support person's refund");
    const smallAsSupport = await refundFields(`/admin/refund?call=${small.callId}`, small.paymentId);
    check("a small payment the host has not collected has its refund form, with all of it offered", smallAsSupport.form.includes('value="20.00"'), smallAsSupport.form.match(/name="amount"[^>]*/)?.[0] ?? "no form");
    const largeAsSupport = await refundFields(`/admin/refund?call=${large.callId}`, large.paymentId);
    check("a large one is offered $100.00, not all $250.00", largeAsSupport.form.includes('value="100.00"') && !largeAsSupport.form.includes('value="250.00"'), largeAsSupport.form.match(/name="amount"[^>]*/)?.[0] ?? "no form");
    const tooMuch = await send("/admin/refund", { form: await formOf(`/admin/refund?call=${large.callId}`, [`name="payment" value="${large.paymentId}"`], { amount: "100.01", ground: largeAsSupport.ground, sentence: `LEVELCHECK${RUN} a sentence about it.` }, staff), jar: staff });
    check("more than $100.00 typed into it is refused, and nothing is given back", noticeOf(tooMuch.to).includes("A larger refund goes to a master. Nothing was given back.") && (await refundsOf(large.paymentId)).length === 0 && (await paymentNow(large.paymentId)).refundedCents === 0, noticeOf(tooMuch.to));
    const collectedPage = (await send(`/admin/refund?call=${collected.callId}`, { jar: staff })).text;
    check("a payment the host has collected has no form, and one line that says a master refunds it", formsWith(collectedPage, [`name="payment" value="${collected.paymentId}"`]).length === 0 && words(collectedPage).includes("The host has collected this share: a master refunds it."));
    const afterCollection = await send("/admin/refund", { form: collectedForm, jar: staff });
    check("the master's form for it, sent by a support person, is refused, and nothing is given back", noticeOf(afterCollection.to) === "The host has collected this money, so only a master can refund it. Nothing was given back." && (await refundsOf(collected.paymentId)).length === 0, noticeOf(afterCollection.to));
    check("no refund was written into the history", (await stepsNamed("refund of a call asked for")).length === 0);

    console.log("\n6. Nobody acts on themselves");
    for (const role of ["support", "master"] as const) {
      await setLevel(role);
      const ownFields = await refundFields(`/admin/refund?call=${ownCharged.callId}`, ownCharged.paymentId);
      const ownRefund = await send("/admin/refund", { form: await formOf(`/admin/refund?call=${ownCharged.callId}`, [`name="payment" value="${ownCharged.paymentId}"`], { amount: "5.00", ground: ownFields.ground, sentence: `LEVELCHECK${RUN} a sentence about it.` }, staff), jar: staff });
      check(`a ${role} cannot refund a call they were the customer of`, noticeOf(ownRefund.to) === OWN_REFUSAL && (await refundsOf(ownCharged.paymentId)).length === 0, noticeOf(ownRefund.to));
      // (Sent without the tick: were the rule missing, the answer would be "Tick the box", and nothing would be released.)
      const ownHold = await send("/admin/payments", { form: await formOf("/admin/payments", ["data-release", `name="paymentId" value="${ownWaiting.paymentId}"`], {}, staff), jar: staff });
      check(`a ${role} cannot decide the charge of a call they were in`, noticeOf(ownHold.to) === OWN_REFUSAL && (await paymentNow(ownWaiting.paymentId)).status === "held", noticeOf(ownHold.to));
      const ownWarning = await send(`/admin/people/${hana.id}`, { form: await formOf(`/admin/people/${hana.id}`, ["Send warning"], { userId: admin.id }, staff), jar: staff });
      check(`a ${role} cannot warn themselves, with a changed form either`, noticeOf(ownWarning.to) === OWN_REFUSAL, `${ownWarning.status} ${noticeOf(ownWarning.to)}`);
    }
    const closeOwn = (id: string) => formOf("/admin/reports", ["Close this report", `name="reportId" value="${aboutAdmin.id}"`], { reportId: id, note: `LEVELCHECK${RUN} a note` }, staff);
    const closed = await send("/admin/reports", { form: await closeOwn(aboutAdmin.id), jar: staff });
    const closedOtherwise = await send("/admin/reports", { form: await closeOwn(aboutAdmin.id.replace(/-/g, "").toUpperCase()), jar: staff });
    const [reportNow] = await db.select().from(s.reports).where(eq(s.reports.id, aboutAdmin.id));
    check("a member of staff cannot close a report about themselves, with its number written another way either", noticeOf(closed.to) === OWN_REFUSAL && noticeOf(closedOtherwise.to) === OWN_REFUSAL && reportNow.status === "open", `${noticeOf(closed.to)} | ${noticeOf(closedOtherwise.to)} | ${reportNow.status}`);
    const picture = await send(`/api/report/${aboutAdmin.reference}/picture`, { jar: staff });
    check("and the picture of that report is \"not found\" for them", picture.status === 404, String(picture.status));
    // "Someone else took my call", three open reports about the host: by Cory, by Ben, and by the test admin.
    const standIn = async (reporterId: string, callId: string) => {
      const [row] = await db.insert(s.reports).values({ reporterId, reportedId: hana.id, context: "call", contextId: callId, reason: "stand_in", text: `LEVELCHECK${RUN} someone else took my call` }).returning({ id: s.reports.id });
      made.reports.push(row.id);
      return row.id;
    };
    const byCory = await standIn(cory.id, small.callId);
    const byBen = await standIn(ben.id, large.callId);
    const byAdmin = await standIn(admin.id, ownCharged.callId);
    await Reports.comparedByEye({ reportId: byCory, adminId: admin.id, seenNewId: "", seenAt: new Date(Date.now() + 1000).toISOString() });
    const statusOf = async (id: string) => (await db.select({ status: s.reports.status }).from(s.reports).where(eq(s.reports.id, id)))[0]?.status;
    check('"I compared: it is her" closes the other open report of that kind, and leaves the one this member of staff made open', (await statusOf(byCory)) === "closed" && (await statusOf(byBen)) === "closed" && (await statusOf(byAdmin)) === "open", `${await statusOf(byCory)} ${await statusOf(byBen)} ${await statusOf(byAdmin)}`);
    const warnings = (await stepsNamed("warning sent")).filter((step) => step.targetUserId === admin.id);
    check("no warning was written for the test admin", warnings.length === 0, String(warnings.length));

    console.log("\n7. The app's alert emails go to masters only");
    const alert = (key: string) => db.transaction((tx) => Pictures.tellFounders(tx, { subject: `LEVELCHECK${RUN}`, text: "A test alert.", key }));
    const alertsTo = async () => (await db.select({ to: s.emailOutbox.to }).from(s.emailOutbox).where(eq(s.emailOutbox.subject, `LEVELCHECK${RUN}`))).map((row) => row.to);
    await setLevel("support");
    await alert(`levelcheck:${RUN}:support`);
    check("with the test admin a support person, an alert is sent to them no more", !(await alertsTo()).includes(admin.email), (await alertsTo()).join());
    await setLevel("master");
    await alert(`levelcheck:${RUN}:master`);
    check("as a master they get it", (await alertsTo()).filter((to) => to === admin.email).length === 1, (await alertsTo()).join());

    console.log('\n8. "History"');
    const download = await send("/admin/waiting-earnings/csv", { jar: staff });
    check("a master's download of the earnings list is written down", download.status === 200 && (await stepsNamed("earnings list downloaded")).length === 1, String(download.status));
    const aboutBen = (await send(`/admin/history?person=${ben.id}`, { jar: staff })).text;
    const linesOf = (html: string) => (html.match(/<li[^>]*data-history-line[\s\S]*?<\/li>/g) ?? []).map(words);
    check("chosen by person, it has that person's two lines and no other", words(aboutBen).includes("History (2)") && linesOf(aboutBen).length === 2 && linesOf(aboutBen).every((line) => line.includes(ben.name)) && words(aboutBen).includes(`Done to ${ben.name}`), linesOf(aboutBen).join(" | ").slice(0, 300));
    const byEmail = await send("/admin/history", { form: await formOf("/admin/history", ["data-history-choices"], { staff: admin.id, email: ben.email.toUpperCase() }, staff), jar: staff });
    check("the person is chosen by email address, and the address of the result holds only account numbers", byEmail.status === 303 && byEmail.to.endsWith(`/admin/history?staff=${admin.id}&person=${ben.id}`) && !byEmail.to.toLowerCase().includes("example.test"), byEmail.to);
    const noSuch = await send("/admin/history", { form: await formOf("/admin/history", ["data-history-choices"], { staff: "", email: `nobody-${RUN}@example.test` }, staff), jar: staff });
    check("an email address no account has says so", noticeOf(noSuch.to) === "No account has that email address.", noSuch.to);
    const byStaff = (await send(`/admin/history?staff=${hana.id}`, { jar: staff })).text;
    check("chosen by a staff member who did nothing, it is empty", words(byStaff).includes("History (0)") && linesOf(byStaff).length === 0);
    const all = (await send("/admin/history", { jar: staff })).text;
    const junk = (await send(`/admin/history?person=${encodeURIComponent("a@b.c")}`, { jar: staff })).text;
    check("typed text in the address is no choice: the whole history is shown", words(junk).match(/History \(\d+\)/)?.[0] === words(all).match(/History \(\d+\)/)?.[0]);
  } finally {
    const gone = async (label: string, work: () => Promise<unknown>) => work().catch((error) => console.error(`Could not remove ${label}:`, error));
    await gone("the test admin's level", () => setLevel("master"));
    await gone("this run's alert emails", () => db.delete(s.emailOutbox).where(eq(s.emailOutbox.subject, `LEVELCHECK${RUN}`)));
    await gone("this run's download line", () => db.delete(s.adminActions).where(and(sinceRun(), eq(s.adminActions.adminId, admin.id), eq(s.adminActions.action, "earnings list downloaded"))));
    if (people.length) {
      await gone("team lines", () => db.delete(s.admins).where(inArray(s.admins.userId, people)));
      await gone("staff actions", () => db.delete(s.adminActions).where(inArray(s.adminActions.targetUserId, people)));
    }
    if (made.reports.length) await gone("reports", () => db.delete(s.reports).where(inArray(s.reports.id, made.reports)));
    await gone("this run's staff login", () => send("/api/auth/sign-out", { body: {}, jar: staff }));
    if (made.payments.length) await gone("refunds", () => db.delete(s.refunds).where(inArray(s.refunds.paymentId, made.payments)));
    if (made.payments.length) await gone("payments", () => db.delete(s.payments).where(inArray(s.payments.id, made.payments)));
    if (made.calls.length) await gone("calls", () => db.delete(s.calls).where(inArray(s.calls.id, made.calls)));
    if (people.length) {
      await gone("host pages", () => db.delete(s.hostProfiles).where(inArray(s.hostProfiles.userId, people)));
      await gone("host settings", () => db.delete(s.hostSettings).where(inArray(s.hostSettings.userId, people)));
      await gone("emails to this run's people", () => db.delete(s.emailOutbox).where(like(s.emailOutbox.to, `levelcheck-${RUN}-%`)));
      await gone("logins", () => db.delete(s.session).where(inArray(s.session.userId, people)));
      await gone("passwords", () => db.delete(s.account).where(inArray(s.account.userId, people)));
      await gone("codes", () => db.delete(s.verification).where(like(s.verification.identifier, `%levelcheck-${RUN}-%`)));
      await gone("people", () => db.delete(s.user).where(inArray(s.user.id, people)));
    }
  }

  const levelAfter = await levelNow(admin.id).catch(() => null);
  check("the test admin is a master again", levelAfter === "master", String(levelAfter));
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
