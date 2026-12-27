/**
 * Testing tool: staff's notes about a person, how a person signs in, and the two buttons that help with logging
 * in (plans/178-admin-for-a-support-team.md, part 4), against a private database and the running app. It makes its
 * own people, changes nobody else's rows, needs no Stripe and no sending service, and removes what it made. To
 * press as a support person it turns the test admin into one for a moment, and turns them back into a master
 * whatever happens. (Like the other checks that log in, it empties this computer's counts of sign-ups and logins.)
 *
 * What it proves:
 *   1. Notes: a note is added with who wrote it and when, newest first, with its line breaks; the same press sent
 *      twice writes one note; an empty note and one that is too long are refused; a support person adds one too;
 *      the newest five stand open and the older ones are folded; the person never sees them, a member of staff
 *      neither reads nor writes the notes about their own account; a person whose details were removed after they
 *      deleted their account has no notes box, and a note about them sent anyway is refused.
 *   2. Help with logging in: the page says how the person signs in; "Send the confirmation email again" stands
 *      only on an address that is not confirmed, writes the person's own email, counts against the address's own
 *      allowance and says so when it is used up; "Send a password reset email" writes the person's own reset
 *      email and leaves the password as it is; a closed account has neither button; each email is in the history.
 *
 * Needs: the app running against the same database, the test accounts (npm run seed, then
 * scripts/secure-test-admin.ts), and test-accounts.local.md in this folder.
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/admin-notes-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq, gte, inArray, like, or, sql } from "drizzle-orm";
import { OWN_REFUSAL } from "../src/lib/admin/levels";
import { NOTE_MAX } from "../src/lib/admin/notes-rules";
import { DELETED_NAME } from "../src/lib/profiles/wiped-names";
import { EMAIL_LIMITS } from "../src/lib/email";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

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
/** One part of a page, by its mark: from the tag that carries the mark to that tag's end. */
const partOf = (html: string, tag: string, mark: string) => html.match(new RegExp(`<${tag}[^>]*${mark}[\\s\\S]*?</${tag}>`))?.[0] ?? "";
/** The notes of a page, as a person reads them, in the page's order. */
const notesOn = (html: string) => (html.match(/<li[^>]*data-note="true"[\s\S]*?<\/li>/g) ?? []).map(words);

