/**
 * Testing tool: staff's button "There is a case, keep this" (plans/81-do-not-delete-yet.md, rule 2),
 * against the local database and the running app. It makes its own people, call, refund request,
 * reports and emails, changes nobody else's rows, needs no Stripe, and removes what it made. (Like
 * the other checks that log in, it empties this computer's counts of sign-ups and logins.)
 *
 * What it proves:
 *   1. On a report: staff find a closed report by its number; a reason is asked for; the press is
 *      written down with who, when and why; the picture and the emails of that report stay past
 *      their time, and only they; staff's first page and the Reports page list the mark; "The case
 *      is over" is written down too, and what is past its time then goes at the next round.
 *   2. On a refund request: the button is on the call's page for staff only; the customer and the
 *      host see nothing of it and cannot press it; the texts and the emails of the request stay
 *      while it is on and go after it is switched off.
 *
 * Needs: the app running, the test accounts (npm run seed, then scripts/secure-test-admin.ts), and
 * test-accounts.local.md in this folder.
 * Usage: npx tsx scripts/kept-for-case-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 3_600_000;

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
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** The sentence a redirect carries to its page. */
const noticeOf = (to: string) => new URL(to, BASE).searchParams.get("notice") ?? "";
/**
 * The form of a page that holds `mark` and is about the record `id`, as its hidden fields: what a browser without
 * scripts would send back. Never another record's form: a page can hold the same button for somebody else's report.
 */
