import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/db";
import { countsAsAdminLogin } from "./admin-gate";
import { roleOf, type AdminRole } from "./admin/levels";
import { auth } from "./auth";

export { TERMS_VERSION } from "./terms";
import { holdsGeneral, owesNewHostAgreement } from "@/legal/accept";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  timeZone: string | null;
  /** Paused by the founder: may log in and look, but not book, host or join calls. */
  paused: boolean;
};

/**
 * What a person's account says about their language (plans/171-the-app-in-your-language.md): the code kept there, and
 * whether they picked it themselves. Which language they are shown is worked out from it in src/lib/language.ts.
 */
export type KeptLanguage = { language: string | null; languageChosen: boolean };

/** Anyone with a valid login, including people who have not finished signing up. */
export type SignedIn = CurrentUser & {
  emailVerified: boolean;
  /**
   * Nothing to accept: ticked "18 or older" and holds the current terms, and, for a host who accepted an earlier
   * Host Agreement, the one in effect too (plans/91). False sends the person to the welcome step.
   */
  welcomed: boolean;
  /** What the welcome step asks this person to accept: the general documents, a new version of the Host Agreement, or both. */
  owes: { general: boolean; hostAgreement: boolean };
  closed: boolean;
  twoFactorEnabled: boolean;
  sessionCreatedAt: Date;
  /** The login tool's own id of this sign-in. Never sent to a browser or a phone: a phone's notifications are tied to it (plans/45-phone-apps/12-notifications.md). */
  sessionId: string;
  /** Their language as the account keeps it. Read here and never written here: this reading writes nothing, ever. */
  kept: KeptLanguage;
};

/**
 * The reading itself, from the headers of any request: who is logged in, with where they stand.
 * The website's pages reach it through getSignedIn(); an address for the phone app is handed the
 * request and calls it directly (plans/45-phone-apps/01-the-door.md).
 *
 * The login is read without extending it, always. When the login tool extends a login it hands
 * back a renewed cookie, and only a request made straight to the login tool can receive that: the
 * phone's own (mobile/src/lib/auth.ts, `renewSignIn`) and the browser's own
 * (src/components/keep-signed-in.tsx). An extension made here would never reach the phone or the
 * browser, and would then not be offered again for a day: someone who used the website every day
 * was still logged out 30 days after logging in, not 30 days after their last visit
 * (plans/03-accounts.md, "Sessions").
 */
export async function signedInFrom(requestHeaders: Headers): Promise<SignedIn | null> {
  const session = await auth.api.getSession({ headers: requestHeaders, query: { disableRefresh: true } });
  if (!session) return null;
  // Read our own fields straight from the database, so they can never come from the browser.
  // One question: the person's own line and, with it, whether she is a host who owes a new Host Agreement.
  // Asked for at this moment, not when the server started: a new version can take effect while it runs, and from
  // that day people are asked again (plans/46-agreements-live.md, decision 5; plans/91).
  const now = new Date();
  const [found] = await db.select({ row: schema.user, owesHost: owesNewHostAgreement(now) }).from(schema.user).where(eq(schema.user.id, session.user.id));
  if (!found) return null;
  const { row } = found;
  // The stamp on the person's line names the versions of the three general documents they hold.
  const owes = { general: !holdsGeneral(row, now), hostAgreement: Boolean(found.owesHost) };
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    timeZone: row.timeZone,
    paused: Boolean(row.pausedAt),
    emailVerified: row.emailVerified,
    welcomed: !owes.general && !owes.hostAgreement,
    owes,
    closed: Boolean(row.closedAt),
    twoFactorEnabled: row.twoFactorEnabled,
    sessionCreatedAt: session.session.createdAt,
    sessionId: session.session.id,
    kept: { language: row.language, languageChosen: row.languageChosen },
  };
}

/**
 * Whoever is logged in, with where they stand, for the page being made. Only the welcome and
 * login pages use this directly. Everything else uses getUser() or requireUser().
 */
export const getSignedIn = cache(async (): Promise<SignedIn | null> => signedInFrom(await headers()));

/** The gate: logged in, email confirmed, 18-and-terms ticked, account not closed. */
function mayUseTheApp(person: SignedIn): boolean {
  return person.emailVerified && person.welcomed && !person.closed;
}

/**
 * The logged-in person, or null. Null also for someone who is logged in but
 * may not use the app yet (or any more). Always checked on the server.
 */
export async function getUser(): Promise<CurrentUser | null> {
  const person = await getSignedIn();
  if (!person || !mayUseTheApp(person)) return null;
  return { id: person.id, name: person.name, email: person.email, timeZone: person.timeZone, paused: person.paused };
}

/**
 * For pages and actions: sends anyone who may not use the app to the right place.
 * A page in the middle of a journey passes its own address, so the person comes back to it after logging in.
 */
export async function requireUser(backTo?: string): Promise<CurrentUser> {
  const person = await getSignedIn();
  const next = backTo ? `?next=${encodeURIComponent(backTo)}` : "";
  if (!person || person.closed || !person.emailVerified) redirect(`/login${next}`);
  if (!person.welcomed) redirect(`/welcome${next}`);
  return { id: person.id, name: person.name, email: person.email, timeZone: person.timeZone, paused: person.paused };
}

/** For actions that start or join something: a paused account may not. */
export async function requireActiveUser(backTo?: string): Promise<CurrentUser> {
  const user = await requireUser(backTo);
  if (user.paused) redirect("/paused");
  return user;
}

/**
 * Whether this login counts as an admin login: an admin account, logged in
 * with the second step set up, and logged in after it was set up. Older
 * logins (and any login that skipped the step) do not count.
 */
export async function isAdminSession(person: SignedIn | null): Promise<boolean> {
  return person ? countsAsAdminLogin(person) : false;
}

/**
 * For admin pages and actions. An admin who has not set up the second step
 * yet is sent to do that; anyone else sees "not found", like for any page
 * that does not exist for them.
 */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const person = await getSignedIn();
  if (!person || person.closed || !person.emailVerified) redirect("/login");
  if (!person.welcomed) redirect("/welcome");
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.userId, person.id));
  if (!admin) notFound();
  if (!(await isAdminSession(person))) redirect("/admin/secure");
  return { id: person.id, name: person.name, email: person.email, timeZone: person.timeZone, paused: person.paused, role: roleOf(admin.role) };
}

/** An admin, with their level (plans/178-admin-for-a-support-team.md, part 3). Read from the database on every request. */
export type CurrentAdmin = CurrentUser & { role: AdminRole };

/**
 * For the pages and steps that are a master's only (the plan's list "Master only"). A support person sees "not
 * found", as everyone who is not an admin sees for every admin page: the page does not exist for them.
 */
export async function requireMaster(): Promise<CurrentAdmin> {
  const admin = await requireAdmin();
  if (admin.role !== "master") notFound();
  return admin;
}

/**
 * The level of the admin who is looking, for what a page draws (the menu, a button): null for anyone who is not an
 * admin with a full admin login. Never the gate itself: every page and step asks `requireAdmin` or `requireMaster`.
 */
export const adminRoleNow = cache(async (): Promise<AdminRole | null> => {
  const person = await getSignedIn();
  if (!person || !(await isAdminSession(person))) return null;
  const [admin] = await db.select({ role: schema.admins.role }).from(schema.admins).where(eq(schema.admins.userId, person.id));
  return admin ? roleOf(admin.role) : null;
});