async function main() {
  requireLocalDatabase();
  if (!/_check(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("This check changes an admin's level: run it against a private database whose name ends in _check.");
  if ((await fetch(`${BASE}/login`).catch(() => null))?.status !== 200) throw new Error(`The app is not running at ${BASE}.`);
  const { db, schema: s } = await import("../src/db");
  // The database itself is asked for its name: an address can end in "_check" and still name another database.
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This check changes an admin's level: the database "${database}" is not a private one whose name ends in _check.`);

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
  const staff: Jar = new Map();
  await db.delete(s.rateLimit).where(or(like(s.rateLimit.key, "%/sign-in/email"), like(s.rateLimit.key, "%/sign-up/email")));
  /** A person signed up through the website. `confirmed`: confirmed and welcomed straight in the database, and logged in. */
  async function person(name: string, confirmed = true) {
    const one = { name: `Notes ${name} ${RUN}`, email: `notescheck-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    await send("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password: one.password, callbackURL: "/welcome" } });
    const [row] = await db.select().from(s.user).where(eq(s.user.email, one.email));
    if (!row) throw new Error(`Could not sign up ${one.email}.`);
    people.push(row.id);
    if (confirmed) {
      await db.update(s.user).set({ emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(s.user.id, row.id));
      const signIn = await send("/api/auth/sign-in/email", { body: { email: one.email, password: one.password }, jar: one.jar });
      if (signIn.status !== 200) throw new Error(`Could not log in as ${one.email}: ${signIn.status}`);
    }
    return { ...one, id: row.id };
  }
  const notesAbout = (userId: string) => db.select().from(s.adminNotes).where(eq(s.adminNotes.userId, userId));
  const emailsTo = (email: string, kind: string) => db.select().from(s.emailOutbox).where(and(eq(s.emailOutbox.to, email), eq(s.emailOutbox.kind, kind)));
  const stepsAbout = (userId: string, action: string) => db.select().from(s.adminActions).where(and(gte(s.adminActions.createdAt, now), eq(s.adminActions.targetUserId, userId), eq(s.adminActions.action, action)));

  // Before anything is changed, and outside the tidying up below: a run that did not find a master puts no level back.
  if ((await levelNow(admin.id)) !== "master") throw new Error("The test admin is not a master. Put that right first: this check turns them into a support person and back.");
  try {
    const sam = await person("sam");
    const una = await person("una", false);
    const gone = await person("gone");
    await db.update(s.user).set({ closedAt: now, closedReason: `NOTESCHECK${RUN}` }).where(eq(s.user.id, gone.id));

    const first = await send("/api/auth/sign-in/email", { body: { email: "admin@test.local", password: passwordOf("admin@test.local") }, jar: staff });
    const second = await send("/api/auth/two-factor/verify-totp", { body: { code: totpCode(adminSecret), trustDevice: false }, jar: staff });
    if (first.status !== 200 || second.status !== 200) throw new Error(`Could not log in as staff: ${first.status}, ${second.status}`);
    const pageOf = (id: string) => `/admin/people/${id}`;
    const read = async (id: string) => (await send(pageOf(id), { jar: staff })).text;
    /** Presses "Add a note" on a person's page with this text. */
    const addNote = async (id: string, text: string, fields: Record<string, string> = {}) => send(pageOf(id), { form: await formOf(pageOf(id), ["data-note-add"], { text, ...fields }, staff), jar: staff });
    /** Presses one of the two login buttons on a person's page (or sends the form of another person's page with these fields). */
    const loginEmail = async (id: string, kind: string, fields: Record<string, string> = {}) => send(pageOf(id), { form: await formOf(pageOf(id), ["data-login-email", `name="kind" value="${kind}"`], fields, staff), jar: staff });

    console.log("\n1. Notes");
    const empty = await read(sam.id);
    check('a person\'s page has "Notes (0)" and one box to add a note', words(partOf(empty, "section", "data-person-notes")).includes("Notes (0)") && formsWith(empty, ["data-note-add"]).length === 1 && notesOn(empty).length === 0);
    const text = `NOTESCHECK${RUN} Sam called about the refund.\nHe waits for an answer.`;
    const form = await formOf(pageOf(sam.id), ["data-note-add"], { text: `  ${text}  ` }, staff);
    const added = await send(pageOf(sam.id), { form, jar: staff });
    check("a note is added, and the page says so", added.status === 303 && added.to.startsWith(`${pageOf(sam.id)}?`) && noticeOf(added.to) === "The note was added.", `${added.status} ${noticeOf(added.to)}`);
    const one = await read(sam.id);
    const kept = await notesAbout(sam.id);
    check("it is kept without the space around it, with who wrote it", kept.length === 1 && kept[0].text === text && kept[0].adminId === admin.id);
    check("the page shows it with the name of who wrote it, and its line break", words(partOf(one, "section", "data-person-notes")).includes("Notes (1)") && notesOn(one).length === 1 && notesOn(one)[0].includes(admin.name) && notesOn(one)[0].includes("Sam called about the refund.") && one.includes("refund.\nHe waits"));
    const twice = await send(pageOf(sam.id), { form, jar: staff });
    check("the same press sent twice writes one note", twice.status === 303 && noticeOf(twice.to) === "The note was added." && (await notesAbout(sam.id)).length === 1);
    const oldForm = new FormData();
    for (const [name, value] of form.entries()) oldForm.append(name, name === "text" ? `NOTESCHECK${RUN} another text in an old copy of the form` : value);
    const fromOldForm = await send(pageOf(sam.id), { form: oldForm, jar: staff });
    check("an old copy of the form sent with another text is refused, and the page says the note was not added", noticeOf(fromOldForm.to).startsWith("That form is out of date.") && (await notesAbout(sam.id)).length === 1 && (await notesAbout(sam.id))[0].text === text, noticeOf(fromOldForm.to));
    const blank = await addNote(sam.id, "  \n ");
    const long = await addNote(sam.id, "a".repeat(NOTE_MAX + 1));
    check("an empty note and one that is too long are refused", noticeOf(blank.to) === "Write the note first. Nothing was added." && noticeOf(long.to) === "A note can be up to 2,000 characters long. Nothing was added." && (await notesAbout(sam.id)).length === 1, `${noticeOf(blank.to)} / ${noticeOf(long.to)}`);
    const capitals = await addNote(sam.id, `NOTESCHECK${RUN} capitals`, { noteId: randomUUID().toUpperCase() });
    const nobody = await addNote(sam.id, `NOTESCHECK${RUN} nobody`, { userId: `nobody-${RUN}` });
    check("a form that was changed is refused: a number written another way, an account that is not there", noticeOf(capitals.to).startsWith("That form is out of date.") && noticeOf(nobody.to) === "That account is not there. Nothing was added." && (await notesAbout(sam.id)).length === 1, `${noticeOf(capitals.to)} / ${noticeOf(nobody.to)}`);

    await setLevel("support");
    const bySupport = await addNote(sam.id, `NOTESCHECK${RUN} second, by a support person`);
    const two = await read(sam.id);
    await setLevel("master");
    check("a support person reads the notes and adds one, and the newest stands first", noticeOf(bySupport.to) === "The note was added." && notesOn(two).length === 2 && notesOn(two)[0].includes("second, by a support person") && notesOn(two)[1].includes("Sam called about the refund."), notesOn(two).join(" | "));
    for (const n of [3, 4, 5, 6, 7]) await addNote(sam.id, `NOTESCHECK${RUN} note ${n}`);
    const seven = await read(sam.id);
    const older = partOf(seven, "details", "data-notes-older");
    check('with seven notes, five stand open and two are folded under "Older notes (2)"', words(partOf(seven, "section", "data-person-notes")).includes("Notes (7)") && notesOn(seven).length === 7 && notesOn(older).length === 2 && words(older).includes("Older notes (2)") && notesOn(older)[1].includes("Sam called about the refund."), `${notesOn(seven).length} / ${notesOn(older).length}`);

    const samAccount = await send("/account", { jar: sam.jar });
    const samAdmin = await send(pageOf(sam.id), { jar: sam.jar });
    check("the person never sees them: not on their Account page, and the admin page is not theirs", samAccount.status === 200 && !samAccount.text.includes(`NOTESCHECK${RUN}`) && samAdmin.status === 404, `${samAccount.status} ${samAdmin.status}`);
    // A note about the test admin, written by somebody else: it is nowhere on the admin's own page.
    await db.insert(s.adminNotes).values({ id: randomUUID(), userId: admin.id, adminId: sam.id, text: `NOTESCHECK${RUN} a note about the test admin` });
    const own = await read(admin.id);
    const aboutSelf = await addNote(sam.id, `NOTESCHECK${RUN} about myself`, { userId: admin.id });
    check("a member of staff has no notes on their own page, not one that is there either, and a note about oneself sent anyway is refused", own.includes("data-person-sign-in") && !own.includes("data-person-notes") && !own.includes("data-note-add") && !own.includes(`NOTESCHECK${RUN}`) && noticeOf(aboutSelf.to) === OWN_REFUSAL && (await notesAbout(admin.id)).length === 1, noticeOf(aboutSelf.to));
    const whole = (await send(`${pageOf(sam.id)}?list=emails`, { jar: staff })).text;
    check("one list shown alone has no notes beside it", whole.includes("data-person-list-whole") && !whole.includes("data-person-notes"));

    // Wim deleted his account, and his details were removed since.
    const wim = await person("wim");
    await db.update(s.user).set({ closedAt: now, deletedByOwnerAt: now, wipedAt: now, wipeFinishedAt: now, name: DELETED_NAME }).where(eq(s.user.id, wim.id));
    const wimPage = await read(wim.id);
    const aboutWim = await addNote(sam.id, `NOTESCHECK${RUN} about a removed person`, { userId: wim.id });
    check("a person whose details were removed has no notes box, and a note about them sent anyway is refused", wimPage.includes("data-person-sign-in") && !wimPage.includes("data-person-notes") && noticeOf(aboutWim.to) === "This person deleted their account and their details were removed. Nothing was added." && (await notesAbout(wim.id)).length === 0, noticeOf(aboutWim.to));

    console.log("\n2. Help with logging in");
    const unaPage = await read(una.id);
    const help = (html: string) => partOf(html, "div", "data-person-login-help");
    check('a person who signed up and never confirmed: "not confirmed", "Signs in with a password", both buttons', words(unaPage).includes("· not confirmed ·") && words(partOf(unaPage, "p", "data-person-sign-in")).trim() === "Signs in with a password" && formsWith(help(unaPage), ["data-login-email"]).length === 2 && words(help(unaPage)).includes("Send the confirmation email again") && words(help(unaPage)).includes("Send a password reset email"), words(help(unaPage)));
    const before = (await emailsTo(una.email, "confirm")).length;
    const again = await loginEmail(una.id, "confirm");
    const confirms = await emailsTo(una.email, "confirm");
    const newest = [...confirms].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    check('"Send the confirmation email again" writes the person\'s own email, and the page says so', again.status === 303 && noticeOf(again.to) === "The confirmation email was sent again." && before === 1 && confirms.length === 2, `${noticeOf(again.to)} ${before} ${confirms.length}`);
    check("the email holds a link that confirms the address and leads to the welcome step", /\/api\/auth\/verify-email\?token=[^&\s]+&callbackURL=%2Fwelcome/.test(newest?.body ?? ""), (newest?.body ?? "").replace(/token=[^&\s]+/, "token=…").slice(0, 200));
    check("it is in the history, about that person", (await stepsAbout(una.id, "confirmation email sent again")).length === 1);
    const after = await read(una.id);
    check("the page's lists show it: one more email, and the step in History", words(partOf(after, "section", 'data-person-list="emails"')).includes("Emails (2)") && words(partOf(after, "section", 'data-person-list="history"')).includes("confirmation email sent again") && !after.includes("verify-email?token="));
    for (let n = confirms.length; n < EMAIL_LIMITS.confirm.max; n++) await loginEmail(una.id, "confirm");
    const full = (await emailsTo(una.email, "confirm")).length;
    const tooMany = await loginEmail(una.id, "confirm");
    check("it counts against the address's own allowance, and says so when that is used up", full === EMAIL_LIMITS.confirm.max && noticeOf(tooMany.to) === "This address has had 5 of these emails in the last hour. Nothing was sent." && (await emailsTo(una.email, "confirm")).length === full && (await stepsAbout(una.id, "confirmation email sent again")).length === full - 1, `${full} ${noticeOf(tooMany.to)}`);

    const samPage = await read(sam.id);
    check('a confirmed address has only "Send a password reset email"', formsWith(help(samPage), ["data-login-email"]).length === 1 && !words(help(samPage)).includes("confirmation") && words(help(samPage)).includes("Send a password reset email"));
    const confirmedAlready = await loginEmail(una.id, "confirm", { userId: sam.id });
    check("the confirmation email sent anyway for a confirmed address is refused", noticeOf(confirmedAlready.to) === "This email address is confirmed already. Nothing was sent." && (await emailsTo(sam.email, "confirm")).length === 1, noticeOf(confirmedAlready.to));
    const reset = await loginEmail(sam.id, "reset");
    const resets = await emailsTo(sam.email, "reset");
    check('"Send a password reset email" writes the person\'s own reset email, and the page says so', reset.status === 303 && noticeOf(reset.to) === "A password reset email was sent." && resets.length === 1 && /\/api\/auth\/reset-password\/[A-Za-z0-9_-]+\?callbackURL=%2Freset-password/.test(resets[0]?.body ?? ""), `${noticeOf(reset.to)} ${resets.length} ${(resets[0]?.body ?? "").replace(/reset-password\/[A-Za-z0-9_-]+/, "reset-password/…").slice(0, 160)}`);
    check("it is in the history, and staff's page shows no link", (await stepsAbout(sam.id, "password reset email sent")).length === 1 && !(await read(sam.id)).includes("/reset-password/"));
    const stillIn = await send("/api/auth/sign-in/email", { body: { email: sam.email, password: sam.password }, jar: new Map() });
    check("the password is as it was: the person still logs in with it", stillIn.status === 200, String(stillIn.status));
    await setLevel("support");
    const supportReset = await loginEmail(una.id, "reset");
    await setLevel("master");
    check("a support person sends one too", noticeOf(supportReset.to) === "A password reset email was sent." && (await emailsTo(una.email, "reset")).length === 1, noticeOf(supportReset.to));
    const codesFor = (userId: string) => db.select().from(s.verification).where(and(eq(s.verification.value, userId), like(s.verification.identifier, "reset-password:%")));
    for (let n = (await emailsTo(una.email, "reset")).length; n < EMAIL_LIMITS.reset.max; n++) await loginEmail(una.id, "reset");
    const codesAtLimit = (await codesFor(una.id)).length;
    const pastLimit = await loginEmail(una.id, "reset");
    check("past the allowance, a reset email is refused and no further reset code is made", codesAtLimit === EMAIL_LIMITS.reset.max && noticeOf(pastLimit.to) === "This address has had 5 of these emails in the last hour. Nothing was sent." && (await codesFor(una.id)).length === codesAtLimit && (await emailsTo(una.email, "reset")).length === EMAIL_LIMITS.reset.max, `${codesAtLimit} ${noticeOf(pastLimit.to)}`);
    const [bothA, bothB] = await Promise.all([loginEmail(sam.id, "reset"), loginEmail(sam.id, "reset")]);
    check("two presses at the same moment each send their own email: two emails, two lines in the history", noticeOf(bothA.to) === "A password reset email was sent." && noticeOf(bothB.to) === "A password reset email was sent." && (await emailsTo(sam.email, "reset")).length === 3 && (await stepsAbout(sam.id, "password reset email sent")).length === 3, `${noticeOf(bothA.to)} / ${noticeOf(bothB.to)} / ${(await emailsTo(sam.email, "reset")).length}`);
    const otherKind = await loginEmail(sam.id, "reset", { kind: "magic" });
    check("a form with another kind of email sends nothing", noticeOf(otherKind.to) === "Nothing was sent." && (await emailsTo(sam.email, "reset")).length === 3, noticeOf(otherKind.to));

    const gonePage = await read(gone.id);
    const closed = await loginEmail(sam.id, "reset", { userId: gone.id });
    check("a closed account has neither button, and an email sent anyway is refused", gonePage.includes("data-person-sign-in") && !gonePage.includes("data-person-login-help") && noticeOf(closed.to) === "This account is closed. Nothing was sent." && (await emailsTo(gone.email, "reset")).length === 0, noticeOf(closed.to));
    await db.insert(s.account).values({ id: `notescheck-${RUN}-google`, accountId: `notescheck-${RUN}`, providerId: "google", userId: sam.id });
    check('an account that also signs in with Google: "Signs in with a password and Google"', words(partOf(await read(sam.id), "p", "data-person-sign-in")).trim() === "Signs in with a password and Google");
  } finally {
    const gone = async (label: string, work: () => Promise<unknown>) => work().catch((error) => console.error(`Could not remove ${label}:`, error));
    await gone("the test admin's level", () => setLevel("master"));
    await gone("this run's staff login", () => send("/api/auth/sign-out", { body: {}, jar: staff }));
    await gone("a note about the test admin", () => db.delete(s.adminNotes).where(and(eq(s.adminNotes.userId, admin.id), like(s.adminNotes.text, `NOTESCHECK${RUN}%`))));
    if (people.length) {
      await gone("notes", () => db.delete(s.adminNotes).where(inArray(s.adminNotes.userId, people)));
      await gone("staff actions", () => db.delete(s.adminActions).where(inArray(s.adminActions.targetUserId, people)));
      await gone("emails to this run's people", () => db.delete(s.emailOutbox).where(like(s.emailOutbox.to, `notescheck-${RUN}-%`)));
      await gone("logins", () => db.delete(s.session).where(inArray(s.session.userId, people)));
      await gone("passwords", () => db.delete(s.account).where(inArray(s.account.userId, people)));
      await gone("reset codes", () => db.delete(s.verification).where(inArray(s.verification.value, people)));
      await gone("codes", () => db.delete(s.verification).where(like(s.verification.identifier, `%notescheck-${RUN}-%`)));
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