async function formOn(path: string, mark: string, id: string, jar: Jar): Promise<FormData | null> {
  const page = await send(path, { jar });
  const form = (page.text.match(/<form[\s\S]*?<\/form>/g) ?? []).find((one) => one.includes(mark) && one.includes(`name="id" value="${id}"`));
  if (!form) return null;
  const data = new FormData();
  for (const [, name, , value] of form.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
  return data;
}
/** Presses that form with these fields. `as`: sent with another person's login than the one the form was shown to. */
async function press(path: string, mark: string, id: string, fields: Record<string, string>, jar: Jar, as: Jar = jar): Promise<Reply> {
  const data = await formOn(path, mark, id, jar);
  if (!data) throw new Error(`No form with ${mark} for ${id} on ${path}.`);
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return send(path.split("#")[0], { form: data, jar: as });
}

async function main() {
  requireLocalDatabase();
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema: s } = await import("../src/db");
  const { stillNeeded } = await import("../src/lib/still-needed");
  const K = await import("../src/lib/kept-for-case");
  const R = await import("../src/lib/refunds/requests");
  const P = await import("../src/lib/safety/report-picture");
  const Retention = await import("../src/lib/retention");

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  if (!adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");
  const [admin] = await db.select().from(s.user).where(eq(s.user.email, "admin@test.local"));
  if (!admin) throw new Error("Run `npm run seed` first.");

  const now = new Date();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const YEAR_AGO = ago(400);
  const SEVEN_MONTHS_AGO = ago(215);
  const TWO_YEARS_AGO = ago(2 * 365 + 30);
  const NOTE = `CASECHECK${RUN} the picture kept freezing`;
  const REASON = `CASECHECK${RUN}: the police asked about this by phone on 3 December.`;

  const people: string[] = [];
  const made = { calls: [] as string[], payments: [] as string[], requests: [] as string[], reports: [] as string[], emails: [] as string[] };
  await db.delete(s.rateLimit).where(or(like(s.rateLimit.key, "%/sign-in/email"), like(s.rateLimit.key, "%/sign-up/email")));
  /** A person who can log in: signed up through the website, then confirmed and welcomed straight in the database. */
  async function person(name: string) {
    const one = { name: `Case ${name}`, email: `casecheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password: one.password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(s.user).where(eq(s.user.email, one.email));
    if (!row) throw new Error(`Could not sign up ${one.email}.`);
    people.push(row.id);
    await db.update(s.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(s.user.id, row.id));
    const signIn = await send("/api/auth/sign-in/email", { body: { email: one.email, password: one.password }, jar: one.jar });
    if (signIn.status !== 200) throw new Error(`Could not log in as ${one.email}: ${signIn.status}`);
    return { ...one, id: row.id };
  }

  try {
    const maria = await person("maria");
    const tom = await person("tom");
    const staff: Jar = new Map();
    const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: staff });
    const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staff });
    if (first.status !== 200 || second.status !== 200) throw new Error(`Could not log in as staff: ${first.status}, ${second.status}`);

    async function email(key: string, sentAt: Date, body = `Text about ${NOTE}`) {
      const [row] = await db.insert(s.emailOutbox).values({ to: maria.email, kind: "booking", subject: "Subject of the check", body, dedupeKey: key, status: "sent", sentAt, createdAt: sentAt }).returning({ id: s.emailOutbox.id });
      made.emails.push(row.id);
      return row.id;
    }
    /** A call Maria had with Tom more than a year ago, charged in our record only, with its answered refund request. */
    async function callWithRequest() {
      const startsAt = ago(401);
      const [call] = await db.insert(s.calls).values({ hostId: tom.id, customerId: maria.id, startsAt, endsAt: new Date(startsAt.getTime() + 600_000), closedAt: ago(400.9), roomName: `casecheck-${randomUUID()}`, pricePer15Cents: 2000 }).returning({ id: s.calls.id });
      made.calls.push(call.id);
      const [payment] = await db.insert(s.payments).values({ callId: call.id, coversFrom: startsAt, coversUntil: new Date(startsAt.getTime() + 600_000), pricePer15Cents: 2000, bookedCents: 1333, feePercentBps: 0, feeFixedCents: 0, feeForeignCardBps: 0, status: "charged" }).returning({ id: s.payments.id });
      made.payments.push(payment.id);
      const [request] = await db.insert(s.refundRequests).values({ callId: call.id, customerId: maria.id, reason: "other", note: NOTE, summary: null, message: "Tom's answer", askedAt: YEAR_AGO, status: "declined", decidedBy: tom.id, decidedAs: "host", decidedAt: YEAR_AGO }).returning({ id: s.refundRequests.id });
      made.requests.push(request.id);
      return { callId: call.id, requestId: request.id, quoting: await email(`refund-request:${request.id}:host`, YEAR_AGO), old: await email(`refund-request:${request.id}:answer`, TWO_YEARS_AGO) };
    }
    /** A report by Maria about Tom, closed seven months ago, with a picture and the email about its closing. */
    async function closedReport(callId: string) {
      const [row] = await db
        .insert(s.reports)
        .values({ reporterId: maria.id, reportedId: tom.id, context: "call", contextId: callId, reason: "other", text: `Report of the check ${RUN}`, status: "closed", closedAt: SEVEN_MONTHS_AGO, closedBy: admin.id, adminNote: "Looked at.", createdAt: ago(420) })
        .returning({ id: s.reports.id, reference: s.reports.reference });
      made.reports.push(row.id);
      await db.insert(s.reportPictures).values({ reportId: row.id, uploadedBy: maria.id, bytes: Buffer.from("not a real picture") });
      return { ...row, closing: await email(`report-closed:${row.id}`, TWO_YEARS_AGO) };
    }
    const reportNow = async (id: string) => (await db.select().from(s.reports).where(eq(s.reports.id, id)))[0];
    const requestNow = async (id: string) => (await db.select().from(s.refundRequests).where(eq(s.refundRequests.id, id)))[0];
    const emailNow = async (id: string) => (await db.select().from(s.emailOutbox).where(eq(s.emailOutbox.id, id)))[0];
    const hasPicture = async (reportId: string) => (await db.select({ id: s.reportPictures.reportId }).from(s.reportPictures).where(eq(s.reportPictures.reportId, reportId))).length === 1;
    /** The email as it was written: its address, its subject and its text. */
    const whole = async (id: string) => {
      const row = await emailNow(id);
      return row.to === maria.email && row.subject === "Subject of the check" && row.body.length > 0;
    };
    /** Nothing of it is left but that it was sent. */
    const emptied = async (id: string) => {
      const row = await emailNow(id);
      return row.to === "" && row.subject === "" && row.body === "";
    };
    const actionsOn = (id: string) => db.select().from(s.adminActions).where(eq(s.adminActions.targetId, id)).orderBy(s.adminActions.createdAt);
    /** The three timers as the helper runs them, held to this run's rows. */
    const timers = async () => {
      await R.forgetOldRequests(now, await stillNeeded(), { requestIds: made.requests });
      await P.deleteOldReportPictures(now, { reportIds: made.reports });
      await Retention.emptyOldEmails(now, { emailKeyLike: "", userIds: [], codeLike: "", counterKeyLike: "", emailIds: made.emails });
    };

    const one = await callWithRequest();
    const marked = await closedReport(one.callId);
    const other = await closedReport(one.callId);

    // ----------------------------------------------------------------------
    console.log("\n1. On a report");
    {
      const found = `/admin/reports?find=R-${marked.reference}`;
      const page = await send(found, { jar: staff });
      const text = words(page.text);
      check("staff find a closed report by its number, with who reported whom and that it is closed", page.status === 200 && page.text.includes(`data-found-report="${marked.reference}"`) && text.includes(`R-${marked.reference}:`) && text.includes("Case maria reported Case tom") && text.includes("Closed on") && text.includes("Staff's note: Looked at."));
      check("it has the button, switched off, and the link to its picture", page.text.includes('data-kept-for-case="off"') && text.includes("There is a case, keep this") && page.text.includes(`/api/report/${marked.reference}/picture`));
      const none = await send("/admin/reports?find=R-999999999", { jar: staff });
      check("a number no report has is answered plainly", words(none.text).includes("No report has that number.") && none.text.includes('data-found-report="none"'));
      check("a signed-in customer is not shown the page at all", !(await send(found, { jar: maria.jar })).text.includes("data-found-report"));

      const noReason = await press(found, "There is a case, keep this", marked.id, { reason: "   " }, staff);
      check("a reason is asked for: without one nothing is kept", noticeOf(noReason.to).startsWith("Write in one sentence") && (await reportNow(marked.id)).keptSince === null && (await actionsOn(marked.id)).length === 0, noticeOf(noReason.to));
      const byMaria = await press(found, "There is a case, keep this", marked.id, { reason: REASON }, staff, maria.jar);
      const byNobody = await press(found, "There is a case, keep this", marked.id, { reason: REASON }, staff, new Map());
      // A staff login that stopped before its second step.
      const halfWay: Jar = new Map();
      await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: halfWay });
      const byHalf = await press(found, "There is a case, keep this", marked.id, { reason: REASON }, staff, halfWay);
      check("staff's form sent with a customer's login, with none, or with a staff login without its second step keeps nothing", (await reportNow(marked.id)).keptSince === null && (await actionsOn(marked.id)).length === 0, `${byMaria.status} ${byNobody.status} ${byHalf.status}`);

      const on = await press(found, "There is a case, keep this", marked.id, { reason: REASON }, staff);
      const kept = await reportNow(marked.id);
      check("pressed with a reason: the report says since when and by whom, and staff are told", kept.keptSince !== null && kept.keptBy === admin.id && noticeOf(on.to).includes("now kept for a case") && on.to.includes(`find=${marked.reference}`), `${on.status} ${noticeOf(on.to)}`);
      const written = await actionsOn(marked.id);
      check("the press is written into the record of staff actions: who, which record, and the reason", written.length === 1 && written[0].adminId === admin.id && written[0].action === K.KEEP_ACTIONS.report.on && written[0].detail === REASON && written[0].targetUserId === tom.id);
      const after = words((await send(found, { jar: staff })).text);
      check("the card now says since when, by whom and why, and has \"The case is over\"", after.includes("Kept for a case since") && after.includes(`by ${admin.name}. Reason: ${REASON}`) && after.includes("The case is over"));
      let again = "";
      await K.keepForCase({ kind: "report", id: marked.id, adminId: admin.id, reason: "a second time" }).catch((error) => (again = error instanceof K.KeepError ? error.message : String(error)));
      check("switched on a second time, nothing changes and nothing more is written down", again === "This is already kept for a case." && (await actionsOn(marked.id)).length === 1, again);

      await timers();
      check("the picture is past its 6 months and stays; so does the two-year-old email about the report", (await hasPicture(marked.id)) && (await whole(marked.closing)));
      check("the mark holds that record only: another report about the same call loses its picture and its email", !(await hasPicture(other.id)) && (await emptied(other.closing)));
      check("and the refund request of the same call loses its texts and its old email", (await requestNow(one.requestId)).note === "" && !(await emailNow(one.quoting)).body.includes(NOTE) && (await emptied(one.old)));

      const home = await send("/admin", { jar: staff });
      const count = (await K.keptRecords()).length;
      // The first page is "To do" (plans/178-admin-for-a-support-team.md, part 2): one row per kind, with its count, as a link to the list.
      const keptRow = home.text.match(/<a[^>]*data-to-do-row="kept"[^>]*>/)?.[0] ?? "";
      check("staff's first page says how many records are kept for a case, with the way to them", keptRow.includes(`data-count="${count}"`) && keptRow.includes('href="/admin/reports#kept-for-a-case"') && words(home.text).includes(`Kept for a case ${count}`), keptRow);
      const list = words((await send("/admin/reports", { jar: staff })).text);
      check("and the Reports page lists it, with its reason", list.includes(`Kept for a case (${count})`) && list.includes(`Report R-${marked.reference} : since`) && list.includes(`Reason: ${REASON}`), list.slice(list.indexOf("Kept for a case ("), list.indexOf("Kept for a case (") + 200));

      await press(found, "The case is over", marked.id, {}, staff, maria.jar);
      await press(found, "The case is over", marked.id, {}, staff, new Map());
      await press(found, "The case is over", marked.id, {}, staff, halfWay);
      check("\"The case is over\" sent with a customer's login, with none, or without the second step ends nothing", (await reportNow(marked.id)).keptSince !== null && (await actionsOn(marked.id)).length === 1);
      // A page that still shows an earlier mark: the case was ended and the report kept again, for another case.
      const stale = await formOn(found, "The case is over", marked.id, staff);
      const before = (await reportNow(marked.id)).keptSince!;
      await K.caseIsOver({ kind: "report", id: marked.id, adminId: admin.id, since: before });
      await K.keepForCase({ kind: "report", id: marked.id, adminId: admin.id, reason: `${REASON} A second case.` });
      const old = await send("/admin/reports", { form: stale!, jar: staff });
      check("a page that still shows an earlier mark cannot end the newer one: staff are asked to reload", (await reportNow(marked.id)).keptSince !== null && noticeOf(old.to).startsWith("This was kept again since you opened the page"), noticeOf(old.to));
      check("after off and on again the card shows the newer reason", words((await send(found, { jar: staff })).text).includes(`Reason: ${REASON} A second case.`));
      const off = await press(found, "The case is over", marked.id, {}, staff);
      const over = await reportNow(marked.id);
      const all = await actionsOn(marked.id);
      check("\"The case is over\": the mark is gone, and that press is written down too", over.keptSince === null && over.keptBy === null && noticeOf(off.to).startsWith("The case is over") && all.length === 4 && all[3].action === K.KEEP_ACTIONS.report.off && all[3].adminId === admin.id, noticeOf(off.to));
      await timers();
      check("at the next round the picture and the email go; the report itself stays", !(await hasPicture(marked.id)) && (await emptied(marked.closing)) && (await reportNow(marked.id)).status === "closed");
    }

    // ----------------------------------------------------------------------
    console.log("\n2. On a refund request");
    {
      const two = await callWithRequest();
      const page = `/calls/${two.callId}/results`;
      const forStaff = await send(page, { jar: staff });
      check("on the call's page staff see the button on the refund request", forStaff.status === 200 && forStaff.text.includes('data-kept-for-case="off"') && words(forStaff.text).includes("There is a case, keep this"), `${forStaff.status}`);
      const forMaria = await send(page, { jar: maria.jar });
      const forTom = await send(page, { jar: tom.jar });
      check("the customer and the host see their call's page, and nothing of the button", forMaria.status === 200 && forTom.status === 200 && !forMaria.text.includes("data-kept-for-case") && !forTom.text.includes("data-kept-for-case") && !words(forMaria.text).includes("keep this"), `${forMaria.status} ${forTom.status}`);
      await press(page, "There is a case, keep this", two.requestId, { reason: REASON }, staff, maria.jar);
      await press(page, "There is a case, keep this", two.requestId, { reason: REASON }, staff, tom.jar);
      check("staff's form sent with the customer's or the host's login keeps nothing", (await requestNow(two.requestId)).keptSince === null && (await actionsOn(two.requestId)).length === 0);

      const on = await press(page, "There is a case, keep this", two.requestId, { reason: REASON }, staff);
      const kept = await requestNow(two.requestId);
      const written = await actionsOn(two.requestId);
      check("pressed by staff: the request says since when and by whom, and the press is written down with the reason", kept.keptSince !== null && kept.keptBy === admin.id && written.length === 1 && written[0].action === K.KEEP_ACTIONS.request.on && written[0].detail === REASON && written[0].targetUserId === maria.id, noticeOf(on.to));
      check("the answer is shown on staff's own page: nothing about it travels in the address of the call's page", on.to.startsWith("/admin/reports?notice=") && !on.to.includes("/calls/") && noticeOf(on.to).includes("now kept for a case"), on.to.slice(0, 60));
      const after = await send(page, { jar: staff });
      check("staff's page now says it is kept, and why; the customer's page still says nothing", words(after.text).includes(`by ${admin.name}. Reason: ${REASON}`) && !(await send(page, { jar: maria.jar })).text.includes("data-kept-for-case"));
      await timers();
      check("the texts are past their year and stay, with their copy in the email, and the two-year-old email", (await requestNow(two.requestId)).note === NOTE && (await emailNow(two.quoting)).body.includes(NOTE) && (await whole(two.old)));
      const list = words((await send("/admin/reports", { jar: staff })).text);
      check("the Reports page lists the request among what is kept, with the way to its call", list.includes("The refund request of a call : since") && (await send("/admin/reports", { jar: staff })).text.includes(`/calls/${two.callId}/results#refund`));

      await press(page, "The case is over", two.requestId, {}, staff, maria.jar);
      await press(page, "The case is over", two.requestId, {}, staff, tom.jar);
      check("\"The case is over\" sent with the customer's or the host's login ends nothing", (await requestNow(two.requestId)).keptSince !== null && (await actionsOn(two.requestId)).length === 1);
      const off = await press(page, "The case is over", two.requestId, {}, staff);
      const over = await requestNow(two.requestId);
      check("\"The case is over\": the mark is gone and the press is written down", over.keptSince === null && over.keptBy === null && (await actionsOn(two.requestId)).length === 2 && noticeOf(off.to).startsWith("The case is over") && !off.to.includes("/calls/"), noticeOf(off.to));
      await timers();
      check("at the next round the texts, their copy in the email and the old email go; the request itself stays", (await requestNow(two.requestId)).note === "" && !(await emailNow(two.quoting)).body.includes(NOTE) && (await emptied(two.old)) && (await requestNow(two.requestId)).status === "declined");
    }
  } finally {
    const gone = async (label: string, work: () => Promise<unknown>) => work().catch((error) => console.error(`Could not remove ${label}:`, error));
    // Only this run's own lines of the record of staff actions: the ones about its reports and requests.
    const records = [...made.reports, ...made.requests];
    if (records.length) await gone("staff actions", () => db.delete(s.adminActions).where(and(inArray(s.adminActions.targetId, records), inArray(s.adminActions.action, [...Object.values(K.KEEP_ACTIONS.report), ...Object.values(K.KEEP_ACTIONS.request)]))));
    if (made.emails.length) await gone("emails", () => db.delete(s.emailOutbox).where(inArray(s.emailOutbox.id, made.emails)));
    if (made.reports.length) await gone("reports", () => db.delete(s.reports).where(inArray(s.reports.id, made.reports)));
    if (made.requests.length) await gone("refund requests", () => db.delete(s.refundRequests).where(inArray(s.refundRequests.id, made.requests)));
    if (made.payments.length) await gone("payments", () => db.delete(s.payments).where(inArray(s.payments.id, made.payments)));
    if (made.calls.length) await gone("calls", () => db.delete(s.calls).where(inArray(s.calls.id, made.calls)));
    if (people.length) {
      await gone("emails to this run's people", () => db.delete(s.emailOutbox).where(like(s.emailOutbox.to, `casecheck-${RUN}-%`)));
      await gone("logins", () => db.delete(s.session).where(inArray(s.session.userId, people)));
      await gone("passwords", () => db.delete(s.account).where(inArray(s.account.userId, people)));
      await gone("codes", () => db.delete(s.verification).where(like(s.verification.identifier, `%casecheck-${RUN}-%`)));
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
