/**
 * The identity check: a photo of an ID and a matching selfie, on Stripe's own
 * pages (Stripe Identity). We keep the outcome, "18 or older" and the name on
 * the ID; never the date of birth, the ID number or any picture. The date of
 * birth is read from Stripe once, to work out the age, and is not kept (the
 * identity page says so). The result is always read from Stripe, never from
 * the browser. A result of "under 18" pauses the account (refreshIdentity).
 */
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import Stripe from "stripe";
import { db, schema } from "@/db";
import { stripe } from "@/lib/payments/stripe";
import { recordAdminAction } from "./audit";
import { adultAt, hostIdStand, IDENTITY_TRIES, type HostIdStand } from "./identity-rules";

/**
 * The status of a passed check that staff set aside because someone else did it (plans/62-stand-in-hosts.md,
 * decision 22). Such a check no longer counts as passed or as a used try, and is never read from Stripe again,
 * so the old result cannot come back and the person customers see can take the check herself.
 */
export const SET_ASIDE = "set_aside";

/**
 * Reading the date of birth from a check needs a separate, restricted Stripe
 * key with the "sensitive verification results" permission. Without it the
 * check still runs, but "18 or older" cannot be read, so nobody passes.
 */
export function identityResultsKeyConfigured(): boolean {
  return Boolean(process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_test_") || (process.env.STRIPE_IDENTITY_KEY?.startsWith("rk_live_") && process.env.ALLOW_LIVE_STRIPE === "yes"));
}
let resultsClient: Stripe | null = null;
/** The Stripe client for an identity check's sensitive results: the restricted key when there is one. The face check fetches the ID picture with it (face-services.ts). */
export function identityResults(): Stripe {
  if (!identityResultsKeyConfigured()) return stripe();
  resultsClient ??= new Stripe(process.env.STRIPE_IDENTITY_KEY!);
  return resultsClient;
}

export class IdentityError extends Error {}

export { hostIdStand, IDENTITY_TRIES };
export type { HostIdStand };

export type IdentityState = {
  passed: boolean;
  adult: boolean | null;
  verifiedName: string | null;
  triesLeft: number;
  pending: boolean;
  checkId: string | null;
  /** A check gave an age under 18, and the person has not passed one. Such a person's host page is never shown (plans/82). */
  underage: boolean;
};

type Reader = Pick<typeof db, "select">;

/** Where this person stands. Code inside a database step of its own passes that step as the reader. */
export async function identityState(userId: string, reader: Reader = db): Promise<IdentityState> {
  const checks = await reader.select().from(schema.identityChecks).where(eq(schema.identityChecks.userId, userId)).orderBy(desc(schema.identityChecks.createdAt));
  const passed = checks.find((c) => c.status === "verified" && c.adult === true);
  const used = checks.filter((c) => c.status !== "canceled" && c.status !== SET_ASIDE).length;
  return {
    passed: Boolean(passed),
    underage: !passed && checks.some((c) => c.status === "verified" && c.adult === false),
    checkId: passed?.id ?? null,
    adult: passed?.adult ?? null,
    verifiedName: passed?.verifiedName ?? null,
    triesLeft: Math.max(0, IDENTITY_TRIES - used),
    // A check that passed at Stripe with the age still open (around the 18th birthday, `adultAt`) is not over
    // either: it is read again by itself, so the person is not told that it failed.
    pending: checks.some((c) => c.status === "started" || c.status === "processing" || (c.status === "verified" && c.adult === null)),
  };
}

/**
 * Which of these people have passed, for the "ID confirmed" mark a host sees. The same test as
 * identityState's "passed": a verified check by an adult. One question for the whole list.
 */
export async function verifiedAmong(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ userId: schema.identityChecks.userId })
    .from(schema.identityChecks)
    .where(and(inArray(schema.identityChecks.userId, userIds), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)));
  return new Set(rows.map((row) => row.userId));
}

/**
 * Starts a check at Stripe and returns the address of Stripe's page. Each person gets a few tries.
 *
 * `noticeVersion` is the version of the Identity Check Notice the person agreed to just before (plans/46,
 * decision 9). It is written on this check's own line, so every attempt has its evidence, and that line exists
 * before the person is sent to Stripe's pages, where the pictures are taken. Asking Stripe for a check collects
 * nothing.
 */
