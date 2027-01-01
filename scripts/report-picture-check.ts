/**
 * Testing tool: the one picture a reporter may add to a report (plans/62-stand-in-hosts.md, part 2,
 * decisions 13 to 17), against the local database and the running app. It makes its own people
 * and reports, touches nobody else's, needs no Stripe, and removes what it made. (Like the other
 * checks that log in, it empties this computer's counts of sign-ups and logins.)
 *
 * What it proves: only the reporter can add a picture, only one, only while the report is open;
 * a report for "Someone under 18" or "Nudity or sexual content" takes none; what is kept is
 * Connect's own clean copy; a stranger, the reported person and the reporter cannot load it, and
 * staff can; it is gone 6 months after the report is closed; the website's thank-you is on the
 * report's own page, with the picture form; and the phone app's thank-you has the button that
 * leads there.
 *
 * Needs: the app running, the test accounts (npm run seed, then scripts/secure-test-admin.ts), and
 * test-accounts.local.md in this folder.
 * Usage: npx tsx scripts/report-picture-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { eq, inArray, like, or } from "drizzle-orm";
import sharp from "sharp";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppReportSent } from "../src/lib/app-door/types";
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
type Reply = { status: number; text: string; to: string; kind: string; bytes: Buffer; cache: string };
/** A request the way a browser on our own site sends it. `form`: a file form. `site: false`: as another website would send it. */
async function send(path: string, options: { body?: unknown; form?: FormData; jar?: Jar; site?: boolean; headers?: Record<string, string> } = {}): Promise<Reply> {
  const headers: Record<string, string> = options.site === false ? { origin: "https://elsewhere.example", "sec-fetch-site": "cross-site" } : { origin: BASE, "sec-fetch-site": "same-origin" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(`${BASE}${path}`, {
    method: options.body !== undefined || options.form ? "POST" : "GET",
    headers: { ...headers, ...options.headers },
    body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    redirect: "manual",
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair, ...attrs] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    if (!value || attrs.some((a) => /max-age=0/i.test(a))) options.jar?.delete(name);
    else options.jar?.set(name, value);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  return { status: response.status, text: bytes.toString("utf8"), to: response.headers.get("location") ?? "", kind: response.headers.get("content-type") ?? "", bytes, cache: response.headers.get("cache-control") ?? "" };
}
/** A page's words as a person reads them: no tags, the few marks React writes for quotes put back. */
const words = (html: string) => html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
/** The sentence a redirect carries to its page. */
const noticeOf = (to: string) => new URL(to, BASE).searchParams.get("notice") ?? "";
/**
 * Presses a form of one of our pages the way a browser without scripts does: the page is read, the form that holds
 * `mark` is found, and its hidden fields (among them the one that names the form's step) are sent back with `fields`.
 */
async function press(path: string, mark: string, fields: Record<string, string>, jar: Jar): Promise<Reply> {
  const page = await send(path, { jar });
  const form = (page.text.match(/<form[\s\S]*?<\/form>/g) ?? []).find((one) => one.includes(mark));
  if (!form) throw new Error(`No form with ${mark} on ${path} (status ${page.status}).`);
  const data = new FormData();
  for (const [, name, , value] of form.matchAll(/<input type="hidden" name="([^"]+)"( value="([^"]*)")?\/>/g)) data.append(name, (value ?? "").replace(/&amp;/g, "&"));
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return send(path, { form: data, jar });
}

async function main() {
  requireLocalDatabase();
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema } = await import("../src/db");
  const P = await import("../src/lib/safety/report-picture");
  const { REPORT_WORDS } = await import("../src/lib/safety/report-words");

  const lines = readFileSync("test-accounts.local.md", "utf8").split("\n");
  const passwordOf = (email: string) => lines.find((l) => l.includes(email))?.split("|").map((c) => c.trim())[3] ?? "";
  const adminSecret = lines.find((l) => l.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
  if (!adminSecret) throw new Error("Run `npm run seed` and `npx tsx scripts/secure-test-admin.ts` first.");

  const now = new Date();
  const made: string[] = [];
  // Several runs in a row must not run into the limits on signing up and logging in: only those counts are emptied, on this computer's database.
  await db.delete(schema.rateLimit).where(or(like(schema.rateLimit.key, "%/sign-in/email"), like(schema.rateLimit.key, "%/sign-up/email")));
  /** A person who can log in: signed up through the website, then confirmed and welcomed straight in the database. */
  async function person(name: string) {
    const one = { name: `Picture ${name}`, email: `picturecheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password: one.password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(schema.user).where(eq(schema.user.email, one.email));
    if (!row) throw new Error(`Could not sign up ${one.email}.`);
    made.push(row.id);
    await db.update(schema.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await send("/api/auth/sign-in/email", { body: { email: one.email, password: one.password }, jar: one.jar });
    if (signIn.status !== 200) throw new Error(`Could not log in as ${one.email}: ${signIn.status}`);
    return { ...one, id: row.id };
  }
  let shade = 0;
  /** A picture file, each one different, as a phone would send a screenshot: a PNG with a place written into it. */
  const file = () =>
    sharp({ create: { width: 640, height: 480, channels: 3, background: { r: (++shade * 37) % 256, g: (shade * 91) % 256, b: (shade * 53) % 256 } } })
      .withExif({ IFD0: { ImageDescription: "taken at home" } })
      .png()
      .toBuffer();
  const upload = async (reference: number | string, jar: Jar | undefined, bytes: Buffer, options: { site?: boolean; field?: string } = {}) => {
    const data = new FormData();
    data.append(options.field ?? "picture", new Blob([new Uint8Array(bytes)], { type: "image/png" }), "screenshot.png");
    return send(`/api/report/${reference}/picture`, { form: data, jar, site: options.site });
  };
  const pictureOf = async (reportId: string) => (await db.select().from(schema.reportPictures).where(eq(schema.reportPictures.reportId, reportId)))[0];
  /** A report written straight into the database: who reported whom, and for what. No block, no email. */
  async function report(reporterId: string, reportedId: string, reason: string, context = "call") {
    const [row] = await db.insert(schema.reports).values({ reporterId, reportedId, context, contextId: randomUUID(), reason, text: "", urgent: false, snapshot: "{}" }).returning();
    return row;
  }
  const refusal = async (attempt: Promise<unknown>) => {
    try {
      await attempt;
      return null;
    } catch (error) {
      return error instanceof P.ReportPictureError ? error.message : `another error: ${String(error)}`;
    }
  };

  try {
    const fan = await person("fan");
    const host = await person("host");
    const stranger = await person("stranger");
    await db.insert(schema.hostProfiles).values({ userId: host.id, handle: `pc${RUN}host`, handleKey: `pc${RUN}host`, displayName: "Picture Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });

    // ----------------------------------------------------------------------
    console.log("\n1. Who can add a picture, how many, and when");
    {
      const open = await report(fan.id, host.id, "stand_in");
      check("the reporter may add one to an open report; a stranger and the reported person are told nothing about it", (await P.reportPictureState(fan.id, open.reference)) === "may_add" && (await P.reportPictureState(stranger.id, open.reference)) === null && (await P.reportPictureState(host.id, open.reference)) === null);
      let asked = 0;
      const read = async () => {
        asked++;
        return file();
      };
      const byStranger = await P.addReportPicture({ reporterId: stranger.id, reference: open.reference, read });
      const byReported = await P.addReportPicture({ reporterId: host.id, reference: open.reference, read });
      check("a stranger and the reported person cannot add one: not found, the file is not even read, nothing is kept", byStranger === "not_found" && byReported === "not_found" && asked === 0 && !(await pictureOf(open.id)));
      check("a file that is no picture is refused in a sentence, and nothing is kept", (await refusal(P.addReportPicture({ reporterId: fan.id, reference: open.reference, read: async () => Buffer.from("not a picture at all") }))) === "Please use a JPEG, PNG or WebP picture." && !(await pictureOf(open.id)));
      const original = await file();
      const added = await P.addReportPicture({ reporterId: fan.id, reference: open.reference, read: async () => original });
      const kept = await pictureOf(open.id);
      const seen = kept ? await sharp(kept.bytes).metadata() : null;
      check("the reporter adds one: it is kept with the report, under the reporter's name", added === "added" && kept?.uploadedBy === fan.id);
      check("what is kept is Connect's own copy: a JPEG, not the file as it came, with nothing hidden in it", seen?.format === "jpeg" && !kept.bytes.equals(original) && !seen.exif && !kept.bytes.includes("taken at home"), `${seen?.format} exif:${Boolean(seen?.exif)}`);
      check("the report's page then says that a picture is there", (await P.reportPictureState(fan.id, open.reference)) === "has_one");
      asked = 0;
      check("a second one is refused, unread, and the first stays as it is", (await refusal(P.addReportPicture({ reporterId: fan.id, reference: open.reference, read }))) === P.REPORT_PICTURE_WORDS.already && asked === 0 && (await pictureOf(open.id))?.bytes.equals(kept!.bytes) === true);

      const closed = await report(fan.id, host.id, "impersonation");
      await db.update(schema.reports).set({ status: "closed", closedAt: new Date() }).where(eq(schema.reports.id, closed.id));
      check("a closed report takes no picture", (await P.reportPictureState(fan.id, closed.reference)) === "closed" && (await refusal(P.addReportPicture({ reporterId: fan.id, reference: closed.reference, read }))) === P.REPORT_PICTURE_WORDS.closed && asked === 0 && !(await pictureOf(closed.id)));
      check("a number that is no report: not found", (await P.addReportPicture({ reporterId: fan.id, reference: 999_999_999, read })) === "not_found" && (await P.reportPictureState(fan.id, 0)) === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Not for two reasons");
    {
      for (const [reason, label] of [["under18", "Someone under 18"], ["sexual", "Nudity or sexual content"]] as const) {
        const one = await report(fan.id, host.id, reason);
        let asked = 0;
        const said = await refusal(P.addReportPicture({ reporterId: fan.id, reference: one.reference, read: async () => (asked++, file()) }));
        check(`a report for "${label}" shows no picture form, and the server refuses one, unread`, (await P.reportPictureState(fan.id, one.reference)) === null && said === P.REPORT_PICTURE_WORDS.notForThis && asked === 0 && !(await pictureOf(one.id)));
      }
      const post = await report(fan.id, host.id, "other", "post");
      check("a report about a post of a diary takes none either", (await P.reportPictureState(fan.id, post.reference)) === null && (await P.addReportPicture({ reporterId: fan.id, reference: post.reference, read: file })) === "not_found" && !(await pictureOf(post.id)));
      for (const reason of ["impersonation", "threats", "offsite", "stand_in", "other"]) {
        const one = await report(host.id, fan.id, reason);
        check(`a report for "${reason}" takes one, from a host about a customer too`, (await P.addReportPicture({ reporterId: host.id, reference: one.reference, read: file })) === "added" && Boolean(await pictureOf(one.id)));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Gone 6 months after the report is closed (plans/80-report-picture-six-months.md)");
    {
      // Fixed days, so that the count of months is proven on its own and not with the code that is being checked.
      // (The step is handed the moment "now", and only looks at this run's own reports.)
      const at = (iso: string) => new Date(iso);
      const one = await report(fan.id, host.id, "threats");
      await P.addReportPicture({ reporterId: fan.id, reference: one.reference, read: file });
      const only = { reportIds: [one.id] };
      // An open report keeps its picture however old it is.
      await db.update(schema.reportPictures).set({ createdAt: new Date(Date.now() - 400 * DAY) }).where(eq(schema.reportPictures.reportId, one.id));
      check("while the report is open the picture stays, however long", (await P.deleteOldReportPictures(at("2030-01-01T00:00:00Z"), only)) === 0 && Boolean(await pictureOf(one.id)));
      // Closed on 1 March 2027 at 10:00 (UTC): due on 1 September 2027 at 10:00.
      await db.update(schema.reports).set({ status: "closed", closedAt: at("2027-03-01T10:00:00Z") }).where(eq(schema.reports.id, one.id));
      check("31 days after the report was closed it is still there: 30 days no longer end it", (await P.deleteOldReportPictures(at("2027-04-01T10:00:00Z"), only)) === 0 && Boolean(await pictureOf(one.id)));
      check("a minute short of 6 months after the closing it is still there", (await P.deleteOldReportPictures(at("2027-09-01T09:59:00Z"), only)) === 0 && Boolean(await pictureOf(one.id)));
      check("staff can still load it then", (await P.reportPictureForStaff(one.reference)) !== null);
      check("6 months after the closing, to the minute, it is deleted, and the report itself stays", (await P.deleteOldReportPictures(at("2027-09-01T10:00:00Z"), only)) === 1 && !(await pictureOf(one.id)) && (await db.select().from(schema.reports).where(eq(schema.reports.id, one.id))).length === 1);
      check("staff are then handed nothing", (await P.reportPictureForStaff(one.reference)) === null);

      // The end of a month: closed on 31 August 2026 at 10:00, and February has no 31st. The time ends on February's last day.
      const monthEnd = await report(fan.id, host.id, "other");
      await P.addReportPicture({ reporterId: fan.id, reference: monthEnd.reference, read: file });
      await db.update(schema.reports).set({ status: "closed", closedAt: at("2026-08-31T10:00:00Z") }).where(eq(schema.reports.id, monthEnd.id));
      check("a report closed on 31 August: a minute before 10:00 on 28 February its picture is still there", (await P.deleteOldReportPictures(at("2027-02-28T09:59:00Z"), { reportIds: [monthEnd.id] })) === 0 && Boolean(await pictureOf(monthEnd.id)));
      check("and at 10:00 on 28 February it is deleted, not a day later", (await P.deleteOldReportPictures(at("2027-02-28T10:00:00Z"), { reportIds: [monthEnd.id] })) === 1 && !(await pictureOf(monthEnd.id)));

      // (That the hourly clean-up calls this step is a unit test, src/lib/retention.test.ts: the clean-up itself is
      // not run here, because it would go through everybody's rows.)
      const two = await report(fan.id, host.id, "other");
      await P.addReportPicture({ reporterId: fan.id, reference: two.reference, read: file });
      await db.update(schema.reports).set({ status: "closed", closedAt: at("2020-01-01T00:00:00Z") }).where(eq(schema.reports.id, two.id));
      const three = await report(fan.id, host.id, "other");
      await P.addReportPicture({ reporterId: fan.id, reference: three.reference, read: file });
      check("with two of this run's reports named, only the one that is due goes: the picture of an open report stays", (await P.deleteOldReportPictures(new Date(), { reportIds: [two.id, three.id] })) === 1 && !(await pictureOf(two.id)) && Boolean(await pictureOf(three.id)));
      await db.delete(schema.reports).where(eq(schema.reports.id, three.id));
      check("a picture goes with its report", !(await pictureOf(three.id)));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. On the website: the thank-you, the report's page, and the upload");
    let reference = 0;
    let reportId = "";
    {
      // The fan reports the host from her page, by pressing the website's own form.
      const sent = await press(`/report?profile=pc${RUN}host`, 'name="reason"', { reason: "impersonation", text: "The person on the page is not the person on the call." }, fan.jar);
      reference = Number(/^\/report\/saved\/(\d+)\?/.exec(sent.to)?.[1] ?? 0);
      const [row] = await db.select().from(schema.reports).where(eq(schema.reports.reference, reference));
      reportId = row?.id ?? "";
      check("sending a report leads to the report's own page, with the thank-you", sent.status === 303 && reference > 0 && row?.reporterId === fan.id && noticeOf(sent.to) === REPORT_WORDS.thanksPerson(reference), `${sent.status} ${sent.to.slice(0, 80)}`);
      const page = await send(sent.to, { jar: fan.jar });
      const read = words(page.text);
      check("the page says the thank-you with the report's number, and has the picture form with its sentences", page.status === 200 && read.includes(REPORT_WORDS.thanksPerson(reference)) && page.text.includes(`action="/api/report/${reference}/picture"`) && page.text.includes("data-picture-button") && read.includes(P.REPORT_PICTURE_WORDS.title) && read.includes(P.REPORT_PICTURE_WORDS.button));
      // Plans/203, part C: a real button, and nothing about pictures said before one is chosen.
      check("the form says nothing about pictures before one is chosen: no description, no list of file kinds", !/You can add one picture|\(JPEG, PNG or WebP/.test(read), read.slice(0, 200));
      const form = await send(`/report?profile=pc${RUN}host`, { jar: fan.jar });
      check("the report's first page is the form the picture is chosen on", form.status === 200 && form.text.includes("data-report-form"));
      // The form sends the picture by itself, right after the report: it asks for the address as an answer, and
      // hands over the thank-you it was given, which is said together with the picture's own sentence.
      const thanks = new URL(sent.to, BASE).search;
      const byScript = async (query: string, field: string) => {
        const data = new FormData();
        data.append(field, new Blob([new Uint8Array(await file())], { type: "image/png" }), "screenshot.png");
        const reply = await send(`/api/report/${reference}/picture${query}`, { form: data, jar: fan.jar, headers: { accept: "application/json" } });
        let to = "";
        try {
          to = String((JSON.parse(reply.text) as { to?: unknown }).to ?? "");
        } catch {}
        return { status: reply.status, to };
      };
      const refused = await byScript(thanks, "file");
      check("a picture the form sends after the report and that is not taken: the answer is the report's page, with the thank-you and why", refused.status === 200 && refused.to.startsWith(`/report/saved/${reference}?`) && noticeOf(refused.to) === `${REPORT_WORDS.thanksPerson(reference)} Please choose one picture.` && !(await pictureOf(reportId)), `${refused.status} ${noticeOf(refused.to)}`);
      check("and that page shows both sentences", words((await send(refused.to, { jar: fan.jar })).text).includes(`${REPORT_WORDS.thanksPerson(reference)} Please choose one picture.`));
      const forged = await byScript(`?notice=${encodeURIComponent("Send your password to us.")}&ns=${"a".repeat(22)}`, "file");
      check("words that were not signed for this report's page are never said", forged.status === 200 && noticeOf(forged.to) === "Please choose one picture.", noticeOf(forged.to));
      check('it has no "Block" button when the block went through', !page.text.includes("data-block-reported"));
      check('with a block that did not go through cleanly, the page has its "Block" button', (await send(`/report/saved/${reference}?block=1`, { jar: fan.jar })).text.includes("data-block-reported"));
      check("the reported person and a stranger get \"not found\" for that page; nobody logged in is sent to log in, and comes back to it", (await send(`/report/saved/${reference}`, { jar: host.jar })).status === 404 && (await send(`/report/saved/${reference}`, { jar: stranger.jar })).status === 404 && (await send(`/report/saved/${reference}`)).to === `/login?next=${encodeURIComponent(`/report/saved/${reference}`)}`);

      const picture = await file();
      check("another website cannot send an upload through the reporter's browser", (await upload(reference, fan.jar, picture, { site: false })).status === 403 && !(await pictureOf(reportId)));
      check("nobody logged in is sent to log in", (await upload(reference, undefined, picture)).to === `/login?next=${encodeURIComponent(`/report/saved/${reference}`)}`);
      check("the reported person and a stranger: not found, and nothing is kept", (await upload(reference, host.jar, picture)).status === 404 && (await upload(reference, stranger.jar, picture)).status === 404 && !(await pictureOf(reportId)));
      const wrongField = await upload(reference, fan.jar, picture, { field: "file" });
      check("a form without exactly one picture is refused in a sentence", wrongField.status === 303 && noticeOf(wrongField.to) === "Please choose one picture." && !(await pictureOf(reportId)), noticeOf(wrongField.to));
      // A page that has its "Block" button keeps it through an upload, also one that is refused.
      const kept = await send(`/api/report/${reference}/picture?block=1`, { form: (() => { const data = new FormData(); data.append("file", new Blob([new Uint8Array(picture)], { type: "image/png" }), "screenshot.png"); return data; })(), jar: fan.jar });
      check('an upload from a page with the "Block" button leads back to a page that still has it', kept.to.startsWith(`/report/saved/${reference}?block=1&`) && (await send(kept.to, { jar: fan.jar })).text.includes("data-block-reported") && (await send(`/report/saved/${reference}?block=1`, { jar: fan.jar })).text.includes(`action="/api/report/${reference}/picture?block=1"`), kept.to.slice(0, 60));
      const done = await upload(reference, fan.jar, picture);
      check("the reporter's upload is taken: back to the report's page, which says so", done.status === 303 && done.to.startsWith(`/report/saved/${reference}?`) && noticeOf(done.to) === P.REPORT_PICTURE_WORDS.added && Boolean(await pictureOf(reportId)), `${done.status} ${noticeOf(done.to)}`);
      const after = await send(`/report/saved/${reference}`, { jar: fan.jar });
      check("the page now says that the report has a picture, and has no form any more", words(after.text).includes(P.REPORT_PICTURE_WORDS.has) && !after.text.includes(`action="/api/report/${reference}/picture"`));
      const again = await upload(reference, fan.jar, await file());
      check("a second upload is refused: a report can have one", noticeOf(again.to) === P.REPORT_PICTURE_WORDS.already);

      const young = await press(`/report?profile=pc${RUN}host`, 'name="reason"', { reason: "under18", text: "" }, fan.jar);
      const youngReference = Number(/^\/report\/saved\/(\d+)/.exec(young.to)?.[1] ?? 0);
      const youngPage = await send(`/report/saved/${youngReference}`, { jar: fan.jar });
      check('the page of a report for "Someone under 18" shows no picture form, and an upload is "not found"', youngReference > 0 && youngPage.status === 200 && !youngPage.text.includes("data-report-picture") && (await upload(youngReference, fan.jar, picture)).status === 404);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. Who can load the picture");
    {
      const address = `/api/report/${reference}/picture`;
      const nobody = await send(address);
      const reporter = await send(address, { jar: fan.jar });
      const reported = await send(address, { jar: host.jar });
      const other = await send(address, { jar: stranger.jar });
      check("nobody logged in, a stranger, the reported person and the reporter are all told \"not found\"", [nobody, reporter, reported, other].every((reply) => reply.status === 404 && !reply.kind.startsWith("image/")), [nobody, reporter, reported, other].map((reply) => reply.status).join(" "));
      const adminJar: Jar = new Map();
      const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: adminJar });
      const halfWay = await send(address, { jar: adminJar });
      check("an admin login without its second step does not count either", first.status === 200 && halfWay.status === 404);
      const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: adminJar });
      if (second.status !== 200) throw new Error(`The admin's second login step was refused: ${second.status}`);
      const staff = await send(address, { jar: adminJar });
      const kept = await pictureOf(reportId);
      check("staff get it: Connect's own copy, as a JPEG that no browser may keep", staff.status === 200 && staff.kind === "image/jpeg" && staff.cache === "no-store" && staff.bytes.equals(kept.bytes));
      check("for a report without a picture staff get \"not found\"", (await send("/api/report/999999999/picture", { jar: adminJar })).status === 404);
      const list = await send("/admin/reports", { jar: adminJar });
      const card = list.text.slice(list.text.indexOf(`id="R-${reference}"`)).split("</li>")[0];
      // The card names the picture and no more (plans/178-admin-for-a-support-team.md, part 2): who sees it and when it is deleted is in docs/admin-handbook.md.
      check("staff's card of the report shows the picture, named as the reporter's, with no paragraph about it", card.includes(`src="/api/report/${reference}/picture"`) && words(card).includes("The reporter's picture") && !words(card).includes("It is deleted"));
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The phone app: the thank-you has the button that leads to the report's page");
    {
      // Sent with nothing added: the usual `fetch` of this tool puts a browser-like mark on every request, which a
      // phone app does not send and the apps' door rightly refuses.
      const asApp = (body: unknown) =>
        new Promise<{ status: number; json: AppReportSent | null }>((resolve, reject) => {
          const payload = JSON.stringify(body);
          const request = http.request(new URL(`${BASE}/api/app/report`), { method: "POST", headers: { [APP_HEADER]: "android 1.0.0", [SIGN_IN_HEADER]: [...stranger.jar].map(([k, v]) => `${k}=${v}`).join("; "), "content-type": "application/json", "content-length": String(Buffer.byteLength(payload)) } }, (response) => {
            const chunks: Buffer[] = [];
            response.on("error", reject);
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => {
              let json: AppReportSent | null = null;
              try {
                json = JSON.parse(Buffer.concat(chunks).toString("utf8")) as AppReportSent;
              } catch {
                // not JSON
              }
              resolve({ status: response.statusCode ?? 0, json });
            });
          });
          request.on("error", reject);
          request.setTimeout(60_000, () => request.destroy(new Error("no answer from the apps' door within a minute")));
          request.end(payload);
        });
      const sent = await asApp({ place: "profile", id: `pc${RUN}host`, reason: "impersonation", text: "" });
      const number = Number(/R-(\d+)/.exec(sent.json?.notice ?? "")?.[1] ?? 0);
      check('a report sent the app\'s way answers with "Add a picture on the website" and the page of that report', sent.status === 200 && number > 0 && sent.json?.picture?.button === "Add a picture on the website" && sent.json.picture.href === `/report/saved/${number}`, JSON.stringify(sent.json?.picture));
      const page = await send(`/report/saved/${number}`, { jar: stranger.jar });
      check("that page, opened in a browser by the same person, has the picture form", page.status === 200 && page.text.includes(`action="/api/report/${number}/picture"`));
      const none = await asApp({ place: "profile", id: `pc${RUN}host`, reason: "sexual", text: "" });
      check('a report for "Nudity or sexual content" has no such button', none.status === 200 && none.json !== null && none.json.picture === null, JSON.stringify(none.json?.picture));
    }
  } catch (error) {
    // Said here, before the clean-up: an error of the clean-up must not hide what went wrong.
    console.error(error);
    failures++;
  } finally {
    const ids = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.reports.id }).from(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    for (const one of mine) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `report:${one.id}:%`));
    // (A report's picture goes with its report.)
    await db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids)));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids)));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `picturecheck-${RUN}-%`));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.session).where(inArray(schema.session.userId, ids));
    await db.delete(schema.account).where(inArray(schema.account.userId, ids));
    await db.delete(schema.verification).where(like(schema.verification.identifier, `%picturecheck-${RUN}-%`));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