export async function startIdentityCheck(user: { id: string; email: string }, returnUrl: string, noticeVersion: string): Promise<string> {
  const state = await identityState(user.id);
  if (state.passed) throw new IdentityError("You have already passed the identity check.");
  if (state.triesLeft === 0) throw new IdentityError("You have used all your tries. Please write to us.");
  const session = await stripe().identity.verificationSessions.create(
    {
      type: "document",
      options: { document: { require_matching_selfie: true, require_live_capture: true } },
      metadata: { userId: user.id },
      return_url: returnUrl,
    },
    // Numbered by every check ever started for this person, so a key is never used twice; and tied to the notice's
    // version, so two presses under different versions never share one check.
    { idempotencyKey: `identity:${user.id}:${noticeVersion}:${(await db.select({ n: sql<number>`count(*)::int` }).from(schema.identityChecks).where(eq(schema.identityChecks.userId, user.id)))[0].n + 1}` },
  );
  await db.insert(schema.identityChecks).values({ userId: user.id, stripeSessionId: session.id, status: session.status === "requires_input" ? "started" : session.status, noticeVersion }).onConflictDoNothing();
  if (!session.url) throw new IdentityError("Stripe did not return a page to go to. Please try again.");
  return session.url;
}

/** Asks Stripe how this person's checks stand and records the answer. */
export async function refreshIdentity(userId: string): Promise<IdentityState> {
  // An account its owner deleted is asked about no more (plans/45-phone-apps/19c): its checks are being removed at
  // Stripe and here, and a name read now would come back after it was removed. The mark never comes off.
  const [person] = await db.select({ deletedAt: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, userId));
  if (person?.deletedAt) return identityState(userId);
  const open = await db
    .select()
    .from(schema.identityChecks)
    .where(and(eq(schema.identityChecks.userId, userId)));
  for (const check of open) {
    // A passed check whose age could not be read yet (no restricted key at the time) is read again.
    // And one that staff set aside is never read again: its result at Stripe is still "verified".
    if ((check.status === "verified" && check.adult !== null) || check.status === "canceled" || check.status === SET_ASIDE) continue;
    const session = await identityResults().identity.verificationSessions.retrieve(check.stripeSessionId, identityResultsKeyConfigured() ? { expand: ["verified_outputs.dob"] } : {});
    if (session.metadata?.userId !== userId) continue; // not this person's: never record it for them
    let status = check.status;
    let adult: boolean | null = null;
    let verifiedName: string | null = null;
    if (session.status === "verified") {
      status = "verified";
      const outputs = session.verified_outputs;
      const dob = outputs?.dob;
      if (dob?.year && dob.month && dob.day) {
        // Around the 18th birthday itself the answer is left open (`adultAt`): nobody passes and nobody is paused
        // on it, and the helper reads the check again (refreshPendingIdentityChecks) until the day has begun everywhere.
        adult = adultAt({ year: dob.year, month: dob.month, day: dob.day }, Date.now());
      } else if (!identityResultsKeyConfigured()) {
        console.error("[identity] a check passed at Stripe, but STRIPE_IDENTITY_KEY is not set, so the age could not be read. Nobody passes until it is.");
      }
      verifiedName = [outputs?.first_name, outputs?.last_name].filter(Boolean).join(" ") || null;
    } else if (session.status === "canceled") status = "canceled";
    else if (session.status === "processing") status = "processing";
    else if (session.status === "requires_input" && session.last_error) status = "failed";
    else status = check.status === "processing" ? "processing" : "started";
    const result: IdentityResult = { status, adult, verifiedName, checkedAt: new Date() };
    // A real person under 18: the account is paused at once (pauseUnderage says how), and the result is written
    // in the same database step as the pause. So the two are there together or not at all: a pause that fails
    // leaves the check open for the next look, and a check never pauses anyone a second time.
    // Loaded here and not at the top: reports.ts reads the profiles, and those read this file.
    if (status === "verified" && adult === false) await (await import("./reports")).pauseUnderage({ userId, checkId: check.id, save: (writer) => saveIdentityResult(writer, check.id, result) });
    else if (status === "verified" && adult === true) await saveAdultResult(userId, check.id, result);
    else await saveIdentityResult(db, check.id, result);
  }
  return identityState(userId);
}

export type IdentityResult = { status: string; adult: boolean | null; verifiedName: string | null; checkedAt: Date };

/**
 * Writes the result "a real person, 18 or older". A waiting host page is asked about in the same database step
 * (plans/62-stand-in-hosts.md, decision 24). Since plans/82 a page no longer waits for this result, so that
 * only matters for a page that was still waiting from before: it goes live here if nothing else is missing.
 * (The profiles are loaded here and not at the top: they read this file.)
 */
export async function saveAdultResult(userId: string, checkId: string, result: IdentityResult): Promise<void> {
  const { approveIfReadyIn } = await import("@/lib/profiles/profiles");
  await db.transaction(async (tx) => {
    await saveIdentityResult(tx, checkId, result);
    await approveIfReadyIn(tx, userId);
  });
}

/**
 * Writes what Stripe said about one check, unless the check has its final answer already (passed with a known
 * age, cancelled, or set aside by staff): a slower look at Stripe never writes over that. True when this call wrote it.
 */
export async function saveIdentityResult(writer: Pick<typeof db, "update">, checkId: string, result: IdentityResult): Promise<boolean> {
  const written = await writer
    .update(schema.identityChecks)
    .set(result)
    .where(and(eq(schema.identityChecks.id, checkId), ne(schema.identityChecks.status, "canceled"), ne(schema.identityChecks.status, SET_ASIDE), or(ne(schema.identityChecks.status, "verified"), isNull(schema.identityChecks.adult))))
    .returning({ id: schema.identityChecks.id });
  return written.length > 0;
}

/**
 * "The ID check was done by someone else" (plans/62-stand-in-hosts.md, decision 22): staff set this person's
 * passed check aside. From then on they have not passed, the check does not count as a used try, and they can
 * take the check again. Written in the admins' record in the same step. Suspending the page is the caller's step.
 *
 * `checkId` is the passed check staff were looking at: only that one is set aside. Returns how many were (none
 * when it is no longer this person's passed check: a page left open must never set aside a check that the
 * person customers see has passed since).
 */
export async function setIdentityAside(input: { userId: string; adminId: string; checkId: string }): Promise<number> {
  if (!/^[0-9a-f-]{36}$/i.test(input.checkId)) return 0;
  return db.transaction(async (tx) => {
    const aside = await tx
      .update(schema.identityChecks)
      .set({ status: SET_ASIDE })
      .where(and(eq(schema.identityChecks.id, input.checkId), eq(schema.identityChecks.userId, input.userId), eq(schema.identityChecks.status, "verified"), eq(schema.identityChecks.adult, true)))
      .returning({ id: schema.identityChecks.id });
    if (aside.length > 0) await recordAdminAction({ adminId: input.adminId, action: "identity check set aside", targetUserId: input.userId, targetId: aside[0].id, detail: "Staff found that someone else did this identity check." }, tx);
    return aside.length;
  });
}

/** For the helper: finish checks that Stripe was still thinking about. */
export async function refreshPendingIdentityChecks(): Promise<void> {
  // Checks Stripe was still thinking about, and ones started in the last two days whose result never came back.
  const pending = await db
    .select({ userId: schema.identityChecks.userId })
    .from(schema.identityChecks)
    .innerJoin(schema.user, eq(schema.user.id, schema.identityChecks.userId))
    .where(
      and(
        // Never an account its owner deleted: see refreshIdentity.
        isNull(schema.user.deletedByOwnerAt),
        or(
          eq(schema.identityChecks.status, "processing"),
          and(eq(schema.identityChecks.status, "started"), gt(schema.identityChecks.createdAt, new Date(Date.now() - 2 * 24 * 3_600_000))),
          and(eq(schema.identityChecks.status, "verified"), isNull(schema.identityChecks.adult)),
        ),
      ),
    )
    .groupBy(schema.identityChecks.userId)
    .orderBy(sql`min(${schema.identityChecks.checkedAt}) nulls first`)
    .limit(20);
  for (const { userId } of pending) await refreshIdentity(userId).catch((error) => console.error(`[identity] could not refresh checks of ${userId}`, error));
}
